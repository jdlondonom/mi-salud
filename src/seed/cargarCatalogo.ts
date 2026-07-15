import { nuevoId } from '../crypto'
import {
  tiposExamenRepo,
  analitosRepo,
  medicamentosCatalogoRepo,
} from '../data'
import { CLAVES_META, obtenerMeta, guardarMeta } from '../data/meta'
import { TIPOS_EXAMEN_SEED, MEDICAMENTOS_SEED } from './catalogoClinico'
import type { TipoExamen, Analito, MedicamentoCatalogo } from '../domain/types'

export async function cargarCatalogoPorDefecto(): Promise<void> {
  const ya = await obtenerMeta<boolean>(CLAVES_META.catalogoCargado)
  if (ya) return

  const tipos: TipoExamen[] = []
  const analitos: Analito[] = []

  for (const seed of TIPOS_EXAMEN_SEED) {
    const tipoId = nuevoId()
    tipos.push({
      id: tipoId,
      nombre: seed.nombre,
      categoria: seed.categoria,
      esCuantitativo: seed.esCuantitativo,
    })
    if (seed.analitos) {
      for (const a of seed.analitos) {
        analitos.push({ id: nuevoId(), tipoExamenId: tipoId, ...a })
      }
    }
  }

  const meds: MedicamentoCatalogo[] = MEDICAMENTOS_SEED.map((m) => ({
    id: nuevoId(),
    ...m,
  }))

  await tiposExamenRepo.guardarVarios(tipos)
  await analitosRepo.guardarVarios(analitos)
  await medicamentosCatalogoRepo.guardarVarios(meds)
  await guardarMeta(CLAVES_META.catalogoCargado, true)
}
