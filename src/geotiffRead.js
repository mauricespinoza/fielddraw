/**
 * Leer un GeoTIFF y sacar de él teselas de Web Mercator.
 *
 * POR QUÉ TESELAS Y NO UNA IMAGEN SOBRE EL MAPA. Un `.tif` de una carta
 * escaneada o de un ortomosaico pasa con facilidad de los 100 megapíxeles:
 * entero no cabe en la memoria de un teléfono ni en una textura de la GPU. Y
 * casi siempre viene en UTM, que no es el plano en que dibuja MapLibre: puesto
 * por sus cuatro esquinas quedaría corrido en el centro. Aquí cada tesela lee
 * del archivo solo los bloques que le tocan y reproyecta píxel a píxel.
 *
 * LAS VISTAS REDUCIDAS. Para ver el mapa de lejos hay que resumir millones de
 * píxeles, y leerlos todos cada vez es inviable. Un GeoTIFF bien hecho trae
 * sus propias pirámides; si no, se arma una sola vez al importar y se guarda
 * junto al archivo (ver `derived`), así reabrir la app no la repite.
 *
 * Corre dentro de un Worker (`geotiffWorker.js`). No toca el DOM y recibe
 * geotiff.js y proj4 desde fuera, así que se prueba en Node.
 */

import { CcittDecoder } from './ccitt.js';
import { decodeLzw } from './lzw.js';
import { crsFromEpsg, crsFromGeoKeys, crsLabel, makeTransform } from './geotiffCrs.js';

const R = 6378137;
const MUNDO = 2 * Math.PI * R;
/** Lado de cada tesela, en píxeles: el doble de lo que ocupa, por las pantallas retina. */
export const TILE_PX = 512;
/** Bloques descomprimidos que se retienen, en bytes. */
const CACHE_BYTES = 96 * 1024 * 1024;
/** Tope de la vista reducida propia, en píxeles (4 bytes cada uno). */
const VISTA_PX = 12e6;
/** Sin pirámides hasta aquí se lee directo: no vale la pena resumir. */
const DIRECTO_PX = 6e6;
/** Un bloque descomprimido más grande que esto no cabe en un teléfono. */
const BLOQUE_MAX = 400 * 1024 * 1024;

const falla = (msg, code) => Object.assign(new Error(msg), { code });

const mercX = (lon) => (R * lon * Math.PI) / 180;
const mercY = (lat) => R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const lonDe = (x) => (x / R) * (180 / Math.PI);
const latDe = (y) => (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * (180 / Math.PI);

/** Prepara geotiff.js: le añade CCITT y un LZW más rápido. Idempotente. */
export function setupGeoTiffLib(GeoTIFF) {
  // La clase base aplica después el predictor.
  class LzwDecoder extends GeoTIFF.BaseDecoder {
    constructor(dir) {
      super();
      const tiled = !dir.StripOffsets;
      const w = tiled ? dir.TileWidth : dir.ImageWidth;
      const h = tiled ? dir.TileLength : Math.min(dir.RowsPerStrip || dir.ImageLength, dir.ImageLength);
      const bits = [...(dir.BitsPerSample || [1])];
      const porPixel = dir.PlanarConfiguration === 2 ? bits[0] : bits.reduce((a, b) => a + b, 0);
      this.size = Math.ceil((w * porPixel) / 8) * h;
    }

    decodeBlock(buffer) {
      return decodeLzw(new Uint8Array(buffer), this.size).buffer;
    }
  }
  GeoTIFF.addDecoder(5, () => Promise.resolve(LzwDecoder));
  GeoTIFF.addDecoder([2, 3, 4], () => Promise.resolve(CcittDecoder));
}

/**
 * Fuente de geotiff.js que lee rangos de un Blob, sin cargarlo entero.
 *
 * Lee por páginas de 1 MB y retiene las últimas: hay archivos con una franja
 * por fila, y decenas de miles de lecturas de pocos KB son lo más lento de
 * importarlos. Lo que no cabe en una página se lee directo.
 */
export function blobSource(blob) {
  const P = 1024 * 1024;
  const paginas = new Map();
  const pagina = (i) => {
    let p = paginas.get(i);
    if (p) paginas.delete(i);
    else {
      p = blob.slice(i * P, (i + 1) * P).arrayBuffer();
      p.catch(() => paginas.delete(i));
    }
    paginas.set(i, p);
    if (paginas.size > 12) paginas.delete(paginas.keys().next().value);
    return p;
  };
  const leer = async ({ offset, length }) => {
    const desde = Number(offset);
    const hasta = Math.min(blob.size, desde + Number(length));
    const i = Math.floor(desde / P);
    if (length > P / 2) return blob.slice(desde, hasta).arrayBuffer();
    if (hasta <= (i + 1) * P) return (await pagina(i)).slice(desde - i * P, hasta - i * P);
    const [a, b] = await Promise.all([pagina(i), pagina(i + 1)]);
    const corte = (i + 1) * P;
    const out = new Uint8Array(hasta - desde);
    out.set(new Uint8Array(a, desde - i * P));
    out.set(new Uint8Array(b, 0, hasta - corte), corte - desde);
    return out.buffer;
  };
  return { fileSize: blob.size, fetch: (slices) => Promise.all(slices.map(leer)) };
}

/** La transformación píxel→mundo, con (0,0) en la ESQUINA del primer píxel. */
export function pixelTransform(dir, geoKeys) {
  let t = null;
  const m = dir.ModelTransformation;
  const s = dir.ModelPixelScale;
  const p = dir.ModelTiepoint;
  if (m && m.length >= 8 && (m[0] || m[1])) {
    t = { a: m[0], b: m[1], c: m[3], d: m[4], e: m[5], f: m[7] };
  } else if (s && p && p.length >= 6 && s[0] && s[1]) {
    t = { a: s[0], b: 0, c: p[3] - p[0] * s[0], d: 0, e: -s[1], f: p[4] + p[1] * s[1] };
  }
  if (!t) return null;
  // PixelIsPoint: la coordenada es del centro del píxel, no de su esquina.
  if (geoKeys && geoKeys.GTRasterTypeGeoKey === 2) {
    t.c -= (t.a + t.b) / 2;
    t.f -= (t.d + t.e) / 2;
  }
  return t;
}

/**
 * Caché de bloques por bytes: la menos usada sale primero. La comparten todos
 * los mapas abiertos, para que diez `.tif` no gasten diez veces la memoria.
 */
export class BlockCache {
  constructor(max = CACHE_BYTES) {
    this.max = max;
    this.bytes = 0;
    this.map = new Map();
  }

  get(key, load) {
    let e = this.map.get(key);
    if (e) {
      this.map.delete(key);
      this.map.set(key, e);
      return e.promise;
    }
    e = { bytes: 0, promise: load() };
    this.map.set(key, e);
    e.promise.then(
      (b) => {
        if (this.map.get(key) !== e) return;
        e.bytes = b ? b.bytes : 0;
        this.bytes += e.bytes;
        for (const [k, v] of this.map) {
          if (this.bytes <= this.max || v === e) break;
          this.map.delete(k);
          this.bytes -= v.bytes;
        }
      },
      () => this.map.delete(key),
    );
    return e.promise;
  }

  /** Suelta los bloques de un mapa que se cerró. */
  drop(prefix) {
    for (const [k, v] of this.map) {
      if (!k.startsWith(prefix)) continue;
      this.map.delete(k);
      this.bytes -= v.bytes;
    }
  }
}

function typed(buffer, format, bits) {
  // Un bloque mal cerrado puede traer un byte de más: se ignora el resto.
  const n = Math.floor(buffer.byteLength / Math.max(1, bits / 8));
  if (bits <= 8) return format === 2 ? new Int8Array(buffer) : new Uint8Array(buffer);
  if (bits <= 16 && format !== 3) return new (format === 2 ? Int16Array : Uint16Array)(buffer, 0, Math.floor(buffer.byteLength / 2));
  if (bits <= 32) return new (format === 3 ? Float32Array : format === 2 ? Int32Array : Uint32Array)(buffer, 0, Math.floor(buffer.byteLength / 4));
  if (bits === 64 && format === 3) return new Float64Array(buffer, 0, n);
  throw falla(`its pixels are ${bits}-bit, which is not supported`, 'FORMAT');
}

function swapBytes(buffer, size) {
  const u = new Uint8Array(buffer);
  for (let i = 0; i + size <= u.length; i += size) u.subarray(i, i + size).reverse();
}

/** Un nivel que está dentro del GeoTIFF: el original o una de sus pirámides. */
class TiffLevel {
  constructor(image, key, cache, fullWidth, fullHeight, getDecoder) {
    const dir = image.fileDirectory;
    this.getDecoder = getDecoder;
    this.image = image;
    this.key = key;
    this.cache = cache;
    this.width = image.getWidth();
    this.height = image.getHeight();
    this.fx = fullWidth / this.width;
    this.fy = fullHeight / this.height;
    this.spp = image.getSamplesPerPixel();
    this.planar = dir.PlanarConfiguration === 2 && this.spp > 1;
    this.bits = image.getBitsPerSample(0);
    this.format = image.getSampleFormat(0);
    this.compression = dir.Compression || 1;
    this.tiled = !!dir.TileWidth;
    if (!this.tiled) this.partirFranja(dir);
    this.bw = this.tiled ? image.getTileWidth() : this.width;
    this.bh = this.tiled ? image.getTileHeight() : Math.min(dir.RowsPerStrip || this.height, this.height);
    this.mask = null;
    const lado = this.planar ? 1 : this.spp;
    if ((this.bw * this.bh * lado * Math.max(8, this.bits)) / 8 > BLOQUE_MAX) {
      throw falla(
        'it is saved as one single huge block, which cannot be read in parts. Re-export it from QGIS with the options TILED=YES and COMPRESS=DEFLATE',
        'FORMAT',
      );
    }
  }

  /**
   * Sin comprimir y en una sola franja —o en pocas muy altas— el archivo
   * obligaría a leer la imagen entera para ver una esquina. Como las filas
   * están a distancias fijas, se declara partido en franjas de 64.
   */
  partirFranja(dir) {
    const rps = Math.min(dir.RowsPerStrip || this.height, this.height);
    if (this.compression !== 1 || this.planar || rps <= 64) return;
    const fila = Math.ceil((this.width * this.spp * this.bits) / 8);
    const viejos = dir.StripOffsets;
    const off = [];
    const len = [];
    if (rps % 64 !== 0 && viejos.length > 1) return;
    for (let y = 0; y < this.height; y += 64) {
      const s = Math.floor(y / rps);
      off.push(Number(viejos[s]) + (y - s * rps) * fila);
      len.push(Math.min(64, this.height - y) * fila);
    }
    dir.StripOffsets = off;
    dir.StripByteCounts = len;
    dir.RowsPerStrip = 64;
  }

  /** Un bloque descomprimido: una matriz con las bandas intercaladas, o una por banda. */
  block(bx, by) {
    return this.cache.get(`${this.key}/${bx}/${by}`, async () => {
      const dir = this.image.fileDirectory;
      const porFila = Math.ceil(this.width / this.bw);
      const porColumna = Math.ceil(this.height / this.bh);
      const conteos = this.tiled ? dir.TileByteCounts : dir.StripByteCounts;
      if (!this.decoder) this.decoder = this.getDecoder(dir);
      const decoder = await this.decoder;
      const bandas = [];
      let bytes = 0;
      for (let s = 0; s < (this.planar ? this.spp : 1); s++) {
        const i = s * porFila * porColumna + by * porFila + bx;
        // Bloque vacío (archivo «disperso»): GDAL no lo escribe.
        if (conteos && !Number(conteos[i])) return null;
        const { data } = await this.image.getTileOrStrip(bx, by, s, decoder);
        if (this.bits >= 16 && !this.image.littleEndian && this.compression !== 34887) {
          swapBytes(data, this.bits / 8);
        }
        bandas.push(typed(data, this.format, this.bits));
        bytes += data.byteLength;
      }
      return { bandas, bytes };
    });
  }

  /**
   * Copia a `out` (RGBA) la ventana [x0,x1)×[y0,y1), un píxel de cada `step`.
   */
  async read(x0, y0, x1, y1, step, pintar) {
    const w = Math.ceil((x1 - x0) / step);
    const h = Math.ceil((y1 - y0) / step);
    const out = new Uint8ClampedArray(w * h * 4);
    for (let by = Math.floor(y0 / this.bh); by * this.bh < y1; by++) {
      for (let bx = Math.floor(x0 / this.bw); bx * this.bw < x1; bx++) {
        const b = await this.block(bx, by);
        if (!b) continue;
        const ox = bx * this.bw;
        const oy = by * this.bh;
        const i0 = Math.max(0, Math.ceil((ox - x0) / step));
        const i1 = Math.min(w, Math.ceil((ox + this.bw - x0) / step));
        const j0 = Math.max(0, Math.ceil((oy - y0) / step));
        const j1 = Math.min(h, Math.ceil((oy + this.bh - y0) / step));
        for (let j = j0; j < j1; j++) {
          const fila = (y0 + j * step - oy) * this.bw;
          pintar(b.bandas, fila + x0 + i0 * step - ox, step, i1 - i0, out, (j * w + i0) * 4);
        }
      }
    }
    if (this.mask) {
      const { data: m } = await this.mask.read(x0, y0, x1, y1, step, pintarMascara);
      for (let i = 3; i < out.length; i += 4) if (!m[i]) out[i] = 0;
    }
    return { data: out, w, h };
  }
}

function pintarMascara(bandas, p, step, n, out, o) {
  const d = bandas[0];
  for (let i = 0; i < n; i++, p += step, o += 4) out[o + 3] = d[p] ? 255 : 0;
}

/** Un nivel propio: RGBA crudo dentro de un Blob, leído por filas. */
class RawLevel {
  constructor(blob, { w, h, offset }, key, cache, fullWidth, fullHeight) {
    this.blob = blob;
    this.offset = offset;
    this.key = key;
    this.cache = cache;
    this.width = w;
    this.height = h;
    this.fx = fullWidth / w;
    this.fy = fullHeight / h;
  }

  async read(x0, y0, x1, y1, step) {
    const w = Math.ceil((x1 - x0) / step);
    const h = Math.ceil((y1 - y0) / step);
    const out = new Uint8ClampedArray(w * h * 4);
    const o32 = new Uint32Array(out.buffer);
    const F = 64;
    for (let j = 0; j < h; j++) {
      const y = y0 + j * step;
      const s = Math.floor(y / F);
      const fr = await this.cache.get(`${this.key}/${s}`, async () => {
        const ini = this.offset + s * F * this.width * 4;
        const fin = this.offset + Math.min((s + 1) * F, this.height) * this.width * 4;
        const buf = await this.blob.slice(ini, fin).arrayBuffer();
        return { px: new Uint32Array(buf), bytes: buf.byteLength };
      });
      const base = (y - s * F) * this.width + x0;
      for (let i = 0; i < w; i++) o32[j * w + i] = fr.px[base + i * step];
    }
    return { data: out, w, h };
  }
}

/** Qué hacer con las bandas para que den un color: se decide una vez por archivo. */
function planDeColor(dir, level) {
  const { spp, bits, format } = level;
  const extra = dir.ExtraSamples ? [...dir.ExtraSamples] : [];
  let foto = dir.PhotometricInterpretation;
  if (dir.Compression === 34892) foto = 2;
  let modo;
  if (foto === 3 && dir.ColorMap && spp - extra.length <= 1) modo = 'paleta';
  else if (foto === 6 && spp >= 3) modo = 'ycbcr';
  else if (foto === 5 && spp >= 4) modo = 'cmyk';
  else if (foto === 8) throw falla('its colours are CIELab, which is not supported. Export it as RGB', 'FORMAT');
  // Un multibanda sin declarar RGB: las tres primeras, como hace QGIS.
  else if (spp >= 3 && (foto === 2 || spp - extra.filter((e) => e === 1 || e === 2).length >= 3)) modo = 'rgb';
  else modo = 'gris';
  if (modo === 'ycbcr' && dir.Compression !== 7) {
    const sub = dir.YCbCrSubSampling;
    if (!sub || sub[0] !== 1 || sub[1] !== 1) {
      throw falla('its colours are subsampled YCbCr without JPEG, which is not supported. Export it as RGB', 'FORMAT');
    }
  }
  const nColor = modo === 'cmyk' ? 4 : modo === 'gris' || modo === 'paleta' ? 1 : 3;
  const k = extra.findIndex((e) => e === 1 || e === 2);
  const alfa = k >= 0 && spp - extra.length + k >= nColor ? spp - extra.length + k : -1;
  const texto = typeof dir.GDAL_NODATA === 'string' ? dir.GDAL_NODATA.replace(/\0/g, '').trim() : '';
  let nodata = texto === '' ? null : Number(texto);
  // El texto trae -3.4028234663852886e+38 y el píxel es un float de 32 bits.
  if (nodata !== null && format === 3 && bits <= 32) nodata = Math.fround(nodata);
  return {
    modo,
    nColor,
    alfa,
    premultiplicada: k >= 0 && extra[k] === 1,
    nodata: Number.isNaN(nodata) ? null : nodata,
    invertir: modo === 'gris' && foto === 0,
    // Con más de 8 bits los valores no son colores: se estiran al rango real.
    estirar: bits > 8 || format === 2 || format === 3,
    maxAlfa: format === 3 ? 1 : 2 ** Math.min(bits, 32) - 1,
  };
}

/** La función que convierte una fila de píxeles del archivo en RGBA. */
function hacerPintor(plan, level, dir, rangos) {
  const { modo, nColor, alfa, nodata, invertir, premultiplicada, maxAlfa } = plan;
  const { spp, planar, bits } = level;
  const paso = planar ? 1 : spp;
  const banda = (k) => (planar ? k : 0);
  const pos = (k) => (planar ? 0 : k);
  const mapa = modo === 'paleta' ? dir.ColorMap : null;
  const nMapa = mapa ? mapa.length / 3 : 0;
  // Hay paletas escritas (mal) de 0 a 255 en vez de 0 a 65535.
  const div = mapa && mapa.some((v) => v > 255) ? 257 : 1;
  const escala = plan.estirar
    ? rangos.map(([lo, hi]) => [lo, 255 / (hi - lo || 1)])
    : new Array(4).fill([0, 255 / (2 ** bits - 1)]);
  const color = new Float64Array(4);

  return (bandas, p, step, n, out, o) => {
    for (let i = 0; i < n; i++, p += step, o += 4) {
      const q = p * paso;
      let vacio = nodata !== null;
      let nan = false;
      for (let k = 0; k < nColor; k++) {
        const v = bandas[banda(k)][q + pos(k)];
        color[k] = v;
        if (v !== nodata) vacio = false;
        if (v !== v) nan = true;
      }
      if (vacio || nan) continue; // queda transparente
      let a = 255;
      if (alfa >= 0) {
        a = (bandas[banda(alfa)][q + pos(alfa)] * 255) / maxAlfa;
        if (!(a > 0)) continue;
      }
      let r;
      let g;
      let b;
      if (modo === 'paleta') {
        const c = color[0];
        r = mapa[c] / div;
        g = mapa[c + nMapa] / div;
        b = mapa[c + 2 * nMapa] / div;
      } else if (modo === 'ycbcr') {
        const [y, cb, cr] = [color[0], color[1] - 128, color[2] - 128];
        r = y + 1.402 * cr;
        g = y - 0.344136 * cb - 0.714136 * cr;
        b = y + 1.772 * cb;
      } else {
        r = (color[0] - escala[0][0]) * escala[0][1];
        if (modo === 'gris') {
          if (invertir) r = 255 - r;
          g = r;
          b = r;
        } else {
          g = (color[1] - escala[1][0]) * escala[1][1];
          b = (color[2] - escala[2][0]) * escala[2][1];
          if (modo === 'cmyk') {
            const w = 1 - color[3] * (escala[3][1] / 255);
            r = (255 - r) * w;
            g = (255 - g) * w;
            b = (255 - b) * w;
          }
        }
      }
      if (premultiplicada && a < 255) {
        r = (r * 255) / a;
        g = (g * 255) / a;
        b = (b * 255) / a;
      }
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = a;
    }
  };
}

/** Percentiles 2 y 98 de cada banda, muestreando bloques repartidos. */
async function medirRangos(level, plan) {
  const nx = Math.ceil(level.width / level.bw);
  const ny = Math.ceil(level.height / level.bh);
  const total = nx * ny;
  const cuantos = Math.min(total, 24);
  const vals = Array.from({ length: plan.nColor }, () => []);
  for (let i = 0; i < cuantos; i++) {
    const k = Math.floor(((i + 0.5) * total) / cuantos);
    const [bx, by] = [k % nx, Math.floor(k / nx)];
    const b = await level.block(bx, by);
    if (!b) continue;
    // Solo lo que cae dentro de la imagen: el relleno del borde no es dato.
    const w = Math.min(level.bw, level.width - bx * level.bw);
    const h = Math.min(level.bh, level.height - by * level.bh);
    const salto = Math.max(1, Math.floor((w * h) / 8000));
    for (let j = 0; j < w * h; j += salto) {
      const p = Math.floor(j / w) * level.bw + (j % w);
      for (let c = 0; c < plan.nColor; c++) {
        const v = level.planar ? b.bandas[c][p] : b.bandas[0][p * level.spp + c];
        if (v !== plan.nodata && Number.isFinite(v)) vals[c].push(v);
      }
    }
  }
  return vals.map((a) => {
    if (!a.length) return [0, 1];
    a.sort((x, y) => x - y);
    const lo = a[Math.floor(a.length * 0.02)];
    const hi = a[Math.min(a.length - 1, Math.floor(a.length * 0.98))];
    return hi > lo ? [lo, hi] : [lo, lo + 1];
  });
}

/** Promedia bloques de f×f píxeles; el color pesa según su opacidad. */
function reducir(src, sw, sh, f, dst, dw, dx, dy) {
  for (let y = 0; y * f < sh; y++) {
    for (let x = 0; x * f < sw; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      const ym = Math.min(sh, (y + 1) * f);
      const xm = Math.min(sw, (x + 1) * f);
      for (let v = y * f; v < ym; v++) {
        for (let u = x * f, q = (v * sw + u) * 4; u < xm; u++, q += 4) {
          const w = src[q + 3];
          r += src[q] * w;
          g += src[q + 1] * w;
          b += src[q + 2] * w;
          a += w;
          n++;
        }
      }
      if (!a) continue;
      const o = ((dy + y) * dw + dx + x) * 4;
      dst[o] = r / a;
      dst[o + 1] = g / a;
      dst[o + 2] = b / a;
      dst[o + 3] = a / n;
    }
  }
}

/** Arma las vistas reducidas que al archivo le faltan. */
async function construirVistas(level, pintar, onProgress) {
  const f = Math.max(2, Math.ceil(Math.sqrt((level.width * level.height) / VISTA_PX)));
  const w = Math.ceil(level.width / f);
  const h = Math.ceil(level.height / f);
  let px = new Uint8ClampedArray(w * h * 4);
  // Con reducciones grandes no hace falta leer cada píxel para promediar bien.
  const salto = Math.max(1, Math.floor(f / 4));
  const cw = f * Math.ceil(2048 / f);
  const ch = f * Math.ceil(Math.min(1024, Math.max(256, level.bh)) / f);
  for (let y = 0; y < level.height; y += ch) {
    for (let x = 0; x < level.width; x += cw) {
      const y1 = Math.min(level.height, y + ch);
      const x1 = Math.min(level.width, x + cw);
      if (f % salto === 0) {
        const v = await level.read(x, y, x1, y1, salto, pintar);
        reducir(v.data, v.w, v.h, f / salto, px, w, x / f, y / f);
      } else {
        const v = await level.read(x, y, x1, y1, 1, pintar);
        reducir(v.data, v.w, v.h, f, px, w, x / f, y / f);
      }
    }
    if (onProgress) onProgress(Math.min(1, (y + ch) / level.height));
  }
  const niveles = [{ w, h, offset: 0 }];
  const partes = [px];
  let off = px.length;
  let [aw, ah] = [w, h];
  while (Math.max(aw, ah) > 700) {
    const nw = Math.ceil(aw / 2);
    const nh = Math.ceil(ah / 2);
    const sig = new Uint8ClampedArray(nw * nh * 4);
    reducir(px, aw, ah, 2, sig, nw, 0, 0);
    niveles.push({ w: nw, h: nh, offset: off });
    partes.push(sig);
    off += sig.length;
    [px, aw, ah] = [sig, nw, nh];
  }
  return { levels: niveles, blob: new Blob(partes) };
}

/**
 * Abre un GeoTIFF.
 *
 * @param {Blob} blob
 * @param {object} p
 * @param {object} p.GeoTIFF  geotiff.js, ya pasado por `setupGeoTiffLib`
 * @param {Function} p.proj4
 * @param {number} [p.epsg]  sistema elegido a mano, si el archivo no lo dice
 * @param {object} [p.derived]  lo que devolvió `reader.derived` la vez anterior
 * @param {(fraccion: number) => void} [p.onProgress]
 * @param {BlockCache} [p.cache]  compartida entre mapas; `id` separa los de cada uno
 */
export async function openGeoTiffReader(blob, { GeoTIFF, proj4, epsg, derived, onProgress, cache = new BlockCache(), id = '' }) {
  let tiff;
  let primera;
  try {
    tiff = await GeoTIFF.GeoTIFF.fromSource(blobSource(blob));
    primera = await tiff.getImage(0);
  } catch (err) {
    throw falla(`it is not a readable TIFF (${err.message})`, 'FORMAT');
  }
  const dir = primera.fileDirectory;
  const keys = primera.getGeoKeys();
  const width = primera.getWidth();
  const height = primera.getHeight();

  const t = pixelTransform(dir, keys);
  if (!t) {
    throw falla(
      'it carries no georeference inside. A .tif positioned by a separate .tfw file has to be exported as GeoTIFF from QGIS (Export ▸ Save As…) first',
      'NO_GEOREF',
    );
  }
  const mundo = (col, fila) => [t.a * col + t.b * fila + t.c, t.d * col + t.e * fila + t.f];
  const esquinas = [mundo(0, 0), mundo(width, 0), mundo(width, height), mundo(0, height)];

  let crs = null;
  if (epsg) {
    crs = crsFromEpsg(epsg);
    if (!crs) throw falla(`EPSG:${epsg} is not a coordinate system FieldDraw can place`, 'UNKNOWN_CRS');
  } else {
    crs = crsFromGeoKeys(keys);
    if (!crs) throw falla('it does not say which coordinate system it uses', 'NO_CRS');
  }
  const { toLonLat, fromLonLat } = makeTransform(proj4, crs, mundo(width / 2, height / 2));

  // El contorno, no solo las esquinas: en UTM los bordes son curvos en Mercator.
  let caja = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    for (const [c, f] of [[u * width, 0], [u * width, height], [0, u * height], [width, u * height]]) {
      const [lon, lat] = toLonLat(mundo(c, f));
      caja = [Math.min(caja[0], lon), Math.min(caja[1], lat), Math.max(caja[2], lon), Math.max(caja[3], lat)];
    }
  }
  if (!caja.every(Number.isFinite) || caja[0] < -180.01 || caja[2] > 180.01 || caja[1] < -90.01 || caja[3] > 90.01) {
    throw falla(
      `its coordinates (${esquinas[0].map((v) => Math.round(v)).join(', ')}) do not fit ${crsLabel(crs)}`,
      epsg ? 'BAD_EPSG' : 'FORMAT',
    );
  }
  caja[1] = Math.max(caja[1], -85.051);
  caja[3] = Math.min(caja[3], 85.051);
  const merc = [mercX(caja[0]), mercY(caja[1]), mercX(caja[2]), mercY(caja[3])];

  /* ---- niveles ---- */
  const base = new TiffLevel(primera, `${id}|tif0`, cache, width, height, GeoTIFF.getDecoder);
  if (base.bits >= 16 && !primera.littleEndian && (dir.Predictor || 1) === 2) {
    throw falla('it combines big-endian numbers with a predictor, which is not supported. Re-export it from QGIS', 'FORMAT');
  }
  const niveles = [base];
  const mascaras = [];
  const n = await tiff.getImageCount();
  for (let i = 1; i < n; i++) {
    let img;
    try {
      img = await tiff.getImage(i);
    } catch {
      break;
    }
    const tipo = img.fileDirectory.NewSubfileType || 0;
    // Solo reducciones de ESTA imagen: otra página del TIFF no es una pirámide.
    const proporcion = Math.abs(img.getWidth() / width - img.getHeight() / height);
    if (tipo & 4) mascaras.push(img);
    else if (tipo & 1 && proporcion < 0.02 && img.getSamplesPerPixel() === base.spp) {
      niveles.push(new TiffLevel(img, `${id}|tif${i}`, cache, width, height, GeoTIFF.getDecoder));
    }
  }
  mascaras.forEach((img, i) => {
    const l = niveles.find((x) => x.width === img.getWidth() && x.height === img.getHeight());
    if (l) l.mask = new TiffLevel(img, `${id}|mask${i}`, cache, width, height, GeoTIFF.getDecoder);
  });
  niveles.sort((a, b) => b.width - a.width);
  const menor = niveles[niveles.length - 1];

  const plan = planDeColor(dir, base);
  const guardado = derived && derived.version === 1 ? derived : null;
  const rangos = plan.estirar ? (guardado && guardado.ranges) || (await medirRangos(menor, plan)) : null;
  const pintar = hacerPintor(plan, base, dir, rangos);

  let vistas = guardado && guardado.blob ? guardado : null;
  if (!vistas && menor.width * menor.height > DIRECTO_PX) {
    vistas = await construirVistas(menor, pintar, onProgress);
  }
  if (vistas) {
    for (const l of vistas.levels) niveles.push(new RawLevel(vistas.blob, l, `${id}|raw${l.w}`, cache, width, height));
  }

  /* ---- resolución ---- */
  const c0 = toLonLat(mundo(width / 2, height / 2));
  const c1 = toLonLat(mundo(width / 2 + 1, height / 2));
  const c2 = toLonLat(mundo(width / 2, height / 2 + 1));
  const lado = (p) => Math.hypot(mercX(p[0]) - mercX(c0[0]), mercY(p[1]) - mercY(c0[1]));
  const res = Math.min(lado(c1), lado(c2));
  // −0.1: por un 7 % de detalle no se duplica el número de teselas.
  const maxzoom = Math.max(0, Math.min(22, Math.ceil(Math.log2(MUNDO / TILE_PX / res) - 0.1)));

  /** Una tesela XYZ como RGBA (sin premultiplicar), o null si queda vacía. */
  async function tile(z, x, y) {
    const lado = MUNDO / 2 ** z;
    const tx = -MUNDO / 2 + x * lado;
    const ty = MUNDO / 2 - y * lado;
    const px = lado / TILE_PX;
    // La parte de la tesela que toca el mapa, en píxeles de salida.
    const i0 = Math.max(0, Math.floor((merc[0] - tx) / px));
    const i1 = Math.min(TILE_PX, Math.ceil((merc[2] - tx) / px));
    const j0 = Math.max(0, Math.floor((ty - merc[3]) / px));
    const j1 = Math.min(TILE_PX, Math.ceil((ty - merc[1]) / px));
    if (i1 <= i0 || j1 <= j0) return null;

    // La reproyección exacta en una malla de 33×33; dentro de cada celda,
    // bilineal. El error queda muy por debajo del píxel.
    const N = 32;
    const col = new Float64Array((N + 1) * (N + 1));
    const row = new Float64Array((N + 1) * (N + 1));
    const det = t.a * t.e - t.b * t.d;
    for (let v = 0; v <= N; v++) {
      const lat = latDe(ty - (j0 + ((j1 - j0) * v) / N) * px);
      for (let u = 0; u <= N; u++) {
        const [mx, my] = fromLonLat([lonDe(tx + (i0 + ((i1 - i0) * u) / N) * px), lat]);
        const k = v * (N + 1) + u;
        col[k] = (t.e * (mx - t.c) - t.b * (my - t.f)) / det;
        row[k] = (t.a * (my - t.f) - t.d * (mx - t.c)) / det;
      }
    }

    let minC = Infinity;
    let maxC = -Infinity;
    let minR = Infinity;
    let maxR = -Infinity;
    for (let k = 0; k < col.length; k++) {
      minC = Math.min(minC, col[k]);
      maxC = Math.max(maxC, col[k]);
      minR = Math.min(minR, row[k]);
      maxR = Math.max(maxR, row[k]);
    }
    if (!(maxC > 0 && minC < width && maxR > 0 && minR < height)) return null;

    // Píxeles del original por píxel de salida, medidos en el centro.
    const m = (N / 2) * (N + 1) + N / 2;
    const porU = Math.hypot(col[m + 1] - col[m], row[m + 1] - row[m]) / ((i1 - i0) / N);
    const porV = Math.hypot(col[m + N + 1] - col[m], row[m + N + 1] - row[m]) / ((j1 - j0) / N);
    const razon = Math.max(porU, porV);
    let nivel = niveles[0];
    for (const l of niveles) if (l.fx <= razon * 1.3 && l.fx >= nivel.fx) nivel = l;
    const resto = razon / nivel.fx;
    // Entre un nivel y el siguiente se promedian varias muestras por píxel.
    const muestras = resto < 1.3 ? 1 : Math.min(4, Math.round(resto));
    const step = Math.max(1, Math.floor(resto / 4));

    const x0 = Math.max(0, Math.floor(minC / nivel.fx) - 2);
    const y0 = Math.max(0, Math.floor(minR / nivel.fy) - 2);
    const x1 = Math.min(nivel.width, Math.ceil(maxC / nivel.fx) + 2);
    const y1 = Math.min(nivel.height, Math.ceil(maxR / nivel.fy) + 2);
    if (x1 <= x0 || y1 <= y0) return null;
    const win = await nivel.read(x0, y0, x1, y1, step, pintar);
    const { data, w, h } = win;

    const out = new Uint8ClampedArray(TILE_PX * TILE_PX * 4);
    const sx = 1 / (nivel.fx * step);
    const sy = 1 / (nivel.fy * step);
    let algo = false;
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let peso = 0;
        for (let q = 0; q < muestras * muestras; q++) {
          const du = (i + ((q % muestras) + 0.5) / muestras - i0) * (N / (i1 - i0));
          const dv = (j + (Math.floor(q / muestras) + 0.5) / muestras - j0) * (N / (j1 - j0));
          const cu = Math.min(N - 1, Math.floor(du));
          const cv = Math.min(N - 1, Math.floor(dv));
          const fu = du - cu;
          const fv = dv - cv;
          const k = cv * (N + 1) + cu;
          const c =
            (col[k] * (1 - fu) + col[k + 1] * fu) * (1 - fv) + (col[k + N + 1] * (1 - fu) + col[k + N + 2] * fu) * fv;
          const f =
            (row[k] * (1 - fu) + row[k + 1] * fu) * (1 - fv) + (row[k + N + 1] * (1 - fu) + row[k + N + 2] * fu) * fv;
          if (!(c >= 0 && f >= 0 && c < width && f < height)) {
            peso++;
            continue;
          }
          const wx = c * sx - x0 / step;
          const wy = f * sy - y0 / step;
          if (muestras > 1) {
            const o = (Math.min(h - 1, wy | 0) * w + Math.min(w - 1, wx | 0)) * 4;
            const al = data[o + 3];
            r += data[o] * al;
            g += data[o + 1] * al;
            b += data[o + 2] * al;
            a += al;
            peso++;
          } else {
            const bx = wx - 0.5;
            const by = wy - 0.5;
            const xi = Math.floor(bx);
            const yi = Math.floor(by);
            for (let e = 0; e < 4; e++) {
              const xe = xi + (e & 1);
              const ye = yi + (e >> 1);
              const pw = (e & 1 ? bx - xi : 1 - bx + xi) * (e >> 1 ? by - yi : 1 - by + yi);
              const o = (Math.max(0, Math.min(h - 1, ye)) * w + Math.max(0, Math.min(w - 1, xe))) * 4;
              const al = data[o + 3] * pw;
              r += data[o] * al;
              g += data[o + 1] * al;
              b += data[o + 2] * al;
              a += al;
            }
            peso = 1;
          }
        }
        if (a <= 0) continue;
        algo = true;
        const o = (j * TILE_PX + i) * 4;
        out[o] = r / a;
        out[o + 1] = g / a;
        out[o + 2] = b / a;
        out[o + 3] = a / peso;
      }
    }
    return algo ? out : null;
  }

  return {
    info: {
      width,
      height,
      bounds: caja,
      maxzoom,
      crs: crsLabel(crs),
      /** Una banda con más de 8 bits: probablemente cotas, no un mapa. */
      stretched: plan.estirar && plan.nColor === 1,
    },
    derived: {
      version: 1,
      epsg: epsg || null,
      ranges: rangos,
      levels: vistas ? vistas.levels : [],
      blob: vistas ? vistas.blob : null,
    },
    tile,
  };
}
