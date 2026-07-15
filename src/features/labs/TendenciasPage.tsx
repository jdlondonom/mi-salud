import { useCallback, useEffect, useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { format, formatDistanceStrict, parseISO, subMonths } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  analitosRepo,
  resultadosAnalitoRepo,
  resultadosExamenRepo,
  tiposExamenRepo,
} from '../../data'
import { Icon } from '../../components/Icon'
import type {
  Analito,
  FlagAnalito,
  ResultadoAnalito,
  ResultadoExamen,
  TipoExamen,
} from '../../domain/types'

type Rango = '6m' | '1a' | 'todo'

interface Punto {
  t: number
  valor: number
  flag: FlagAnalito | null
}

const RANGOS: { valor: Rango; label: string }[] = [
  { valor: '6m', label: '6 meses' },
  { valor: '1a', label: '1 año' },
  { valor: 'todo', label: 'Todo' },
]

const COLOR_PUNTO: Record<FlagAnalito, string> = {
  bajo: '#2563eb',
  normal: '#16a34a',
  alto: '#dc2626',
}

const FLAG_COLORS: Record<FlagAnalito, string> = {
  bajo: 'text-blue-700 bg-blue-50',
  normal: 'text-green-700 bg-green-50',
  alto: 'text-red-700 bg-red-50',
}

const CELDA_FLAG: Record<FlagAnalito, string> = {
  bajo: 'text-blue-700 font-semibold',
  normal: 'text-slate-900',
  alto: 'text-red-600 font-semibold',
}

const fmtNum = (n: number) =>
  Number.isInteger(n) ? String(n) : n.toFixed(1)

export function TendenciasPage() {
  const [tipos, setTipos] = useState<TipoExamen[]>([])
  const [analitos, setAnalitos] = useState<Analito[]>([])
  const [resultados, setResultados] = useState<ResultadoExamen[]>([])
  const [valores, setValores] = useState<ResultadoAnalito[]>([])
  const [cargado, setCargado] = useState(false)
  const [tipoSel, setTipoSel] = useState<string | null>(null)
  const [analitoSel, setAnalitoSel] = useState<string | null>(null)
  const [rango, setRango] = useState<Rango>('todo')

  const cargar = useCallback(async () => {
    const [t, a, r, ra] = await Promise.all([
      tiposExamenRepo.listar(),
      analitosRepo.listar(),
      resultadosExamenRepo.listar(),
      resultadosAnalitoRepo.listar(),
    ])
    setTipos(t)
    setAnalitos(a)
    setResultados(r)
    setValores(ra)

    // Selección inicial: el tipo cuantitativo del resultado más reciente con
    // valores, y su primer analito con datos.
    const conValores = new Set(ra.map((x) => x.resultadoExamenId))
    const recientes = r
      .filter((res) => conValores.has(res.id))
      .sort((x, y) => y.fechaRealizacion.localeCompare(x.fechaRealizacion))
    const tipoInicial = recientes[0]?.tipoExamenId ?? null
    setTipoSel(tipoInicial)
    if (tipoInicial) {
      const resDelTipo = new Set(
        r.filter((res) => res.tipoExamenId === tipoInicial).map((res) => res.id),
      )
      const analitoInicial = a.find(
        (an) =>
          an.tipoExamenId === tipoInicial &&
          ra.some(
            (x) => x.analitoId === an.id && resDelTipo.has(x.resultadoExamenId),
          ),
      )
      setAnalitoSel(analitoInicial?.id ?? null)
    }
    setCargado(true)
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  // Tipos cuantitativos con al menos un valor numérico registrado.
  const resultadoPorId = new Map(resultados.map((r) => [r.id, r]))
  const tiposConDatos = tipos
    .filter((t) => t.esCuantitativo)
    .filter((t) =>
      valores.some(
        (ra) => resultadoPorId.get(ra.resultadoExamenId)?.tipoExamenId === t.id,
      ),
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre))

  const analitosDelTipo = analitos
    .filter((a) => a.tipoExamenId === tipoSel)
    .filter(
      (a) =>
        !a.archivado || valores.some((ra) => ra.analitoId === a.id),
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre))

  const analitosConDatos = analitosDelTipo.filter((a) =>
    valores.some((ra) => ra.analitoId === a.id),
  )

  const desde = rango === 'todo' ? null : subMonths(new Date(), rango === '6m' ? 6 : 12)

  const resultadosTipo = resultados
    .filter((r) => r.tipoExamenId === tipoSel)
    .filter((r) => !desde || parseISO(r.fechaRealizacion) >= desde)
    .sort((a, b) => a.fechaRealizacion.localeCompare(b.fechaRealizacion))

  const valorDe = (resultadoId: string, analitoId: string) =>
    valores.find(
      (ra) => ra.resultadoExamenId === resultadoId && ra.analitoId === analitoId,
    )

  const seleccionarTipo = (tipoId: string) => {
    setTipoSel(tipoId)
    const resDelTipo = new Set(
      resultados.filter((r) => r.tipoExamenId === tipoId).map((r) => r.id),
    )
    const primero = analitos.find(
      (a) =>
        a.tipoExamenId === tipoId &&
        valores.some(
          (ra) => ra.analitoId === a.id && resDelTipo.has(ra.resultadoExamenId),
        ),
    )
    setAnalitoSel(primero?.id ?? null)
  }

  const analito = analitos.find((a) => a.id === analitoSel)
  const puntos: Punto[] = analito
    ? resultadosTipo.flatMap((r) => {
        const ra = valorDe(r.id, analito.id)
        return ra
          ? [{
              t: parseISO(r.fechaRealizacion).getTime(),
              valor: ra.valorNumerico,
              flag: ra.flag,
            }]
          : []
      })
    : []

  if (cargado && tiposConDatos.length === 0) {
    return (
      <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
        <h1 className="mb-4 text-xl font-bold text-slate-900">Tendencias</h1>
        <div className="mt-12 text-center">
          <Icon name="chart" size={40} className="mx-auto text-slate-200" />
          <p className="mt-2 text-sm text-slate-400">
            Aún no hay resultados con valores numéricos.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Carga un resultado de laboratorio desde Exámenes para ver su
            evolución aquí.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <h1 className="mb-4 text-xl font-bold text-slate-900">Tendencias</h1>

      {/* Selector de panel (tipo de examen) */}
      <div className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {tiposConDatos.map((t) => (
          <button
            key={t.id}
            onClick={() => seleccionarTipo(t.id)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium ${
              tipoSel === t.id
                ? 'bg-teal-700 text-white'
                : 'bg-white text-slate-600 shadow-sm'
            }`}
          >
            {t.nombre}
          </button>
        ))}
      </div>

      {/* Selector de analito */}
      {analitosConDatos.length > 0 && (
        <div className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1">
          {analitosConDatos.map((a) => (
            <button
              key={a.id}
              onClick={() => setAnalitoSel(a.id)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${
                analitoSel === a.id
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {a.nombre}
            </button>
          ))}
        </div>
      )}

      {/* Selector de rango temporal */}
      <div className="mb-4 flex gap-1.5">
        {RANGOS.map(({ valor, label }) => (
          <button
            key={valor}
            onClick={() => setRango(valor)}
            className={`flex-1 rounded-full py-2 text-sm font-medium ${
              rango === valor
                ? 'bg-teal-700 text-white'
                : 'bg-white text-slate-600 shadow-sm'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {analito && (
        <GraficaAnalito analito={analito} puntos={puntos} />
      )}

      {tipoSel && resultadosTipo.length > 0 && (
        <TablaLaboratorio
          analitos={analitosDelTipo}
          resultados={resultadosTipo}
          valorDe={valorDe}
        />
      )}

      {tipoSel && resultadosTipo.length === 0 && (
        <div className="mt-8 text-center">
          <p className="text-sm text-slate-400">
            Sin resultados en este rango de tiempo.
          </p>
        </div>
      )}

      <p className="mt-6 text-center text-xs italic text-slate-400">
        Interpreta estos resultados con tu médico.
      </p>
    </div>
  )
}

function GraficaAnalito({
  analito,
  puntos,
}: {
  analito: Analito
  puntos: Punto[]
}) {
  if (puntos.length === 0) {
    return (
      <div className="mb-4 rounded-xl bg-white p-4 shadow-sm">
        <p className="text-sm font-semibold text-slate-900">
          {analito.nombre}{' '}
          <span className="text-xs font-normal text-slate-400">
            ({analito.unidad})
          </span>
        </p>
        <p className="mt-4 pb-2 text-center text-sm text-slate-400">
          Sin valores de este analito en el rango elegido.
        </p>
      </div>
    )
  }

  const ultimo = puntos[puntos.length - 1]
  const previo = puntos.length > 1 ? puntos[puntos.length - 2] : null
  const delta = previo ? ultimo.valor - previo.valor : null

  const ys = puntos.map((p) => p.valor)
  if (analito.rangoRefMin != null) ys.push(analito.rangoRefMin)
  if (analito.rangoRefMax != null) ys.push(analito.rangoRefMax)
  if (analito.metaPersonal != null) ys.push(analito.metaPersonal)
  const yMin = Math.min(...ys)
  const yMax = Math.max(...ys)
  const pad = (yMax - yMin) * 0.15 || Math.abs(yMax) * 0.15 || 1
  const yDomain: [number, number] = [
    yMin >= 0 ? Math.max(0, Number((yMin - pad).toFixed(2))) : Number((yMin - pad).toFixed(2)),
    Number((yMax + pad).toFixed(2)),
  ]

  const ts = puntos.map((p) => p.t)
  const tMin = Math.min(...ts)
  const tMax = Math.max(...ts)
  const padT = Math.max((tMax - tMin) * 0.06, 10 * 86_400_000)
  const xDomain: [number, number] = [tMin - padT, tMax + padT]

  const renderPunto = (props: {
    cx?: number
    cy?: number
    payload?: Punto
    index?: number
  }) => {
    const { cx, cy, payload, index } = props
    if (cx == null || cy == null || !payload) {
      return <circle key={`v-${index}`} cx={0} cy={0} r={0} />
    }
    return (
      <circle
        key={`p-${payload.t}-${index}`}
        cx={cx}
        cy={cy}
        r={4.5}
        fill={payload.flag ? COLOR_PUNTO[payload.flag] : '#0f766e'}
        stroke="#fff"
        strokeWidth={1.5}
      />
    )
  }

  return (
    <div className="mb-4 rounded-xl bg-white p-4 shadow-sm">
      <div className="mb-1 flex items-start justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {analito.nombre}{' '}
            <span className="text-xs font-normal text-slate-400">
              ({analito.unidad})
            </span>
          </p>
          {(analito.rangoRefMin != null || analito.rangoRefMax != null) && (
            <p className="text-xs text-slate-400">
              Ref: {analito.rangoRefMin ?? '—'} – {analito.rangoRefMax ?? '—'}
              {analito.metaPersonal != null &&
                ` · Meta: ${fmtNum(analito.metaPersonal)}`}
            </p>
          )}
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5">
            <span className="text-lg font-bold text-slate-900">
              {fmtNum(ultimo.valor)}
            </span>
            {ultimo.flag && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${FLAG_COLORS[ultimo.flag]}`}
              >
                {ultimo.flag}
              </span>
            )}
          </div>
          {delta != null && previo && (
            <p
              className={`text-xs font-medium ${
                delta > 0
                  ? 'text-red-600'
                  : delta < 0
                    ? 'text-blue-600'
                    : 'text-slate-400'
              }`}
            >
              {delta > 0 ? '▲' : delta < 0 ? '▼' : '='}
              {fmtNum(Math.abs(delta))} vs. hace{' '}
              {formatDistanceStrict(new Date(previo.t), new Date(ultimo.t), {
                locale: es,
              })}
            </p>
          )}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={240}>
        <LineChart
          data={puntos}
          margin={{ top: 12, right: 8, bottom: 0, left: -16 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="t"
            type="number"
            domain={xDomain}
            tickFormatter={(t: number) =>
              format(new Date(t), 'MMM yy', { locale: es })
            }
            tick={{ fontSize: 11, fill: '#64748b' }}
            minTickGap={28}
          />
          <YAxis
            domain={yDomain}
            tick={{ fontSize: 11, fill: '#64748b' }}
            width={48}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const p = payload[0].payload as Punto
              return (
                <div className="rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg">
                  <p className="text-slate-300">
                    {format(new Date(p.t), 'd MMM yyyy', { locale: es })}
                  </p>
                  <p className="font-semibold">
                    {fmtNum(p.valor)} {analito.unidad}
                    {p.flag && p.flag !== 'normal' && (
                      <span className="ml-1 font-normal text-slate-300">
                        ({p.flag})
                      </span>
                    )}
                  </p>
                </div>
              )
            }}
          />
          {(analito.rangoRefMin != null || analito.rangoRefMax != null) && (
            /* Rango unilateral (ej. colesterol <200): la banda se extiende
               hasta el borde del dominio para que "la zona normal" sea visible */
            <ReferenceArea
              y1={analito.rangoRefMin ?? yDomain[0]}
              y2={analito.rangoRefMax ?? yDomain[1]}
              fill="#14b8a6"
              fillOpacity={0.09}
              stroke="#14b8a6"
              strokeOpacity={0.3}
              strokeDasharray="4 4"
            />
          )}
          {analito.metaPersonal != null && (
            <ReferenceLine
              y={analito.metaPersonal}
              stroke="#7c3aed"
              strokeDasharray="6 3"
            />
          )}
          <Line
            type="monotone"
            dataKey="valor"
            stroke="#0f766e"
            strokeWidth={2}
            dot={renderPunto}
            activeDot={{ r: 6 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
        {(analito.rangoRefMin != null || analito.rangoRefMax != null) && (
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-4 rounded-sm bg-teal-500/20 ring-1 ring-teal-500/40" />
            Rango de referencia
          </span>
        )}
        {analito.metaPersonal != null && (
          <span className="flex items-center gap-1">
            <span className="inline-block h-0.5 w-4 bg-violet-600" />
            Meta personal
          </span>
        )}
      </div>
    </div>
  )
}

function TablaLaboratorio({
  analitos,
  resultados,
  valorDe,
}: {
  analitos: Analito[]
  resultados: ResultadoExamen[]
  valorDe: (resultadoId: string, analitoId: string) => ResultadoAnalito | undefined
}) {
  if (analitos.length === 0) return null

  return (
    <div className="rounded-xl bg-white shadow-sm">
      <h2 className="px-4 pt-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
        Tabla acumulada
      </h2>
      <div className="overflow-x-auto pb-2">
        <table className="mt-2 w-full min-w-max text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-white px-4 py-2 text-left font-medium text-slate-500">
                Analito
              </th>
              {resultados.map((r) => (
                <th
                  key={r.id}
                  className="whitespace-nowrap px-3 py-2 text-right font-medium text-slate-500"
                >
                  {format(parseISO(r.fechaRealizacion), 'd MMM yy', {
                    locale: es,
                  })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {analitos.map((a) => (
              <tr key={a.id} className="border-t border-slate-100">
                <td className="sticky left-0 z-10 bg-white px-4 py-2.5">
                  <span className="font-medium text-slate-900">{a.nombre}</span>
                  <span className="block text-[10px] leading-tight text-slate-400">
                    {a.unidad}
                    {(a.rangoRefMin != null || a.rangoRefMax != null) &&
                      ` · ${a.rangoRefMin ?? '—'}–${a.rangoRefMax ?? '—'}`}
                  </span>
                </td>
                {resultados.map((r) => {
                  const ra = valorDe(r.id, a.id)
                  return (
                    <td
                      key={r.id}
                      className={`whitespace-nowrap px-3 py-2.5 text-right ${
                        ra
                          ? ra.flag
                            ? CELDA_FLAG[ra.flag]
                            : 'text-slate-900'
                          : 'text-slate-300'
                      }`}
                    >
                      {ra ? fmtNum(ra.valorNumerico) : '—'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
