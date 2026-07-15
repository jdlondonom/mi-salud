// Genera los íconos PNG de la PWA sin dependencias externas (requisito: cero CDNs
// y cero paquetes innecesarios). PNG crudo: IHDR + IDAT(zlib) + IEND.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const destino = join(raiz, 'public')
mkdirSync(destino, { recursive: true })

const tablaCrc = new Array(256).fill(0).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) c = tablaCrc[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return ~c >>> 0
}

function chunk(tipo, datos) {
  const largo = Buffer.alloc(4)
  largo.writeUInt32BE(datos.length)
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(cuerpo))
  return Buffer.concat([largo, cuerpo, crc])
}

function png(tamano, dibujar) {
  const bytesPorFila = tamano * 4 + 1
  const crudo = Buffer.alloc(bytesPorFila * tamano)
  for (let y = 0; y < tamano; y++) {
    crudo[y * bytesPorFila] = 0 // filtro: ninguno
    for (let x = 0; x < tamano; x++) {
      const [r, g, b, a] = dibujar(x, y)
      const o = y * bytesPorFila + 1 + x * 4
      crudo[o] = r
      crudo[o + 1] = g
      crudo[o + 2] = b
      crudo[o + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(tamano, 0)
  ihdr.writeUInt32BE(tamano, 4)
  ihdr[8] = 8 // profundidad de bits
  ihdr[9] = 6 // tipo de color: RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(crudo)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const TEAL = [15, 118, 110, 255]
const BLANCO = [255, 255, 255, 255]

// Cruz de salud blanca sobre fondo teal. factorCruz reduce la cruz para la
// variante maskable (zona segura del 80 %).
function icono(tamano, factorCruz) {
  const c = tamano / 2
  const brazo = (tamano * 0.2 * factorCruz) / 2
  const largo = (tamano * 0.58 * factorCruz) / 2
  return png(tamano, (x, y) => {
    const dx = Math.abs(x + 0.5 - c)
    const dy = Math.abs(y + 0.5 - c)
    const enCruz = (dx <= brazo && dy <= largo) || (dy <= brazo && dx <= largo)
    return enCruz ? BLANCO : TEAL
  })
}

const salidas = [
  ['pwa-192.png', icono(192, 1)],
  ['pwa-512.png', icono(512, 1)],
  ['pwa-maskable-512.png', icono(512, 0.72)],
  ['apple-touch-icon.png', icono(180, 1)],
]

for (const [nombre, datos] of salidas) {
  writeFileSync(join(destino, nombre), datos)
  console.log(`generado public/${nombre} (${datos.length} bytes)`)
}
