import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../internal/db'
import {
  bloquear,
  cambiarPin,
  configurarPin,
  desbloquear,
  estadoIntentos,
  obtenerConfigSeguridad,
  seguridadConfigurada,
} from '../security'
import { sesionDesbloqueada } from '../session'
import {
  EsperaPorIntentosError,
  PinIncorrectoError,
  PinInvalidoError,
} from '../errors'
import { profesionalesRepo } from '../repos'

const PIN = 'fraseSegura2026'
const ITER = { iteraciones: 1_000 }

beforeEach(async () => {
  bloquear()
  await db.delete()
  await db.open()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('configuración y desbloqueo', () => {
  it('configura el PIN, desbloquea la sesión y no persiste ningún secreto en claro', async () => {
    expect(await seguridadConfigurada()).toBe(false)

    await configurarPin(PIN, ITER)

    expect(await seguridadConfigurada()).toBe(true)
    expect(sesionDesbloqueada()).toBe(true)

    const todoElMeta = JSON.stringify(await db.meta.toArray())
    expect(todoElMeta).not.toContain(PIN)

    const config = await obtenerConfigSeguridad()
    expect(config?.kdf.iteraciones).toBe(1_000)
    expect(config?.autoBloqueoMinutos).toBe(5)
  })

  it('rechaza un PIN de menos de 6 caracteres', async () => {
    await expect(configurarPin('12345')).rejects.toBeInstanceOf(PinInvalidoError)
    expect(await seguridadConfigurada()).toBe(false)
  })

  it('bloquear y desbloquear con el PIN correcto', async () => {
    await configurarPin(PIN, ITER)
    bloquear()
    expect(sesionDesbloqueada()).toBe(false)

    await desbloquear(PIN)
    expect(sesionDesbloqueada()).toBe(true)
  })
})

describe('anti fuerza bruta', () => {
  it('un PIN incorrecto registra el intento e impone retardo', async () => {
    await configurarPin(PIN, ITER)
    bloquear()
    // Solo se simula Date: fake-indexeddb necesita los timers reales
    vi.useFakeTimers({ now: Date.now(), toFake: ['Date'] })

    await expect(desbloquear('pinEquivocado')).rejects.toBeInstanceOf(
      PinIncorrectoError,
    )
    const estado = await estadoIntentos()
    expect(estado.intentosFallidos).toBe(1)
    expect(estado.proximoIntentoTs).toBe(Date.now() + 1_000)

    // Reintento inmediato: bloqueado por retardo, aunque el PIN sea correcto
    await expect(desbloquear(PIN)).rejects.toBeInstanceOf(EsperaPorIntentosError)

    // Pasado el retardo, el PIN correcto entra y el contador se reinicia
    vi.setSystemTime(Date.now() + 1_100)
    await desbloquear(PIN)
    expect(sesionDesbloqueada()).toBe(true)
    expect((await estadoIntentos()).intentosFallidos).toBe(0)
  })

  it('los retardos escalan 1s, 5s, 30s, 5min y se mantienen en 5min', async () => {
    await configurarPin(PIN, ITER)
    bloquear()
    vi.useFakeTimers({ now: Date.now(), toFake: ['Date'] })

    const retardosEsperados = [1_000, 5_000, 30_000, 300_000, 300_000]
    for (const retardo of retardosEsperados) {
      const antes = Date.now()
      await expect(desbloquear('pinEquivocado')).rejects.toBeInstanceOf(
        PinIncorrectoError,
      )
      expect((await estadoIntentos()).proximoIntentoTs).toBe(antes + retardo)
      vi.setSystemTime(antes + retardo + 100)
    }
    expect((await estadoIntentos()).intentosFallidos).toBe(5)
  })
})

describe('cambio de PIN', () => {
  it('no recifra los datos, revoca el PIN anterior y acepta el nuevo', async () => {
    await configurarPin(PIN, ITER)
    await profesionalesRepo.guardar({
      id: 'prof-1',
      nombre: 'Dr. Internista Ejemplo',
      especialidad: 'Medicina interna',
    })
    const filaAntes = await db.profesionales.get('prof-1')

    await cambiarPin(PIN, 'nuevaFrase2027')

    // El registro cifrado quedó byte a byte idéntico: no hubo recifrado
    const filaDespues = await db.profesionales.get('prof-1')
    expect(filaDespues).toEqual(filaAntes)

    bloquear()
    await expect(desbloquear(PIN)).rejects.toBeInstanceOf(PinIncorrectoError)

    vi.useFakeTimers({ now: Date.now() + 2_000, toFake: ['Date'] })
    await desbloquear('nuevaFrase2027')
    const profesional = await profesionalesRepo.obtener('prof-1')
    expect(profesional?.nombre).toBe('Dr. Internista Ejemplo')
  })

  it('con el PIN actual incorrecto no cambia nada', async () => {
    await configurarPin(PIN, ITER)
    const configAntes = await obtenerConfigSeguridad()

    await expect(cambiarPin('pinEquivocado', 'nuevaFrase2027')).rejects.toBeInstanceOf(
      PinIncorrectoError,
    )
    expect(await obtenerConfigSeguridad()).toEqual(configAntes)
  })
})
