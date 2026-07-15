import { create } from 'zustand'

interface AppState {
  configurada: boolean | null
  desbloqueada: boolean
  autoBloqueoMinutos: number
  tipoAcceso: 'pin' | 'frase'
  setConfigurada: (v: boolean) => void
  setDesbloqueada: (v: boolean) => void
  setAutoBloqueoMinutos: (m: number) => void
  setTipoAcceso: (t: 'pin' | 'frase') => void
}

export const useAppStore = create<AppState>((set) => ({
  configurada: null,
  desbloqueada: false,
  autoBloqueoMinutos: 5,
  tipoAcceso: 'pin',
  setConfigurada: (v) => set({ configurada: v }),
  setDesbloqueada: (v) => set({ desbloqueada: v }),
  setAutoBloqueoMinutos: (m) => set({ autoBloqueoMinutos: m }),
  setTipoAcceso: (t) => set({ tipoAcceso: t }),
}))
