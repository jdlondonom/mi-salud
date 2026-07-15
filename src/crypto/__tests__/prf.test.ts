import { describe, expect, it } from 'vitest'
import { derivarKekBiometrica } from '../prf'
import {
  desenvolverClave,
  envolverClave,
  generarClaveMaestraBytes,
} from '../keys'
import { randomBytes } from '../random'
import { ClaveIncorrectaError } from '../errors'

describe('KEK biométrica (HKDF sobre salida PRF)', () => {
  it('envuelve y desenvuelve la clave maestra con la misma salida PRF', async () => {
    const salidaPrf = randomBytes(32) // lo que entregaría el autenticador
    const hkdfSalt = randomBytes(32)
    const mk = generarClaveMaestraBytes()

    const kek = await derivarKekBiometrica(salidaPrf, hkdfSalt)
    const envuelta = await envolverClave(mk, kek)

    const kek2 = await derivarKekBiometrica(salidaPrf, hkdfSalt)
    expect(await desenvolverClave(envuelta, kek2)).toEqual(mk)
  })

  it('otra salida PRF (otro dedo/dispositivo) no desenvuelve', async () => {
    const hkdfSalt = randomBytes(32)
    const mk = generarClaveMaestraBytes()
    const kek = await derivarKekBiometrica(randomBytes(32), hkdfSalt)
    const envuelta = await envolverClave(mk, kek)

    const kekAjena = await derivarKekBiometrica(randomBytes(32), hkdfSalt)
    await expect(desenvolverClave(envuelta, kekAjena)).rejects.toBeInstanceOf(
      ClaveIncorrectaError,
    )
  })

  it('el salt HKDF separa derivaciones aunque la salida PRF coincida', async () => {
    const salidaPrf = randomBytes(32)
    const mk = generarClaveMaestraBytes()
    const kek = await derivarKekBiometrica(salidaPrf, randomBytes(32))
    const envuelta = await envolverClave(mk, kek)

    const kekOtroSalt = await derivarKekBiometrica(salidaPrf, randomBytes(32))
    await expect(desenvolverClave(envuelta, kekOtroSalt)).rejects.toBeInstanceOf(
      ClaveIncorrectaError,
    )
  })
})
