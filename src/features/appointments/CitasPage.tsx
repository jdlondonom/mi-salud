import { useCallback, useEffect, useState } from 'react'
import {
  citasRepo,
  medicamentosCatalogoRepo,
  ordenesExamenRepo,
  profesionalesRepo,
  tiposExamenRepo,
} from '../../data'
import { nuevoId } from '../../crypto'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { SearchSelect } from '../../components/SearchSelect'
import { FormulaFormModal } from '../prescriptions/FormulasPage'
import { guardarFormulaConMedicamentos } from '../prescriptions/logica'
import { OrdenFormModal } from '../exams/ExamenesPage'
import { addMonths, format } from 'date-fns'
import { es } from 'date-fns/locale'
import type {
  Cita,
  EstadoCita,
  MedicamentoCatalogo,
  Profesional,
  TipoExamen,
} from '../../domain/types'

const ESTADOS: { valor: EstadoCita; label: string; color: string }[] = [
  { valor: 'programada', label: 'Programada', color: 'bg-blue-100 text-blue-800' },
  { valor: 'asistida', label: 'Asistida', color: 'bg-green-100 text-green-800' },
  { valor: 'cancelada', label: 'Cancelada', color: 'bg-red-100 text-red-800' },
  { valor: 'reprogramada', label: 'Reprogramada', color: 'bg-amber-100 text-amber-800' },
]

export function CitasPage() {
  const [citas, setCitas] = useState<Cita[]>([])
  const [profesionales, setProfesionales] = useState<Profesional[]>([])
  const [filtro, setFiltro] = useState<EstadoCita | 'todas'>('todas')
  const [modal, setModal] = useState<Cita | 'nueva' | null>(null)
  const [modalProf, setModalProf] = useState(false)
  const [cierre, setCierre] = useState<Cita | null>(null)
  const [tipos, setTipos] = useState<TipoExamen[]>([])
  const [medsCatalogo, setMedsCatalogo] = useState<MedicamentoCatalogo[]>([])

  const cargar = useCallback(async () => {
    const [c, p, t, mc] = await Promise.all([
      citasRepo.listar(),
      profesionalesRepo.listar(),
      tiposExamenRepo.listar(),
      medicamentosCatalogoRepo.listar(),
    ])
    setCitas(c)
    setProfesionales(p.filter((pr) => !pr.archivado))
    setTipos(t.filter((tp) => !tp.archivado))
    setMedsCatalogo(mc.filter((m) => !m.archivado))
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  const nombreProf = (id: string) =>
    profesionales.find((p) => p.id === id)?.nombre ?? 'Profesional eliminado'

  const filtradas = citas
    .filter((c) => filtro === 'todas' || c.estado === filtro)
    .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora))

  const cambiarEstado = async (cita: Cita, estado: EstadoCita) => {
    await citasRepo.guardar({ ...cita, estado })
    await cargar()
  }

  // Encadenado post-cita: marcar asistida abre el cierre de consulta, desde
  // donde se crean fórmulas, órdenes y la próxima cita de control.
  const marcarAsistida = async (cita: Cita) => {
    const asistida: Cita = { ...cita, estado: 'asistida' }
    await citasRepo.guardar(asistida)
    await cargar()
    setCierre(asistida)
  }

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Citas</h1>
        <button
          onClick={() => setModal('nueva')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-700 text-white active:bg-teal-800"
        >
          <Icon name="plus" size={20} />
        </button>
      </div>

      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
        <Chip activo={filtro === 'todas'} onClick={() => setFiltro('todas')}>Todas</Chip>
        {ESTADOS.map((e) => (
          <Chip key={e.valor} activo={filtro === e.valor} onClick={() => setFiltro(e.valor)}>
            {e.label}
          </Chip>
        ))}
      </div>

      {filtradas.length === 0 ? (
        <div className="mt-12 text-center">
          <Icon name="calendar" size={40} className="mx-auto text-slate-200" />
          <p className="mt-2 text-sm text-slate-400">
            {filtro === 'todas' ? 'Agenda tu primera cita' : 'Sin citas con ese estado'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtradas.map((c) => {
            const est = ESTADOS.find((e) => e.valor === c.estado)!
            const fecha = new Date(c.fechaHora)
            return (
              <div key={c.id} className="rounded-xl bg-white px-4 py-3 shadow-sm">
                <div className="flex items-start gap-3">
                  <button onClick={() => setModal(c)} className="flex-1 text-left">
                    <p className="text-base font-medium text-slate-900">{nombreProf(c.profesionalId)}</p>
                    <p className="text-sm text-slate-500">
                      {format(fecha, "EEEE d 'de' MMMM, h:mm a", { locale: es })}
                    </p>
                    {c.lugar && <p className="text-xs text-slate-400">{c.lugar}</p>}
                    {c.motivo && <p className="mt-1 text-xs text-slate-500">{c.motivo}</p>}
                  </button>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${est.color}`}>
                    {est.label}
                  </span>
                </div>
                {c.estado === 'programada' && (
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => void marcarAsistida(c)}
                      className="flex-1 rounded-lg bg-green-50 py-2 text-xs font-medium text-green-700 active:bg-green-100"
                    >
                      Marcar asistida
                    </button>
                    <button
                      onClick={() => void cambiarEstado(c, 'cancelada')}
                      className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 active:bg-red-100"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {modal && (
        <FormCita
          initial={modal === 'nueva' ? undefined : modal}
          profesionales={profesionales}
          onGuardar={async (data, id) => {
            await citasRepo.guardar({ id: id ?? nuevoId(), ...data } as Cita)
            setModal(null)
            await cargar()
          }}
          onCerrar={() => setModal(null)}
          onNuevoProf={() => setModalProf(true)}
        />
      )}

      {modalProf && (
        <FormProfRapido
          onGuardar={async (nombre, especialidad) => {
            const prof: Profesional = { id: nuevoId(), nombre, especialidad }
            await profesionalesRepo.guardar(prof)
            setModalProf(false)
            await cargar()
          }}
          onCerrar={() => setModalProf(false)}
        />
      )}

      {cierre && (
        <CierreCitaModal
          cita={cierre}
          profesionales={profesionales}
          citas={citas}
          tipos={tipos}
          medsCatalogo={medsCatalogo}
          onRecargar={cargar}
          onCerrar={() => setCierre(null)}
        />
      )}
    </div>
  )
}

function CierreCitaModal({
  cita,
  profesionales,
  citas,
  tipos,
  medsCatalogo,
  onRecargar,
  onCerrar,
}: {
  cita: Cita
  profesionales: Profesional[]
  citas: Cita[]
  tipos: TipoExamen[]
  medsCatalogo: MedicamentoCatalogo[]
  onRecargar: () => Promise<void>
  onCerrar: () => void
}) {
  const prof = profesionales.find((p) => p.id === cita.profesionalId)
  const [notas, setNotas] = useState(cita.notasDeLaConsulta ?? '')
  const [subModal, setSubModal] = useState<'formula' | 'orden' | null>(null)
  const [formulasCreadas, setFormulasCreadas] = useState(0)
  const [ordenesCreadas, setOrdenesCreadas] = useState<string[]>([])
  const [proximaCita, setProximaCita] = useState<Cita | null>(null)
  const [fechaProxima, setFechaProxima] = useState(
    format(addMonths(new Date(cita.fechaHora), 1), "yyyy-MM-dd'T'HH:mm"),
  )
  const [creandoProxima, setCreandoProxima] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const cls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'

  const crearProxima = async () => {
    if (!fechaProxima) return
    const nueva: Cita = {
      id: nuevoId(),
      profesionalId: cita.profesionalId,
      fechaHora: fechaProxima,
      lugar: cita.lugar,
      modalidad: cita.modalidad,
      motivo: 'Control',
      estado: 'programada',
      citaOrigenId: cita.id,
    }
    await citasRepo.guardar(nueva)
    setProximaCita(nueva)
    setCreandoProxima(false)
    await onRecargar()
  }

  const terminar = async () => {
    setGuardando(true)
    await citasRepo.guardar({ ...cita, notasDeLaConsulta: notas || undefined })
    await onRecargar()
    setGuardando(false)
    onCerrar()
  }

  return (
    <Modal titulo="Cierre de la consulta" abierto onCerrar={() => void terminar()}>
      <div className="space-y-4">
        <div>
          <p className="text-base font-medium text-slate-900">{prof?.nombre}</p>
          <p className="text-sm text-slate-500">
            {format(new Date(cita.fechaHora), "d MMM yyyy, h:mm a", { locale: es })} · marcada como asistida
          </p>
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Notas de la consulta
          </span>
          <textarea
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            rows={2}
            placeholder="Qué te dijo el médico, cambios de tratamiento…"
            className={cls}
          />
        </label>

        {/* Próxima cita primero: así las órdenes pueden apuntar a ella */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-sm font-medium text-slate-700">
            Próxima cita de control
          </p>
          {proximaCita ? (
            <p className="flex items-center gap-2 text-sm text-green-700">
              <Icon name="check" size={16} />
              {format(new Date(proximaCita.fechaHora), "d MMM yyyy, h:mm a", { locale: es })}
            </p>
          ) : creandoProxima ? (
            <div className="space-y-2">
              <input
                type="datetime-local"
                value={fechaProxima}
                onChange={(e) => setFechaProxima(e.target.value)}
                className={cls}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => void crearProxima()}
                  disabled={!fechaProxima}
                  className="flex-1 rounded-lg bg-teal-700 py-2.5 text-sm font-semibold text-white active:bg-teal-800 disabled:bg-slate-300"
                >
                  Programar
                </button>
                <button
                  onClick={() => setCreandoProxima(false)}
                  className="rounded-lg bg-slate-200 px-3 py-2.5 text-sm font-medium text-slate-600 active:bg-slate-300"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setCreandoProxima(true)}
              className="w-full rounded-lg bg-white py-2.5 text-sm font-medium text-teal-700 shadow-sm active:bg-teal-50"
            >
              + Programar próxima cita
            </button>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-sm font-medium text-slate-700">
            Fórmulas de esta consulta
            {formulasCreadas > 0 && (
              <span className="ml-1 text-green-700">({formulasCreadas} creada{formulasCreadas > 1 ? 's' : ''})</span>
            )}
          </p>
          <button
            onClick={() => setSubModal('formula')}
            className="w-full rounded-lg bg-white py-2.5 text-sm font-medium text-teal-700 shadow-sm active:bg-teal-50"
          >
            + Agregar fórmula
          </button>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-sm font-medium text-slate-700">
            Exámenes ordenados
          </p>
          {ordenesCreadas.length > 0 && (
            <ul className="mb-2 space-y-1">
              {ordenesCreadas.map((nombre, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-green-700">
                  <Icon name="check" size={14} /> {nombre}
                </li>
              ))}
            </ul>
          )}
          <button
            onClick={() => setSubModal('orden')}
            className="w-full rounded-lg bg-white py-2.5 text-sm font-medium text-teal-700 shadow-sm active:bg-teal-50"
          >
            + Agregar orden de examen
          </button>
        </div>

        <button
          onClick={() => void terminar()}
          disabled={guardando}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300"
        >
          {guardando ? 'Guardando…' : 'Terminar'}
        </button>
      </div>

      {subModal === 'formula' && prof && (
        <FormulaFormModal
          profesionales={profesionales}
          medsCatalogo={medsCatalogo}
          profesionalFijo={prof}
          fechaEmisionInicial={cita.fechaHora.slice(0, 10)}
          citaId={cita.id}
          onGuardar={async (formula, meds) => {
            await guardarFormulaConMedicamentos(formula, meds)
            setFormulasCreadas((n) => n + 1)
            setSubModal(null)
            await onRecargar()
          }}
          onCerrar={() => setSubModal(null)}
        />
      )}

      {subModal === 'orden' && (
        <OrdenFormModal
          tipos={tipos}
          citas={citas}
          profesionales={profesionales}
          citaOrigenId={cita.id}
          onGuardar={async (data) => {
            await ordenesExamenRepo.guardar({ id: nuevoId(), ...data })
            const nombreTipo = tipos.find((t) => t.id === data.tipoExamenId)?.nombre ?? 'Examen'
            setOrdenesCreadas((prev) => [...prev, nombreTipo])
            setSubModal(null)
            await onRecargar()
          }}
          onCerrar={() => setSubModal(null)}
        />
      )}
    </Modal>
  )
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
        activo ? 'bg-teal-700 text-white' : 'bg-white text-slate-600 shadow-sm'
      }`}
    >
      {children}
    </button>
  )
}

function FormCita({
  initial,
  profesionales,
  onGuardar,
  onCerrar,
  onNuevoProf,
}: {
  initial?: Cita
  profesionales: Profesional[]
  onGuardar: (data: Omit<Cita, 'id'>, id?: string) => Promise<void>
  onCerrar: () => void
  onNuevoProf: () => void
}) {
  const [profId, setProfId] = useState(initial?.profesionalId ?? '')
  const [fechaHora, setFechaHora] = useState(
    initial?.fechaHora ?? format(new Date(), "yyyy-MM-dd'T'HH:mm"),
  )
  const [lugar, setLugar] = useState(initial?.lugar ?? '')
  const [modalidad, setModalidad] = useState<'presencial' | 'virtual'>(initial?.modalidad ?? 'presencial')
  const [motivo, setMotivo] = useState(initial?.motivo ?? '')
  const [estado, setEstado] = useState<EstadoCita>(initial?.estado ?? 'programada')
  const [notas, setNotas] = useState(initial?.notasDeLaConsulta ?? '')
  const [guardando, setGuardando] = useState(false)

  const valido = profId && fechaHora

  const submit = async () => {
    if (!valido) return
    setGuardando(true)
    await onGuardar(
      {
        profesionalId: profId,
        fechaHora,
        lugar: lugar || undefined,
        modalidad,
        motivo: motivo || undefined,
        estado,
        notasDeLaConsulta: notas || undefined,
      },
      initial?.id,
    )
    setGuardando(false)
  }

  const cls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'

  return (
    <Modal titulo={initial ? 'Editar cita' : 'Nueva cita'} abierto onCerrar={onCerrar}>
      <div className="space-y-3">
        <SearchSelect
          label="Profesional *"
          items={profesionales}
          value={profId || null}
          onChange={setProfId}
          displayFn={(p) => `${p.nombre} — ${p.especialidad}`}
          idFn={(p) => p.id}
          onCreateNew={onNuevoProf}
          crearLabel="+ Nuevo profesional"
          placeholder="Buscar profesional…"
        />

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Fecha y hora *</span>
          <input type="datetime-local" value={fechaHora} onChange={(e) => setFechaHora(e.target.value)} className={cls} />
        </label>

        <div className="flex gap-2">
          {(['presencial', 'virtual'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModalidad(m)}
              className={`flex-1 rounded-lg border px-3 py-2.5 text-sm font-medium ${
                modalidad === m
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-300 text-slate-600'
              }`}
            >
              {m === 'presencial' ? 'Presencial' : 'Virtual'}
            </button>
          ))}
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Lugar</span>
          <input type="text" value={lugar} onChange={(e) => setLugar(e.target.value)} className={cls} />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Motivo</span>
          <input type="text" value={motivo} onChange={(e) => setMotivo(e.target.value)} className={cls} />
        </label>

        {initial && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Estado</span>
            <select value={estado} onChange={(e) => setEstado(e.target.value as EstadoCita)} className={cls}>
              {ESTADOS.map((e) => <option key={e.valor} value={e.valor}>{e.label}</option>)}
            </select>
          </label>
        )}

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Notas de la consulta</span>
          <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={2} className={cls} />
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

function FormProfRapido({
  onGuardar,
  onCerrar,
}: {
  onGuardar: (nombre: string, especialidad: string) => Promise<void>
  onCerrar: () => void
}) {
  const [nombre, setNombre] = useState('')
  const [especialidad, setEspecialidad] = useState('')
  const cls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'

  return (
    <Modal titulo="Nuevo profesional" abierto onCerrar={onCerrar}>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nombre *</span>
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus className={cls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Especialidad *</span>
          <input type="text" value={especialidad} onChange={(e) => setEspecialidad(e.target.value)} className={cls} />
        </label>
        <button
          onClick={() => void onGuardar(nombre.trim(), especialidad.trim())}
          disabled={!nombre.trim() || !especialidad.trim()}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          Crear
        </button>
      </div>
    </Modal>
  )
}
