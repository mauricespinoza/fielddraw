/**
 * Editar una capa de GeoPackage EN SU PROPIO FORMATO.
 *
 * Es la otra mitad de `adopt.js`. Adoptar traduce la capa al dibujo y ahí se
 * queda con la simbología de FieldDraw; esto la deja donde está, con su
 * estilo de QGIS, sus columnas y todos sus elementos, y solo cambia lo que se
 * toca.
 *
 * Mientras dura la edición, las herramientas trabajan sobre una lista de
 * TRABAJO: elementos con la misma forma que los del dibujo —id propio en
 * `properties.id` y geometría—, así que nodos, cortar, unir o reshape no
 * tienen que saber de quién es lo que editan. El original va aparte, en
 * `src`, para que un campo `id` o `type` de la tabla no se confunda con los
 * de la app.
 *
 * Qué cambió se anota EN el elemento, y es lo que lee `gpkg/writeBack.js` para
 * tocar solo esas filas del archivo:
 *
 * - `id`      la clave de la fila (rowid); no la trae lo que nació aquí;
 * - `edited`  `{g: true}` si cambió la geometría, `{p: [columnas]}` si cambió
 *             algún atributo;
 * - `from`    de qué fila es copia una pieza nueva (al cortar);
 * - `deletedIds`, en la capa: las filas que se borraron.
 *
 * Funciones puras: ni DOM, ni mapa, ni store.
 */

const SINGLE = { MultiPoint: 'Point', MultiLineString: 'LineString', MultiPolygon: 'Polygon' };

/** Columnas que se toman por clave de fila si la capa no trae su esquema. */
const KEY_NAMES = new Set(['fid', 'ogc_fid', 'ogr_fid']);

let uidSeq = 0;
const newUid = () => `le-${Date.now().toString(36)}-${(uidSeq++).toString(36)}`;

/** ¿Tiene de verdad varias partes? Una Multi* de una sola parte no cuenta. */
export function isMultipart(geometry) {
  return !!geometry && geometry.type in SINGLE;
}

/**
 * Casi todo GeoPackage guarda Multi* aunque cada elemento tenga una parte. Se
 * trabaja con la geometría simple, que es la que entienden las herramientas;
 * al guardar se vuelve a envolver según lo que declare la tabla.
 */
export function unwrapSingle(geometry) {
  if (!geometry || !(geometry.type in SINGLE) || geometry.coordinates.length !== 1) return geometry;
  return { type: SINGLE[geometry.type], coordinates: geometry.coordinates[0] };
}

export function geometryKind(geometry) {
  const t = (geometry && geometry.type) || '';
  if (t.includes('Polygon')) return 'polygon';
  if (t.includes('Line')) return 'line';
  return t.includes('Point') ? 'point' : null;
}

function wrap(src, geometry) {
  const id = newUid();
  return {
    type: 'Feature',
    id,
    properties: { id, kind: geometryKind(geometry) },
    geometry,
    geometry0: geometry,
    src,
  };
}

/** La lista de trabajo de una capa, en el mismo orden que su GeoJSON. */
export function startWorking(layer) {
  return layer.geojson.features.map((f) => wrap(f, unwrapSingle(f.geometry)));
}

/**
 * Las columnas de la capa: `{name, type, pk}`. Las que se importaron antes de
 * guardar el esquema se deducen de los valores.
 */
export function fieldsOf(layer) {
  if (Array.isArray(layer.fields) && layer.fields.length) return layer.fields;
  const tipos = new Map();
  for (const f of layer.geojson.features) {
    for (const [k, v] of Object.entries(f.properties || {})) {
      const antes = tipos.get(k);
      let t = null;
      if (typeof v === 'number') t = Number.isInteger(v) && antes !== 'REAL' ? 'INTEGER' : 'REAL';
      else if (v !== null && v !== undefined) t = 'TEXT';
      if (antes === 'TEXT') continue;
      if (t || !tipos.has(k)) tipos.set(k, t || antes || null);
    }
  }
  return [...tipos].map(([name, type]) => ({
    name,
    type: type || 'TEXT',
    pk: KEY_NAMES.has(name.toLowerCase()),
  }));
}

/** Un elemento recién dibujado: todas las columnas de la capa, vacías. */
export function newWorking(geometry, fields) {
  const properties = {};
  for (const c of fields) properties[c.name] = null;
  return wrap({ type: 'Feature', properties, geometry, isNew: true }, geometry);
}

/**
 * Una pieza de otro elemento (cortar, unir, separar partes): hereda sus
 * atributos pero no su fila. `parent` dice de cuál, para que `inheritRows`
 * pueda darle a una de ellas la fila original.
 */
export function deriveWorking(source, geometry, fields) {
  const { id: rowId, from, ...resto } = source.src;
  const properties = { ...source.src.properties };
  for (const c of fields) if (c.pk) properties[c.name] = null;
  const src = { ...resto, properties, geometry, isNew: true };
  const origen = rowId ?? from;
  if (origen !== undefined) src.from = origen;
  return { ...wrap(src, geometry), parent: source.properties.id };
}

/**
 * Al partir un elemento, la primera pieza SIGUE SIENDO la fila original —así
 * lo hace QGIS— y las demás son nuevas. Sin esto, cortar borraría la fila y
 * con ella su `fid`, que puede estar citado desde otra tabla.
 */
export function inheritRows(removed, added) {
  const libres = new Map(removed.map((f) => [f.properties.id, f]));
  return added.map((a) => {
    const padre = libres.get(a.parent);
    if (!padre) return a;
    libres.delete(a.parent);
    return { ...a, geometry0: null, src: padre.src };
  });
}

/** Parte un elemento multiparte en uno por parte. */
export function explodeWorking(f, fields) {
  if (!isMultipart(f.geometry)) return [f];
  const type = SINGLE[f.geometry.type];
  const piezas = f.geometry.coordinates.map((coordinates) =>
    deriveWorking(f, { type, coordinates }, fields),
  );
  return inheritRows([f], piezas);
}

/** Cambia atributos de unos elementos, anotando qué columnas. */
export function patchAttributes(working, ids, patch) {
  return working.map((f) => {
    if (!ids.has(f.properties.id)) return f;
    const antes = f.src.properties || {};
    const cambian = Object.keys(patch).filter((k) => (antes[k] ?? null) !== patch[k]);
    if (!cambian.length) return f;
    const edited = f.src.edited || {};
    return {
      ...f,
      src: {
        ...f.src,
        properties: { ...antes, ...patch },
        edited: { ...edited, p: [...new Set([...(edited.p || []), ...cambian])] },
      },
    };
  });
}

function toFeature(f) {
  if (f.geometry === f.geometry0) return f.src;
  return { ...f.src, geometry: f.geometry, edited: { ...f.src.edited, g: true } };
}

/**
 * La capa con lo que hay ahora en la lista de trabajo. `base` es la capa al
 * empezar a editar: comparando con ella se sabe qué filas se borraron.
 */
export function commitWorking(layer, base, working) {
  const features = working.map(toFeature);
  const quedan = new Set(features.map((f) => f.id).filter((id) => id !== undefined));
  const borradas = base.geojson.features
    .map((f) => f.id)
    .filter((id) => id !== undefined && !quedan.has(id));
  return {
    ...layer,
    geojson: { ...layer.geojson, features },
    deletedIds: [...new Set([...(base.deletedIds || []), ...borradas])],
  };
}

/** ¿Muestran dos capas la misma tabla del mismo archivo importado? */
export const sameSource = (a, b) => !!a.sourceKey && a.sourceKey === b.sourceKey && a.table === b.table;

/** Cuánto se ha editado una capa respecto de su archivo. */
export function layerChanges(layer) {
  let changed = 0;
  let added = 0;
  for (const f of layer.geojson.features) {
    if (f.isNew) added++;
    else if (f.edited) changed++;
  }
  const deleted = (layer.deletedIds || []).length;
  return { changed, added, deleted, total: changed + added + deleted };
}

/* ---------- valores ---------- */

/** Familia de un tipo declarado de SQLite / GeoPackage. */
export function fieldFamily(type) {
  const t = String(type || '').toUpperCase();
  if (t.startsWith('BOOL')) return 'boolean';
  if (t.includes('INT')) return 'integer';
  if (/REAL|FLOA|DOUB|NUMERIC|DECIMAL/.test(t)) return 'real';
  if (t.includes('BLOB')) return 'binary';
  if (t === 'DATE') return 'date';
  return 'text';
}

/**
 * Lo escrito en un campo, como valor de su columna. Vacío es NULL.
 * @returns {{value: *}|{error: string}}
 */
export function parseFieldValue(raw, type) {
  const s = String(raw ?? '');
  const t = s.trim();
  if (t === '') return { value: null };
  const familia = fieldFamily(type);
  if (familia === 'integer' || familia === 'boolean') {
    return /^[+-]?\d+$/.test(t) && Number.isSafeInteger(Number(t))
      ? { value: Number(t) }
      : { error: 'a whole number' };
  }
  if (familia === 'real') {
    // La coma decimal es la del teclado en castellano.
    const n = Number(t.replace(',', '.'));
    return Number.isFinite(n) ? { value: n } : { error: 'a number' };
  }
  if (familia === 'date') {
    return /^\d{4}-\d{2}-\d{2}$/.test(t) ? { value: t } : { error: 'a date (YYYY-MM-DD)' };
  }
  const max = /^TEXT\s*\((\d+)\)/i.exec(String(type || ''));
  if (max && s.length > Number(max[1])) return { error: `at most ${max[1]} characters` };
  return { value: s };
}

/** Los valores que ya usa una columna, de más a menos repetidos. */
export function distinctValues(layer, name, limit = 40) {
  const n = new Map();
  for (const f of layer.geojson.features) {
    const v = f.properties && f.properties[name];
    if (v === null || v === undefined || v === '' || String(v).length > 80) continue;
    n.set(v, (n.get(v) || 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([v]) => v);
}
