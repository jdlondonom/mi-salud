// Cliente de Supabase: gestiona SOLO identidad (registro/login). Los datos de
// salud nunca pasan por el servidor; siguen cifrados en el dispositivo.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** true cuando hay credenciales de Supabase; si falta configuración la app
 *  funciona en modo local puro (sin pantalla de login), como antes. */
export const authHabilitada = Boolean(url && anonKey)

export const supabase: SupabaseClient | null = authHabilitada
  ? createClient(url!, anonKey!)
  : null
