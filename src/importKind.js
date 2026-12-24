/**
 * Qué es un archivo elegido en Import, mirando lo que lleva dentro.
 *
 * El nombre no basta. En el iPhone un archivo llega de Archivos, de Drive, de
 * un correo o de WhatsApp, y por el camino puede perder la extensión, ganar
 * otra (`carta.gpkg.sqlite`, `carta.gpkg.bin`) o quedar dentro de un `.zip`.
 * Los formatos que abre la app llevan todos una firma en los primeros bytes,
 * así que se decide por ella, y el nombre solo desempata.
 */
import { readZip } from './zip.js';

const HEAD_BYTES = 64 * 1024;

const ext = (name) => {
  const m = /\.([^.\s/\\]+)$/.exec(String(name || '').toLowerCase());
  return m ? m[1] : '';
};

const baseName = (path) => String(path || '').split(/[\\/]/).pop();

/** Un error cuyo mensaje ya está escrito para quien lo va a leer. */
const legible = (message) => Object.assign(new Error(message), { readable: true });

/** GeoPackage y MBTiles son los dos SQLite: los distingue lo que guardan. */
function sqliteKind(text, name) {
  // `application_id`: GPKG desde la 1.2, GP10 y GP11 en las anteriores.
  const appId = text.slice(68, 72);
  if (appId === 'GPKG' || appId === 'GP10' || appId === 'GP11') return 'gpkg';
  if (appId === 'MPBX') return 'mbtiles';
  // Muchos programas no escriben el identificador, pero el esquema va al
  // principio del archivo con los nombres de las tablas a la vista.
  if (text.includes('gpkg_contents')) return 'gpkg';
  if (['gpkg', 'geopackage'].includes(ext(name))) return 'gpkg';
  if (ext(name) === 'mbtiles' || text.includes('tile_column')) return 'mbtiles';
  return 'gpkg';
}

/**
 * @param {Blob & {name?: string}} file
 * @returns {Promise<'gpkg'|'mbtiles'|'pmtiles'|'geotiff'|'qgis'|'zip'>}
 *   Lanza, con el motivo, si está vacío, no se puede leer o no es ninguno.
 */
export async function importKind(file) {
  const name = file.name || '';
  if (/-(wal|shm|journal)$/i.test(name)) {
    throw legible('it is a temporary file QGIS keeps next to an open GeoPackage; choose the .gpkg itself');
  }
  let bytes;
  try {
    bytes = new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer());
  } catch {
    throw legible(
      'the device could not read it; if it is in iCloud or Drive, open the Files app and download it first',
    );
  }
  if (!bytes.length) throw legible('it is empty (0 bytes); if it is in iCloud or Drive, download it first');

  const text = new TextDecoder('latin1').decode(bytes);
  if (text.startsWith('SQLite format 3\0')) return sqliteKind(text, name);
  if (text.startsWith('PMTiles')) return 'pmtiles';
  if (/^(II[\x2a\x2b]\0|MM\0[\x2a\x2b])/.test(text)) return 'geotiff';
  if (text.startsWith('PK\x03\x04')) return 'zip';
  // Un .qml (estilo suelto) empieza igual que un .qgs.
  if (/<qgis[\s>]/.test(text.slice(0, 4096)) && ext(name) !== 'qml') return 'qgis';

  if (['gpkg', 'geopackage', 'mbtiles', 'qgz', 'pmtiles', 'tif', 'tiff', 'gtiff'].includes(ext(name))) {
    throw legible(`its content is not that of a .${ext(name)}: it is damaged or was not fully downloaded`);
  }
  throw legible('it is not a GeoPackage, a QGIS project, an offline map or a GeoTIFF');
}

/** El mismo archivo con la extensión que esperan los lectores de mapas. */
function withExtension(file, valid, wanted) {
  if (valid.includes(ext(file.name))) return file;
  return new File([file], `${file.name || 'map'}.${wanted}`, { type: file.type });
}

/**
 * Reparte lo elegido entre los lectores. Un archivo que no sirve va a
 * `rejected` con su motivo y no estorba a los demás. De un `.zip` salen los
 * GeoPackage y proyectos que lleve dentro.
 *
 * @param {File[]} files
 * @returns {Promise<{gpkgs: File[], projects: File[], maps: File[],
 *                    rejected: {name: string, reason: string}[]}>}
 */
export async function sortImportFiles(files) {
  const out = { gpkgs: [], projects: [], maps: [], rejected: [] };

  const place = async (file, insideZip) => {
    const kind = await importKind(file);
    if (kind === 'gpkg') out.gpkgs.push(file);
    else if (kind === 'qgis') out.projects.push(file);
    else if (kind === 'mbtiles') out.maps.push(withExtension(file, ['mbtiles'], 'mbtiles'));
    else if (kind === 'pmtiles') out.maps.push(withExtension(file, ['pmtiles'], 'pmtiles'));
    else if (kind === 'geotiff') out.maps.push(withExtension(file, ['tif', 'tiff', 'gtiff'], 'tif'));
    else if (ext(file.name) === 'qgz') out.projects.push(file);
    else if (insideZip) throw legible('it is a .zip inside another .zip');
    else await openZip(file);
  };

  const openZip = async (file) => {
    const entries = (await readZip(file)).filter((e) => !/(^|\/)(__MACOSX\/|\._)/.test(e.name));
    const inside = entries.filter((e) => ['gpkg', 'geopackage', 'qgz', 'qgs'].includes(ext(e.name)));
    if (!inside.length) {
      throw legible(
        'the .zip has no GeoPackage inside; a FieldDraw project is opened from Project, and a shapefile is not supported here',
      );
    }
    // Un .qgz al que se le cambió la extensión: dentro lleva solo el .qgs.
    if (inside.every((e) => ext(e.name) === 'qgs')) {
      out.projects.push(file);
      return;
    }
    for (const e of inside) {
      await attempt(baseName(e.name), async () => {
        if (!e.blob) throw legible('this browser cannot decompress it; unzip it in the Files app first');
        await place(new File([e.blob], baseName(e.name)), true);
      });
    }
  };

  const attempt = async (name, fn) => {
    try {
      await fn();
    } catch (err) {
      out.rejected.push({ name: name || 'A file', reason: readableError(err) });
    }
  };

  for (const f of files) await attempt(f.name, () => place(f, false));
  return out;
}

/** Los errores de SQLite y del navegador, dichos para quien está en terreno. */
export function readableError(err) {
  const m = String((err && err.message) || err);
  if (err && err.readable) return m;
  if (/malformed|not a database|disk I\/O|damaged ZIP|central directory/i.test(m)) {
    return `the file is damaged or was not fully copied; copy it again from the original (${m})`;
  }
  if (/out of memory|memory access|allocation failed|Cannot enlarge memory/i.test(m)) {
    return `there is not enough memory on this device to open it (${m})`;
  }
  if (err && (err.name === 'NotReadableError' || err.name === 'NotFoundError')) {
    return 'the device could not read it; if it is in iCloud or Drive, open the Files app and download it first';
  }
  return m;
}
