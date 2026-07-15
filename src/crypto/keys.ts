import { fromBase64, toBase64, utf8Encode } from './bytes'
import { randomBytes } from './random'
import { ClaveIncorrectaError } from './errors'

// AAD fija para la envoltura: un ciphertext de otro contexto no puede
// hacerse pasar por la clave maestra envuelta.
const AAD_MK = utf8Encode('mi-salud:mk:v1')

export interface ClaveEnvuelta {
  iv: string
  datos: string
}

export function generarClaveMaestraBytes(): Uint8Array {
  return randomBytes(32)
}

/** Importa la clave maestra para uso en sesión. No extraíble: cambiar el PIN
 *  re-envuelve a partir de la copia envuelta, nunca exporta la de sesión. */
export async function importarClaveMaestra(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ])
}

export async function envolverClave(
  raw: Uint8Array,
  kek: CryptoKey,
): Promise<ClaveEnvuelta> {
  const iv = randomBytes(12)
  const ct = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: AAD_MK },
      kek,
      raw,
    ),
  )
  return { iv: toBase64(iv), datos: toBase64(ct) }
}

/** Verificación implícita del PIN: si el tag GCM no valida, la KEK (y por
 *  tanto el PIN) es incorrecta. No existe ningún hash del PIN almacenado. */
export async function desenvolverClave(
  envuelta: ClaveEnvuelta,
  kek: CryptoKey,
): Promise<Uint8Array> {
  try {
    const raw = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(envuelta.iv), additionalData: AAD_MK },
      kek,
      fromBase64(envuelta.datos),
    )
    return new Uint8Array(raw)
  } catch {
    throw new ClaveIncorrectaError()
  }
}

/** Cambio de PIN: re-envuelve la clave maestra sin recifrar ningún dato. */
export async function reenvolverClave(
  envuelta: ClaveEnvuelta,
  kekActual: CryptoKey,
  kekNueva: CryptoKey,
): Promise<ClaveEnvuelta> {
  const raw = await desenvolverClave(envuelta, kekActual)
  const nueva = await envolverClave(raw, kekNueva)
  raw.fill(0)
  return nueva
}
