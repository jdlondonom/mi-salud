// Generador de PDFs de ejemplo para el seed, sin dependencias externas.
// Produce un PDF 1.4 mínimo pero válido (una página carta, fuente Helvetica)
// que Chrome Android y Safari iOS abren sin problema desde una blob URL.

/** Helvetica estándar no cubre acentos con StandardEncoding: se transliteran. */
function textoPdfSeguro(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ñ/g, 'n')
    .replace(/Ñ/g, 'N')
    .replace(/[\\()]/g, (c) => `\\${c}`)
    .replace(/[^\x20-\x7e]/g, '?')
}

export function crearPdfEjemplo(titulo: string, lineas: string[]): Uint8Array {
  const cuerpoLineas = lineas
    .map((l) => `(${textoPdfSeguro(l)}) Tj T*`)
    .join('\n')
  const stream =
    `BT /F1 16 Tf 72 720 Td (${textoPdfSeguro(titulo)}) Tj ET\n` +
    `BT /F1 11 Tf 72 684 Td 16 TL\n${cuerpoLineas}\nET`

  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ' +
      '/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objetos.forEach((cuerpo, i) => {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${cuerpo}\nendobj\n`
  })

  const inicioXref = pdf.length
  pdf +=
    `xref\n0 ${objetos.length + 1}\n` +
    '0000000000 65535 f \n' +
    offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('') +
    `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\n` +
    `startxref\n${inicioXref}\n%%EOF`

  return new TextEncoder().encode(pdf)
}
