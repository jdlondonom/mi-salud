export function randomBytes(cantidad: number): Uint8Array {
  const bytes = new Uint8Array(cantidad)
  crypto.getRandomValues(bytes)
  return bytes
}

export function nuevoId(): string {
  return crypto.randomUUID()
}
