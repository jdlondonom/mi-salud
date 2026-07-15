import { useCallback, useEffect, useState } from 'react'
import {
  formulasRepo,
  profesionalesRepo,
  medicamentosRecetadosRepo,
  entregasMedicamentoRepo,
  medicamentosCatalogoRepo,
} from '../../data'
import { nuevoId } from '../../crypto'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { SearchSelect } from '../../components/SearchSelect'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { es } from 'date-fns/locale'
import { generarEntregaRolling } from '../../domain/entregas'
import { guardarFormulaConMedicamentos } from './logica'
import { coincideTexto } from '../../domain/texto'
import type {
  EntregaMedicamento,
  EstadoFormula,
  FormaFarmaceutica,
  Formula,
  MedicamentoCatalogo,
  MedicamentoRecetado,
  Profesional,
} from '../../domain/types'

const ESTADOS_LABEL: Record<EstadoFormula, { label: string; color: string }> = {
  activa: { label: 'Activa', color: 'bg-green-100 text-green-800' },
  vencida: { label: 'Vencida', color: 'bg-amber-100 text-amber-800' },
  anulada: { label: 'Anulada', color: 'bg-red-100 text-red-800' },
}

export function FormulasPage() {
  const [formulas, setFormulas] = useState<Formula[]>([])
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [medsRecetados, setMedsRecetados] = useState<MedicamentoRecetado[]>([])
  const [entregas, setEntregas] = useState<EntregaMedicamento[]>([])
  const [medsCatalogo, setMedsCatalogo] = useState<MedicamentoCatalogo[]>([])
  const [filtro, setFiltro] = useState<EstadoFormula | 'todas'>('todas')
  const [vista, setVista] = useState<'formulas' | 'calendario'>('formulas')
  const [modal, setModal] = useState<'nueva' | null>(null)
  const [detalle, setDetalle] = useState<Formula | null>(null)

  const cargar = useCallback(async () => {
    const [f, p, mr, e, mc] = await Promise.all([
      formulasRepo.listar(),
      profesionalesRepo.listar(),
      medicamentosRecetadosRepo.listar(),
      entregasMedicamentoRepo.listar(),
      medicamentosCatalogoRepo.listar(),
    ])
    setFormulas(f)
    setProfesionales(p)
    setMedsRecetados(mr)
    setEntregas(e)
    setMedsCatalogo(mc)
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  const nombreProf = (id: string) =>
    profesionales.find((p) => p.id === id)?.nombre ?? '—'

  const medsDeFormula = (formulaId: string) =>
    medsRecetados.filter((m) => m.formulaId === formulaId)

  const entregasDeMed = (medRecetadoId: string) =>
    entregas.filter((e) => e.medicamentoRecetadoId === medRecetadoId)

  const nombreMedCatalogo = (id: string) =>
    medsCatalogo.find((m) => m.id === id)?.nombre ?? '—'

  const filtradas = formulas
    .filter((f) => filtro === 'todas' || f.estado === filtro)
    .sort((a, b) => b.fechaEmision.localeCompare(a.fechaEmision))

  const reclamarEntrega = async (entrega: EntregaMedicamento) => {
    await entregasMedicamentoRepo.guardar({
      ...entrega,
      estado: 'reclamada',
      fechaReclamoReal: format(new Date(), 'yyyy-MM-dd'),
    })
    const receta = medsRecetados.find((m) => m.id === entrega.medicamentoRecetadoId)
    const formula = receta && formulas.find((f) => f.id === receta.formulaId)
    if (formula && formula.vigenciaMeses === null) {
      // Rolling: reclamar la entrega actual programa la del mes siguiente
      await entregasMedicamentoRepo.guardar(
        generarEntregaRolling(
          entrega.medicamentoRecetadoId,
          format(addMonths(new Date(), 1), 'yyyy-MM-dd'),
        ),
      )
    }
    await cargar()
  }

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Fórmulas</h1>
        <button
          onClick={() => setModal('nueva')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-700 text-white active:bg-teal-800"
        >
          <Icon name="plus" size={20} />
        </button>
      </div>

      <div className="mb-4 flex gap-1.5">
        {(['formulas', 'calendario'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setVista(v)}
            className={`flex-1 rounded-full py-2 text-sm font-medium ${
              vista === v ? 'bg-teal-700 text-white' : 'bg-white text-slate-600 shadow-sm'
            }`}
          >
            {v === 'formulas' ? 'Fórmulas' : 'Calendario'}
          </button>
        ))}
      </div>

      {vista === 'calendario' && (
        <CalendarioReclamos
          entregas={entregas}
          medsRecetados={medsRecetados}
          nombreMedCatalogo={nombreMedCatalogo}
          nombreProfDeFormula={(formulaId) => {
            const f = formulas.find((x) => x.id === formulaId)
            return f ? nombreProf(f.profesionalId) : '—'
          }}
          onReclamar={reclamarEntrega}
        />
      )}

      {vista === 'formulas' && (
        <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
          {(['todas', 'activa', 'vencida', 'anulada'] as const).map((e) => (
            <button
              key={e}
              onClick={() => setFiltro(e)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
                filtro === e ? 'bg-teal-700 text-white' : 'bg-white text-slate-600 shadow-sm'
              }`}
            >
              {e === 'todas' ? 'Todas' : ESTADOS_LABEL[e].label}
            </button>
          ))}
        </div>
      )}

      {vista === 'formulas' && (filtradas.length === 0 ? (
        <div className="mt-12 text-center">
          <Icon name="pill" size={40} className="mx-auto text-slate-200" />
          <p className="mt-2 text-sm text-slate-400">Sin fórmulas registradas</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtradas.map((f) => {
            const meds = medsDeFormula(f.id)
            const est = ESTADOS_LABEL[f.estado]
            const pendientes = meds.flatMap((m) =>
              entregasDeMed(m.id).filter((e) => e.estado === 'pendiente'),
            ).length
            return (
              <button
                key={f.id}
                onClick={() => setDetalle(f)}
                className="w-full rounded-xl bg-white px-4 py-3 text-left shadow-sm"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-base font-medium text-slate-900">{nombreProf(f.profesionalId)}</p>
                    <p className="text-sm text-slate-500">
                      {format(parseISO(f.fechaEmision), "d MMM yyyy", { locale: es })}
                      {f.vigenciaMeses ? ` · ${f.vigenciaMeses} meses` : ' · Indefinida'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {meds.map((m) => nombreMedCatalogo(m.medicamentoCatalogoId)).join(', ')}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${est.color}`}>{est.label}</span>
                    {pendientes > 0 && (
                      <span className="text-xs text-teal-700">{pendientes} por reclamar</span>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      ))}

      {modal && (
        <FormulaFormModal
          profesionales={profesionales.filter((p) => !p.archivado)}
          medsCatalogo={medsCatalogo.filter((m) => !m.archivado)}
          onGuardar={async (formula, meds) => {
            await guardarFormulaConMedicamentos(formula, meds)
            setModal(null)
            await cargar()
          }}
          onCerrar={() => setModal(null)}
        />
      )}

      {detalle && (
        <FormulaDetalleModal
          formula={detalle}
          profesionales={profesionales}
          medsRecetados={medsDeFormula(detalle.id)}
          entregas={medsDeFormula(detalle.id).flatMap((m) => entregasDeMed(m.id))}
          medsCatalogo={medsCatalogo}
          onReclamar={reclamarEntrega}
          onRenovar={async () => {
            const nuevaFormula: Formula = {
              id: nuevoId(),
              profesionalId: detalle.profesionalId,
              fechaEmision: format(new Date(), 'yyyy-MM-dd'),
              vigenciaMeses: detalle.vigenciaMeses,
              estado: 'activa',
            }
            const medsOriginales = medsDeFormula(detalle.id)
            const nuevosMeds: MedicamentoRecetado[] = medsOriginales.map((m) => ({
              ...m,
              id: nuevoId(),
              formulaId: nuevaFormula.id,
            }))
            await formulasRepo.guardar({ ...detalle, estado: 'vencida' })
            await guardarFormulaConMedicamentos(nuevaFormula, nuevosMeds)
            setDetalle(null)
            await cargar()
          }}
          onAnular={async () => {
            await formulasRepo.guardar({ ...detalle, estado: 'anulada' })
            setDetalle(null)
            await cargar()
          }}
          onCerrar={() => setDetalle(null)}
        />
      )}
    </div>
  )
}

/** Reutilizable: desde FormulasPage (profesional libre) y desde el cierre de
 *  cita (profesional fijo + fecha de la cita + vínculo citaId). */
export function FormulaFormModal({
  profesionales,
  medsCatalogo,
  profesionalFijo,
  fechaEmisionInicial,
  citaId,
  onGuardar,
  onCerrar,
}: {
  profesionales: Profesional[]
  medsCatalogo: MedicamentoCatalogo[]
  profesionalFijo?: Profesional
  fechaEmisionInicial?: string
  citaId?: string
  onGuardar: (formula: Formula, meds: MedicamentoRecetado[]) => Promise<void>
  onCerrar: () => void
}) {
  const [profId, setProfId] = useState(profesionalFijo?.id ?? '')
  const [fechaEmision, setFechaEmision] = useState(
    fechaEmisionInicial ?? format(new Date(), 'yyyy-MM-dd'),
  )
  const [tipoVigencia, setTipoVigencia] = useState<'meses' | 'indefinida'>('meses')
  const [vigenciaMeses, setVigenciaMeses] = useState(6)
  const [meds, setMeds] = useState<{ medCatId: string; dosis: string; frecuencia: string; cantidad: string }[]>([])
  const [guardando, setGuardando] = useState(false)
  // Creación rápida sin perder lo digitado: el catálogo local acumula los
  // medicamentos creados desde el propio formulario.
  const [catalogoLocal, setCatalogoLocal] = useState(medsCatalogo)
  const [nuevoMedEnFila, setNuevoMedEnFila] = useState<number | null>(null)

  const agregarMed = () => setMeds((prev) => [...prev, { medCatId: '', dosis: '', frecuencia: '', cantidad: '' }])
  const quitarMed = (i: number) => setMeds((prev) => prev.filter((_, idx) => idx !== i))
  const actualizarMed = (i: number, campo: string, valor: string) =>
    setMeds((prev) => prev.map((m, idx) => (idx === i ? { ...m, [campo]: valor } : m)))

  const valido = profId && fechaEmision && meds.length > 0 && meds.every((m) => m.medCatId && m.dosis && m.frecuencia)

  const submit = async () => {
    if (!valido) return
    setGuardando(true)
    const formulaId = nuevoId()
    const formula: Formula = {
      id: formulaId,
      citaId: citaId ?? null,
      profesionalId: profId,
      fechaEmision,
      vigenciaMeses: tipoVigencia === 'meses' ? vigenciaMeses : null,
      estado: 'activa',
    }
    const medsRecetados: MedicamentoRecetado[] = meds.map((m) => ({
      id: nuevoId(),
      formulaId,
      medicamentoCatalogoId: m.medCatId,
      dosis: m.dosis,
      frecuencia: m.frecuencia,
      cantidadPorEntrega: m.cantidad || undefined,
    }))
    await onGuardar(formula, medsRecetados)
    setGuardando(false)
  }

  const cls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'

  return (
    <Modal titulo="Nueva fórmula" abierto onCerrar={onCerrar}>
      <div className="space-y-3">
        {profesionalFijo ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700">
            {profesionalFijo.nombre} — {profesionalFijo.especialidad}
          </p>
        ) : (
          <SearchSelect
            label="Profesional *"
            items={profesionales}
            value={profId || null}
            onChange={setProfId}
            displayFn={(p) => `${p.nombre} — ${p.especialidad}`}
            idFn={(p) => p.id}
            placeholder="Buscar profesional…"
          />
        )}

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Fecha de emisión</span>
          <input type="date" value={fechaEmision} onChange={(e) => setFechaEmision(e.target.value)} className={cls} />
        </label>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">Vigencia</span>
          <div className="flex gap-2">
            {(['meses', 'indefinida'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipoVigencia(t)}
                className={`flex-1 rounded-lg border px-3 py-2.5 text-sm font-medium ${
                  tipoVigencia === t ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-300 text-slate-600'
                }`}
              >
                {t === 'meses' ? 'Meses' : 'Indefinida'}
              </button>
            ))}
          </div>
          {tipoVigencia === 'meses' && (
            <input
              type="number"
              min={1}
              max={24}
              value={vigenciaMeses}
              onChange={(e) => setVigenciaMeses(Number(e.target.value))}
              className={`${cls} mt-2`}
            />
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">Medicamentos *</span>
            <button type="button" onClick={agregarMed} className="flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-sm font-medium text-teal-700 active:bg-teal-100">
              <Icon name="plus" size={14} /> Agregar
            </button>
          </div>
          {meds.length === 0 && <p className="py-2 text-center text-sm text-slate-400">Agrega al menos un medicamento</p>}
          {meds.map((m, i) => (
            <div key={i} className="mb-2 rounded-lg bg-white p-3 shadow-sm">
              <div className="mb-2 flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500">Medicamento {i + 1}</span>
                <button type="button" onClick={() => quitarMed(i)} className="text-slate-400 active:text-red-500">
                  <Icon name="close" size={16} />
                </button>
              </div>
              <SearchSelect
                label=""
                items={catalogoLocal}
                value={m.medCatId || null}
                onChange={(id) => actualizarMed(i, 'medCatId', id)}
                displayFn={(mc) => mc.nombre}
                idFn={(mc) => mc.id}
                filterFn={(mc, q) =>
                  coincideTexto(mc.nombre, q) || coincideTexto(mc.principioActivo, q)
                }
                onCreateNew={() => setNuevoMedEnFila(i)}
                crearLabel="+ Nuevo medicamento"
                placeholder="Buscar medicamento…"
              />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={m.dosis}
                  onChange={(e) => actualizarMed(i, 'dosis', e.target.value)}
                  placeholder="Dosis *"
                  className="rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-teal-500"
                />
                <input
                  type="text"
                  value={m.frecuencia}
                  onChange={(e) => actualizarMed(i, 'frecuencia', e.target.value)}
                  placeholder="Frecuencia *"
                  className="rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-teal-500"
                />
              </div>
              <input
                type="text"
                value={m.cantidad}
                onChange={(e) => actualizarMed(i, 'cantidad', e.target.value)}
                placeholder="Cantidad por entrega"
                className="mt-2 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none focus:border-teal-500"
              />
            </div>
          ))}
        </div>

        <button
          onClick={submit}
          disabled={!valido || guardando}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {guardando ? 'Guardando…' : 'Crear fórmula'}
        </button>
      </div>

      {nuevoMedEnFila !== null && (
        <NuevoMedicamentoModal
          onCreado={(med) => {
            setCatalogoLocal((prev) => [...prev, med])
            actualizarMed(nuevoMedEnFila, 'medCatId', med.id)
            setNuevoMedEnFila(null)
          }}
          onCerrar={() => setNuevoMedEnFila(null)}
        />
      )}
    </Modal>
  )
}

const FORMAS: { valor: FormaFarmaceutica; label: string }[] = [
  { valor: 'tableta', label: 'Tableta' },
  { valor: 'capsula', label: 'Cápsula' },
  { valor: 'inyeccion', label: 'Inyección' },
  { valor: 'gotas', label: 'Gotas' },
  { valor: 'inhalador', label: 'Inhalador' },
  { valor: 'otra', label: 'Otra' },
]

function NuevoMedicamentoModal({
  onCreado,
  onCerrar,
}: {
  onCreado: (med: MedicamentoCatalogo) => void
  onCerrar: () => void
}) {
  const [nombre, setNombre] = useState('')
  const [principioActivo, setPrincipioActivo] = useState('')
  const [concentracion, setConcentracion] = useState('')
  const [forma, setForma] = useState<FormaFarmaceutica>('tableta')
  const [guardando, setGuardando] = useState(false)

  const cls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'

  const crear = async () => {
    if (!nombre.trim()) return
    setGuardando(true)
    const med: MedicamentoCatalogo = {
      id: nuevoId(),
      nombre: nombre.trim(),
      principioActivo: principioActivo.trim() || undefined,
      concentracion: concentracion.trim() || undefined,
      formaFarmaceutica: forma,
    }
    await medicamentosCatalogoRepo.guardar(med)
    setGuardando(false)
    onCreado(med)
  }

  return (
    <Modal titulo="Nuevo medicamento" abierto onCerrar={onCerrar}>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nombre *</span>
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Enalapril 20mg" className={cls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Principio activo</span>
          <input type="text" value={principioActivo} onChange={(e) => setPrincipioActivo(e.target.value)} className={cls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Concentración</span>
          <input type="text" value={concentracion} onChange={(e) => setConcentracion(e.target.value)} placeholder="Ej: 20 mg" className={cls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Forma farmacéutica</span>
          <select value={forma} onChange={(e) => setForma(e.target.value as FormaFarmaceutica)} className={cls}>
            {FORMAS.map((f) => (
              <option key={f.valor} value={f.valor}>{f.label}</option>
            ))}
          </select>
        </label>
        <button
          onClick={() => void crear()}
          disabled={!nombre.trim() || guardando}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {guardando ? 'Creando…' : 'Crear y seleccionar'}
        </button>
      </div>
    </Modal>
  )
}

function FormulaDetalleModal({
  formula,
  profesionales,
  medsRecetados,
  entregas,
  medsCatalogo,
  onReclamar,
  onRenovar,
  onAnular,
  onCerrar,
}: {
  formula: Formula
  profesionales: Profesional[]
  medsRecetados: MedicamentoRecetado[]
  entregas: EntregaMedicamento[]
  medsCatalogo: MedicamentoCatalogo[]
  onReclamar: (e: EntregaMedicamento) => Promise<void>
  onRenovar: () => Promise<void>
  onAnular: () => Promise<void>
  onCerrar: () => void
}) {
  const prof = profesionales.find((p) => p.id === formula.profesionalId)
  const nombreMed = (catId: string) => medsCatalogo.find((m) => m.id === catId)?.nombre ?? '—'
  const vencida = formula.vigenciaMeses
    ? isBefore(addMonths(parseISO(formula.fechaEmision), formula.vigenciaMeses), new Date())
    : false

  return (
    <Modal titulo="Detalle de fórmula" abierto onCerrar={onCerrar}>
      <div className="space-y-4">
        <div>
          <p className="text-base font-medium text-slate-900">{prof?.nombre ?? '—'}</p>
          <p className="text-sm text-slate-500">
            {format(parseISO(formula.fechaEmision), "d MMM yyyy", { locale: es })}
            {formula.vigenciaMeses ? ` · ${formula.vigenciaMeses} meses` : ' · Indefinida'}
          </p>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${ESTADOS_LABEL[formula.estado].color}`}>
            {ESTADOS_LABEL[formula.estado].label}
          </span>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">Medicamentos</h3>
          {medsRecetados.map((m) => (
            <div key={m.id} className="mb-2 rounded-lg bg-slate-50 p-3">
              <p className="font-medium text-slate-900">{nombreMed(m.medicamentoCatalogoId)}</p>
              <p className="text-sm text-slate-500">{m.dosis} · {m.frecuencia}</p>
              {m.cantidadPorEntrega && <p className="text-xs text-slate-400">Cantidad: {m.cantidadPorEntrega}</p>}
            </div>
          ))}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">Entregas</h3>
          {entregas.length === 0 ? (
            <p className="text-sm text-slate-400">Sin entregas programadas</p>
          ) : (
            <div className="space-y-1.5">
              {entregas
                .sort((a, b) => a.fechaProgramada.localeCompare(b.fechaProgramada))
                .map((e) => {
                  const med = medsRecetados.find((m) => m.id === e.medicamentoRecetadoId)
                  return (
                    <div key={e.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {format(parseISO(e.fechaProgramada), "d MMM yyyy", { locale: es })}
                        </p>
                        <p className="text-xs text-slate-400">{med ? nombreMed(med.medicamentoCatalogoId) : ''}</p>
                      </div>
                      {e.estado === 'pendiente' ? (
                        <button
                          onClick={() => void onReclamar(e)}
                          className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-700 active:bg-teal-100"
                        >
                          Reclamar
                        </button>
                      ) : (
                        <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                          {e.fechaReclamoReal
                            ? format(parseISO(e.fechaReclamoReal), 'd MMM', { locale: es })
                            : 'Reclamada'}
                        </span>
                      )}
                    </div>
                  )
                })}
            </div>
          )}
        </div>

        {formula.estado === 'activa' && (
          <div className="flex gap-2">
            {vencida && (
              <button
                onClick={() => void onRenovar()}
                className="flex-1 rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white active:bg-teal-800"
              >
                Renovar fórmula
              </button>
            )}
            <button
              onClick={() => void onAnular()}
              className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700 active:bg-red-100"
            >
              Anular
            </button>
          </div>
        )}
        {formula.estado === 'vencida' && (
          <button
            onClick={() => void onRenovar()}
            className="w-full rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white active:bg-teal-800"
          >
            Renovar fórmula
          </button>
        )}
      </div>
    </Modal>
  )
}

const DIAS_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

function CalendarioReclamos({
  entregas,
  medsRecetados,
  nombreMedCatalogo,
  nombreProfDeFormula,
  onReclamar,
}: {
  entregas: EntregaMedicamento[]
  medsRecetados: MedicamentoRecetado[]
  nombreMedCatalogo: (id: string) => string
  nombreProfDeFormula: (formulaId: string) => string
  onReclamar: (entrega: EntregaMedicamento) => Promise<void>
}) {
  const [mes, setMes] = useState(() => startOfMonth(new Date()))
  const [diaSel, setDiaSel] = useState(() => new Date())

  const dias = eachDayOfInterval({
    start: startOfWeek(startOfMonth(mes), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(mes), { weekStartsOn: 1 }),
  })

  const entregasDe = (dia: Date) =>
    entregas.filter((e) => isSameDay(parseISO(e.fechaProgramada), dia))

  const colorDia = (lista: EntregaMedicamento[]): string | null => {
    if (lista.length === 0) return null
    const hoy = new Date()
    if (lista.some((e) => e.estado === 'pendiente' && isBefore(parseISO(e.fechaProgramada), hoy) && !isToday(parseISO(e.fechaProgramada))))
      return 'bg-red-500'
    if (lista.some((e) => e.estado === 'pendiente')) return 'bg-teal-500'
    return 'bg-green-500'
  }

  const entregasDia = entregasDe(diaSel)
  const infoDe = (e: EntregaMedicamento) => {
    const receta = medsRecetados.find((m) => m.id === e.medicamentoRecetadoId)
    return {
      med: receta ? nombreMedCatalogo(receta.medicamentoCatalogoId) : 'Medicamento',
      prof: receta ? nombreProfDeFormula(receta.formulaId) : '—',
      cantidad: receta?.cantidadPorEntrega,
    }
  }

  return (
    <div>
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <button
            onClick={() => setMes((m) => addMonths(m, -1))}
            aria-label="Mes anterior"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 active:bg-slate-100"
          >
            <Icon name="chevronL" size={20} />
          </button>
          <p className="text-base font-semibold capitalize text-slate-900">
            {format(mes, 'MMMM yyyy', { locale: es })}
          </p>
          <button
            onClick={() => setMes((m) => addMonths(m, 1))}
            aria-label="Mes siguiente"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 active:bg-slate-100"
          >
            <Icon name="chevronR" size={20} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-y-1 text-center">
          {DIAS_SEMANA.map((d, i) => (
            <span key={`${d}-${i}`} className="text-xs font-medium text-slate-400">
              {d}
            </span>
          ))}
          {dias.map((dia) => {
            const lista = entregasDe(dia)
            const punto = colorDia(lista)
            const delMes = isSameMonth(dia, mes)
            const seleccionado = isSameDay(dia, diaSel)
            return (
              <button
                key={dia.toISOString()}
                onClick={() => setDiaSel(dia)}
                className={`mx-auto flex h-11 w-11 flex-col items-center justify-center rounded-full text-sm ${
                  seleccionado
                    ? 'bg-teal-700 font-semibold text-white'
                    : isToday(dia)
                      ? 'bg-teal-50 font-semibold text-teal-800'
                      : delMes
                        ? 'text-slate-700'
                        : 'text-slate-300'
                }`}
              >
                {format(dia, 'd')}
                <span
                  className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                    punto ? (seleccionado ? 'bg-white' : punto) : 'bg-transparent'
                  }`}
                />
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
          {format(diaSel, "EEEE d 'de' MMMM", { locale: es })}
        </h2>
        {entregasDia.length === 0 ? (
          <p className="rounded-xl bg-white px-4 py-5 text-center text-sm text-slate-400 shadow-sm">
            Sin entregas programadas este día.
          </p>
        ) : (
          <div className="space-y-2">
            {entregasDia.map((e) => {
              const info = infoDe(e)
              return (
                <div key={e.id} className="rounded-xl bg-white px-4 py-3 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-medium text-slate-900">
                        {info.med}
                      </p>
                      <p className="text-xs text-slate-400">
                        {info.prof}
                        {info.cantidad ? ` · ${info.cantidad}` : ''}
                      </p>
                    </div>
                    {e.estado === 'pendiente' ? (
                      <button
                        onClick={() => void onReclamar(e)}
                        className="shrink-0 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white active:bg-teal-800"
                      >
                        Reclamar
                      </button>
                    ) : (
                      <span
                        className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                          e.estado === 'reclamada'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {e.estado === 'reclamada' && <Icon name="check" size={12} />}
                        {e.estado === 'reclamada' ? 'Reclamada' : 'No reclamada'}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
