import type { Analito, FlagAnalito } from './types'

export function calcularFlag(valor: number, analito: Analito): FlagAnalito | null {
  if (analito.rangoRefMin != null && valor < analito.rangoRefMin) return 'bajo'
  if (analito.rangoRefMax != null && valor > analito.rangoRefMax) return 'alto'
  if (analito.rangoRefMin != null || analito.rangoRefMax != null) return 'normal'
  return null
}
