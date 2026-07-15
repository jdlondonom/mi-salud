import type { TipoExamen, Analito, MedicamentoCatalogo } from '../domain/types'

interface TipoExamenSeed extends Omit<TipoExamen, 'id'> {
  analitos?: Omit<Analito, 'id' | 'tipoExamenId'>[]
}

export const TIPOS_EXAMEN_SEED: TipoExamenSeed[] = [
  {
    nombre: 'Perfil lipídico',
    categoria: 'laboratorio',
    esCuantitativo: true,
    analitos: [
      { nombre: 'Colesterol total', unidad: 'mg/dL', rangoRefMin: null, rangoRefMax: 200 },
      { nombre: 'LDL', unidad: 'mg/dL', rangoRefMin: null, rangoRefMax: 100 },
      { nombre: 'HDL', unidad: 'mg/dL', rangoRefMin: 40, rangoRefMax: null },
      { nombre: 'Triglicéridos', unidad: 'mg/dL', rangoRefMin: null, rangoRefMax: 150 },
    ],
  },
  {
    nombre: 'Glicemia y HbA1c',
    categoria: 'laboratorio',
    esCuantitativo: true,
    analitos: [
      { nombre: 'Glucosa en ayunas', unidad: 'mg/dL', rangoRefMin: 70, rangoRefMax: 100 },
      { nombre: 'HbA1c', unidad: '%', rangoRefMin: null, rangoRefMax: 5.7 },
    ],
  },
  {
    nombre: 'Perfil tiroideo',
    categoria: 'laboratorio',
    esCuantitativo: true,
    analitos: [
      { nombre: 'TSH', unidad: 'mUI/L', rangoRefMin: 0.4, rangoRefMax: 4.0 },
      { nombre: 'T4 libre', unidad: 'ng/dL', rangoRefMin: 0.8, rangoRefMax: 1.8 },
      { nombre: 'T3', unidad: 'pg/mL', rangoRefMin: 2.3, rangoRefMax: 4.2 },
    ],
  },
  {
    nombre: 'Función renal',
    categoria: 'laboratorio',
    esCuantitativo: true,
    analitos: [
      { nombre: 'Creatinina', unidad: 'mg/dL', rangoRefMin: 0.6, rangoRefMax: 1.2 },
      { nombre: 'BUN', unidad: 'mg/dL', rangoRefMin: 7, rangoRefMax: 20 },
      { nombre: 'TFG estimada', unidad: 'mL/min', rangoRefMin: 90, rangoRefMax: null },
    ],
  },
  {
    nombre: 'Función hepática',
    categoria: 'laboratorio',
    esCuantitativo: true,
    analitos: [
      { nombre: 'ALT (TGP)', unidad: 'U/L', rangoRefMin: null, rangoRefMax: 40 },
      { nombre: 'AST (TGO)', unidad: 'U/L', rangoRefMin: null, rangoRefMax: 40 },
      { nombre: 'Bilirrubina total', unidad: 'mg/dL', rangoRefMin: null, rangoRefMax: 1.2 },
      { nombre: 'Bilirrubina directa', unidad: 'mg/dL', rangoRefMin: null, rangoRefMax: 0.3 },
      { nombre: 'Fosfatasa alcalina', unidad: 'U/L', rangoRefMin: 44, rangoRefMax: 147 },
      { nombre: 'GGT', unidad: 'U/L', rangoRefMin: null, rangoRefMax: 55 },
    ],
  },
  {
    nombre: 'Hemograma',
    categoria: 'laboratorio',
    esCuantitativo: true,
    analitos: [
      { nombre: 'Hemoglobina', unidad: 'g/dL', rangoRefMin: 12, rangoRefMax: 17 },
      { nombre: 'Hematocrito', unidad: '%', rangoRefMin: 36, rangoRefMax: 50 },
      { nombre: 'Leucocitos', unidad: 'x10³/µL', rangoRefMin: 4.5, rangoRefMax: 11 },
      { nombre: 'Plaquetas', unidad: 'x10³/µL', rangoRefMin: 150, rangoRefMax: 400 },
    ],
  },
  { nombre: 'Parcial de orina', categoria: 'laboratorio', esCuantitativo: false },
  { nombre: 'Electrocardiograma', categoria: 'procedimiento', esCuantitativo: false },
  { nombre: 'Radiografía de tórax', categoria: 'imagen', esCuantitativo: false },
  { nombre: 'Ecografía abdominal', categoria: 'imagen', esCuantitativo: false },
]

export const MEDICAMENTOS_SEED: Omit<MedicamentoCatalogo, 'id'>[] = [
  { nombre: 'Metformina 850mg', principioActivo: 'Metformina', concentracion: '850mg', formaFarmaceutica: 'tableta' },
  { nombre: 'Losartán 50mg', principioActivo: 'Losartán', concentracion: '50mg', formaFarmaceutica: 'tableta' },
  { nombre: 'Atorvastatina 40mg', principioActivo: 'Atorvastatina', concentracion: '40mg', formaFarmaceutica: 'tableta' },
  { nombre: 'Amlodipino 5mg', principioActivo: 'Amlodipino', concentracion: '5mg', formaFarmaceutica: 'tableta' },
  { nombre: 'Levotiroxina 50mcg', principioActivo: 'Levotiroxina', concentracion: '50mcg', formaFarmaceutica: 'tableta' },
  { nombre: 'Omeprazol 20mg', principioActivo: 'Omeprazol', concentracion: '20mg', formaFarmaceutica: 'capsula' },
  { nombre: 'ASA 100mg', principioActivo: 'Ácido acetilsalicílico', concentracion: '100mg', formaFarmaceutica: 'tableta' },
  { nombre: 'Metoprolol 50mg', principioActivo: 'Metoprolol', concentracion: '50mg', formaFarmaceutica: 'tableta' },
  { nombre: 'Hidroclorotiazida 25mg', principioActivo: 'Hidroclorotiazida', concentracion: '25mg', formaFarmaceutica: 'tableta' },
  { nombre: 'Insulina Glargina', principioActivo: 'Insulina Glargina', formaFarmaceutica: 'inyeccion' },
]
