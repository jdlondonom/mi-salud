import {
  ClaveIncorrectaError,
  derivarKekAsync,
  desenvolverClave,
  envolverClave,
  fromBase64,
  generarClaveMaestraBytes,
  importarClaveMaestra,
  KDF_POR_DEFECTO,
  randomBytes,
  reenvolverClave,
  toBase64,
  type ClaveEnvuelta,
} from '../crypto'
import { CLAVES_META, guardarMeta, obtenerMeta } from './meta'
import { establecerClaveDeSesion, limpiarSesion } from './session'
import {
  EsperaPorIntentosError,
  PinIncorrectoError,
  PinInvalidoError,
} from './errors'

/** Segunda copia de la clave maestra, envuelta con la KEK biométrica derivada
 *  de la extensión PRF de WebAuthn. Nada aquí es secreto sin el autenticador. */
export interface ConfigWebAuthn {
  credencialId: string
  prfSalt: string
  hkdfSalt: string
  mkEnvuelta: ClaveEnvuelta
}

export interface ConfigSeguridad {
  version: 1
  kdf: { algoritmo: 'PBKDF2-SHA256'; iteraciones: number; salt: string }
  claveMaestraEnvuelta: ClaveEnvuelta
  autoBloqueoMinutos: number
  fechaUltimoRespaldo: string | null
  creadaEn: string
  tipoAcceso?: 'pin' | 'frase'
  webauthn?: ConfigWebAuthn | null
}

export interface EstadoIntentos {
  intentosFallidos: number
  proximoIntentoTs: number
}

// Retardos incrementales tras intentos fallidos: 1s, 5s, 30s, 5min (y 5min en adelante).
const RETARDOS_MS = [1_000, 5_000, 30_000, 300_000]
const SIN_INTENTOS: EstadoIntentos = { intentosFallidos: 0, proximoIntentoTs: 0 }

export async function obtenerConfigSeguridad(): Promise<ConfigSeguridad | undefined> {
  return obtenerMeta<ConfigSeguridad>(CLAVES_META.configSeguridad)
}

export async function seguridadConfigurada(): Promise<boolean> {
  return (await obtenerConfigSeguridad()) !== undefined
}

export async function estadoIntentos(): Promise<EstadoIntentos> {
  return (await obtenerMeta<EstadoIntentos>(CLAVES_META.antiFuerzaBruta)) ?? SIN_INTENTOS
}

function validarPin(pin: string): void {
  if (typeof pin !== 'string' || pin.length < 6) throw new PinInvalidoError()
}

/** Primer arranque: crea la clave maestra, la envuelve con el PIN y deja la
 *  sesión desbloqueada. `iteraciones` es un gancho para tests/ajuste fino. */
export async function configurarPin(
  pin: string,
  opciones?: { iteraciones?: number; tipoAcceso?: 'pin' | 'frase' },
): Promise<void> {
  validarPin(pin)
  if (await seguridadConfigurada())
    throw new Error('La seguridad ya fue configurada en este dispositivo.')

  const iteraciones = opciones?.iteraciones ?? KDF_POR_DEFECTO.iteraciones
  const salt = randomBytes(KDF_POR_DEFECTO.saltBytes)
  const kek = await derivarKekAsync(pin, salt, iteraciones)
  const mkBytes = generarClaveMaestraBytes()
  const envuelta = await envolverClave(mkBytes, kek)

  const config: ConfigSeguridad = {
    version: 1,
    kdf: { algoritmo: 'PBKDF2-SHA256', iteraciones, salt: toBase64(salt) },
    claveMaestraEnvuelta: envuelta,
    autoBloqueoMinutos: 5,
    fechaUltimoRespaldo: null,
    creadaEn: new Date().toISOString(),
    tipoAcceso: opciones?.tipoAcceso ?? 'pin',
  }
  await guardarMeta(CLAVES_META.configSeguridad, config)
  establecerClaveDeSesion(await importarClaveMaestra(mkBytes))
  mkBytes.fill(0)
}

export async function desbloquear(pin: string): Promise<void> {
  const config = await obtenerConfigSeguridad()
  if (!config) throw new Error('La app aún no tiene seguridad configurada.')

  const estado = await estadoIntentos()
  const ahora = Date.now()
  if (ahora < estado.proximoIntentoTs)
    throw new EsperaPorIntentosError(estado.intentosFallidos, estado.proximoIntentoTs)

  const kek = await derivarKekAsync(
    pin,
    fromBase64(config.kdf.salt),
    config.kdf.iteraciones,
  )

  let mkBytes: Uint8Array
  try {
    mkBytes = await desenvolverClave(config.claveMaestraEnvuelta, kek)
  } catch (error) {
    if (error instanceof ClaveIncorrectaError) {
      const intentos = estado.intentosFallidos + 1
      const retardo = RETARDOS_MS[Math.min(intentos - 1, RETARDOS_MS.length - 1)]
      await guardarMeta(CLAVES_META.antiFuerzaBruta, {
        intentosFallidos: intentos,
        proximoIntentoTs: ahora + retardo,
      })
      throw new PinIncorrectoError(intentos, ahora + retardo)
    }
    throw error
  }

  await guardarMeta(CLAVES_META.antiFuerzaBruta, SIN_INTENTOS)
  establecerClaveDeSesion(await importarClaveMaestra(mkBytes))
  mkBytes.fill(0)
}

/** Re-envuelve la clave maestra con el nuevo PIN (salt nueva incluida).
 *  Los datos cifrados no se tocan; el PIN anterior queda revocado. */
export async function cambiarPin(pinActual: string, pinNuevo: string): Promise<void> {
  validarPin(pinNuevo)
  const config = await obtenerConfigSeguridad()
  if (!config) throw new Error('La app aún no tiene seguridad configurada.')

  const kekActual = await derivarKekAsync(
    pinActual,
    fromBase64(config.kdf.salt),
    config.kdf.iteraciones,
  )
  const saltNueva = randomBytes(KDF_POR_DEFECTO.saltBytes)
  const kekNueva = await derivarKekAsync(pinNuevo, saltNueva, config.kdf.iteraciones)

  let envueltaNueva: ClaveEnvuelta
  try {
    envueltaNueva = await reenvolverClave(config.claveMaestraEnvuelta, kekActual, kekNueva)
  } catch (error) {
    if (error instanceof ClaveIncorrectaError)
      throw new PinIncorrectoError(0, 0)
    throw error
  }

  const nuevaConfig: ConfigSeguridad = {
    ...config,
    kdf: { ...config.kdf, salt: toBase64(saltNueva) },
    claveMaestraEnvuelta: envueltaNueva,
  }
  await guardarMeta(CLAVES_META.configSeguridad, nuevaConfig)
}

export function bloquear(): void {
  limpiarSesion()
}

export async function actualizarConfigSeguridad(
  cambios: Partial<
    Pick<
      ConfigSeguridad,
      'autoBloqueoMinutos' | 'fechaUltimoRespaldo' | 'tipoAcceso' | 'webauthn'
    >
  >,
): Promise<void> {
  const config = await obtenerConfigSeguridad()
  if (!config) throw new Error('La app aún no tiene seguridad configurada.')
  await guardarMeta(CLAVES_META.configSeguridad, { ...config, ...cambios })
}
