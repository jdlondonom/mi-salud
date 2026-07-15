import { describe, expect, it } from 'vitest'
import { coincideTexto, normalizarTexto } from '../texto'

describe('normalizarTexto', () => {
  it('quita tildes y pasa a minúsculas', () => {
    expect(normalizarTexto('Perfil lipídico')).toBe('perfil lipidico')
    expect(normalizarTexto('Ácido úrico')).toBe('acido urico')
    expect(normalizarTexto('HEMOGLOBINA')).toBe('hemoglobina')
  })

  it('trata la ñ como n (búsqueda tolerante: "rinon" encuentra "Riñón")', () => {
    expect(normalizarTexto('Riñón')).toBe('rinon')
    expect(coincideTexto('Riñón', 'rinon')).toBe(true)
  })
})

describe('coincideTexto', () => {
  it('encuentra ignorando tildes en el texto', () => {
    expect(coincideTexto('Perfil lipídico', 'lipid')).toBe(true)
    expect(coincideTexto('Ácido úrico', 'acido')).toBe(true)
  })

  it('encuentra ignorando tildes en la consulta', () => {
    expect(coincideTexto('Acetaminofen', 'acetaminofén')).toBe(true)
  })

  it('no coincide con textos distintos', () => {
    expect(coincideTexto('Perfil lipídico', 'glucosa')).toBe(false)
  })

  it('maneja null y undefined sin fallar', () => {
    expect(coincideTexto(null, 'algo')).toBe(false)
    expect(coincideTexto(undefined, 'algo')).toBe(false)
  })
})
