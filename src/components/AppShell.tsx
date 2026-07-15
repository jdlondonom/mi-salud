import { Suspense, lazy } from 'react'
import { Routes, Route, Link, useLocation, Navigate } from 'react-router-dom'
import { Icon } from './Icon'
import { useAutoLock } from '../hooks/useAutoLock'
import { useAppStore } from '../store/useAppStore'
import { HomePage } from '../features/home/HomePage'
import { MorePage } from '../features/more/MorePage'
import { SettingsPage } from '../features/security/SettingsPage'
import { ProfesionalesPage } from '../features/catalogs/ProfesionalesPage'
import { TiposExamenPage } from '../features/catalogs/TiposExamenPage'
import { MedicamentosPage } from '../features/catalogs/MedicamentosPage'
import { CitasPage } from '../features/appointments/CitasPage'
import { FormulasPage } from '../features/prescriptions/FormulasPage'
import { ExamenesPage } from '../features/exams/ExamenesPage'
import { HistorialProfesionalPage } from '../features/professionals/HistorialProfesionalPage'

// Recharts pesa ~500 kB minificado: la página de tendencias se carga aparte
// para mantener ligera la carga inicial. El SW la precachea igual (offline).
const TendenciasPage = lazy(() =>
  import('../features/labs/TendenciasPage').then((m) => ({
    default: m.TendenciasPage,
  })),
)

const tabs = [
  { to: '/', icon: 'home', label: 'Inicio', match: (p: string) => p === '/' },
  {
    to: '/citas',
    icon: 'calendar',
    label: 'Citas',
    match: (p: string) => p.startsWith('/citas'),
  },
  {
    to: '/formulas',
    icon: 'pill',
    label: 'Fórmulas',
    match: (p: string) =>
      p.startsWith('/formulas') || p.startsWith('/entregas'),
  },
  {
    to: '/examenes',
    icon: 'flask',
    label: 'Exámenes',
    match: (p: string) => p.startsWith('/examenes'),
  },
  {
    to: '/mas',
    icon: 'menu',
    label: 'Más',
    match: (p: string) =>
      p.startsWith('/mas') ||
      p.startsWith('/catalogos') ||
      p.startsWith('/ajustes') ||
      p.startsWith('/tendencias') ||
      p.startsWith('/historial'),
  },
] as const

export function AppShell() {
  const { autoBloqueoMinutos, desbloqueada } = useAppStore()
  useAutoLock(autoBloqueoMinutos, desbloqueada)
  const { pathname } = useLocation()

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <main className="flex-1 pb-[calc(56px+env(safe-area-inset-bottom))]">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/citas" element={<CitasPage />} />
          <Route path="/formulas" element={<FormulasPage />} />
          <Route path="/examenes" element={<ExamenesPage />} />
          <Route path="/mas" element={<MorePage />} />
          <Route
            path="/tendencias"
            element={
              <Suspense
                fallback={
                  <div className="flex min-h-dvh items-center justify-center bg-slate-50">
                    <p className="text-sm text-slate-400">Cargando…</p>
                  </div>
                }
              >
                <TendenciasPage />
              </Suspense>
            }
          />
          <Route path="/historial" element={<HistorialProfesionalPage />} />
          <Route path="/ajustes" element={<SettingsPage />} />
          <Route path="/catalogos/profesionales" element={<ProfesionalesPage />} />
          <Route path="/catalogos/examenes" element={<TiposExamenPage />} />
          <Route path="/catalogos/medicamentos" element={<MedicamentosPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        {tabs.map(({ to, icon, label, match }) => {
          const activo = match(pathname)
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 ${
                activo ? 'text-teal-700' : 'text-slate-400'
              }`}
              style={{ minHeight: 56 }}
            >
              <Icon name={icon} size={22} />
              <span className="text-[10px] font-medium leading-tight">
                {label}
              </span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
