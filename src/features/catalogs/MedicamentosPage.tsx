import { useCallback, useEffect, useState } from 'react'
import {
  formulasRepo,
  medicamentosCatalogoRepo,
  medicamentosRecetadosRepo,
  profesionalesRepo,
} from '../../data'
import { nuevoId } from '../../crypto'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { coincideTexto } from '../../domain/texto'
import { addMonths, format, formatDistanceToNowStrict, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import type {
  FormaFarmaceutica,
  Formula,
  MedicamentoCatalogo,
  MedicamentoRecetado,
  Profesional,
} from '../../domain/types'

const FORMAS: { valor: FormaFarmaceutica; label: string }[] = [
  { valor: 'tableta', label: 'Tableta' },
  { valor: 'capsula', label: 'Cápsula' },
  { valor: 'inyeccion', label: 'Inyección' },
  { valor: 'gotas', label: 'Gotas' },
  { valor: 'inhalador', label: 'Inhalador' },
  { valor: 'otra', label: 'Otra' },
]

const vacio: Omit<MedicamentoCatalogo, 'id'> = {
  nombre: '',
  principioActivo: '',
  concentracion: '',
  formaFarmaceutica: 'tableta',
  unidadDeEntrega: '',
  notas: '',
}

export function MedicamentosPage() {
  const [items, setItems] = useState<MedicamentoCatalogo[]>([])
  const [recetados, setRecetados] = useState<MedicamentoRecetado[]>([])
  const [formulas, setFormulas] = useState<Formula[]>([])
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [mostrarArchivados, setMostrarArchivados] = useState(false)
  const [modal, setModal] = useState<MedicamentoCatalogo | 'nuevo' | null>(null)
  const [ficha, setFicha] = useState<MedicamentoCatalogo | null>(null)

  const cargar = useCallback(async () => {
    const [m, mr, f, p] = await Promise.all([
      medicamentosCatalogoRepo.listar(),
      medicamentosRecetadosRepo.listar(),
      formulasRepo.listar(),
      profesionalesRepo.listar(),
    ])
    setItems(m)
    setRecetados(mr)
    setFormulas(f)
    setProfesionales(p)
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  const filtrados = items
    .filter((m) => mostrarArchivados || !m.archivado)
    .filter(
      (m) =>
        !busqueda ||
        coincideTexto(m.nombre, busqueda) ||
        coincideTexto(m.principioActivo, busqueda),
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre))

  const guardar = async (data: Omit<MedicamentoCatalogo, 'id'>, id?: string) => {
    await medicamentosCatalogoRepo.guardar({ id: id ?? nuevoId(), ...data })
    setModal(null)
    await cargar()
  }

  const archivar = async (m: MedicamentoCatalogo) => {
    await medicamentosCatalogoRepo.guardar({ ...m, archivado: !m.archivado })
    await cargar()
  }

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Medicamentos</h1>
        <button
          onClick={() => setModal('nuevo')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-700 text-white active:bg-teal-800"
        >
          <Icon name="plus" size={20} />
        </button>
      </div>

      <div className="relative mb-3">
        <Icon name="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar medicamento…"
          className="block w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
        />
      </div>

      <label className="mb-3 flex items-center gap-2 text-sm text-slate-500">
        <input type="checkbox" checked={mostrarArchivados} onChange={(e) => setMostrarArchivados(e.target.checked)} className="rounded" />
        Mostrar archivados
      </label>

      {filtrados.length === 0 ? (
        <div className="mt-12 text-center">
          <Icon name="pill" size={40} className="mx-auto text-slate-200" />
          <p className="mt-2 text-sm text-slate-400">
            {busqueda ? 'Sin resultados' : 'Sin medicamentos en el catálogo'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map((m) => (
            <div
              key={m.id}
              className={`flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm ${m.archivado ? 'opacity-50' : ''}`}
            >
              <button onClick={() => setFicha(m)} className="flex-1 text-left">
                <p className="text-base font-medium text-slate-900">{m.nombre}</p>
                <p className="text-sm text-slate-500">
                  {FORMAS.find((f) => f.valor === m.formaFarmaceutica)?.label}
                  {m.concentracion ? ` · ${m.concentracion}` : ''}
                </p>
                {m.principioActivo && <p className="text-xs text-slate-400">{m.principioActivo}</p>}
              </button>
              <button
                onClick={() => void archivar(m)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 active:bg-slate-100"
                title={m.archivado ? 'Restaurar' : 'Archivar'}
              >
                <Icon name={m.archivado ? 'refresh' : 'archive'} size={18} />
              </button>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <FormMedicamento
          initial={modal === 'nuevo' ? undefined : modal}
          onGuardar={guardar}
          onCerrar={() => setModal(null)}
        />
      )}

      {ficha && (
        <FichaMedicamentoModal
          med={ficha}
          recetados={recetados.filter((r) => r.medicamentoCatalogoId === ficha.id)}
          formulas={formulas}
          profesionales={profesionales}
          onEditar={() => {
            setModal(ficha)
            setFicha(null)
          }}
          onCerrar={() => setFicha(null)}
        />
      )}
    </div>
  )
}

function FichaMedicamentoModal({
  med,
  recetados,
  formulas,
  profesionales,
  onEditar,
  onCerrar,
}: {
  med: MedicamentoCatalogo
  recetados: MedicamentoRecetado[]
  formulas: Formula[]
  profesionales: Profesional[]
  onEditar: () => void
  onCerrar: () => void
}) {
  const historial = recetados
    .map((r) => {
      const formula = formulas.find((f) => f.id === r.formulaId)
      const prof = formula
        ? profesionales.find((p) => p.id === formula.profesionalId)
        : undefined
      return { receta: r, formula, prof }
    })
    .filter((h) => h.formula)
    .sort((a, b) => b.formula!.fechaEmision.localeCompare(a.formula!.fechaEmision))

  const primeraFecha = historial.length
    ? historial[historial.length - 1].formula!.fechaEmision
    : null

  const medicos = [
    ...new Map(
      historial
        .filter((h) => h.prof)
        .map((h) => [h.prof!.id, h.prof!]),
    ).values(),
  ]

  const estadoFormula = (f: Formula): { label: string; color: string } => {
    let estado = f.estado
    if (estado === 'activa' && f.vigenciaMeses != null) {
      if (addMonths(parseISO(f.fechaEmision), f.vigenciaMeses) < new Date())
        estado = 'vencida'
    }
    return estado === 'activa'
      ? { label: 'Activa', color: 'bg-green-100 text-green-800' }
      : estado === 'vencida'
        ? { label: 'Vencida', color: 'bg-amber-100 text-amber-800' }
        : { label: 'Anulada', color: 'bg-red-100 text-red-700' }
  }

  return (
    <Modal titulo={med.nombre} abierto onCerrar={onCerrar}>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">
              {FORMAS.find((f) => f.valor === med.formaFarmaceutica)?.label}
              {med.concentracion ? ` · ${med.concentracion}` : ''}
            </p>
            {med.principioActivo && (
              <p className="text-xs text-slate-400">{med.principioActivo}</p>
            )}
          </div>
          <button
            onClick={onEditar}
            className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 active:bg-slate-200"
          >
            <Icon name="edit" size={14} /> Editar
          </button>
        </div>

        {historial.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">
            Aún no aparece en ninguna fórmula.
          </p>
        ) : (
          <>
            {primeraFecha && (
              <div className="rounded-lg bg-teal-50 px-3 py-2.5 text-sm text-teal-900">
                Lo tomas desde{' '}
                <strong>
                  {format(parseISO(primeraFecha), 'MMMM yyyy', { locale: es })}
                </strong>{' '}
                (hace{' '}
                {formatDistanceToNowStrict(parseISO(primeraFecha), { locale: es })})
              </div>
            )}

            {medicos.length > 0 && (
              <div>
                <h3 className="mb-1 text-sm font-semibold uppercase tracking-wider text-slate-500">
                  Recetado por
                </h3>
                <p className="text-sm text-slate-700">
                  {medicos
                    .map((m) => `${m.nombre} (${m.especialidad})`)
                    .join(' · ')}
                </p>
              </div>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
                Fórmulas y dosis en el tiempo
              </h3>
              <div className="space-y-2">
                {historial.map(({ receta, formula, prof }) => {
                  const est = estadoFormula(formula!)
                  return (
                    <div key={receta.id} className="rounded-lg bg-slate-50 px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {format(parseISO(formula!.fechaEmision), 'd MMM yyyy', { locale: es })}
                            {prof && (
                              <span className="font-normal text-slate-500">
                                {' '}· {prof.nombre}
                              </span>
                            )}
                          </p>
                          <p className="text-sm text-slate-600">
                            {receta.dosis} · {receta.frecuencia}
                            {receta.cantidadPorEntrega
                              ? ` · ${receta.cantidadPorEntrega}`
                              : ''}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${est.color}`}
                        >
                          {est.label}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}

function FormMedicamento({
  initial,
  onGuardar,
  onCerrar,
}: {
  initial?: MedicamentoCatalogo
  onGuardar: (data: Omit<MedicamentoCatalogo, 'id'>, id?: string) => Promise<void>
  onCerrar: () => void
}) {
  const [form, setForm] = useState<Omit<MedicamentoCatalogo, 'id'>>(
    initial ? { ...initial } : { ...vacio },
  )
  const [guardando, setGuardando] = useState(false)

  const set = (campo: keyof typeof form, valor: string) =>
    setForm((f) => ({ ...f, [campo]: valor }))

  const valido = form.nombre.trim().length > 0

  const submit = async () => {
    if (!valido) return
    setGuardando(true)
    await onGuardar(form, initial?.id)
    setGuardando(false)
  }

  return (
    <Modal titulo={initial ? 'Editar medicamento' : 'Nuevo medicamento'} abierto onCerrar={onCerrar}>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nombre *</span>
          <input
            type="text"
            value={form.nombre}
            onChange={(e) => set('nombre', e.target.value)}
            autoFocus
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Principio activo</span>
          <input
            type="text"
            value={form.principioActivo ?? ''}
            onChange={(e) => set('principioActivo', e.target.value)}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Concentración</span>
          <input
            type="text"
            value={form.concentracion ?? ''}
            onChange={(e) => set('concentracion', e.target.value)}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Forma farmacéutica</span>
          <select
            value={form.formaFarmaceutica}
            onChange={(e) => setForm((f) => ({ ...f, formaFarmaceutica: e.target.value as FormaFarmaceutica }))}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
          >
            {FORMAS.map((f) => (
              <option key={f.valor} value={f.valor}>{f.label}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Unidad de entrega</span>
          <input
            type="text"
            value={form.unidadDeEntrega ?? ''}
            onChange={(e) => set('unidadDeEntrega', e.target.value)}
            placeholder="Ej: caja x 30"
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
          />
        </label>
        <button
          onClick={submit}
          disabled={!valido || guardando}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </Modal>
  )
}
