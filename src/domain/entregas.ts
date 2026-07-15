import { addMonths, format, parseISO } from 'date-fns'
import { nuevoId } from '../crypto'
import type { EntregaMedicamento } from './types'

export function generarEntregasMensuales(
  medicamentoRecetadoId: string,
  fechaEmision: string,
  vigenciaMeses: number,
): EntregaMedicamento[] {
  // parseISO trata 'yyyy-MM-dd' como medianoche LOCAL; new Date() lo trataría
  // como UTC y en zonas negativas correría las entregas un día hacia atrás.
  const base = parseISO(fechaEmision)
  const entregas: EntregaMedicamento[] = []
  for (let i = 0; i < vigenciaMeses; i++) {
    entregas.push({
      id: nuevoId(),
      medicamentoRecetadoId,
      fechaProgramada: format(addMonths(base, i), 'yyyy-MM-dd'),
      fechaReclamoReal: null,
      estado: 'pendiente',
    })
  }
  return entregas
}

export function generarEntregaRolling(
  medicamentoRecetadoId: string,
  fechaProgramada: string,
): EntregaMedicamento {
  return {
    id: nuevoId(),
    medicamentoRecetadoId,
    fechaProgramada,
    fechaReclamoReal: null,
    estado: 'pendiente',
  }
}
