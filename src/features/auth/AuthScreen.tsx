import { useState } from 'react'
import {
  entrarConEmail,
  entrarConProveedor,
  registrarConEmail,
} from '../../auth/useAuth'
import { Icon } from '../../components/Icon'

type Modo = 'entrar' | 'registrar'

export function AuthScreen() {
  const [modo, setModo] = useState<Modo>('entrar')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const passwordValida = password.length >= 6
  const coinciden = modo === 'entrar' || password === confirmar
  const valido = emailValido && passwordValida && coinciden

  const enviar = async () => {
    if (!valido || cargando) return
    setError('')
    setAviso('')
    setCargando(true)
    try {
      if (modo === 'registrar') {
        await registrarConEmail(email, password)
        setAviso(
          'Cuenta creada. Si tu correo requiere confirmación, revisa tu bandeja de entrada antes de entrar.',
        )
        setModo('entrar')
      } else {
        await entrarConEmail(email, password)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setCargando(false)
    }
  }

  const oauth = async (proveedor: 'google' | 'azure') => {
    setError('')
    try {
      await entrarConProveedor(proveedor)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center bg-slate-50 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="w-full max-w-sm flex-1 flex flex-col justify-center gap-6 py-8">
        <div className="text-center">
          <img src="/favicon.svg" alt="" className="mx-auto h-16 w-16" />
          <h1 className="mt-3 text-2xl font-bold text-teal-800">Mi Salud</h1>
          <p className="mt-1 text-sm text-slate-600">
            {modo === 'entrar' ? 'Inicia sesión para continuar' : 'Crea tu cuenta'}
          </p>
        </div>

        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Correo electrónico
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              inputMode="email"
              placeholder="tu@correo.com"
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Contraseña
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
              placeholder="Mínimo 6 caracteres"
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
            {password.length > 0 && !passwordValida && (
              <span className="mt-1 block text-xs text-red-600">
                Mínimo 6 caracteres
              </span>
            )}
          </label>
          {modo === 'registrar' && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">
                Confirma tu contraseña
              </span>
              <input
                type="password"
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
                autoComplete="new-password"
                placeholder="Repite aquí"
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
              />
              {confirmar.length > 0 && !coinciden && (
                <span className="mt-1 block text-xs text-red-600">No coincide</span>
              )}
            </label>
          )}
        </div>

        {aviso && (
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {aviso}
          </p>
        )}
        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          onClick={() => void enviar()}
          disabled={!valido || cargando}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {cargando
            ? 'Un momento…'
            : modo === 'entrar'
              ? 'Entrar'
              : 'Crear cuenta'}
        </button>

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs text-slate-400">o continúa con</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <div className="space-y-2">
          <button
            onClick={() => void oauth('google')}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base font-medium text-slate-700 active:bg-slate-50"
          >
            Google
          </button>
          <button
            onClick={() => void oauth('azure')}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base font-medium text-slate-700 active:bg-slate-50"
          >
            Microsoft (Outlook)
          </button>
        </div>

        <button
          onClick={() => {
            setModo(modo === 'entrar' ? 'registrar' : 'entrar')
            setError('')
            setAviso('')
          }}
          className="text-center text-sm font-medium text-teal-700 active:text-teal-900"
        >
          {modo === 'entrar'
            ? '¿No tienes cuenta? Regístrate'
            : '¿Ya tienes cuenta? Inicia sesión'}
        </button>

        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex gap-2">
            <Icon name="shield" size={20} className="mt-0.5 shrink-0 text-teal-600" />
            <p className="text-xs text-slate-500">
              Tu cuenta solo se usa para identificarte. Tus datos de salud se
              cifran y guardan únicamente en este dispositivo; nunca se suben a
              ningún servidor.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
