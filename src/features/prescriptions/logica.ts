import {
  entregasMedicamentoRepo,
  formulasRepo,
  medicamentosRecetadosRepo,
} from '../../data'
import {
  generarEntregaRolling,
  generarEntregasMensuales,
} from '../../domain/entregas'
import type { Formula, MedicamentoRecetado } from '../../domain/types'

/** Guarda una fórmula con sus medicamentos recetados y genera las entregas:
 *  N mensuales si tiene vigencia, o la primera rolling si es indefinida. */
export async function guardarFormulaConMedicamentos(
  formula: Formula,
  meds: MedicamentoRecetado[],
): Promise<void> {
  await formulasRepo.guardar(formula)
  for (const med of meds) {
    await medicamentosRecetadosRepo.guardar(med)
    const entregas = formula.vigenciaMeses
      ? generarEntregasMensuales(med.id, formula.fechaEmision, formula.vigenciaMeses)
      : [generarEntregaRolling(med.id, formula.fechaEmision)]
    await entregasMedicamentoRepo.guardarVarios(entregas)
  }
}
