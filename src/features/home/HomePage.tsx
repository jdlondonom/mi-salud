import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  adjuntosRepo,
  analitosRepo,
  citasRepo,
  debeRecordarRespaldo,
  entregasMedicamentoRepo,
  formulasRepo,
  medicamentosCatalogoRepo,
  medicamentosRecetadosRepo,
  obtenerFechaUltimoRespaldo,
  ordenesExamenRepo,
  posponerRecordatorioRespaldo,
  profesionalesRepo,
  resultadosAnalitoRepo,
  resultadosExamenRepo,
  tiposExamenRepo,
} from '../../data'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import {
  addMonths,
  differenceInDays,
  endOfMonth,
  endOfWeek,
  format,
  isToday,
  parseISO,
  startOfDay,
} from 'date-fns'
import { es } from 'date-fns/locale'
import type {
  AdjuntoMeta,
  Analito,
  Cita,
  EntregaMedicamento,
  FlagAnalito,
  Formula,
  MedicamentoCatalogo,
  MedicamentoRecetado,
  OrdenExamen,
  Profesional,
  ResultadoAnalito,
  ResultadoExamen,
  TipoExamen,
} from '../../domain/types'

// ── Types ───────────────────────────────────────────────────────────────────

type TipoEvento = 'cita' | 'entrega' | 'orden' | 'formula_vence'
type Horizonte = 'atrasado' | 'hoy' | 'semana' | 'mes' | 'despues'

interface EventoProximo {
  tipo: TipoEvento
  fecha: Date
  titulo: string
  subtitulo: string
  id: string
  cita?: Cita
  profesionalId?: string
}

interface ItemReciente {
  fecha: Date
  titulo: string
  subtitulo: string
  icono: string
}

// ── Constants ───────────────────────────────────────────────────────────────

const FILTROS: { valor: TipoEvento | 'todos'; label: string }[] = [
  { valor: 'todos', label: 'Todos' },
  { valor: 'cita', label: 'Citas' },
  { valor: 'entrega', label: 'Entregas' },
  { valor: 'orden', label: 'Exámenes' },
  { valor: 'formula_vence', label: 'Fórmulas' },
]

const HORIZONTE_LABEL: Record<Horizonte, string> = {
  atrasado: 'Atrasado',
  hoy: 'Hoy',
  semana: 'Esta semana',
  mes: 'Este mes',
  despues: 'Más adelante',
}

const HORIZONTE_ORDEN: Horizonte[] = ['atrasado', 'hoy', 'semana', 'mes', 'despues']

const ICONO_TIPO: Record<TipoEvento, string> = {
  cita: 'calendar',
  entrega: 'pill',
  orden: 'flask',
  formula_vence: 'alert',
}

const COLOR_TIPO: Record<TipoEvento, string> = {
  cita: 'text-blue-600',
  entrega: 'text-teal-600',
  orden: 'text-amber-600',
  formula_vence: 'text-red-500',
}

const FLAG_COLORS: Record<FlagAnalito, string> = {
  bajo: 'text-blue-700 bg-blue-50',
  normal: 'text-green-700 bg-green-50',
  alto: 'text-red-700 bg-red-50',
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function badgeUrgencia(dias: number) {
  if (dias < 0) return { bg: 'bg-red-100 text-red-700', texto: 'Vencido' }
  if (dias === 0) return { bg: 'bg-red-100 text-red-700', texto: 'Hoy' }
  if (dias <= 3) return { bg: 'bg-amber-100 text-amber-700', texto: `${dias}d` }
  if (dias <= 15) return { bg: 'bg-teal-100 text-teal-700', texto: `${dias}d` }
  return { bg: 'bg-slate-100 text-slate-500', texto: `${dias}d` }
}

function clasificar(fecha: Date, hoy: Date): Horizonte {
  const t = fecha.getTime()
  if (t < startOfDay(hoy).getTime()) return 'atrasado'
  if (isToday(fecha)) return 'hoy'
  if (t <= endOfWeek(hoy, { weekStartsOn: 1 }).getTime()) return 'semana'
  if (t <= endOfMonth(hoy).getTime()) return 'mes'
  return 'despues'
}

// ── HomePage ────────────────────────────────────────────────────────────────

export function HomePage() {
  const navigate = useNavigate()
  const [citas, setCitas] = useState<Cita[]>([])
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [formulas, setFormulas] = useState<Formula[]>([])
  const [medsRecetados, setMedsRecetados] = useState<MedicamentoRecetado[]>([])
  const [entregas, setEntregas] = useState<EntregaMedicamento[]>([])
  const [medsCatalogo, setMedsCatalogo] = useState<MedicamentoCatalogo[]>([])
  const [ordenes, setOrdenes] = useState<OrdenExamen[]>([])
  const [resultados, setResultados] = useState<ResultadoExamen[]>([])
  const [resultadosAnalito, setResultadosAnalito] = useState<ResultadoAnalito[]>([])
  const [tipos, setTipos] = useState<TipoExamen[]>([])
  const [analitosAll, setAnalitosAll] = useState<Analito[]>([])
  const [filtro, setFiltro] = useState<TipoEvento | 'todos'>('todos')
  const [filtroProf, setFiltroProf] = useState<string>('todos')
  const [citaPrep, setCitaPrep] = useState<Cita | null>(null)
  const [recordarRespaldo, setRecordarRespaldo] = useState<
    'nunca' | 'antiguo' | null
  >(null)

  const cargar = useCallback(async () => {
    const [c, p, f, mr, e, mc, o, r, ra, t, a] = await Promise.all([
      citasRepo.listar(),
      profesionalesRepo.listar(),
      formulasRepo.listar(),
      medicamentosRecetadosRepo.listar(),
      entregasMedicamentoRepo.listar(),
      medicamentosCatalogoRepo.listar(),
      ordenesExamenRepo.listar(),
      resultadosExamenRepo.listar(),
      resultadosAnalitoRepo.listar(),
      tiposExamenRepo.listar(),
      analitosRepo.listar(),
    ])
    setCitas(c)
    setProfesionales(p)
    setFormulas(f)
    setMedsRecetados(mr)
    setEntregas(e)
    setMedsCatalogo(mc)
    setOrdenes(o)
    setResultados(r)
    setResultadosAnalito(ra)
    setTipos(t)
    setAnalitosAll(a)
    // Aviso no intrusivo: solo si ya hay datos que valga la pena respaldar
    const hayDatos = c.length + f.length + r.length > 0
    if (hayDatos && (await debeRecordarRespaldo())) {
      setRecordarRespaldo(
        (await obtenerFechaUltimoRespaldo()) ? 'antiguo' : 'nunca',
      )
    } else {
      setRecordarRespaldo(null)
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const nombreProf = (id: string) =>
    profesionales.find((p) => p.id === id)?.nombre ?? '—'
  const nombreTipo = (id: string) =>
    tipos.find((t) => t.id === id)?.nombre ?? '—'
  const nombreMed = (catId: string) =>
    medsCatalogo.find((m) => m.id === catId)?.nombre ?? '—'

  const hoy = startOfDay(new Date())

  // ── Compute upcoming events ──

  const eventos: EventoProximo[] = []

  for (const c of citas) {
    if (c.estado !== 'programada') continue
    const fecha = new Date(c.fechaHora)
    eventos.push({
      tipo: 'cita',
      fecha,
      titulo: nombreProf(c.profesionalId),
      subtitulo: format(fecha, "EEEE d MMM, h:mm a", { locale: es }),
      id: c.id,
      cita: c,
      profesionalId: c.profesionalId,
    })
  }

  const profDeFormula = (formulaId: string) =>
    formulas.find((f) => f.id === formulaId)?.profesionalId
  const profDeCita = (citaId: string | null | undefined) =>
    citaId ? citas.find((c) => c.id === citaId)?.profesionalId : undefined

  for (const e of entregas) {
    if (e.estado !== 'pendiente') continue
    const fecha = parseISO(e.fechaProgramada)
    const med = medsRecetados.find((m) => m.id === e.medicamentoRecetadoId)
    eventos.push({
      tipo: 'entrega',
      fecha,
      titulo: med ? nombreMed(med.medicamentoCatalogoId) : 'Medicamento',
      subtitulo: `Entrega: ${format(fecha, 'd MMM yyyy', { locale: es })}`,
      id: e.id,
      profesionalId: med ? profDeFormula(med.formulaId) : undefined,
    })
  }

  for (const o of ordenes) {
    if (o.estado === 'presentado' || o.estado === 'con_resultado') continue
    const fecha = o.fechaLimite
      ? parseISO(o.fechaLimite)
      : parseISO(o.fechaSolicitud)
    eventos.push({
      tipo: 'orden',
      fecha,
      titulo: nombreTipo(o.tipoExamenId),
      subtitulo: o.fechaLimite
        ? `Límite: ${format(parseISO(o.fechaLimite), 'd MMM yyyy', { locale: es })}`
        : `Solicitado: ${format(parseISO(o.fechaSolicitud), 'd MMM yyyy', { locale: es })}`,
      id: o.id,
      profesionalId: profDeCita(o.citaOrigenId) ?? profDeCita(o.citaDestinoId),
    })
  }

  for (const f of formulas) {
    if (f.estado !== 'activa' || f.vigenciaMeses == null) continue
    const expira = addMonths(parseISO(f.fechaEmision), f.vigenciaMeses)
    const dias = differenceInDays(expira, hoy)
    if (dias > 30) continue
    eventos.push({
      tipo: 'formula_vence',
      fecha: expira,
      titulo: `Fórmula — ${nombreProf(f.profesionalId)}`,
      subtitulo: dias <= 0 ? 'Vencida' : `Vence en ${dias} días`,
      id: f.id,
      profesionalId: f.profesionalId,
    })
  }

  const eventosFiltrados = eventos
    .filter((e) => filtro === 'todos' || e.tipo === filtro)
    .filter((e) => filtroProf === 'todos' || e.profesionalId === filtroProf)
    .sort((a, b) => a.fecha.getTime() - b.fecha.getTime())

  const grupos = new Map<Horizonte, EventoProximo[]>()
  for (const e of eventosFiltrados) {
    const h = clasificar(e.fecha, hoy)
    if (!grupos.has(h)) grupos.set(h, [])
    grupos.get(h)!.push(e)
  }

  // ── Compute recent activity ──

  const recientes: ItemReciente[] = []

  for (const c of citas) {
    if (c.estado !== 'asistida') continue
    const fecha = new Date(c.fechaHora)
    recientes.push({
      fecha,
      titulo: `Cita con ${nombreProf(c.profesionalId)}`,
      subtitulo: format(fecha, 'd MMM yyyy', { locale: es }),
      icono: 'check',
    })
  }

  for (const e of entregas) {
    if (e.estado !== 'reclamada' || !e.fechaReclamoReal) continue
    const fecha = parseISO(e.fechaReclamoReal)
    const med = medsRecetados.find((m) => m.id === e.medicamentoRecetadoId)
    recientes.push({
      fecha,
      titulo: med ? nombreMed(med.medicamentoCatalogoId) : 'Medicamento',
      subtitulo: `Reclamado ${format(fecha, 'd MMM', { locale: es })}`,
      icono: 'pill',
    })
  }

  for (const r of resultados) {
    recientes.push({
      fecha: parseISO(r.fechaRealizacion),
      titulo: nombreTipo(r.tipoExamenId),
      subtitulo: format(parseISO(r.fechaRealizacion), 'd MMM yyyy', { locale: es }),
      icono: 'flask',
    })
  }

  recientes.sort((a, b) => b.fecha.getTime() - a.fecha.getTime())
  const recientesTop = recientes.slice(0, 8)

  const onEventoClick = (ev: EventoProximo) => {
    if (ev.cita) {
      setCitaPrep(ev.cita)
    } else if (ev.tipo === 'entrega' || ev.tipo === 'formula_vence') {
      navigate('/formulas')
    } else if (ev.tipo === 'orden') {
      navigate('/examenes')
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <h1 className="mb-4 text-xl font-bold text-slate-900">Mi Salud</h1>

      {recordarRespaldo && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
          <Icon name="shield" size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <div className="flex-1 text-sm text-amber-900">
            <p>
              {recordarRespaldo === 'nunca'
                ? 'Aún no has exportado un respaldo cifrado de tus datos.'
                : 'Hace más de 30 días que no exportas un respaldo cifrado.'}
            </p>
            <button
              onClick={() => navigate('/ajustes')}
              className="mt-1 font-semibold text-amber-800 underline"
            >
              Respaldar ahora
            </button>
          </div>
          <button
            onClick={() => {
              setRecordarRespaldo(null)
              void posponerRecordatorioRespaldo()
            }}
            aria-label="Descartar recordatorio"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-amber-500 active:bg-amber-100"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
        {FILTROS.map(({ valor, label }) => (
          <button
            key={valor}
            onClick={() => setFiltro(valor)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
              filtro === valor
                ? 'bg-teal-700 text-white'
                : 'bg-white text-slate-600 shadow-sm'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {profesionales.length > 1 && (
        <select
          value={filtroProf}
          onChange={(e) => setFiltroProf(e.target.value)}
          className="mb-4 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 shadow-sm"
        >
          <option value="todos">Todos los profesionales</option>
          {[...profesionales]
            .sort((a, b) => a.nombre.localeCompare(b.nombre))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} — {p.especialidad}
              </option>
            ))}
        </select>
      )}

      <section className="mb-6">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
          Lo que viene
        </h2>
        {eventosFiltrados.length === 0 ? (
          <div className="rounded-xl bg-white p-6 text-center shadow-sm">
            <Icon name="calendar" size={32} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm text-slate-400">No hay eventos programados</p>
            <p className="mt-1 text-xs text-slate-300">
              Agrega citas, fórmulas y exámenes para ver tu actividad aquí
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {HORIZONTE_ORDEN.map((h) => {
              const items = grupos.get(h)
              if (!items?.length) return null
              return (
                <div key={h}>
                  <p
                    className={`mb-1.5 text-xs font-semibold uppercase tracking-wider ${
                      h === 'atrasado' ? 'text-red-500' : 'text-slate-400'
                    }`}
                  >
                    {HORIZONTE_LABEL[h]}
                  </p>
                  <div className="space-y-1.5">
                    {items.map((ev) => {
                      const dias = differenceInDays(ev.fecha, hoy)
                      const badge = badgeUrgencia(dias)
                      return (
                        <button
                          key={`${ev.tipo}-${ev.id}`}
                          onClick={() => onEventoClick(ev)}
                          className="flex w-full items-center gap-3 rounded-xl bg-white px-4 py-3 text-left shadow-sm active:bg-slate-50"
                        >
                          <Icon
                            name={ICONO_TIPO[ev.tipo]}
                            size={20}
                            className={COLOR_TIPO[ev.tipo]}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {ev.titulo}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {ev.subtitulo}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${badge.bg}`}
                          >
                            {badge.texto}
                          </span>
                          {ev.cita && (
                            <Icon
                              name="chevronR"
                              size={16}
                              className="shrink-0 text-slate-300"
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
          Actividad reciente
        </h2>
        {recientesTop.length === 0 ? (
          <div className="rounded-xl bg-white p-6 text-center shadow-sm">
            <Icon name="clock" size={32} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm text-slate-400">Sin actividad reciente</p>
          </div>
        ) : (
          <div className="rounded-xl bg-white shadow-sm">
            {recientesTop.map((item, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 px-4 py-2.5 ${
                  i < recientesTop.length - 1 ? 'border-b border-slate-100' : ''
                }`}
              >
                <Icon name={item.icono} size={16} className="shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-slate-700">{item.titulo}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">{item.subtitulo}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {citaPrep && (
        <PreparacionCitaModal
          cita={citaPrep}
          citas={citas}
          profesionales={profesionales}
          formulas={formulas}
          medsRecetados={medsRecetados}
          medsCatalogo={medsCatalogo}
          ordenes={ordenes}
          resultados={resultados}
          resultadosAnalito={resultadosAnalito}
          tipos={tipos}
          analitos={analitosAll}
          onGuardar={async (c) => {
            await citasRepo.guardar(c)
            setCitaPrep(c)
            await cargar()
          }}
          onCerrar={() => setCitaPrep(null)}
        />
      )}
    </div>
  )
}

// ── PreparacionCitaModal ────────────────────────────────────────────────────

function PreparacionCitaModal({
  cita,
  citas,
  profesionales,
  formulas,
  medsRecetados,
  medsCatalogo,
  ordenes,
  resultados,
  resultadosAnalito,
  tipos,
  analitos,
  onGuardar,
  onCerrar,
}: {
  cita: Cita
  citas: Cita[]
  profesionales: Profesional[]
  formulas: Formula[]
  medsRecetados: MedicamentoRecetado[]
  medsCatalogo: MedicamentoCatalogo[]
  ordenes: OrdenExamen[]
  resultados: ResultadoExamen[]
  resultadosAnalito: ResultadoAnalito[]
  tipos: TipoExamen[]
  analitos: Analito[]
  onGuardar: (cita: Cita) => Promise<void>
  onCerrar: () => void
}) {
  const [preguntas, setPreguntas] = useState(cita.notasPreparacion ?? '')
  const [guardando, setGuardando] = useState(false)
  const [adjuntosMap, setAdjuntosMap] = useState<Record<string, AdjuntoMeta[]>>({})

  const prof = profesionales.find((p) => p.id === cita.profesionalId)
  const nombreMedCat = (catId: string) =>
    medsCatalogo.find((m) => m.id === catId)?.nombre ?? '—'

  // ── Exámenes a llevar ──
  const ordenesParaCita = ordenes.filter((o) => o.citaDestinoId === cita.id)
  const resultadosLinked = resultados.filter((r) =>
    ordenesParaCita.some((o) => o.id === r.ordenExamenId),
  )

  const resultadosPendientes = resultados.filter((r) => {
    if (resultadosLinked.some((rl) => rl.id === r.id)) return false
    const orden = ordenes.find((o) => o.id === r.ordenExamenId)
    return orden && orden.estado === 'con_resultado'
  })

  const resultadosFallback =
    resultadosLinked.length === 0 && resultadosPendientes.length === 0
      ? [...resultados]
          .sort((a, b) => b.fechaRealizacion.localeCompare(a.fechaRealizacion))
          .slice(0, 3)
      : []

  const todosResultadosAMostrar = [
    ...resultadosLinked,
    ...resultadosPendientes,
    ...resultadosFallback,
  ]

  const resultIdsCsv = todosResultadosAMostrar.map((r) => r.id).join(',')

  useEffect(() => {
    if (!resultIdsCsv) return
    const ids = resultIdsCsv.split(',')
    const cargar = async () => {
      const map: Record<string, AdjuntoMeta[]> = {}
      for (const id of ids) {
        map[id] = await adjuntosRepo.listarPorEntidad('resultadoExamen', id)
      }
      setAdjuntosMap(map)
    }
    void cargar()
  }, [resultIdsCsv])

  // ── Fórmulas activas del profesional ──
  const formulasProf = formulas.filter(
    (f) => f.profesionalId === cita.profesionalId && f.estado === 'activa',
  )

  // ── Medicación vigente total ──
  const formulasActivas = formulas.filter((f) => f.estado === 'activa')
  const medsVigentes = formulasActivas.flatMap((f) =>
    medsRecetados.filter((m) => m.formulaId === f.id),
  )

  // ── Evolución de analitos del profesional ──
  const citasProfIds = new Set(
    citas
      .filter((c) => c.profesionalId === cita.profesionalId)
      .map((c) => c.id),
  )
  const tiposExamenProf = [
    ...new Set(
      ordenes
        .filter((o) => o.citaOrigenId && citasProfIds.has(o.citaOrigenId))
        .map((o) => o.tipoExamenId),
    ),
  ]
  const analitosDeProf = analitos.filter(
    (a) => tiposExamenProf.includes(a.tipoExamenId) && !a.archivado,
  )

  const analitosTrend = analitosDeProf
    .map((a) => {
      const valores = resultadosAnalito
        .filter((ra) => ra.analitoId === a.id)
        .map((ra) => {
          const res = resultados.find((r) => r.id === ra.resultadoExamenId)
          return { ...ra, fecha: res?.fechaRealizacion ?? '' }
        })
        .sort((x, y) => y.fecha.localeCompare(x.fecha))
      const ultimo = valores[0]
      const previo = valores[1]
      const delta =
        ultimo && previo ? ultimo.valorNumerico - previo.valorNumerico : null
      return { analito: a, ultimo, delta }
    })
    .filter((t) => t.ultimo != null)

  const abrirAdjunto = async (adj: AdjuntoMeta) => {
    const datos = await adjuntosRepo.obtenerDatos(adj.id)
    if (!datos) return
    const blob = new Blob([datos], { type: adj.tipoMime })
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const guardarPreguntas = async () => {
    setGuardando(true)
    await onGuardar({ ...cita, notasPreparacion: preguntas || undefined })
    setGuardando(false)
  }

  const hayExamenes = todosResultadosAMostrar.length > 0
  const tituloExamenes =
    resultadosLinked.length > 0
      ? 'Exámenes para esta cita'
      : resultadosPendientes.length > 0
        ? 'Resultados pendientes de presentar'
        : 'Resultados recientes'

  return (
    <Modal titulo="Preparar cita" abierto onCerrar={onCerrar}>
      <div className="space-y-5">
        <div>
          <p className="text-lg font-semibold text-slate-900">
            {prof?.nombre ?? '—'}
          </p>
          {prof?.especialidad && (
            <p className="text-sm text-slate-500">{prof.especialidad}</p>
          )}
          <p className="text-sm text-slate-500">
            {format(new Date(cita.fechaHora), "EEEE d 'de' MMMM, h:mm a", {
              locale: es,
            })}
          </p>
          {cita.lugar && (
            <p className="text-xs text-slate-400">{cita.lugar}</p>
          )}
          {cita.motivo && (
            <p className="mt-1 rounded-lg bg-teal-50 px-2 py-1 text-xs text-teal-700">
              {cita.motivo}
            </p>
          )}
        </div>

        {hayExamenes && (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
              {tituloExamenes}
            </h3>
            <div className="space-y-2">
              {todosResultadosAMostrar.map((r) => {
                const adjs = adjuntosMap[r.id] ?? []
                const anals = resultadosAnalito.filter(
                  (ra) => ra.resultadoExamenId === r.id,
                )
                const flags = anals.filter(
                  (a) => a.flag && a.flag !== 'normal',
                )
                return (
                  <div key={r.id} className="rounded-lg bg-slate-50 p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {tipos.find((t) => t.id === r.tipoExamenId)?.nombre}
                        </p>
                        <p className="text-xs text-slate-500">
                          {format(parseISO(r.fechaRealizacion), 'd MMM yyyy', {
                            locale: es,
                          })}
                        </p>
                      </div>
                      {flags.length > 0 && (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                          {flags.length} fuera de rango
                        </span>
                      )}
                    </div>
                    {anals.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {anals.map((ra) => {
                          const an = analitos.find(
                            (a) => a.id === ra.analitoId,
                          )
                          return (
                            <span
                              key={ra.id}
                              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                ra.flag
                                  ? FLAG_COLORS[ra.flag]
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {an?.nombre}: {ra.valorNumerico}
                            </span>
                          )
                        })}
                      </div>
                    )}
                    {adjs.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {adjs.map((adj) => (
                          <button
                            key={adj.id}
                            onClick={() => void abrirAdjunto(adj)}
                            className="flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-xs font-medium text-teal-700 active:bg-teal-100"
                          >
                            <Icon name="download" size={12} />
                            {adj.nombreArchivo}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {formulasProf.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
              Fórmulas activas — {prof?.nombre}
            </h3>
            {formulasProf.map((f) => {
              const meds = medsRecetados.filter((m) => m.formulaId === f.id)
              return (
                <div key={f.id} className="mb-1.5 rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">
                    {format(parseISO(f.fechaEmision), 'd MMM yyyy', {
                      locale: es,
                    })}
                    {f.vigenciaMeses
                      ? ` · ${f.vigenciaMeses} meses`
                      : ' · Indefinida'}
                  </p>
                  {meds.map((m) => (
                    <p key={m.id} className="text-sm text-slate-700">
                      {nombreMedCat(m.medicamentoCatalogoId)} — {m.dosis} ·{' '}
                      {m.frecuencia}
                    </p>
                  ))}
                </div>
              )
            })}
          </div>
        )}

        {medsVigentes.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
              Medicación vigente
            </h3>
            <div className="rounded-lg bg-slate-50 p-3">
              {medsVigentes.map((m) => {
                const formula = formulas.find((f) => f.id === m.formulaId)
                const profForm = formula
                  ? profesionales.find((p) => p.id === formula.profesionalId)
                  : null
                return (
                  <div
                    key={m.id}
                    className="flex items-start justify-between border-b border-slate-100 py-1.5 last:border-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {nombreMedCat(m.medicamentoCatalogoId)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.dosis} · {m.frecuencia}
                      </p>
                    </div>
                    {profForm && (
                      <p className="shrink-0 text-xs text-slate-400">
                        {profForm.nombre}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {analitosTrend.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
              Evolución de analitos
            </h3>
            <div className="space-y-1">
              {analitosTrend.map(({ analito: a, ultimo, delta }) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                >
                  <div>
                    <span className="text-sm text-slate-700">{a.nombre}</span>
                    <span className="ml-1 text-xs text-slate-400">
                      ({a.unidad})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {ultimo!.valorNumerico}
                    </span>
                    {ultimo!.flag && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-xs font-medium ${FLAG_COLORS[ultimo!.flag]}`}
                      >
                        {ultimo!.flag}
                      </span>
                    )}
                    {delta != null && (
                      <span
                        className={`text-xs font-medium ${
                          delta > 0
                            ? 'text-red-600'
                            : delta < 0
                              ? 'text-blue-600'
                              : 'text-slate-400'
                        }`}
                      >
                        {delta > 0 ? '+' : ''}
                        {delta.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
            Mis preguntas
          </h3>
          <textarea
            value={preguntas}
            onChange={(e) => setPreguntas(e.target.value)}
            rows={3}
            placeholder="Anota las preguntas que quieres hacerle al profesional…"
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
          />
          {preguntas !== (cita.notasPreparacion ?? '') && (
            <button
              onClick={() => void guardarPreguntas()}
              disabled={guardando}
              className="mt-2 w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white active:bg-teal-800 disabled:bg-slate-300"
            >
              {guardando ? 'Guardando…' : 'Guardar preguntas'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
