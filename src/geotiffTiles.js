/**
 * GeoTIFF como mapa offline: el lado de la página.
 *
 * Habla con `geotiffWorker.js` y le presenta a MapLibre un protocolo
 * `geotiff://` igual a los de PMTiles y MBTiles. Por eso un `.tif` hereda sin
 * más todo lo que ya tenía un mapa offline: opacidad, orden, ajustes de
 * imagen, reapertura sin señal y el paquete `.fdproj.zip`.
 */
import maplibregl from 'maplibre-gl';
import { TILE_PX } from './geotiffRead.js';

let worker = null;
let siguiente = 1;
const pendientes = new Map();
/** Lo abierto, para volver a abrirlo si el Worker se cae. */
const abiertos = new Map();
let protocolo = false;

function caido(motivo) {
  const err = Object.assign(new Error(motivo), { code: 'LOAD' });
  if (worker) worker.terminate();
  worker = null;
  for (const p of pendientes.values()) p.reject(err);
  pendientes.clear();
  for (const a of abiertos.values()) a.vivo = null;
}

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./geotiffWorker.js', import.meta.url));
  worker.onmessage = ({ data: m }) => {
    const p = pendientes.get(m.id);
    if (!p) return;
    if (m.progress !== undefined) {
      if (p.onProgress) p.onProgress(m.progress);
      return;
    }
    pendientes.delete(m.id);
    if (m.error) p.reject(Object.assign(new Error(m.error.message), { code: m.error.code }));
    else p.resolve(m.ok);
  };
  worker.onerror = (e) => {
    if (e.preventDefault) e.preventDefault();
    caido(e.message || 'the GeoTIFF reader stopped');
  };
  return worker;
}

function pedir(msg, { onProgress, signal } = {}) {
  return new Promise((resolve, reject) => {
    const id = siguiente++;
    const w = getWorker();
    pendientes.set(id, { resolve, reject, onProgress });
    if (signal) {
      signal.addEventListener('abort', () => {
        if (!pendientes.delete(id)) return;
        w.postMessage({ op: 'cancel', target: id });
        reject(new DOMException('Aborted', 'AbortError'));
      });
    }
    w.postMessage({ ...msg, id });
  });
}

const abrir = (key, a, onProgress) =>
  pedir({ op: 'open', key, file: a.file, epsg: a.epsg, derived: a.derived }, { onProgress });

let vacia = null;
async function leerTesela(key, z, x, y, signal) {
  const a = abiertos.get(key);
  if (!a) throw new Error(`GeoTIFF not open: ${key}`);
  if (!a.vivo) a.vivo = abrir(key, a);
  await a.vivo;
  const px = await pedir({ op: 'tile', key, z, x, y }, { signal });
  if (px) return createImageBitmap(new ImageData(px, TILE_PX, TILE_PX));
  if (!vacia) vacia = new ImageData(1, 1);
  return createImageBitmap(vacia);
}

function registrar() {
  if (protocolo) return;
  protocolo = true;
  maplibregl.addProtocol('geotiff', async (params, abort) => {
    const m = /^geotiff:\/\/([^/]+)\/(\d+)\/(\d+)\/(\d+)/.exec(params.url);
    if (!m) throw new Error(`Invalid geotiff URL: ${params.url}`);
    return { data: await leerTesela(m[1], Number(m[2]), Number(m[3]), Number(m[4]), abort && abort.signal) };
  });
}

export const isGeoTiffName = (name) => /\.(tif|tiff|gtiff)$/i.test(name || '');

/**
 * Abre un `.tif` y devuelve su descriptor de mapa offline.
 *
 * `derived` es lo que se calculó la primera vez (la vista reducida, el rango
 * de valores, el sistema elegido a mano) y vuelve de IndexedDB con el archivo.
 */
export async function openGeoTiff(file, id, { derived, epsg, onProgress } = {}) {
  registrar();
  const a = { file, epsg: epsg || (derived && derived.epsg) || undefined, derived, vivo: null };
  let r;
  try {
    r = await abrir(id, a, onProgress);
  } catch (err) {
    // Si ya se había abierto bien antes, o ni siquiera cargó el lector, la
    // culpa no es del archivo: que no se olvide.
    if (derived || !err.code || err.code === 'LOAD') err.transient = true;
    throw err;
  }
  a.derived = r.derived;
  a.vivo = Promise.resolve();
  abiertos.set(id, a);
  return {
    id,
    label: file.name.replace(/\.g?tiff?$/i, ''),
    protocol: 'geotiff',
    url: `geotiff://${id}/{z}/{x}/{y}`,
    tileKind: 'raster',
    format: 'GeoTIFF',
    minzoom: 0,
    maxzoom: r.info.maxzoom,
    bounds: r.info.bounds,
    vectorLayers: [],
    bytes: file.size,
    crs: r.info.crs,
    pixels: [r.info.width, r.info.height],
    stretched: r.info.stretched,
    derived: r.derived,
  };
}

export function closeGeoTiff(id) {
  if (!abiertos.delete(id)) return;
  if (worker) worker.postMessage({ op: 'close', key: id });
}
