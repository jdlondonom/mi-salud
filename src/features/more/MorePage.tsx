import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'

const enlaces = [
  { to: '/tendencias', icon: 'chart', label: 'Tendencias de laboratorio' },
  { to: '/historial', icon: 'clock', label: 'Historial por profesional' },
  { to: '/catalogos/profesionales', icon: 'user', label: 'Profesionales' },
  { to: '/catalogos/examenes', icon: 'flask', label: 'Tipos de examen' },
  { to: '/catalogos/medicamentos', icon: 'pill', label: 'Medicamentos' },
  { to: '/ajustes', icon: 'shield', label: 'Ajustes' },
] as const

export function MorePage() {
  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-24 pt-6">
      <h1 className="mb-6 text-xl font-bold text-slate-900">Más</h1>

      <div className="overflow-hidden rounded-xl bg-white shadow-sm">
        {enlaces.map(({ to, icon, label }, i) => (
          <Link
            key={to}
            to={to}
            className={`flex items-center gap-3 px-4 py-3.5 active:bg-slate-50 ${
              i > 0 ? 'border-t border-slate-100' : ''
            }`}
          >
            <Icon name={icon} size={20} className="text-slate-500" />
            <span className="flex-1 text-base text-slate-900">{label}</span>
            <Icon name="chevronR" size={18} className="text-slate-400" />
          </Link>
        ))}
      </div>
    </div>
  )
}
