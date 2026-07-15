import { describe, expect, it } from 'vitest'
import { derivarKek } from '../kdf'
import {
  desenvolverClave,
  envolverClave,
  generarClaveMaestraBytes,
  reenvolverClave,
} from '../keys'
import { randomBytes } from '../random'
import { ClaveIncorrectaError } from '../errors'

// Pocas iteraciones: la corrección del wrap/unwrap no depende del número;
// las 600k de producción viven en KDF_POR_DEFECTO.
const ITER = 1_000

describe('envoltura de la clave maestra', () => {
  it('envuelve y desenvuelve con el mismo PIN', async () => {
    const salt = randomBytes(16)
    const kek = await derivarKek('fraseSegura2026', salt, ITER)
    const mk = generarClaveMaestraBytes()

    const envuelta = await envolverClave(mk, kek)
    const recuperada = await desenvolverClave(envuelta, kek)

    expect(recuperada).toEqual(mk)
    expect(envuelta.datos).not.toContain('fraseSegura2026')
  })

  it('un PIN incorrecto lanza ClaveIncorrectaError', async () => {
    const salt = randomBytes(16)
    const kekBuena = await derivarKek('fraseSegura2026', salt, ITER)
    const kekMala = await derivarKek('otraFrase9999', salt, ITER)
    const envuelta = await envolverClave(generarClaveMaestraBytes(), kekBuena)

    await expect(desenvolverClave(envuelta, kekMala)).rejects.toBeInstanceOf(
      ClaveIncorrectaError,
    )
  })

  it('el mismo PIN con salt distinto no desenvuelve', async () => {
    const kek1 = await derivarKek('fraseSegura2026', randomBytes(16), ITER)
    const kek2 = await derivarKek('fraseSegura2026', randomBytes(16), ITER)
    const envuelta = await envolverClave(generarClaveMaestraBytes(), kek1)

    await expect(desenvolverClave(envuelta, kek2)).rejects.toBeInstanceOf(
      ClaveIncorrectaError,
    )
  })

  it('cambiar el PIN re-envuelve sin alterar la clave y revoca el PIN anterior', async () => {
    const mk = generarClaveMaestraBytes()
    const copiaMk = new Uint8Array(mk)
    const kekVieja = await derivarKek('pinViejo123', randomBytes(16), ITER)
    const kekNueva = await derivarKek('pinNuevo456', randomBytes(16), ITER)

    const envuelta = await envolverClave(mk, kekVieja)
    const reenvuelta = await reenvolverClave(envuelta, kekVieja, kekNueva)

    expect(await desenvolverClave(reenvuelta, kekNueva)).toEqual(copiaMk)
    await expect(desenvolverClave(reenvuelta, kekVieja)).rejects.toBeInstanceOf(
      ClaveIncorrectaError,
    )
  })

  it('re-envolver con el PIN actual incorrecto falla sin producir nada', async () => {
    const kekBuena = await derivarKek('pinViejo123', randomBytes(16), ITER)
    const kekMala = await derivarKek('pinEquivocado', randomBytes(16), ITER)
    const kekNueva = await derivarKek('pinNuevo456', randomBytes(16), ITER)
    const envuelta = await envolverClave(generarClaveMaestraBytes(), kekBuena)

    await expect(
      reenvolverClave(envuelta, kekMala, kekNueva),
    ).rejects.toBeInstanceOf(ClaveIncorrectaError)
  })
})
