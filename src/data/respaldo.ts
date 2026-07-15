import { db } from './internal/db'
import type { FilaBlobCifrado } from './internal/db'
import {
  cifrarBytes,
  cifrarRegistro,
  cifrarRespaldo,
  descifrarRespaldo,
  fromBase64,
  RespaldoInvalidoError,
  toBase64,
  type ArchivoRespaldo,
  type RegistroCifrado,
} from '../crypto'
import { claveDeSesion, limpiarSesion } from './session'
import {
  adjuntosRepo,
  analitosRepo,
  citasRepo,
  entregasMedicamentoRepo,
  formulasRepo,
  limpiarCachesDeDominio,
  medicamentosCatalogoRepo,
  medicamentosRecetadosRepo,
  ordenesExamenRepo,
  profesionalesRepo,
  resultadosAnalitoRepo,
  resultadosExamenRepo,
  tiposExamenRepo,
} from './repos'
import { actualizarConfigSeguridad, obtenerConfigSeguridad } from './security'
import { CLAVES_META, guardarMeta, obtenerMeta } from './meta'
import type {
  AdjuntoMeta,
  Analito,
  Cita,
  EntregaMedicamento,
  Formula,
  MedicamentoCatalogo,
  MedicamentoRecetado,
  OrdenExamen,
  Profesional,
  ResultadoAnalito,
  ResultadoExamen,
  TipoExamen,
} from '../domain/types'

export interface ContenidoRespaldo {
  version: 1
  exportadoEn: string
  tablas: {
    profesionales: Profesional[]
    citas: Cita[]
    formulas: Formula[]
    medicamentosCatalogo: MedicamentoCatalogo[]
    medicamentosRecetados: MedicamentoRecetado[]
    entregasMedicamento: EntregaMedicamento[]
    tiposExamen: TipoExamen[]
    analitos: Analito[]
    ordenesExamen: OrdenExamen[]
    resultadosExamen: ResultadoExamen[]
    resultadosAnalito: ResultadoAnalito[]
    adjuntos: AdjuntoMeta[]
  }
  /** Contenido binario de los adjuntos, en claro DENTRO del sobre cifrado. */
  blobs: { id: string; base64: string }[]
}

interface RespaldoSinCifrar {
  formato: 'mi-salud-respaldo'
  version: 1
  cifrado: false
  contenido: ContenidoRespaldo
}

const TABLAS = [
  'profesionales',
  'citas',
  'formulas',
  'medicamentosCatalogo',
  'medicamentosRecetados',
  'entregasMedicamento',
  'tiposExamen',
  'analitos',
  'ordenesExamen',
  'resultadosExamen',
  'resultadosAnalito',
  'adjuntos',
] as const

type NombreTabla = (typeof TABLAS)[number]

async function armarContenido(): Promise<ContenidoRespaldo> {
  const [
    profesionales,
    citas,
    formulas,
    medicamentosCatalogo,
    medicamentosRecetados,
    entregasMedicamento,
    tiposExamen,
    analitos,
    ordenesExamen,
    resultadosExamen,
    resultadosAnalito,
    adjuntos,
  ] = await Promise.all([
    profesionalesRepo.listar(),
    citasRepo.listar(),
    formulasRepo.listar(),
    medicamentosCatalogoRepo.listar(),
    medicamentosRecetadosRepo.listar(),
    entregasMedicamentoRepo.listar(),
    tiposExamenRepo.listar(),
    analitosRepo.listar(),
    ordenesExamenRepo.listar(),
    resultadosExamenRepo.listar(),
    resultadosAnalitoRepo.listar(),
    adjuntosRepo.listarTodos(),
  ])

  const blobs: { id: string; base64: string }[] = []
  for (const meta of adjuntos) {
    const datos = await adjuntosRepo.obtenerDatos(meta.id)
    if (datos) blobs.push({ id: meta.id, base64: toBase64(datos) })
  }

  return {
    version: 1,
    exportadoEn: new Date().toISOString(),
    tablas: {
      profesionales,
      citas,
      formulas,
      medicamentosCatalogo,
      medicamentosRecetados,
      entregasMedicamento,
      tiposExamen,
      analitos,
      ordenesExamen,
      resultadosExamen,
      resultadosAnalito,
      adjuntos,
    },
    blobs,
  }
}

async function registrarExport(): Promise<void> {
  await actualizarConfigSeguridad({
    fechaUltimoRespaldo: new Date().toISOString(),
  })
}

export async function exportarRespaldoCifrado(
  contrasena: string,
): Promise<string> {
  const contenido = await armarContenido()
  const archivo = await cifrarRespaldo(contrasena, contenido)
  await registrarExport()
  return JSON.stringify(archivo)
}

export async function exportarRespaldoSinCifrar(): Promise<string> {
  const contenido = await armarContenido()
  const archivo: RespaldoSinCifrar = {
    formato: 'mi-salud-respaldo',
    version: 1,
    cifrado: false,
    contenido,
  }
  await registrarExport()
  return JSON.stringify(archivo)
}

/** Inspecciona un archivo sin importarlo: valida el formato y dice si pide
 *  contraseña. Lanza RespaldoInvalidoError si no es un respaldo de Mi Salud. */
export function inspeccionarRespaldo(texto: string): { cifrado: boolean } {
  let objeto: { formato?: string; version?: number; cifrado?: boolean }
  try {
    objeto = JSON.parse(texto)
  } catch {
    throw new RespaldoInvalidoError()
  }
  if (objeto?.formato !== 'mi-salud-respaldo' || objeto.version !== 1) {
    throw new RespaldoInvalidoError()
  }
  return { cifrado: objeto.cifrado === true }
}

function validarContenido(contenido: unknown): asserts contenido is ContenidoRespaldo {
  const c = contenido as ContenidoRespaldo
  if (
    !c ||
    c.version !== 1 ||
    typeof c.tablas !== 'object' ||
    c.tablas === null ||
    !Array.isArray(c.blobs)
  ) {
    throw new RespaldoInvalidoError()
  }
  for (const tabla of TABLAS) {
    const filas = c.tablas[tabla]
    if (!Array.isArray(filas)) throw new RespaldoInvalidoError()
    for (const fila of filas) {
      if (typeof (fila as { id?: unknown })?.id !== 'string') {
        throw new RespaldoInvalidoError()
      }
    }
  }
  for (const blob of c.blobs) {
    if (typeof blob?.id !== 'string' || typeof blob?.base64 !== 'string') {
      throw new RespaldoInvalidoError()
    }
  }
}

/**
 * Restaura un respaldo REEMPLAZANDO todos los datos de dominio. El archivo se
 * valida y descifra por completo ANTES de tocar la base; el reemplazo ocurre
 * en una única transacción: si algo falla, los datos actuales quedan intactos.
 * Requiere sesión desbloqueada (todo se recifra bajo la clave maestra actual).
 */
export async function importarRespaldo(
  texto: string,
  contrasena?: string,
): Promise<void> {
  const { cifrado } = inspeccionarRespaldo(texto)

  let contenido: unknown
  if (cifrado) {
    if (!contrasena) throw new RespaldoInvalidoError()
    contenido = await descifrarRespaldo(
      contrasena,
      JSON.parse(texto) as ArchivoRespaldo,
    )
  } else {
    contenido = (JSON.parse(texto) as RespaldoSinCifrar).contenido
  }
  validarContenido(contenido)

  // Recifrar todo bajo la clave maestra actual, FUERA de la transacción
  // (el await de promesas ajenas a Dexie la cerraría por auto-commit).
  const mk = claveDeSesion()
  const filasPorTabla = new Map<NombreTabla, RegistroCifrado[]>()
  for (const tabla of TABLAS) {
    const items = contenido.tablas[tabla] as { id: string }[]
    const filas = await Promise.all(
      items.map((item) => cifrarRegistro(mk, tabla, item.id, item)),
    )
    filasPorTabla.set(tabla, filas)
  }
  const filasBlobs: FilaBlobCifrado[] = await Promise.all(
    contenido.blobs.map(async (blob) => {
      const cifradoBlob = await cifrarBytes(
        mk,
        `adjuntosBlobs:${blob.id}`,
        fromBase64(blob.base64),
      )
      return { id: blob.id, iv: cifradoBlob.iv, ct: cifradoBlob.ct }
    }),
  )

  const tablasDexie = TABLAS.map((t) => db[t])
  await db.transaction('rw', [...tablasDexie, db.adjuntosBlobs, db.meta], async () => {
    for (const tabla of TABLAS) {
      await db[tabla].clear()
      await db[tabla].bulkPut(filasPorTabla.get(tabla)!)
    }
    await db.adjuntosBlobs.clear()
    await db.adjuntosBlobs.bulkPut(filasBlobs)
    // El respaldo trae su propio catálogo: no volver a precargar el default.
    await db.meta.put({ clave: CLAVES_META.catalogoCargado, valor: true })
  })

  limpiarCachesDeDominio()
}

// ── Recordatorio de respaldo (regla de los 30 días) ─────────────────────────

const DIAS_RECORDATORIO = 30

export async function obtenerFechaUltimoRespaldo(): Promise<string | null> {
  return (await obtenerConfigSeguridad())?.fechaUltimoRespaldo ?? null
}

export async function debeRecordarRespaldo(): Promise<boolean> {
  const config = await obtenerConfigSeguridad()
  if (!config) return false
  const dias = (iso: string | null | undefined) =>
    iso ? (Date.now() - new Date(iso).getTime()) / 86_400_000 : Infinity
  if (dias(config.fechaUltimoRespaldo) < DIAS_RECORDATORIO) return false
  const pospuesto = await obtenerMeta<string>(
    CLAVES_META.recordatorioRespaldoPospuesto,
  )
  return dias(pospuesto) >= DIAS_RECORDATORIO
}

export async function posponerRecordatorioRespaldo(): Promise<void> {
  await guardarMeta(
    CLAVES_META.recordatorioRespaldoPospuesto,
    new Date().toISOString(),
  )
}

// ── Zona peligrosa ──────────────────────────────────────────────────────────

/** Borra la base completa (datos, adjuntos, configuración de seguridad).
 *  El llamador debe recargar la app: vuelve al estado de primer arranque. */
export async function borrarTodosLosDatos(): Promise<void> {
  limpiarSesion()
  await db.delete()
}
