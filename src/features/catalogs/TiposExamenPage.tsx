import { useCallback, useEffect, useState } from 'react'
import { tiposExamenRepo, analitosRepo } from '../../data'
import { nuevoId } from '../../crypto'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { coincideTexto } from '../../domain/texto'
import type { Analito, CategoriaExamen, TipoExamen } from '../../domain/types'

const CATEGORIAS: { valor: CategoriaExamen; label: string }[] = [
  { valor: 'laboratorio', label: 'Laboratorio' },
  { valor: 'imagen', label: 'Imagen' },
  { valor: 'procedimiento', label: 'Procedimiento' },
  { valor: 'otro', label: 'Otro' },
]

interface AnalitoForm {
  id: string
  nombre: string
  unidad: string
  rangoRefMin: string
  rangoRefMax: string
  esNuevo?: boolean
}

export function TiposExamenPage() {
  const [tipos, setTipos] = useState<TipoExamen[]>([])
  const [analitos, setAnalitos] = useState<Analito[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [mostrarArchivados, setMostrarArchivados] = useState(false)
  const [modal, setModal] = useState<TipoExamen | 'nuevo' | null>(null)

  const cargar = useCallback(async () => {
    const [t, a] = await Promise.all([tiposExamenRepo.listar(), analitosRepo.listar()])
    setTipos(t)
    setAnalitos(a)
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  const filtrados = tipos
    .filter((t) => mostrarArchivados || !t.archivado)
    .filter((t) => !busqueda || coincideTexto(t.nombre, busqueda))
    .sort((a, b) => a.nombre.localeCompare(b.nombre))

  const analitosDeExamen = (tipoId: string) =>
    analitos.filter((a) => a.tipoExamenId === tipoId && !a.archivado)

  const archivar = async (t: TipoExamen) => {
    await tiposExamenRepo.guardar({ ...t, archivado: !t.archivado })
    await cargar()
  }

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Tipos de examen</h1>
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
          placeholder="Buscar tipo de examen…"
          className="block w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
        />
      </div>

      <label className="mb-3 flex items-center gap-2 text-sm text-slate-500">
        <input type="checkbox" checked={mostrarArchivados} onChange={(e) => setMostrarArchivados(e.target.checked)} className="rounded" />
        Mostrar archivados
      </label>

      {filtrados.length === 0 ? (
        <div className="mt-12 text-center">
          <Icon name="flask" size={40} className="mx-auto text-slate-200" />
          <p className="mt-2 text-sm text-slate-400">
            {busqueda ? 'Sin resultados' : 'Sin tipos de examen'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map((t) => {
            const anals = analitosDeExamen(t.id)
            return (
              <div
                key={t.id}
                className={`rounded-xl bg-white px-4 py-3 shadow-sm ${t.archivado ? 'opacity-50' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <button onClick={() => setModal(t)} className="flex-1 text-left">
                    <p className="text-base font-medium text-slate-900">{t.nombre}</p>
                    <p className="text-sm text-slate-500">
                      {CATEGORIAS.find((c) => c.valor === t.categoria)?.label}
                      {t.esCuantitativo && anals.length > 0 && ` · ${anals.length} analitos`}
                    </p>
                  </button>
                  <button
                    onClick={() => void archivar(t)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 active:bg-slate-100"
                    title={t.archivado ? 'Restaurar' : 'Archivar'}
                  >
                    <Icon name={t.archivado ? 'refresh' : 'archive'} size={18} />
                  </button>
                </div>
                {t.esCuantitativo && anals.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {anals.map((a) => (
                      <span key={a.id} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                        {a.nombre} ({a.unidad})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {modal && (
        <FormTipoExamen
          initial={modal === 'nuevo' ? undefined : modal}
          analitosIniciales={modal !== 'nuevo' ? analitos.filter((a) => a.tipoExamenId === modal.id) : []}
          onGuardar={async (tipo, anals) => {
            await tiposExamenRepo.guardar(tipo)
            for (const a of anals) {
              await analitosRepo.guardar(a)
            }
            setModal(null)
            await cargar()
          }}
          onCerrar={() => setModal(null)}
        />
      )}
    </div>
  )
}

function FormTipoExamen({
  initial,
  analitosIniciales,
  onGuardar,
  onCerrar,
}: {
  initial?: TipoExamen
  analitosIniciales: Analito[]
  onGuardar: (tipo: TipoExamen, analitos: Analito[]) => Promise<void>
  onCerrar: () => void
}) {
  const [nombre, setNombre] = useState(initial?.nombre ?? '')
  const [categoria, setCategoria] = useState<CategoriaExamen>(initial?.categoria ?? 'laboratorio')
  const [esCuantitativo, setEsCuantitativo] = useState(initial?.esCuantitativo ?? true)
  const [analitosForms, setAnalitosForms] = useState<AnalitoForm[]>(
    analitosIniciales.map((a) => ({
      id: a.id,
      nombre: a.nombre,
      unidad: a.unidad,
      rangoRefMin: a.rangoRefMin?.toString() ?? '',
      rangoRefMax: a.rangoRefMax?.toString() ?? '',
    })),
  )
  const [guardando, setGuardando] = useState(false)

  const agregarAnalito = () => {
    setAnalitosForms((prev) => [
      ...prev,
      { id: nuevoId(), nombre: '', unidad: '', rangoRefMin: '', rangoRefMax: '', esNuevo: true },
    ])
  }

  const actualizarAnalito = (idx: number, campo: keyof AnalitoForm, valor: string) => {
    setAnalitosForms((prev) => prev.map((a, i) => (i === idx ? { ...a, [campo]: valor } : a)))
  }

  const quitarAnalito = (idx: number) => {
    setAnalitosForms((prev) => prev.filter((_, i) => i !== idx))
  }

  const valido = nombre.trim().length > 0

  const submit = async () => {
    if (!valido) return
    setGuardando(true)
    const tipoId = initial?.id ?? nuevoId()
    const tipo: TipoExamen = { id: tipoId, nombre: nombre.trim(), categoria, esCuantitativo }

    const analitosFinales: Analito[] = esCuantitativo
      ? analitosForms
          .filter((a) => a.nombre.trim())
          .map((a) => ({
            id: a.id,
            tipoExamenId: tipoId,
            nombre: a.nombre.trim(),
            unidad: a.unidad.trim(),
            rangoRefMin: a.rangoRefMin ? Number(a.rangoRefMin) : null,
            rangoRefMax: a.rangoRefMax ? Number(a.rangoRefMax) : null,
          }))
      : []

    await onGuardar(tipo, analitosFinales)
    setGuardando(false)
  }

  return (
    <Modal titulo={initial ? 'Editar tipo de examen' : 'Nuevo tipo de examen'} abierto onCerrar={onCerrar}>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nombre *</span>
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            autoFocus
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Categoría</span>
          <select
            value={categoria}
            onChange={(e) => setCategoria(e.target.value as CategoriaExamen)}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
          >
            {CATEGORIAS.map((c) => <option key={c.valor} value={c.valor}>{c.label}</option>)}
          </select>
        </label>

        <label className="flex items-center gap-2 py-1">
          <input
            type="checkbox"
            checked={esCuantitativo}
            onChange={(e) => setEsCuantitativo(e.target.checked)}
            className="rounded"
          />
          <span className="text-sm text-slate-700">Es cuantitativo (tiene analitos con valores numéricos)</span>
        </label>

        {esCuantitativo && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Analitos</span>
              <button
                type="button"
                onClick={agregarAnalito}
                className="flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-sm font-medium text-teal-700 active:bg-teal-100"
              >
                <Icon name="plus" size={14} /> Agregar
              </button>
            </div>
            {analitosForms.length === 0 && (
              <p className="py-2 text-center text-sm text-slate-400">Sin analitos</p>
            )}
            <div className="space-y-3">
              {analitosForms.map((a, i) => (
                <div key={a.id} className="rounded-lg bg-white p-3 shadow-sm">
                  <div className="mb-2 flex items-start justify-between">
                    <input
                      type="text"
                      value={a.nombre}
                      onChange={(e) => actualizarAnalito(i, 'nombre', e.target.value)}
                      placeholder="Nombre del analito"
                      className="flex-1 border-b border-slate-200 pb-1 text-sm font-medium outline-none focus:border-teal-500"
                    />
                    <button
                      type="button"
                      onClick={() => quitarAnalito(i)}
                      className="ml-2 text-slate-400 active:text-red-500"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={a.unidad}
                      onChange={(e) => actualizarAnalito(i, 'unidad', e.target.value)}
                      placeholder="Unidad"
                      className="rounded border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-teal-500"
                    />
                    <input
                      type="number"
                      value={a.rangoRefMin}
                      onChange={(e) => actualizarAnalito(i, 'rangoRefMin', e.target.value)}
                      placeholder="Mín"
                      className="rounded border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-teal-500"
                    />
                    <input
                      type="number"
                      value={a.rangoRefMax}
                      onChange={(e) => actualizarAnalito(i, 'rangoRefMax', e.target.value)}
                      placeholder="Máx"
                      className="rounded border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-teal-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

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
