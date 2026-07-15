import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../internal/db'
import { bloquear, configurarPin } from '../security'
import { ContrasenaRespaldoError, RespaldoInvalidoError } from '../../crypto'
import {
  adjuntosRepo,
  citasRepo,
  profesionalesRepo,
  tiposExamenRepo,
} from '../repos'
import {
  exportarRespaldoCifrado,
  exportarRespaldoSinCifrar,
  importarRespaldo,
  inspeccionarRespaldo,
  obtenerFechaUltimoRespaldo,
} from '../respaldo'

const PIN = 'fraseSegura2026'
const ITER = { iteraciones: 1_000 }
const CONTRASENA = 'respaldo-familiar-99'

async function sembrarDatos() {
  await profesionalesRepo.guardar({
    id: 'prof-1',
    nombre: 'Dr. Internista Ejemplo',
    especialidad: 'Medicina interna',
  })
  await citasRepo.guardar({
    id: 'cita-1',
    profesionalId: 'prof-1',
    fechaHora: '2026-08-21T12:00:00',
    estado: 'programada',
    motivo: 'Control semestral',
  })
  await tiposExamenRepo.guardar({
    id: 'tipo-1',
    nombre: 'Prueba de esfuerzo',
    categoria: 'procedimiento',
    esCuantitativo: false,
  })
  await adjuntosRepo.guardar(
    {
      id: 'adj-1',
      entidadTipo: 'resultadoExamen',
      entidadId: 'res-1',
      nombreArchivo: 'informe.pdf',
      tipoMime: 'application/pdf',
      tamanoBytes: 24,
    },
    new TextEncoder().encode('%PDF-1.4 informe basura'),
  )
}

beforeEach(async () => {
  bloquear()
  await db.delete()
  await db.open()
  await configurarPin(PIN, ITER)
  await sembrarDatos()
})

describe('export/import cifrado (criterio 10)', () => {
  it('export → borrar todo → import restaura datos y adjuntos', async () => {
    const archivo = await exportarRespaldoCifrado(CONTRASENA)

    // El archivo no contiene datos de dominio en claro
    expect(archivo).not.toContain('Internista')
    expect(archivo).not.toContain('Control semestral')
    expect(inspeccionarRespaldo(archivo)).toEqual({ cifrado: true })

    // "Borrar todo": vaciar tablas de dominio simulando pérdida de datos
    await db.transaction(
      'rw',
      [db.profesionales, db.citas, db.tiposExamen, db.adjuntos, db.adjuntosBlobs],
      async () => {
        await db.profesionales.clear()
        await db.citas.clear()
        await db.tiposExamen.clear()
        await db.adjuntos.clear()
        await db.adjuntosBlobs.clear()
      },
    )
    const { limpiarCachesDeDominio } = await import('../repos')
    limpiarCachesDeDominio()
    expect(await profesionalesRepo.listar()).toHaveLength(0)

    await importarRespaldo(archivo, CONTRASENA)

    const profesional = await profesionalesRepo.obtener('prof-1')
    expect(profesional?.nombre).toBe('Dr. Internista Ejemplo')
    const cita = await citasRepo.obtener('cita-1')
    expect(cita?.motivo).toBe('Control semestral')
    expect(await adjuntosRepo.obtenerMeta('adj-1')).toMatchObject({
      nombreArchivo: 'informe.pdf',
    })
    const datos = await adjuntosRepo.obtenerDatos('adj-1')
    expect(new TextDecoder().decode(datos)).toBe('%PDF-1.4 informe basura')
  })

  it('contraseña incorrecta falla con error claro y sin tocar los datos', async () => {
    const archivo = await exportarRespaldoCifrado(CONTRASENA)

    // Cambiar los datos actuales para verificar que el import fallido no borra
    await citasRepo.guardar({
      id: 'cita-2',
      profesionalId: 'prof-1',
      fechaHora: '2026-09-01T08:00:00',
      estado: 'programada',
    })

    await expect(
      importarRespaldo(archivo, 'contraseña-equivocada'),
    ).rejects.toBeInstanceOf(ContrasenaRespaldoError)

    // Nada se corrompió: los datos actuales siguen completos
    expect(await citasRepo.obtener('cita-2')).toBeDefined()
    expect((await citasRepo.listar()).length).toBe(2)
  })

  it('archivo que no es un respaldo se rechaza sin tocar nada', async () => {
    expect(() => inspeccionarRespaldo('esto no es JSON')).toThrow(
      RespaldoInvalidoError,
    )
    expect(() => inspeccionarRespaldo('{"formato":"otro"}')).toThrow(
      RespaldoInvalidoError,
    )
    await expect(importarRespaldo('{"formato":"otro"}')).rejects.toBeInstanceOf(
      RespaldoInvalidoError,
    )
    expect((await citasRepo.listar()).length).toBe(1)
  })

  it('respaldo sin cifrar hace roundtrip completo', async () => {
    const archivo = await exportarRespaldoSinCifrar()
    expect(inspeccionarRespaldo(archivo)).toEqual({ cifrado: false })
    // Sin cifrar sí expone los datos (por eso exige advertencia en la UI)
    expect(archivo).toContain('Internista')

    await importarRespaldo(archivo)
    expect((await profesionalesRepo.listar())[0]?.nombre).toBe(
      'Dr. Internista Ejemplo',
    )
  })

  it('exportar registra la fecha del último respaldo', async () => {
    expect(await obtenerFechaUltimoRespaldo()).toBeNull()
    await exportarRespaldoCifrado(CONTRASENA)
    const fecha = await obtenerFechaUltimoRespaldo()
    expect(fecha).toBeTruthy()
    expect(Date.now() - new Date(fecha!).getTime()).toBeLessThan(60_000)
  })

  it('el import reemplaza (no mezcla) los datos existentes', async () => {
    const archivo = await exportarRespaldoCifrado(CONTRASENA)
    await citasRepo.guardar({
      id: 'cita-post-export',
      profesionalId: 'prof-1',
      fechaHora: '2026-10-01T08:00:00',
      estado: 'programada',
    })

    await importarRespaldo(archivo, CONTRASENA)

    expect(await citasRepo.obtener('cita-post-export')).toBeUndefined()
    expect((await citasRepo.listar()).map((c) => c.id)).toEqual(['cita-1'])
  })
})
