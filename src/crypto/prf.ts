import { utf8Encode } from './bytes'

const INFO_KEK_BIO = utf8Encode('mi-salud:kek-biometrica:v1')

/** Deriva la KEK biométrica desde la salida PRF de WebAuthn (32 bytes que el
 *  autenticador solo entrega tras verificación del usuario). HKDF-SHA256 con
 *  salt propio e info fija separan este uso de cualquier otro. */
export async function derivarKekBiometrica(
  salidaPrf: Uint8Array,
  salt: Uint8Array,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', salidaPrf, 'HKDF', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: INFO_KEK_BIO },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
