import { useCallback, useEffect, useState } from 'react'
import {
  biometriaConfigurada,
  desbloquear,
  desbloquearConBiometria,
  estadoIntentos,
  type EstadoIntentos,
} from '../../data'
import { PinIncorrectoError, EsperaPorIntentosError } from '../../data'
import { useAppStore } from '../../store/useAppStore'
import { PinInput } from './PinInput'
import { Icon } from '../../components/Icon'

export function LockScreen() {
  const { tipoAcceso, setDesbloqueada } = useAppStore()
  const [valor, setValor] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [estado, setEstado] = useState<EstadoIntentos>({
    intentosFallidos: 0,
    proximoIntentoTs: 0,
  })
  const [esperaSeg, setEsperaSeg] = useState(0)

  const cargarEstado = useCallback(async () => {
    const e = await estadoIntentos()
    setEstado(e)
  }, [])

  useEffect(() => {
    void cargarEstado()
  }, [cargarEstado])

  useEffect(() => {
    // Recharts deja un span oculto de medición de texto con el último tick
    // renderizado (una fecha): la pantalla de bloqueo no debe retener ningún
    // dato derivado de salud en el DOM.
    document.getElementById('recharts_measurement_span')?.remove()
  }, [])

  const [conBiometria, setConBiometria] = useState(false)
  useEffect(() => {
    void biometriaConfigurada().then(setConBiometria)
  }, [])

  const intentarBiometria = async () => {
    if (cargando) return
    setError('')
    setCargando(true)
    try {
      await desbloquearConBiometria()
      setDesbloqueada(true)
    } catch {
      setError('No se pudo verificar la biometría. Usa tu PIN o frase.')
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    if (estado.proximoIntentoTs <= Date.now()) {
      setEsperaSeg(0)
      return
    }
    const tick = () => {
      const restante = Math.max(
        0,
        Math.ceil((estado.proximoIntentoTs - Date.now()) / 1000),
      )
      setEsperaSeg(restante)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [estado.proximoIntentoTs])

  const intentar = async () => {
    if (!valor || cargando) return
    setError('')
    setCargando(true)
    try {
      await desbloquear(valor)
      setDesbloqueada(true)
    } catch (e) {
      if (e instanceof PinIncorrectoError) {
        setError(
          `${tipoAcceso === 'pin' ? 'PIN' : 'Frase'} incorrecto (intento ${e.intentosFallidos})`,
        )
        setEstado({
          intentosFallidos: e.intentosFallidos,
          proximoIntentoTs: e.proximoIntentoTs,
        })
      } else if (e instanceof EsperaPorIntentosError) {
        setEstado({
          intentosFallidos: e.intentosFallidos,
          proximoIntentoTs: e.proximoIntentoTs,
        })
      } else {
        setError(e instanceof Error ? e.message : 'Error inesperado')
      }
      setValor('')
    } finally {
      setCargando(false)
    }
  }

  const bloqueado = esperaSeg > 0

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-700">
            <Icon name="lock" size={32} className="text-white" />
          </div>
          <h1 className="mt-3 text-2xl font-bold text-teal-800">Mi Salud</h1>
          <p className="mt-1 text-sm text-slate-500">
            Ingresa tu {tipoAcceso === 'pin' ? 'PIN' : 'frase de acceso'}
          </p>
        </div>

        <PinInput
          label=""
          value={valor}
          onChange={setValor}
          tipo={tipoAcceso}
          autoFocus
          placeholder={tipoAcceso === 'pin' ? 'PIN' : 'Frase de acceso'}
          error={error || undefined}
        />

        {bloqueado && (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-center text-sm text-amber-800">
            Demasiados intentos. Espera{' '}
            <span className="font-bold">{esperaSeg}s</span>
          </div>
        )}

        <button
          onClick={intentar}
          disabled={!valor || cargando || bloqueado}
          className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
        >
          {cargando ? 'Verificando…' : 'Desbloquear'}
        </button>

        {conBiometria && (
          <button
            onClick={() => void intentarBiometria()}
            disabled={cargando}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-teal-200 bg-white px-4 py-3 text-base font-medium text-teal-800 active:bg-teal-50 disabled:opacity-50"
          >
            <Icon name="fingerprint" size={20} />
            Usar huella o rostro
          </button>
        )}
      </div>
    </div>
  )
}
