// Datos de ejemplo que recrean los casos del spec: la cita del internista del
// 21/08/2026 con su checklist completo, 3 pruebas de esfuerzo con PDF, 3
// perfiles lipídicos con la tendencia 240→230, fórmulas de varias vigencias y
// suficientes eventos futuros para poblar el panel de actividad.
import { addDays, format, subDays, subMonths, subYears } from 'date-fns'
import { nuevoId } from '../crypto'
import {
  adjuntosRepo,
  analitosRepo,
  citasRepo,
  entregasMedicamentoRepo,
  formulasRepo,
  medicamentosCatalogoRepo,
  medicamentosRecetadosRepo,
  ordenesExamenRepo,
  profesionalesRepo,
  resultadosAnalitoRepo,
  resultadosExamenRepo,
  tiposExamenRepo,
} from '../data'
import { generarEntregasMensuales } from '../domain/entregas'
import { calcularFlag } from '../domain/analitos'
import { cargarCatalogoPorDefecto } from './cargarCatalogo'
import { crearPdfEjemplo } from './pdfEjemplo'
import type {
  Analito,
  Cita,
  EntregaMedicamento,
  Formula,
  MedicamentoRecetado,
  Profesional,
  ResultadoAnalito,
  ResultadoExamen,
  TipoExamen,
} from '../domain/types'

const fmt = (d: Date) => format(d, 'yyyy-MM-dd')

export async function cargarDatosEjemplo(): Promise<void> {
  await cargarCatalogoPorDefecto()

  const [tipos, analitos, medsCatalogo] = await Promise.all([
    tiposExamenRepo.listar(),
    analitosRepo.listar(),
    medicamentosCatalogoRepo.listar(),
  ])
  const tipoPorNombre = (nombre: string) =>
    tipos.find((t) => t.nombre === nombre)
  const medPorNombre = (nombre: string) => {
    const med = medsCatalogo.find((m) => m.nombre === nombre)
    if (!med) throw new Error(`Medicamento del catálogo no encontrado: ${nombre}`)
    return med
  }
  const analitosDe = (tipoId: string) =>
    analitos.filter((a) => a.tipoExamenId === tipoId)
  const analitoDe = (tipoId: string, nombre: string) => {
    const a = analitosDe(tipoId).find((x) => x.nombre === nombre)
    if (!a) throw new Error(`Analito no encontrado: ${nombre}`)
    return a
  }

  // ── Tipos de examen extra (cualitativos, con histórico repetido) ──────────
  async function asegurarTipo(
    nombre: string,
    categoria: TipoExamen['categoria'],
  ): Promise<TipoExamen> {
    const existente = tipoPorNombre(nombre)
    if (existente) return existente
    const nuevo: TipoExamen = {
      id: nuevoId(),
      nombre,
      categoria,
      esCuantitativo: false,
    }
    await tiposExamenRepo.guardar(nuevo)
    return nuevo
  }
  const tipoEsfuerzo = await asegurarTipo('Prueba de esfuerzo', 'procedimiento')
  const tipoEcocardio = await asegurarTipo('Ecocardiograma', 'imagen')
  const tipoLipidico = tipoPorNombre('Perfil lipídico')!
  const tipoGlicemia = tipoPorNombre('Glicemia y HbA1c')!
  const tipoHemograma = tipoPorNombre('Hemograma')!

  const hoy = new Date()

  // ── Profesionales ──────────────────────────────────────────────────────────
  const internista: Profesional = {
    id: nuevoId(),
    nombre: 'Dr. Carlos Mejía',
    especialidad: 'Medicina interna',
    institucion: 'Clínica del Norte',
    telefono: '601 555 0101',
  }
  const cardiologa: Profesional = {
    id: nuevoId(),
    nombre: 'Dra. Laura Gómez',
    especialidad: 'Cardiología',
    institucion: 'Instituto Cardiovascular',
  }
  const endocrinologo: Profesional = {
    id: nuevoId(),
    nombre: 'Dr. Andrés Torres',
    especialidad: 'Endocrinología',
    institucion: 'Centro Médico Andino',
  }
  const oftalmologa: Profesional = {
    id: nuevoId(),
    nombre: 'Dra. Marta Salazar',
    especialidad: 'Oftalmología',
  }
  const general: Profesional = {
    id: nuevoId(),
    nombre: 'Dr. Jorge Pineda',
    especialidad: 'Medicina general',
    institucion: 'EPS Sede Centro',
  }
  await profesionalesRepo.guardarVarios([
    internista,
    cardiologa,
    endocrinologo,
    oftalmologa,
    general,
  ])

  // ── Citas ──────────────────────────────────────────────────────────────────
  const citaInternistaPasada: Cita = {
    id: nuevoId(),
    profesionalId: internista.id,
    fechaHora: `${fmt(subMonths(hoy, 2))}T11:00`,
    lugar: 'Clínica del Norte, consultorio 402',
    modalidad: 'presencial',
    motivo: 'Control metabólico',
    estado: 'asistida',
    notasDeLaConsulta:
      'Ordena perfil lipídico y glicemia para revisar en el próximo control. Ajusta atorvastatina.',
  }
  const citaInternista: Cita = {
    id: nuevoId(),
    profesionalId: internista.id,
    fechaHora: '2026-08-21T12:00',
    lugar: 'Clínica del Norte, consultorio 402',
    modalidad: 'presencial',
    motivo: 'Control semestral',
    estado: 'programada',
    notasPreparacion:
      '¿Puedo tomar la levotiroxina con el desayuno?\n¿La meta de LDL sigue siendo 70?',
  }
  const citaCardioPasada: Cita = {
    id: nuevoId(),
    profesionalId: cardiologa.id,
    fechaHora: `${fmt(subMonths(hoy, 13))}T09:00`,
    modalidad: 'presencial',
    motivo: 'Valoración cardiovascular anual',
    estado: 'asistida',
  }
  const citaCardio: Cita = {
    id: nuevoId(),
    profesionalId: cardiologa.id,
    fechaHora: `${fmt(addDays(hoy, 3))}T10:00`,
    lugar: 'Instituto Cardiovascular, piso 3',
    modalidad: 'presencial',
    motivo: 'Lectura de ecocardiograma',
    estado: 'programada',
  }
  const citaEndo: Cita = {
    id: nuevoId(),
    profesionalId: endocrinologo.id,
    fechaHora: `${fmt(addDays(hoy, 12))}T08:30`,
    modalidad: 'virtual',
    motivo: 'Ajuste de dosis tiroidea',
    estado: 'programada',
  }
  const citaOftalmo: Cita = {
    id: nuevoId(),
    profesionalId: oftalmologa.id,
    fechaHora: `${fmt(addDays(hoy, 55))}T15:00`,
    modalidad: 'presencial',
    motivo: 'Fondo de ojo anual',
    estado: 'programada',
  }
  const citaGeneralPasada: Cita = {
    id: nuevoId(),
    profesionalId: general.id,
    fechaHora: `${fmt(subMonths(hoy, 1))}T07:30`,
    modalidad: 'presencial',
    motivo: 'Certificado y remisiones',
    estado: 'asistida',
  }
  await citasRepo.guardarVarios([
    citaInternistaPasada,
    citaInternista,
    citaCardioPasada,
    citaCardio,
    citaEndo,
    citaOftalmo,
    citaGeneralPasada,
  ])

  // ── Fórmulas, recetas y entregas ───────────────────────────────────────────
  const formulas: Formula[] = []
  const recetados: MedicamentoRecetado[] = []
  const entregas: EntregaMedicamento[] = []

  function agregarFormula(
    formula: Omit<Formula, 'id'>,
    meds: {
      nombre: string
      dosis: string
      frecuencia: string
      cantidadPorEntrega: string
      entregasReclamadas?: number
    }[],
  ): Formula {
    const f: Formula = { id: nuevoId(), ...formula }
    formulas.push(f)
    for (const med of meds) {
      const receta: MedicamentoRecetado = {
        id: nuevoId(),
        formulaId: f.id,
        medicamentoCatalogoId: medPorNombre(med.nombre).id,
        dosis: med.dosis,
        frecuencia: med.frecuencia,
        cantidadPorEntrega: med.cantidadPorEntrega,
      }
      recetados.push(receta)
      const cuotas: EntregaMedicamento[] =
        f.vigenciaMeses != null
          ? generarEntregasMensuales(receta.id, f.fechaEmision, f.vigenciaMeses)
          : [...Array(4)].map((_, i) => ({
              id: nuevoId(),
              medicamentoRecetadoId: receta.id,
              fechaProgramada: fmt(subMonths(hoy, 3 - i)),
              fechaReclamoReal: null,
              estado: 'pendiente',
            }))
      cuotas.forEach((cuota, i) => {
        if (i < (med.entregasReclamadas ?? 0)) {
          cuota.estado = 'reclamada'
          cuota.fechaReclamoReal = cuota.fechaProgramada
        }
      })
      entregas.push(...cuotas)
    }
    return f
  }

  // 6 meses (criterio 8): genera 6 entregas mensuales por medicamento
  agregarFormula(
    {
      citaId: citaInternistaPasada.id,
      profesionalId: internista.id,
      fechaEmision: fmt(subMonths(hoy, 2)),
      vigenciaMeses: 6,
      estado: 'activa',
      numeroFormula: 'INT-2026-0412',
      observaciones: 'Control con laboratorios en 6 meses.',
    },
    [
      {
        nombre: 'Metformina 850mg',
        dosis: '1 tableta',
        frecuencia: 'cada 12 horas',
        cantidadPorEntrega: '60 tabletas',
        entregasReclamadas: 2,
      },
      {
        nombre: 'Atorvastatina 40mg',
        dosis: '1 tableta',
        frecuencia: 'cada noche',
        cantidadPorEntrega: '30 tabletas',
        entregasReclamadas: 2,
      },
    ],
  )

  // Vence en ~10 días (criterio 7)
  agregarFormula(
    {
      citaId: null,
      profesionalId: cardiologa.id,
      fechaEmision: fmt(subDays(hoy, 20)),
      vigenciaMeses: 1,
      estado: 'activa',
      numeroFormula: 'CAR-2026-1187',
    },
    [
      {
        nombre: 'Metoprolol 50mg',
        dosis: '1 tableta',
        frecuencia: 'cada mañana',
        cantidadPorEntrega: '30 tabletas',
        entregasReclamadas: 1,
      },
    ],
  )

  // Vigencia indefinida (modo rolling): 3 entregas reclamadas + la actual pendiente
  agregarFormula(
    {
      citaId: null,
      profesionalId: endocrinologo.id,
      fechaEmision: fmt(subMonths(hoy, 3)),
      vigenciaMeses: null,
      estado: 'activa',
      numeroFormula: 'END-2026-0093',
      observaciones: 'Tratamiento crónico, entrega mensual.',
    },
    [
      {
        nombre: 'Levotiroxina 50mcg',
        dosis: '1 tableta',
        frecuencia: 'en ayunas',
        cantidadPorEntrega: '30 tabletas',
        entregasReclamadas: 3,
      },
    ],
  )

  // Vencida hace meses: candidata a "Renovar"
  agregarFormula(
    {
      citaId: null,
      profesionalId: internista.id,
      fechaEmision: fmt(subMonths(hoy, 9)),
      vigenciaMeses: 6,
      estado: 'vencida',
      numeroFormula: 'INT-2025-2201',
    },
    [
      {
        nombre: 'Losartán 50mg',
        dosis: '1 tableta',
        frecuencia: 'cada mañana',
        cantidadPorEntrega: '30 tabletas',
        entregasReclamadas: 6,
      },
    ],
  )

  await formulasRepo.guardarVarios(formulas)
  await medicamentosRecetadosRepo.guardarVarios(recetados)
  await entregasMedicamentoRepo.guardarVarios(entregas)

  // ── Órdenes de examen (cadena cita origen → orden → cita destino) ─────────
  const ordenLipidico = {
    id: nuevoId(),
    tipoExamenId: tipoLipidico.id,
    citaOrigenId: citaInternistaPasada.id,
    citaDestinoId: citaInternista.id,
    fechaSolicitud: fmt(subMonths(hoy, 2)),
    fechaLimite: '2026-08-14',
    estado: 'con_resultado' as const,
  }
  const ordenGlicemia = {
    id: nuevoId(),
    tipoExamenId: tipoGlicemia.id,
    citaOrigenId: citaInternistaPasada.id,
    citaDestinoId: citaInternista.id,
    fechaSolicitud: fmt(subMonths(hoy, 2)),
    fechaLimite: fmt(addDays(hoy, 15)),
    estado: 'pendiente_agendar' as const,
  }
  const ordenEcocardio = {
    id: nuevoId(),
    tipoExamenId: tipoEcocardio.id,
    citaOrigenId: citaCardioPasada.id,
    citaDestinoId: citaCardio.id,
    fechaSolicitud: fmt(subMonths(hoy, 1)),
    fechaLimite: fmt(addDays(hoy, 2)),
    estado: 'agendado' as const,
  }
  await ordenesExamenRepo.guardarVarios([
    ordenLipidico,
    ordenGlicemia,
    ordenEcocardio,
  ])

  // ── Resultados ─────────────────────────────────────────────────────────────
  const resultados: ResultadoExamen[] = []
  const valores: ResultadoAnalito[] = []
  const adjuntosPendientes: {
    resultadoId: string
    nombre: string
    pdf: Uint8Array
  }[] = []

  function agregarResultado(
    resultado: Omit<ResultadoExamen, 'id'>,
    medidas?: { analito: Analito; valor: number }[],
    pdf?: { nombre: string; titulo: string; lineas: string[] },
  ): void {
    const r: ResultadoExamen = { id: nuevoId(), ...resultado }
    resultados.push(r)
    for (const medida of medidas ?? []) {
      valores.push({
        id: nuevoId(),
        resultadoExamenId: r.id,
        analitoId: medida.analito.id,
        valorNumerico: medida.valor,
        flag: calcularFlag(medida.valor, medida.analito),
      })
    }
    if (pdf) {
      adjuntosPendientes.push({
        resultadoId: r.id,
        nombre: pdf.nombre,
        pdf: crearPdfEjemplo(pdf.titulo, pdf.lineas),
      })
    }
  }

  // 3 perfiles lipídicos: tendencia 240 → 230 en colesterol total (criterio 4)
  const ct = analitoDe(tipoLipidico.id, 'Colesterol total')
  const ldl = analitoDe(tipoLipidico.id, 'LDL')
  const hdl = analitoDe(tipoLipidico.id, 'HDL')
  const tg = analitoDe(tipoLipidico.id, 'Triglicéridos')

  agregarResultado(
    {
      tipoExamenId: tipoLipidico.id,
      fechaRealizacion: fmt(subYears(hoy, 2)),
      centro: 'Lab Central',
      conclusion: 'Dislipidemia mixta.',
    },
    [
      { analito: ct, valor: 250 },
      { analito: ldl, valor: 165 },
      { analito: hdl, valor: 38 },
      { analito: tg, valor: 210 },
    ],
  )
  agregarResultado(
    {
      tipoExamenId: tipoLipidico.id,
      fechaRealizacion: fmt(subYears(hoy, 1)),
      centro: 'Lab Central',
      conclusion: 'Mejoría parcial con estatina.',
    },
    [
      { analito: ct, valor: 240 },
      { analito: ldl, valor: 160 },
      { analito: hdl, valor: 40 },
      { analito: tg, valor: 190 },
    ],
  )
  agregarResultado(
    {
      ordenExamenId: ordenLipidico.id,
      tipoExamenId: tipoLipidico.id,
      fechaRealizacion: fmt(subDays(hoy, 7)),
      centro: 'Lab Central',
      conclusion: 'Tendencia favorable, aún fuera de meta.',
    },
    [
      { analito: ct, valor: 230 },
      { analito: ldl, valor: 150 },
      { analito: hdl, valor: 44 },
      { analito: tg, valor: 170 },
    ],
    {
      nombre: 'perfil-lipidico.pdf',
      titulo: 'Perfil lipidico',
      lineas: [
        'Lab Central - Quimica sanguinea',
        `Fecha: ${fmt(subDays(hoy, 7))}`,
        '',
        'Colesterol total: 230 mg/dL (ref < 200)',
        'LDL: 150 mg/dL (ref < 100)',
        'HDL: 44 mg/dL (ref > 40)',
        'Trigliceridos: 170 mg/dL (ref < 150)',
      ],
    },
  )

  // 3 pruebas de esfuerzo con PDF, histórico de varios años (criterio 5)
  const pruebasEsfuerzo: { fecha: Date; mets: number; nota: string }[] = [
    { fecha: subYears(hoy, 4), mets: 9, nota: 'Prueba negativa para isquemia.' },
    { fecha: subYears(hoy, 2), mets: 10, nota: 'Sin cambios isquémicos.' },
    {
      fecha: subMonths(hoy, 6),
      mets: 11,
      nota: 'Respuesta presora normal. Buena capacidad funcional.',
    },
  ]
  for (const prueba of pruebasEsfuerzo) {
    agregarResultado(
      {
        tipoExamenId: tipoEsfuerzo.id,
        fechaRealizacion: fmt(prueba.fecha),
        centro: 'Unidad de Cardiología',
        conclusion: `${prueba.nota} Capacidad funcional ${prueba.mets} METs.`,
      },
      undefined,
      {
        nombre: `prueba-esfuerzo-${format(prueba.fecha, 'yyyy')}.pdf`,
        titulo: 'Prueba de esfuerzo (Bruce)',
        lineas: [
          'Unidad de Cardiologia',
          `Fecha: ${fmt(prueba.fecha)}`,
          '',
          `Capacidad funcional: ${prueba.mets} METs`,
          'Frecuencia maxima alcanzada: 92% de la teorica',
          prueba.nota,
        ],
      },
    )
  }

  // Glicemia reciente con flags fuera de rango (actividad reciente destacada)
  agregarResultado(
    {
      tipoExamenId: tipoGlicemia.id,
      fechaRealizacion: fmt(subDays(hoy, 7)),
      centro: 'Lab Central',
      conclusion: 'Glucemia limítrofe: correlacionar con HbA1c.',
    },
    [
      { analito: analitoDe(tipoGlicemia.id, 'Glucosa en ayunas'), valor: 105 },
      { analito: analitoDe(tipoGlicemia.id, 'HbA1c'), valor: 6.1 },
    ],
  )

  // Hemograma normal (para contraste sin flags)
  agregarResultado(
    {
      tipoExamenId: tipoHemograma.id,
      fechaRealizacion: fmt(subMonths(hoy, 1)),
      centro: 'EPS Sede Centro',
    },
    [
      { analito: analitoDe(tipoHemograma.id, 'Hemoglobina'), valor: 14.5 },
      { analito: analitoDe(tipoHemograma.id, 'Hematocrito'), valor: 43 },
      { analito: analitoDe(tipoHemograma.id, 'Leucocitos'), valor: 6.8 },
      { analito: analitoDe(tipoHemograma.id, 'Plaquetas'), valor: 250 },
    ],
  )

  await resultadosExamenRepo.guardarVarios(resultados)
  await resultadosAnalitoRepo.guardarVarios(valores)
  for (const adj of adjuntosPendientes) {
    await adjuntosRepo.guardar(
      {
        id: nuevoId(),
        entidadTipo: 'resultadoExamen',
        entidadId: adj.resultadoId,
        nombreArchivo: adj.nombre,
        tipoMime: 'application/pdf',
        tamanoBytes: adj.pdf.byteLength,
      },
      adj.pdf,
    )
  }

  // Meta personal de LDL: dibuja la línea de meta en Tendencias
  await analitosRepo.guardar({ ...ldl, metaPersonal: 70 })
}
