// Estado de sesión de Supabase. Cuando auth no está configurada (sin env
// vars) el estado queda 'local' y la app se comporta como antes.
import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'
import { supabase, authHabilitada } from './supabase'
import { activarBaseDeUsuario, bloquear } from '../data'
import { useAppStore } from '../store/useAppStore'

type EstadoAuth = 'cargando' | 'anonimo' | 'autenticado' | 'local'

interface AuthState {
  estado: EstadoAuth
  usuario: User | null
}

export const useAuth = create<AuthState>(() => ({
  estado: authHabilitada ? 'cargando' : 'local',
  usuario: null,
}))

function aplicarSesion(usuario: User | null) {
  const anterior = useAuth.getState().usuario?.id ?? null
  const nuevo = usuario?.id ?? null
  if (anterior !== nuevo) {
    // La clave AES en memoria pertenece al usuario anterior: bloquear y
    // forzar que App re-evalúe la configuración de la nueva base.
    bloquear()
    activarBaseDeUsuario(nuevo)
    useAppStore.setState({ configurada: null, desbloqueada: false })
  }
  useAuth.setState({
    usuario,
    estado: usuario ? 'autenticado' : 'anonimo',
  })
}

/** Llamar una sola vez al arrancar la app. */
export function iniciarAuth(): void {
  if (!supabase) return
  void supabase.auth.getSession().then(({ data }) => {
    aplicarSesion(data.session?.user ?? null)
  })
  supabase.auth.onAuthStateChange((_evento, sesion) => {
    aplicarSesion(sesion?.user ?? null)
  })
}

export async function registrarConEmail(email: string, password: string) {
  if (!supabase) throw new Error('Autenticación no configurada')
  const { error } = await supabase.auth.signUp({ email, password })
  if (error) throw new Error(traducirErrorAuth(error.message))
}

export async function entrarConEmail(email: string, password: string) {
  if (!supabase) throw new Error('Autenticación no configurada')
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error(traducirErrorAuth(error.message))
}

export async function entrarConProveedor(proveedor: 'google' | 'azure') {
  if (!supabase) throw new Error('Autenticación no configurada')
  const { error } = await supabase.auth.signInWithOAuth({
    provider: proveedor,
    options: { redirectTo: window.location.origin },
  })
  if (error) throw new Error(traducirErrorAuth(error.message))
}

export async function cerrarSesion() {
  if (!supabase) return
  await supabase.auth.signOut()
}

function traducirErrorAuth(msg: string): string {
  const mapa: [RegExp, string][] = [
    [/invalid login credentials/i, 'Correo o contraseña incorrectos'],
    [/user already registered/i, 'Ya existe una cuenta con ese correo'],
    [/password should be at least/i, 'La contraseña debe tener al menos 6 caracteres'],
    [/unable to validate email/i, 'El correo no es válido'],
    [/email not confirmed/i, 'Confirma tu correo desde el enlace que te enviamos'],
    [/rate limit/i, 'Demasiados intentos. Espera un momento e intenta de nuevo'],
  ]
  for (const [re, texto] of mapa) if (re.test(msg)) return texto
  return msg
}
