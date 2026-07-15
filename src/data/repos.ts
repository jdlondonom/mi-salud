import { db } from './internal/db'
import { AlmacenCifrado } from './internal/encryptedStore'
import { cifrarBytes, cifrarRegistro, descifrarBytes } from '../crypto'
import { alBloquearSesion, claveDeSesion } from './session'
import type {
  AdjuntoMeta,
  Analito,
  Cita,
  EntidadConAdjuntos,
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

export const profesionalesRepo = new AlmacenCifrado<Profesional>(
  'profesionales',
  db.profesionales,
)
export const citasRepo = new AlmacenCifrado<Cita>('citas', db.citas)
export const formulasRepo = new AlmacenCifrado<Formula>('formulas', db.formulas)
export const medicamentosCatalogoRepo = new AlmacenCifrado<MedicamentoCatalogo>(
  'medicamentosCatalogo',
  db.medicamentosCatalogo,
)
export const medicamentosRecetadosRepo = new AlmacenCifrado<MedicamentoRecetado>(
  'medicamentosRecetados',
  db.medicamentosRecetados,
)
export const entregasMedicamentoRepo = new AlmacenCifrado<EntregaMedicamento>(
  'entregasMedicamento',
  db.entregasMedicamento,
)
export const tiposExamenRepo = new AlmacenCifrado<TipoExamen>(
  'tiposExamen',
  db.tiposExamen,
)
export const analitosRepo = new AlmacenCifrado<Analito>('analitos', db.analitos)
export const ordenesExamenRepo = new AlmacenCifrado<OrdenExamen>(
  'ordenesExamen',
  db.ordenesExamen,
)
export const resultadosExamenRepo = new AlmacenCifrado<ResultadoExamen>(
  'resultadosExamen',
  db.resultadosExamen,
)
export const resultadosAnalitoRepo = new AlmacenCifrado<ResultadoAnalito>(
  'resultadosAnalito',
  db.resultadosAnalito,
)

/** Invalida todos los cachés descifrados sin bloquear la sesión. Necesario
 *  tras reemplazar el contenido de la base (importar un respaldo). */
export function limpiarCachesDeDominio(): void {
  for (const repo of [
    profesionalesRepo,
    citasRepo,
    formulasRepo,
    medicamentosCatalogoRepo,
    medicamentosRecetadosRepo,
    entregasMedicamentoRepo,
    tiposExamenRepo,
    analitosRepo,
    ordenesExamenRepo,
    resultadosExamenRepo,
    resultadosAnalitoRepo,
  ]) {
    repo.limpiarCache()
  }
  metasAdjuntos.limpiarCache()
}

// ── Adjuntos ────────────────────────────────────────────────────────────────
// Metadatos y blob viajan juntos en la API pero viven en tablas separadas:
// listar adjuntos no debe cargar megabytes de PDFs cifrados a memoria.

const metasAdjuntos = new AlmacenCifrado<AdjuntoMeta>('adjuntos', db.adjuntos)

alBloquearSesion(() => metasAdjuntos.limpiarCache())

export const adjuntosRepo = {
  async guardar(meta: AdjuntoMeta, datos: Uint8Array): Promise<void> {
    const mk = claveDeSesion()
    // Cifrado fuera de la transacción (auto-commit de IndexedDB).
    const registroMeta = await cifrarRegistro(mk, 'adjuntos', meta.id, meta)
    const blob = await cifrarBytes(mk, `adjuntosBlobs:${meta.id}`, datos)
    await db.transaction('rw', db.adjuntos, db.adjuntosBlobs, async () => {
      await db.adjuntos.put(registroMeta)
      await db.adjuntosBlobs.put({ id: meta.id, iv: blob.iv, ct: blob.ct })
    })
  },

  async obtenerMeta(id: string): Promise<AdjuntoMeta | undefined> {
    return metasAdjuntos.obtener(id)
  },

  async listarTodos(): Promise<AdjuntoMeta[]> {
    return metasAdjuntos.listar()
  },

  async listarPorEntidad(
    entidadTipo: EntidadConAdjuntos,
    entidadId: string,
  ): Promise<AdjuntoMeta[]> {
    return metasAdjuntos.filtrar(
      (meta) => meta.entidadTipo === entidadTipo && meta.entidadId === entidadId,
    )
  },

  /** Descifra el contenido bajo demanda; no se cachea (son archivos grandes). */
  async obtenerDatos(id: string): Promise<Uint8Array | undefined> {
    const mk = claveDeSesion()
    const fila = await db.adjuntosBlobs.get(id)
    if (!fila) return undefined
    return descifrarBytes(mk, `adjuntosBlobs:${id}`, fila.iv, fila.ct)
  },

  async eliminar(id: string): Promise<void> {
    claveDeSesion()
    await db.transaction('rw', db.adjuntos, db.adjuntosBlobs, async () => {
      await db.adjuntos.delete(id)
      await db.adjuntosBlobs.delete(id)
    })
    metasAdjuntos.limpiarCache()
  },
}
