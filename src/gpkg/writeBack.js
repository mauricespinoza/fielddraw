/**
 * Guardar en su GeoPackage lo editado en una capa importada.
 *
 * NO se escribe un archivo nuevo: se abre el original y se tocan solo las
 * filas que cambiaron. Es la única forma de que siga siendo el mismo archivo
 * —su CRS, sus tipos de columna, sus estilos, el proyecto de QGIS que lleve
 * dentro, las tablas que la app ni mira— y de que lo no editado quede byte a
 * byte como estaba, sin el viaje de ida y vuelta por EPSG:4326.
 *
 * Los cambios se aplican siempre sobre el original intacto y no sobre lo
 * último que se guardó, así que guardar dos veces da lo mismo que una.
 */

import { layerChanges, fieldsOf, unwrapSingle } from '../layerEdit.js';
import {
  SCHEMA,
  WGS84_WKT,
  loadSql,
  makeReprojector,
  mapCoords,
  quoteId,
  rowsOf,
  tableExists,
} from './index.js';
import { buildRTree } from './rtree.js';
import { decodeGeoPackageBinaryFull, encodeGeoPackageBinaryDims, envelopeOf } from './wkb.js';

const MULTI = { Point: 'MultiPoint', LineString: 'MultiLineString', Polygon: 'MultiPolygon' };

/** La geometría en el tipo que declara la tabla: simple o multiparte. */
export function fitDeclaredType(geometry, declared) {
  const t = String(declared || '').toUpperCase();
  if (t.startsWith('MULTI') && MULTI[geometry.type]) {
    return { type: MULTI[geometry.type], coordinates: [geometry.coordinates] };
  }
  return /^(POINT|LINESTRING|POLYGON)/.test(t) ? unwrapSingle(geometry) : geometry;
}

const flat = (coords) => (typeof coords[0] === 'number' ? [coords] : coords.flatMap(flat));
const keyOf = (c) => `${c[0]},${c[1]}`;
const round7 = (v) => Math.round(v * 1e7) / 1e7;

/**
 * Devuelve las coordenadas editadas al CRS de la tabla.
 *
 * Un vértice que no se movió recupera el suyo original, con toda su precisión
 * y con su cota: reproyectarlo de vuelta lo correría unos nanómetros y le
 * quitaría la Z. Uno nuevo o movido se reproyecta y toma Z y M del vértice
 * original más cercano, que es lo mejor que se sabe sin inventar una cota.
 */
function backToSource(geometry, original, reproject) {
  const dims = original ? original.dims : '';
  const puntos = original ? flat(original.geometry.coordinates) : [];
  const propios = new Map();
  for (const p of puntos) {
    const ll = reproject ? reproject(p) : p;
    propios.set(keyOf(ll), p);
    // Los proyectos guardan 7 decimales: tras reabrir uno, el vértice que
    // nadie movió ya no es idéntico al del archivo.
    const corto = keyOf([round7(ll[0]), round7(ll[1])]);
    if (!propios.has(corto)) propios.set(corto, p);
  }
  let estimados = 0;
  const coordinates = mapCoords(geometry.coordinates, (c) => {
    const igual = propios.get(keyOf(c));
    if (igual) return igual.slice();
    const xy = reproject ? reproject.inverse(c) : [c[0], c[1]];
    if (!dims) return xy;
    let cerca = null;
    let min = Infinity;
    for (const p of puntos) {
      const d = (p[0] - xy[0]) ** 2 + (p[1] - xy[1]) ** 2;
      if (d < min) {
        min = d;
        cerca = p;
      }
    }
    estimados++;
    return [...xy, ...(cerca ? cerca.slice(2) : [])];
  });
  return { geometry: { type: geometry.type, coordinates }, dims, estimados };
}

/** Índice espacial y extensión, a partir de lo que quedó en la tabla. */
function refreshExtent(db, table, geomCol, touched) {
  const rtree = `rtree_${table}_${geomCol}`;
  const conIndice = tableExists(db, `${rtree}_node`);
  const entries = [];
  const stmt = db.prepare(`SELECT rowid, ${quoteId(geomCol)} FROM ${quoteId(table)}`);
  while (stmt.step()) {
    const [key, blob] = stmt.get();
    if (!blob) continue;
    try {
      const g = decodeGeoPackageBinaryFull(blob);
      const box = g && envelopeOf(g.geometry);
      if (box && box.every(Number.isFinite)) entries.push({ key, box });
    } catch {
      // Una geometría que la app no lee tampoco se tocó: se queda sin índice.
      touched.unindexed++;
    }
  }
  stmt.free();

  if (entries.length) {
    const b = [Infinity, -Infinity, Infinity, -Infinity];
    for (const { box } of entries) {
      b[0] = Math.min(b[0], box[0]);
      b[1] = Math.max(b[1], box[1]);
      b[2] = Math.min(b[2], box[2]);
      b[3] = Math.max(b[3], box[3]);
    }
    db.run(`UPDATE gpkg_contents SET min_x=?, max_x=?, min_y=?, max_y=? WHERE table_name=?`, [...b, table]);
  }
  db.run(
    `UPDATE gpkg_contents SET last_change=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE table_name=?`,
    [table],
  );

  if (!conIndice) return;
  const nodo = quoteId(`${rtree}_node`);
  const raiz = rowsOf(db, `SELECT length(data) AS n FROM ${nodo} WHERE nodeno = 1`)[0];
  if (!raiz) return;
  const arbol = buildRTree(entries, raiz.n);
  for (const s of ['node', 'parent', 'rowid']) db.run(`DELETE FROM ${quoteId(`${rtree}_${s}`)}`);
  const insertar = (tabla, filas) => {
    const st = db.prepare(`INSERT INTO ${tabla} VALUES (?, ?)`);
    for (const f of filas) st.run(f);
    st.free();
  };
  insertar(nodo, arbol.nodes.map((n) => [n.no, n.data]));
  insertar(quoteId(`${rtree}_parent`), arbol.parents);
  // Desde SQLite 3.24 `_rowid` puede llevar columnas auxiliares; las de un
  // GeoPackage no las usan.
  insertar(quoteId(`${rtree}_rowid`), arbol.rowids);
}

async function applyLayer(db, layer, warnings) {
  const { table } = layer;
  const gc = rowsOf(
    db,
    `SELECT column_name, geometry_type_name, srs_id FROM gpkg_geometry_columns WHERE table_name = ?`,
    [table],
  )[0];
  if (!gc) throw new Error(`the original file has no table "${table}"`);
  const geomCol = gc.column_name;
  const srsId = Number(gc.srs_id);
  const reproject = await makeReprojector(db, srsId, warnings, table);
  const T = quoteId(table);
  const G = quoteId(geomCol);
  const columnas = rowsOf(db, `PRAGMA table_info(${T})`);
  const claves = new Set(columnas.filter((c) => c.pk > 0).map((c) => c.name));
  const existe = new Set(columnas.map((c) => c.name));

  /*
   * Los disparadores del índice espacial llaman a `ST_*` y a la tabla
   * virtual, que aquí no existen. Se apartan, se rehace el índice al final y
   * se devuelven tal cual. Los demás —los de conteo de GDAL, los propios de
   * quien hizo el archivo— se quedan puestos.
   */
  const apartados = rowsOf(
    db,
    `SELECT name, sql FROM sqlite_master WHERE type='trigger' AND tbl_name = ? COLLATE NOCASE`,
    [table],
  ).filter((t) => /rtree_|\bST_/i.test(t.sql || ''));
  for (const t of apartados) db.run(`DROP TRIGGER ${quoteId(t.name)}`);

  const fila = (id) => rowsOf(db, `SELECT * FROM ${T} WHERE rowid = ?`, [id])[0];
  const leer = (row) => {
    if (!row || !row[geomCol]) return null;
    try {
      return decodeGeoPackageBinaryFull(row[geomCol]);
    } catch {
      return null;
    }
  };
  let estimados = 0;
  const blobDe = (f, original) => {
    const r = backToSource(f.geometry, original, reproject);
    estimados += r.estimados;
    return encodeGeoPackageBinaryDims(fitDeclaredType(r.geometry, gc.geometry_type_name), srsId, r.dims);
  };

  // Las piezas nuevas copian su fila de origen, que puede ser una de las que
  // se van a cambiar o a borrar: se leen todas antes de tocar nada.
  const origenes = new Map();
  for (const f of layer.geojson.features) {
    if (f.isNew && f.from !== undefined && !origenes.has(f.from)) origenes.set(f.from, fila(f.from));
  }

  for (const id of layer.deletedIds || []) db.run(`DELETE FROM ${T} WHERE rowid = ?`, [id]);

  for (const f of layer.geojson.features) {
    if (f.isNew || !f.edited || f.id === undefined) continue;
    const row = fila(f.id);
    if (!row) throw new Error(`row ${f.id} of "${table}" is not in the original file`);
    const cambios = [];
    if (f.edited.g) cambios.push([geomCol, blobDe(f, leer(row))]);
    for (const k of f.edited.p || []) {
      if (existe.has(k) && !claves.has(k)) cambios.push([k, f.properties[k] ?? null]);
    }
    if (!cambios.length) continue;
    db.run(
      `UPDATE ${T} SET ${cambios.map(([k]) => `${quoteId(k)} = ?`).join(', ')} WHERE rowid = ?`,
      [...cambios.map(([, v]) => v), f.id],
    );
  }

  for (const f of layer.geojson.features) {
    if (!f.isNew) continue;
    const base = f.from === undefined ? null : origenes.get(f.from);
    const valores = [[geomCol, blobDe(f, leer(base))]];
    const editadas = new Set((f.edited && f.edited.p) || []);
    for (const c of columnas) {
      const k = c.name;
      if (k === geomCol || claves.has(k)) continue;
      // Lo heredado sale de la fila y no de la capa: ahí los textos ya
      // pasaron por la limpieza de `text.js` y los binarios se perdieron.
      const v = base && !editadas.has(k) ? base[k] : f.properties[k];
      if (v !== undefined && v !== null) valores.push([k, v]);
    }
    db.run(
      `INSERT INTO ${T} (${valores.map(([k]) => quoteId(k)).join(', ')}) VALUES (${valores.map(() => '?').join(', ')})`,
      valores.map(([, v]) => v),
    );
  }

  const touched = { unindexed: 0 };
  refreshExtent(db, table, geomCol, touched);
  for (const t of apartados) db.run(t.sql);

  if (estimados) {
    warnings.push(
      `"${table}" has elevations: ${estimados} moved or new vertex/vertices took theirs from the nearest original one.`,
    );
  }
  if (touched.unindexed) {
    warnings.push(`"${table}": ${touched.unindexed} geometry/geometries this app cannot read were left untouched.`);
  }
}

/**
 * El GeoPackage original con los cambios de sus capas.
 *
 * @param {ArrayBuffer|Uint8Array} original los bytes del archivo importado
 * @param {object[]} layers capas del store que salieron de ese archivo
 * @returns {Promise<{bytes: Uint8Array, warnings: string[]}>}
 */
export async function writeBackToGeoPackage(original, layers) {
  const SQL = await loadSql();
  const db = new SQL.Database(new Uint8Array(original));
  const warnings = [];
  try {
    db.run('BEGIN');
    for (const l of layers) if (layerChanges(l).total) await applyLayer(db, l, warnings);
    db.run('COMMIT');
    return { bytes: db.export(), warnings };
  } finally {
    db.close();
  }
}

/**
 * Un GeoPackage nuevo con una sola capa, para cuando el original no está en
 * este dispositivo (importada con una versión anterior, o llegada dentro de
 * un proyecto). Conserva columnas y elementos; el estilo y el CRS no, y quien
 * llama tiene que decirlo.
 */
export async function buildLayerGeoPackage(layer) {
  const SQL = await loadSql();
  const db = new SQL.Database();
  try {
    db.run(SCHEMA);
    db.run(
      `INSERT INTO gpkg_spatial_ref_sys VALUES
        ('Undefined cartesian SRS', -1, 'NONE', -1, 'undefined', NULL),
        ('Undefined geographic SRS', 0, 'NONE', 0, 'undefined', NULL),
        ('WGS 84 geodetic', 4326, 'EPSG', 4326, ?, NULL)`,
      [WGS84_WKT],
    );
    const table = String(layer.table || layer.label || 'layer');
    const features = layer.geojson.features.filter((f) => f.geometry);
    const tipos = new Set(features.map((f) => f.geometry.type));
    const [unico] = tipos;
    const declarado = tipos.size === 1 ? unico.toUpperCase() : 'GEOMETRY';
    const campos = fieldsOf(layer).filter((c) => !c.pk && !['fid', 'geom'].includes(c.name.toLowerCase()));
    db.run(
      `CREATE TABLE ${quoteId(table)} (fid INTEGER PRIMARY KEY AUTOINCREMENT, geom ${declarado}${campos
        .map((c) => `, ${quoteId(c.name)} ${/^[\w ()]+$/.test(c.type) ? c.type : 'TEXT'}`)
        .join('')})`,
    );
    db.run(
      `INSERT INTO gpkg_contents (table_name, data_type, identifier, srs_id) VALUES (?, 'features', ?, 4326)`,
      [table, String(layer.label || table)],
    );
    db.run(`INSERT INTO gpkg_geometry_columns VALUES (?, 'geom', ?, 4326, 0, 0)`, [table, declarado]);
    const usados = new Set();
    const st = db.prepare(
      `INSERT INTO ${quoteId(table)} VALUES (?, ?${', ?'.repeat(campos.length)})`,
    );
    // Primero las que traen clave: una automática no puede quitarle la suya.
    const conClave = features.filter((f) => Number.isInteger(f.id));
    for (const f of [...conClave, ...features.filter((x) => !Number.isInteger(x.id))]) {
      const fid = Number.isInteger(f.id) && !usados.has(f.id) ? f.id : null;
      if (fid !== null) usados.add(fid);
      st.run([
        fid,
        encodeGeoPackageBinaryDims(f.geometry, 4326),
        ...campos.map((c) => f.properties[c.name] ?? null),
      ]);
    }
    st.free();
    refreshExtent(db, table, 'geom', { unindexed: 0 });
    return db.export();
  } finally {
    db.close();
  }
}
