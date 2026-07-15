import { utf8Encode } from './bytes'

export const KDF_POR_DEFECTO = {
  algoritmo: 'PBKDF2-SHA256' as const,
  iteraciones: 600_000,
  saltBytes: 16,
}

/**
 * Deriva la KEK (clave que envuelve a la clave maestra) desde el PIN/frase.
 * No extraíble: solo sirve para envolver/desenvolver dentro de Web Crypto.
 */
export async function derivarKek(
  frase: string,
  salt: Uint8Array,
  iteraciones: number,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    utf8Encode(frase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: iteraciones, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

interface MensajeKdf {
  frase: string
  salt: Uint8Array
  iteraciones: number
}

interface RespuestaKdf {
  ok: boolean
  kek?: CryptoKey
  error?: string
}

/**
 * Igual que derivarKek pero en un Web Worker: 600k iteraciones de PBKDF2
 * congelarían la UI en móviles de gama baja. Fuera del navegador (tests)
 * deriva en el hilo actual.
 */
export function derivarKekAsync(
  frase: string,
  salt: Uint8Array,
  iteraciones: number,
): Promise<CryptoKey> {
  if (typeof Worker === 'undefined' || typeof window === 'undefined') {
    return derivarKek(frase, salt, iteraciones)
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./kdf.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (evento: MessageEvent<RespuestaKdf>) => {
      worker.terminate()
      if (evento.data.ok && evento.data.kek) resolve(evento.data.kek)
      else reject(new Error(evento.data.error ?? 'Fallo en la derivación de clave'))
    }
    worker.onerror = (evento) => {
      worker.terminate()
      reject(new Error(evento.message || 'Fallo en el worker de derivación'))
    }
    const mensaje: MensajeKdf = { frase, salt, iteraciones }
    worker.postMessage(mensaje)
  })
}
