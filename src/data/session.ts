import { SesionBloqueadaError } from './errors'

// La clave maestra vive únicamente aquí, en memoria, mientras la app está
// desbloqueada. Nunca se persiste en claro.
let claveMaestra: CryptoKey | null = null

const alBloquear = new Set<() => void>()

export function establecerClaveDeSesion(mk: CryptoKey): void {
  claveMaestra = mk
}

export function claveDeSesion(): CryptoKey {
  if (!claveMaestra) throw new SesionBloqueadaError()
  return claveMaestra
}

export function sesionDesbloqueada(): boolean {
  return claveMaestra !== null
}

/** Registra limpieza a ejecutar al bloquear (cachés descifrados, blob URLs…). */
export function alBloquearSesion(callback: () => void): void {
  alBloquear.add(callback)
}

export function limpiarSesion(): void {
  claveMaestra = null
  for (const callback of alBloquear) callback()
}
