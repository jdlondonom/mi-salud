export interface EstadoAlmacenamiento {
  soportado: boolean
  persistente: boolean
}

/** Pide almacenamiento persistente al navegador (evita que iOS/Android
 *  desalojen IndexedDB bajo presión de espacio). El resultado se muestra en
 *  Ajustes; si no se concede, la app sugiere instalarla y respaldar. */
export async function solicitarAlmacenamientoPersistente(): Promise<EstadoAlmacenamiento> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return { soportado: false, persistente: false }
  }
  try {
    if (await navigator.storage.persisted()) return { soportado: true, persistente: true }
    return { soportado: true, persistente: await navigator.storage.persist() }
  } catch {
    return { soportado: true, persistente: false }
  }
}
