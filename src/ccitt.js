/**
 * Descompresor CCITT (fax) para TIFF en blanco y negro.
 *
 * Los mapas escaneados a un bit —cartas antiguas, planos— suelen venir en
 * Grupo 4, y geotiff.js no lo trae. Cubre los tres que admite TIFF: el
 * Huffman modificado (compresión 2), el Grupo 3 de una y dos dimensiones (3) y
 * el Grupo 4 (4).
 *
 * Devuelve bits empaquetados, una fila cada `ceil(ancho / 8)` bytes, con los
 * tramos negros en 1; si eso es negro o blanco lo decide después la
 * interpretación fotométrica del archivo.
 */

// Códigos de tramo [largo, código en binario], de la recomendación T.4.
const BLANCO =
  '00110101 000111 0111 1000 1011 1100 1110 1111 10011 10100 00111 01000 001000 000011 110100 110101 101010 101011 0100111 0001100 0001000 0010111 0000011 0000100 0101000 0101011 0010011 0100100 0011000 00000010 00000011 00011010 00011011 00010010 00010011 00010100 00010101 00010110 00010111 00101000 00101001 00101010 00101011 00101100 00101101 00000100 00000101 00001010 00001011 01010010 01010011 01010100 01010101 00100100 00100101 01011000 01011001 01011010 01011011 01001010 01001011 00110010 00110011 00110100';
const BLANCO_64 =
  '11011 10010 010111 0110111 00110110 00110111 01100100 01100101 01101000 01100111 011001100 011001101 011010010 011010011 011010100 011010101 011010110 011010111 011011000 011011001 011011010 011011011 010011000 010011001 010011010 011000 010011011';
const NEGRO =
  '0000110111 010 11 10 011 0011 0010 00011 000101 000100 0000100 0000101 0000111 00000100 00000111 000011000 0000010111 0000011000 0000001000 00001100111 00001101000 00001101100 00000110111 00000101000 00000010111 00000011000 000011001010 000011001011 000011001100 000011001101 000001101000 000001101001 000001101010 000001101011 000011010010 000011010011 000011010100 000011010101 000011010110 000011010111 000001101100 000001101101 000011011010 000011011011 000001010100 000001010101 000001010110 000001010111 000001100100 000001100101 000001010010 000001010011 000000100100 000000110111 000000111000 000000100111 000000101000 000001011000 000001011001 000000101011 000000101100 000001011010 000001100110 000001100111';
const NEGRO_64 =
  '0000001111 000011001000 000011001001 000001011011 000000110011 000000110100 000000110101 0000001101100 0000001101101 0000001001010 0000001001011 0000001001100 0000001001101 0000001110010 0000001110011 0000001110100 0000001110101 0000001110110 0000001110111 0000001010010 0000001010011 0000001010100 0000001010101 0000001011010 0000001011011 0000001100100 0000001100101';
const COMUN_1792 =
  '00000001000 00000001100 00000001101 000000010010 000000010011 000000010100 000000010101 000000010110 000000010111 000000011100 000000011101 000000011110 000000011111';

/** Tabla directa de 13 bits: `valor << 4 | largo del código`, o 0 si no existe. */
function tabla(cortos, de64) {
  const t = new Uint16Array(1 << 13);
  const poner = (code, value) => {
    const n = code.length;
    const base = parseInt(code, 2) << (13 - n);
    for (let i = 0; i < 1 << (13 - n); i++) t[base + i] = (value << 4) | n;
  };
  cortos.split(' ').forEach((c, i) => poner(c, i));
  de64.split(' ').forEach((c, i) => poner(c, (i + 1) * 64));
  COMUN_1792.split(' ').forEach((c, i) => poner(c, 1792 + i * 64));
  return t;
}

let TABLAS = null;

const INVERTIDO = new Uint8Array(256).map((_, b) => {
  let r = 0;
  for (let i = 0; i < 8; i++) if (b & (1 << i)) r |= 128 >> i;
  return r;
});

/**
 * @param {Uint8Array} bytes
 * @param {{width: number, height: number, compression: 2|3|4, options?: number, fillOrder?: number}} p
 *   `options`: la etiqueta T4Options (bit 0: Grupo 3 en dos dimensiones)
 * @returns {Uint8Array}
 */
export function decodeCcitt(bytes, { width, height, compression, options = 0, fillOrder = 1 }) {
  if (!TABLAS) TABLAS = [tabla(BLANCO, BLANCO_64), tabla(NEGRO, NEGRO_64)];
  const src = fillOrder === 2 ? bytes.map((b) => INVERTIDO[b]) : bytes;
  const total = src.length * 8;
  const rowBytes = (width + 7) >> 3;
  const out = new Uint8Array(rowBytes * height);
  let pos = 0;

  /** Los próximos `n` bits (≤ 16) sin consumirlos; más allá del final, ceros. */
  const ver = (n) => {
    const i = pos >> 3;
    const v = ((src[i] || 0) << 16) | ((src[i + 1] || 0) << 8) | (src[i + 2] || 0);
    return (v >> (24 - (pos & 7) - n)) & ((1 << n) - 1);
  };
  const tramo = (color) => {
    let n = 0;
    for (;;) {
      const e = TABLAS[color][ver(13)];
      if (!e) return -1;
      pos += e & 15;
      const v = e >> 4;
      n += v;
      if (v < 64) return n;
    }
  };
  /** Salta un EOL (relleno de ceros y un 1), si es lo que viene. */
  const saltarEol = () => {
    if (ver(11) !== 0) return false;
    let p = pos + 11;
    while (p < total && !(src[p >> 3] & (128 >> (p & 7)))) p++;
    if (p >= total) return false;
    pos = p + 1;
    return true;
  };

  // Cada fila se guarda como las columnas donde cambia de color, empezando en
  // blanco; la anterior es la referencia de la codificación en 2D.
  let ref = [width, width];
  for (let y = 0; y < height && pos < total; y++) {
    const cur = [];
    let a0 = 0;
    let color = 0;
    let dosD = compression === 4;
    if (compression === 3) {
      let eols = 0;
      while (saltarEol()) {
        eols++;
        if (options & 1) {
          dosD = ver(1) === 0;
          pos++;
        }
      }
      if (eols > 1 && y > 0) break; // RTC: fin de la imagen
    }

    let mal = false;
    if (!dosD) {
      while (a0 < width) {
        const n = tramo(color);
        if (n < 0) {
          mal = true;
          break;
        }
        a0 = Math.min(width, a0 + n);
        cur.push(a0);
        color ^= 1;
      }
    } else {
      let bi = 0;
      let inicio = true;
      while (a0 < width) {
        // b1: primer cambio de la fila de referencia a la derecha de a0 y de
        // color opuesto al actual (los índices pares pasan a negro).
        while (bi > 0 && ref[bi - 1] > a0) bi--;
        while (bi < ref.length && ((bi & 1) !== color || !(ref[bi] > a0 || (inicio && ref[bi] === 0)))) bi++;
        const b1 = bi < ref.length ? ref[bi] : width;
        const b2 = bi + 1 < ref.length ? ref[bi + 1] : width;
        const v = ver(7);
        let d = null;
        if (v >> 6) [pos, d] = [pos + 1, 0]; // 1
        else if (v >> 4 === 3) [pos, d] = [pos + 3, 1]; // 011
        else if (v >> 4 === 2) [pos, d] = [pos + 3, -1]; // 010
        else if (v >> 1 === 3) [pos, d] = [pos + 6, 2]; // 000011
        else if (v >> 1 === 2) [pos, d] = [pos + 6, -2]; // 000010
        else if (v === 3) [pos, d] = [pos + 7, 3];
        else if (v === 2) [pos, d] = [pos + 7, -3];
        if (d !== null) {
          a0 = Math.max(a0, Math.min(width, b1 + d));
          cur.push(a0);
          color ^= 1;
        } else if (v >> 4 === 1) {
          // Horizontal (001): dos tramos seguidos
          pos += 3;
          const n1 = tramo(color);
          const n2 = n1 < 0 ? -1 : tramo(color ^ 1);
          if (n2 < 0) {
            mal = true;
            break;
          }
          const a1 = Math.min(width, a0 + n1);
          a0 = Math.min(width, a1 + n2);
          cur.push(a1, a0);
        } else if (v >> 3 === 1) {
          pos += 4; // Paso (0001)
          a0 = b2;
        } else {
          mal = true; // EOFB, o datos dañados
          break;
        }
        inicio = false;
      }
    }

    // Lo que se alcanzó a leer se pinta igual: media fila es mejor que nada.
    if (mal && !cur.length) {
      if (compression === 4) break;
      if (compression === 3) {
        // Se resincroniza en el siguiente EOL.
        while (pos < total && ver(12) !== 1) pos++;
      }
    }
    const fila = y * rowBytes;
    for (let i = 0; i < cur.length; i += 2) {
      const hasta = i + 1 < cur.length ? cur[i + 1] : mal ? cur[i] : width;
      let x = cur[i];
      while (x < hasta) {
        if ((x & 7) === 0 && hasta - x >= 8) {
          out[fila + (x >> 3)] = 255;
          x += 8;
        } else {
          out[fila + (x >> 3)] |= 128 >> (x & 7);
          x++;
        }
      }
    }
    if (mal && compression === 4) break;
    if (compression === 2) pos = (pos + 7) & ~7; // cada fila empieza en un byte
    ref = cur;
  }
  return out;
}

/** El mismo descompresor con la forma que pide `addDecoder` de geotiff.js. */
export class CcittDecoder {
  constructor(fileDirectory) {
    this.dir = fileDirectory;
  }

  async decode(dir, buffer) {
    const tiled = !dir.StripOffsets;
    const out = decodeCcitt(new Uint8Array(buffer), {
      width: tiled ? dir.TileWidth : dir.ImageWidth,
      height: tiled ? dir.TileLength : Math.min(dir.RowsPerStrip || dir.ImageLength, dir.ImageLength),
      compression: dir.Compression,
      options: dir.T4Options || 0,
      fillOrder: dir.FillOrder || 1,
    });
    return out.buffer;
  }
}
