import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { obtenerConfigSeguridad } from './data'
import { useAppStore } from './store/useAppStore'
import { useAuth, iniciarAuth } from './auth/useAuth'
import { SetupScreen } from './features/security/SetupScreen'
import { LockScreen } from './features/security/LockScreen'
import { AuthScreen } from './features/auth/AuthScreen'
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
  const estadoAuth = useAuth((s) => s.estado)
  const usuarioId = useAuth((s) => s.usuario?.id ?? null)

  useEffect(() => {
    iniciarAuth()
  }, [])

  useEffect(() => {
    // Espera a conocer la identidad: la base de datos activa depende de ella.
    if (estadoAuth === 'cargando' || estadoAuth === 'anonimo') return
    obtenerConfigSeguridad().then((config) => {
      if (config) {
        setConfigurada(true)
        setAutoBloqueoMinutos(config.autoBloqueoMinutos)
        setTipoAcceso(config.tipoAcceso ?? 'pin')
      } else {
        setConfigurada(false)
      }
    })
  }, [estadoAuth, usuarioId, setConfigurada, setAutoBloqueoMinutos, setTipoAcceso])

  if (estadoAuth === 'cargando') return <Cargando />
  if (estadoAuth === 'anonimo') return <AuthScreen />
  if (configurada === null) return <Cargando />
  if (!configurada) return <SetupScreen />
  if (!desbloqueada) return <LockScreen />

  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}
