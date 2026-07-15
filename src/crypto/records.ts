import { fromBase64, toBase64, utf8Decode, utf8Encode } from './bytes'
import { randomBytes } from './random'
import { IntegridadError } from './errors'

/** Forma única en que un registro de dominio toca IndexedDB. */
export interface RegistroCifrado {
  id: string
  v: number
  iv: string
  ct: string
}

// AAD = tabla:id — un ciphertext trasplantado a otra tabla u otro id no descifra.
function aadRegistro(tabla: string, id: string): Uint8Array {
  return utf8Encode(`mi-salud:${tabla}:${id}`)
}

export async function cifrarRegistro(
  mk: CryptoKey,
  tabla: string,
  id: string,
  valor: unknown,
): Promise<RegistroCifrado> {
  const iv = randomBytes(12)
  const ct = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aadRegistro(tabla, id) },
      mk,
      utf8Encode(JSON.stringify(valor)),
    ),
  )
  return { id, v: 1, iv: toBase64(iv), ct: toBase64(ct) }
}

export async function descifrarRegistro<T>(
  mk: CryptoKey,
  tabla: string,
  registro: RegistroCifrado,
): Promise<T> {
  try {
    const pt = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: fromBase64(registro.iv),
        additionalData: aadRegistro(tabla, registro.id),
      },
      mk,
      fromBase64(registro.ct),
    )
    return JSON.parse(utf8Decode(new Uint8Array(pt))) as T
  } catch {
    throw new IntegridadError(
      `No se pudo descifrar el registro ${tabla}/${registro.id}.`,
    )
  }
}

/** Cifrado binario directo para adjuntos (PDF/imagen): sin JSON ni base64,
 *  el ciphertext se guarda como bytes en IndexedDB. */
export async function cifrarBytes(
  mk: CryptoKey,
  contexto: string,
  datos: Uint8Array,
): Promise<{ iv: Uint8Array; ct: Uint8Array }> {
  const iv = randomBytes(12)
  const ct = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: utf8Encode(`mi-salud:${contexto}`) },
      mk,
      datos,
    ),
  )
  return { iv, ct }
}

export async function descifrarBytes(
  mk: CryptoKey,
  contexto: string,
  iv: Uint8Array,
  ct: Uint8Array,
): Promise<Uint8Array> {
  try {
    const pt = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: utf8Encode(`mi-salud:${contexto}`) },
      mk,
      ct,
    )
    return new Uint8Array(pt)
  } catch {
    throw new IntegridadError(`No se pudo descifrar el contenido de ${contexto}.`)
  }
}
