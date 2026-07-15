import { useCallback, useEffect, useState } from 'react'
import { profesionalesRepo } from '../../data'
import { nuevoId } from '../../crypto'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { coincideTexto } from '../../domain/texto'
import type { Profesional } from '../../domain/types'

const vacio: Omit<Profesional, 'id'> = {
  nombre: '',
  especialidad: '',
  institucion: '',
  telefono: '',
  notas: '',
}

export function ProfesionalesPage() {
  const [items, setItems] = useState<Profesional[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [mostrarArchivados, setMostrarArchivados] = useState(false)
  const [modal, setModal] = useState<Profesional | 'nuevo' | null>(null)

  const cargar = useCallback(async () => {
    setItems(await profesionalesRepo.listar())
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  const filtrados = items
    .filter((p) => mostrarArchivados || !p.archivado)
    .filter(
      (p) =>
        !busqueda ||
        coincideTexto(p.nombre, busqueda) ||
        coincideTexto(p.especialidad, busqueda),
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre))

  const guardar = async (data: Omit<Profesional, 'id'>, id?: string) => {
    const item: Profesional = { id: id ?? nuevoId(), ...data }
    await profesionalesRepo.guardar(item)
    setModal(null)
    await cargar()
  }

  const archivar = async (p: Profesional) => {
    await profesionalesRepo.guardar({ ...p, archivado: !p.archivado })
    await cargar()
  }

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Profesionales</h1>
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
          placeholder="Buscar por nombre o especialidad…"
          className="block w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
        />
      </div>

      <label className="mb-3 flex items-center gap-2 text-sm text-slate-500">
        <input
          type="checkbox"
          checked={mostrarArchivados}
          onChange={(e) => setMostrarArchivados(e.target.checked)}
          className="rounded"
        />
        Mostrar archivados
      </label>

      {filtrados.length === 0 ? (
        <div className="mt-12 text-center">
          <Icon name="user" size={40} className="mx-auto text-slate-200" />
          <p className="mt-2 text-sm text-slate-400">
            {busqueda ? 'Sin resultados' : 'Agrega tu primer profesional'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map((p) => (
            <div
              key={p.id}
              className={`flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm ${p.archivado ? 'opacity-50' : ''}`}
            >
              <button
                onClick={() => setModal(p)}
                className="flex-1 text-left"
              >
                <p className="text-base font-medium text-slate-900">{p.nombre}</p>
                <p className="text-sm text-slate-500">{p.especialidad}</p>
                {p.institucion && <p className="text-xs text-slate-400">{p.institucion}</p>}
              </button>
              <button
                onClick={() => void archivar(p)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 active:bg-slate-100"
                title={p.archivado ? 'Restaurar' : 'Archivar'}
              >
                <Icon name={p.archivado ? 'refresh' : 'archive'} size={18} />
              </button>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <FormProfesional
          initial={modal === 'nuevo' ? undefined : modal}
          onGuardar={guardar}
          onCerrar={() => setModal(null)}
        />
      )}
    </div>
  )
}

function FormProfesional({
  initial,
  onGuardar,
  onCerrar,
}: {
  initial?: Profesional
  onGuardar: (data: Omit<Profesional, 'id'>, id?: string) => Promise<void>
  onCerrar: () => void
}) {
  const [form, setForm] = useState<Omit<Profesional, 'id'>>(
    initial ? { ...initial } : { ...vacio },
  )
  const [guardando, setGuardando] = useState(false)

  const set = (campo: keyof typeof form, valor: string) =>
    setForm((f) => ({ ...f, [campo]: valor }))

  const valido = form.nombre.trim().length > 0 && form.especialidad.trim().length > 0

  const submit = async () => {
    if (!valido) return
    setGuardando(true)
    await onGuardar(form, initial?.id)
    setGuardando(false)
  }

  return (
    <Modal
      titulo={initial ? 'Editar profesional' : 'Nuevo profesional'}
      abierto
      onCerrar={onCerrar}
    >
      <div className="space-y-3">
        <Campo label="Nombre *" value={form.nombre} onChange={(v) => set('nombre', v)} autoFocus />
        <Campo label="Especialidad *" value={form.especialidad} onChange={(v) => set('especialidad', v)} />
        <Campo label="Institución" value={form.institucion ?? ''} onChange={(v) => set('institucion', v)} />
        <Campo label="Teléfono" value={form.telefono ?? ''} onChange={(v) => set('telefono', v)} tipo="tel" />
        <Campo label="Notas" value={form.notas ?? ''} onChange={(v) => set('notas', v)} multiline />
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

function Campo({
  label,
  value,
  onChange,
  tipo = 'text',
  autoFocus,
  multiline,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  tipo?: string
  autoFocus?: boolean
  multiline?: boolean
}) {
  const cls =
    'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {multiline ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2} className={cls} />
      ) : (
        <input
          type={tipo}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={autoFocus}
          className={cls}
        />
      )}
    </label>
  )
}
