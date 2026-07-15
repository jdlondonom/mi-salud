import { beforeAll, describe, expect, it } from 'vitest'
import { generarClaveMaestraBytes, importarClaveMaestra } from '../keys'
import {
  cifrarBytes,
  cifrarRegistro,
  descifrarBytes,
  descifrarRegistro,
} from '../records'
import { fromBase64, toBase64 } from '../bytes'
import { IntegridadError } from '../errors'

let mk: CryptoKey

beforeAll(async () => {
  mk = await importarClaveMaestra(generarClaveMaestraBytes())
})

const cita = {
  id: 'cita-1',
  profesionalId: 'prof-1',
  fechaHora: '2026-08-21T12:00:00',
  motivo: 'Control con internista',
  estado: 'programada',
}

describe('cifrado de registros', () => {
  it('cifra y descifra un objeto de dominio sin pérdida', async () => {
    const registro = await cifrarRegistro(mk, 'citas', cita.id, cita)

    expect(Object.keys(registro).sort()).toEqual(['ct', 'id', 'iv', 'v'])
    expect(JSON.stringify(registro)).not.toContain('internista')

    const descifrada = await descifrarRegistro<typeof cita>(mk, 'citas', registro)
    expect(descifrada).toEqual(cita)
  })

  it('nunca repite IV entre cifrados del mismo valor', async () => {
    const ivs = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const registro = await cifrarRegistro(mk, 'citas', cita.id, cita)
      ivs.add(registro.iv)
    }
    expect(ivs.size).toBe(300)
  })

  it('un ciphertext trasplantado a otra tabla no descifra (AAD)', async () => {
    const registro = await cifrarRegistro(mk, 'citas', cita.id, cita)

    await expect(
      descifrarRegistro(mk, 'formulas', registro),
    ).rejects.toBeInstanceOf(IntegridadError)
  })

  it('un ciphertext trasplantado a otro id no descifra (AAD)', async () => {
    const registro = await cifrarRegistro(mk, 'citas', cita.id, cita)
    const suplantado = { ...registro, id: 'cita-ajena' }

    await expect(
      descifrarRegistro(mk, 'citas', suplantado),
    ).rejects.toBeInstanceOf(IntegridadError)
  })

  it('un ciphertext manipulado no descifra', async () => {
    const registro = await cifrarRegistro(mk, 'citas', cita.id, cita)
    const bytes = fromBase64(registro.ct)
    bytes[0] ^= 0xff
    const alterado = { ...registro, ct: toBase64(bytes) }

    await expect(descifrarRegistro(mk, 'citas', alterado)).rejects.toBeInstanceOf(
      IntegridadError,
    )
  })

  it('cifra y descifra bytes binarios (adjuntos)', async () => {
    const datos = new TextEncoder().encode('%PDF-1.4 contenido de prueba')
    const { iv, ct } = await cifrarBytes(mk, 'adjuntosBlobs:adj-1', datos)

    expect(ct).not.toEqual(datos)
    expect(await descifrarBytes(mk, 'adjuntosBlobs:adj-1', iv, ct)).toEqual(datos)
    await expect(
      descifrarBytes(mk, 'adjuntosBlobs:adj-2', iv, ct),
    ).rejects.toBeInstanceOf(IntegridadError)
  })
})
