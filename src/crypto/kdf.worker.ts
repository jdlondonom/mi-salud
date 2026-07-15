import { derivarKek } from './kdf'

// CryptoKey es clonable estructuralmente: puede viajar por postMessage
// aunque no sea extraíble.
const contexto = self as unknown as Worker

contexto.onmessage = async (
  evento: MessageEvent<{ frase: string; salt: Uint8Array; iteraciones: number }>,
) => {
  try {
    const { frase, salt, iteraciones } = evento.data
    const kek = await derivarKek(frase, salt, iteraciones)
    contexto.postMessage({ ok: true, kek })
  } catch (error) {
    contexto.postMessage({ ok: false, error: String(error) })
  }
}
