/** Normaliza para búsqueda: sin tildes/diacríticos y en minúsculas, de modo
 *  que "lipid" encuentre "Perfil lipídico" y "acido" encuentre "Ácido úrico". */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

export function coincideTexto(
  texto: string | null | undefined,
  query: string,
): boolean {
  return texto != null && normalizarTexto(texto).includes(normalizarTexto(query))
}
