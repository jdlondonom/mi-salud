import { db } from './internal/db'

// Tabla en claro para lo NO sensible: configuración de seguridad (sin
// secretos), estado anti-fuerza-bruta y banderas de arranque.

export const CLAVES_META = {
  configSeguridad: 'configSeguridad',
  antiFuerzaBruta: 'antiFuerzaBruta',
  catalogoCargado: 'catalogoCargado',
  recordatorioRespaldoPospuesto: 'recordatorioRespaldoPospuesto',
} as const

export async function obtenerMeta<T>(clave: string): Promise<T | undefined> {
  const fila = await db.meta.get(clave)
  return fila?.valor as T | undefined
}

export async function guardarMeta(clave: string, valor: unknown): Promise<void> {
  await db.meta.put({ clave, valor })
}

export async function eliminarMeta(clave: string): Promise<void> {
  await db.meta.delete(clave)
}
