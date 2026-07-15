import { useCallback, useEffect, useState } from 'react'
import {
  citasRepo,
  ordenesExamenRepo,
  profesionalesRepo,
  resultadosExamenRepo,
  resultadosAnalitoRepo,
  tiposExamenRepo,
  analitosRepo,
  adjuntosRepo,
} from '../../data'
import { nuevoId } from '../../crypto'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { SearchSelect } from '../../components/SearchSelect'
import { calcularFlag } from '../../domain/analitos'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import type {
  Analito,
  AdjuntoMeta,
  CategoriaExamen,
  Cita,
  EstadoOrden,
  FlagAnalito,
  OrdenExamen,
  Profesional,
  ResultadoAnalito,
  ResultadoExamen,
  TipoExamen,
} from '../../domain/types'

const ESTADOS_ORDEN: { valor: EstadoOrden; label: string; color: string }[] = [
  { valor: 'pendiente_agendar', label: 'Por agendar', color: 'bg-slate-100 text-slate-700' },
  { valor: 'agendado', label: 'Agendado', color: 'bg-blue-100 text-blue-800' },
  { valor: 'realizado', label: 'Realizado', color: 'bg-amber-100 text-amber-800' },
  { valor: 'con_resultado', label: 'Con resultado', color: 'bg-green-100 text-green-800' },
  { valor: 'presentado', label: 'Presentado', color: 'bg-teal-100 text-teal-800' },
]

const FLAG_COLORS: Record<FlagAnalito, string> = {
  bajo: 'text-blue-700 bg-blue-50',
  normal: 'text-green-700 bg-green-50',
  alto: 'text-red-700 bg-red-50',
}

type Vista = 'ordenes' | 'resultados'

export function ExamenesPage() {
  const [ordenes, setOrdenes] = useState<OrdenExamen[]>([])
  const [resultados, setResultados] = useState<ResultadoExamen[]>([])
  const [resultadosAnalito, setResultadosAnalito] = useState<ResultadoAnalito[]>([])
  const [tipos, setTipos] = useState<TipoExamen[]>([])
  const [analitosAll, setAnalitosAll] = useState<Analito[]>([])
  const [citas, setCitas] = useState<Cita[]>([])
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [vista, setVista] = useState<Vista>('ordenes')
  const [modalOrden, setModalOrden] = useState<OrdenExamen | 'nueva' | null>(null)
  const [modalResultado, setModalResultado] = useState<OrdenExamen | 'libre' | null>(null)
  const [detalleResultado, setDetalleResultado] = useState<ResultadoExamen | null>(null)
  const [filtroTipo, setFiltroTipo] = useState<string>('todos')

  const cargar = useCallback(async () => {
    const [o, r, ra, t, a, c, p] = await Promise.all([
      ordenesExamenRepo.listar(),
      resultadosExamenRepo.listar(),
      resultadosAnalitoRepo.listar(),
      tiposExamenRepo.listar(),
      analitosRepo.listar(),
      citasRepo.listar(),
      profesionalesRepo.listar(),
    ])
    setOrdenes(o)
    setResultados(r)
    setResultadosAnalito(ra)
    setTipos(t)
    setAnalitosAll(a)
    setCitas(c)
    setProfesionales(p)
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  const nombreTipo = (id: string) => tipos.find((t) => t.id === id)?.nombre ?? '—'

  const siguienteEstado = (actual: EstadoOrden): EstadoOrden | null => {
    const flujo: EstadoOrden[] = ['pendiente_agendar', 'agendado', 'realizado', 'con_resultado', 'presentado']
    const idx = flujo.indexOf(actual)
    return idx < flujo.length - 1 ? flujo[idx + 1] : null
  }

  const avanzarEstado = async (orden: OrdenExamen) => {
    const sig = siguienteEstado(orden.estado)
    if (!sig) return
    await ordenesExamenRepo.guardar({ ...orden, estado: sig })
    await cargar()
  }

  const ordenesOrdenadas = [...ordenes].sort((a, b) => {
    const prioridad: Record<EstadoOrden, number> = {
      pendiente_agendar: 0, agendado: 1, realizado: 2, con_resultado: 3, presentado: 4,
    }
    return prioridad[a.estado] - prioridad[b.estado] || a.fechaSolicitud.localeCompare(b.fechaSolicitud)
  })

  const resultadosOrdenados = [...resultados].sort((a, b) =>
    b.fechaRealizacion.localeCompare(a.fechaRealizacion),
  )

  // Histórico por tipo: chips con los tipos que tienen al menos un resultado
  const tiposConResultados = tipos
    .filter((t) => resultados.some((r) => r.tipoExamenId === t.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
  const resultadosFiltrados =
    filtroTipo === 'todos'
      ? resultadosOrdenados
      : resultadosOrdenados.filter((r) => r.tipoExamenId === filtroTipo)

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Exámenes</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setModalResultado('libre')}
            className="rounded-lg bg-slate-200 px-3 py-2 text-xs font-medium text-slate-700 active:bg-slate-300"
          >
            + Resultado
          </button>
          <button
            onClick={() => setModalOrden('nueva')}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-700 text-white active:bg-teal-800"
          >
            <Icon name="plus" size={20} />
          </button>
        </div>
      </div>

      <div className="mb-4 flex gap-1.5">
        {(['ordenes', 'resultados'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setVista(v)}
            className={`flex-1 rounded-full py-2 text-sm font-medium ${
              vista === v ? 'bg-teal-700 text-white' : 'bg-white text-slate-600 shadow-sm'
            }`}
          >
            {v === 'ordenes' ? `Órdenes (${ordenes.length})` : `Resultados (${resultados.length})`}
          </button>
        ))}
      </div>

      {vista === 'ordenes' && (
        <>
          {ordenesOrdenadas.length === 0 ? (
            <div className="mt-12 text-center">
              <Icon name="flask" size={40} className="mx-auto text-slate-200" />
              <p className="mt-2 text-sm text-slate-400">Sin órdenes de examen</p>
            </div>
          ) : (
            <div className="space-y-2">
              {ordenesOrdenadas.map((o) => {
                const est = ESTADOS_ORDEN.find((e) => e.valor === o.estado)!
                const sig = siguienteEstado(o.estado)
                const sigLabel = sig ? ESTADOS_ORDEN.find((e) => e.valor === sig)?.label : null
                return (
                  <div key={o.id} className="rounded-xl bg-white px-4 py-3 shadow-sm">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-base font-medium text-slate-900">{nombreTipo(o.tipoExamenId)}</p>
                        <p className="text-sm text-slate-500">
                          Solicitado {format(parseISO(o.fechaSolicitud), "d MMM yyyy", { locale: es })}
                        </p>
                        {o.fechaLimite && (
                          <p className="text-xs text-slate-400">
                            Límite: {format(parseISO(o.fechaLimite), "d MMM yyyy", { locale: es })}
                          </p>
                        )}
                        {(() => {
                          const destino = o.citaDestinoId
                            ? citas.find((c) => c.id === o.citaDestinoId)
                            : undefined
                          if (!destino) return null
                          const prof = profesionales.find((p) => p.id === destino.profesionalId)
                          return (
                            <p className="text-xs font-medium text-teal-700">
                              Presentar: {prof?.nombre ?? 'cita'} ·{' '}
                              {format(new Date(destino.fechaHora), 'd MMM', { locale: es })}
                            </p>
                          )
                        })()}
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${est.color}`}>
                        {est.label}
                      </span>
                    </div>
                    <div className="mt-2 flex gap-2">
                      {sig && (
                        <button
                          onClick={() => void avanzarEstado(o)}
                          className="flex-1 rounded-lg bg-teal-50 py-2 text-xs font-medium text-teal-700 active:bg-teal-100"
                        >
                          → {sigLabel}
                        </button>
                      )}
                      {(o.estado === 'realizado' || o.estado === 'con_resultado') && (
                        <button
                          onClick={() => setModalResultado(o)}
                          className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 active:bg-blue-100"
                        >
                          {o.estado === 'realizado' ? 'Cargar resultado' : 'Ver resultado'}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {vista === 'resultados' && (
        <>
          {tiposConResultados.length > 1 && (
            <div className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1">
              <button
                onClick={() => setFiltroTipo('todos')}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${
                  filtroTipo === 'todos' ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-600'
                }`}
              >
                Todos
              </button>
              {tiposConResultados.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setFiltroTipo(t.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${
                    filtroTipo === t.id ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {t.nombre}
                </button>
              ))}
            </div>
          )}
          {resultadosFiltrados.length === 0 ? (
            <div className="mt-12 text-center">
              <Icon name="flask" size={40} className="mx-auto text-slate-200" />
              <p className="mt-2 text-sm text-slate-400">Sin resultados cargados</p>
            </div>
          ) : (
            <div className="space-y-2">
              {resultadosFiltrados.map((r) => {
                const analsRes = resultadosAnalito.filter((ra) => ra.resultadoExamenId === r.id)
                const flags = analsRes.filter((a) => a.flag && a.flag !== 'normal')
                return (
                  <button
                    key={r.id}
                    onClick={() => setDetalleResultado(r)}
                    className="w-full rounded-xl bg-white px-4 py-3 text-left shadow-sm"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-base font-medium text-slate-900">{nombreTipo(r.tipoExamenId)}</p>
                        <p className="text-sm text-slate-500">
                          {format(parseISO(r.fechaRealizacion), "d MMM yyyy", { locale: es })}
                        </p>
                        {r.centro && <p className="text-xs text-slate-400">{r.centro}</p>}
                      </div>
                      {flags.length > 0 && (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                          {flags.length} fuera de rango
                        </span>
                      )}
                    </div>
                    {analsRes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {analsRes.map((a) => {
                          const analito = analitosAll.find((an) => an.id === a.analitoId)
                          return (
                            <span
                              key={a.id}
                              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                a.flag ? FLAG_COLORS[a.flag] : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {analito?.nombre ?? '?'}: {a.valorNumerico}
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}

      {modalOrden && (
        <OrdenFormModal
          initial={modalOrden === 'nueva' ? undefined : modalOrden}
          tipos={tipos.filter((t) => !t.archivado)}
          citas={citas}
          profesionales={profesionales}
          onGuardar={async (data, id) => {
            await ordenesExamenRepo.guardar({ id: id ?? nuevoId(), ...data } as OrdenExamen)
            setModalOrden(null)
            await cargar()
          }}
          onCerrar={() => setModalOrden(null)}
        />
      )}

      {modalResultado && (
        <ResultadoFormModal
          orden={modalResultado === 'libre' ? undefined : modalResultado}
          tipos={tipos.filter((t) => !t.archivado)}
          analitosAll={analitosAll}
          resultadosPrevios={resultadosAnalito}
          resultadosExamen={resultados}
          onGuardar={async (resultado, analitoValues, archivos) => {
            await resultadosExamenRepo.guardar(resultado)
            for (const ra of analitoValues) {
              await resultadosAnalitoRepo.guardar(ra)
            }
            for (const { meta, datos } of archivos) {
              await adjuntosRepo.guardar(meta, datos)
            }
            if (modalResultado !== 'libre' && modalResultado.estado === 'realizado') {
              await ordenesExamenRepo.guardar({ ...modalResultado, estado: 'con_resultado' })
            }
            setModalResultado(null)
            await cargar()
          }}
          onCerrar={() => setModalResultado(null)}
        />
      )}

      {detalleResultado && (
        <ResultadoDetalleModal
          resultado={detalleResultado}
          analitosResultado={resultadosAnalito.filter((ra) => ra.resultadoExamenId === detalleResultado.id)}
          analitosAll={analitosAll}
          tipos={tipos}
          resultadosPrevios={resultadosAnalito}
          resultadosExamen={resultados}
          onCerrar={() => setDetalleResultado(null)}
        />
      )}
    </div>
  )
}

/** Reutilizable: desde ExamenesPage y desde el cierre de cita (que fija la
 *  cita de origen de la orden). */
export function OrdenFormModal({
  initial,
  tipos,
  citas,
  profesionales,
  citaOrigenId,
  onGuardar,
  onCerrar,
}: {
  initial?: OrdenExamen
  tipos: TipoExamen[]
  citas: Cita[]
  profesionales: Profesional[]
  citaOrigenId?: string
  onGuardar: (data: Omit<OrdenExamen, 'id'>, id?: string) => Promise<void>
  onCerrar: () => void
}) {
  const [tipoId, setTipoId] = useState(initial?.tipoExamenId ?? '')
  const [fechaSolicitud, setFechaSolicitud] = useState(initial?.fechaSolicitud ?? format(new Date(), 'yyyy-MM-dd'))
  const [fechaLimite, setFechaLimite] = useState(initial?.fechaLimite ?? '')
  const [citaDestinoId, setCitaDestinoId] = useState(initial?.citaDestinoId ?? '')
  const [tiposLocal, setTiposLocal] = useState(tipos)
  const [nuevoTipo, setNuevoTipo] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const citasProgramadas = citas
    .filter((c) => c.estado === 'programada')
    .sort((a, b) => a.fechaHora.localeCompare(b.fechaHora))
  const etiquetaCita = (c: Cita) => {
    const prof = profesionales.find((p) => p.id === c.profesionalId)
    return `${prof?.nombre ?? 'Cita'} — ${format(new Date(c.fechaHora), 'd MMM yyyy, h:mm a', { locale: es })}`
  }

  const cls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'

  return (
    <Modal titulo={initial ? 'Editar orden' : 'Nueva orden de examen'} abierto onCerrar={onCerrar}>
      <div className="space-y-3">
        <SearchSelect
          label="Tipo de examen *"
          items={tiposLocal}
          value={tipoId || null}
          onChange={setTipoId}
          displayFn={(t) => t.nombre}
          idFn={(t) => t.id}
          onCreateNew={() => setNuevoTipo(true)}
          crearLabel="+ Nuevo tipo de examen"
          placeholder="Buscar examen…"
        />
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Fecha de solicitud</span>
          <input type="date" value={fechaSolicitud} onChange={(e) => setFechaSolicitud(e.target.value)} className={cls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Fecha límite (opcional)</span>
          <input type="date" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} className={cls} />
        </label>
        {citasProgramadas.length > 0 && (
          <div>
            <SearchSelect
              label="Presentar en cita (opcional)"
              items={citasProgramadas}
              value={citaDestinoId || null}
              onChange={setCitaDestinoId}
              displayFn={etiquetaCita}
              idFn={(c) => c.id}
              placeholder="Buscar cita programada…"
            />
            {citaDestinoId && (
              <button
                type="button"
                onClick={() => setCitaDestinoId('')}
                className="mt-1 text-xs font-medium text-slate-500 underline"
              >
                Quitar cita destino
              </button>
            )}
          </div>
        )}
        <button
          onClick={async () => {
            if (!tipoId) return
            setGuardando(true)
            await onGuardar({
              tipoExamenId: tipoId,
              fechaSolicitud,
              fechaLimite: fechaLimite || null,
              citaOrigenId: initial?.citaOrigenId ?? citaOrigenId ?? null,
              citaDestinoId: citaDestinoId || null,
              estado: initial?.estado ?? 'pendiente_agendar',
            }, initial?.id)
            setGuardando(false)
          }}
          disabled={!tipoId || guardando}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>

      {nuevoTipo && (
        <NuevoTipoExamenModal
          onCreado={({ tipo }) => {
            setTiposLocal((prev) => [...prev, tipo])
            setTipoId(tipo.id)
            setNuevoTipo(false)
          }}
          onCerrar={() => setNuevoTipo(false)}
        />
      )}
    </Modal>
  )
}

function ResultadoFormModal({
  orden,
  tipos,
  analitosAll,
  resultadosPrevios,
  resultadosExamen,
  onGuardar,
  onCerrar,
}: {
  orden?: OrdenExamen
  tipos: TipoExamen[]
  analitosAll: Analito[]
  resultadosPrevios: ResultadoAnalito[]
  resultadosExamen: ResultadoExamen[]
  onGuardar: (
    resultado: ResultadoExamen,
    analitoValues: ResultadoAnalito[],
    archivos: { meta: AdjuntoMeta; datos: Uint8Array }[],
  ) => Promise<void>
  onCerrar: () => void
}) {
  const [tipoId, setTipoId] = useState(orden?.tipoExamenId ?? '')
  const [fechaRealizacion, setFechaRealizacion] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [centro, setCentro] = useState('')
  const [conclusion, setConclusion] = useState('')
  const [valores, setValores] = useState<Record<string, string>>({})
  const [archivos, setArchivos] = useState<File[]>([])
  const [guardando, setGuardando] = useState(false)
  // Creación rápida: tipo y analitos creados aquí quedan disponibles sin
  // recargar y sin perder lo ya digitado en el formulario.
  const [tiposLocal, setTiposLocal] = useState(tipos)
  const [analitosLocal, setAnalitosLocal] = useState(analitosAll)
  const [nuevoTipo, setNuevoTipo] = useState(false)

  const tipo = tiposLocal.find((t) => t.id === tipoId)
  const analitos = analitosLocal.filter((a) => a.tipoExamenId === tipoId && !a.archivado)

  const setValor = (analitoId: string, val: string) =>
    setValores((prev) => ({ ...prev, [analitoId]: val }))

  const previoDeAnalito = (analitoId: string): ResultadoAnalito | undefined => {
    const anteriores = resultadosPrevios
      .filter((ra) => ra.analitoId === analitoId)
      .map((ra) => {
        const res = resultadosExamen.find((r) => r.id === ra.resultadoExamenId)
        return { ...ra, fecha: res?.fechaRealizacion ?? '' }
      })
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
    return anteriores[0]
  }

  const cls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'

  const submit = async () => {
    if (!tipoId) return
    setGuardando(true)
    const resultadoId = nuevoId()
    const resultado: ResultadoExamen = {
      id: resultadoId,
      ordenExamenId: orden?.id ?? null,
      tipoExamenId: tipoId,
      fechaRealizacion,
      centro: centro || undefined,
      conclusion: conclusion || undefined,
    }

    const analitoValues: ResultadoAnalito[] = analitos
      .filter((a) => valores[a.id] && valores[a.id].trim())
      .map((a) => {
        const val = Number(valores[a.id])
        return {
          id: nuevoId(),
          resultadoExamenId: resultadoId,
          analitoId: a.id,
          valorNumerico: val,
          flag: calcularFlag(val, a),
        }
      })

    const archivosData: { meta: AdjuntoMeta; datos: Uint8Array }[] = []
    for (const file of archivos) {
      const buffer = await file.arrayBuffer()
      archivosData.push({
        meta: {
          id: nuevoId(),
          entidadTipo: 'resultadoExamen',
          entidadId: resultadoId,
          nombreArchivo: file.name,
          tipoMime: file.type,
          tamanoBytes: file.size,
        },
        datos: new Uint8Array(buffer),
      })
    }

    await onGuardar(resultado, analitoValues, archivosData)
    setGuardando(false)
  }

  return (
    <Modal titulo="Cargar resultado" abierto onCerrar={onCerrar}>
      <div className="space-y-3">
        {!orden && (
          <SearchSelect
            label="Tipo de examen *"
            items={tiposLocal}
            value={tipoId || null}
            onChange={setTipoId}
            displayFn={(t) => t.nombre}
            idFn={(t) => t.id}
            onCreateNew={() => setNuevoTipo(true)}
            crearLabel="+ Nuevo tipo de examen"
            placeholder="Buscar examen…"
          />
        )}
        {orden && <p className="text-sm font-medium text-slate-700">{tipo?.nombre}</p>}

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Fecha de realización</span>
          <input type="date" value={fechaRealizacion} onChange={(e) => setFechaRealizacion(e.target.value)} className={cls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Centro / laboratorio</span>
          <input type="text" value={centro} onChange={(e) => setCentro(e.target.value)} className={cls} />
        </label>

        {tipo?.esCuantitativo && analitos.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <span className="mb-2 block text-sm font-medium text-slate-700">Valores</span>
            <div className="space-y-2">
              {analitos.map((a) => {
                const prev = previoDeAnalito(a.id)
                const val = valores[a.id] ?? ''
                const numVal = val ? Number(val) : null
                const flag = numVal != null ? calcularFlag(numVal, a) : null
                const delta = numVal != null && prev ? numVal - prev.valorNumerico : null
                return (
                  <div key={a.id} className="flex items-center gap-2">
                    <div className="flex-1">
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm text-slate-700">{a.nombre}</span>
                        <span className="text-xs text-slate-400">({a.unidad})</span>
                      </div>
                      {prev && (
                        <span className="text-xs text-slate-400">Ant: {prev.valorNumerico}</span>
                      )}
                    </div>
                    <input
                      type="number"
                      step="any"
                      value={val}
                      onChange={(e) => setValor(a.id, e.target.value)}
                      placeholder="—"
                      className="w-24 rounded-lg border border-slate-300 px-2 py-2 text-right text-sm outline-none focus:border-teal-500"
                    />
                    {flag && (
                      <span className={`w-12 rounded-full px-1.5 py-0.5 text-center text-xs font-medium ${FLAG_COLORS[flag]}`}>
                        {flag === 'bajo' ? '↓' : flag === 'alto' ? '↑' : '✓'}
                      </span>
                    )}
                    {delta != null && (
                      <span className={`text-xs font-medium ${delta > 0 ? 'text-red-600' : delta < 0 ? 'text-blue-600' : 'text-slate-400'}`}>
                        {delta > 0 ? '+' : ''}{delta.toFixed(1)}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Conclusión</span>
          <textarea value={conclusion} onChange={(e) => setConclusion(e.target.value)} rows={2} className={cls} />
        </label>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">Adjuntos (PDF, imágenes)</span>
          <input
            type="file"
            multiple
            accept="application/pdf,image/*"
            onChange={(e) => setArchivos(Array.from(e.target.files ?? []))}
            className="block w-full text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-teal-700"
          />
          {archivos.length > 0 && (
            <p className="mt-1 text-xs text-slate-400">{archivos.length} archivo(s) seleccionado(s)</p>
          )}
        </div>

        <button
          onClick={submit}
          disabled={!tipoId || guardando}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {guardando ? 'Guardando…' : 'Guardar resultado'}
        </button>
      </div>

      {nuevoTipo && (
        <NuevoTipoExamenModal
          onCreado={({ tipo: creado, analitos: creados }) => {
            setTiposLocal((prev) => [...prev, creado])
            setAnalitosLocal((prev) => [...prev, ...creados])
            setTipoId(creado.id)
            setNuevoTipo(false)
          }}
          onCerrar={() => setNuevoTipo(false)}
        />
      )}
    </Modal>
  )
}

const CATEGORIAS: { valor: CategoriaExamen; label: string }[] = [
  { valor: 'laboratorio', label: 'Laboratorio' },
  { valor: 'imagen', label: 'Imagen' },
  { valor: 'procedimiento', label: 'Procedimiento' },
  { valor: 'otro', label: 'Otro' },
]

function NuevoTipoExamenModal({
  onCreado,
  onCerrar,
}: {
  onCreado: (resultado: { tipo: TipoExamen; analitos: Analito[] }) => void
  onCerrar: () => void
}) {
  const [nombre, setNombre] = useState('')
  const [categoria, setCategoria] = useState<CategoriaExamen>('laboratorio')
  const [esCuantitativo, setEsCuantitativo] = useState(false)
  const [filas, setFilas] = useState<
    { nombre: string; unidad: string; min: string; max: string }[]
  >([])
  const [guardando, setGuardando] = useState(false)

  const agregarFila = () =>
    setFilas((prev) => [...prev, { nombre: '', unidad: '', min: '', max: '' }])
  const quitarFila = (i: number) =>
    setFilas((prev) => prev.filter((_, idx) => idx !== i))
  const actualizarFila = (i: number, campo: string, valor: string) =>
    setFilas((prev) => prev.map((f, idx) => (idx === i ? { ...f, [campo]: valor } : f)))

  const valido =
    nombre.trim() &&
    (!esCuantitativo || filas.every((f) => f.nombre.trim() && f.unidad.trim()))

  const crear = async () => {
    if (!valido) return
    setGuardando(true)
    const tipo: TipoExamen = {
      id: nuevoId(),
      nombre: nombre.trim(),
      categoria,
      esCuantitativo,
    }
    const analitos: Analito[] = esCuantitativo
      ? filas
          .filter((f) => f.nombre.trim())
          .map((f) => ({
            id: nuevoId(),
            tipoExamenId: tipo.id,
            nombre: f.nombre.trim(),
            unidad: f.unidad.trim(),
            rangoRefMin: f.min !== '' ? Number(f.min) : null,
            rangoRefMax: f.max !== '' ? Number(f.max) : null,
          }))
      : []
    await tiposExamenRepo.guardar(tipo)
    if (analitos.length > 0) await analitosRepo.guardarVarios(analitos)
    setGuardando(false)
    onCreado({ tipo, analitos })
  }

  const cls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'

  return (
    <Modal titulo="Nuevo tipo de examen" abierto onCerrar={onCerrar}>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nombre *</span>
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Ferritina" className={cls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Categoría</span>
          <select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaExamen)} className={cls}>
            {CATEGORIAS.map((c) => (
              <option key={c.valor} value={c.valor}>{c.label}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setEsCuantitativo(!esCuantitativo)}
          className={`flex w-full items-center justify-between rounded-lg border px-3 py-3 text-left text-sm font-medium ${
            esCuantitativo
              ? 'border-teal-600 bg-teal-50 text-teal-800'
              : 'border-slate-300 text-slate-600'
          }`}
        >
          Con valores medibles (analitos)
          <span>{esCuantitativo ? 'Sí' : 'No'}</span>
        </button>

        {esCuantitativo && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Analitos</span>
              <button
                type="button"
                onClick={agregarFila}
                className="flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-sm font-medium text-teal-700 active:bg-teal-100"
              >
                <Icon name="plus" size={14} /> Agregar
              </button>
            </div>
            {filas.length === 0 && (
              <p className="py-2 text-center text-sm text-slate-400">
                Define al menos un analito con su unidad y rango
              </p>
            )}
            {filas.map((f, i) => (
              <div key={i} className="mb-2 rounded-lg bg-white p-3 shadow-sm">
                <div className="mb-2 flex items-start justify-between">
                  <span className="text-xs font-medium text-slate-500">Analito {i + 1}</span>
                  <button type="button" onClick={() => quitarFila(i)} className="text-slate-400 active:text-red-500">
                    <Icon name="close" size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={f.nombre}
                    onChange={(e) => actualizarFila(i, 'nombre', e.target.value)}
                    placeholder="Nombre *"
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-teal-500"
                  />
                  <input
                    type="text"
                    value={f.unidad}
                    onChange={(e) => actualizarFila(i, 'unidad', e.target.value)}
                    placeholder="Unidad * (mg/dL)"
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-teal-500"
                  />
                  <input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    value={f.min}
                    onChange={(e) => actualizarFila(i, 'min', e.target.value)}
                    placeholder="Rango mín"
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-teal-500"
                  />
                  <input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    value={f.max}
                    onChange={(e) => actualizarFila(i, 'max', e.target.value)}
                    placeholder="Rango máx"
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-teal-500"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={() => void crear()}
          disabled={!valido || guardando}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {guardando ? 'Creando…' : 'Crear y seleccionar'}
        </button>
      </div>
    </Modal>
  )
}

function ResultadoDetalleModal({
  resultado,
  analitosResultado,
  analitosAll,
  tipos,
  resultadosPrevios,
  resultadosExamen,
  onCerrar,
}: {
  resultado: ResultadoExamen
  analitosResultado: ResultadoAnalito[]
  analitosAll: Analito[]
  tipos: TipoExamen[]
  resultadosPrevios: ResultadoAnalito[]
  resultadosExamen: ResultadoExamen[]
  onCerrar: () => void
}) {
  const [adjuntos, setAdjuntos] = useState<AdjuntoMeta[]>([])
  const tipo = tipos.find((t) => t.id === resultado.tipoExamenId)

  useEffect(() => {
    void adjuntosRepo.listarPorEntidad('resultadoExamen', resultado.id).then(setAdjuntos)
  }, [resultado.id])

  const abrirAdjunto = async (adj: AdjuntoMeta) => {
    const datos = await adjuntosRepo.obtenerDatos(adj.id)
    if (!datos) return
    const blob = new Blob([datos], { type: adj.tipoMime })
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const historialAnalito = (analitoId: string) => {
    return resultadosPrevios
      .filter((ra) => ra.analitoId === analitoId)
      .map((ra) => {
        const res = resultadosExamen.find((r) => r.id === ra.resultadoExamenId)
        return { ...ra, fecha: res?.fechaRealizacion ?? '' }
      })
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
  }

  return (
    <Modal titulo={tipo?.nombre ?? 'Resultado'} abierto onCerrar={onCerrar}>
      <div className="space-y-4">
        <div>
          <p className="text-sm text-slate-500">
            {format(parseISO(resultado.fechaRealizacion), "d MMM yyyy", { locale: es })}
          </p>
          {resultado.centro && <p className="text-xs text-slate-400">{resultado.centro}</p>}
        </div>

        {analitosResultado.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">Valores</h3>
            <div className="space-y-2">
              {analitosResultado.map((ra) => {
                const analito = analitosAll.find((a) => a.id === ra.analitoId)
                const hist = historialAnalito(ra.analitoId)
                const prevIdx = hist.findIndex((h) => h.id === ra.id) - 1
                const prev = prevIdx >= 0 ? hist[prevIdx] : undefined
                const delta = prev ? ra.valorNumerico - prev.valorNumerico : null
                return (
                  <div key={ra.id} className="rounded-lg bg-slate-50 px-3 py-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-sm font-medium text-slate-900">{analito?.nombre}</span>
                        <span className="ml-1 text-xs text-slate-400">({analito?.unidad})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-semibold text-slate-900">{ra.valorNumerico}</span>
                        {ra.flag && (
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${FLAG_COLORS[ra.flag]}`}>
                            {ra.flag}
                          </span>
                        )}
                        {delta != null && (
                          <span className={`text-xs font-medium ${delta > 0 ? 'text-red-600' : delta < 0 ? 'text-blue-600' : 'text-slate-400'}`}>
                            {delta > 0 ? '+' : ''}{delta.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                    {analito && (analito.rangoRefMin != null || analito.rangoRefMax != null) && (
                      <p className="mt-0.5 text-xs text-slate-400">
                        Ref: {analito.rangoRefMin ?? '—'} – {analito.rangoRefMax ?? '—'} {analito.unidad}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {resultado.conclusion && (
          <div>
            <h3 className="mb-1 text-sm font-semibold uppercase tracking-wider text-slate-500">Conclusión</h3>
            <p className="text-sm text-slate-700">{resultado.conclusion}</p>
          </div>
        )}

        {adjuntos.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">Adjuntos</h3>
            <div className="space-y-1.5">
              {adjuntos.map((adj) => (
                <button
                  key={adj.id}
                  onClick={() => void abrirAdjunto(adj)}
                  className="flex w-full items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-left active:bg-slate-100"
                >
                  <Icon name="download" size={16} className="text-teal-700" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900">{adj.nombreArchivo}</p>
                    <p className="text-xs text-slate-400">{(adj.tamanoBytes / 1024).toFixed(0)} KB</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
