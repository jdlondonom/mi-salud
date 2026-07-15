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

class MiSaludDB extends Dexie {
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

  constructor() {
    super('mi-salud')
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

export const db = new MiSaludDB()
