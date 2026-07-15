import { useEffect } from 'react'
import { bloquear } from '../data'
import { useAppStore } from '../store/useAppStore'

export function useAutoLock(minutos: number, activo: boolean) {
  useEffect(() => {
    if (!activo) return

    let ultimaActividad = Date.now()

    const registrar = () => {
      ultimaActividad = Date.now()
    }
    const eventos = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    for (const e of eventos) {
      document.addEventListener(e, registrar, { passive: true })
    }

    const verificar = setInterval(() => {
      if (Date.now() - ultimaActividad > minutos * 60_000) {
        bloquear()
        useAppStore.getState().setDesbloqueada(false)
      }
    }, 15_000)

    const alOcultar = () => {
      if (document.visibilityState === 'hidden') {
        bloquear()
        useAppStore.getState().setDesbloqueada(false)
      }
    }
    document.addEventListener('visibilitychange', alOcultar)

    const alSalir = () => {
      bloquear()
      useAppStore.getState().setDesbloqueada(false)
    }
    document.addEventListener('pagehide', alSalir)

    return () => {
      for (const e of eventos) {
        document.removeEventListener(e, registrar)
      }
      clearInterval(verificar)
      document.removeEventListener('visibilitychange', alOcultar)
      document.removeEventListener('pagehide', alSalir)
    }
  }, [minutos, activo])
}
