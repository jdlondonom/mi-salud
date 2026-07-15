// Desbloqueo biométrico opcional vía WebAuthn + extensión PRF, sin servidor:
// la salida PRF del autenticador (solo disponible tras huella/rostro) deriva
// una KEK que envuelve una SEGUNDA copia de la clave maestra. El PIN/frase
// sigue siendo siempre el respaldo; si el navegador no soporta PRF, la opción
// no se ofrece (nada de seguridad teatral con user-presence sin cifrado).
import {
  derivarKekAsync,
  derivarKekBiometrica,
  desenvolverClave,
  envolverClave,
  fromBase64,
  importarClaveMaestra,
  randomBytes,
  toBase64,
} from '../crypto'
import {
  actualizarConfigSeguridad,
  obtenerConfigSeguridad,
} from './security'
import { CLAVES_META, guardarMeta } from './meta'
import { establecerClaveDeSesion } from './session'

export class BiometriaNoSoportadaError extends Error {
  constructor() {
    super(
      'Este navegador no soporta desbloqueo biométrico con cifrado real (extensión PRF). Seguirás usando tu PIN o frase.',
    )
    this.name = 'BiometriaNoSoportadaError'
  }
}

interface SalidasPrf {
  prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } }
}

/** Detección previa: hay autenticador de plataforma. El soporte real de PRF
 *  solo se confirma al enrolar (prf.enabled). */
export async function biometriaSoportada(): Promise<boolean> {
  try {
    return (
      typeof PublicKeyCredential !== 'undefined' &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    )
  } catch {
    return false
  }
}

export async function biometriaConfigurada(): Promise<boolean> {
  return Boolean((await obtenerConfigSeguridad())?.webauthn)
}

async function evaluarPrf(
  credencialId: Uint8Array,
  prfSalt: Uint8Array,
): Promise<Uint8Array> {
  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      allowCredentials: [{ type: 'public-key', id: credencialId }],
      userVerification: 'required',
      timeout: 60_000,
      extensions: {
        prf: { eval: { first: prfSalt } },
      } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null
  const salidas = assertion?.getClientExtensionResults() as SalidasPrf | undefined
  const primera = salidas?.prf?.results?.first
  if (!primera) throw new BiometriaNoSoportadaError()
  return new Uint8Array(primera)
}

/** Enrola la biometría. Requiere el PIN/frase actual: la copia de sesión de la
 *  clave maestra no es extraíble, así que los bytes se obtienen desenvolviendo
 *  la copia protegida por PIN (lo que además verifica el PIN). */
export async function enrolarBiometria(pin: string): Promise<void> {
  const config = await obtenerConfigSeguridad()
  if (!config) throw new Error('La app aún no tiene seguridad configurada.')

  const kekPin = await derivarKekAsync(
    pin,
    fromBase64(config.kdf.salt),
    config.kdf.iteraciones,
  )
  // Lanza ClaveIncorrectaError si el PIN no es el actual
  const mkBytes = await desenvolverClave(config.claveMaestraEnvuelta, kekPin)

  try {
    const credencial = (await navigator.credentials.create({
      publicKey: {
        challenge: randomBytes(32),
        rp: { name: 'Mi Salud' },
        user: { id: randomBytes(16), name: 'mi-salud', displayName: 'Mi Salud' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required',
        },
        timeout: 60_000,
        extensions: { prf: {} } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null
    if (!credencial) throw new BiometriaNoSoportadaError()

    const extension = credencial.getClientExtensionResults() as SalidasPrf
    if (!extension.prf?.enabled) throw new BiometriaNoSoportadaError()

    const credencialId = new Uint8Array(credencial.rawId)
    const prfSalt = randomBytes(32)
    const salidaPrf = await evaluarPrf(credencialId, prfSalt)
    const hkdfSalt = randomBytes(32)
    const kekBio = await derivarKekBiometrica(salidaPrf, hkdfSalt)
    const mkEnvuelta = await envolverClave(mkBytes, kekBio)

    await actualizarConfigSeguridad({
      webauthn: {
        credencialId: toBase64(credencialId),
        prfSalt: toBase64(prfSalt),
        hkdfSalt: toBase64(hkdfSalt),
        mkEnvuelta,
      },
    })
  } finally {
    mkBytes.fill(0)
  }
}

export async function desbloquearConBiometria(): Promise<void> {
  const config = await obtenerConfigSeguridad()
  const webauthn = config?.webauthn
  if (!config || !webauthn) throw new BiometriaNoSoportadaError()

  const salidaPrf = await evaluarPrf(
    fromBase64(webauthn.credencialId),
    fromBase64(webauthn.prfSalt),
  )
  const kekBio = await derivarKekBiometrica(salidaPrf, fromBase64(webauthn.hkdfSalt))
  const mkBytes = await desenvolverClave(webauthn.mkEnvuelta, kekBio)

  await guardarMeta(CLAVES_META.antiFuerzaBruta, {
    intentosFallidos: 0,
    proximoIntentoTs: 0,
  })
  establecerClaveDeSesion(await importarClaveMaestra(mkBytes))
  mkBytes.fill(0)
}

/** Quitar la biometría solo descarta la copia envuelta biométrica; la copia
 *  protegida por PIN queda intacta. */
export async function quitarBiometria(): Promise<void> {
  await actualizarConfigSeguridad({ webauthn: null })
}
