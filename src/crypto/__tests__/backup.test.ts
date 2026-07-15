import { describe, expect, it } from 'vitest'
import { cifrarRespaldo, descifrarRespaldo, type ArchivoRespaldo } from '../backup'
import { ContrasenaRespaldoError, RespaldoInvalidoError } from '../errors'

const ITER = 1_000
const contenido = {
  version: 1,
  tablas: { citas: [{ id: 'c1', motivo: 'control anual' }] },
}

describe('respaldo cifrado', () => {
  it('cifra y restaura con la contraseña correcta', async () => {
    const archivo = await cifrarRespaldo('claveDeRespaldo!', contenido, ITER)

    expect(archivo.formato).toBe('mi-salud-respaldo')
    expect(JSON.stringify(archivo)).not.toContain('control anual')

    const restaurado = await descifrarRespaldo<typeof contenido>(
      'claveDeRespaldo!',
      archivo,
    )
    expect(restaurado).toEqual(contenido)
  })

  it('con contraseña incorrecta falla con mensaje claro y sin datos', async () => {
    const archivo = await cifrarRespaldo('claveDeRespaldo!', contenido, ITER)

    await expect(
      descifrarRespaldo('contrasenaMala', archivo),
    ).rejects.toBeInstanceOf(ContrasenaRespaldoError)
  })

  it('un archivo manipulado falla la verificación de integridad', async () => {
    const archivo = await cifrarRespaldo('claveDeRespaldo!', contenido, ITER)
    const alterado: ArchivoRespaldo = {
      ...archivo,
      datos: archivo.datos.slice(0, -4) + 'AAAA',
    }

    await expect(
      descifrarRespaldo('claveDeRespaldo!', alterado),
    ).rejects.toBeInstanceOf(ContrasenaRespaldoError)
  })

  it('un archivo con formato desconocido se rechaza antes de derivar', async () => {
    const falso = { formato: 'otro', version: 9 } as unknown as ArchivoRespaldo

    await expect(descifrarRespaldo('x', falso)).rejects.toBeInstanceOf(
      RespaldoInvalidoError,
    )
  })
})
