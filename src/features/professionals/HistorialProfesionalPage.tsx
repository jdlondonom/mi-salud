import { useCallback, useEffect, useState } from 'react'
import { addMonths, format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  citasRepo,
  formulasRepo,
  medicamentosCatalogoRepo,
  medicamentosRecetadosRepo,
  ordenesExamenRepo,
  profesionalesRepo,
  tiposExamenRepo,
} from '../../data'
import { Icon } from '../../components/Icon'
import type {
  Cita,
  EstadoCita,
  EstadoOrden,
  Formula,
  MedicamentoCatalogo,
  MedicamentoRecetado,
  OrdenExamen,
  Profesional,
  TipoExamen,
} from '../../domain/types'

type TipoItem = 'cita' | 'formula' | 'orden'

interface ItemHistorial {
  id: string
  tipo: TipoItem
  /** ISO — se usa para ordenar; las fechas-hora y fechas puras comparan bien */
  fecha: string
  fechaLabel: string
  titulo: string
  sub?: string
  estadoLabel: string
  estadoColor: string
}

const ESTADO_CITA: Record<EstadoCita, { label: string; color: string }> = {
  programada: { label: 'Programada', color: 'bg-blue-100 text-blue-800' },
  asistida: { label: 'Asistida', color: 'bg-green-100 text-green-800' },
  cancelada: { label: 'Cancelada', color: 'bg-red-100 text-red-700' },
  reprogramada: { label: 'Reprogramada', color: 'bg-amber-100 text-amber-800' },
}

const ESTADO_ORDEN: Record<EstadoOrden, { label: string; color: string }> = {
  pendiente_agendar: { label: 'Por agendar', color: 'bg-slate-100 text-slate-700' },
  agendado: { label: 'Agendado', color: 'bg-blue-100 text-blue-800' },
  realizado: { label: 'Realizado', color: 'bg-amber-100 text-amber-800' },
  con_resultado: { label: 'Con resultado', color: 'bg-green-100 text-green-800' },
  presentado: { label: 'Presentado', color: 'bg-teal-100 text-teal-800' },
}

const PUNTO_TIPO: Record<TipoItem, string> = {
  cita: 'bg-blue-500',
  formula: 'bg-violet-500',
  orden: 'bg-amber-500',
}

const ICONO_TIPO: Record<TipoItem, string> = {
  cita: 'calendar',
  formula: 'pill',
  orden: 'flask',
}

const FILTROS: { valor: TipoItem | 'todo'; label: string }[] = [
  { valor: 'todo', label: 'Todo' },
  { valor: 'cita', label: 'Citas' },
  { valor: 'formula', label: 'Fórmulas' },
  { valor: 'orden', label: 'Exámenes' },
]

const plural = (n: number, singular: string, plurales: string) =>
  `${n} ${n === 1 ? singular : plurales}`

/** Estado a mostrar: una fórmula activa cuya vigencia ya pasó se ve vencida. */
function estadoFormulaDerivado(f: Formula): 'activa' | 'vencida' | 'anulada' {
  if (f.estado === 'activa' && f.vigenciaMeses != null) {
    const fin = addMonths(parseISO(f.fechaEmision), f.vigenciaMeses)
    if (fin < new Date()) return 'vencida'
  }
  return f.estado
}

const ESTADO_FORMULA: Record<string, { label: string; color: string }> = {
  activa: { label: 'Activa', color: 'bg-green-100 text-green-800' },
  vencida: { label: 'Vencida', color: 'bg-amber-100 text-amber-800' },
  anulada: { label: 'Anulada', color: 'bg-red-100 text-red-700' },
}

export function HistorialProfesionalPage() {
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [citas, setCitas] = useState<Cita[]>([])
  const [formulas, setFormulas] = useState<Formula[]>([])
  const [ordenes, setOrdenes] = useState<OrdenExamen[]>([])
  const [tipos, setTipos] = useState<TipoExamen[]>([])
  const [recetados, setRecetados] = useState<MedicamentoRecetado[]>([])
  const [medsCatalogo, setMedsCatalogo] = useState<MedicamentoCatalogo[]>([])
  const [profSel, setProfSel] = useState<Profesional | null>(null)
  const [filtro, setFiltro] = useState<TipoItem | 'todo'>('todo')

  const cargar = useCallback(async () => {
    const [p, c, f, o, t, mr, mc] = await Promise.all([
      profesionalesRepo.listar(),
      citasRepo.listar(),
      formulasRepo.listar(),
      ordenesExamenRepo.listar(),
      tiposExamenRepo.listar(),
      medicamentosRecetadosRepo.listar(),
      medicamentosCatalogoRepo.listar(),
    ])
    setProfesionales(p)
    setCitas(c)
    setFormulas(f)
    setOrdenes(o)
    setTipos(t)
    setRecetados(mr)
    setMedsCatalogo(mc)
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const itemsDe = (prof: Profesional): ItemHistorial[] => {
    const citasProf = citas.filter((c) => c.profesionalId === prof.id)
    const citasIds = new Set(citasProf.map((c) => c.id))

    const itemsCitas: ItemHistorial[] = citasProf.map((c) => {
      const est = ESTADO_CITA[c.estado]
      return {
        id: c.id,
        tipo: 'cita',
        fecha: c.fechaHora,
        fechaLabel: format(new Date(c.fechaHora), "d MMM yyyy · HH:mm", {
          locale: es,
        }),
        titulo: c.motivo || 'Cita',
        sub: [c.modalidad === 'virtual' ? 'Virtual' : c.lugar, c.notasDeLaConsulta]
          .filter(Boolean)
          .join(' · ') || undefined,
        estadoLabel: est.label,
        estadoColor: est.color,
      }
    })

    const itemsFormulas: ItemHistorial[] = formulas
      .filter((f) => f.profesionalId === prof.id)
      .map((f) => {
        const meds = recetados
          .filter((mr) => mr.formulaId === f.id)
          .map(
            (mr) =>
              medsCatalogo.find((m) => m.id === mr.medicamentoCatalogoId)
                ?.nombre ?? '?',
          )
        const estado = estadoFormulaDerivado(f)
        const est = ESTADO_FORMULA[estado]
        const vigencia =
          f.vigenciaMeses == null
            ? 'Vigencia indefinida'
            : `Vigencia ${f.vigenciaMeses} ${f.vigenciaMeses === 1 ? 'mes' : 'meses'}`
        return {
          id: f.id,
          tipo: 'formula' as const,
          fecha: f.fechaEmision,
          fechaLabel: format(parseISO(f.fechaEmision), 'd MMM yyyy', {
            locale: es,
          }),
          titulo: f.numeroFormula
            ? `Fórmula ${f.numeroFormula}`
            : 'Fórmula médica',
          sub:
            meds.length > 0
              ? `${vigencia} · ${meds.slice(0, 3).join(', ')}${meds.length > 3 ? '…' : ''}`
              : vigencia,
          estadoLabel: est.label,
          estadoColor: est.color,
        }
      })

    const itemsOrdenes: ItemHistorial[] = ordenes
      .filter((o) => o.citaOrigenId && citasIds.has(o.citaOrigenId))
      .map((o) => {
        const est = ESTADO_ORDEN[o.estado]
        return {
          id: o.id,
          tipo: 'orden' as const,
          fecha: o.fechaSolicitud,
          fechaLabel: format(parseISO(o.fechaSolicitud), 'd MMM yyyy', {
            locale: es,
          }),
          titulo:
            tipos.find((t) => t.id === o.tipoExamenId)?.nombre ?? 'Examen',
          sub: o.fechaLimite
            ? `Límite: ${format(parseISO(o.fechaLimite), 'd MMM yyyy', { locale: es })}`
            : undefined,
          estadoLabel: est.label,
          estadoColor: est.color,
        }
      })

    return [...itemsCitas, ...itemsFormulas, ...itemsOrdenes].sort((a, b) =>
      b.fecha.localeCompare(a.fecha),
    )
  }

  // ── Vista: lista de profesionales ─────────────────────────────────────────
  if (!profSel) {
    const ordenados = [...profesionales].sort((a, b) =>
      a.nombre.localeCompare(b.nombre),
    )
    return (
      <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
        <h1 className="mb-4 text-xl font-bold text-slate-900">
          Historial por profesional
        </h1>
        {ordenados.length === 0 ? (
          <div className="mt-12 text-center">
            <Icon name="user" size={40} className="mx-auto text-slate-200" />
            <p className="mt-2 text-sm text-slate-400">
              Sin profesionales registrados.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {ordenados.map((p) => {
              const items = itemsDe(p)
              const nCitas = items.filter((i) => i.tipo === 'cita').length
              const nFormulas = items.filter((i) => i.tipo === 'formula').length
              const nOrdenes = items.filter((i) => i.tipo === 'orden').length
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    setProfSel(p)
                    setFiltro('todo')
                  }}
                  className="flex w-full items-center gap-3 rounded-xl bg-white px-4 py-3 text-left shadow-sm active:bg-slate-50"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                    <Icon name="user" size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-base font-medium text-slate-900">
                      <span className="truncate">{p.nombre}</span>
                      {p.archivado && (
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                          Archivado
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-slate-500">{p.especialidad}</p>
                    <p className="text-xs text-slate-400">
                      {plural(nCitas, 'cita', 'citas')} ·{' '}
                      {plural(nFormulas, 'fórmula', 'fórmulas')} ·{' '}
                      {plural(nOrdenes, 'examen', 'exámenes')}
                    </p>
                  </div>
                  <Icon name="chevronR" size={18} className="shrink-0 text-slate-400" />
                </button>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ── Vista: línea de tiempo del profesional seleccionado ───────────────────
  const items = itemsDe(profSel).filter(
    (i) => filtro === 'todo' || i.tipo === filtro,
  )

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <div className="mb-4 flex items-center gap-2">
        <button
          onClick={() => setProfSel(null)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 active:bg-slate-200"
          aria-label="Volver"
        >
          <Icon name="chevronL" size={22} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-slate-900">
            {profSel.nombre}
          </h1>
          <p className="text-sm text-slate-500">{profSel.especialidad}</p>
        </div>
      </div>

      <div className="mb-4 flex gap-1.5">
        {FILTROS.map(({ valor, label }) => (
          <button
            key={valor}
            onClick={() => setFiltro(valor)}
            className={`flex-1 rounded-full py-2 text-sm font-medium ${
              filtro === valor
                ? 'bg-teal-700 text-white'
                : 'bg-white text-slate-600 shadow-sm'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="mt-12 text-center">
          <Icon name="clock" size={40} className="mx-auto text-slate-200" />
          <p className="mt-2 text-sm text-slate-400">
            Sin registros con este profesional.
          </p>
        </div>
      ) : (
        <div className="relative ml-1.5 space-y-3 border-l-2 border-slate-200 pl-5">
          {items.map((it) => (
            <div key={`${it.tipo}-${it.id}`} className="relative">
              <span
                className={`absolute -left-[27px] top-4 h-3 w-3 rounded-full border-2 border-slate-50 ${PUNTO_TIPO[it.tipo]}`}
              />
              <div className="rounded-xl bg-white px-4 py-3 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400">{it.fechaLabel}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-base font-medium text-slate-900">
                      <Icon
                        name={ICONO_TIPO[it.tipo]}
                        size={15}
                        className="shrink-0 text-slate-400"
                      />
                      <span className="truncate">{it.titulo}</span>
                    </p>
                    {it.sub && (
                      <p className="mt-0.5 text-sm text-slate-500">{it.sub}</p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${it.estadoColor}`}
                  >
                    {it.estadoLabel}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
