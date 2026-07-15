import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../internal/db'
import { bloquear, configurarPin } from '../security'
import { SesionBloqueadaError } from '../errors'
import { adjuntosRepo, citasRepo, profesionalesRepo } from '../repos'
import { desbloquear } from '../security'
import type { Cita } from '../../domain/types'

const PIN = 'fraseSegura2026'
const ITER = { iteraciones: 1_000 }

beforeEach(async () => {
  bloquear()
  await db.delete()
  await db.open()
  await configurarPin(PIN, ITER)
})

describe('repositorios cifrados', () => {
  it('en IndexedDB solo hay blobs cifrados, nunca datos de dominio en claro', async () => {
    await profesionalesRepo.guardar({
      id: 'prof-1',
      nombre: 'Dra. Cardióloga Ejemplo',
      especialidad: 'Cardiología',
      institucion: 'Clínica Central',
    })

    const fila = await db.profesionales.get('prof-1')
    expect(fila).toBeDefined()
    expect(Object.keys(fila!).sort()).toEqual(['ct', 'id', 'iv', 'v'])

    const crudo = JSON.stringify(fila)
    expect(crudo).not.toContain('Cardióloga')
    expect(crudo).not.toContain('Cardiología')
    expect(crudo).not.toContain('Clínica')
  })

  it('guarda, lista y filtra tras descifrar en memoria', async () => {
    const citas: Cita[] = [
      { id: 'c1', profesionalId: 'p1', fechaHora: '2026-08-21T12:00:00', estado: 'programada' },
      { id: 'c2', profesionalId: 'p2', fechaHora: '2026-07-15T09:00:00', estado: 'asistida' },
    ]
    await citasRepo.guardarVarios(citas)

    expect(await citasRepo.listar()).toHaveLength(2)
    const programadas = await citasRepo.filtrar((c) => c.estado === 'programada')
    expect(programadas).toEqual([citas[0]])
  })

  it('bloquear limpia el caché y cierra todo acceso a datos', async () => {
    await profesionalesRepo.guardar({
      id: 'prof-1',
      nombre: 'Dr. Ejemplo',
      especialidad: 'Endocrinología',
    })

    bloquear()

    await expect(profesionalesRepo.obtener('prof-1')).rejects.toBeInstanceOf(
      SesionBloqueadaError,
    )
    await expect(profesionalesRepo.listar()).rejects.toBeInstanceOf(
      SesionBloqueadaError,
    )

    // Tras desbloquear, los datos siguen ahí (releídos desde disco y descifrados)
    await desbloquear(PIN)
    const profesional = await profesionalesRepo.obtener('prof-1')
    expect(profesional?.nombre).toBe('Dr. Ejemplo')
  })

  it('los cambios sobreviven a bloquear y desbloquear (persistencia real)', async () => {
    await citasRepo.guardar({
      id: 'c1',
      profesionalId: 'p1',
      fechaHora: '2026-08-21T12:00:00',
      estado: 'programada',
      motivo: 'Control',
    })
    bloquear()
    await desbloquear(PIN)

    const cita = await citasRepo.obtener('c1')
    expect(cita?.motivo).toBe('Control')
  })
})

describe('adjuntos', () => {
  const meta = {
    id: 'adj-1',
    entidadTipo: 'resultadoExamen' as const,
    entidadId: 'res-1',
    nombreArchivo: 'prueba-esfuerzo.pdf',
    tipoMime: 'application/pdf',
    tamanoBytes: 28,
  }
  const datos = new TextEncoder().encode('%PDF-1.4 informe de esfuerzo')

  it('guarda meta y blob cifrados y los recupera íntegros', async () => {
    await adjuntosRepo.guardar(meta, datos)

    const filaMeta = await db.adjuntos.get('adj-1')
    expect(JSON.stringify(filaMeta)).not.toContain('prueba-esfuerzo')

    const filaBlob = await db.adjuntosBlobs.get('adj-1')
    expect(filaBlob).toBeDefined()
    expect(filaBlob!.ct).not.toEqual(datos)

    expect(await adjuntosRepo.obtenerMeta('adj-1')).toEqual(meta)
    expect(await adjuntosRepo.obtenerDatos('adj-1')).toEqual(datos)
  })

  it('lista por entidad y elimina meta y blob juntos', async () => {
    await adjuntosRepo.guardar(meta, datos)
    await adjuntosRepo.guardar(
      { ...meta, id: 'adj-2', entidadId: 'res-2', nombreArchivo: 'eco.pdf' },
      datos,
    )

    const deRes1 = await adjuntosRepo.listarPorEntidad('resultadoExamen', 'res-1')
    expect(deRes1.map((m) => m.id)).toEqual(['adj-1'])

    await adjuntosRepo.eliminar('adj-1')
    expect(await adjuntosRepo.obtenerMeta('adj-1')).toBeUndefined()
    expect(await db.adjuntosBlobs.get('adj-1')).toBeUndefined()
  })
})
