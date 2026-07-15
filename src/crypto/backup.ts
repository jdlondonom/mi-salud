import { fromBase64, toBase64, utf8Decode, utf8Encode } from './bytes'
import { randomBytes } from './random'
import { derivarKek, KDF_POR_DEFECTO } from './kdf'
import { ContrasenaRespaldoError, RespaldoInvalidoError } from './errors'

const AAD_RESPALDO = utf8Encode('mi-salud:respaldo:v1')

export interface ArchivoRespaldo {
  formato: 'mi-salud-respaldo'
  version: 1
  cifrado: true
  kdf: { algoritmo: 'PBKDF2-SHA256'; iteraciones: number; salt: string }
  iv: string
  datos: string
}

export async function cifrarRespaldo(
  contrasena: string,
  contenido: unknown,
  iteraciones: number = KDF_POR_DEFECTO.iteraciones,
): Promise<ArchivoRespaldo> {
  const salt = randomBytes(KDF_POR_DEFECTO.saltBytes)
  const kek = await derivarKek(contrasena, salt, iteraciones)
  const iv = randomBytes(12)
  const ct = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: AAD_RESPALDO },
      kek,
      utf8Encode(JSON.stringify(contenido)),
    ),
  )
  return {
    formato: 'mi-salud-respaldo',
    version: 1,
    cifrado: true,
    kdf: { algoritmo: 'PBKDF2-SHA256', iteraciones, salt: toBase64(salt) },
    iv: toBase64(iv),
    datos: toBase64(ct),
  }
}

export async function descifrarRespaldo<T>(
  contrasena: string,
  archivo: ArchivoRespaldo,
): Promise<T> {
  if (
    archivo?.formato !== 'mi-salud-respaldo' ||
    archivo.version !== 1 ||
    archivo.kdf?.algoritmo !== 'PBKDF2-SHA256' ||
    typeof archivo.kdf.salt !== 'string' ||
    typeof archivo.iv !== 'string' ||
    typeof archivo.datos !== 'string'
  ) {
    throw new RespaldoInvalidoError()
  }
  const kek = await derivarKek(
    contrasena,
    fromBase64(archivo.kdf.salt),
    archivo.kdf.iteraciones,
  )
  try {
    const pt = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(archivo.iv), additionalData: AAD_RESPALDO },
      kek,
      fromBase64(archivo.datos),
    )
    return JSON.parse(utf8Decode(new Uint8Array(pt))) as T
  } catch {
    throw new ContrasenaRespaldoError()
  }
}
