import { loadVendorScript, vendorUrl } from '../vendorPaths.js';
import {
  HORIZONTAL_DIP_MAX,
  STRABO_SOURCE,
  FAULT_LINE_KIND,
  FAULT_SENSE_BY_ID,
  STRUCTURE_TYPES,
  STRUCTURE_TYPE_BY_ID,
  VERTICAL_DIP_MIN,
} from '../symbology.js';
import { LINE_KIND_BY_STRUCTURE, formatStrikeDip, formatTrendPlunge } from '../structure.js';
import {
  CONTROL_POINT_COLUMNS,
  CONTROL_POINT_ICON_BY_ID,
  CONTROL_POINT_NO_UNIT_COLOR,
  controlPointValues,
  defaultControlPointStyle,
  isControlPoint,
  labelColumnFor,
} from '../controlPoints.js';
import { datumWithoutShift, shiftFor, withShift } from './datum.js';
import { attributeValue, blobAsText } from './text.js';
import { decodeGeoPackageBinary, encodeGeoPackageBinary, envelopeOf } from './wkb.js';
import { parseLayerStyleNode, parseQML } from './qgisStyle.js';
import { flattenTree, parseQgisProject, projectTextFrom } from './qgisProject.js';
import {
  buildControlPointQML,
  buildControlPointSLD,
  buildLineQML,
  buildLineSLD,
  buildPointQML,
  buildPointSLD,
  buildPolygonQML,
  buildPolygonSLD,
  comboLabel,
} from './qml.js';

let sqlPromise = null;
/**
 * sql.js pesa ~1,5 MB de wasm: se carga solo cuando de verdad se usa.
 *
 * Va por <script> contra el build oficial y no por esm.sh: al convertirlo a
 * ESM, esm.sh le inyecta polyfills de Node (unenv) y el runtime de emscripten
 * intenta leer el .wasm con `fs.readFileSync`, que en el navegador revienta.
 *
 * Ahora sale de `vendor/`, no del CDN: sin eso, importar un GeoPackage en
 * terreno —sin señal— fallaría aunque la app hubiera abierto perfectamente.
 */
export function loadSql() {
  if (!sqlPromise) {
    sqlPromise = (async () => {
      if (!globalThis.initSqlJs) await loadVendorScript('sql-wasm.js');
      if (!globalThis.initSqlJs) throw new Error('sql.js did not load');
      // El .wasm va al lado del .js, así que `locateFile` apunta a vendor/.
      return globalThis.initSqlJs({ locateFile: (f) => vendorUrl(f) });
    })();
    // Si el wasm no llegó (sin señal y sin caché), el próximo intento vuelve a
    // probar en vez de devolver para siempre la misma promesa rechazada.
    sqlPromise.catch(() => {
      sqlPromise = null;
    });
  }
  return sqlPromise;
}

let proj4Promise = null;
function loadProj4() {
  if (!proj4Promise) {
    proj4Promise = loadVendorScript('proj4.js').then(() => {
      if (!globalThis.proj4) throw new Error('proj4 did not load');
      return globalThis.proj4;
    });
    proj4Promise.catch(() => {
      proj4Promise = null;
    });
  }
  return proj4Promise;
}

export const WGS84_WKT =
  'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563,AUTHORITY["EPSG","7030"]],AUTHORITY["EPSG","6326"]],PRIMEM["Greenwich",0,AUTHORITY["EPSG","8901"]],UNIT["degree",0.0174532925199433,AUTHORITY["EPSG","9122"]],AUTHORITY["EPSG","4326"]]';

/* ============================================================== EXPORTAR */

export const SCHEMA = `
PRAGMA application_id = 1196444487;
PRAGMA user_version = 10300;

CREATE TABLE gpkg_spatial_ref_sys (
  srs_name TEXT NOT NULL,
  srs_id INTEGER NOT NULL PRIMARY KEY,
  organization TEXT NOT NULL,
  organization_coordsys_id INTEGER NOT NULL,
  definition TEXT NOT NULL,
  description TEXT
);

CREATE TABLE gpkg_contents (
  table_name TEXT NOT NULL PRIMARY KEY,
  data_type TEXT NOT NULL,
  identifier TEXT UNIQUE,
  description TEXT DEFAULT '',
  last_change DATETIME NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  min_x DOUBLE, min_y DOUBLE, max_x DOUBLE, max_y DOUBLE,
  srs_id INTEGER,
  CONSTRAINT fk_gc_r_srs_id FOREIGN KEY (srs_id) REFERENCES gpkg_spatial_ref_sys(srs_id)
);

CREATE TABLE gpkg_geometry_columns (
  table_name TEXT NOT NULL,
  column_name TEXT NOT NULL,
  geometry_type_name TEXT NOT NULL,
  srs_id INTEGER NOT NULL,
  z TINYINT NOT NULL,
  m TINYINT NOT NULL,
  CONSTRAINT pk_geom_cols PRIMARY KEY (table_name, column_name),
  CONSTRAINT uk_gc_table_name UNIQUE (table_name),
  CONSTRAINT fk_gc_tn FOREIGN KEY (table_name) REFERENCES gpkg_contents(table_name),
  CONSTRAINT fk_gc_srs FOREIGN KEY (srs_id) REFERENCES gpkg_spatial_ref_sys (srs_id)
);

CREATE TABLE layer_styles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  f_table_catalog TEXT,
  f_table_schema TEXT,
  f_table_name TEXT,
  f_geometry_column TEXT,
  styleName TEXT,
  styleQML TEXT,
  styleSLD TEXT,
  useAsDefault BOOLEAN,
  description TEXT,
  owner TEXT,
  ui TEXT,
  update_time DATETIME DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE geol_lines (
  fid INTEGER PRIMARY KEY AUTOINCREMENT,
  geom LINESTRING,
  type TEXT,
  certainty TEXT,
  label TEXT,
  note TEXT,
  -- Cómo se obtuvo la línea, y a partir de qué. Una traza proyectada desde un
  -- manteo sobre el DEM (ver planeTrace.js) se dibuja igual que un contacto
  -- caminado, y en la carta acabada son indistinguibles; aquí no. Vacío en
  -- todo lo digitalizado a mano, que es la inmensa mayoría.
  method TEXT,
  source TEXT,
  -- Tipo de falla legible (Thrust, Normal, Dextral, Sinistral,
  -- Undifferentiated), vacío en lo que no es falla. Repite lo que dice
  -- la columna type para quien filtra la tabla en QGIS sin conocer los ids.
  fault_type TEXT,
  created_at TEXT
);

CREATE TABLE geol_polygons (
  fid INTEGER PRIMARY KEY AUTOINCREMENT,
  geom POLYGON,
  type TEXT,
  unit TEXT,
  code TEXT,
  certainty TEXT,
  label TEXT,
  note TEXT,
  created_at TEXT
);

CREATE TABLE geol_control_points (
  fid INTEGER PRIMARY KEY AUTOINCREMENT,
  geom POINT,
  -- El nombre del punto -la estación, el afloramiento- y no el de la muestra:
  -- un punto sin muestra sigue necesitando cómo llamarse. Es el name con el
  -- que StraboSpot lista sus spots.
  name TEXT,
  -- El código de la muestra, que en StraboSpot es su "Sample Specific ID/Name".
  sample_id TEXT,
  -- Fecha y hora de toma, en la hora local del equipo que la tomó. La columna
  -- created_at de más abajo lleva la misma marca en ISO/UTC: esta es para
  -- leerla, aquella para compararla entre husos.
  date TEXT,
  unit TEXT,
  code TEXT,
  purpose TEXT,
  sample_description TEXT,
  note TEXT,
  altitude REAL,
  source TEXT,
  created_at TEXT
);

CREATE TABLE geol_points (
  fid INTEGER PRIMARY KEY AUTOINCREMENT,
  geom POINT,
  type TEXT,
  strike REAL,
  dip REAL,
  dip_dir REAL,
  overturned INTEGER,
  method TEXT,
  strike_sd REAL,
  dip_sd REAL,
  rms_m REAL,
  n_points INTEGER,
  base_m REAL,
  spread_m REAL,
  -- Dispersión angular del polo entre las muestras del método Device, en
  -- grados. Estaba en el INSERT y no en el esquema —el mismo olvido que ya
  -- había pasado con unit/code— y eso rompía la exportación ENTERA: sqlite
  -- rechaza la sentencia al prepararla, aunque no haya ni una medida que
  -- escribir, así que no salía ningún GeoPackage.
  pole_sd REAL,
  dem_source TEXT,
  -- La unidad en la que se tomó la medida, igual que en los polígonos. Estaban
  -- en el INSERT pero no en el esquema, así que exportar un GeoPackage con
  -- cualquier medida fallaba entero con «table geol_points has no column
  -- named unit».
  unit TEXT,
  code TEXT,
  label TEXT,
  note TEXT,
  -- Cinemática de un plano de falla medido (Normal, Inverse, Left-lateral,
  -- Right-lateral); vacío en las demás superficies.
  fault_sense TEXT,
  -- Plano + línea: la estría de una falla o la lineación L1 sobre S1, como
  -- trend/plunge de la línea y su rake (desde el rumbo RHR) dentro del plano.
  line_type TEXT,
  line_trend REAL,
  line_plunge REAL,
  rake REAL,
  -- Cómo se midió la línea: 'rake' (el rake es el dato y trend/plunge se
  -- calcularon de él), 'trend' (al revés) o 'edge' (canto del teléfono).
  -- Trend, plunge y rake se escriben SIEMPRE los tres.
  line_input TEXT,
  -- Calidad del dato 1-5, la misma escala de StraboSpot.
  quality INTEGER,
  -- La capa de medidas propia en la que está; vacío en la de siempre.
  layer TEXT,
  created_at TEXT
);
`;

/**
 * Procedencia de una traza proyectada, en una sola frase legible.
 *
 * Va en texto y no en seis columnas más porque quien la lee está en QGIS
 * mirando la tabla de atributos y necesita saber una cosa: esta línea no se
 * caminó, salió de este manteo sobre este modelo y llega hasta aquí. Los
 * números sueltos ya viajan enteros dentro del proyecto `.fdproj.json`.
 */
export function traceProvenance(p) {
  if (!p) return null;
  /*
   * Lo adoptado de StraboSpot tampoco se caminó aquí, y la columna que
   * contesta «de dónde salió esta línea» es justamente esta. En la app se
   * distingue por el color único; abierto en QGIS, el color se pierde y solo
   * queda lo que diga la tabla.
   */
  if (p.source === STRABO_SOURCE) {
    return 'Imported from StraboSpot — mapped by someone else, not walked here';
  }
  if (p.method !== 'dem-trace') return null;
  const rumbo = String(Math.round(Number(p.traceStrike) || 0)).padStart(3, '0');
  const manteo = Math.round(Number(p.traceDip) || 0);
  const dem = p.demSource === 'opentopo' ? 'OpenTopography' : 'AWS Terrain Tiles';
  const km = (Number(p.traceKm) || 0).toFixed(2);
  return `Projected from ${rumbo}/${manteo} over ${km} km on ${dem} — not walked`;
}

function combosPresent(features, units) {
  const seen = new Map();
  for (const f of features) {
    const key = `${f.properties.type}|${f.properties.certainty}`;
    if (seen.has(key)) continue;
    // Para polígonos la leyenda usa el nombre de la unidad del usuario.
    const unit = units && units.find((u) => u.id === f.properties.type);
    const base = unit
      ? `${unit.name}${unit.code ? ` (${unit.code})` : ''}`
      : comboLabel(f.properties.type, f.properties.certainty);
    seen.set(key, { type: f.properties.type, certainty: f.properties.certainty, label: base });
  }
  return [...seen.values()];
}

function bboxOfFeatures(features) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const f of features) {
    const [a, b, c, d] = envelopeOf(f.geometry); // minX, maxX, minY, maxY
    if (a < minX) minX = a;
    if (b > maxX) maxX = b;
    if (c < minY) minY = c;
    if (d > maxY) maxY = d;
  }
  return features.length ? [minX, minY, maxX, maxY] : [null, null, null, null];
}

/**
 * Las unidades que de verdad aparecen entre los puntos de control, con su
 * color. Se resuelven por NOMBRE porque es lo que va en la tabla, y el color
 * sale del catálogo vigente: si el nombre ya no está en él —el punto viene de
 * un proyecto viejo, o de un tag de StraboSpot que nadie creó aquí— la unidad
 * se conserva igual, en gris, en vez de perderla.
 */
export function controlPointUnits(points, units) {
  const porNombre = new Map((units || []).filter((u) => u && u.name).map((u) => [u.name, u]));
  const vistas = new Map();
  for (const f of points) {
    const nombre = f.properties.unit;
    if (!nombre || vistas.has(nombre)) continue;
    const u = porNombre.get(nombre);
    vistas.set(nombre, {
      value: nombre,
      label: u && u.code ? `${nombre} (${u.code})` : nombre,
      color: (u && u.color) || CONTROL_POINT_NO_UNIT_COLOR,
    });
  }
  return [...vistas.values()];
}

/**
 * Genera un GeoPackage válido con las dos tablas de features y, sobre todo,
 * la tabla `layer_styles`: gracias a ella QGIS abre el archivo con la
 * simbología ya puesta, sin que el geólogo tenga que aplicar nada.
 */
export async function exportGeoPackage(features, units, ornaments, controlPointStyle) {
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

    const lines = features.filter((f) => f.geometry.type === 'LineString');
    const polys = features.filter((f) => f.geometry.type === 'Polygon');
    // Solo los puntos que SON una medida: cualquier otro punto que hubiera
    // llegado por un GeoJSON ajeno no tiene rumbo que exportar.
    const points = features.filter(
      (f) => f.geometry.type === 'Point' && f.properties.geomKind === 'measurement',
    );

    const controlPoints = features.filter((f) => f.geometry.type === 'Point' && isControlPoint(f));
    const cpStyle = controlPointStyle || defaultControlPointStyle();
    // El rótulo de QGIS es una COLUMNA de la tabla, no una propiedad del
    // elemento: es el mismo campo con el otro nombre.
    const cpLabelColumn = labelColumnFor(cpStyle.labelField);
    const cpUnidades = controlPointUnits(controlPoints, units);
    const cpIcon = CONTROL_POINT_ICON_BY_ID.get(cpStyle.icon) || CONTROL_POINT_ICON_BY_ID.get('circle');

    // Tipos de superficie realmente presentes, para que la leyenda de QGIS no
    // traiga categorías vacías.
    const tiposMedidos = STRUCTURE_TYPES.filter((t) => points.some((p) => p.properties.type === t.id));

    const tables = [
      {
        name: 'geol_lines',
        geomType: 'LINESTRING',
        rows: lines,
        columns: ['type', 'certainty', 'label', 'note', 'method', 'source', 'fault_type', 'created_at'],
        valuesOf: (p) => [
          p.type,
          p.certainty,
          comboLabel(p.type, p.certainty),
          p.note || null,
          p.method || null,
          traceProvenance(p),
          FAULT_LINE_KIND[p.type] || null,
        ],
        qml: buildLineQML(combosPresent(lines), ornaments),
        sld: buildLineSLD(combosPresent(lines), ornaments),
        identifier: 'Contactos, fallas, pliegues y diques',
      },
      {
        name: 'geol_polygons',
        geomType: 'POLYGON',
        rows: polys,
        columns: ['type', 'unit', 'code', 'certainty', 'label', 'note', 'created_at'],
        valuesOf: (p) => [
          p.type,
          p.unit || '',
          p.code || '',
          p.certainty,
          [p.unit || '', p.code ? `(${p.code})` : ''].filter(Boolean).join(' ') ||
            comboLabel(p.type, p.certainty),
          p.note || null,
        ],
        qml: buildPolygonQML(combosPresent(polys, units), units),
        sld: buildPolygonSLD(combosPresent(polys, units)),
        identifier: 'Unidades de mapa',
      },
      {
        name: 'geol_points',
        geomType: 'POINT',
        rows: points,
        columns: [
          'type', 'strike', 'dip', 'dip_dir', 'overturned', 'method',
          'strike_sd', 'dip_sd', 'rms_m', 'n_points', 'base_m', 'spread_m',
          'pole_sd', 'dem_source', 'unit', 'code', 'label', 'note', 'fault_sense',
          'line_type', 'line_trend', 'line_plunge', 'rake', 'line_input', 'quality', 'layer', 'created_at',
        ],
        /*
         * Los campos de calidad se exportan junto al dato y no solo se muestran
         * en la app: un manteo calculado sobre un DEM sin su incertidumbre al
         * lado termina citado como si fuera de brújula, y en QGIS ya no queda
         * forma de saber cuál era cuál.
         */
        valuesOf: (p) => [
          p.type,
          p.strike ?? null,
          p.dip ?? null,
          p.dipAzimuth ?? null,
          p.overturned ? 1 : 0,
          p.method || 'manual',
          p.strikeSd ?? null,
          p.dipSd ?? null,
          p.rms ?? null,
          p.n ?? null,
          p.baseline ?? null,
          p.minorSpread ?? null,
          // Dispersión angular del polo entre las muestras del método Device,
          // en grados. `spread_m` de al lado son METROS y es otra cosa —la
          // geometría de la base de un ajuste sobre el DEM—, de ahí que no
          // compartan columna por mucho que ambas se llamen dispersión.
          p.poleSpread ?? null,
          p.demSource || null,
          p.unit || '',
          p.code || '',
          // El sentido de un plano de falla va también en el rótulo, que es lo
          // que QGIS escribe junto al símbolo; su columna es `fault_sense`.
          `${STRUCTURE_TYPE_BY_ID.get(p.type)?.label || p.type}${
            p.type === 'fault-plane' && FAULT_SENSE_BY_ID.has(p.faultSense)
              ? ` (${FAULT_SENSE_BY_ID.get(p.faultSense).label.toLowerCase()})`
              : ''
          } ${formatStrikeDip(p.strike, p.dip)}${
            Number.isFinite(p.lineTrend)
              ? ` · ${LINE_KIND_BY_STRUCTURE[p.type]?.label || 'line'} ${formatTrendPlunge(p.lineTrend, p.linePlunge)}${
                Number.isFinite(p.rake) ? ` (rake ${Math.round(p.rake)}°)` : ''
              }`
              : ''
          }`,
          p.note || null,
          p.type === 'fault-plane' && FAULT_SENSE_BY_ID.has(p.faultSense)
            ? FAULT_SENSE_BY_ID.get(p.faultSense).label
            : null,
          Number.isFinite(p.lineTrend) ? LINE_KIND_BY_STRUCTURE[p.type]?.id ?? null : null,
          Number.isFinite(p.lineTrend) ? p.lineTrend : null,
          Number.isFinite(p.linePlunge) ? p.linePlunge : null,
          Number.isFinite(p.rake) ? p.rake : null,
          Number.isFinite(p.lineTrend) ? p.lineInput || 'trend' : null,
          Number.isFinite(p.quality) ? p.quality : null,
          p.dipLayerName || null,
        ],
        qml: buildPointQML(tiposMedidos, {
          horizontalMax: HORIZONTAL_DIP_MAX,
          verticalMin: VERTICAL_DIP_MIN,
        }),
        sld: buildPointSLD(tiposMedidos),
        identifier: 'Medidas de rumbo y manteo',
      },
      {
        name: 'geol_control_points',
        geomType: 'POINT',
        rows: controlPoints,
        columns: [...CONTROL_POINT_COLUMNS.map((c) => c.gpkg), 'created_at'],
        valuesOf: (p) => controlPointValues(p),
        qml: buildControlPointQML(
          cpUnidades,
          cpLabelColumn,
          CONTROL_POINT_NO_UNIT_COLOR,
          cpIcon.qgis,
        ),
        sld: buildControlPointSLD(cpUnidades, cpIcon.sld),
        identifier: 'Puntos de control y muestras',
      },
    ];

    for (const t of tables) {
      const [minX, minY, maxX, maxY] = bboxOfFeatures(t.rows);
      db.run(
        `INSERT INTO gpkg_contents (table_name, data_type, identifier, description, min_x, min_y, max_x, max_y, srs_id)
         VALUES (?, 'features', ?, '', ?, ?, ?, ?, 4326)`,
        [t.name, t.identifier, minX, minY, maxX, maxY],
      );
      db.run(
        `INSERT INTO gpkg_geometry_columns VALUES (?, 'geom', ?, 4326, 0, 0)`,
        [t.name, t.geomType],
      );

      const marcadores = t.columns.map(() => '?').join(', ');
      const stmt = db.prepare(
        `INSERT INTO ${t.name} (geom, ${t.columns.join(', ')}) VALUES (?, ${marcadores})`,
      );
      for (const f of t.rows) {
        const p = f.properties;
        const created = new Date(p.createdAt || Date.now()).toISOString();
        stmt.run([encodeGeoPackageBinary(f.geometry, 4326), ...t.valuesOf(p), created]);
      }
      stmt.free();

      // Una tabla vacía no lleva estilo: un QML sin reglas no describe nada y
      // al releerlo el importador avisaría de que no pudo interpretarlo.
      if (t.rows.length === 0) continue;

      db.run(
        `INSERT INTO layer_styles
           (f_table_catalog, f_table_schema, f_table_name, f_geometry_column,
            styleName, styleQML, styleSLD, useAsDefault, description, owner, ui)
         VALUES ('', '', ?, 'geom', 'FieldDraw', ?, ?, 1, 'Generado por FieldDraw', '', NULL)`,
        [t.name, t.qml, t.sld],
      );
    }

    return db.export();
  } finally {
    db.close();
  }
}

/* ============================================================== IMPORTAR */

export function rowsOf(db, sql, params) {
  const out = [];
  const stmt = db.prepare(sql);
  if (params) stmt.bind(params);
  while (stmt.step()) out.push(stmt.getAsObject());
  stmt.free();
  return out;
}

export function tableExists(db, name) {
  return rowsOf(db, `SELECT name FROM sqlite_master WHERE type='table' AND name=?`, [name]).length > 0;
}

function geomKindOf(typeName) {
  const t = String(typeName || '').toUpperCase();
  if (t.includes('POLYGON')) return 'polygon';
  if (t.includes('LINE')) return 'line';
  if (t.includes('POINT')) return 'point';
  return null;
}

function kindFromGeometry(g) {
  if (!g) return null;
  if (g.type.includes('Polygon')) return 'polygon';
  if (g.type.includes('LineString')) return 'line';
  if (g.type.includes('Point')) return 'point';
  return null;
}

/**
 * Definición del CRS: la WKT1 de `definition` o, si viene vacía o como
 * «undefined» (QGIS con CRS sin equivalente WKT1, p. ej. OGC:CRS84h), la WKT2
 * de la extensión `definition_12_063`.
 */
function srsDefinition(db, srsId) {
  const row = rowsOf(db, `SELECT * FROM gpkg_spatial_ref_sys WHERE srs_id = ?`, [srsId])[0] || {};
  const usable = (d) => typeof d === 'string' && d.trim() && d.trim().toLowerCase() !== 'undefined';
  if (usable(row.definition)) return row.definition.trim();
  if (usable(row.definition_12_063)) return row.definition_12_063.trim();
  return '';
}

/**
 * ¿Es WGS 84 en grados? Entonces no hay nada que reproyectar: en un
 * GeoPackage x es siempre la longitud, sea cual sea el orden de ejes que
 * declare el CRS. Cubre EPSG:4326 escrito a mano y variantes 3D como OGC:CRS84h.
 */
function isWgs84Geographic(def) {
  const t = def.toUpperCase();
  if (!/^(GEOGCS|GEOGCRS|GEODCRS|GEOGRAPHICCRS)\[/.test(t)) return false;
  // Solo el nombre del datum: un PSAD56 con sus parámetros dice «TOWGS84».
  const [, datum = ''] = /\b(?:DATUM|ENSEMBLE)\s*\[\s*"([^"]*)"/.exec(t) || [];
  return /WGS[ _]?(19)?84|WORLD GEODETIC SYSTEM 1984/.test(datum);
}

/**
 * El centro de una tabla en su propio sistema, según `gpkg_contents`. Al
 * importar y al guardar se lee del mismo archivo original, así que las dos
 * veces sale la misma franja de datum.
 */
function tableCenter(db, table) {
  const b = rowsOf(db, `SELECT min_x, max_x, min_y, max_y FROM gpkg_contents WHERE table_name = ?`, [table])[0];
  if (!b || [b.min_x, b.max_x, b.min_y, b.max_y].some((v) => !Number.isFinite(v))) return null;
  return [(b.min_x + b.max_x) / 2, (b.min_y + b.max_y) / 2];
}

/**
 * La transformación del sistema de una tabla a EPSG:4326, con su `inverse`.
 * Null si ya está en 4326 o si no se pudo construir (con aviso).
 */
export async function makeReprojector(db, srsId, warnings, table) {
  if (srsId === 4326 || srsId === 0 || srsId === -1) return null;
  const def = srsDefinition(db, srsId);
  if (def && isWgs84Geographic(def)) return null;
  try {
    const proj4 = await loadProj4();
    let source = def || `EPSG:${srsId}`;
    const datum = datumWithoutShift(source);
    if (datum) {
      const centro = tableCenter(db, table);
      const aprox = centro && proj4(withShift(source, shiftFor(datum, null)), 'EPSG:4326').forward(centro);
      source = withShift(source, shiftFor(datum, aprox));
      // Una WKT2 no trae dónde poner los parámetros: antes que dibujarla
      // corrida en silencio, se dice.
      if (!/TOWGS84/i.test(source)) {
        warnings.push(`"${table}" is in ${datum} and its datum shift could not be applied: it may be drawn up to 500 m off.`);
      }
    }
    const fwd = proj4(source, 'EPSG:4326');
    // Prueba de humo: si la transformación no produce números, no sirve.
    const probe = fwd.forward([0, 0]);
    if (!Number.isFinite(probe[0]) || !Number.isFinite(probe[1])) throw new Error('invalid transformation');
    const reproject = (c) => {
      const r = fwd.forward([c[0], c[1]]);
      return [r[0], r[1]];
    };
    // La vuelta, para guardar en su CRS lo que se editó aquí en 4326.
    reproject.inverse = (c) => {
      const r = fwd.inverse([c[0], c[1]]);
      return [r[0], r[1]];
    };
    return reproject;
  } catch (err) {
    warnings.push(
      `Could not reproject from EPSG:${srsId} (${err.message}). The layer is loaded with its original coordinates and will probably not line up with the map.`,
    );
    return null;
  }
}

export function mapCoords(coords, fn) {
  if (typeof coords[0] === 'number') return fn(coords);
  return coords.map((c) => mapCoords(c, fn));
}

/** ¿El CRS es geográfico (grados)? Lo dice su definición WKT, o el código. */
function isGeographic(db, srsId) {
  if (srsId === 4326 || srsId === 4258 || srsId === 4674 || srsId === 0) return true;
  const text = srsDefinition(db, srsId).toUpperCase();
  return text.startsWith('GEOGCS') || text.startsWith('GEOGCRS') || text.startsWith('GEODCRS');
}

/**
 * `qgis_projects.content` como bytes. QGIS declara la columna BLOB pero escribe
 * el .qgz en HEXADECIMAL, como texto («504b0304…»).
 */
function projectBytes(content) {
  const bytes = content instanceof Uint8Array ? content : new TextEncoder().encode(String(content || ''));
  const text = content instanceof Uint8Array ? new TextDecoder('latin1').decode(content) : String(content || '');
  if (!/^\s*504b0304(?:[0-9a-f]{2})*\s*$/i.test(text)) return bytes;
  const hex = text.trim();
  return Uint8Array.from({ length: hex.length / 2 }, (_, i) => parseInt(hex.slice(2 * i, 2 * i + 2), 16));
}

/** Orden por omisión sin proyecto: puntos arriba, luego líneas, polígonos al fondo. */
const KIND_RANK = { point: 0, line: 1, polygon: 2 };

/**
 * Proyecto de QGIS guardado dentro del GeoPackage (`qgis_projects`). Si hay
 * varios, el modificado más recientemente.
 */
async function embeddedProject(db, warnings) {
  if (!tableExists(db, 'qgis_projects')) return null;
  const rows = rowsOf(db, `SELECT name, metadata, content FROM qgis_projects`);
  if (!rows.length) return null;
  const fecha = (r) => {
    const m = /last_modified_time[^\d]*([\d\-T:.]+)/.exec(String(r.metadata || ''));
    return m ? m[1] : '';
  };
  rows.sort((a, b) => (fecha(b) > fecha(a) ? 1 : -1));
  const row = rows[0];
  try {
    const bytes = projectBytes(row.content);
    const { readZip } = await import('../zip.js');
    const text = await projectTextFrom(new Blob([bytes]), readZip);
    const project = parseQgisProject(text);
    project.label = row.name || project.title || 'QGIS project';
    if (rows.length > 1) {
      warnings.push(`The GeoPackage holds ${rows.length} QGIS projects; “${project.label}” was used.`);
    }
    return project;
  } catch (err) {
    warnings.push(`The QGIS project saved in the GeoPackage could not be read (${err.message}); layers are shown without it.`);
    return null;
  }
}

/** Estilo de una capa a partir de un QML o de un nodo de proyecto; null si no se pudo. */
function styleFrom({ qml, node }, t, warnings, where) {
  try {
    const style = node
      ? parseLayerStyleNode(node, { kind: t.kind, mapUnitMetres: t.mapUnitMetres })
      : parseQML(qml, { kind: t.kind, mapUnitMetres: t.mapUnitMetres });
    // Rótulos de un campo que la capa no tiene (QGIS los deja vacíos sin decir nada).
    style.labels = (style.labels || []).filter((l) => !l.field || t.fields.has(l.field));
    for (const w of style.warnings) warnings.push(`“${where}”: ${w}`);
    return style;
  } catch (err) {
    warnings.push(`“${where}”: could not read its QGIS style (${err.message}); the default style is used instead.`);
    return null;
  }
}

/**
 * Empareja las capas de un proyecto de QGIS con tablas de un GeoPackage.
 *
 * @param {object} project lo que devuelve `parseQgisProject`
 * @param {Map<string, object>} tables tabla → `{table, kind, fields, mapUnitMetres, qml}`
 * @param {string} [fileName] nombre del .gpkg, para preferir las capas que lo citan
 * @param {string[]} [siblings] los otros .gpkg elegidos con él: lo que el
 *   proyecto toma de ellos no se busca en este
 * @returns {{ matched: {table, label, style, visible, groups, projectLayerId}[],
 *             outside: string[], used: Set<string>, warnings: string[] }}
 */
export function matchProject(project, tables, fileName, siblings = []) {
  const warnings = [];
  const flat = flattenTree(project.tree);
  const byLower = new Map([...tables.keys()].map((k) => [k.toLowerCase(), k]));
  const tableNames = [...tables.keys()];
  const base = (f) => String(f || '').toLowerCase().replace(/\.(gpkg|geopackage)$/, '');
  const ourFile = base(fileName);

  // ¿Alguna capa del proyecto cita este archivo por su nombre? Si ninguna lo
  // hace (el .gpkg se renombró), se empareja solo por nombre de tabla.
  const cites = [...project.layers.values()].some((l) => ourFile && base(l.source.file) === ourFile);

  const others = new Set(siblings.map(base).filter((f) => f && f !== ourFile));

  const matched = [];
  const outside = [];
  const outsideIds = [];
  const used = new Set();
  for (const [order, entry] of flat.entries()) {
    const ml = project.layers.get(entry.layerId);
    if (!ml) continue;
    const src = ml.source;
    const fileOk = cites ? base(src.file) === ourFile : !others.has(base(src.file));
    let table = null;
    if (fileOk && ml.type !== 'raster' && /ogr|^$/.test(ml.provider)) {
      if (src.layername != null) table = tables.has(src.layername) ? src.layername : byLower.get(src.layername.toLowerCase()) || null;
      else if (src.layerid != null && /\.(gpkg|geopackage)$/i.test(src.file)) table = tableNames[src.layerid] || null;
    }
    if (!table) {
      outside.push(entry.name || ml.name || entry.layerId);
      outsideIds.push(entry.layerId);
      continue;
    }
    const t = tables.get(table);
    used.add(table);
    // Una capa del proyecto sin renderer (raro, pero pasa con .qgs hechos a
    // mano o recortados) usa el estilo guardado en el GeoPackage.
    const hasRenderer = ml.node && ml.node.children.some((c) => c.name === 'renderer-v2');
    const style = (hasRenderer && styleFrom({ node: ml.node }, t, warnings, entry.name || table)) ||
      (t.qml ? styleFrom({ qml: t.qml }, t, warnings, entry.name || table) : null);
    matched.push({
      table,
      label: entry.name || ml.name || table,
      style,
      visible: entry.checked,
      groups: entry.groups,
      projectLayerId: entry.layerId,
      order,
    });
  }
  if (project.order) {
    warnings.push('The project used a custom layer order; layers follow the order of the layers panel instead.');
  }
  return { matched, outside, outsideIds, used, warnings };
}

/** Un nombre de tabla o columna, entrecomillado para SQL. */
export const quoteId = (name) => `"${String(name).replace(/"/g, '""')}"`;

/** Alias del rowid al leer una tabla: no es una columna suya. */
const ROW_KEY = '__fielddraw_rowid__';

/**
 * Las filas de una tabla con su rowid, que es la clave con que se vuelve a
 * encontrar cada elemento al guardar. Una vista no lo tiene: se lee igual,
 * sin clave.
 */
function rowsWithKey(db, table) {
  try {
    return rowsOf(db, `SELECT rowid AS ${ROW_KEY}, * FROM ${quoteId(table)}`);
  } catch {
    return rowsOf(db, `SELECT * FROM ${quoteId(table)}`);
  }
}

/** Las columnas de atributos de una tabla, con su tipo declarado. */
function fieldsOfTable(db, table, geomCol) {
  return rowsOf(db, `PRAGMA table_info(${quoteId(table)})`)
    .filter((c) => c.name !== geomCol)
    .map((c) => ({ name: c.name, type: c.type || 'TEXT', pk: c.pk > 0 }));
}

/**
 * Lee un GeoPackage completo: geometrías, atributos y el estilo QGIS de cada
 * tabla. Devuelve una capa por tabla de features, lista para entrar al mapa.
 *
 * Con un proyecto de QGIS —elegido junto al archivo o guardado dentro de él—
 * las capas salen con el nombre, el orden, los grupos, el estilo y la
 * visibilidad que tenían en QGIS. Sin proyecto no hay forma de saber qué
 * estaba encendido: se encienden todas, puntos arriba y polígonos al fondo.
 *
 * @param {ArrayBuffer} arrayBuffer
 * @param {{ project?: object, fileName?: string, siblings?: string[] }} [opts]
 *   `siblings`: los otros GeoPackage elegidos a la vez con el mismo proyecto
 * @returns {Promise<{layers: object[], warnings: string[], project: {label: string, source: string}|null,
 *   matches: {ids: string[], order: number[], outside: {id: string, name: string}[]}|null}>}
 *   `matches`: qué capas del proyecto salieron de aquí (`order[i]` es el sitio
 *   de `layers[i]` en su árbol) y cuáles no, para juntar varios archivos
 */
export async function importGeoPackage(arrayBuffer, { project = null, fileName = '', siblings = [] } = {}) {
  const SQL = await loadSql();
  const db = new SQL.Database(new Uint8Array(arrayBuffer));
  const warnings = [];
  const tables = new Map();
  let usedProject = null;
  const layers = [];

  try {
    if (!tableExists(db, 'gpkg_contents')) {
      throw new Error('it is not a GeoPackage (it has no gpkg_contents table)');
    }

    const contents = rowsOf(
      db,
      `SELECT table_name, identifier, srs_id FROM gpkg_contents WHERE data_type = 'features'`,
    );
    if (contents.length === 0) warnings.push('It has no vector layers.');

    const hasStyles = tableExists(db, 'layer_styles');

    const readTable = async (c) => {
      const table = c.table_name;
      const gc = rowsOf(
        db,
        `SELECT column_name, geometry_type_name, srs_id FROM gpkg_geometry_columns WHERE table_name = ?`,
        [table],
      )[0];
      if (!gc) {
        warnings.push(`Table "${table}" declares no geometry column; skipped.`);
        return;
      }

      const geomCol = gc.column_name;
      const srsId = Number(gc.srs_id ?? c.srs_id ?? 4326);
      const reproject = await makeReprojector(db, srsId, warnings, table);

      let rows;
      try {
        rows = rowsWithKey(db, table);
      } catch (err) {
        warnings.push(`"${table}": could not be read (${err.message}); skipped.`);
        return;
      }
      const features = [];
      const schema = fieldsOfTable(db, table, geomCol);
      let badGeoms = 0;
      let kind = geomKindOf(gc.geometry_type_name);

      for (const row of rows) {
        const blob = row[geomCol];
        if (!blob) continue;
        let geometry;
        try {
          geometry = decodeGeoPackageBinary(blob);
        } catch {
          badGeoms++;
          continue;
        }
        if (!geometry) continue;
        if (reproject) {
          try {
            geometry = { ...geometry, coordinates: mapCoords(geometry.coordinates, reproject) };
          } catch {
            badGeoms++;
            continue;
          }
        }
        if (!kind) kind = kindFromGeometry(geometry);

        const properties = {};
        for (const [k, v] of Object.entries(row)) {
          if (k === geomCol || k === ROW_KEY) continue;
          // Texto limpio, y un BLOB que es texto (las Notes de StraboSpot) como
          // texto: ver `gpkg/text.js`. Otro binario no tiene cómo enseñarse.
          properties[k] = attributeValue(v);
        }
        // El rowid va FUERA de las propiedades: no es un atributo de la carta.
        const rowId = row[ROW_KEY];
        features.push({
          type: 'Feature',
          ...(Number.isInteger(rowId) ? { id: rowId } : {}),
          properties,
          geometry,
        });
      }
      if (badGeoms > 0) warnings.push(`"${table}": ${badGeoms} unreadable geometry/geometries skipped.`);

      let qml = null;
      if (hasStyles) {
        let st = null;
        try {
          st = rowsOf(
            db,
            `SELECT styleQML, styleSLD FROM layer_styles WHERE f_table_name = ? ORDER BY useAsDefault DESC, id DESC`,
            [table],
          )[0];
        } catch (err) {
          warnings.push(`"${table}": its saved style could not be read (${err.message}); the default style is used instead.`);
        }
        // El QML es XML: se lee tal cual. Pasarlo por `attributeValue` decodificaba
        // `&quot;` antes de parsear y rompía los `filter="…"` de las reglas.
        if (st && st.styleQML) qml = st.styleQML instanceof Uint8Array ? blobAsText(st.styleQML) : String(st.styleQML);
        else if (st && st.styleSLD) {
          warnings.push(`"${table}": the layer only carries SLD, which is not interpreted yet; the default style is used instead.`);
        }
      }

      tables.set(table, {
        table,
        label: c.identifier || table,
        kind: kind || 'line',
        srsId,
        mapUnitMetres: isGeographic(db, srsId) ? 111320 : 1,
        qml,
        // Los nombres, para saber si un rótulo cita un campo que existe; el
        // esquema, para editar los atributos con su tipo y volver a escribirlos
        // (ver `writeBack.js`).
        fields: new Set(schema.map((c) => c.name)),
        schema,
        geojson: { type: 'FeatureCollection', features },
      });
    };
    // Una tabla dañada se pierde ella, no el archivo entero.
    for (const c of contents) {
      try {
        await readTable(c);
      } catch (err) {
        warnings.push(`"${c.table_name}": could not be read (${err.message}); skipped.`);
      }
    }

    usedProject = project || (await embeddedProject(db, warnings));
  } finally {
    db.close();
  }

  const makeLayer = (t, extra) => ({
    table: t.table,
    label: t.label,
    kind: t.kind,
    srsId: t.srsId,
    mapUnitMetres: t.mapUnitMetres,
    sourceFile: fileName || '',
    fields: t.schema,
    geojson: t.geojson,
    style: null,
    visible: true,
    groups: [],
    ...extra,
  });

  const r = usedProject && matchProject(usedProject, tables, fileName, siblings);
  if (r && !r.matched.length) {
    // Un proyecto que no usa este archivo —guardado dentro de él, pero hecho
    // con los shapefiles de origen— no dice nada de estas capas. Tomarlo al pie
    // de la letra las dejaría todas apagadas.
    warnings.push(
      `No layer of the QGIS project “${usedProject.label || usedProject.title || 'QGIS project'}” points to this GeoPackage, so its order, groups and visibility were not used.`,
    );
    usedProject = null;
  }
  if (usedProject) {
    warnings.push(...r.warnings);
    for (const m of r.matched) {
      const t = tables.get(m.table);
      layers.push(makeLayer(t, { label: m.label, style: m.style, visible: m.visible, groups: m.groups }));
    }
    // Con varios archivos, lo que falta en este puede estar en otro: lo dice
    // quien los junta.
    if (r.outside.length && !siblings.length) {
      const list = r.outside.slice(0, 6).join(', ');
      warnings.push(
        `${r.outside.length} layer(s) of the QGIS project are not in this GeoPackage (other files, rasters or web maps) and were not imported: ${list}${r.outside.length > 6 ? ', …' : ''}.`,
      );
    }
    // Lo que el proyecto no usa no se veía en QGIS: entra, pero apagado y al fondo.
    const rest = [...tables.values()].filter((t) => !r.used.has(t.table) && t.geojson.features.length);
    for (const t of rest) {
      layers.push(
        makeLayer(t, {
          style: t.qml ? styleFrom({ qml: t.qml }, t, warnings, t.label) : null,
          visible: false,
          groups: [{ name: 'Not in the QGIS project', checked: true, expanded: false }],
        }),
      );
    }
  } else {
    const all = [...tables.values()];
    const empty = all.filter((t) => t.geojson.features.length === 0);
    const full = all.filter((t) => t.geojson.features.length > 0);
    full.sort((a, b) => (KIND_RANK[a.kind] ?? 1) - (KIND_RANK[b.kind] ?? 1));
    for (const t of full) {
      layers.push(makeLayer(t, { style: t.qml ? styleFrom({ qml: t.qml }, t, warnings, t.label) : null }));
    }
    if (empty.length) {
      warnings.push(`${empty.length} empty layer(s) skipped: ${empty.slice(0, 5).map((t) => t.label).join(', ')}${empty.length > 5 ? ', …' : ''}.`);
    }
  }

  return {
    layers,
    warnings,
    project: usedProject ? { label: usedProject.label || usedProject.title || 'QGIS project', source: project ? 'file' : 'embedded' } : null,
    matches: usedProject
      ? {
          ids: r.matched.map((m) => m.projectLayerId),
          order: r.matched.map((m) => m.order),
          outside: r.outsideIds.map((id, i) => ({ id, name: r.outside[i] })),
        }
      : null,
  };
}

/**
 * Aplica un proyecto de QGIS a capas YA importadas de un GeoPackage (cuando
 * el .qgz se elige después). Devuelve, en el orden del proyecto, los cambios
 * de cada capa que se pudo emparejar.
 *
 * @param {object} project `parseQgisProject`
 * @param {object[]} imported capas importadas del store
 * @returns {{ updates: {id, label, style, visible, groups}[], outside: string[], warnings: string[] }}
 */
export function applyProjectToImported(project, imported) {
  const warnings = [];
  const updates = [];
  const outside = new Map();
  // Por archivo de origen: el proyecto puede citar varios GeoPackages.
  const byFile = new Map();
  for (const l of imported) {
    if (!l.table) continue;
    const k = l.sourceFile || '';
    if (!byFile.has(k)) byFile.set(k, []);
    byFile.get(k).push(l);
  }
  const taken = new Set();
  const seen = new Set();
  for (const [file, list] of byFile) {
    const tables = new Map();
    for (const l of list) {
      if (tables.has(l.table)) continue;
      const fields = new Set((l.fields || []).map((c) => c.name));
      for (const f of (l.geojson && l.geojson.features) || []) {
        for (const k of Object.keys(f.properties || {})) fields.add(k);
        if (fields.size > 200) break;
      }
      tables.set(l.table, { table: l.table, kind: l.kind, mapUnitMetres: l.mapUnitMetres || 1, fields, qml: null });
    }
    const r = matchProject(project, tables, file);
    warnings.push(...r.warnings);
    r.outsideIds.forEach((id, i) => outside.set(id, r.outside[i]));
    for (const m of r.matched) {
      seen.add(m.projectLayerId);
      const l = list.find((x) => x.table === m.table && !taken.has(x.id));
      if (!l) continue;
      taken.add(l.id);
      updates.push({ id: l.id, label: m.label, style: m.style || l.style, visible: m.visible, groups: m.groups });
    }
  }
  // Lo que salió «fuera» para un archivo pero se emparejó con otro, no está fuera.
  for (const id of seen) outside.delete(id);
  return { updates, outside: [...new Set(outside.values())], warnings };
}
