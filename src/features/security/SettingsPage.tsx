import { useCallback, useState } from 'react'
import {
  BiometriaNoSoportadaError,
  biometriaConfigurada,
  biometriaSoportada,
  borrarTodosLosDatos,
  cambiarPin,
  enrolarBiometria,
  quitarBiometria,
  actualizarConfigSeguridad,
} from '../../data'
import { PinIncorrectoError } from '../../data'
import { ClaveIncorrectaError } from '../../crypto'
import { useAppStore } from '../../store/useAppStore'
import { useAuth, cerrarSesion } from '../../auth/useAuth'
import { Modal } from '../../components/Modal'
import { PinInput } from './PinInput'
import { Icon } from '../../components/Icon'
import { RespaldoSection } from '../backup/RespaldoSection'
import {
  solicitarAlmacenamientoPersistente,
  type EstadoAlmacenamiento,
} from '../../data'
import { useEffect } from 'react'

type NavegadorDetectado = 'safari-ios' | 'samsung' | 'firefox' | 'chromium'

function detectarNavegador(): NavegadorDetectado {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua)) return 'safari-ios'
  if (/SamsungBrowser/i.test(ua)) return 'samsung'
  if (/Firefox/i.test(ua)) return 'firefox'
  return 'chromium'
}

const PASOS_INSTALACION: Record<NavegadorDetectado, { nombre: string; pasos: string[] }> = {
  'safari-ios': {
    nombre: 'Safari (iPhone/iPad)',
    pasos: [
      'Toca el botón Compartir (cuadrado con flecha hacia arriba)',
      'Desplázate y elige "Agregar a pantalla de inicio"',
      'Confirma con "Agregar"',
    ],
  },
  samsung: {
    nombre: 'Samsung Internet',
    pasos: [
      'Toca el menú (≡) en la esquina inferior',
      'Elige "Agregar página a" → "Pantalla de inicio"',
    ],
  },
  firefox: {
    nombre: 'Firefox',
    pasos: [
      'Toca el menú (⋮)',
      'Elige "Instalar" o "Agregar a pantalla de inicio"',
    ],
  },
  chromium: {
    nombre: 'Chrome / Edge',
    pasos: [
      'Toca el menú (⋮) en la esquina superior',
      'Elige "Instalar aplicación" o "Agregar a pantalla de inicio"',
    ],
  },
}

export function SettingsPage() {
  const { tipoAcceso, autoBloqueoMinutos, setAutoBloqueoMinutos } =
    useAppStore()
  const [modalPin, setModalPin] = useState(false)
  const [modalBorrar, setModalBorrar] = useState(false)
  const [almacenamiento, setAlmacenamiento] =
    useState<EstadoAlmacenamiento | null>(null)

  useEffect(() => {
    void solicitarAlmacenamientoPersistente().then(setAlmacenamiento)
  }, [])

  const cambiarBloqueo = async (mins: number) => {
    await actualizarConfigSeguridad({ autoBloqueoMinutos: mins })
    setAutoBloqueoMinutos(mins)
  }

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <h1 className="mb-6 text-xl font-bold text-slate-900">Ajustes</h1>

      <section className="mb-6">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Seguridad
        </h2>
        <div className="overflow-hidden rounded-xl bg-white shadow-sm">
          <button
            onClick={() => setModalPin(true)}
            className="flex w-full items-center justify-between px-4 py-3 text-left active:bg-slate-50"
          >
            <div className="flex items-center gap-3">
              <Icon name="lock" size={20} className="text-slate-500" />
              <span className="text-base text-slate-900">
                Cambiar {tipoAcceso === 'pin' ? 'PIN' : 'frase de acceso'}
              </span>
            </div>
            <Icon name="chevronR" size={18} className="text-slate-400" />
          </button>
          <BiometriaFila tipoAcceso={tipoAcceso} />
          <div className="border-t border-slate-100 px-4 py-3">
            <div className="flex items-center gap-3">
              <Icon name="clock" size={20} className="text-slate-500" />
              <div className="flex-1">
                <span className="text-base text-slate-900">Auto-bloqueo</span>
              </div>
              <select
                value={autoBloqueoMinutos}
                onChange={(e) => void cambiarBloqueo(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"
              >
                {[1, 2, 5, 10, 15, 30].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      <RespaldoSection />

      <section className="mb-6">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Almacenamiento
        </h2>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <Icon name="shield" size={20} className="text-slate-500" />
            <div>
              <p className="text-base text-slate-900">
                {almacenamiento === null
                  ? 'Verificando…'
                  : almacenamiento.persistente
                    ? 'Persistente'
                    : 'No persistente'}
              </p>
              {almacenamiento && !almacenamiento.persistente && (
                <p className="mt-0.5 text-xs text-slate-500">
                  Instala la app en tu pantalla de inicio y haz respaldos
                  periódicos
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <InstalarPwaSection />

      <CuentaSection />

      <section className="mb-6">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Zona peligrosa
        </h2>
        <div className="rounded-xl bg-white shadow-sm">
          <button
            onClick={() => setModalBorrar(true)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-red-50"
          >
            <Icon name="trash" size={20} className="text-red-500" />
            <span className="flex-1 text-base text-red-600">
              Borrar todos los datos
            </span>
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Acerca de
        </h2>
        <div className="rounded-xl bg-white p-4 shadow-sm text-sm text-slate-600 space-y-2">
          <p>Mi Salud v0.1.0</p>
          <p>
            Herramienta de organización personal. No reemplaza las indicaciones
            de tu médico.
          </p>
          <p className="text-xs text-slate-400">
            Los datos viven solo en este dispositivo, cifrados en reposo con
            AES-256-GCM. Sin servidor ni telemetría.
          </p>
        </div>
      </section>

      <CambiarPinModal
        abierto={modalPin}
        onCerrar={() => setModalPin(false)}
        tipoAcceso={tipoAcceso}
      />
      <BorrarTodoModal
        abierto={modalBorrar}
        onCerrar={() => setModalBorrar(false)}
      />
    </div>
  )
}

function CuentaSection() {
  const usuario = useAuth((s) => s.usuario)
  if (!usuario) return null

  return (
    <section className="mb-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
        Cuenta
      </h2>
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">
        <div className="flex items-center gap-3 px-4 py-3">
          <Icon name="shield" size={20} className="text-slate-500" />
          <div className="min-w-0">
            <p className="truncate text-base text-slate-900">{usuario.email}</p>
            <p className="text-xs text-slate-500">Sesión iniciada</p>
          </div>
        </div>
        <button
          onClick={() => void cerrarSesion()}
          className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-3 text-left active:bg-slate-50"
        >
          <Icon name="lock" size={20} className="text-slate-500" />
          <span className="text-base text-slate-900">Cerrar sesión</span>
        </button>
      </div>
    </section>
  )
}

function BiometriaFila({ tipoAcceso }: { tipoAcceso: 'pin' | 'frase' }) {
  const [soportada, setSoportada] = useState(false)
  const [configurada, setConfigurada] = useState(false)
  const [modal, setModal] = useState<'enrolar' | 'quitar' | null>(null)

  const refrescar = useCallback(async () => {
    setSoportada(await biometriaSoportada())
    setConfigurada(await biometriaConfigurada())
  }, [])
  useEffect(() => {
    void refrescar()
  }, [refrescar])

  if (!soportada && !configurada) return null

  return (
    <>
      <button
        onClick={() => setModal(configurada ? 'quitar' : 'enrolar')}
        className="flex w-full items-center justify-between border-t border-slate-100 px-4 py-3 text-left active:bg-slate-50"
      >
        <div className="flex items-center gap-3">
          <Icon name="fingerprint" size={20} className="text-slate-500" />
          <div>
            <span className="text-base text-slate-900">Desbloqueo biométrico</span>
            <span
              className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${
                configurada
                  ? 'bg-green-100 text-green-800'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {configurada ? 'Activado' : 'Desactivado'}
            </span>
          </div>
        </div>
        <Icon name="chevronR" size={18} className="text-slate-400" />
      </button>

      {modal === 'enrolar' && (
        <EnrolarBiometriaModal
          tipoAcceso={tipoAcceso}
          onListo={() => {
            setModal(null)
            void refrescar()
          }}
          onCerrar={() => setModal(null)}
        />
      )}

      {modal === 'quitar' && (
        <Modal titulo="Desactivar biometría" abierto onCerrar={() => setModal(null)}>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Se desactivará el desbloqueo con huella o rostro en este
              dispositivo. Tu {tipoAcceso === 'pin' ? 'PIN' : 'frase'} sigue
              funcionando igual.
            </p>
            <button
              onClick={() => {
                void quitarBiometria().then(() => {
                  setModal(null)
                  void refrescar()
                })
              }}
              className="w-full rounded-lg bg-red-600 px-4 py-3 text-base font-semibold text-white active:bg-red-700"
            >
              Desactivar
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

function EnrolarBiometriaModal({
  tipoAcceso,
  onListo,
  onCerrar,
}: {
  tipoAcceso: 'pin' | 'frase'
  onListo: () => void
  onCerrar: () => void
}) {
  const [pin, setPin] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState(false)

  const enrolar = async () => {
    if (!pin) return
    setError('')
    setCargando(true)
    try {
      await enrolarBiometria(pin)
      setExito(true)
      setTimeout(onListo, 1500)
    } catch (e) {
      if (e instanceof ClaveIncorrectaError) {
        setError(`${tipoAcceso === 'pin' ? 'PIN' : 'Frase'} incorrecto.`)
      } else if (e instanceof BiometriaNoSoportadaError) {
        setError(e.message)
      } else {
        setError('No se pudo registrar la biometría. Intenta de nuevo.')
      }
    } finally {
      setCargando(false)
    }
  }

  return (
    <Modal titulo="Activar biometría" abierto onCerrar={onCerrar}>
      {exito ? (
        <div className="py-6 text-center">
          <Icon name="check" size={48} className="mx-auto text-emerald-500" />
          <p className="mt-2 text-lg font-semibold text-emerald-700">
            Biometría activada
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Tu {tipoAcceso === 'pin' ? 'PIN' : 'frase'} sigue siendo el respaldo.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Podrás desbloquear con huella o rostro. Confirma tu{' '}
            {tipoAcceso === 'pin' ? 'PIN' : 'frase'} para autorizar y sigue las
            instrucciones de tu dispositivo.
          </p>
          <PinInput
            label={tipoAcceso === 'pin' ? 'PIN actual' : 'Frase actual'}
            value={pin}
            onChange={setPin}
            tipo={tipoAcceso}
          />
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            onClick={() => void enrolar()}
            disabled={!pin || cargando}
            className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
          >
            {cargando ? 'Esperando al dispositivo…' : 'Activar'}
          </button>
        </div>
      )}
    </Modal>
  )
}

function InstalarPwaSection() {
  const [instalada, setInstalada] = useState(false)
  useEffect(() => {
    setInstalada(
      window.matchMedia('(display-mode: standalone)').matches ||
        // Safari iOS expone su propio flag de standalone
        (navigator as { standalone?: boolean }).standalone === true,
    )
  }, [])

  const info = PASOS_INSTALACION[detectarNavegador()]

  return (
    <section className="mb-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
        Instalar en tu celular
      </h2>
      <div className="rounded-xl bg-white p-4 shadow-sm">
        {instalada ? (
          <div className="flex items-center gap-3">
            <Icon name="check" size={20} className="text-emerald-500" />
            <p className="text-base text-slate-900">
              La app ya está instalada en este dispositivo
            </p>
          </div>
        ) : (
          <>
            <p className="mb-2 text-sm text-slate-600">
              Instalarla mejora la persistencia de tus datos y permite usarla
              sin conexión desde tu pantalla de inicio. En{' '}
              <strong>{info.nombre}</strong>:
            </p>
            <ol className="list-inside list-decimal space-y-1 text-sm text-slate-700">
              {info.pasos.map((paso) => (
                <li key={paso}>{paso}</li>
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  )
}

function BorrarTodoModal({
  abierto,
  onCerrar,
}: {
  abierto: boolean
  onCerrar: () => void
}) {
  const [confirmacion, setConfirmacion] = useState('')
  const [cargando, setCargando] = useState(false)

  const borrar = async () => {
    setCargando(true)
    await borrarTodosLosDatos()
    window.location.reload()
  }

  const cerrar = () => {
    setConfirmacion('')
    onCerrar()
  }

  return (
    <Modal titulo="Borrar todos los datos" abierto={abierto} onCerrar={cerrar}>
      <div className="space-y-4">
        <div className="rounded-lg border border-red-200 bg-red-50 p-3">
          <div className="flex gap-2">
            <Icon
              name="alert"
              size={20}
              className="mt-0.5 shrink-0 text-red-600"
            />
            <p className="text-sm text-red-900">
              Se eliminarán <strong>todos</strong> tus datos de salud, adjuntos
              y la configuración de seguridad de este dispositivo. Si no tienes
              un respaldo, serán irrecuperables.
            </p>
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Escribe BORRAR para confirmar
          </span>
          <input
            type="text"
            value={confirmacion}
            onChange={(e) => setConfirmacion(e.target.value)}
            autoCapitalize="characters"
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
          />
        </label>
        <button
          onClick={() => void borrar()}
          disabled={confirmacion !== 'BORRAR' || cargando}
          className="w-full rounded-lg bg-red-600 px-4 py-3 text-base font-semibold text-white active:bg-red-700 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {cargando ? 'Borrando…' : 'Borrar definitivamente'}
        </button>
      </div>
    </Modal>
  )
}

function CambiarPinModal({
  abierto,
  onCerrar,
  tipoAcceso,
}: {
  abierto: boolean
  onCerrar: () => void
  tipoAcceso: 'pin' | 'frase'
}) {
  const [actual, setActual] = useState('')
  const [nuevo, setNuevo] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState(false)

  const limpiar = () => {
    setActual('')
    setNuevo('')
    setConfirmar('')
    setError('')
    setExito(false)
  }

  const cerrar = () => {
    limpiar()
    onCerrar()
  }

  const coinciden = nuevo === confirmar
  const valido = actual.length >= 6 && nuevo.length >= 6 && coinciden

  const guardar = async () => {
    if (!valido) return
    setError('')
    setCargando(true)
    try {
      await cambiarPin(actual, nuevo)
      setExito(true)
      setTimeout(cerrar, 1500)
    } catch (e) {
      if (e instanceof PinIncorrectoError) {
        setError(
          `${tipoAcceso === 'pin' ? 'PIN' : 'Frase'} actual incorrecto`,
        )
      } else {
        setError(e instanceof Error ? e.message : 'Error inesperado')
      }
    } finally {
      setCargando(false)
    }
  }

  const etiqueta = tipoAcceso === 'pin' ? 'PIN' : 'frase'

  return (
    <Modal
      titulo={`Cambiar ${etiqueta}`}
      abierto={abierto}
      onCerrar={cerrar}
    >
      {exito ? (
        <div className="py-6 text-center">
          <Icon name="check" size={48} className="mx-auto text-emerald-500" />
          <p className="mt-2 text-lg font-semibold text-emerald-700">
            {etiqueta === 'PIN' ? 'PIN cambiado' : 'Frase cambiada'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <PinInput
            label={`${etiqueta} actual`}
            value={actual}
            onChange={setActual}
            tipo={tipoAcceso}
          />
          <PinInput
            label={`Nuevo ${etiqueta}`}
            value={nuevo}
            onChange={setNuevo}
            tipo={tipoAcceso}
            error={
              nuevo.length > 0 && nuevo.length < 6
                ? 'Mínimo 6 caracteres'
                : undefined
            }
          />
          <PinInput
            label={`Confirma nuevo ${etiqueta}`}
            value={confirmar}
            onChange={setConfirmar}
            tipo={tipoAcceso}
            error={
              confirmar.length > 0 && !coinciden ? 'No coincide' : undefined
            }
          />
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            onClick={guardar}
            disabled={!valido || cargando}
            className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
          >
            {cargando ? 'Cambiando…' : 'Guardar'}
          </button>
        </div>
      )}
    </Modal>
  )
}
