/**
 * Descompresor LZW de TIFF.
 *
 * geotiff.js trae el suyo, pero arma cada cadena en listas intermedias y en un
 * mapa grande se lleva casi todo el tiempo de importar. Este copia las cadenas
 * desde lo que ya escribió: cada código es un tramo anterior de la salida.
 */

/**
 * @param {Uint8Array} src
 * @param {number} size  bytes que se esperan; lo que falte queda en cero
 */
export function decodeLzw(src, size) {
  // El LZW «viejo» (bits al revés) lo escribían programas de antes de 1992.
  if (src.length > 1 && src[0] === 0 && src[1] & 1) {
    throw new Error('old-style LZW compression is not supported');
  }
  const out = new Uint8Array(size);
  const desde = new Uint32Array(4097); // dónde empieza en `out` cada cadena
  const largo = new Uint16Array(4097);
  let o = 0;
  let sig = 258;
  let bits = 9;
  let acum = 0;
  let hay = 0;
  let antes = -1; // inicio en `out` de la cadena anterior
  let nAntes = 0;
  for (let i = 0; o < size; ) {
    while (hay < bits && i < src.length) {
      acum = ((acum << 8) | src[i++]) & 0xffffff;
      hay += 8;
    }
    if (hay < bits) break;
    const code = (acum >> (hay - bits)) & ((1 << bits) - 1);
    hay -= bits;
    if (code === 257) break;
    if (code === 256) {
      sig = 258;
      bits = 9;
      antes = -1;
      continue;
    }
    const ini = o;
    let n;
    if (code < 256) {
      out[o++] = code;
      n = 1;
    } else {
      let p;
      if (code < sig) {
        p = desde[code];
        n = largo[code];
      } else if (code === sig && antes >= 0) {
        // La cadena que se está definiendo: la anterior más su primer byte.
        p = antes;
        n = nAntes + 1;
      } else {
        throw new Error('damaged LZW data');
      }
      const fin = Math.min(size, o + n);
      while (o < fin) out[o++] = out[p++];
    }
    if (antes >= 0 && sig < 4096) {
      // Nueva cadena = la anterior + el primer byte de esta, que en la salida
      // están seguidos.
      desde[sig] = antes;
      largo[sig] = nAntes + 1;
      sig++;
    }
    // TIFF cambia de ancho un código antes de lo necesario.
    if (sig >= (1 << bits) - 1 && bits < 12) bits++;
    antes = ini;
    nAntes = n;
  }
  return out;
}
