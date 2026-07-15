export function utf8Encode(texto: string): Uint8Array {
  return new TextEncoder().encode(texto)
}

export function utf8Decode(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes)
}

export function toBase64(bytes: Uint8Array): string {
  // btoa por bloques: evita el límite de argumentos del spread con adjuntos grandes
  let binario = ''
  const BLOQUE = 0x8000
  for (let i = 0; i < bytes.length; i += BLOQUE) {
    binario += String.fromCharCode(...bytes.subarray(i, i + BLOQUE))
  }
  return btoa(binario)
}

export function fromBase64(b64: string): Uint8Array {
  const binario = atob(b64)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return bytes
}
