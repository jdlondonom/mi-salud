import type { Table } from 'dexie'
import {
  cifrarRegistro,
  descifrarRegistro,
  type RegistroCifrado,
} from '../../crypto'
import { alBloquearSesion, claveDeSesion } from '../session'

/**
 * Único camino de lectura/escritura para entidades de dominio: cifra al
 * guardar, descifra al leer y mantiene un caché en memoria que se vacía al
 * bloquear. Los filtros se resuelven en memoria: así ningún campo de dominio
 * necesita existir en claro como índice de IndexedDB.
 */
export class AlmacenCifrado<T extends { id: string }> {
  private cache = new Map<string, T>()
  private todoCargado = false

  constructor(
    private tabla: string,
    private tablaDexie: Table<RegistroCifrado, string>,
  ) {
    alBloquearSesion(() => this.limpiarCache())
  }

  async guardar(valor: T): Promise<T> {
    const registro = await cifrarRegistro(claveDeSesion(), this.tabla, valor.id, valor)
    await this.tablaDexie.put(registro)
    this.cache.set(valor.id, valor)
    return valor
  }

  async guardarVarios(valores: T[]): Promise<void> {
    const mk = claveDeSesion()
    // Cifrar ANTES de la transacción: await de promesas ajenas a Dexie dentro
    // de una transacción IndexedDB la cierra por auto-commit.
    const registros = await Promise.all(
      valores.map((v) => cifrarRegistro(mk, this.tabla, v.id, v)),
    )
    await this.tablaDexie.bulkPut(registros)
    for (const v of valores) this.cache.set(v.id, v)
  }

  async obtener(id: string): Promise<T | undefined> {
    claveDeSesion() // exige sesión desbloqueada incluso con caché caliente
    const enCache = this.cache.get(id)
    if (enCache !== undefined) return enCache
    const fila = await this.tablaDexie.get(id)
    if (!fila) return undefined
    const valor = await descifrarRegistro<T>(claveDeSesion(), this.tabla, fila)
    this.cache.set(id, valor)
    return valor
  }

  async listar(): Promise<T[]> {
    claveDeSesion()
    if (this.todoCargado) return [...this.cache.values()]
    const mk = claveDeSesion()
    const filas = await this.tablaDexie.toArray()
    const valores = await Promise.all(
      filas.map((fila) => descifrarRegistro<T>(mk, this.tabla, fila)),
    )
    this.cache.clear()
    for (const valor of valores) this.cache.set(valor.id, valor)
    this.todoCargado = true
    return valores
  }

  async filtrar(predicado: (valor: T) => boolean): Promise<T[]> {
    return (await this.listar()).filter(predicado)
  }

  async eliminar(id: string): Promise<void> {
    claveDeSesion()
    await this.tablaDexie.delete(id)
    this.cache.delete(id)
  }

  limpiarCache(): void {
    this.cache.clear()
    this.todoCargado = false
  }
}
