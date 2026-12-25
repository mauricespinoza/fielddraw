import { STORE_DRAWING, STORE_LAYERS, del, get, getAll, put } from './idb.js';
import { compactFeatures } from './compact.js';
import { sanitizeAdjustMap } from './rasterAdjust.js';

const KEY = 'fielddraw.features.v1';
const UNITS_KEY = 'fielddraw.units.v1';
const ORNAMENTS_KEY = 'fielddraw.ornaments.v1';
const STRUCTURE_STYLE_KEY = 'fielddraw.structure-style.v1';
const CONTROL_POINT_STYLE_KEY = 'fielddraw.control-point-style.v1';
const STRABO_STYLE_KEY = 'fielddraw.strabo-style.v1';
const STRABO_DATASETS_KEY = 'fielddraw.strabo-datasets.v1';
const SECTIONS_KEY = 'fielddraw.sections.v1';
const IMPORT_STYLE_KEY = 'fielddraw.import-style.v1';
const VIEW_KEY = 'fielddraw.view.v1';
const LAYERS_KEY = 'fielddraw.layers.v1';
const BASEMAPS_COLLAPSED_KEY = 'fielddraw.basemaps-collapsed.v1';
const RASTER_ADJUST_KEY = 'fielddraw.raster-adjust.v1';

/**
 * Dónde se estaba mirando, validado.
 *
 * Devuelve `null` ante cualquier cosa que no sea una vista usable: un valor
 * corrupto en localStorage no puede dejar el mapa en NaN. Es función pura para
 * poder probarla sin navegador.
 */
export function sanitizeView(v) {
  if (!v || typeof v !== 'object') return null;
  const [lng, lat] = Array.isArray(v.center) ? v.center : [];
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (Math.abs(lng) > 180 || Math.abs(lat) > 85.06) return null;
  if (!Number.isFinite(v.zoom) || v.zoom < 0 || v.zoom > 24) return null;
  const bearing = Number.isFinite(v.bearing) ? ((((v.bearing + 180) % 360) + 360) % 360) - 180 : 0;
  return { center: [lng, lat], zoom: v.zoom, bearing };
}

/**
 * La vista se guarda por DISPOSITIVO, no en el proyecto: sin esto la app abría
 * siempre en el centro por defecto, y el área que alguien acababa de descargar
 * —o su zona de trabajo— quedaba a kilómetros de lo que se veía al abrir, con
 * la pinta de "no se descargó nada".
 */
export function saveView(view) {
  const v = sanitizeView(view);
  if (!v) return;
  try {
    localStorage.setItem(VIEW_KEY, JSON.stringify(v));
  } catch {
    /* sin storage: se abre en el centro por defecto */
  }
}

export function loadSavedView() {
  try {
    return sanitizeView(JSON.parse(localStorage.getItem(VIEW_KEY)));
  } catch {
    return null;
  }
}

/** Visibilidad y opacidad de las capas propias, del dispositivo. */
export function saveLayerState(list) {
  try {
    localStorage.setItem(LAYERS_KEY, JSON.stringify(list));
  } catch {
    /* sin storage: vuelven los valores por omisión */
  }
}

export function loadSavedLayerState() {
  try {
    const raw = JSON.parse(localStorage.getItem(LAYERS_KEY));
    return Array.isArray(raw) && raw.length ? raw : null;
  } catch {
    return null;
  }
}

/** ¿Está plegada la lista de mapas base del panel de capas? */
export function saveBasemapsCollapsed(si) {
  try {
    localStorage.setItem(BASEMAPS_COLLAPSED_KEY, si ? '1' : '0');
  } catch {
    /* sin storage: vuelve desplegada */
  }
}

export function loadBasemapsCollapsed() {
  try {
    return localStorage.getItem(BASEMAPS_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Ajustes de imagen de las capas raster (ver `rasterAdjust.js`). Del
 * dispositivo, como la vista: dependen de la pantalla y de la luz en que se
 * mira, no del mapa que se hace, así que no van en el proyecto.
 */
export function saveRasterAdjust(map) {
  try {
    const limpio = sanitizeAdjustMap(map);
    if (Object.keys(limpio).length) localStorage.setItem(RASTER_ADJUST_KEY, JSON.stringify(limpio));
    else localStorage.removeItem(RASTER_ADJUST_KEY);
  } catch {
    /* sin storage: las imágenes vuelven sin ajuste */
  }
}

export function loadSavedRasterAdjust() {
  try {
    return sanitizeAdjustMap(JSON.parse(localStorage.getItem(RASTER_ADJUST_KEY)));
  } catch {
    return {};
  }
}

/**
 * Clave de OpenTopography.
 *
 * Vive en localStorage y NO dentro del proyecto, a diferencia del resto de los
 * ajustes: un `.fdproj.json` se manda por correo o se sube a un repositorio
 * como cualquier archivo del trabajo, y una credencial personal no tiene por
 * qué viajar ahí. Es del dispositivo, no del mapa.
 */
const OPENTOPO_KEY = 'fielddraw.opentopo-key.v1';

/**
 * Nombre del proyecto que se está escribiendo en el panel Project. Es del
 * dispositivo, como la vista y las capas: sin esto la caja quedaba vacía en
 * cada apertura y había que volver a teclearlo antes de guardar.
 */
const PROJECT_NAME_KEY = 'fielddraw.project-name.v1';

/** Cuándo se escribió la copia del dibujo que hay en localStorage (ms). */
const FEATURES_SAVED_AT_KEY = 'fielddraw.features.saved-at.v1';

/** Id del registro del dibujo en IndexedDB (`STORE_DRAWING`). */
const FEATURES_IDB_ID = 'features';

/**
 * Guarda el dibujo en localStorage y, además, en IndexedDB.
 *
 * localStorage es síncrono —lo único que alcanza a escribirse al cerrar la
 * app de golpe— pero tiene unos 5 MB. Antes, al llenarse, el error se tragaba
 * en silencio: el dibujo dejaba de guardarse y al recargar volvía una versión
 * vieja sin que nadie lo supiera. Ahora la copia de IndexedDB (con mucho más
 * cupo) lleva la hora de guardado y al abrir gana la más reciente; si
 * localStorage se llena, su copia vieja se borra para que no se cuele.
 *
 * Devuelve una promesa: `true` si al menos una de las dos copias quedó al día.
 */
export function saveFeatures(features) {
  const savedAt = Date.now();
  // Coordenadas a 7 decimales (~1 cm): un tercio menos que escribir en cada
  // autoguardado, y solo se redondea lo que cambió (ver `compact.js`).
  const json = JSON.stringify(compactFeatures(features));
  let local = false;
  try {
    localStorage.setItem(KEY, json);
    localStorage.setItem(FEATURES_SAVED_AT_KEY, String(savedAt));
    local = true;
  } catch {
    // Cuota llena (o modo privado): fuera la copia vieja, que ya no es la buena.
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(FEATURES_SAVED_AT_KEY);
    } catch {
      /* ignorar */
    }
  }
  return put(STORE_DRAWING, { id: FEATURES_IDB_ID, savedAt, json }).then(
    () => true,
    () => local,
  );
}

/** Hora de la copia del dibujo en localStorage (0 si no hay o es anterior a guardarla). */
export function savedFeaturesTime() {
  try {
    return Number(localStorage.getItem(FEATURES_SAVED_AT_KEY)) || 0;
  } catch {
    return 0;
  }
}

/**
 * La copia del dibujo en IndexedDB si es MÁS RECIENTE que la de localStorage
 * (hora `than`); si no, `null`. Nunca falla: sin IndexedDB, `null`.
 */
export async function loadNewerFeatures(than) {
  try {
    const rec = await get(STORE_DRAWING, FEATURES_IDB_ID);
    if (!rec || !(rec.savedAt > than)) return null;
    const parsed = JSON.parse(rec.json);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function loadSavedFeatures() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUnits(units) {
  try {
    localStorage.setItem(UNITS_KEY, JSON.stringify(units));
  } catch {
    /* ignorar */
  }
}

export function loadSavedUnits() {
  try {
    const raw = localStorage.getItem(UNITS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

export function saveOrnaments(ornaments) {
  try {
    localStorage.setItem(ORNAMENTS_KEY, JSON.stringify(ornaments));
  } catch {
    /* ignorar */
  }
}

export function loadSavedOrnaments() {
  try {
    const raw = localStorage.getItem(ORNAMENTS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStructureStyle(style) {
  try {
    localStorage.setItem(STRUCTURE_STYLE_KEY, JSON.stringify(style));
  } catch {
    /* ignorar */
  }
}

export function loadSavedStructureStyle() {
  try {
    const raw = localStorage.getItem(STRUCTURE_STYLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

const CONTROL_POINT_PREFIX_KEY = 'fielddraw.controlPointPrefix.v1';

/** Prefijo del código correlativo de los puntos de control (ver store). */
export function saveControlPointPrefix(prefix) {
  try {
    if (prefix) localStorage.setItem(CONTROL_POINT_PREFIX_KEY, String(prefix));
    else localStorage.removeItem(CONTROL_POINT_PREFIX_KEY);
  } catch {
    /* ignorar */
  }
}

export function loadSavedControlPointPrefix() {
  try {
    return localStorage.getItem(CONTROL_POINT_PREFIX_KEY) || '';
  } catch {
    return '';
  }
}

const SAMPLE_PREFIX_KEY = 'fielddraw.samplePrefix.v1';

/** Prefijo del código correlativo de las muestras (ver store). */
export function saveSamplePrefix(prefix) {
  try {
    if (prefix) localStorage.setItem(SAMPLE_PREFIX_KEY, String(prefix));
    else localStorage.removeItem(SAMPLE_PREFIX_KEY);
  } catch {
    /* ignorar */
  }
}

export function loadSavedSamplePrefix() {
  try {
    return localStorage.getItem(SAMPLE_PREFIX_KEY) || '';
  } catch {
    return '';
  }
}

export function saveControlPointStyle(style) {
  try {
    localStorage.setItem(CONTROL_POINT_STYLE_KEY, JSON.stringify(style));
  } catch {
    /* ignorar */
  }
}

export function loadSavedControlPointStyle() {
  try {
    const raw = localStorage.getItem(CONTROL_POINT_STYLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Datasets de StraboSpot cargados, con su candado y su ojo.
 *
 * Se guardan para que el trabajo de los demás siga a la vista al volver a
 * abrir la app en terreno, sin señal para bajarlo otra vez. Si no caben —un
 * proyecto enorme con la cuota llena— se pierde solo la capa de consulta: los
 * elementos ya abiertos viven en el dibujo y su fila se rehace sola, cerrada.
 */
export function saveStraboDatasets(list) {
  try {
    localStorage.setItem(STRABO_DATASETS_KEY, JSON.stringify(list));
  } catch {
    /* ignorar */
  }
}

export function loadSavedStraboDatasets() {
  try {
    const raw = localStorage.getItem(STRABO_DATASETS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStraboStyle(style) {
  try {
    localStorage.setItem(STRABO_STYLE_KEY, JSON.stringify(style));
  } catch {
    /* ignorar */
  }
}

export function loadSavedStraboStyle() {
  try {
    const raw = localStorage.getItem(STRABO_STYLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveImportStyle(style) {
  try {
    localStorage.setItem(IMPORT_STYLE_KEY, JSON.stringify(style));
  } catch {
    /* ignorar */
  }
}

export function loadSavedImportStyle() {
  try {
    const raw = localStorage.getItem(IMPORT_STYLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveOpenTopoKey(key) {
  try {
    if (key) localStorage.setItem(OPENTOPO_KEY, key);
    else localStorage.removeItem(OPENTOPO_KEY);
  } catch {
    /* ignorar */
  }
}

export function loadSavedOpenTopoKey() {
  try {
    return localStorage.getItem(OPENTOPO_KEY) || '';
  } catch {
    return '';
  }
}

export function saveProjectName(name) {
  try {
    const limpio = String(name || '').trim();
    if (limpio) localStorage.setItem(PROJECT_NAME_KEY, limpio);
    else localStorage.removeItem(PROJECT_NAME_KEY);
  } catch {
    /* ignorar */
  }
}

export function loadSavedProjectName() {
  try {
    return localStorage.getItem(PROJECT_NAME_KEY) || '';
  } catch {
    return '';
  }
}

/** Texto plano listo para descargar; lo usa la exportación del perfil a CSV. */
export function downloadText(text, filename, type = 'text/plain;charset=utf-8') {
  downloadBlob(new Blob([text], { type }), filename);
}

export function downloadGeoJSON(features, filename = 'fielddraw.geojson') {
  downloadBlob(
    new Blob([JSON.stringify({ type: 'FeatureCollection', features }, null, 2)], {
      type: 'application/geo+json',
    }),
    filename,
  );
}

/** En iPadOS esto guarda en la app Archivos. */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Perfiles estructurales guardados (con sus dibujos). */
export function saveSections(list) {
  try {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify(list));
  } catch {
    /* cuota llena: no vale la pena romper nada por esto */
  }
}

export function loadSavedSections() {
  try {
    const raw = localStorage.getItem(SECTIONS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Capas importadas (GeoPackage) que sobreviven a cerrar la app.
 *
 * Antes vivían solo en memoria: al reabrir sin señal para volver a elegir el
 * archivo, el trabajo de referencia había desaparecido. Se guardan en
 * IndexedDB —no en localStorage, que tiene ~5 MB— una fila por capa, ya
 * convertidas a GeoJSON con su estilo, así que reabrirlas no necesita red ni
 * el lector de SQLite. Guardar es idempotente: se reescribe lo que cambió de
 * conjunto (altas y bajas), nunca se acumula basura.
 *
 * `order` conserva el orden de importación. Devuelve `true` si quedó al día.
 */
export async function saveImportedLayers(layers) {
  try {
    const guardadas = await getAll(STORE_LAYERS);
    const ids = new Set(layers.map((l) => l.id));
    for (const rec of guardadas) {
      if (!ids.has(rec.id)) await del(STORE_LAYERS, rec.id);
    }
    let order = 0;
    for (const l of layers) await put(STORE_LAYERS, { ...l, order: order++, savedAt: Date.now() });
    return true;
  } catch {
    return false;
  }
}

/** Las capas guardadas, en el orden en que se importaron. Nunca falla. */
export async function loadSavedImportedLayers() {
  try {
    const all = await getAll(STORE_LAYERS);
    return all
      .filter((r) => r && r.id && r.geojson && Array.isArray(r.geojson.features))
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map(({ order, savedAt, ...capa }) => capa);
  } catch {
    return [];
  }
}
