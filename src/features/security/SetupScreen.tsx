import { useState } from 'react'
import { configurarPin } from '../../data'
import { cargarCatalogoPorDefecto } from '../../seed/cargarCatalogo'
import { cargarDatosEjemplo } from '../../seed/datosEjemplo'
import { useAppStore } from '../../store/useAppStore'
import { PinInput } from './PinInput'
import { Icon } from '../../components/Icon'

export function SetupScreen() {
  const { setConfigurada, setDesbloqueada, setTipoAcceso } = useAppStore()
  const [tipo, setTipo] = useState<'pin' | 'frase'>('frase')
  const [valor, setValor] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [cargando, setCargando] = useState(false)
  const [cargandoEjemplos, setCargandoEjemplos] = useState(false)
  const [paso, setPaso] = useState<'crear' | 'ejemplos'>('crear')
  const [error, setError] = useState('')

  const etiqueta = tipo === 'pin' ? 'PIN numérico' : 'Frase de acceso'
  const minChars = 6
  const coinciden = valor === confirmar
  const valido = valor.length >= minChars && coinciden

  const crear = async () => {
    if (!valido) return
    setError('')
    setCargando(true)
    try {
      await configurarPin(valor, { tipoAcceso: tipo })
      await cargarCatalogoPorDefecto()
      setTipoAcceso(tipo)
      setPaso('ejemplos')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setCargando(false)
    }
  }

  const entrar = () => {
    setConfigurada(true)
    setDesbloqueada(true)
  }

  const entrarConEjemplos = async () => {
    setError('')
    setCargandoEjemplos(true)
    try {
      await cargarDatosEjemplo()
      entrar()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setCargandoEjemplos(false)
    }
  }

  if (paso === 'ejemplos') {
    return (
      <div className="flex min-h-dvh flex-col items-center bg-slate-50 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <div className="w-full max-w-sm flex-1 flex flex-col justify-center gap-6 py-8">
          <div className="text-center">
            <Icon name="check" size={48} className="mx-auto text-emerald-500" />
            <h1 className="mt-3 text-2xl font-bold text-teal-800">
              Tu espacio está listo
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Tus datos quedarán cifrados en este dispositivo. ¿Quieres empezar
              con datos de ejemplo para explorar la app? Podrás borrarlos
              después desde Ajustes.
            </p>
          </div>
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="space-y-3">
            <button
              onClick={() => void entrarConEjemplos()}
              disabled={cargandoEjemplos}
              className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
            >
              {cargandoEjemplos
                ? 'Cargando ejemplos…'
                : 'Cargar datos de ejemplo'}
            </button>
            <button
              onClick={entrar}
              disabled={cargandoEjemplos}
              className="w-full rounded-lg bg-slate-100 px-4 py-3 text-base font-medium text-slate-700 active:bg-slate-200"
            >
              Empezar vacío
            </button>
          </div>
          <p className="text-center text-xs text-slate-400">
            Sugerencia: exporta un respaldo cifrado desde Ajustes apenas
            registres tus primeros datos reales.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col items-center bg-slate-50 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="w-full max-w-sm flex-1 flex flex-col justify-center gap-6 py-8">
        <div className="text-center">
          <img src="/favicon.svg" alt="" className="mx-auto h-16 w-16" />
          <h1 className="mt-3 text-2xl font-bold text-teal-800">Mi Salud</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configuración inicial
          </p>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">
            Elige cómo proteger tus datos:
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setTipo('pin'); setValor(''); setConfirmar('') }}
              className={`flex-1 rounded-lg border px-3 py-3 text-sm font-medium ${
                tipo === 'pin'
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-300 text-slate-600 active:bg-slate-50'
              }`}
            >
              PIN numérico
            </button>
            <button
              type="button"
              onClick={() => { setTipo('frase'); setValor(''); setConfirmar('') }}
              className={`flex-1 rounded-lg border px-3 py-3 text-sm font-medium ${
                tipo === 'frase'
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-300 text-slate-600 active:bg-slate-50'
              }`}
            >
              Frase (recomendado)
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <PinInput
            label={etiqueta}
            value={valor}
            onChange={setValor}
            tipo={tipo}
            autoFocus
            placeholder={tipo === 'pin' ? 'Mínimo 6 dígitos' : 'Mínimo 6 caracteres'}
            error={valor.length > 0 && valor.length < minChars ? `Mínimo ${minChars} caracteres` : undefined}
          />
          <PinInput
            label={`Confirma tu ${tipo === 'pin' ? 'PIN' : 'frase'}`}
            value={confirmar}
            onChange={setConfirmar}
            tipo={tipo}
            placeholder="Repite aquí"
            error={confirmar.length > 0 && !coinciden ? 'No coincide' : undefined}
          />
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <div className="flex gap-2">
            <Icon name="alert" size={20} className="mt-0.5 shrink-0 text-amber-600" />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">Sin recuperación posible</p>
              <p className="mt-1">
                Esta app no tiene servidor. Si pierdes tu{' '}
                {tipo === 'pin' ? 'PIN' : 'frase'} y no tienes un respaldo
                cifrado, tus datos serán irrecuperables. Te recomendamos hacer
                respaldos periódicos.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          onClick={crear}
          disabled={!valido || cargando}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {cargando ? 'Cifrando tus datos…' : 'Crear y comenzar'}
        </button>

        <p className="text-center text-xs text-slate-400">
          Herramienta de organización personal. No reemplaza las indicaciones
          de tu médico.
        </p>
      </div>
    </div>
  )
}
