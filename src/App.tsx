import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { obtenerConfigSeguridad } from './data'
import { useAppStore } from './store/useAppStore'
import { SetupScreen } from './features/security/SetupScreen'
import { LockScreen } from './features/security/LockScreen'
import { AppShell } from './components/AppShell'

function Cargando() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50">
      <img src="/favicon.svg" alt="" className="h-16 w-16 animate-pulse" />
    </div>
  )
}

export default function App() {
  const { configurada, desbloqueada, setConfigurada, setAutoBloqueoMinutos, setTipoAcceso } =
    useAppStore()

  useEffect(() => {
    obtenerConfigSeguridad().then((config) => {
      if (config) {
        setConfigurada(true)
        setAutoBloqueoMinutos(config.autoBloqueoMinutos)
        setTipoAcceso(config.tipoAcceso ?? 'pin')
      } else {
        setConfigurada(false)
      }
    })
  }, [setConfigurada, setAutoBloqueoMinutos, setTipoAcceso])

  if (configurada === null) return <Cargando />
  if (!configurada) return <SetupScreen />
  if (!desbloqueada) return <LockScreen />

  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}
