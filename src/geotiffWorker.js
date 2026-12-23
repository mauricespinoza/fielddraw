/**
 * El Worker que lee los GeoTIFF.
 *
 * Descomprimir y reproyectar una tesela toma decenas de milisegundos, y armar
 * la vista reducida de un mapa grande, varios segundos: en el hilo principal
 * eso sería un lápiz que se traba. Aquí solo llega el `File` y salen píxeles.
 *
 * Mensajes: `{id, op, ...}` → `{id, ok}` | `{id, error}` | `{id, progress}`.
 */

let libs = null;
function loadLibs() {
  if (!libs) {
    libs = (async () => {
      // geotiff.js hereda de `Worker` al cargarse, y en Safari antiguo no
      // existe dentro de otro Worker. No se usa: basta con que haya algo.
      if (typeof self.Worker === 'undefined') self.Worker = class {};
      // Por esto el Worker es clásico y no de módulo: proj4 y geotiff.js son
      // scripts que dejan un objeto global, y un módulo no tiene `this`.
      if (!self.GeoTIFF) importScripts('../vendor/geotiff.js');
      if (!self.proj4) importScripts('../vendor/proj4.js');
      const lector = await import('./geotiffRead.js');
      lector.setupGeoTiffLib(self.GeoTIFF);
      if (!cache) cache = new lector.BlockCache();
      return { open: lector.openGeoTiffReader, GeoTIFF: self.GeoTIFF, proj4: self.proj4 };
    })();
    libs.catch(() => {
      libs = null;
    });
  }
  return libs;
}

let cache = null;
const readers = new Map();
const cancelados = new Set();

async function atender(m) {
  if (m.op === 'open') {
    let l;
    try {
      l = await loadLibs();
    } catch (err) {
      // El archivo no tiene la culpa: ver `transient` en tiles.js.
      throw Object.assign(new Error(`the GeoTIFF reader could not be loaded (${err.message})`), { code: 'LOAD' });
    }
    const reader = await l.open(m.file, {
      GeoTIFF: l.GeoTIFF,
      proj4: l.proj4,
      epsg: m.epsg,
      derived: m.derived,
      cache,
      id: m.key,
      onProgress: (progress) => self.postMessage({ id: m.id, progress }),
    });
    readers.set(m.key, reader);
    return { info: reader.info, derived: reader.derived };
  }
  if (m.op === 'tile') {
    const reader = readers.get(m.key);
    return reader ? reader.tile(m.z, m.x, m.y) : null;
  }
  return null;
}

// De a uno y en orden: dos lecturas a la vez se pelearían por la caché.
let cola = Promise.resolve();
self.onmessage = ({ data: m }) => {
  if (m.op === 'cancel') {
    cancelados.add(m.target);
    return;
  }
  if (m.op === 'close') {
    readers.delete(m.key);
    if (cache) cache.drop(`${m.key}|`);
    return;
  }
  cola = cola.then(async () => {
    // Un respiro para que entren las cancelaciones ya enviadas: al hacer zoom
    // casi todo lo que quedaba en la cola dejó de hacer falta.
    await new Promise((r) => setTimeout(r, 0));
    if (cancelados.delete(m.id)) return;
    try {
      const ok = await atender(m);
      self.postMessage({ id: m.id, ok }, ok instanceof Uint8ClampedArray ? [ok.buffer] : []);
    } catch (err) {
      self.postMessage({ id: m.id, error: { message: String((err && err.message) || err), code: err && err.code } });
    }
    cancelados.delete(m.id);
  });
};
