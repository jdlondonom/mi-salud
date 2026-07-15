// Las 13 entidades del modelo de datos. Todas (salvo la configuración de
// seguridad, que no contiene secretos) se persisten cifradas.

export type EstadoCita = 'programada' | 'asistida' | 'cancelada' | 'reprogramada'
export type EstadoFormula = 'activa' | 'vencida' | 'anulada'
export type FormaFarmaceutica =
  | 'tableta'
  | 'capsula'
  | 'inyeccion'
  | 'gotas'
  | 'inhalador'
  | 'otra'
export type EstadoEntrega = 'pendiente' | 'reclamada' | 'no_reclamada'
export type CategoriaExamen = 'laboratorio' | 'imagen' | 'procedimiento' | 'otro'
export type EstadoOrden =
  | 'pendiente_agendar'
  | 'agendado'
  | 'realizado'
  | 'con_resultado'
  | 'presentado'
export type FlagAnalito = 'bajo' | 'normal' | 'alto'
export type EntidadConAdjuntos = 'resultadoExamen' | 'cita' | 'formula'

export interface Profesional {
  id: string
  nombre: string
  especialidad: string
  institucion?: string
  telefono?: string
  notas?: string
  archivado?: boolean
}

export interface Cita {
  id: string
  profesionalId: string
  fechaHora: string // ISO local
  lugar?: string
  modalidad?: 'presencial' | 'virtual'
  motivo?: string
  estado: EstadoCita
  notasPreparacion?: string
  notasDeLaConsulta?: string
  citaOrigenId?: string | null
}

export interface Formula {
  id: string
  citaId?: string | null
  profesionalId: string
  fechaEmision: string
  /** null = vigencia indefinida (entregas en modo rolling) */
  vigenciaMeses: number | null
  estado: EstadoFormula
  numeroFormula?: string
  observaciones?: string
}

export interface MedicamentoCatalogo {
  id: string
  nombre: string
  principioActivo?: string
  concentracion?: string
  formaFarmaceutica: FormaFarmaceutica
  unidadDeEntrega?: string
  notas?: string
  archivado?: boolean
}

export interface MedicamentoRecetado {
  id: string
  formulaId: string
  medicamentoCatalogoId: string
  dosis: string
  frecuencia: string
  cantidadPorEntrega?: string
  indicaciones?: string
}

export interface EntregaMedicamento {
  id: string
  medicamentoRecetadoId: string
  fechaProgramada: string
  fechaReclamoReal?: string | null
  estado: EstadoEntrega
}

export interface TipoExamen {
  id: string
  nombre: string
  categoria: CategoriaExamen
  esCuantitativo: boolean
  archivado?: boolean
}

export interface Analito {
  id: string
  tipoExamenId: string
  nombre: string
  unidad: string
  rangoRefMin?: number | null
  rangoRefMax?: number | null
  metaPersonal?: number | null
  archivado?: boolean
}

export interface OrdenExamen {
  id: string
  tipoExamenId: string
  citaOrigenId?: string | null
  citaDestinoId?: string | null
  fechaSolicitud: string
  fechaLimite?: string | null
  estado: EstadoOrden
}

export interface ResultadoExamen {
  id: string
  ordenExamenId?: string | null // null para históricos cargados sin orden
  tipoExamenId: string
  fechaRealizacion: string
  centro?: string
  conclusion?: string
}

export interface ResultadoAnalito {
  id: string
  resultadoExamenId: string
  analitoId: string
  valorNumerico: number
  /** Calculado contra el rango vigente al momento de guardar y persistido:
   *  el histórico no cambia si el rango se edita después. */
  flag: FlagAnalito | null
}

export interface AdjuntoMeta {
  id: string
  entidadTipo: EntidadConAdjuntos
  entidadId: string
  nombreArchivo: string
  tipoMime: string
  tamanoBytes: number
}
