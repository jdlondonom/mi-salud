// MÓDULO PRIVADO: fuera de src/data está prohibido importarlo (regla ESLint
// no-restricted-imports). Es la única puerta a IndexedDB y solo acepta filas
// ya cifradas; la tabla `meta` es la única en claro y nunca contiene secretos.
import Dexie, { type Table } from 'dexie'
import type { RegistroCifrado } from '../../crypto'

/** Blob cifrado de un adjunto. Vive en tabla aparte para poder listar los
 *  metadatos de adjuntos sin cargar megabytes de PDFs a memoria. */
export interface FilaBlobCifrado {
  id: string
  iv: Uint8Array
  ct: Uint8Array
}

export interface FilaMeta {
  clave: string
  valor: unknown
}

export class MiSaludDB extends Dexie {
  profesionales!: Table<RegistroCifrado, string>
  citas!: Table<RegistroCifrado, string>
  formulas!: Table<RegistroCifrado, string>
  medicamentosCatalogo!: Table<RegistroCifrado, string>
  medicamentosRecetados!: Table<RegistroCifrado, string>
  entregasMedicamento!: Table<RegistroCifrado, string>
  tiposExamen!: Table<RegistroCifrado, string>
  analitos!: Table<RegistroCifrado, string>
  ordenesExamen!: Table<RegistroCifrado, string>
  resultadosExamen!: Table<RegistroCifrado, string>
  resultadosAnalito!: Table<RegistroCifrado, string>
  adjuntos!: Table<RegistroCifrado, string>
  adjuntosBlobs!: Table<FilaBlobCifrado, string>
  meta!: Table<FilaMeta, string>

  constructor(nombre: string) {
    super(nombre)
    // Solo el id es índice: ningún campo de dominio queda consultable en claro.
    this.version(1).stores({
      profesionales: '&id',
      citas: '&id',
      formulas: '&id',
      medicamentosCatalogo: '&id',
      medicamentosRecetados: '&id',
      entregasMedicamento: '&id',
      tiposExamen: '&id',
      analitos: '&id',
      ordenesExamen: '&id',
      resultadosExamen: '&id',
      resultadosAnalito: '&id',
      adjuntos: '&id',
      adjuntosBlobs: '&id',
      meta: '&clave',
    })
  }
}

// Multiusuario: cada usuario autenticado tiene su propia base IndexedDB
// (nombre derivado de su id de Supabase). Sin sesión —modo local puro— se usa
// el nombre histórico 'mi-salud' para conservar los datos preexistentes.
let instancia = new MiSaludDB('mi-salud')

/** Cambia la base activa. Cierra la anterior para liberar la conexión. */
export function activarBaseDeUsuario(userId: string | null): void {
  const nombre = userId ? `mi-salud-u-${userId}` : 'mi-salud'
  if (instancia.name === nombre) return
  if (instancia.isOpen()) instancia.close()
  instancia = new MiSaludDB(nombre)
}

// Proxy estable: los módulos importan `db` una sola vez, pero cada acceso se
// resuelve contra la instancia activa del usuario en sesión.
export const db = new Proxy({} as MiSaludDB, {
  get(_t, prop, receiver) {
    const valor = Reflect.get(instancia, prop, instancia)
    if (typeof valor === 'function') return valor.bind(instancia)
    void receiver
    return valor
  },
  set(_t, prop, valor) {
    Reflect.set(instancia, prop, valor)
    return true
  },
})
