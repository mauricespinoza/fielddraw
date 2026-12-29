import * as store from './store.js';
import { dragSlider, wireSliders } from './slider.js';
import { wireLayerDrag } from './layerDrag.js';
import { NEUTRAL, PRESETS, RANGES, isNeutral, matchPreset } from './rasterAdjust.js';
import { NOTATION_DIPDIR, NOTATION_RHR, dipDirFromStrike, strikeFromDipDir } from './notation.js';
import {
  SCREEN_SIZES,
  STANDARD_PIXEL_MM,
  calibratePixelMm,
  diagonalFromPixelMm,
  formatScale,
  niceScale,
  parseScale,
  pixelMmFromDiagonal,
} from './scale.js';
import { closeAttrs, importedEntries, importedTitle, openAttrs } from './attrs.js';
import { initAttrStyle, openAttrStyle } from './attrStylePanel.js';
import { closeAttrTable, initAttrTable, isAttrTableOpen, openAttrTable, pickInTable, syncTableHighlight } from './attrTablePanel.js';
import { COMPASS_DIP_SIGMA_DEG, COMPASS_STRIKE_SIGMA_DEG, MIN_ACROSS_STRIKE_M, measureThickness, snapAcrossStrike } from './thickness.js';
import { initSectionPanel, renderSectionPanel, runSection } from './sectionPanel.js';
import { buildSection } from './section.js';
import { sketcherDocument } from './sectionExport.js';
import {
  CERTAINTIES,
  CERTAINTY_BY_ID,
  FLIPPABLE_ORNAMENT_TYPES,
  LINE_GROUPS,
  LINE_TYPES,
  LINE_TYPE_BY_ID,
  ORNAMENT_LIMITS,
  FAULT_LINE_KIND,
  FAULT_SENSES,
  FAULT_SENSE_BY_ID,
  STRUCTURE_TYPES,
  STRUCTURE_TYPE_BY_ID,
  effectiveLineColor,
  isFaultLine,
  isContactLine,
  isObservedOnly,
} from './symbology.js';
import {
  DEFAULT_TRACE_KM,
  MAX_TRACE_KM,
  MIN_TRACE_DIP_DEG,
  traceFromPlane,
} from './planeTrace.js';
import {
  DEM_METHODS,
  LINE_KIND_BY_STRUCTURE,
  MEASURE_METHODS,
  METHOD_BY_ID,
  formatStrikeDip,
  formatTrendPlunge,
  norm360,
  planeFromPoints,
  quadrant,
} from './structure.js';
import {
  deviceOrientationSupported,
  needsOrientationPermission,
  requestOrientationPermission,
  startOrientationCapture,
  lastCompassCheck,
} from './deviceOrientation.js';
import { openCompassCheck } from './compassCheck.js';
import {
  WMM_NAME,
  activeDeclination,
  declinationHere,
  formatDeclination,
  getTrueNorth,
  setTrueNorth,
} from './geomag.js';
import { buildCompass, compassHint } from './compassWidget.js';
import {
  CONTROL_POINT_ICONS,
  CONTROL_POINT_LABEL_FIELDS,
  SAMPLING_PURPOSES,
  controlPointsCSV,
  formatCaptureDate,
  isControlPoint,
  listSamples,
  purposeLabel,
  samplesOf,
} from './controlPoints.js';
import { closeStereogram, initStereogramPanel, isStereogramOpen } from './stereogramPanel.js';
import { chaikin, simplifyDP } from './simplify.js';
import {
  DemSampler,
  OPENTOPO_DEMS,
  OPENTOPO_DEM_BY_ID,
  OPENTOPO_SIGNUP,
  OpenTopoSampler,
  TERRARIUM_NOMINAL_M,
  TileDemSampler,
} from './dem.js';
import {
  formatDistance,
  formatElevation,
  indexAtDistance,
  profileCSV,
  profileHeightFor,
  profilePNG,
  formatSlope,
  meanSlope,
  profileSVG,
  renderProfileChart,
  slopeLegend,
  verticalExaggeration,
} from './profile.js';
import { drawWalkOverlay, initProfileWalk, isWalkActive } from './profileWalk.js';
import { makeFloating } from './floating.js';
import { openInSketcher, sketcherMessage } from './sketcherLink.js';
import {
  downloadBlob,
  downloadGeoJSON,
  downloadText,
  loadSavedProjectName,
  saveOpenTopoKey,
  saveProjectName,
  loadBasemapsCollapsed,
  saveBasemapsCollapsed,
} from './persistence.js';
import {
  flushLayerAttributes,
  initLayerEdit,
  openLayerAttributes,
  openLayerEditMenu,
} from './layerEditPanel.js';
import { layerChanges } from './layerEdit.js';
import { exportGeoPackage, importGeoPackage } from './gpkg/index.js';
import { exportMapImage, pageSizeMm } from './mapExport.js';
import { readableError, sortImportFiles } from './importKind.js';
import { isGeoTiffName } from './geotiffTiles.js';
import { MBTILES_WARN_BYTES, openTileFile, readTileBytes } from './tiles.js';
import {
  forgetImportedFile,
  forgetImportedFilesByRole,
  listImportedFiles,
  ROLE_GPKG,
  rememberImportedFile,
} from './importedFiles.js';
import {
  checkArea,
  completeArea,
  deleteArea,
  downloadArea,
  listAreas,
  metresPerTile,
  planArea,
  storageUse,
} from './areaCache.js';
import { BASEMAPS, PREFETCH_BLOCKED, sharpUntilZoom } from './basemaps.js';
import {
  applyCut,
  applyLinesToPolygon,
  applyMerge,
  applyHole,
  applyReshape,
  settleNeighbours,
  applyTopology,
} from './editOps.js';
import {
  buildProjectPackage,
  openProject,
  packageFilename,
  readProjectText,
  parseProject,
  readProjectPackage,
  saveProject,
} from './project.js';
import { isZip } from './zip.js';
import {
  SNAPSHOT_REASONS,
  deleteSnapshot,
  listSnapshots,
  snapshotFilename,
} from './snapshots.js';
import {
  beforeProjectSwitch,
  driveBindTo,
  driveClientId,
  driveConfigured,
  driveConnect,
  driveConnected,
  driveAutosaveOn,
  driveDisconnect,
  driveDownload,
  driveList,
  driveStatus,
  driveUploadPackage,
  initBackups,
  markProjectChanged,
  onDriveStatus,
  setDriveAutosave,
  setDriveClientId,
} from './backup.js';
import { looksLikeClientId } from './drive/auth.js';
import {
  APP_AUTHOR,
  APP_CONTACT,
  APP_ORG,
  APP_STAGE,
  APP_TOOLS,
  APP_VERSION,
  CHANGELOG,
} from './version.js';
import { t as tr } from './i18n/index.js';
import { initStraboPanel, removeStraboDatasetAsk, toggleStraboLock } from './strabo/panel.js';
import {
  SHORTCUTS,
  SHORTCUT_GROUPS,
  comboLabel,
  consumesDefault,
  isTyping,
  labelsFor,
  repeatsAllowed,
  shortcutFor,
} from './shortcuts.js';

const $ = (id) => document.getElementById(id);

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Muestra de cómo se verá el trazo: color = tipo, patrón = certeza. */
function dashPreview(color, dash) {
  const w = 3;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 40 8');
  svg.setAttribute('width', '40');
  svg.setAttribute('height', '8');
  svg.setAttribute('class', 'dash-preview');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', '1');
  line.setAttribute('y1', '4');
  line.setAttribute('x2', '39');
  line.setAttribute('y2', '4');
  line.setAttribute('stroke', color);
  line.setAttribute('stroke-width', String(w));
  line.setAttribute('stroke-linecap', dash ? 'round' : 'butt');
  if (dash) line.setAttribute('stroke-dasharray', dash.map((d) => d * w).join(' '));
  svg.appendChild(line);
  return svg;
}

function chip({ label, title, color, dash, swatch, glyph, active, disabled, onClick, cls = '' }) {
  const b = document.createElement('button');
  // Dentro de un formulario, sin esto Enter lo pulsaría en vez de confirmar.
  b.type = 'button';
  b.className = `chip${cls ? ` ${cls}` : ''}${active ? ' active' : ''}`;
  if (title) b.title = title;
  if (disabled) b.disabled = true;
  if (glyph) {
    const g = document.createElement('span');
    g.className = 'glyph';
    g.textContent = glyph;
    b.appendChild(g);
  } else if (swatch) {
    const s = document.createElement('span');
    s.className = 'swatch';
    s.style.background = color;
    b.appendChild(s);
  } else {
    b.appendChild(dashPreview(color, dash));
  }
  const t = document.createElement('span');
  t.textContent = label;
  b.appendChild(t);
  b.addEventListener('click', onClick);
  return b;
}

/**
 * Calidad del dato, de 1 (pobre) a 5 (excelente), la misma escala que usa
 * StraboSpot. Tocar el valor activo lo quita: no calificar es válido.
 */
const QUALITY_HELP = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
function qualityChips(row, value, onPick) {
  for (let q = 1; q <= 5; q++) {
    row.appendChild(
      chip({
        label: String(q),
        title: `Quality ${q} — ${QUALITY_HELP[q]}${value === q ? ' (tap again to clear)' : ''}`,
        glyph: '★',
        active: value === q,
        onClick: () => onPick(value === q ? null : q),
      }),
    );
  }
}

/** Grupo etiquetado dentro de la paleta; devuelve el contenedor de los chips. */
/**
 * Las filas de muestras de un punto de control: código, descripción y
 * propósito de cada una, y una ✕ para quitarla. Lo usan el formulario del
 * punto nuevo y el menú de propiedades de uno ya puesto; cambia solo de dónde
 * salen las filas y a dónde va lo escrito.
 *
 * @param {HTMLElement} host  se vacía y se rellena
 * @param {Array<{sampleId, sampleDescription, purpose}>} rows
 * @param {{event: string, onField: Function, onRemove: Function, focus?: number}} opts
 */
function sampleRowsEditor(host, rows, { event, onField, onRemove, focus = -1 }) {
  host.replaceChildren();
  if (rows.length === 0) {
    const vacio = document.createElement('p');
    vacio.className = 'hint cp-samples-empty';
    vacio.textContent = 'No samples at this point.';
    host.appendChild(vacio);
    return;
  }
  rows.forEach((m, i) => {
    const card = document.createElement('div');
    card.className = 'cp-sample';
    const head = document.createElement('div');
    head.className = 'cp-sample-head';
    const titulo = document.createElement('span');
    titulo.className = 'palette-label';
    titulo.textContent = `Sample ${i + 1}`;
    const quitar = document.createElement('button');
    quitar.type = 'button';
    quitar.className = 'icon-btn';
    quitar.textContent = '✕';
    quitar.title = 'Remove this sample';
    quitar.setAttribute('aria-label', `Remove sample ${i + 1}`);
    quitar.addEventListener('click', () => onRemove(i));
    head.append(titulo, quitar);
    const codigo = textField(
      'Sample ID',
      m.sampleId,
      {
        placeholder: 'e.g. ACRC1',
        event,
        title: 'Goes to StraboSpot as the sample’s Specific ID/Name',
      },
      (v) => onField(i, { sampleId: v }),
    );
    const desc = textField(
      'Sample Description',
      m.sampleDescription,
      { placeholder: 'e.g. CT · AFT AHe', event, title: 'Goes to StraboSpot as the sample description' },
      (v) => onField(i, { sampleDescription: v }),
    );
    const prop = selectField(
      'Purpose',
      SAMPLING_PURPOSES,
      m.purpose,
      (v) => onField(i, { purpose: v }),
      { empty: '—' },
    );
    card.append(head, codigo, desc, prop);
    host.appendChild(card);
    if (i === focus) {
      const input = codigo.querySelector('input');
      requestAnimationFrame(() => input.focus());
    }
  });
}

function paletteGroup(parent, label) {
  const group = document.createElement('div');
  group.className = 'palette-group';
  const l = document.createElement('span');
  l.className = 'palette-label';
  l.textContent = label;
  group.appendChild(l);
  const row = document.createElement('div');
  row.className = 'palette-row';
  group.appendChild(row);
  parent.appendChild(group);
  return row;
}

/**
 * Campo numérico compacto para la paleta. Emite en `input` y no en `change`
 * para que el número que se escribe con brújula ya esté puesto cuando el dedo
 * va al mapa a colocar la medida.
 */
function numberField(label, value, { min, max, step }, onInput) {
  const wrap = document.createElement('label');
  wrap.className = 'palette-number';
  const l = document.createElement('span');
  l.textContent = label;
  const input = document.createElement('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  // `null`: campo en blanco, para un dato que todavía no se ha escrito.
  input.value = value === null ? '' : String(Math.round(value * 10) / 10);
  input.inputMode = 'decimal';
  input.addEventListener('input', () => {
    const v = Number(input.value);
    if (Number.isFinite(v)) onInput(v);
  });
  wrap.append(l, input);
  return wrap;
}

/**
 * Los dos campos de un plano, en la notación elegida (ver `notation.js`).
 *
 * En RHR se teclea rumbo y manteo; en Dip/Azimuth, manteo y dirección de
 * manteo, en ese orden. Lo que se guarda es SIEMPRE el rumbo RHR: la
 * dirección tecleada se convierte aquí (rumbo = dirección − 90) antes de
 * llegar al store, así que el resto de la app no se entera de la diferencia.
 */
function planeFields(strike, dip, { strike: onStrike, dip: onDip }) {
  const dipField = numberField('Dip', dip, { min: 0, max: 90, step: 1 }, onDip);
  if (store.getState().planeNotation === NOTATION_DIPDIR) {
    const az = numberField('Dip azimuth', strike === null ? null : dipDirFromStrike(strike), { min: 0, max: 359.9, step: 1 }, (v) =>
      onStrike(strikeFromDipDir(v)),
    );
    az.title = 'Direction the plane dips toward, 0–360° from north';
    return [dipField, az];
  }
  const st = numberField('Strike', strike, { min: 0, max: 359.9, step: 1 }, onStrike);
  st.title = 'Right-hand rule: the plane dips to the right of the strike direction';
  return [st, dipField];
}

/** Botón para alternar RHR ↔ Dip/Azimuth sin salir del cuadro. */
function notationChip() {
  const dd = store.getState().planeNotation === NOTATION_DIPDIR;
  return chip({
    label: dd ? 'Dip/Az' : 'RHR',
    title: dd
      ? 'Typing dip / dip azimuth. Tap to switch to strike (RHR) / dip'
      : 'Typing strike (RHR) / dip. Tap to switch to dip / dip azimuth',
    glyph: '⇄',
    active: false,
    onClick: () => store.setPlaneNotation(dd ? NOTATION_RHR : NOTATION_DIPDIR),
  });
}

/**
 * Campo de texto compacto para la paleta. Emite en `input`, igual que el
 * numérico: lo escrito tiene que estar puesto antes de que el dedo llegue al
 * mapa, sin un `change` que dependa de salir del campo.
 */
function textField(label, value, { placeholder = '', title = '', event = 'input' } = {}, onInput) {
  const wrap = document.createElement('label');
  wrap.className = 'palette-text';
  if (title) wrap.title = title;
  const l = document.createElement('span');
  l.textContent = label;
  const input = document.createElement('input');
  input.type = 'text';
  input.value = value || '';
  input.placeholder = placeholder;
  input.autocomplete = 'off';
  input.spellcheck = false;
  /*
   * `change` para editar algo que YA existe: cada pulsación escribe en el
   * dibujo y apila un paso de deshacer, así que con `input` corregir un código
   * de muestra dejaría seis pasos de historial y deshacer una vez no
   * desharía nada visible. En la paleta sí es `input`: ahí lo escrito tiene que
   * estar puesto antes de que el dedo llegue al mapa, y no hay un momento en
   * que el campo pierda el foco para confirmarlo.
   */
  input.addEventListener(event, () => onInput(input.value));
  wrap.append(l, input);
  return wrap;
}

/**
 * Campo de texto LARGO: las notas de campo, que son prosa y no un código.
 *
 * Va en `<textarea>` y no en el mismo `<input>` que Sample ID por lo mismo que
 * las separa en dos grupos distintos: un código de muestra son cinco
 * caracteres que caben en una línea, y describir la roca —«granodiorita de
 * bt, grano medio, equigranular, cxs de qz abundantes»— no. Recortarlo a la
 * altura de una línea es lo que obligaba a escribir la mitad de la nota y
 * confiar en la memoria para el resto.
 */
function textareaField(
  label,
  value,
  { placeholder = '', title = '', event = 'input', rows = 6, large = false } = {},
  onInput,
) {
  const wrap = document.createElement('label');
  wrap.className = `palette-textarea${large ? ' notes-large' : ''}`;
  if (title) wrap.title = title;
  const l = document.createElement('span');
  l.textContent = label;
  const area = document.createElement('textarea');
  area.rows = rows;
  area.value = value || '';
  area.placeholder = placeholder;
  // A diferencia de un código de muestra, esto sí es prosa: el corrector
  // ortográfico ayuda en vez de estorbar.
  area.spellcheck = true;
  area.addEventListener(event, () => onInput(area.value));
  /*
   * Una nota larga se lee ENTERA, sin barra de desplazamiento interna: el
   * recuadro crece con el texto (nunca encoge por debajo de lo que se haya
   * estirado a mano con la esquina) hasta el tope que fija el CSS.
   */
  if (large) {
    const crecer = () => {
      area.style.height = 'auto';
      const manual = Number(area.dataset.manualHeight) || 0;
      area.style.height = `${Math.max(area.scrollHeight + 2, manual)}px`;
    };
    area.addEventListener('input', crecer);
    // La esquina de arrastre fija un alto mínimo propio que el autoajuste respeta.
    area.addEventListener('pointerup', () => {
      area.dataset.manualHeight = String(area.offsetHeight);
    });
    requestAnimationFrame(crecer);
  }
  wrap.append(l, area);
  return wrap;
}

/**
 * Desplegable de una lista cerrada.
 *
 * Un valor que no esté en la lista se añade como opción propia en vez de
 * ignorarse: llega así desde un proyecto ajeno o desde un dataset de
 * StraboSpot con un vocabulario más nuevo, y dejar que el desplegable lo
 * reemplace en silencio por el primero de la lista sería borrar un dato al
 * abrir el menú.
 */
function selectField(label, options, value, onPick, { empty = null } = {}) {
  const wrap = document.createElement('label');
  wrap.className = 'palette-text';
  const l = document.createElement('span');
  l.textContent = label;
  const select = document.createElement('select');
  select.className = 'palette-select';
  if (empty !== null) {
    const none = document.createElement('option');
    none.value = '';
    none.textContent = empty;
    select.appendChild(none);
  }
  const conocidos = new Set(options.map((o) => o.id));
  const lista = value && !conocidos.has(value) ? [...options, { id: value, label: value }] : options;
  for (const o of lista) {
    const opt = document.createElement('option');
    opt.value = o.id;
    opt.textContent = o.label;
    select.appendChild(opt);
  }
  select.value = value || '';
  select.addEventListener('change', () => onPick(select.value));
  wrap.append(l, select);
  return wrap;
}

/**
 * Fila de chips de unidad geológica, compartida entre la paleta de medir y el
 * panel de propiedades de una medida ya puesta. `allowNone` ofrece un chip
 * "None" que quita la etiqueta: a diferencia de un polígono, cuya unidad ES
 * su tipo, una medida puede no tener unidad asignada todavía.
 */
function unitChips(container, units, activeId, onPick, { allowNone = true } = {}) {
  if (allowNone) {
    container.appendChild(
      chip({
        label: 'None',
        title: 'Do not tag this measurement with a map unit',
        active: activeId === null || activeId === undefined,
        onClick: () => onPick(null),
      }),
    );
  }
  for (const u of units) {
    container.appendChild(
      chip({
        label: u.code || u.name.slice(0, 8),
        title: u.name,
        color: u.color,
        swatch: true,
        active: activeId === u.id,
        onClick: () => onPick(u.id),
      }),
    );
  }
}

/**
 * La misma elección de unidad que `unitChips`, pero como menú desplegable:
 * una fila de chips con seis u ocho unidades no cabe en el panel de crear
 * medida sin empujar todo lo demás fuera de la pantalla, y ahí lo que importa
 * es tocar rápido, no ver el color de un vistazo — ese color ya se ve en el
 * chip de la medida una vez puesta.
 */
/**
 * Crea una unidad desde la paleta (opción «New unit…» del desplegable) sin ir
 * a la pestaña de unidades. Pide nombre y código; devuelve la unidad o `null`.
 */
function nuevaUnidad() {
  const name = (window.prompt('New unit name') || '').trim();
  if (!name) return null;
  const code = (window.prompt('Unit code (upper/lower case allowed)', '') || '').trim();
  return store.addUnit({ name, code });
}

function unitSelect(container, units, activeId, onPick, onAdd) {
  const select = document.createElement('select');
  select.className = 'palette-select';
  const none = document.createElement('option');
  none.value = '';
  none.textContent = 'None';
  select.appendChild(none);
  for (const u of units) {
    const opt = document.createElement('option');
    opt.value = u.id;
    opt.textContent = u.code ? `${u.code} — ${u.name}` : u.name;
    select.appendChild(opt);
  }
  if (onAdd) {
    const add = document.createElement('option');
    add.value = '__add__';
    add.textContent = '+ New unit…';
    select.appendChild(add);
  }
  select.value = activeId || '';
  select.addEventListener('change', () => {
    if (select.value !== '__add__') return onPick(select.value || null);
    select.value = activeId || '';
    onAdd();
  });
  container.appendChild(select);
}

/* ---------- paleta de tipos ---------- */

/**
 * Mismo corte que la disposición compacta de app.css (`.side-actions`,
 * `.toolbar` en tira): un teléfono, o cualquier pantalla igual de angosta o
 * baja. En tablet y PC no aplica — ahí sobra sitio para dejar la paleta
 * abierta mientras se ajustan varias cosas a la vez.
 */
function isCompactLayout() {
  return window.matchMedia('(max-width: 680px), (max-height: 520px)').matches;
}

/** Modos de la herramienta Edit Nodes, con su glifo y su ayuda. */
const VERTEX_MODES = [
  { id: 'move', label: 'Move', glyph: '✥', help: 'Drag a handle; a midpoint inserts one' },
  { id: 'add', label: 'Add', glyph: '＋', help: 'Tap the edge to insert a vertex' },
  { id: 'delete', label: 'Delete', glyph: '✕', help: 'Tap a vertex to remove it' },
];

/**
 * Colocación de un punto de control, en dos pasos: primero DÓNDE —tocando el
 * mapa o con el GPS— y después QUÉ, en el formulario. Al revés —rellenar y
 * luego tocar— el formulario tapaba el mapa justo cuando había que apuntar, y
 * en un teléfono no quedaba dónde tocar.
 *
 * `cpMode` es la parte del paso que no vive en el store porque no es un dato:
 * 'choose' (se ofrecen los dos métodos), 'tap' (esperando el toque) o 'gps'
 * (esperando una posición del receptor). La posición elegida sí va al store
 * (`pendingControlPoint`), y con ella se abre el formulario.
 */
let cpMode = 'choose';
let cpGpsTimer = null;
const CP_GPS_WAIT_MS = 30000;

function stopCpGpsWait() {
  if (cpGpsTimer) clearInterval(cpGpsTimer);
  cpGpsTimer = null;
}

function setCpMode(mode) {
  if (mode !== 'gps') stopCpGpsWait();
  cpMode = mode;
  buildPalette();
}

/**
 * Usa la posición del GPS. Si todavía no hay una, enciende el seguimiento y
 * espera a la primera: una muestra se recoge donde se tiene el pie, y ahí el
 * receptor acierta mejor que el dedo —el mismo motivo por el que el método
 * Device ancla la medida en el GPS—.
 */
function placeControlPointAtGps() {
  const tomar = () => {
    const fix = mapBridge && mapBridge.getGpsFix();
    if (!fix) return false;
    stopCpGpsWait();
    cpMode = 'choose';
    store.setPendingControlPoint({ lngLat: fix.lngLat, via: 'gps' });
    return true;
  };
  if (tomar()) return;
  if (!mapBridge) return;
  if (!mapBridge.isGpsActive()) mapBridge.locateMe();
  setCpMode('gps');
  const desde = Date.now();
  cpGpsTimer = setInterval(() => {
    if (store.getState().tool !== 'control-point') {
      stopCpGpsWait();
      return;
    }
    if (tomar()) return;
    if (Date.now() - desde > CP_GPS_WAIT_MS) {
      showBanner('No GPS fix yet — check location permission, or tap the map instead.', 'warn');
      setCpMode('choose');
    }
  }, 500);
}

/** Paso 1: elegir cómo se coloca el punto. */
function buildControlPointChooser(el) {
  const scroll = document.createElement('div');
  scroll.className = 'palette-scroll';
  const group = document.createElement('div');
  group.className = 'palette-group cp-chooser';
  const label = document.createElement('span');
  label.className = 'palette-label';
  label.textContent = 'Observation point';
  group.appendChild(label);

  const hint = document.createElement('p');
  hint.className = 'hint';

  if (cpMode === 'tap') {
    hint.textContent = 'Tap the map where the point goes. The form opens right after.';
    group.appendChild(hint);
  } else if (cpMode === 'gps') {
    hint.textContent = 'Waiting for a GPS position…';
    group.appendChild(hint);
  } else {
    hint.textContent = 'First choose where the point goes; then fill in its data.';
    group.appendChild(hint);
    const tapBtn = document.createElement('button');
    tapBtn.type = 'button';
    tapBtn.className = 'pill wide cp-method';
    tapBtn.innerHTML = '<span class="cp-glyph">☝</span><span>Tap on the map</span>';
    tapBtn.title = 'Place the point where you tap';
    tapBtn.addEventListener('click', () => {
      setCpMode('tap');
      // En el teléfono la hoja tapa medio mapa: se esconde para dejar tocar.
      if (isCompactLayout()) $('palette').classList.add('hidden');
    });
    group.appendChild(tapBtn);

    const gpsBtn = document.createElement('button');
    gpsBtn.type = 'button';
    gpsBtn.className = 'pill wide cp-method';
    gpsBtn.innerHTML = '<span class="cp-glyph">⌖</span><span>Use my GPS position</span>';
    gpsBtn.title = 'Place the point at your current GPS fix';
    gpsBtn.addEventListener('click', placeControlPointAtGps);
    group.appendChild(gpsBtn);
  }
  scroll.appendChild(group);
  el.appendChild(scroll);

  const foot = document.createElement('div');
  foot.className = 'palette-foot';
  if (cpMode !== 'choose') {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'pill wide';
    back.textContent = 'Back';
    back.addEventListener('click', () => setCpMode('choose'));
    foot.appendChild(back);
  }
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'pill wide';
  cancel.textContent = 'Cancel';
  cancel.title = 'Stop placing observation points and switch to Select';
  cancel.addEventListener('click', () => store.setTool('select'));
  foot.appendChild(cancel);
  el.appendChild(foot);
}

/*
 * DÓNDE VA UN DATO MANUAL: en el toque o en el GPS.
 *
 * Con Manual el toque en el mapa colocaba el dato en el acto. En terreno lo
 * normal es estar parado sobre el afloramiento que se acaba de medir, y ahí el
 * receptor acierta mejor que el dedo; y un toque para mirar el mapa creaba un
 * dato sin querer. Ahora cada dato pregunta antes: Tap (el próximo toque lo
 * coloca) o GPS (va a la posición actual). La elección vive en el store
 * (`measurePlace`) porque es lo que decide si un toque crea algo.
 *
 * Puesto el punto, se abre el cuadro de rumbo y manteo (`syncDipDialog`).
 */
let dipGpsTimer = null;
const DIP_GPS_WAIT_MS = 30000;

function stopDipGpsWait() {
  if (dipGpsTimer) clearInterval(dipGpsTimer);
  dipGpsTimer = null;
}

/** Pone el dato manual en la posición del GPS, si ya hay una. */
function placeManualDipAtGps() {
  const tomar = () => {
    const fix = mapBridge && mapBridge.getGpsFix();
    if (!fix) return false;
    stopDipGpsWait();
    store.setPendingDip({
      lngLat: fix.lngLat,
      // Lo que vale la posición: sin esto no se distingue después un dato
      // anclado a ±3 m de uno a ±40 m.
      quality: { gpsAccuracy: Math.round(fix.accuracy) },
    });
    return true;
  };
  if (tomar()) return;
  if (!mapBridge) return;
  if (!mapBridge.isGpsActive()) mapBridge.locateMe();
  store.setMeasurePlace('gps');
  const desde = Date.now();
  stopDipGpsWait();
  dipGpsTimer = setInterval(() => {
    const st = store.getState();
    if (st.tool !== 'measure' || st.measureMethod !== 'manual' || st.measurePlace !== 'gps') {
      stopDipGpsWait();
      return;
    }
    if (tomar()) return;
    if (Date.now() - desde > DIP_GPS_WAIT_MS) {
      stopDipGpsWait();
      showBanner('No GPS fix yet — check location permission, or tap the map instead.', 'warn');
      store.setMeasurePlace(null);
    }
  }, 500);
}

/** Quita el aviso «elige dónde va el dato» si es el que está puesto. */
const DIP_PLACE_NUDGE = 'Choose where the dip goes first: Tap on the map, or your GPS position.';
function dismissDipPlaceNudge() {
  if ([DIP_PLACE_NUDGE, tr(DIP_PLACE_NUDGE)].includes($('banner-text').textContent) && !$('banner').classList.contains('hidden')) {
    $('banner-close').click();
  }
}

/**
 * El cuadro de rumbo y manteo, abierto mientras haya un `pendingDip`.
 *
 * Los campos parten EN BLANCO: con un valor puesto, confirmar sin mirar
 * dejaría en el mapa una medida que nadie tomó. Y lo que se sale de rango se
 * avisa en vez de recortarse, porque 95° de manteo es un error de tecleo y no
 * un plano vertical.
 */
let dipDialogOpenedAt = 0;

function syncDipDialog() {
  const dlg = $('dip-dialog');
  const pending = store.getState().pendingDip;
  if (!pending) {
    if (dlg.open) dlg.close();
    return;
  }
  if (dlg.open) return;
  const tipo = STRUCTURE_TYPE_BY_ID.get(store.getState().measureType);
  $('dip-dialog-surface').textContent = tipo ? tipo.label : '';
  buildDipDialogFields(null, null);
  dipDialogOpenedAt = Date.now();
  dlg.showModal();
  $('dip-dialog-fields').querySelector('input').focus();
}

function buildDipDialogFields(strike, dip) {
  const box = $('dip-dialog-fields');
  const sinUso = () => {};
  box.replaceChildren(
    ...planeFields(strike, dip, { strike: sinUso, dip: sinUso }),
    notationChip(),
  );
  const dd = store.getState().planeNotation === NOTATION_DIPDIR;
  $('dip-dialog-hint').textContent = dd
    ? 'Direction the plane dips toward, 0–360° from north'
    : 'Right-hand rule: the plane dips to the right of the strike direction';
  $('dip-dialog-error').textContent = '';
}

/** Lo escrito en el cuadro, en RHR; `null` lo que falta o se sale de rango. */
function readDipDialog(notation = store.getState().planeNotation) {
  const inputs = [...$('dip-dialog-fields').querySelectorAll('input')];
  const dd = notation === NOTATION_DIPDIR;
  const [azInput, dipInput] = dd ? [inputs[1], inputs[0]] : inputs;
  const leer = (input, max) => {
    const v = input.value.trim() === '' ? NaN : Number(input.value);
    return v >= 0 && v <= max ? v : null;
  };
  const az = leer(azInput, 360);
  return {
    strike: az !== null && dd ? strikeFromDipDir(az) : az,
    dip: leer(dipInput, 90),
    azInput,
    dipInput,
  };
}

function wireDipDialog() {
  const dlg = $('dip-dialog');
  // El toque que puso el punto puede traer detrás un clic sintético, que
  // caería sobre el cuadro recién abierto: no debe confirmar ni cancelar.
  const rebote = () => Date.now() - dipDialogOpenedAt < 350;
  const cancelar = () => {
    // Con el GPS se vuelve a la pregunta; con Tap, el próximo toque lo pone.
    if (store.getState().measurePlace === 'gps') store.setMeasurePlace(null);
    store.setPendingDip(null);
  };
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    cancelar();
  });
  $('dip-dialog-cancel').addEventListener('click', () => {
    if (!rebote()) cancelar();
  });
  // Los atajos de una letra no deben cambiar de herramienta detrás del cuadro.
  dlg.addEventListener('keydown', (e) => e.stopPropagation());
  $('dip-dialog-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (rebote()) return;
    const { strike, dip, azInput, dipInput } = readDipDialog();
    if (strike === null || dip === null) {
      $('dip-dialog-error').textContent =
        strike === null
          ? store.getState().planeNotation === NOTATION_DIPDIR
            ? 'Enter a dip azimuth between 0 and 360°.'
            : 'Enter a strike between 0 and 360°.'
          : 'Enter a dip between 0 and 90°.';
      (strike === null ? azInput : dipInput).focus();
      return;
    }
    store.commitPendingDip({ strike, dip });
  });
}

/** Pie de la paleta de Manual: la pregunta Tap/GPS, o en qué paso se está. */
function buildDipPlaceFoot(el, s) {
  const foot = document.createElement('div');
  foot.className = 'palette-foot dip-place';
  const label = document.createElement('span');
  label.className = 'palette-label';
  const boton = (html, title, onClick, extra = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `pill wide ${extra}`.trim();
    b.innerHTML = html;
    b.title = title;
    b.addEventListener('click', onClick);
    foot.appendChild(b);
    return b;
  };
  if (s.measurePlace === 'tap' || s.measurePlace === 'gps') {
    label.textContent = s.measurePlace === 'tap' ? 'Now tap the map' : 'Waiting for GPS…';
    foot.appendChild(label);
    boton('Back', 'Choose tap or GPS again', () => store.setMeasurePlace(null));
  } else {
    label.textContent = 'Place the dip at';
    foot.appendChild(label);
    boton(
      '<span class="cp-glyph">☝</span><span>Tap</span>',
      'Place the dip where you tap on the map',
      () => {
        store.setMeasurePlace('tap');
        // En el teléfono la hoja tapa medio mapa: se esconde para dejar tocar.
        if (isCompactLayout()) $('palette').classList.add('hidden');
      },
      'cp-method',
    );
    boton(
      '<span class="cp-glyph">⌖</span><span>GPS</span>',
      'Place the dip at your current GPS position',
      placeManualDipAtGps,
      'cp-method',
    );
  }
  el.appendChild(foot);
}

function buildPalette() {
  const el = $('palette');
  const s = store.getState();
  el.replaceChildren();
  // El punto de control lleva bastantes más campos que el resto de las
  // paletas —incluida una nota larga— y los 106 px de siempre los apretaría
  // sin remedio; con esta única marca, ningún otro `return` de la función se
  // olvida de quitarla al salir de la herramienta.
  el.classList.toggle('palette-wide', s.tool === 'control-point' && !s.layerEdit);
  el.classList.remove('palette-form');

  // En una capa importada no hay tipos ni unidades de FieldDraw que elegir:
  // solo queda el modo de los nodos.
  if (s.layerEdit && s.tool !== 'vertices') {
    el.classList.add('hidden');
    return;
  }

  // La herramienta de nodos no elige tipo, pero sí modo de edición.
  if (s.tool === 'vertices') {
    el.classList.remove('hidden');
    const scroll = document.createElement('div');
    scroll.className = 'palette-scroll';
    const group = document.createElement('div');
    group.className = 'palette-group';
    const gl = document.createElement('span');
    gl.className = 'palette-label';
    gl.textContent = 'Edit Nodes';
    group.appendChild(gl);
    for (const m of VERTEX_MODES) {
      group.appendChild(
        chip({
          label: m.label,
          title: m.help,
          glyph: m.glyph,
          active: s.vertexMode === m.id,
          onClick: () => store.setVertexMode(m.id),
        }),
      );
    }
    scroll.appendChild(group);
    el.appendChild(scroll);
    return;
  }

  // Rumbo y manteo: método, superficie medida y, con brújula, los números.
  if (s.tool === 'measure') {
    el.classList.remove('hidden');
    const scroll = document.createElement('div');
    scroll.className = 'palette-scroll';

    const metodos = paletteGroup(scroll, 'Method');
    for (const m of MEASURE_METHODS) {
      metodos.appendChild(
        chip({
          label: m.short,
          title: m.help,
          glyph: m.glyph,
          active: s.measureMethod === m.id,
          onClick: () => {
            store.setMeasureMethod(m.id);
            /*
             * Elegido el método, el panel ya dijo lo que tenía que decir: se
             * esconde para dejarle sitio al mapa —o, con Device, al panel de
             * la brújula—. Sigue pudiéndose reabrir desde Create ▸ Dip para
             * tocar Surface o Unit otra vez.
             *
             * Salvo que Device se haya revertido solo por falta de GPS: ahí
             * el método vigente ya no es el que se tocó, y esconder el panel
             * dejaría sin cómo elegir otro sin salir de la herramienta y
             * volver a entrar.
             */
            // Manual tampoco: lo que sigue es la pregunta Tap/GPS, que vive
            // en el pie de esta misma paleta.
            if (store.getState().measureMethod === m.id && m.id !== 'manual') {
              $('palette').classList.add('hidden');
            }
          },
        }),
      );
    }

    const tipos = paletteGroup(scroll, 'Surface');
    for (const t of STRUCTURE_TYPES) {
      tipos.appendChild(
        chip({
          label: t.short,
          title: t.label,
          color: t.color,
          swatch: true,
          active: s.measureType === t.id,
          onClick: () => store.setMeasureType(t.id),
        }),
      );
    }

    /*
     * Un plano de falla pregunta su cinemática en cuanto se elige: el
     * símbolo la dibuja —bola, diente, medias flechas— y sin ella Flt sería
     * una superficie más.
     */
    if (s.measureType === 'fault-plane') {
      const sentido = paletteGroup(scroll, 'Fault type');
      for (const f of FAULT_SENSES) {
        sentido.appendChild(
          chip({
            label: f.short,
            title: `${f.label} fault`,
            active: s.measureFaultSense === f.id,
            onClick: () => store.setMeasureFaultSense(f.id),
          }),
        );
      }
    }

    /*
     * Plano + línea: Flt con su estría, S₁ con su lineación L₁. La línea se
     * anota como trend/plunge y viaja con la misma medida, no como un punto
     * aparte: son una sola observación sobre la misma superficie.
     */
    const lineKind = LINE_KIND_BY_STRUCTURE[s.measureType];
    if (lineKind) {
      const lin = paletteGroup(scroll, 'Plane + line');
      lin.appendChild(
        chip({
          label: `+ ${lineKind.short}`,
          title: `${lineKind.help}: record its trend and plunge with the plane`,
          glyph: '↗',
          active: s.measureLine,
          onClick: () => store.setMeasureLine(!s.measureLine),
        }),
      );
      if (s.measureLine && s.measureMethod === 'device') {
        /*
         * Device no pregunta cómo escribir la línea: el plano sale del DORSO
         * del teléfono apoyado sobre la superficie y la línea de su CANTO
         * LARGO, alineado con la estría o la lineación.
         */
        const hint = document.createElement('span');
        hint.className = 'palette-hint';
        hint.textContent = `Back flat on the plane, long edge along the ${lineKind.label.toLowerCase()}`;
        lin.appendChild(hint);
      } else if (s.measureLine) {
        for (const [mode, label, title] of [
          ['trend', 'T/P', 'Type the trend and plunge of the line'],
          ['rake', 'Rake', 'Type the rake within the plane, from the right-hand-rule strike (0–180°); it is converted to trend and plunge'],
        ]) {
          lin.appendChild(
            chip({
              label,
              title,
              active: s.measureLineMode === mode,
              onClick: () => store.setMeasureLineMode(mode),
            }),
          );
        }
        if (s.measureLineMode === 'rake') {
          lin.appendChild(
            numberField('Rake', s.manualRake, { min: 0, max: 180, step: 1 }, (v) => store.setManualRake(v)),
          );
        } else {
          lin.appendChild(
            numberField('Trend', s.manualTrend, { min: 0, max: 359.9, step: 1 }, (v) => store.setManualTrend(v)),
          );
          lin.appendChild(
            numberField('Plunge', s.manualPlunge, { min: 0, max: 90, step: 1 }, (v) => store.setManualPlunge(v)),
          );
        }
      }
    }

    // En la columna angosta de la paleta cinco chips serían una torre: aquí
    // va un desplegable; el menú de la medida, más ancho, sí usa los chips.
    const cal = paletteGroup(scroll, 'Quality');
    cal.appendChild(
      selectField(
        'Quality',
        [1, 2, 3, 4, 5].map((q) => ({ id: String(q), label: `${q} · ${QUALITY_HELP[q]}` })),
        s.measureQuality ? String(s.measureQuality) : '',
        (v) => store.setMeasureQuality(v === '' ? null : Number(v)),
        { empty: 'Not rated' },
      ),
    );

    const unidades = paletteGroup(scroll, 'Unit');
    unitSelect(
      unidades,
      s.units,
      s.measureUnit,
      (id) => store.setMeasureUnit(id),
      () => {
        const unit = nuevaUnidad();
        if (unit) store.setMeasureUnit(unit.id);
      },
    );

    // Invertido solo aplica a la estratificación: una foliación o una diaclasa
    // no tienen techo y muro que se puedan haber dado vuelta.
    if (s.measureType === 'bedding') {
      const inv = paletteGroup(scroll, 'Younging');
      inv.appendChild(
        chip({
          label: 'Overturned',
          title: 'Beds are upside down: the tick gets a hook back',
          glyph: '⤣',
          active: s.measureOverturned,
          onClick: () => store.setMeasureOverturned(!s.measureOverturned),
        }),
      );
    }

    el.appendChild(scroll);
    if (s.measureMethod === 'manual') buildDipPlaceFoot(el, s);
    return;
  }

  /*
   * Punto de control, en dos pasos: primero dónde (toque o GPS), después el
   * formulario con lo que llevará el punto. En un teléfono el formulario
   * ocupa la pantalla entera (`.palette-form`): son seis campos y una nota
   * larga, y en una hoja de un tercio de pantalla no se leía ni la mitad.
   *
   * La paleta NO se reconstruye mientras se escribe —los campos de texto no
   * están entre las claves que la repintan— porque rehacerla en cada tecla le
   * quitaría el foco al campo a la primera letra.
   */
  if (s.tool === 'control-point') {
    el.classList.remove('hidden');
    const pending = s.pendingControlPoint;
    el.classList.toggle('palette-form', !!pending);
    if (!pending) {
      buildControlPointChooser(el);
      return;
    }
    stopCpGpsWait();
    const scroll = document.createElement('div');
    scroll.className = 'palette-scroll';

    const where = document.createElement('div');
    where.className = 'palette-group cp-where';
    const whereLabel = document.createElement('span');
    whereLabel.className = 'palette-label';
    whereLabel.textContent = pending.via === 'gps' ? 'Location · GPS' : 'Location · tapped';
    const coords = document.createElement('span');
    coords.className = 'cp-coords';
    coords.textContent = `${pending.lngLat[1].toFixed(6)}, ${pending.lngLat[0].toFixed(6)}`;
    where.append(whereLabel, coords);
    scroll.appendChild(where);

    const punto = paletteGroup(scroll, 'Point');
    /*
     * Prefijo + Name: con prefijo, el Name llega escrito con el siguiente
     * correlativo (DCR01, DCR02…). Cambiar el prefijo reescribe el Name solo
     * si sigue siendo el código automático o está vacío: lo escrito a mano no
     * se pisa.
     */
    let autoCode = s.controlPointName && s.controlPointName === store.nextControlPointName()
      ? s.controlPointName
      : '';
    const prefijo = textField(
      'Code prefix',
      s.controlPointPrefix,
      {
        placeholder: 'e.g. DCR',
        title:
          'Prefix for consecutive point codes: with “DCR”, each new point is named DCR01, DCR02… (the next number after the highest already on the map). Kept between points and sessions; leave empty to name points by hand',
      },
      (v) => {
        store.setControlPointField({ prefix: v });
        const input = nombre.querySelector('input');
        const actual = input.value.trim();
        if (actual && actual !== autoCode) return;
        autoCode = store.nextControlPointName();
        input.value = autoCode;
        store.setControlPointField({ name: autoCode });
      },
    );
    const nombre = textField(
      'Name',
      s.controlPointName,
      {
        placeholder: s.controlPointPrefix ? store.nextControlPointName() : 'e.g. DCR02',
        title:
          'The station or outcrop — not the sample. Goes to StraboSpot as the spot’s own name, which is what it needs when there is no sample to name it by. Filled with the next consecutive code when a prefix is set; cleared after each point',
      },
      (v) => store.setControlPointField({ name: v }),
    );
    punto.append(prefijo, nombre);

    /*
     * Muestras: tantas como dé el afloramiento, o ninguna. Cada una con su
     * código —correlativo si hay prefijo de muestras—, su descripción y su
     * propósito. Las filas se repintan solas al añadir o quitar una; al
     * escribir no, para no quitarle el foco al campo.
     */
    const muestra = paletteGroup(scroll, 'Samples');
    muestra.appendChild(
      textField(
        'Sample code prefix',
        s.controlPointSamplePrefix,
        {
          placeholder: 'e.g. ACRC',
          title:
            'Prefix for consecutive sample codes: with “ACRC”, each new sample is coded ACRC01, ACRC02… (the next number after the highest sample already on the map, counting the ones on this form). Kept between points and sessions',
        },
        (v) => store.setControlPointField({ samplePrefix: v }),
      ),
    );
    const filasMuestra = document.createElement('div');
    filasMuestra.className = 'cp-samples';
    muestra.appendChild(filasMuestra);
    const pintarMuestras = (enfocar = -1) => {
      sampleRowsEditor(filasMuestra, store.getState().controlPointSamples, {
        event: 'input',
        onField: (i, patch) => store.updatePendingSample(i, patch),
        onRemove: (i) => {
          store.removePendingSample(i);
          pintarMuestras();
        },
        focus: enfocar,
      });
    };
    pintarMuestras();
    const otraMuestra = document.createElement('button');
    otraMuestra.type = 'button';
    otraMuestra.className = 'pill wide';
    otraMuestra.textContent = '+ Add sample';
    otraMuestra.title = 'Add another sample taken at this point';
    otraMuestra.addEventListener('click', () => {
      store.addPendingSample();
      pintarMuestras(store.getState().controlPointSamples.length - 1);
    });
    muestra.appendChild(otraMuestra);

    const unidades = paletteGroup(scroll, 'Unit');
    unitSelect(
      unidades,
      s.units,
      s.controlPointUnit,
      (id) => store.setControlPointField({ unit: id }),
      () => {
        const unit = nuevaUnidad();
        if (unit) store.setControlPointField({ unit: unit.id });
      },
    );

    const notas = paletteGroup(scroll, 'Notes');
    notas.appendChild(
      textareaField(
        'Notes',
        s.controlPointNote,
        {
          placeholder: 'lithology, outcrop, what you saw',
          title: 'The lithology goes here: it is prose, and it travels to StraboSpot as the spot’s notes',
          rows: 10,
          large: true,
        },
        (v) => store.setControlPointField({ note: v }),
      ),
    );

    el.appendChild(scroll);

    /*
     * Guardar y volver, SIEMPRE A LA VISTA: fuera de `.palette-scroll`, para
     * que se vean sin desplazar por mucho que crezca la nota.
     */
    const foot = document.createElement('div');
    foot.className = 'palette-foot';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'pill';
    back.textContent = 'Relocate';
    back.title = 'Discard this location and choose tap or GPS again';
    back.addEventListener('click', () => {
      cpMode = 'choose';
      store.setPendingControlPoint(null);
    });
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'pill accent';
    save.textContent = 'Save point';
    save.title = 'Create the observation point with these data';
    save.addEventListener('click', () => {
      const p = store.getState().pendingControlPoint;
      if (!p) return;
      store.createControlPoint({ lngLat: p.lngLat, altitude: p.altitude });
      showBanner('Observation point saved.', 'info');
    });
    foot.append(back, save);
    el.appendChild(foot);
    return;
  }

  // Estas herramientas no crean elementos, así que no hay tipo que escoger.
  if (['navigate', 'select', 'cut', 'reshape', 'profile'].includes(s.tool)) {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');

  // Fila de certeza: tres chips minúsculos arriba del todo. Con un tipo de
  // certeza acotada (los pliegues) los otros dos se ven pero no se pueden
  // pulsar: dejarlos a la vista explica la regla, esconderlos solo desconcierta.
  const soloObservado = s.tool === 'line' && isObservedOnly(s.lineType);
  const certRow = document.createElement('div');
  certRow.className = 'palette-row certainty-row';
  for (const c of CERTAINTIES) {
    const bloqueado = soloObservado && c.id !== 'observed';
    certRow.appendChild(
      chip({
        label: c.short,
        title: bloqueado
          ? `${LINE_TYPE_BY_ID.get(s.lineType).label} is only mapped as observed`
          : c.label,
        color: '#e6edf3',
        dash: c.dash,
        active: s.certainty === c.id,
        disabled: bloqueado,
        cls: 'certainty',
        onClick: () => store.setCertainty(c.id),
      }),
    );
  }
  el.appendChild(certRow);

  const scroll = document.createElement('div');
  scroll.className = 'palette-scroll';
  const activeDash = (CERTAINTY_BY_ID.get(s.certainty) || {}).dash ?? null;

  if (s.tool === 'line') {
    for (const g of LINE_GROUPS) {
      const items = LINE_TYPES.filter((x) => x.group === g);
      if (!items.length) continue;
      const group = document.createElement('div');
      group.className = 'palette-group';
      const gl = document.createElement('span');
      gl.className = 'palette-label';
      gl.textContent = g;
      group.appendChild(gl);
      for (const t of items) {
        group.appendChild(
          chip({
            label: t.short,
            title: t.label,
            color: effectiveLineColor(t.id, s.ornaments),
            // Un pliegue se dibuja siempre continuo, sea cual sea la certeza
            // activa: la muestra tiene que enseñar eso y no el patrón de otro.
            dash: isObservedOnly(t.id) ? null : activeDash,
            active: s.lineType === t.id,
            onClick: () => {
              store.setLineType(t.id);
              /*
               * Solo en móvil: elegido el tipo, la paleta ya dijo lo que
               * tenía que decir y en una pantalla de teléfono es medio mapa
               * tapado por gusto. En tablet y PC se queda —ahí cabe de sobra
               * y cambiar de tipo entre trazo y trazo es cómodo con ella
               * abierta.
               */
              if (isCompactLayout()) $('palette').classList.add('hidden');
            },
          }),
        );
      }
      scroll.appendChild(group);
    }
  } else {
    const group = document.createElement('div');
    group.className = 'palette-group';
    const gl = document.createElement('span');
    gl.className = 'palette-label';
    gl.textContent = 'Units';
    group.appendChild(gl);
    for (const u of s.units) {
      group.appendChild(
        chip({
          label: u.code || u.name.slice(0, 8),
          title: `${u.name}${u.code ? ` (${u.code})` : ''}`,
          color: u.color,
          swatch: true,
          active: s.polygonType === u.id,
          onClick: () => {
            store.setPolygonType(u.id);
            if (isCompactLayout()) $('palette').classList.add('hidden');
          },
        }),
      );
    }
    const edit = document.createElement('button');
    edit.className = 'chip ghost';
    edit.textContent = '+ Edit';
    edit.title = 'Open the units module';
    edit.addEventListener('click', () => $('units-panel').classList.add('open'));
    group.appendChild(edit);

    const crear = document.createElement('button');
    crear.className = 'chip ghost';
    crear.textContent = '+ Create unit';
    crear.title = 'Add a new geological unit';
    crear.addEventListener('click', () => {
      $('units-panel').classList.add('open');
      // El campo de nombre puede quedar tapado si ya hay muchas unidades en
      // la lista: se enfoca y se lleva a la vista para poder escribir de una.
      requestAnimationFrame(() => {
        const input = $('new-unit-name');
        input.scrollIntoView({ block: 'center', behavior: 'smooth' });
        input.focus();
      });
    });
    group.appendChild(crear);
    scroll.appendChild(group);
  }
  el.appendChild(scroll);
}

/* ---------- módulo de unidades ---------- */

function renderUnits() {
  const list = $('unit-list');
  const s = store.getState();
  list.replaceChildren();

  $('unit-labels').checked = !!s.unitLabels;

  for (const u of s.units) {
    const li = document.createElement('li');
    li.className = 'unit-row';

    const color = document.createElement('input');
    color.type = 'color';
    color.value = u.color;
    color.setAttribute('aria-label', `Colour of ${u.name}`);
    color.addEventListener('input', () => store.updateUnit(u.id, { color: color.value }));

    const name = document.createElement('input');
    name.type = 'text';
    name.value = u.name;
    name.className = 'unit-name';
    name.setAttribute('aria-label', 'Name');
    name.addEventListener('change', () => store.updateUnit(u.id, { name: name.value }));

    const code = document.createElement('input');
    code.type = 'text';
    code.value = u.code;
    code.className = 'unit-code';
    code.maxLength = 12;
    code.setAttribute('aria-label', 'Code');
    code.addEventListener('change', () => store.updateUnit(u.id, { code: code.value }));

    const del = document.createElement('button');
    del.className = 'icon-btn';
    del.textContent = '✕';
    del.title = 'Remove unit';
    del.disabled = s.units.length <= 1;
    del.addEventListener('click', () => store.removeUnit(u.id));

    li.append(color, name, code, del);
    list.appendChild(li);
  }
}

/* ---------- módulo de simbología de línea ---------- */

/**
 * El panel ajusta por GRUPO y no tipo por tipo.
 *
 * Los once tipos de línea repetían los mismos controles: tres contactos con el
 * mismo negro y el mismo grosor, cinco fallas con el mismo azul, dos pliegues
 * con las mismas flechas. Eso obligaba a mover once veces el mismo deslizador
 * para engordar «las fallas», y dejaba abierta la puerta a que una normal y una
 * inversa acabaran con dos azules casi iguales. Aquí cada grupo lleva un solo
 * color y un solo grosor, y los ornamentos se ajustan por FAMILIA —los ticks
 * de las fallas de manteo, las medias flechas de las de rumbo, las flechas de
 * los pliegues—, que es lo que de verdad se ve distinto en el mapa.
 *
 * El modelo sigue guardando cada tipo por separado (el proyecto, el QML y el
 * GeoPackage no cambian): el panel escribe el mismo valor en todos los del
 * grupo, y muestra el del primero.
 */
const SYMB_GROUPS = [
  {
    group: 'Contacts',
    types: ['stratigraphic-contact', 'intrusive-contact', 'structural-contact'],
    families: [],
  },
  {
    group: 'Faults',
    types: ['thrust-fault', 'normal-fault', 'dextral-fault', 'sinistral-fault', 'undefined-fault'],
    families: [
      {
        label: 'Thrust & normal ticks',
        types: ['thrust-fault', 'normal-fault'],
        fields: ['size', 'spacing', 'offset'],
      },
      {
        label: 'Strike-slip arrows',
        types: ['dextral-fault', 'sinistral-fault'],
        fields: ['size', 'spacing', 'gap'],
      },
    ],
  },
  {
    group: 'Folds',
    types: ['antiform', 'synform'],
    families: [{ label: 'Axis arrows', types: ['antiform', 'synform'], fields: ['size', 'spacing'] }],
  },
  { group: 'Dykes', types: ['dike'], families: [] },
];

const SYMB_FIELDS = new Map(
  [
    { key: 'width', label: 'Width', fmt: (v) => `${v.toFixed(2)}×` },
    { key: 'size', label: 'Size', fmt: (v) => `${v.toFixed(2)}×` },
    { key: 'spacing', label: 'Spacing', fmt: (v) => `${v} px` },
    { key: 'offset', label: 'Position', fmt: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} px` },
    { key: 'gap', label: 'Separation', fmt: (v) => `${v.toFixed(1)} px` },
    { key: 'minzoom', label: 'Ornaments from zoom', fmt: (v) => `z${v}` },
  ].map((f) => [f.key, f]),
);

/**
 * Mientras se arrastra un deslizador del panel, el cambio NO lo reconstruye:
 * rehacer la lista a cada `input` soltaría el deslizador bajo el dedo.
 */
let symbEditing = false;
function setSymb(types, patch) {
  symbEditing = true;
  try {
    store.setOrnamentGroup(types, patch);
  } finally {
    symbEditing = false;
  }
}

function symbField(types, key, value, what) {
  const field = SYMB_FIELDS.get(key);
  const lim = ORNAMENT_LIMITS[key];
  const row = document.createElement('label');
  row.className = 'symb-field';

  const name = document.createElement('span');
  name.textContent = field.label;

  const range = document.createElement('input');
  range.type = 'range';
  range.min = String(lim.min);
  range.max = String(lim.max);
  range.step = String(lim.step);
  range.value = String(value);
  range.setAttribute('aria-label', `${field.label} of ${what}`);

  const num = document.createElement('span');
  num.className = 'num';
  num.textContent = field.fmt(value);

  range.addEventListener('input', () => {
    const v = Number(range.value);
    num.textContent = field.fmt(v);
    setSymb(types, { [key]: v });
  });

  row.append(name, dragSlider(range), num);
  return row;
}

/**
 * La muestra de color es el propio selector: en una tablet, tocar el cuadrito
 * y que se abra la rueda del sistema es el gesto que uno intenta igual. El
 * cambio se aplica en `input` para que se vea en el mapa mientras se arrastra.
 */
function symbColor(types, value, label) {
  const input = document.createElement('input');
  input.type = 'color';
  input.className = 'swatch swatch-input';
  input.value = value;
  input.title = `Colour of ${label}`;
  input.setAttribute('aria-label', `Colour of ${label}`);
  input.addEventListener('input', () => setSymb(types, { color: input.value }));
  return input;
}

function renderSymbology() {
  if (symbEditing) return;
  const list = $('symbology-list');
  const { ornaments } = store.getState();
  list.replaceChildren();

  for (const g of SYMB_GROUPS) {
    const types = g.types.filter((t) => ornaments[t]);
    if (types.length === 0) continue;
    const first = ornaments[types[0]];

    const li = document.createElement('li');
    li.className = 'symb-row';

    const head = document.createElement('div');
    head.className = 'symb-head';
    const name = document.createElement('strong');
    name.textContent = g.group;
    const sub = document.createElement('span');
    sub.className = 'symb-types';
    sub.textContent = types.map((t) => LINE_TYPE_BY_ID.get(t).short).join(' · ');
    head.append(
      symbColor(types, effectiveLineColor(types[0], ornaments), g.group.toLowerCase()),
      name,
      sub,
    );
    li.appendChild(head);
    li.appendChild(symbField(types, 'width', first.width, g.group.toLowerCase()));

    for (const fam of g.families) {
      const ft = fam.types.filter((t) => ornaments[t]);
      if (ft.length === 0) continue;
      const cab = document.createElement('div');
      cab.className = 'symb-family';
      cab.textContent = fam.label;
      li.appendChild(cab);
      for (const key of fam.fields) {
        if (!(key in ornaments[ft[0]])) continue;
        li.appendChild(symbField(ft, key, ornaments[ft[0]][key], fam.label.toLowerCase()));
      }
    }

    // Un solo umbral de zoom para todos los ornamentos del grupo: a escala
    // regional se apagan juntos, o el mapa enseñaría dientes sin flechas.
    const conZoom = types.filter((t) => 'minzoom' in ornaments[t]);
    if (conZoom.length) {
      li.appendChild(
        symbField(conZoom, 'minzoom', ornaments[conZoom[0]].minzoom, `${g.group.toLowerCase()} ornaments`),
      );
    }
    list.appendChild(li);
  }
}

/* ---------- panel de capas ---------- */

const layerRows = new Map();

const TABLE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 5h18v14H3zM3 10h18M3 14.5h18M9 5v14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

const STYLE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 4h7v7H4z" fill="#f59e0b"/><path d="M13 4h7v7h-7z" fill="#38bdf8"/><path d="M4 13h7v7H4z" fill="#a3e635"/><path d="M13 13h7v7h-7z" fill="#f472b6"/></svg>';

function layerRow(layer) {
  const li = document.createElement('li');
  if (layer.kind === 'imported') li.classList.add('layer-imported');
  const medidasPropias = layer.kind === store.DIP_LAYER_KIND;
  if (medidasPropias) li.classList.add('layer-dips-own');
  else if (!store.DRAWING_KINDS.has(layer.kind)) li.dataset.item = `L:${layer.id}`;

  const head = document.createElement('div');
  head.className = 'layer-head';

  const toggle = document.createElement('label');
  toggle.className = 'layer-toggle';
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = layer.visible;
  cb.addEventListener('change', () => store.setLayerVisible(layer.id, cb.checked));
  const name = document.createElement('span');
  name.className = 'layer-name';
  name.textContent = layer.label;
  name.title = layer.label;
  toggle.append(cb, name);

  const move = document.createElement('div');
  move.className = 'layer-move';
  let sync = null;
  if (layer.kind === 'strabo') {
    /*
     * Un dataset de StraboSpot: el ojo enciende y apaga —también lo que ya
     * pasó al dibujo—, el candado elige el dataset que se edita (uno a la
     * vez) y la ✕ lo quita. El color es el de su capa, para reconocer de un
     * vistazo de quién es cada traza.
     */
    toggle.classList.add('strabo-row');
    const sw = document.createElement('span');
    sw.className = 'layer-swatch';
    sw.style.background = layer.color || '#7E57C2';
    toggle.insertBefore(sw, name);
    const eye = document.createElement('button');
    eye.className = 'icon-btn strabo-btn';
    eye.addEventListener('click', () => {
      const actual = store.getState().layers.find((l) => l.id === layer.id);
      store.setLayerVisible(layer.id, !(actual && actual.visible));
    });
    const lock = document.createElement('button');
    lock.className = 'icon-btn strabo-btn';
    lock.addEventListener('click', () => toggleStraboLock(layer.straboKey));
    const del = document.createElement('button');
    del.className = 'icon-btn';
    del.textContent = '✕';
    del.title = 'Remove this dataset from the map';
    del.setAttribute('aria-label', `Remove ${layer.label}`);
    del.addEventListener('click', () => removeStraboDatasetAsk(layer.straboKey));
    move.append(eye, lock, del);
    sync = (l) => {
      const d = store.getState().straboDatasets.find((x) => x.key === l.straboKey);
      const locked = !d || d.locked;
      eye.textContent = l.visible ? '👁' : '◌';
      eye.title = l.visible ? 'Hide this dataset' : 'Show this dataset';
      eye.setAttribute('aria-label', `${l.visible ? 'Hide' : 'Show'} ${l.label}`);
      eye.classList.toggle('active', l.visible);
      lock.textContent = locked ? '🔒' : '🔓';
      lock.title = locked
        ? 'Locked: view only. Tap to edit this dataset (others stay as they are — several can be open at once)'
        : 'Open for editing. Tap to lock it again';
      lock.setAttribute('aria-label', `${locked ? 'Unlock' : 'Lock'} ${l.label}`);
      lock.classList.toggle('active', !locked);
      name.textContent = locked ? l.label : `${l.label} · editing`;
    };
  }
  if (medidasPropias) {
    const ren = document.createElement('button');
    ren.className = 'icon-btn';
    ren.textContent = '✎';
    ren.title = 'Rename this layer';
    ren.addEventListener('click', () => {
      const actual = store.getState().layers.find((x) => x.id === layer.id);
      const n = window.prompt('Layer name:', actual ? actual.label : '');
      if (n && n.trim()) store.renameDipLayer(layer.dipLayer, n);
    });
    const del = document.createElement('button');
    del.className = 'icon-btn';
    del.textContent = '✕';
    del.title = 'Delete this layer and its measurements';
    del.addEventListener('click', () => {
      const s = store.getState();
      const actual = s.layers.find((x) => x.id === layer.id);
      const n = s.features.filter((f) => f.properties.dipLayer === layer.dipLayer).length;
      if (actual && window.confirm(`Delete the layer “${actual.label}” and its ${n} measurement(s)?`)) {
        store.removeDipLayer(layer.dipLayer);
      }
    });
    move.append(ren, del);
    sync = (l) => {
      name.textContent = l.label;
      name.title = l.label;
      cb.setAttribute('aria-label', l.label);
      ren.setAttribute('aria-label', `Rename ${l.label}`);
      del.setAttribute('aria-label', `Delete ${l.label}`);
    };
  }
  let group = null;
  if (layer.kind === 'imported') {
    /*
     * A qué grupo va. Un desplegable nativo y no un menú propio: en el iPad
     * abre el selector del sistema, cómodo con el dedo, y no ocupa sitio.
     */
    const carpeta = document.createElement('select');
    carpeta.className = 'layer-group-select';
    carpeta.title = 'Put this layer in a group';
    carpeta.setAttribute('aria-label', `Group of ${layer.label}`);
    const rellenar = () => {
      const actual = store.getState().layers.find((x) => x.id === layer.id);
      carpeta.replaceChildren();
      groupOptions(carpeta);
      carpeta.value = (actual && actual.groupId) || '';
    };
    carpeta.addEventListener('focus', rellenar);
    carpeta.addEventListener('pointerdown', rellenar);
    carpeta.addEventListener('change', () => {
      const v = carpeta.value;
      const actual = store.getState().layers.find((x) => x.id === layer.id);
      if (v === '__new__') {
        const n = window.prompt('New group name:', '');
        if (n && n.trim()) store.setLayerGroup(layer.id, null, { newName: n.trim(), parentId: (actual && actual.groupId) || null });
      } else {
        store.setLayerGroup(layer.id, v || null);
      }
      rellenar();
    });
    rellenar();
    // El desplegable va invisible sobre un botón con la carpeta: se ve como
    // los demás botones de la fila y el toque abre el selector del sistema.
    const wrap = document.createElement('span');
    wrap.className = 'icon-btn select-btn';
    wrap.textContent = '📁';
    wrap.title = carpeta.title;
    wrap.appendChild(carpeta);
    group = (l) => {
      wrap.classList.toggle('active', !!l.groupId);
      if (document.activeElement !== carpeta) {
        const opts = [...carpeta.options].map((o) => o.value);
        if (l.groupId && !opts.includes(l.groupId)) rellenar();
        else carpeta.value = l.groupId || '';
      }
    };
    move.appendChild(wrap);
    /*
     * Adoptar la capa. Va aquí y no en el menú de propiedades porque es una
     * operación sobre la CAPA entera, no sobre un elemento: lo que decide es
     * si ese mapa se va a seguir usando como referencia o se va a continuar.
     */
    const editar = document.createElement('button');
    editar.className = 'icon-btn';
    editar.textContent = '✎';
    editar.title = 'Edit this layer: in its own GeoPackage format, or converted to FieldDraw';
    editar.setAttribute('aria-label', `Edit ${layer.label}`);
    editar.addEventListener('click', () => openLayerEditMenu(layer.id));
    move.appendChild(editar);
    sync = (l) => {
      const s = store.getState();
      const capa = s.imported.find((x) => x.id === l.id);
      const abierta = !!s.layerEdit && s.layerEdit.id === l.id;
      editar.classList.toggle('active', abierta);
      // Dos GeoPackage con una capa del mismo nombre: se dice de cuál es cada una.
      const archivo = (capa && capa.sourceFile) || '';
      const repetida =
        archivo && s.imported.some((x) => x.label === l.label && x.id !== l.id && x.sourceKey !== capa.sourceKey);
      const rotulo = repetida ? `${l.label} (${archivo.replace(/\.(gpkg|geopackage)$/i, '')})` : l.label;
      name.title = archivo ? `${l.label} — ${archivo}` : l.label;
      if (abierta) name.textContent = `${rotulo} · editing`;
      else name.textContent = capa && layerChanges(capa).total ? `${rotulo} · edited` : rotulo;
    };
  }
  if (layer.kind === 'imported' || layer.kind === 'tiles') {
    const del = document.createElement('button');
    del.className = 'icon-btn';
    del.textContent = '✕';
    del.title = layer.kind === 'tiles' ? 'Remove offline map' : 'Remove imported layer';
    del.setAttribute('aria-label', `Remove ${layer.label}`);
    del.addEventListener('click', () => {
      if (layer.kind !== 'tiles') {
        store.removeImported(layer.id);
        return;
      }
      store.removeTileSet(layer.id);
      // Quitar el mapa de la sesión es también decidir que no vuelva mañana.
      forgetImportedFile(layer.id).catch(() => {});
    });
    move.appendChild(del);
  }
  /*
   * Las tres capas del dibujo no se reordenan entre sí: unidades debajo,
   * trazas encima, medidas al final. No es una preferencia — cualquier otro
   * orden esconde las trazas bajo el relleno de las unidades.
   */
  const fijo = store.DRAWING_KINDS.has(layer.kind) || medidasPropias;
  const ajuste = isRasterLayer(layer) ? adjustPanel(layer) : null;
  if (ajuste) move.appendChild(ajuste.button);
  let up = null;
  let down = null;
  if (!fijo) {
    up = document.createElement('button');
    up.className = 'icon-btn';
    up.textContent = '▲';
    up.setAttribute('aria-label', `Move ${layer.label} up`);
    up.addEventListener('click', () => store.moveLayer(layer.id, -1));
    down = document.createElement('button');
    down.className = 'icon-btn';
    down.textContent = '▼';
    down.setAttribute('aria-label', `Move ${layer.label} down`);
    down.addEventListener('click', () => store.moveLayer(layer.id, 1));
  }

  head.append(toggle, move);

  const opacity = document.createElement('div');
  opacity.className = 'layer-opacity';
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0';
  range.max = '1';
  range.step = '0.02';
  range.value = String(layer.opacity);
  range.setAttribute('aria-label', `Opacity of ${layer.label}`);
  const pct = document.createElement('span');
  pct.className = 'opacity-value';
  pct.textContent = `${Math.round(layer.opacity * 100)}%`;
  range.addEventListener('input', () => {
    pct.textContent = `${Math.round(Number(range.value) * 100)}%`;
    store.setLayerOpacity(layer.id, Number(range.value));
  });
  opacity.append(dragSlider(range), pct);
  // Las flechas van aquí abajo: arriba le quitaban el sitio al nombre.
  if (up) {
    const flechas = document.createElement('div');
    flechas.className = 'layer-arrows';
    flechas.append(up, down);
    opacity.append(flechas);
  }

  li.append(head);
  // La opacidad de las medidas es una sola, la de «Dips».
  if (!medidasPropias) li.append(opacity);
  if (ajuste) li.appendChild(ajuste.panel);
  /*
   * La tabla y la simbología, con su nombre escrito y en su propia línea. Como
   * iconos sueltos entre la carpeta, el ✎ y la ✕ no se encontraban, y le
   * quitaban sitio al nombre de la capa.
   */
  if (layer.kind === 'imported') {
    const fila = document.createElement('div');
    fila.className = 'layer-actions';
    const boton = (icono, texto, rotulo, abrir) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'layer-table-btn';
      b.innerHTML = icono;
      const span = document.createElement('span');
      span.textContent = texto;
      b.append(span);
      b.setAttribute('aria-label', rotulo);
      b.addEventListener('click', () => abrir(layer.id));
      fila.append(b);
    };
    boton(TABLE_ICON, 'Attribute table', `Attribute table of ${layer.label}`, openAttrTable);
    boton(STYLE_ICON, 'Symbology', `Symbology of ${layer.label}`, openAttrStyle);
    li.appendChild(fila);
  }
  return { li, cb, range, pct, up, down, sync, group };
}

/** ¿La capa es una imagen? Los basemaps siempre; un mapa offline solo si es raster. */
function isRasterLayer(layer) {
  if (layer.kind === 'basemap') return true;
  if (layer.kind !== 'tiles') return false;
  const d = store.getState().tileSets.find((t) => t.id === layer.id);
  return !!d && d.tileKind === 'raster';
}

const ADJUST_SLIDERS = [
  ['brightness', 'Brightness'],
  ['contrast', 'Contrast'],
  ['saturation', 'Saturation'],
  ['hue', 'Hue'],
];

const fmtAdjust = (key, v) => {
  if (key === 'hue') return `${Math.round(v)}°`;
  const pct = Math.round(v * 100);
  return pct > 0 ? `+${pct}%` : `${pct}%`;
};

/**
 * Ajustes de imagen de una capa raster: un botón en la fila y un panel
 * plegable debajo del deslizador de opacidad, con los preajustes de terreno,
 * un deslizador por ajuste, invertir y volver al original.
 *
 * El panel no escucha al store: lo único que cambia estos valores es él
 * mismo, así que se refresca después de cada acción. Los deslizadores se ven
 * en vivo porque MapLibre solo cambia uniforms de la GPU (ver
 * `rasterAdjust.js`).
 */
function adjustPanel(layer) {
  const button = document.createElement('button');
  button.className = 'icon-btn layer-adjust-btn';
  // Un círculo mitad lleno, el signo habitual de brillo y contraste. En SVG y
  // no con «◐»: ese carácter no está en todas las fuentes y salía diminuto.
  button.innerHTML =
    '<svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/>' +
    '<path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>';
  button.title = 'Image adjustments: brightness, contrast, saturation, hue';
  button.setAttribute('aria-label', `Image adjustments of ${layer.label}`);
  button.setAttribute('aria-expanded', 'false');

  const panel = document.createElement('div');
  panel.className = 'layer-adjust';
  panel.hidden = true;

  const actual = () => store.rasterAdjustOf(layer.id);
  const fijar = (patch) => {
    store.setRasterAdjust(layer.id, { ...actual(), ...patch });
    refresh();
  };

  const presets = document.createElement('div');
  presets.className = 'layer-adjust-presets';
  const presetBtns = PRESETS.map((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = p.label;
    b.title = p.title;
    b.addEventListener('click', () => {
      // Tocar el preajuste activo lo quita: es la forma natural de "apagarlo".
      const ya = matchPreset(actual()) === p.id;
      store.setRasterAdjust(layer.id, ya ? NEUTRAL : p.adjust);
      refresh();
    });
    presets.appendChild(b);
    return [p.id, b];
  });
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'chip layer-adjust-reset';
  reset.textContent = 'Reset';
  reset.title = 'Back to the original image';
  reset.addEventListener('click', () => {
    store.setRasterAdjust(layer.id, NEUTRAL);
    refresh();
  });
  presets.appendChild(reset);
  panel.appendChild(presets);

  const sliders = ADJUST_SLIDERS.map(([key, label]) => {
    const r = RANGES[key];
    const row = document.createElement('label');
    row.className = 'layer-adjust-row';
    const name = document.createElement('span');
    name.className = 'layer-adjust-name';
    name.textContent = label;
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(r.min);
    input.max = String(r.max);
    input.step = String(r.step);
    input.setAttribute('aria-label', `${label} of ${layer.label}`);
    const val = document.createElement('span');
    val.className = 'opacity-value';
    input.addEventListener('input', () => fijar({ [key]: Number(input.value) }));
    // Doble toque devuelve ese ajuste a cero sin tocar los demás.
    const barra = dragSlider(input);
    barra.addEventListener('dblclick', () => {
      input.value = '0';
      fijar({ [key]: 0 });
    });
    row.append(name, barra, val);
    panel.appendChild(row);
    return { key, input, val };
  });

  const inv = document.createElement('label');
  inv.className = 'layer-adjust-row layer-adjust-invert';
  const invCb = document.createElement('input');
  invCb.type = 'checkbox';
  invCb.addEventListener('change', () => fijar({ invert: invCb.checked }));
  const invName = document.createElement('span');
  invName.textContent = 'Invert';
  inv.append(invCb, invName);
  panel.appendChild(inv);

  function refresh() {
    const a = actual();
    for (const s of sliders) {
      if (document.activeElement !== s.input) s.input.value = String(a[s.key]);
      s.val.textContent = fmtAdjust(s.key, a[s.key]);
    }
    invCb.checked = a.invert;
    const activo = matchPreset(a);
    for (const [id, b] of presetBtns) b.classList.toggle('active', id === activo);
    const neutro = isNeutral(a);
    reset.disabled = neutro;
    button.classList.toggle('active', !neutro);
  }

  button.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
    refresh();
  });
  refresh();
  return { button, panel };
}

/**
 * CÓMO SE AGRUPA EL PANEL.
 *
 * El dibujo propio primero, ya repartido en unidades, trazas y medidas —que es
 * lo que uno enciende y apaga mientras cartografía—, después lo que viene de
 * fuera, y al final los fondos, anidados bajo su propia cabecera: son muchos,
 * se eligen una vez y no tienen por qué ocupar media pantalla cada vez que se
 * abre el panel.
 *
 * `order` existe solo para el dibujo: en el mapa las unidades van DEBAJO, así
 * que en un panel que lista de arriba hacia abajo saldrían las últimas, y
 * nombrarlas en el orden en que se piensa el mapa —unidades, fallas, medidas—
 * se lee mejor que nombrarlas en el orden en que se pintan.
 */
const LAYER_GROUPS = [
  // El orden de la lista es el del mapa leído de abajo hacia arriba: las
  // unidades son el fondo y los puntos de control, lo último que se dibuja.
  {
    title: null,
    kinds: ['units', 'faults', 'dips', store.DIP_LAYER_KIND, 'control-points'],
    order: ['units', 'faults', 'dips', store.DIP_LAYER_KIND, 'control-points'],
  },
  { title: 'StraboSpot', kinds: ['strabo'] },
  { title: 'Imported layers', kinds: ['imported'] },
  { title: 'Basemaps', kinds: ['contours', 'hillshade', 'tiles', 'basemap'], nested: true },
];

/**
 * Cabeceras y listas anidadas, reutilizadas entre repintados. Si se crearan de
 * nuevo, el panel parecería distinto en cada pasada y se volvería a montar
 * entero: Safari suelta el deslizador que se está arrastrando en cuanto su fila
 * sale del documento, aunque vuelva a entrar enseguida.
 */
const groupHeaders = new Map();
const groupNests = new Map();

function groupHeader(title) {
  if (!groupHeaders.has(title)) {
    const li = document.createElement('li');
    li.className = 'layer-group';
    li.textContent = title;
    groupHeaders.set(title, li);
  }
  return groupHeaders.get(title);
}

/** Los fondos se pliegan: son muchos y casi siempre se usa uno. */
let basemapsCollapsed = loadBasemapsCollapsed();

function basemapsHeader(title) {
  const li = groupHeader(title);
  if (!li.querySelector('button')) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'layer-group-toggle';
    const caret = document.createElement('span');
    caret.className = 'layer-group-caret';
    caret.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = title;
    b.append(caret, text);
    b.addEventListener('click', () => {
      basemapsCollapsed = !basemapsCollapsed;
      saveBasemapsCollapsed(basemapsCollapsed);
      renderLayers();
    });
    li.replaceChildren(b);
  }
  const b = li.firstChild;
  b.firstChild.textContent = basemapsCollapsed ? '▸' : '▾';
  b.setAttribute('aria-expanded', String(!basemapsCollapsed));
  return li;
}

/** Pone estos hijos en el nodo, y no toca nada si ya son esos y en ese orden. */
function setChildren(node, hijos) {
  const ya = node.children;
  if (ya.length === hijos.length && hijos.every((el, i) => ya[i] === el)) return;
  node.replaceChildren(...hijos);
}

function groupNest(title, filas) {
  if (!groupNests.has(title)) {
    const li = document.createElement('li');
    li.className = 'layer-nest-host';
    const ul = document.createElement('ul');
    ul.className = 'layer-nest';
    li.appendChild(ul);
    groupNests.set(title, li);
  }
  const li = groupNests.get(title);
  setChildren(li.firstChild, filas);
  return li;
}

/** Perfiles estructurales guardados: abrir, renombrar, borrar y ver en el mapa. */
function renderSavedSections() {
  const list = $('saved-sections-list');
  const { savedSections, showSavedSections } = store.getState();
  $('saved-sections').classList.toggle('hidden', savedSections.length === 0);
  $('saved-sections-show').checked = showSavedSections;
  list.replaceChildren();
  for (const e of savedSections) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'ss-name';
    name.textContent = e.name;
    name.title = 'Open this profile';
    name.addEventListener('click', () => {
      store.openSavedSection(e.id);
      if (mapBridge) mapBridge.fitToCoords(e.data.coords);
    });
    const sub = document.createElement('span');
    sub.className = 'ss-sub';
    sub.textContent = `${(e.data.length / 1000).toFixed(1)} km${(e.data.ink || []).length ? ' · ✏️' : ''}`;
    const ren = document.createElement('button');
    ren.className = 'icon-btn';
    ren.textContent = '✎';
    ren.title = 'Rename';
    ren.addEventListener('click', () => {
      const n = window.prompt('Rename profile:', e.name);
      if (n && n.trim()) store.renameSavedSection(e.id, n.trim());
    });
    const del = document.createElement('button');
    del.className = 'icon-btn';
    del.textContent = '✕';
    del.title = 'Delete this saved profile';
    del.addEventListener('click', () => {
      if (window.confirm(`Delete "${e.name}"?`)) store.deleteSavedSection(e.id);
    });
    li.append(name, sub, ren, del);
    list.appendChild(li);
  }
}

function renderLayers() {
  const list = $('layer-list');
  const layers = store.getState().layers;

  const live = new Set(layers.map((l) => l.id));
  for (const id of [...layerRows.keys()]) if (!live.has(id)) layerRows.delete(id);
  for (const l of layers) {
    if (!layerRows.has(l.id)) layerRows.set(l.id, layerRow(l));
  }

  const desired = [];
  for (const g of LAYER_GROUPS) {
    let suyas = layers.filter((l) => g.kinds.includes(l.kind));
    if (suyas.length === 0) continue;
    if (g.order) {
      suyas = g.order.flatMap((k) => suyas.filter((l) => l.kind === k));
    }
    if (g.title) desired.push(g.nested ? basemapsHeader(g.title) : groupHeader(g.title));
    if (g.nested && basemapsCollapsed) continue;
    const filas = g.kinds.includes('imported')
      ? groupedRows(suyas)
      : suyas.map((l) => {
          const li = layerRows.get(l.id).li;
          li.style.removeProperty('--depth');
          return li;
        });
    if (g.nested) {
      // Anidado de verdad: una lista dentro de la lista, sangrada bajo su
      // cabecera, para que se vea que los fondos son un conjunto aparte.
      desired.push(groupNest(g.title, filas));
    } else {
      desired.push(...filas);
    }
  }

  // Reordenar sin recrear ni volver a montar: cualquiera de las dos cosas
  // mataría el arrastre de un deslizador en curso (ver `groupHeaders`).
  setChildren(list, desired);

  for (const [id, row] of groupRows) row.sync(store.getState().layerGroups.find((x) => x.id === id));
  layers.forEach((l) => {
    const row = layerRows.get(l.id);
    row.li.classList.toggle('off', !store.layerEffectiveVisible(l));
    if (row.cb.checked !== l.visible) row.cb.checked = l.visible;
    if (document.activeElement !== row.range && Number(row.range.value) !== l.opacity) {
      row.range.value = String(l.opacity);
      row.pct.textContent = `${Math.round(l.opacity * 100)}%`;
    }
    if (row.sync) row.sync(l);
    // El dibujo no lleva flechas; el resto se queda sin la que no puede usar.
    if (row.up) row.up.disabled = !store.canMoveLayer(l.id, -1);
    if (row.down) row.down.disabled = !store.canMoveLayer(l.id, 1);
    if (row.group) row.group(l);
  });
}

/* ---------- mover capas arrastrando ---------- */

function wireLayerPanelDrag() {
  const list = $('layer-list');
  const capa = (id) => store.getState().layers.find((l) => l.id === id);
  const grupo = (id) => store.getState().layerGroups.find((g) => g.id === id);
  const seccion = (key) => {
    if (key.startsWith('G:')) return 'imported';
    const l = capa(key.slice(2));
    const s = l && LAYER_GROUPS.find((g) => g.kinds.includes(l.kind));
    return s ? s.kinds[0] : null;
  };
  const cadena = (key) => {
    const { layerGroups } = store.getState();
    if (key.startsWith('G:')) return store.groupChain(key.slice(2), layerGroups);
    const l = capa(key.slice(2));
    return l && l.groupId ? store.groupChain(l.groupId, layerGroups) : [];
  };
  wireLayerDrag({
    panel: $('layer-panel'),
    itemAt: (target) => {
      const li = target.closest('li[data-item]');
      if (!li || !list.contains(li)) return null;
      if (target.closest('button, select, .select-btn, .layer-opacity, .layer-adjust')) return null;
      const key = li.dataset.item;
      const x = key.startsWith('G:') ? grupo(key.slice(2)) : capa(key.slice(2));
      return x ? { key, label: x.name || x.label } : null;
    },
    rows: (key) =>
      [...list.querySelectorAll('li[data-item]')]
        .filter((li) => seccion(li.dataset.item) === seccion(key))
        .map((li) => {
          const k = li.dataset.item;
          const c = cadena(k);
          return {
            li,
            key: k,
            root: c.length ? `G:${c[c.length - 1].id}` : k,
            folder: k.startsWith('G:'),
            collapsed: k.startsWith('G:') && !!(grupo(k.slice(2)) || {}).collapsed,
            // Arrastrar un grupo se lleva también las filas de dentro.
            self: k === key || (key.startsWith('G:') && c.some((g) => `G:${g.id}` === key)),
          };
        }),
    onDrop: (key, ref, where) => store.placeLayerItem(key, ref, where),
  });
}

/* ---------- grupos de capas (panel) ---------- */

/** id de grupo -> fila de cabecera, reutilizada entre repintados. */
const groupRows = new Map();

/**
 * Filas de las capas importadas con sus grupos: una cabecera por grupo,
 * sangrada según su profundidad, y debajo sus capas —salvo que esté plegado—.
 * Las capas de un grupo siempre van seguidas (lo garantiza el store), así que
 * basta con abrir una cabecera cada vez que cambia la cadena de grupos.
 */
function groupedRows(capas) {
  const grupos = store.getState().layerGroups;
  const vivos = new Set(grupos.map((g) => g.id));
  for (const id of [...groupRows.keys()]) if (!vivos.has(id)) groupRows.delete(id);
  const out = [];
  let abiertos = [];
  for (const l of capas) {
    const cadena = l.groupId ? store.groupChain(l.groupId, grupos).slice().reverse() : [];
    let comun = 0;
    while (comun < abiertos.length && comun < cadena.length && abiertos[comun].id === cadena[comun].id) comun++;
    abiertos = abiertos.slice(0, comun);
    let plegado = abiertos.some((g) => g.collapsed);
    for (let d = comun; d < cadena.length; d++) {
      const g = cadena[d];
      if (!plegado) {
        if (!groupRows.has(g.id)) groupRows.set(g.id, groupRow(g));
        const row = groupRows.get(g.id);
        row.li.style.setProperty('--depth', String(d));
        out.push(row.li);
      }
      abiertos.push(g);
      if (g.collapsed) plegado = true;
    }
    if (plegado) continue;
    const li = layerRows.get(l.id).li;
    li.style.setProperty('--depth', String(cadena.length));
    out.push(li);
  }
  return out;
}

/** Opciones de «a qué grupo», sangradas por profundidad. */
function groupOptions(select, { exclude = null, none = '— No group —' } = {}) {
  const grupos = store.getState().layerGroups;
  const add = (value, text) => {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = text;
    select.appendChild(o);
    return o;
  };
  add('', none);
  const walk = (parentId, depth) => {
    for (const g of grupos.filter((x) => (x.parentId || null) === parentId)) {
      if (exclude && (g.id === exclude || store.groupChain(g.id, grupos).some((x) => x.id === exclude))) continue;
      add(g.id, `${'\u00a0\u00a0'.repeat(depth)}📁 ${g.name}`);
      walk(g.id, depth + 1);
    }
  };
  walk(null, 0);
  add('__new__', '＋ New group…');
}

function groupRow(g) {
  const li = document.createElement('li');
  li.className = 'layer-qgroup';
  li.dataset.item = `G:${g.id}`;
  const head = document.createElement('div');
  head.className = 'layer-head';

  const caret = document.createElement('button');
  caret.className = 'icon-btn qgroup-caret';
  caret.addEventListener('click', () => {
    const actual = store.getState().layerGroups.find((x) => x.id === g.id);
    if (actual) store.setGroupCollapsed(g.id, !actual.collapsed);
  });

  const toggle = document.createElement('label');
  toggle.className = 'layer-toggle';
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.addEventListener('change', () => store.setGroupVisible(g.id, cb.checked));
  const name = document.createElement('span');
  name.className = 'layer-name qgroup-name';
  const count = document.createElement('span');
  count.className = 'qgroup-count';
  toggle.append(cb, name, count);

  const move = document.createElement('div');
  move.className = 'layer-move';
  const up = document.createElement('button');
  up.className = 'icon-btn';
  up.textContent = '▲';
  up.addEventListener('click', () => store.moveGroup(g.id, -1));
  const down = document.createElement('button');
  down.className = 'icon-btn';
  down.textContent = '▼';
  down.addEventListener('click', () => store.moveGroup(g.id, 1));

  // Las acciones del grupo en un desplegable nativo: en el iPad abre el
  // selector del sistema, que se maneja bien con el dedo.
  const menu = document.createElement('select');
  menu.className = 'qgroup-menu';
  menu.title = 'Group actions';
  menu.addEventListener('focus', () => fillMenu());
  menu.addEventListener('pointerdown', () => fillMenu());
  const fillMenu = () => {
    menu.replaceChildren();
    const opt = (value, text, disabled = false) => {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = text;
      o.disabled = disabled;
      menu.appendChild(o);
    };
    opt('', '⋯');
    opt('rename', 'Rename…');
    opt('ungroup', 'Ungroup (keep layers)');
    opt('remove', 'Remove group and its layers…');
    const grupos = store.getState().layerGroups;
    const actual = grupos.find((x) => x.id === g.id);
    if (actual && actual.parentId) opt('parent:', 'Move out to the top level');
    for (const o of grupos) {
      if (o.id === g.id || (actual && o.id === actual.parentId)) continue;
      if (store.groupChain(o.id, grupos).some((x) => x.id === g.id)) continue;
      opt(`parent:${o.id}`, `Move into 📁 ${o.name}`);
    }
    menu.value = '';
  };
  fillMenu();
  menu.addEventListener('change', () => {
    const v = menu.value;
    menu.value = '';
    const actual = store.getState().layerGroups.find((x) => x.id === g.id);
    if (!actual) return;
    if (v === 'rename') {
      const n = window.prompt('Group name:', actual.name);
      if (n && n.trim()) store.renameGroup(g.id, n.trim());
    } else if (v === 'ungroup') {
      store.ungroup(g.id);
    } else if (v === 'remove') {
      const n = store.layersInGroup(g.id).length;
      if (window.confirm(`Remove “${actual.name}” and its ${n} layer(s) from the map?`)) store.removeGroupWithLayers(g.id);
    } else if (v.startsWith('parent:')) {
      store.setGroupParent(g.id, v.slice(7) || null);
    }
  });
  const menuBtn = document.createElement('span');
  menuBtn.className = 'icon-btn select-btn';
  menuBtn.textContent = '⋯';
  menuBtn.title = 'Group actions';
  menuBtn.appendChild(menu);
  move.append(up, down, menuBtn);
  head.append(caret, toggle, move);
  li.appendChild(head);

  const sync = (actual) => {
    if (!actual) return;
    caret.textContent = actual.collapsed ? '▸' : '▾';
    caret.setAttribute('aria-label', `${actual.collapsed ? 'Expand' : 'Collapse'} ${actual.name}`);
    caret.setAttribute('aria-expanded', String(!actual.collapsed));
    if (cb.checked !== actual.visible) cb.checked = actual.visible;
    cb.setAttribute('aria-label', `Show group ${actual.name}`);
    name.textContent = actual.name;
    name.title = actual.name;
    count.textContent = String(store.layersInGroup(actual.id).length);
    const padre = actual.parentId && store.getState().layerGroups.find((x) => x.id === actual.parentId);
    li.classList.toggle('off', !actual.visible || (padre ? !store.groupChain(padre.id, store.getState().layerGroups).every((x) => x.visible) : false));
    up.disabled = !store.canMoveGroup(actual.id, -1);
    down.disabled = !store.canMoveGroup(actual.id, 1);
    up.setAttribute('aria-label', `Move group ${actual.name} up`);
    down.setAttribute('aria-label', `Move group ${actual.name} down`);
  };
  sync(g);
  return { li, sync };
}

/* ---------- elegir uno de varios seleccionados ---------- */

/**
 * Qué selección se cerró a mano con la ✕: la lista no vuelve a salir para
 * esa MISMA selección, pero sí en cuanto cambia.
 */
let pickerDismissedFor = null;

const selectionKey = (ids) => [...ids].sort().join('|');

/** Nombre y detalle de un elemento, como se lee en la lista. */
function describeFeature(f, s) {
  const p = f.properties || {};
  const g = f.geometry || {};
  if (p.geomKind === 'measurement') {
    const tipo = STRUCTURE_TYPE_BY_ID.get(p.type);
    const sentido = p.type === 'fault-plane' ? FAULT_SENSE_BY_ID.get(p.faultSense) : null;
    return {
      main: `${tipo ? tipo.label : 'Measurement'}${sentido ? ` (${sentido.label.toLowerCase()})` : ''} ${formatStrikeDip(p.strike, p.dip)}${
        Number.isFinite(p.lineTrend) ? ` · ${formatTrendPlunge(p.lineTrend, p.linePlunge)}` : ''
      }`,
      sub: p.unit || 'Measurement',
      color: tipo ? tipo.color : '#888888',
    };
  }
  if (isControlPoint(f)) {
    const unidad = s.units.find((u) => u.id === p.unitId);
    return {
      main: p.name || p.sampleId || 'Control point',
      sub: [p.sampleId && p.name ? p.sampleId : '', p.unit || ''].filter(Boolean).join(' · ') || 'Control point',
      color: unidad ? unidad.color : '#9e9e9e',
    };
  }
  if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
    const unidad = s.units.find((u) => u.id === p.type);
    return {
      main: (unidad && unidad.name) || p.unit || 'Polygon',
      sub: ['Polygon', unidad && unidad.code ? unidad.code : ''].filter(Boolean).join(' · '),
      color: unidad ? unidad.color : '#999999',
    };
  }
  if (g.type === 'LineString') {
    const tipo = LINE_TYPE_BY_ID.get(p.type);
    const cert = CERTAINTY_BY_ID.get(p.certainty);
    return {
      main: tipo ? tipo.label : 'Line',
      sub: [cert ? cert.label : '', p.note ? String(p.note).slice(0, 40) : ''].filter(Boolean).join(' · '),
      color: effectiveLineColor(p.type, s.ornaments),
    };
  }
  return { main: 'Feature', sub: g.type || '', color: '#888888' };
}

/**
 * El grupo de la lista: lo que estaba seleccionado cuando apareció.
 *
 * Elegir uno de la lista lo deja solo en la selección —es el que se edita—,
 * pero la lista NO se va: se repasan uno a uno los puntos y estructuras que
 * cayeron dentro del lazo, leyendo y corrigiendo cada ficha, sin tener que
 * volver a trazar el lazo para pasar al siguiente. `pickerCurrent` es el que
 * tiene la ficha abierta.
 */
let pickerGroup = null;
let pickerCurrent = null;

/** Un punto del elemento en pantalla, donde abrirle la ficha. */
function featureScreenPoint(f) {
  if (!mapBridge || !f || !f.geometry) return null;
  const g = f.geometry;
  let ll = null;
  if (g.type === 'Point') ll = g.coordinates;
  else if (g.type === 'LineString') ll = g.coordinates[Math.floor(g.coordinates.length / 2)];
  else if (g.type === 'Polygon' && g.coordinates[0] && g.coordinates[0].length) {
    const anillo = g.coordinates[0];
    const n = anillo.length > 1 ? anillo.length - 1 : 1;
    let x = 0;
    let y = 0;
    for (let i = 0; i < n; i++) {
      x += anillo[i][0];
      y += anillo[i][1];
    }
    ll = [x / n, y / n];
  }
  if (!ll) return null;
  const map = mapBridge.map;
  const pt = map.project([ll[0], ll[1]]);
  const r = map.getContainer().getBoundingClientRect();
  return { ll, screen: [r.left + pt.x, r.top + pt.y], inside: pt.x >= 0 && pt.y >= 0 && pt.x <= r.width && pt.y <= r.height };
}

/**
 * Aparta la ficha de la lista si la tapa: la lista tiene que seguir a la vista
 * para pasar al siguiente. Primero a su izquierda; si no cabe (teléfono en
 * vertical), debajo de ella; y si tampoco, se queda donde estaba.
 */
function clearOfPicker(menu) {
  const picker = $('selection-picker');
  if (!menu || menu.classList.contains('hidden') || picker.classList.contains('hidden')) return;
  const m = menu.getBoundingClientRect();
  const k = picker.getBoundingClientRect();
  const solapa = m.left < k.right && m.right > k.left && m.top < k.bottom && m.bottom > k.top;
  if (!solapa) return;
  const M = 12;
  const maxTop = Math.max(M, window.innerHeight - m.height - M);
  if (k.left - m.width - M >= M) {
    menu.style.left = `${k.left - m.width - M}px`;
    menu.style.top = `${Math.min(Math.max(M, m.top), maxTop)}px`;
  } else if (k.bottom + M + m.height <= window.innerHeight - M) {
    menu.style.top = `${k.bottom + M}px`;
  }
}

/**
 * Elige uno de la lista: queda solo en la selección y se abre su ficha de
 * atributos junto a él, para leerla y editarla. Si está fuera de la vista, el
 * mapa se desplaza hasta él antes de abrirla.
 */
function pickFromList(f) {
  const id = f.properties.id;
  pickerCurrent = id;
  store.setSelection([id]);
  const donde = featureScreenPoint(f);
  if (!donde) {
    if (lastPropsScreen) openPropsMenu(lastPropsScreen);
    clearOfPicker($('props-menu'));
    return;
  }
  const abrir = () => {
    const sel = store.getState().selection;
    if (sel.length !== 1 || sel[0] !== id) return;
    const ahora = featureScreenPoint(f);
    openPropsMenu(ahora ? ahora.screen : donde.screen);
    clearOfPicker($('props-menu'));
  };
  if (donde.inside) {
    abrir();
  } else {
    mapBridge.map.once('moveend', abrir);
    mapBridge.map.easeTo({ center: donde.ll, duration: 500 });
  }
}

/**
 * Lista de lo seleccionado, cuando es más de uno.
 *
 * Un lazo, un rectángulo de selección o un toque sobre elementos apilados —un
 * contacto encima del borde de un polígono, dos medidas en el mismo
 * afloramiento— dejan varios elegidos a la vez, y en el mapa no hay forma de
 * decir cuál se quería. Aquí se ven todos con nombre, y un toque abre la ficha
 * de ese, con sus atributos para leerlos y editarlos.
 */
function renderSelectionPicker() {
  const panel = $('selection-picker');
  const s = store.getState();
  if (s.layerEdit) {
    // La lista describe elementos del dibujo; en una capa importada los
    // atributos de varios se editan juntos en un solo recuadro.
    pickerGroup = null;
    panel.classList.add('hidden');
    return;
  }
  const sel = store.selectedFeatures();
  const existentes = new Set(s.features.map((f) => f.properties.id));

  if (sel.length >= 2) {
    // Una selección múltiple nueva es un grupo nuevo.
    if (pickerDismissedFor === selectionKey(s.selection)) {
      pickerGroup = null;
      panel.classList.add('hidden');
      return;
    }
    pickerGroup = s.selection.slice();
    pickerCurrent = null;
  } else if (pickerGroup) {
    const sigue =
      // Se está editando uno elegido de la lista…
      (sel.length === 1 && sel[0].properties.id === pickerCurrent && pickerGroup.includes(pickerCurrent)) ||
      // …o se borró desde su ficha y quedan otros por revisar.
      (sel.length === 0 && pickerCurrent && !existentes.has(pickerCurrent));
    if (!sigue) pickerGroup = null;
  }

  if (!pickerGroup) {
    panel.classList.add('hidden');
    return;
  }
  const grupo = pickerGroup
    .filter((id) => existentes.has(id))
    .map((id) => s.features.find((f) => f.properties.id === id));
  // Un grupo que ya solo tiene el que se está editando no es una lista.
  if (grupo.length === 0 || (grupo.length === 1 && grupo[0].properties.id === pickerCurrent)) {
    pickerGroup = null;
    panel.classList.add('hidden');
    return;
  }
  pickerGroup = grupo.map((f) => f.properties.id);

  $('selection-picker-title').textContent = pickerCurrent
    ? `${grupo.length} in the selection`
    : `${grupo.length} features selected`;
  $('btn-picker-select-all').classList.toggle('hidden', !pickerCurrent);
  // Editando uno: la ayuda sobra y la lista se acorta, y ‹ › en la cabecera
  // pasan al anterior o al siguiente aunque la ficha tape parte de la lista
  // (teléfono en vertical).
  $('selection-picker-hint').classList.toggle('hidden', !!pickerCurrent);
  $('picker-nav').classList.toggle('hidden', !pickerCurrent);
  $('btn-picker-select-all').textContent = `Select all ${grupo.length} again`;
  const list = $('selection-picker-list');
  list.replaceChildren();
  for (const f of grupo) {
    const d = describeFeature(f, s);
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    const actual = f.properties.id === pickerCurrent;
    b.classList.toggle('current', actual);
    if (actual) b.setAttribute('aria-current', 'true');
    b.title = 'Open its attributes to read and edit them';
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = d.color;
    const txt = document.createElement('span');
    txt.className = 'sp-text';
    const main = document.createElement('span');
    main.className = 'sp-main';
    main.textContent = d.main;
    txt.appendChild(main);
    if (d.sub) {
      const sub = document.createElement('span');
      sub.className = 'sp-sub';
      sub.textContent = d.sub;
      txt.appendChild(sub);
    }
    b.append(sw, txt);
    b.addEventListener('click', () => pickFromList(f));
    li.appendChild(b);
    list.appendChild(li);
  }
  panel.classList.remove('hidden');
  const actual = list.querySelector('button.current');
  if (actual && typeof actual.scrollIntoView === 'function') actual.scrollIntoView({ block: 'nearest' });
}

/* ---------- lista de muestras ---------- */

/**
 * El panel «Samples»: una fila por muestra de todo el dibujo, con el punto de
 * donde salió. Sirve para lo que en terreno se hace con la libreta abierta al
 * final del día —repasar qué se sacó y dónde— y para encontrar una muestra
 * por su código sin buscarla punto por punto en el mapa.
 */
function renderSamplesPanel() {
  const panel = $('samples-panel');
  if (!panel.classList.contains('open')) return;
  const s = store.getState();
  const todas = listSamples(s.features);
  const filtro = $('samples-filter').value.trim().toLowerCase();
  const filas = filtro
    ? todas.filter((r) => {
        const p = r.feature.properties;
        return [r.sampleId, r.sampleDescription, purposeLabel(r.purpose), p.name, p.unit, p.code, p.note]
          .filter(Boolean)
          .some((t) => String(t).toLowerCase().includes(filtro));
      })
    : todas;
  $('samples-count').textContent = filtro ? `${filas.length} / ${todas.length}` : String(todas.length);
  const list = $('samples-list');
  list.replaceChildren();
  if (filas.length === 0) {
    const li = document.createElement('li');
    li.className = 'hint samples-empty';
    li.textContent = todas.length
      ? 'No sample matches the filter.'
      : 'No samples yet. Add them to a control point with “+ Add sample”.';
    list.appendChild(li);
    return;
  }
  for (const r of filas) {
    const p = r.feature.properties;
    const unidad = s.units.find((u) => u.id === p.unitId);
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = unidad ? unidad.color : '#9e9e9e';
    const txt = document.createElement('span');
    txt.className = 'sp-text';
    const main = document.createElement('span');
    main.className = 'sp-main';
    main.textContent = r.sampleId || '(no code)';
    const sub = document.createElement('span');
    sub.className = 'sp-sub';
    sub.textContent =
      [p.name ? `Point ${p.name}` : '', p.unit || '', r.purpose ? purposeLabel(r.purpose) : '']
        .filter(Boolean)
        .join(' · ') || 'Observation point';
    txt.append(main, sub);
    if (r.sampleDescription) {
      const desc = document.createElement('span');
      desc.className = 'sp-sub sp-desc';
      desc.textContent = r.sampleDescription;
      txt.appendChild(desc);
    }
    if (p.note) {
      const nota = document.createElement('span');
      nota.className = 'sp-sub sp-note';
      nota.textContent = p.note;
      txt.appendChild(nota);
    }
    b.append(sw, txt);
    b.title = p.note
      ? `${p.note}\n\nTap to go to this sample’s point and open its description`
      : 'Go to this sample’s point and open its description';
    b.addEventListener('click', () => goToControlPoint(p.id));
    li.appendChild(b);
    list.appendChild(li);
  }
}

/**
 * Lleva el mapa a un punto de control, lo deja seleccionado y abre su ficha
 * junto a él: la descripción del afloramiento —notas, unidad, muestras— es lo
 * que se quiere leer al buscar una muestra.
 */
function goToControlPoint(id) {
  const f = store.getState().features.find((x) => x.properties.id === id);
  if (!f || !mapBridge) return;
  closeOverlays();
  const tool = store.getState().tool;
  if (tool !== 'select' && tool !== 'navigate') store.setTool('select');
  store.setSelection([id]);
  const map = mapBridge.map;
  const ll = f.geometry.coordinates;
  const abrir = () => {
    // Si mientras volaba se eligió otra cosa, la ficha ya no es de este punto.
    const sel = store.getState().selection;
    if (sel.length !== 1 || sel[0] !== id) return;
    const pt = map.project(ll);
    const r = map.getContainer().getBoundingClientRect();
    openPropsMenu([r.left + pt.x, r.top + pt.y]);
  };
  map.once('moveend', abrir);
  map.flyTo({ center: ll, zoom: Math.max(map.getZoom(), 16), duration: 800 });
}

/* ---------- menú de propiedades de la selección ---------- */

/** Nombre de la unidad que la paleta tiene activa, para los tooltips. */
function activeUnitName(state) {
  const unit = state.units.find((u) => u.id === state.polygonType);
  return unit ? unit.name : 'no unit';
}

function section(parent, title) {
  const wrap = document.createElement('div');
  wrap.className = 'props-section';
  const h = document.createElement('span');
  h.className = 'palette-label';
  h.textContent = title;
  wrap.appendChild(h);
  parent.appendChild(wrap);
  return wrap;
}

/** Dónde se abrió el menú de propiedades por última vez, para reabrirlo ahí. */
let lastPropsScreen = null;

export function openPropsMenu(screen) {
  lastPropsScreen = screen;
  // Una capa de GeoPackage tiene sus propias columnas, no las del dibujo.
  if (store.getState().layerEdit) {
    openLayerAttributes(screen);
    return;
  }
  const s = store.getState();
  const sel = store.selectedFeatures();
  if (sel.length === 0) return;

  const menu = $('props-menu');
  const body = $('props-body');
  body.replaceChildren();

  const polys = sel.filter((f) => f.geometry.type === 'Polygon');
  const lines = sel.filter((f) => f.geometry.type === 'LineString');
  const medidas = sel.filter((f) => f.properties.geomKind === 'measurement');
  $('props-title').textContent =
    sel.length === 1 ? '1 feature selected' : `${sel.length} features selected`;

  /*
   * Una medida sola se lleva el menú entero: sus dos números son lo único que
   * se edita, y las secciones de línea y polígono (certeza, unidad, suavizar,
   * cerrar contorno) no significan nada sobre un punto.
   */
  if (medidas.length === 1 && sel.length === 1) {
    const pm = medidas[0].properties;
    const sentido = pm.type === 'fault-plane' ? FAULT_SENSE_BY_ID.get(pm.faultSense) : null;
    $('props-title').textContent = `${STRUCTURE_TYPE_BY_ID.get(pm.type)?.label || 'Measurement'}${sentido ? ` (${sentido.label.toLowerCase()})` : ''} ${formatStrikeDip(pm.strike, pm.dip)}${
      Number.isFinite(pm.lineTrend) ? ` · ${formatTrendPlunge(pm.lineTrend, pm.linePlunge)}` : ''
    }`;
    measurementSection(body, medidas[0], () => openPropsMenu(screen));

    const del = document.createElement('button');
    del.className = 'pill danger wide';
    del.textContent = 'Delete measurement';
    del.addEventListener('click', () => {
      store.deleteSelected();
      closePropsMenu();
    });
    body.appendChild(del);

    positionPropsMenu(menu, screen);
    return;
  }

  /*
   * Lo mismo para un punto de control solo: lo que se edita son sus campos, y
   * la certeza, el suavizado o el cierre de contorno no le aplican.
   */
  const puntosControl = sel.filter(isControlPoint);
  if (puntosControl.length === 1 && sel.length === 1) {
    const p = puntosControl[0].properties;
    const titulo = p.name || (samplesOf(p)[0] || {}).sampleId;
    $('props-title').textContent = titulo ? `Control point ${titulo}` : 'Control point';
    controlPointSection(body, puntosControl[0], () => openPropsMenu(screen));

    /*
     * DONE: la forma normal de terminar de anotar el punto. Cada campo ya se
     * guarda solo al escribirlo (`change`/`input`, según el campo), así que
     * Done no tiene nada que confirmar — solo cierra, y lo hace de un botón
     * ancho y a la vista, no del aspa pequeña de la cabecera.
     */
    const done = document.createElement('button');
    done.className = 'pill accent wide';
    done.textContent = 'Done';
    done.addEventListener('click', () => closePropsMenu());
    body.appendChild(done);

    const del = document.createElement('button');
    del.className = 'pill danger wide';
    del.textContent = 'Delete control point';
    del.addEventListener('click', () => {
      store.deleteSelected();
      closePropsMenu();
    });
    body.appendChild(del);

    positionPropsMenu(menu, screen);
    return;
  }

  /*
   * EDIT NODES. Es la primera sección del menú a propósito: con el elemento
   * ya señalado, corregir por dónde pasa es lo que más se viene a hacer aquí,
   * y llegar por la barra obliga a acertarle otra vez a la geometría.
   *
   * Solo con líneas o polígonos en la selección: una medida de rumbo y manteo
   * es un punto, y no tiene nodos que mover. El botón ancho entra en modo
   * Mover, que es el caso de siempre; los tres chips van directo al modo que
   * se quiera, para poder añadir o borrar sin pasar por Mover.
   */
  const conNodos = [...lines, ...polys];
  if (conNodos.length > 0) {
    const acciones = section(body, 'Edit Nodes');
    const abrirNodos = document.createElement('button');
    abrirNodos.className = 'pill wide';
    abrirNodos.textContent =
      conNodos.length === 1
        ? 'Edit nodes'
        : `Edit nodes (${conNodos.length} features)`;
    abrirNodos.title =
      'Show the vertex handles of the selection and drag them — a midpoint inserts a vertex, a double tap deletes one';
    abrirNodos.addEventListener('click', () => {
      store.setVertexMode('move');
      // Con el relieve 3D puesto esto también entra: ver `DRAWING_TOOLS_3D_OK`.
      store.setTool('vertices');
      closePropsMenu();
    });
    acciones.appendChild(abrirNodos);

    const nodosRow = document.createElement('div');
    nodosRow.className = 'palette-row';
    for (const m of VERTEX_MODES) {
      nodosRow.appendChild(
        chip({
          label: m.label,
          title: m.help,
          glyph: m.glyph,
          onClick: () => {
            store.setVertexMode(m.id);
            store.setTool('vertices');
            closePropsMenu();
          },
        }),
      );
    }
    acciones.appendChild(nodosRow);
  }

  /*
   * Tipo de falla. Se fijó al dibujarla con la paleta y viaja en el propio
   * `type`; aquí se corrige sin redibujar la traza —una inversa que resultó
   * normal, una de rumbo cuyo sentido se aclaró—. Solo aparece con fallas
   * seleccionadas y solo ofrece tipos de falla: convertir un contacto en
   * falla es otra decisión, y se toma con la paleta.
   */
  const fallas = lines.filter((f) => isFaultLine(f.properties.type));
  if (fallas.length > 0) {
    const tipoFalla = section(
      body,
      fallas.length === 1 ? 'Fault type' : `Fault type (${fallas.length} faults)`,
    );
    const row = document.createElement('div');
    row.className = 'palette-row';
    const actual = fallas.every((f) => f.properties.type === fallas[0].properties.type)
      ? fallas[0].properties.type
      : null;
    for (const t of LINE_TYPES.filter((x) => isFaultLine(x.id))) {
      row.appendChild(
        chip({
          label: FAULT_LINE_KIND[t.id],
          title: t.label,
          color: effectiveLineColor(t.id, s.ornaments),
          active: actual === t.id,
          onClick: () => {
            store.setSelectedFaultType(t.id);
            openPropsMenu(screen);
          },
        }),
      );
    }
    tipoFalla.appendChild(row);
  }

  // Flip del ornamento: solo en las fallas, cuyo símbolo es asimétrico. Las
  // flechas de un pliegue son simétricas respecto del eje, así que reflejarlas
  // devolvería el mismo dibujo.
  const conOrnamento = sel.filter((f) => FLIPPABLE_ORNAMENT_TYPES.includes(f.properties.type));
  if (conOrnamento.length > 0) {
    const simb = section(body, 'Symbology');
    const flip = document.createElement('button');
    flip.className = 'pill wide';
    flip.textContent = `Flip symbol (${conOrnamento.length})`;
    flip.title =
      'Mirrors the teeth or ticks across the trace, moving them to the other block with no need to redraw the fault backwards';
    flip.addEventListener('click', () => {
      const n = store.flipSelectedOrnament();
      showBanner(
        n ? `Symbol flipped on ${n} feature(s).` : 'No ornamented lines to flip.',
        n ? 'info' : 'warn',
      );
      openPropsMenu(screen);
    });
    simb.appendChild(flip);

    const abrir = document.createElement('button');
    abrir.className = 'chip';
    abrir.textContent = 'Adjust size and spacing…';
    abrir.addEventListener('click', () => {
      closePropsMenu();
      openPanel('symbology-panel');
    });
    simb.appendChild(abrir);
  }

  /*
   * Unidades en contacto: cuál queda arriba y cuál abajo. El mapa rotula el
   * contacto con los códigos de ambas, «arriba-abajo».
   */
  const contactos = lines.filter((f) => isContactLine(f.properties.type));
  if (contactos.length > 0) {
    const sec = section(
      body,
      contactos.length === 1 ? 'Units in contact' : `Units in contact (${contactos.length} contacts)`,
    );
    const comun = (k) =>
      contactos.every((f) => f.properties[k] === contactos[0].properties[k])
        ? contactos[0].properties[k] || null
        : null;
    // Basta la unidad de arriba; la de abajo es opcional.
    const crearUnidad = (campo) => {
      const unit = nuevaUnidad();
      if (!unit) return;
      store.setSelectedContactUnits({ [campo]: unit.id });
      openPropsMenu(screen);
    };
    for (const [campo, titulo, clave] of [
      ['above', 'Unit (above)', 'unitAboveId'],
      ['below', 'Unit below (optional)', 'unitBelowId'],
    ]) {
      const fila = document.createElement('div');
      fila.className = 'palette-row';
      const et = document.createElement('span');
      et.className = 'hint';
      et.textContent = titulo;
      fila.appendChild(et);
      unitSelect(
        fila,
        s.units,
        comun(clave),
        (id) => {
          store.setSelectedContactUnits({ [campo]: id });
          openPropsMenu(screen);
        },
        () => crearUnidad(campo),
      );
      sec.appendChild(fila);
    }
    const etiqueta = comun('contactLabel');
    if (etiqueta) {
      const h = document.createElement('p');
      h.className = 'hint';
      h.textContent = `Label: ${etiqueta}`;
      sec.appendChild(h);
    }
  }

  // Certeza
  const cert = section(body, 'Certainty');
  const certRow = document.createElement('div');
  certRow.className = 'palette-row';
  const currentCert = sel.every((f) => f.properties.certainty === sel[0].properties.certainty)
    ? sel[0].properties.certainty
    : null;
  // Si TODO lo seleccionado tiene la certeza acotada, los otros dos valores se
  // bloquean. En una selección mixta se dejan pulsables: el store los aplica a
  // lo que los admite y respeta los ejes de pliegue.
  const todoObservado = sel.every((f) => isObservedOnly(f.properties.type));
  for (const c of CERTAINTIES) {
    const bloqueado = todoObservado && c.id !== 'observed';
    certRow.appendChild(
      chip({
        label: c.label,
        title: bloqueado ? 'Fold axial traces are only mapped as observed' : undefined,
        color: '#e6edf3',
        dash: c.dash,
        active: currentCert === c.id,
        disabled: bloqueado,
        onClick: () => {
          store.updateSelectedProps({ certainty: c.id });
          openPropsMenu(screen);
        },
      }),
    );
  }
  cert.appendChild(certRow);

  // Unidad, solo si hay polígonos en la selección
  if (polys.length > 0) {
    const uni = section(body, `Unit (${polys.length} polygon${polys.length === 1 ? '' : 's'})`);
    const row = document.createElement('div');
    row.className = 'palette-row';
    const currentUnit = polys.every((f) => f.properties.type === polys[0].properties.type)
      ? polys[0].properties.type
      : null;
    for (const u of s.units) {
      row.appendChild(
        chip({
          label: u.code || u.name.slice(0, 10),
          title: u.name,
          color: u.color,
          swatch: true,
          active: currentUnit === u.id,
          onClick: () => {
            store.assignUnitToSelection(u.id);
            openPropsMenu(screen);
          },
        }),
      );
    }
    uni.appendChild(row);
  }

  // Opacidad
  const op = section(body, 'Opacity');
  const opRow = document.createElement('label');
  opRow.className = 'layer-opacity';
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0.1';
  range.max = '1';
  range.step = '0.05';
  range.value = String(sel[0].properties.opacity ?? 1);
  const pct = document.createElement('span');
  pct.className = 'opacity-value';
  pct.textContent = `${Math.round(Number(range.value) * 100)}%`;
  range.addEventListener('input', () => {
    pct.textContent = `${Math.round(Number(range.value) * 100)}%`;
    store.updateSelectedProps({ opacity: Number(range.value) });
  });
  opRow.append(dragSlider(range), pct);
  op.appendChild(opRow);

  // Geometría
  const geo = section(body, 'Geometry');
  const geoRow = document.createElement('div');
  geoRow.className = 'palette-row';

  const suavizar = document.createElement('button');
  suavizar.className = 'chip';
  suavizar.textContent = 'Smooth';
  suavizar.title = 'Round off the corners (Chaikin)';
  suavizar.addEventListener('click', () => {
    store.transformSelectedGeometry((g) => smoothGeometry(g));
  });

  const simplificar = document.createElement('button');
  simplificar.className = 'chip';
  simplificar.textContent = 'Simplify';
  simplificar.title = 'Drop redundant vertices (Douglas-Peucker)';
  simplificar.addEventListener('click', () => {
    store.transformSelectedGeometry((g) => simplifyGeometry(g));
  });

  geoRow.append(suavizar, simplificar);

  // Cerrar el contorno y convertirlo en unidad: con varias líneas se encadenan
  // primero, que es como se cierra un borde hecho de contactos y fallas.
  if (lines.length > 0) {
    const aPoligono = document.createElement('button');
    aPoligono.className = 'chip';
    aPoligono.textContent = lines.length === 1 ? 'To polygon' : `Close ${lines.length} lines`;
    aPoligono.title =
      lines.length === 1
        ? `Close the line into a polygon of the active unit (${activeUnitName(s)})`
        : `Chain the lines by their nearest ends and close them into one polygon of the active unit (${activeUnitName(s)})`;
    aPoligono.addEventListener('click', () => {
      try {
        const { desde, unidad } = applyLinesToPolygon();
        showBanner(
          `${desde} line${desde === 1 ? '' : 's'} converted into a polygon${unidad ? ` — ${unidad}` : ''}.`,
          'info',
        );
        closePropsMenu();
      } catch (err) {
        showBanner(err.message, 'warn');
      }
    });
    geoRow.appendChild(aPoligono);
  }

  geo.appendChild(geoRow);

  /*
   * Continuar la línea. Existía desde siempre —seleccionar una línea y pulsar
   * **Línea** la sigue en vez de empezar otra— pero no había forma de
   * enterarse: ningún botón lo nombraba y nada en pantalla lo anunciaba. Aquí
   * queda a un clic del sitio donde uno ya está mirando el elemento.
   */
  if (lines.length === 1 && polys.length === 0 && medidas.length === 0) {
    const seguir = document.createElement('button');
    seguir.className = 'chip';
    seguir.textContent = 'Continue line';
    seguir.title =
      'Carry on drawing from one of its ends — the next click picks which end, and the attributes are inherited';
    seguir.addEventListener('click', () => {
      closePropsMenu();
      store.setTool('line');
    });
    geoRow.appendChild(seguir);
  }

  // Perfil de una línea que ya está en el mapa. Es el caso más útil de todos:
  // el corte que interesa suele ser justo un contacto o una falla que ya se
  // cartografió, y volver a trazarlo a mano introduciría un error propio.
  if (lines.length === 1) {
    const perfil = section(body, 'Terrain');
    const btn = document.createElement('button');
    btn.className = 'pill wide';
    btn.textContent = 'Topographic profile';
    btn.title = 'Read the elevation along this line off the DEM';
    btn.addEventListener('click', () => {
      closePropsMenu();
      if (mapBridge) mapBridge.fitToCoords(lines[0].geometry.coordinates);
      store.requestProfileFor(lines[0].properties.id);
    });
    perfil.appendChild(btn);
  }

  // Borrar
  const del = document.createElement('button');
  del.className = 'pill danger wide';
  del.textContent = `Delete ${sel.length} feature${sel.length === 1 ? '' : 's'}`;
  del.addEventListener('click', () => {
    store.deleteSelected();
    closePropsMenu();
  });
  body.appendChild(del);

  positionPropsMenu(menu, screen);
}

/**
 * Coloca el menú junto al toque, sin salirse de la pantalla y —esto es lo
 * importante— SIN TAPAR EL PUNTO QUE SE TOCÓ.
 *
 * Antes se centraba sobre el toque y se bajaba 18 px, pero con el menú
 * completo (320×460 px) eso lo dejaba encima del cursor en cuanto no cabía
 * hacia abajo y había que subirlo. Tapar el cursor tiene dos consecuencias
 * feas: el siguiente clic, que uno suelta sin mirar, cae sobre un botón del
 * menú; y en Windows —donde Chrome emite el `contextmenu` AL SOLTAR, o sea
 * después de que el menú ya está puesto— el evento llegaba dirigido al menú
 * en vez de al mapa, con las consecuencias que se cuentan en
 * `wireClickOutside`.
 *
 * Se prueban las cuatro esquinas alrededor del cursor, empezando por abajo a
 * la derecha, que es donde uno espera un menú contextual. Si ninguna cabe
 * entera —una pantalla baja con el menú largo—, se pega arriba y se aparta a
 * un lado, que es lo único que sigue dejando el cursor a la vista.
 */
function positionPropsMenu(menu, screen) {
  menu.classList.remove('hidden');
  const { width: w, height: h } = menu.getBoundingClientRect();
  const M = 12; // margen con el borde de la ventana
  const D = 14; // separación con el cursor
  const [px, py] = screen;
  const maxX = window.innerWidth - w - M;
  const maxY = window.innerHeight - h - M;

  for (const [x, y] of [
    [px + D, py + D],
    [px - w - D, py + D],
    [px + D, py - h - D],
    [px - w - D, py - h - D],
  ]) {
    if (x >= M && y >= M && x <= maxX && y <= maxY) {
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
      return;
    }
  }

  // No cabe en ninguna esquina: se acota a la ventana y se manda al lado con
  // más sitio, para que el cursor siga fuera del menú.
  const y = Math.max(M, Math.min(py + D, maxY));
  const x = px > window.innerWidth / 2 ? Math.max(M, px - w - D) : Math.min(maxX, px + D);
  menu.style.left = `${Math.max(M, x)}px`;
  menu.style.top = `${y}px`;
}

/**
 * Cablea el botón de GPS. Va aparte del resto de la barra porque su manejador
 * lo provee mapView, que se construye después de `initUI()`.
 */
let locateHandler = null;
export function wireLocate(handler) {
  // Sin botón propio en la barra: el control GPS de MapLibre sobre el mapa ya
  // hace lo mismo. Queda para el atajo `G` y el aviso de "GPS requerido".
  locateHandler = handler;
}

export function closePropsMenu() {
  $('props-menu').classList.add('hidden');
}

/* ---------- paneles ---------- */

/** Cajones laterales: solo uno abierto a la vez. */
const DRAWERS = ['layer-panel', 'units-panel', 'samples-panel', 'symbology-panel', 'strabo-panel'];
/** Paneles flotantes, que se ocultan con `hidden` en vez de con `open`. */
const POPOVERS = [
  'settings',
  'project-menu',
  'topo-menu',
  'scale-menu',
  'map-export-menu',
  'attrs',
  'shortcuts',
  'about',
  'trace-menu',
  'trace-type-menu',
  'import-menu',
  'area-menu',
  'dem-notice',
  'gps-required-dialog',
  'project-dips-menu',
  'layer-edit-menu',
  'attr-style',
];

/**
 * Elementos que NO cuentan como "fuera" al cerrar por clic.
 *
 * Sin la barra superior, pulsar **Capas** con el panel de Capas abierto se
 * comería el clic: primero lo cerraría este manejador y después el botón lo
 * volvería a abrir, o al revés según el orden. La hoja del perfil va aquí por
 * otro motivo —no se cierra al tocar el mapa a propósito— y la barra de
 * herramientas porque cambiar de herramienta no debería cerrar el panel que se
 * está consultando. `side-actions` es la misma razón que la barra: Deshacer,
 * Rehacer, Hecho, Cancelar y Borrar viven fuera de `#toolbar` desde que
 * tienen su propia columna, pero siguen siendo controles del dibujo en
 * curso, no algo "fuera" de él.
 */
const CLICK_OUTSIDE_EXEMPT = [
  'toolbar',
  // Elegir otro de la lista cambia la ficha abierta en vez de cerrarla.
  'selection-picker',
  'side-actions',
  'palette',
  'profile-sheet',
  'btn-scale',
  'device-panel',
  'stereo-view',
];

/**
 * Cierra los paneles al hacer clic fuera de ellos.
 *
 * En tablet esto ya lo resolvía `onMapTap`, porque cualquier toque cae sobre el
 * mapa. Desde un PC no: se pulsa un botón de la barra superior, o el borde de
 * la ventana, y el panel se quedaba abierto tapando el mapa.
 *
 * Va en captura y sobre `pointerdown` —no sobre `click`— para que cierre antes
 * de que el elemento de debajo reaccione, que es lo que uno espera de un
 * popover.
 */
/**
 * Publica el ancho real de la barra de herramientas como `--toolbar-w`.
 *
 * La barra envuelve en columnas cuando no le cabe todo a lo alto —es lo que
 * evita que se recorten Escala, GPS o Hecho en una tablet apaisada— y por eso
 * su ancho ya no es una constante que se pueda escribir en el CSS. Lo que
 * cuelga a su derecha, hoy la marca, necesita saberlo para no plantarse
 * encima. Se recalcula al girar la tablet y al aparecer o desaparecer un
 * botón, que es cuando puede cambiar el número de columnas.
 *
 * De paso publica `--top-right-h`, el alto real de la fila Project / Layers
 * / ... En PC esa fila y la columna Deshacer/Rehacer/Hecho/Cancelar/Borrar
 * (`.side-actions`) comparten la esquina superior derecha, y la fila
 * envuelve a dos o tres líneas en una ventana angosta —«Con siete botones ya
 * no caben en una fila en el iPad en vertical», dice su propio comentario—,
 * así que un alto fijo en el CSS habría dejado la columna encima de las
 * píldoras en cuanto envuelven. Medido aquí, `.side-actions` siempre se
 * apoya justo debajo, envuelva lo que envuelva.
 */
/**
 * Marca por qué lado le quedan botones escondidos a la fila de arriba.
 *
 * En la disposición compacta esa fila se desliza con la barra de
 * desplazamiento oculta; app.css desvanece el borde que lleve `more-l` o
 * `more-r`, que es la única pista de que la tira sigue. Donde la fila cabe
 * entera —o envuelve, como en PC— no sobra nada y no se pone ninguna.
 */
function wireTopRowFade() {
  for (const fila of document.querySelectorAll('.top-right, .toolbar')) fadeEdges(fila);
  // Notas largas: dos líneas, y completas al tocarlas (`.hint` en app.css).
  document.addEventListener('click', (e) => {
    if (!e.target.closest('a, button, input, select')) e.target.closest('.hint')?.classList.toggle('open');
  });
}

function fadeEdges(fila) {
  const medir = () => {
    const resto = fila.scrollWidth - fila.clientWidth;
    fila.classList.toggle('more-l', resto > 1 && fila.scrollLeft > 4);
    fila.classList.toggle('more-r', resto > 1 && fila.scrollLeft < resto - 4);
  };
  fila.addEventListener('scroll', medir, { passive: true });
  addEventListener('resize', medir);
  if (typeof ResizeObserver === 'function') new ResizeObserver(medir).observe(fila);
  medir();
}

function wireToolbarWidth() {
  const barra = $('toolbar');
  const marca = document.querySelector('.brand');
  const arriba = document.querySelector('.top-right');
  const acciones = $('side-actions');
  const medir = () => {
    if (barra) {
      const w = Math.round(barra.getBoundingClientRect().width);
      if (w > 0) document.documentElement.style.setProperty('--toolbar-w', `${w}px`);
    }
    if (arriba) {
      const h = Math.round(arriba.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty('--top-right-h', `${h}px`);
    }
    if (acciones) {
      /*
       * En tablet `.side-actions` cae en la misma esquina inferior derecha
       * que el zoom, la brújula, el GPS y la atribución de MapLibre (ver
       * `.maplibregl-ctrl-bottom-right` en app.css): sin este alto medido, la
       * columna los tapaba enteros.
       */
      const h = Math.round(acciones.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty('--side-actions-h', `${h}px`);
    }
    if (!marca || !arriba) return;
    /*
     * Y si con ese ancho la marca ya no cabe antes de los botones, se retira.
     * Se mide en limpio —sin la clase puesta— porque lo que hay que saber es
     * si CABRÍA, no si cabe estando escondida.
     */
    marca.classList.remove('crowded', 'compact');
    const limite = () => arriba.getBoundingClientRect().left - 8;
    const noCabe = () => {
      const m = marca.getBoundingClientRect();
      return m.width > 0 && m.right > limite();
    };
    // Primero cede el nombre; si ni el logo solo cabe, se retira entera.
    if (noCabe()) {
      marca.classList.add('compact');
      if (noCabe()) marca.classList.add('crowded');
    }
  };
  /*
   * UN solo observador para los tres. Con uno por elemento, más la llamada
   * directa de arranque, `medir` —que fuerza un layout síncrono cada vez—
   * corría cuatro veces seguidas al abrir la app, porque cada observador
   * avisa al empezar a observar. Un observador entrega todos sus cambios en
   * una sola llamada por frame, antes de pintar, así que tampoco hace falta
   * la medida directa: las variables ya están puestas en el primer frame.
   */
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(medir);
    for (const el of [barra, arriba, acciones]) if (el) ro.observe(el);
  } else {
    medir();
    window.addEventListener('resize', medir);
  }
}

function wireClickOutside() {
  const dentroDeAlgoAbierto = (target) => {
    for (const id of [...DRAWERS, ...POPOVERS, 'props-menu', ...CLICK_OUTSIDE_EXEMPT]) {
      const el = $(id);
      if (el && el.contains(target)) return true;
    }
    // El menú superior abre y cierra sus propios paneles.
    const top = document.querySelector('.top-right');
    return !!(top && top.contains(target));
  };

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!anyOverlayOpen() || dentroDeAlgoAbierto(e.target)) return;
      closeOverlays();
    },
    { capture: true },
  );

  /*
   * EL MENÚ NATIVO NO APARECE SOBRE LA APLICACIÓN. NI SOBRE EL MAPA NI SOBRE
   * LO QUE LA APLICACIÓN ACABA DE PONER ENCIMA DEL MAPA.
   *
   * Esa segunda mitad es la que faltaba, y es la que hacía salir el
   * «Guardar imagen como…» de Chrome al clic derecho sobre una línea o una
   * medida. El motivo es una diferencia de plataforma:
   *
   * - En Linux y macOS, Chrome emite el `contextmenu` con el `mousedown`.
   * - En Windows lo emite al SOLTAR, después del `pointerup`.
   *
   * Y en el `pointerup` es donde se abre el menú de propiedades, colocado
   * junto al cursor. Así que en Windows, cuando llega el `contextmenu`, lo
   * que hay bajo el puntero ya no es el mapa: es el propio menú, que NO
   * cuelga de `map-host`. El manejador se iba por la rama de «esto es de
   * fuera», cerraba el menú recién abierto y dejaba pasar el evento; el
   * navegador, al construir su menú con el nuestro ya oculto, encontraba el
   * lienzo debajo y ofrecía guardar la imagen.
   *
   * De paso se quita el `closeOverlays()`: cerrar aquí no hace falta —el
   * `pointerdown` de más arriba ya cerró lo que hubiera abierto— y era justo
   * lo que se llevaba por delante el menú del elemento.
   *
   * Los campos de texto se quedan con su menú de siempre: ahí el clic derecho
   * es para copiar y pegar, y no hay nada nuestro que ofrecer en su lugar.
   */
  document.addEventListener(
    'contextmenu',
    (e) => {
      if (enCampoDeTexto(e.target)) return;
      // Todo lo demás de la página es la aplicación: el mapa, la barra, los
      // paneles y los menús. En ninguno de ellos el menú del navegador
      // aporta nada.
      e.preventDefault();
    },
    { capture: true },
  );
}

/**
 * ¿El clic cayó en algo donde escribir? Ahí el menú del navegador sigue
 * siendo el bueno: copiar, pegar, deshacer y el corrector.
 */
function enCampoDeTexto(target) {
  if (!target || !target.closest) return false;
  return !!target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
}

/** Margen al borde de la pantalla al colocar un volante, en px. */
const FLYOUT_MARGIN = 8;

/**
 * Coloca un volante junto a su botón, en coordenadas de ventana.
 *
 * El lado lo decide la FORMA de la barra y no un punto de quiebre repetido
 * aquí: cuando es columna (PC y tablet) el volante sale a la derecha, y
 * cuando es tira (móvil, al pie) sale por encima. Preguntarle al estilo ya
 * calculado evita que la media query de `app.css` y esta función se
 * contradigan cuando una de las dos cambie.
 *
 * Después se mete dentro de la pantalla a la fuerza. Sin esto, el volante de
 * Topology se salía por abajo en un iPad apaisado y por la derecha en un
 * móvil con el botón cerca del borde.
 */
function placeFlyout(toggle, flyout) {
  const barra = $('toolbar');
  const tira = getComputedStyle(barra).flexDirection === 'row';
  const t = toggle.getBoundingClientRect();

  // Se mide con el volante YA visible: oculto, `display: none` da 0×0 y todo
  // el encaje se calcularía contra una caja que no existe.
  const f = flyout.getBoundingClientRect();
  const maxX = window.innerWidth - f.width - FLYOUT_MARGIN;
  const maxY = window.innerHeight - f.height - FLYOUT_MARGIN;

  const x = tira ? t.left : t.right + 6;
  const y = tira ? t.top - f.height - 6 : t.top;

  flyout.style.left = `${Math.max(FLYOUT_MARGIN, Math.min(x, maxX))}px`;
  flyout.style.top = `${Math.max(FLYOUT_MARGIN, Math.min(y, maxY))}px`;
}

/** El grupo abierto ahora mismo, o null. */
let openFlyout = null;

function closeToolGroups() {
  if (!openFlyout) return;
  $(openFlyout.flyout).classList.remove('open');
  openFlyout = null;
}

function openToolGroup(grupo) {
  closeToolGroups();
  const flyout = $(grupo.flyout);
  flyout.classList.add('open');
  openFlyout = grupo;
  placeFlyout($(grupo.toggle), flyout);
}

/**
 * Abre y cierra los menús volantes de Create y Topology.
 *
 * Van aparte de `wireClickOutside`: ese sistema trata la barra entera como
 * "dentro" —`CLICK_OUTSIDE_EXEMPT` incluye `toolbar`—, así que un clic en
 * Navigate mientras el volante de Create está abierto no lo cerraría por esa
 * vía. Aquí basta con lo mismo que ya usa ese otro sistema: capturar el
 * `pointerdown`, antes de que el propio botón de debajo actúe.
 */
function wireToolGroups() {
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!openFlyout) return;
      /*
       * El volante ya no cuelga del grupo —vive fuera de la barra para que no
       * lo recorte— así que hay que preguntar por los dos: si solo se mirara
       * el grupo, tocar un botón del volante contaría como "fuera", se
       * cerraría en el `pointerdown` y el `click` nunca llegaría a un botón
       * que para entonces ya está en `display: none`. Es decir: no se podría
       * elegir ninguna herramienta.
       */
      if ($(openFlyout.flyout).contains(e.target) || $(openFlyout.toggle).contains(e.target)) return;
      closeToolGroups();
    },
    { capture: true },
  );

  for (const grupo of Object.values(TOOL_GROUPS)) {
    $(grupo.toggle).addEventListener('click', () => {
      if (openFlyout === grupo) closeToolGroups();
      else openToolGroup(grupo);
    });
    // Elegir una herramienta del volante lo cierra: ya se sabe qué se quería,
    // y dejarlo abierto solo taparía el mapa sin motivo.
    for (const btn of $(grupo.flyout).querySelectorAll('.tool')) {
      btn.addEventListener('click', () => closeToolGroups());
    }
  }

  /*
   * Girar la tablet cambia la barra de columna a tira —y con ella el lado por
   * el que sale el volante—, así que un volante abierto se recoloca. Lo mismo
   * al desplazar la tira: el botón se mueve y el volante se quedaría flotando
   * sobre otro.
   */
  const recolocar = () => {
    if (openFlyout) placeFlyout($(openFlyout.toggle), $(openFlyout.flyout));
  };
  window.addEventListener('resize', recolocar);
  $('toolbar').addEventListener('scroll', recolocar, { passive: true });
}

/** ¿Hay algo flotando sobre el mapa ahora mismo? */
function anyOverlayOpen() {
  if (DRAWERS.some((id) => $(id).classList.contains('open'))) return true;
  if (POPOVERS.some((id) => !$(id).classList.contains('hidden'))) return true;
  return !$('props-menu').classList.contains('hidden');
}

function openPanel(id) {
  closeOverlays();
  if (DRAWERS.includes(id)) $(id).classList.add('open');
  else $(id).classList.remove('hidden');
}

function togglePanel(id) {
  const open = DRAWERS.includes(id)
    ? $(id).classList.contains('open')
    : !$(id).classList.contains('hidden');
  closeOverlays();
  if (!open) openPanel(id);
}

/**
 * Cierra todo lo que flota sobre el mapa. Se llama también al tocar el mapa:
 * un toque afuera cierra lo que esté abierto, que es lo que uno espera de
 * cualquier panel en una tablet.
 */
export function closeOverlays() {
  flushLayerAttributes();
  /*
   * La traza a medio decidir se va con su diálogo. Dejarla dibujada sin el
   * cuadro que pregunta qué es la convertiría en una línea punteada que no se
   * puede ni guardar ni quitar: existiría solo en la pantalla.
   */
  if (!$('trace-type-menu').classList.contains('hidden')) store.clearPlaneTrace();
  for (const id of DRAWERS) $(id).classList.remove('open');
  for (const id of POPOVERS) $(id).classList.add('hidden');
  closePropsMenu();
  // El resalte solo tiene sentido mientras su recuadro está abierto; dejarlo
  // encendido marcaría un elemento del que ya no se está leyendo nada.
  if (mapBridge) mapBridge.clearForeignHighlight();
  // Salvo el de la fila elegida en la tabla, que sigue abierta.
  syncTableHighlight();
}

function mapRings(geometry, fn) {
  if (geometry.type === 'LineString') {
    return { type: 'LineString', coordinates: fn(geometry.coordinates, false) };
  }
  if (geometry.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: geometry.coordinates.map((r) => {
        const open = r.slice(0, -1);
        const out = fn(open, true);
        return [...out, out[0]];
      }),
    };
  }
  return null;
}

const smoothGeometry = (g) => mapRings(g, (coords) => (coords.length < 3 ? coords : chaikin(coords, 1)));

/**
 * La tolerancia se deriva de la extensión de la propia geometría (0,05 % de la
 * diagonal de su bbox), para que simplificar se comporte igual en un dique de
 * 200 m que en un contacto de 20 km.
 */
function simplifyGeometry(g) {
  return mapRings(g, (coords) => {
    if (coords.length < 4) return coords;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const c of coords) {
      if (c[0] < minX) minX = c[0];
      if (c[0] > maxX) maxX = c[0];
      if (c[1] < minY) minY = c[1];
      if (c[1] > maxY) maxY = c[1];
    }
    const tol = Math.hypot(maxX - minX, maxY - minY) * 0.0005;
    const out = simplifyDP(coords, tol);
    return out.length >= 3 ? out : coords;
  });
}

/**
 * Lleva una capa importada al dibujo.
 *
 * Lo que cuesta —la capa desaparece como capa y pierde su estilo QML— lo dice
 * el menú del ✎ (`layerEditPanel.js`) junto al botón que llega aquí, así que
 * no se vuelve a preguntar. Se revierte con Deshacer.
 */
function adoptLayerInto(layer) {
  const capa = store.getState().imported.find((l) => l.id === layer.id);
  const n = capa ? capa.geojson.features.length : 0;
  if (!n) {
    showBanner('That layer has no features to edit.');
    return;
  }
  const r = store.adoptImported(layer.id);
  if (!r) return;
  if (r.features.length === 0) {
    showBanner('Nothing in that layer could be turned into drawing features.');
    return;
  }
  const partes = [];
  if (r.stats.lines) partes.push(`${r.stats.lines} line(s)`);
  if (r.stats.polygons) partes.push(`${r.stats.polygons} polygon(s)`);
  if (r.stats.points) partes.push(`${r.stats.points} measurement(s)`);
  if (r.stats.controlPoints) partes.push(`${r.stats.controlPoints} control point(s) with their notes`);
  const resumen = `${partes.join(', ')} from "${layer.label}" are now editable.`;
  showBanner(r.warnings.length ? `${resumen} ${r.warnings.join(' ')}` : resumen, 'info');
}

/* ---------- atributos de una capa importada ---------- */

const LONG_IMPORTED_KEY = /^(notes?|notas?|spot[ _]notes|observaci[oó]n(es)?|comments?|.*description|descripci[oó]n)$/i;

/** Pulsación sostenida sobre una capa importada: sus campos, en solo lectura. */
export function openImportedAttrs(hit, screen) {
  const { layer: capa, feature, exact } = hit;
  // Con su tabla abierta, la respuesta al toque es la fila, no otro recuadro.
  if (exact && pickInTable(capa.id, feature)) return;
  openAttrs({
    title: importedTitle(capa.label, feature),
    entries: importedEntries(feature),
    screen,
    empty: 'This feature carries no attributes in the GeoPackage.',
    // Las notas (Notes de StraboSpot) son párrafos: a ancho completo siempre.
    isLong: (k) => LONG_IMPORTED_KEY.test(k),
    // Se dice cuando el resalte no es fiable, en vez de dejar creer que lo es.
    note: exact
      ? "Read-only · to select and edit it, turn on the layer's ✎ in Layers"
      : 'Imported layer · the highlight may be clipped',
  });
  if (!exact) return;
  const acciones = document.createElement('div');
  acciones.className = 'attrs-actions';
  const tabla = document.createElement('button');
  tabla.type = 'button';
  tabla.className = 'pill';
  tabla.textContent = 'Show in table';
  tabla.addEventListener('click', () => openAttrTable(capa.id, feature));
  acciones.append(tabla);
  // Arriba, donde se ve sin recorrer una ficha de veinte columnas.
  $('attrs-body').querySelector('.attrs-note').after(acciones);
}

/**
 * Abre el perfil estructural desde el topográfico que ya está calculado.
 *
 * La traza es la MISMA línea, no una nueva: la topografía del corte y la del
 * perfil tienen que ser la misma, y volver a muestrear el DEM para la misma
 * sección sería pedirle a la red lo que ya se tiene.
 */
function openSectionFromProfile() {
  const st = store.getState();
  const perfil = st.profile;
  if (!perfil || !perfil.coords || perfil.coords.length < 2) {
    showBanner('Draw a profile line first: the section is built on it.');
    return;
  }

  /*
   * Solo se proyecta lo que ya estuviera seleccionado con el lazo —nunca "todo
   * lo que caiga cerca"—, y el botón "Project dips" de la propia vista es el
   * camino normal para elegir el resto. Sin nada elegido, el corte se abre
   * solo con la topografía: es un lienzo en blanco a la espera de ese botón.
   */
  const seleccionadas = store
    .selectedFeatures()
    .filter((f) => f.geometry.type === 'Point' && f.properties.geomKind === 'measurement')
    .map((f) => f.properties.id);

  store.requestSection({
    coords: perfil.coords,
    measurementIds: seleccionadas,
    maxOffset: null,
    projection: store.getState().dipProjection,
  });
}

/* ---------- elegir qué manteos van al corte ---------- */

/** Refleja `dipProjection` en el desplegable "Project dips". */
function syncProjectDipsMenu() {
  const p = store.getState().dipProjection;
  $('dip-proj-orthogonal').checked = p.method === 'orthogonal';
  $('dip-proj-plunge').checked = p.method === 'plunge';
  if (document.activeElement !== $('dip-proj-trend')) $('dip-proj-trend').value = String(p.trend);
  if (document.activeElement !== $('dip-proj-plunge-val')) {
    $('dip-proj-plunge-val').value = String(p.plunge);
  }
  $('dip-proj-trend').disabled = p.method !== 'plunge';
  $('dip-proj-plunge-val').disabled = p.method !== 'plunge';
}

/**
 * Botón "Select dips on map" del desplegable: cierra el corte, pasa a Elegir
 * y deja el mapa a la vista para marcar los manteos. `beginPickDips` guarda
 * el método elegido; `renderPickDipsBar` es quien confirma o cancela después.
 */
function pickDipsOnMap() {
  const s = store.getState().section;
  if (!s) return;
  const method = $('dip-proj-plunge').checked ? 'plunge' : 'orthogonal';
  const trend = Number($('dip-proj-trend').value) || 0;
  const plunge = Number($('dip-proj-plunge-val').value) || 0;
  store.setDipProjection({ method, trend, plunge });
  store.beginPickDips({ coords: s.coords, method, trend, plunge });
  closeOverlays();
}

/** Refresca la barra flotante de confirmación mientras se eligen manteos. */
function renderPickDipsBar() {
  const st = store.getState();
  const bar = $('pickdips-bar');
  if (!st.pickDips) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  const n = store
    .selectedFeatures()
    .filter((f) => f.geometry.type === 'Point' && f.properties.geomKind === 'measurement').length;
  $('pickdips-count').textContent = `${n} selected`;
  $('pickdips-confirm').disabled = n === 0;
  $('pickdips-note').textContent =
    st.pickDips.method === 'plunge'
      ? `Select the dip measurements to project along ${Math.round(st.pickDips.trend)}/${Math.round(st.pickDips.plunge)}, then press Project.`
      : 'Select the dip measurements to project onto the section, then press Project.';
}

/* ---------- escala de trabajo ---------- */

/**
 * Última escala publicada por el mapa. Se guarda porque el desplegable la
 * necesita para proponer una escala nueva y para marcar cuál está vigente, y
 * el mapa solo la manda cuando cambia.
 */
let escalaActual = NaN;

/**
 * Lectura de la escala. La manda el mapa cada vez que se mueve, así que este
 * camino tiene que ser barato: se escriben dos nodos de texto y una clase.
 */
export function renderScale(denominator) {
  escalaActual = denominator;
  const fijada = store.getState().scaleLock;
  $('scale-value').textContent = formatScale(denominator);
  $('scale-lock-mark').hidden = !fijada;
  $('btn-scale').classList.toggle('locked', !!fijada);
  $('t-scale').classList.toggle('active', !!fijada);
  if (!$('scale-menu').classList.contains('hidden')) renderScaleMenu();
}

/** Contenido del desplegable: la lista, lo que está vigente y los controles. */
function renderScaleMenu() {
  const s = store.getState();
  const fijada = s.scaleLock;

  $('scale-current').textContent = fijada
    ? `Locked at ${formatScale(fijada)}. The map pans; the zoom is held.`
    : `Now showing ${formatScale(escalaActual)}. Pick one to snap the map to it.`;

  const grid = $('scale-presets');
  grid.textContent = '';
  for (const d of s.scalePresets) {
    const b = document.createElement('button');
    b.type = 'button';
    // Vigente es la fijada; sin fijar, la que esté a menos de un 2 % de lo que
    // se ve — marcar una exacta con el zoom libre no significaría nada.
    const vigente = fijada
      ? d === fijada
      : Number.isFinite(escalaActual) && Math.abs(escalaActual - d) / d < 0.02;
    b.className = vigente ? 'active' : '';
    b.append(document.createTextNode(formatScale(d)));
    b.addEventListener('click', () => pickScale(d));

    const quitar = document.createElement('span');
    quitar.className = 'drop';
    quitar.textContent = '✕';
    quitar.title = 'Remove from the list';
    quitar.addEventListener('click', (e) => {
      // Sin esto, quitar una escala además saltaría a ella.
      e.stopPropagation();
      store.removeScalePreset(d);
      renderScaleMenu();
    });
    b.appendChild(quitar);
    grid.appendChild(b);
  }

  $('scale-lock').checked = !!fijada;
  const px = $('scale-pixel-mm');
  if (document.activeElement !== px) px.value = String(s.scalePixelMm);

  renderScreenSection(s.scalePixelMm);
}

/**
 * Lo que el dispositivo SÍ cuenta de su pantalla.
 *
 * Resolución en píxeles CSS y cuántos píxeles físicos hay detrás de cada uno.
 * El tamaño del vidrio no está en esta lista porque no existe ninguna API que
 * lo dé: es justo el dato que hay que preguntar.
 *
 * Se lee de `window.screen` y no del tamaño de la ventana a propósito. La
 * ventana se redimensiona —media pantalla, split view en el iPad— y el píxel
 * no cambia de tamaño por eso; la pantalla es la que tiene una diagonal fija
 * que el usuario puede ir a medir.
 */
function detectScreen() {
  const w = Math.round(window.screen && window.screen.width ? window.screen.width : 0);
  const h = Math.round(window.screen && window.screen.height ? window.screen.height : 0);
  const dpr = Number(window.devicePixelRatio) || 1;
  return { w, h, dpr, ok: w > 0 && h > 0 };
}

/** Rellena, una sola vez, la lista de tamaños estándar. */
function fillScreenSizes() {
  const sel = $('scale-screen-preset');
  if (sel.options.length) return;
  const nada = document.createElement('option');
  nada.value = '';
  nada.textContent = 'OGC standard pixel (0.28 mm)';
  sel.appendChild(nada);
  for (const s of SCREEN_SIZES) {
    const o = document.createElement('option');
    o.value = String(s.inches);
    o.textContent = s.label;
    sel.appendChild(o);
  }
}

/**
 * La parte de "esta pantalla" del desplegable.
 *
 * Los tres controles dicen lo mismo de tres maneras y por eso se mantienen
 * sincronizados: elegir 15,6" escribe el milímetro correspondiente, y escribir
 * un milímetro a mano deja marcada la diagonal que lo produce, si es una de la
 * lista. Sin eso, el panel mostraría a la vez un tamaño elegido y un píxel que
 * no se corresponde con él, y no habría manera de saber cuál manda.
 */
function renderScreenSection(pixelMm) {
  fillScreenSizes();
  const sc = detectScreen();

  $('scale-screen-detected').textContent = sc.ok
    ? `Detected: ${sc.w} × ${sc.h} CSS pixels at ${sc.dpr.toFixed(2)}× device ratio (${Math.round(sc.w * sc.dpr)} × ${Math.round(sc.h * sc.dpr)} real pixels). How big the glass is, no browser will say.`
    : 'This browser does not report the screen resolution; use the ruler below.';

  const diagonal = sc.ok ? diagonalFromPixelMm(pixelMm, sc.w, sc.h) : null;

  const campo = $('scale-screen-diagonal');
  if (document.activeElement !== campo) campo.value = diagonal === null ? '' : String(diagonal);

  const sel = $('scale-screen-preset');
  const estandar = Math.abs(pixelMm - STANDARD_PIXEL_MM) < 0.0005;
  // La coincidencia con la lista se juzga con holgura: 15,6" y 15,61" son la
  // misma pantalla, y exigir igualdad exacta dejaría el desplegable en blanco
  // justo después de haber elegido en él.
  const match = estandar || diagonal === null
    ? null
    : SCREEN_SIZES.find((s) => Math.abs(s.inches - diagonal) < 0.15);
  sel.value = match ? String(match.inches) : '';

  const bar = $('scale-ruler');
  const ancho = bar.getBoundingClientRect().width || bar.offsetWidth;
  const mm = ancho * pixelMm;
  $('scale-ruler-label').textContent = mm > 0 ? `${mm.toFixed(1)} mm` : '—';
  $('scale-ruler-hint').textContent =
    'Check it with a real ruler. With the pixel size above, this bar claims to measure:';
  const campoRegla = $('scale-ruler-mm');
  if (document.activeElement !== campoRegla) campoRegla.placeholder = mm > 0 ? mm.toFixed(1) : '';
  // El ancho medido es el que hay que devolverle a la calibración; el panel
  // puede estar más angosto en una tablet en vertical que en un monitor.
  bar.dataset.mm = String(mm);
}

/**
 * Toque en una escala de la lista.
 *
 * Con el candado puesto, elegir otra cambia a esa escala y la deja fijada; sin
 * él, solo lleva el mapa ahí y el zoom sigue libre. Es la diferencia entre
 * "ponme a 1:25.000" y "trabajo a 1:25.000".
 */
function pickScale(denominator) {
  if (store.getState().scaleLock) store.setScaleLock(denominator);
  else if (mapBridge) mapBridge.goToScale(denominator);
  renderScaleMenu();
}

function wireScale() {
  const abrir = () => {
    togglePanel('scale-menu');
    if (!$('scale-menu').classList.contains('hidden')) renderScaleMenu();
  };
  // Dos puertas al mismo panel: la píldora del pie, que además muestra la
  // escala vigente, y el botón de la barra, que es donde se busca cuando lo
  // que se quiere es FIJARLA antes de empezar a dibujar.
  $('btn-scale').addEventListener('click', abrir);
  $('t-scale').addEventListener('click', abrir);
  $('btn-close-scale').addEventListener('click', () => closeOverlays());

  $('scale-lock').addEventListener('change', (e) => {
    if (!e.target.checked) {
      store.setScaleLock(null);
    } else {
      /*
       * Al fijar sin haber elegido antes se toma la escala que se está viendo,
       * redondeada a una de mapeo. Fijar un 1:37.412 sería fijar el accidente
       * de dónde quedó el zoom, no una escala de trabajo.
       */
      const s = store.getState();
      const propuesta = Number.isFinite(escalaActual) ? niceScale(escalaActual) : s.scalePresets[0];
      store.setScaleLock(s.scalePresets.includes(propuesta) ? propuesta : store.addScalePreset(propuesta));
    }
    renderScaleMenu();
  });

  const añadir = () => {
    const campo = $('scale-custom');
    const d = parseScale(campo.value);
    if (d === null) {
      showBanner('That is not a scale. Write it as 1:12 500, 12500 or 25k.');
      return;
    }
    store.addScalePreset(d);
    campo.value = '';
    pickScale(d);
  };
  $('scale-add').addEventListener('click', añadir);
  $('scale-custom').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') añadir();
  });

  $('scale-pixel-mm').addEventListener('change', (e) => store.setScalePixelMm(e.target.value));
  $('scale-pixel-reset').addEventListener('click', () => {
    store.setScalePixelMm(STANDARD_PIXEL_MM);
    renderScaleMenu();
  });
  $('scale-reset').addEventListener('click', () => {
    store.resetScalePresets();
    renderScaleMenu();
  });

  /* --- el tamaño de esta pantalla --- */

  const desdeDiagonal = (pulgadas) => {
    const sc = detectScreen();
    if (!sc.ok) {
      showBanner('This browser does not report the screen resolution; use the ruler instead.');
      return;
    }
    const mm = pixelMmFromDiagonal(pulgadas, sc.w, sc.h);
    if (mm === null) {
      showBanner('That is not a screen diagonal. Type it in inches, like 15.6.');
      return;
    }
    store.setScalePixelMm(mm);
    renderScaleMenu();
    showBanner(
      `A ${pulgadas}″ screen at ${sc.w} × ${sc.h} puts one pixel at ${mm.toFixed(3)} mm. The map now measures what it says — but it no longer matches QGIS, which assumes 0.28 mm.`,
      'info',
    );
  };

  $('scale-screen-preset').addEventListener('change', (e) => {
    const v = e.target.value;
    // La entrada vacía es el píxel estándar, que es una decisión y no un
    // "sin elegir": vuelve al supuesto de la OGC.
    if (!v) {
      store.setScalePixelMm(STANDARD_PIXEL_MM);
      renderScaleMenu();
      return;
    }
    desdeDiagonal(Number(v));
  });

  const aplicarDiagonal = () => desdeDiagonal(Number($('scale-screen-diagonal').value));
  $('scale-screen-apply').addEventListener('click', aplicarDiagonal);
  $('scale-screen-diagonal').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') aplicarDiagonal();
  });

  const calibrar = () => {
    const medido = Number($('scale-ruler-mm').value);
    const nominal = Number($('scale-ruler').dataset.mm);
    const mm = calibratePixelMm(store.getState().scalePixelMm, medido, nominal);
    if (mm === null) {
      showBanner('That reading does not fit any screen. Measure the bar in millimetres.');
      return;
    }
    store.setScalePixelMm(mm);
    $('scale-ruler-mm').value = '';
    renderScaleMenu();
    showBanner(
      `Calibrated: one pixel is ${mm.toFixed(3)} mm on this screen, so the scale bar now measures what it says.`,
      'info',
    );
  };
  $('scale-ruler-apply').addEventListener('click', calibrar);
  $('scale-ruler-mm').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') calibrar();
  });
}

/** Cuánto dura un aviso en pantalla antes de desvanecerse solo, en ms. */
const BANNER_TIMEOUT_MS = 10000;
/** Cuánto tarda el desvanecimiento en sí, para no ocultarlo antes de que acabe. */
const BANNER_FADE_MS = 600;

let bannerFadeTimer = null;
let bannerHideTimer = null;

/**
 * Lo que hay que deshacer cuando el aviso de ahora desaparezca.
 *
 * Existe por el espesor estratigráfico: mientras su resultado está en pantalla
 * el mapa dibuja la línea punteada entre las dos superficies y el punto
 * auxiliar desde el que se midió, y eso solo tiene sentido mientras se está
 * leyendo el número. Cerrado el aviso, es basura sobre el dibujo.
 */
let bannerCleanup = null;

function runBannerCleanup() {
  const fn = bannerCleanup;
  bannerCleanup = null;
  if (fn) fn();
}

export function showBanner(text, variant = 'warn', { onDismiss = null } = {}) {
  const el = $('banner');
  // Un aviso nuevo se lleva por delante al anterior, así que lo que aquel
  // dejara pendiente de limpiar se limpia ahora y no cuando caduque su reloj.
  runBannerCleanup();
  bannerCleanup = onDismiss;

  $('banner-text').textContent = text;
  el.classList.remove('hidden', 'fade-out');
  el.classList.toggle('info', variant === 'info');

  // Un aviso nuevo cancela el reloj del anterior: los diez segundos son desde
  // que ESTE se leyó, no un resto del que estaba puesto antes.
  clearTimeout(bannerFadeTimer);
  clearTimeout(bannerHideTimer);
  bannerFadeTimer = setTimeout(() => {
    el.classList.add('fade-out');
    bannerHideTimer = setTimeout(() => {
      el.classList.add('hidden');
      runBannerCleanup();
    }, BANNER_FADE_MS);
  }, BANNER_TIMEOUT_MS);
}

function setBusy(text) {
  const el = $('busy');
  if (!text) {
    el.classList.add('hidden');
    return;
  }
  $('busy-text').textContent = text;
  el.classList.remove('hidden');
}

/* ---------- GeoPackage ---------- */

/* ---------- la lámina del mapa ---------- */

/**
 * Escribe la vista del mapa como lámina.
 *
 * Todo el trabajo está en otros dos módulos —`mapFrame` compone y `mapExport`
 * escribe—; aquí solo se recogen las opciones del panel, se avisa de lo que el
 * usuario tiene que saber y se entrega el archivo.
 */
async function doExportMapImage(format) {
  if (!mapBridge || !mapBridge.captureForExport) return;
  const titulo = $('map-export-title').value.trim();
  const credito = $('map-export-credit').value.trim();
  const escala = Number($('map-export-scale').value) || 2;

  setBusy('Composing the sheet…');
  try {
    // El GeoTIFF es solo el mapa: su resolución es la del lienzo, así que se
    // redibuja con la densidad de píxeles pedida en vez de reescalar después.
    const view = await mapBridge.captureForExport(format === 'tif' ? { pixelRatio: escala } : {});
    const { blob, filename, layout } = await exportMapImage(view, {
      format,
      title: titulo,
      scale: escala,
      credit: credito || undefined,
    });
    downloadBlob(blob, filename);

    if (format === 'tif') {
      showBanner(
        `Map exported as a georeferenced GeoTIFF (Web Mercator, EPSG:3857), ` +
          `${view.pixelWidth}\u2009\u00D7\u2009${view.pixelHeight} px. It opens in place in ` +
          `StructuralSketcher's map view, QGIS or ArcGIS.` +
          (view.flattened ? ' Taken in plan view.' : ''),
        'info',
      );
      return;
    }

    const mm = pageSizeMm(layout);
    const aviso = view.flattened
      ? ' Taken in plan view: tilted, a map has no single scale and no honest coordinate frame.'
      : '';
    showBanner(
      `Map exported as ${format.toUpperCase()}, ${mm.width}\u2009\u00D7\u2009${mm.height} mm on paper.${aviso}`,
      'info',
    );
  } catch (err) {
    showBanner(`Could not export the map view: ${err && err.message ? err.message : err}`);
  } finally {
    setBusy(null);
  }
}

/** Lo que el panel dice del encuadre de ahora, antes de exportar nada. */
function renderMapExportNote() {
  const nota = $('map-export-note');
  if (!nota) return;
  const s = store.getState();
  const partes = [];
  if (Number.isFinite(escalaActual)) partes.push(`Now showing ${formatScale(escalaActual)}.`);
  if (s.terrain3d) {
    partes.push('3D terrain is on: the sheet will be taken flat, from directly above.');
  }
  nota.textContent = partes.join(' ');
}

async function doExportGeoPackage() {
  const features = store.getState().features;
  if (!features.length) return;
  setBusy('Building GeoPackage…');
  try {
    const st = store.getState();
    const bytes = await exportGeoPackage(features, st.units, st.ornaments, st.controlPointStyle);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(
      new Blob([bytes], { type: 'application/geopackage+sqlite3' }),
      `fielddraw-${stamp}.gpkg`,
    );
    showBanner(
      `GeoPackage exported with ${features.length} feature(s) and their QGIS symbology.`,
      'info',
    );
  } catch (err) {
    showBanner(`Could not export the GeoPackage: ${err.message}`);
  } finally {
    setBusy(null);
  }
}

/**
 * Los puntos de control como tabla.
 *
 * Va aparte del GeoPackage y no dentro: un CSV es lo que se abre en una
 * planilla para preparar el envío de muestras al laboratorio, y ahí el
 * GeoPackage —que es lo que se abre en QGIS— no sirve de nada.
 */
function doExportControlPointsCSV() {
  const puntos = store.getState().features.filter(isControlPoint);
  if (!puntos.length) {
    showBanner('No control points yet: place some with Create ▸ Control first.', 'warn');
    return;
  }
  const stamp = new Date().toISOString().slice(0, 10);
  downloadText(
    controlPointsCSV(puntos),
    `fielddraw-control-points-${stamp}.csv`,
    'text/csv;charset=utf-8',
  );
  showBanner(`${puntos.length} control point(s) exported as CSV.`, 'info');
}

async function doOpenTiles(file, say = showBanner) {
  const isMbtiles = file.name.toLowerCase().endsWith('.mbtiles');
  if (isMbtiles && file.size > MBTILES_WARN_BYTES) {
    const proceed = confirm(
      `${file.name} is ${fmtMB(file.size)}. An MBTiles is loaded entirely into memory, ` +
        `so one this size may exhaust the iPad's RAM. Converting it to PMTiles ` +
        `would make it work through range reads.\n\nOpen it anyway?`,
    );
    if (!proceed) return;
  }
  setBusy(`Opening ${file.name}…`);
  try {
    const id = `tiles-${Date.now().toString(36)}`;
    const descriptor = isGeoTiffName(file.name)
      ? await openGeoTiffAsking(file, id)
      : await openTileFile(file, id);
    if (!descriptor) return;
    store.addTileSet(descriptor);
    await rememberImported(id, 'tiles', file, descriptor.derived, say);
    if (descriptor.protocol === 'geotiff') {
      const [w, h] = descriptor.pixels;
      say(
        `${descriptor.label}: ${w} × ${h} px, ${descriptor.crs}.` +
          (descriptor.stretched
            ? ' It holds one band of values (an elevation model?), shown here in greys; it is not used as the elevation source.'
            : ''),
        'info',
      );
      return;
    }
    const kind = descriptor.tileKind === 'vector' ? 'vector' : 'raster';
    const zooms = `z${descriptor.minzoom}–${descriptor.maxzoom}`;
    const extra =
      descriptor.tileKind === 'vector' && descriptor.vectorLayers.length
        ? ` · ${descriptor.vectorLayers.length} layer(s): generic style, the format carries no symbology`
        : '';
    say(`${descriptor.label}: ${kind} ${descriptor.format}, ${zooms}${extra}.`, 'info');
  } catch (err) {
    say(`Could not open ${file.name}: ${readableError(err)}`);
  } finally {
    setBusy(null);
  }
}

/**
 * Abre un `.tif` y, si no declara su sistema de coordenadas, lo pregunta.
 *
 * @returns {Promise<object|null>} null si se canceló la pregunta
 */
async function openGeoTiffAsking(file, id) {
  const onProgress = (f) => setBusy(`Preparing ${file.name}… ${Math.round(f * 100)}%`);
  let epsg;
  let aviso = '';
  for (;;) {
    try {
      return await openTileFile(file, id, { epsg, onProgress });
    } catch (err) {
      if (err.code !== 'NO_CRS' && !(epsg && ['BAD_EPSG', 'UNKNOWN_CRS'].includes(err.code))) throw err;
      if (epsg) aviso = `${err.message}.\n\n`;
    }
    const r = prompt(
      `${aviso}${file.name} has coordinates but does not say in which system. Type its EPSG code:\n\n` +
        '32719 / 32718 — WGS 84 UTM 19S / 18S\n24879 / 24878 — PSAD56 UTM 19S / 18S\n29189 / 29188 — SAD69 UTM 19S / 18S\n4326 — lat/long',
      epsg ? String(epsg) : '32719',
    );
    if (r === null) return null;
    epsg = Number(String(r).replace(/\D/g, '')) || -1;
  }
}

/* ---------- cortar y unir ---------- */

let editBusy = false;

/**
 * Cuántos grados de latitud son unos píxeles en el centro de la vista: a qué
 * distancia del contorno un extremo del trazo se toma por apoyado en él.
 */
function pixelsToDegrees(px) {
  if (!mapBridge) return 0;
  const { map } = mapBridge;
  const lat = map.getCenter().lat * (Math.PI / 180);
  return (px * 360 * Math.cos(lat)) / (512 * 2 ** map.getZoom());
}

const RESHAPE_TOUCH_PX = 14;

/**
 * Aplica la línea de reshape y acomoda a los vecinos.
 *
 * Si funcionó se vuelve a Elegir, con lo redibujado todavía marcado. Quedarse
 * en Reshape hacía que el siguiente toque —casi siempre, para elegir otro
 * polígono— empezara otra línea sin decirlo, y parecía que la app había dejado
 * de seleccionar. Si no funcionó se sigue en Reshape, para repetir el trazo.
 */
async function runReshape(linea) {
  store.clearPendingReshape();
  try {
    const trazo = { ...linea, tolerance: pixelsToDegrees(RESHAPE_TOUCH_PX) };
    const { redibujados, intactos, cambios } = applyReshape(trazo);
    if (redibujados === 0) {
      // Pudo costar varios tramos: se devuelve, para seguirla. Si se salió a
      // Elegir ya no hay dónde; el cambio de herramienta termina después de
      // esto, y por eso se espera a que haya terminado.
      await null;
      if (store.reopenReshape(linea)) {
        showBanner(
          'Nothing was reshaped yet: the line has to start and end on the outline, or cross it twice. Keep drawing it, or press Discard.',
          'warn',
        );
        return;
      }
      showBanner(
        'Nothing was reshaped: the line has to start and end on the outline, or cross it twice. Draw it again, or go back to Select to choose another feature.',
        'warn',
      );
      return;
    }
    if (store.getState().tool === 'reshape') store.setTool('select');
    const { vecinos, cubiertos, fallidos } = await settleNeighbours(cambios, trazo);
    const partes = [`${redibujados} feature(s) reshaped.`];
    if (intactos) partes.push(`${intactos} left alone: the line did not cross them.`);
    if (vecinos) partes.push(`${vecinos} neighbouring polygon(s) adjusted to the new outline.`);
    if (cubiertos) partes.push(`${cubiertos} polygon(s) lie entirely under the new outline and were left as they are.`);
    if (fallidos) partes.push(`${fallidos} neighbouring polygon(s) could not be adjusted: check them for overlaps.`);
    showBanner(partes.join(' '), fallidos ? 'warn' : 'info');
  } catch (err) {
    showBanner(err.message, 'warn');
  }
}

/**
 * Resta el área dibujada. Asíncrono como el corte: usa JSTS, que se descarga
 * la primera vez que hace falta.
 */
async function runHole(hole) {
  if (editBusy) {
    store.clearPendingHole();
    showBanner('Another geometry operation is still running.');
    return;
  }
  editBusy = true;
  setBusy('Removing the area…');
  try {
    const { abiertos, piezas, partidos } = await applyHole(hole);
    if (abiertos === 0) {
      showBanner('That area did not overlap the polygon, so nothing was removed.');
    } else if (partidos) {
      // Que se parta en dos no es un error: es lo que pasa cuando el área
      // atraviesa el polígono de lado a lado. Se dice, porque el resultado no
      // es el hueco que se esperaba.
      showBanner(
        `${abiertos} polygon(s) cut through into ${piezas} pieces: the area crossed them from side to side instead of leaving a hole.`,
        'info',
      );
    } else {
      showBanner(`Hole removed from ${abiertos} polygon(s).`, 'info');
    }
  } catch (err) {
    showBanner(err.message);
  } finally {
    store.clearPendingHole();
    setBusy(null);
    editBusy = false;
  }
}

async function runCut(cut) {
  if (editBusy) return;
  // El corte exige elegir antes qué se corta: aplicarlo a todo el mapa por
  // omisión es demasiado destructivo para un gesto tan fácil de disparar.
  if (store.getState().selection.length === 0) {
    showBanner(
      'Select what you want to split first: Select tool, tap it, then come back to Split.',
    );
    store.clearPendingCut();
    return;
  }
  editBusy = true;
  setBusy('Splitting…');
  try {
    const { cortados, piezas } = await applyCut(cut);
    const conQue = cut.type === 'feature' ? 'The cutting feature' : 'The split line';
    if (cortados === 0) showBanner(`${conQue} did not cross any other feature.`);
    else showBanner(`${cortados} feature(s) split into ${piezas} pieces.`, 'info');
  } catch (err) {
    showBanner(`Could not split: ${err.message}`);
  } finally {
    store.clearPendingCut();
    setBusy(null);
    editBusy = false;
  }
}

/**
 * Confirmación topológica. Es síncrona a propósito: sobre un dibujo de terreno
 * son milisegundos, y meterla en un worker obligaría a serializar todo el
 * conjunto de features de ida y de vuelta.
 */
/** Abre el desplegable del botón Topología, con el alcance ya calculado. */
function openTopoMenu() {
  const s = store.getState();
  const n = s.selection.length || store.workingFeatures().length;
  $('topo-scope').textContent = s.selection.length
    ? `Will run on the ${s.selection.length} selected feature(s).`
    : `Nothing selected: will run on all ${n} feature(s).`;
  syncTopoTolerance(s.topoTolerance);
  openPanel('topo-menu');
}

/** Mantiene alineados los dos controles de tolerancia y el store. */
function syncTopoTolerance(value, from) {
  const v = Math.max(0.1, Number(value) || 0.1);
  for (const id of ['opt-topo-tol', 'topo-menu-range', 'opt-topo-tol-num', 'topo-menu-num']) {
    const el = $(id);
    if (el && id !== from) el.value = String(id.endsWith('range') || id === 'opt-topo-tol' ? Math.min(v, 200) : v);
  }
  store.setTopoTolerance(v);
}

function runTopology() {
  try {
    const r = applyTopology();
    const alcance = store.getState().selection.length
      ? `${r.revisados} selected feature(s)`
      : `${r.revisados} feature(s)`;
    if (!r.cambio) {
      showBanner(
        `Topology already consistent across ${alcance}: ${r.compartidos} shared vertex/vertices.`,
        'info',
      );
      return;
    }
    const extra = r.degenerados
      ? ` ${r.degenerados} geometry/geometries were left alone so they would not degenerate.`
      : '';
    showBanner(
      `Topology applied to ${alcance}: ${r.fusionados} vertex/vertices fused, ` +
        `${r.insertados} inserted, ${r.compartidos} shared node(s).${extra}`,
      'info',
    );
  } catch (err) {
    showBanner(err.message);
  }
}

/* ---------- atajos de teclado ---------- */

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');

/**
 * Cambia de herramienta.
 *
 * Queda como envoltorio de `setTool` —y no como llamada directa— porque el
 * despachador de teclas y el botón de Hueco pasan por aquí: es el único sitio
 * donde meter un aviso si alguna herramienta vuelve a poder rechazarse. Hoy
 * ninguna lo hace.
 */
function pickTool(tool) {
  if (store.setTool(tool) === false) {
    if (store.getState().layerEdit) {
      showBanner(LAYER_TOOL_TITLE);
      return;
    }
    showBanner(
      'Not available while 3D terrain is on: on tilted ground the point you click is not the point on the map. Line and Polygon still work here. Press 3 to go back to plan view.',
    );
  }
}

/** Rota la certeza activa. Los tipos acotados (pliegues) se quedan en observado. */
function cycleCertainty() {
  const s = store.getState();
  if (isObservedOnly(s.lineType)) {
    showBanner(`${LINE_TYPE_BY_ID.get(s.lineType).label} is only mapped as observed.`);
    return;
  }
  const i = CERTAINTIES.findIndex((c) => c.id === s.certainty);
  const next = CERTAINTIES[(i + 1) % CERTAINTIES.length];
  store.setCertainty(next.id);
  showBanner(`Certainty: ${next.label.toLowerCase()}.`, 'info');
}

/**
 * Escape en cascada, de lo más superficial a lo más profundo. Pulsarlo varias
 * veces desanda el estado sin sorpresas, en vez de tirarlo todo de golpe: un
 * solo Escape no debería descartar un trazo de veinte vértices solo porque
 * había un panel abierto.
 */
function handleEscape() {
  // El perfil estructural y el estereograma tapan la pantalla entera: son lo
  // primero que hay que poder cerrar, antes que cualquier panel que quedara
  // debajo.
  if (store.getState().section) {
    store.clearSection();
    return;
  }
  if (isStereogramOpen()) {
    closeStereogram();
    return;
  }
  if (anyOverlayOpen()) {
    closeOverlays();
    return;
  }
  // Un volante de la barra también es algo abierto por encima del mapa, y va
  // antes que descartar el trazo: cerrar un menú no debería costar el dibujo.
  if (openFlyout) {
    closeToolGroups();
    return;
  }
  const s = store.getState();
  if (s.draft) {
    store.cancelDraft();
    return;
  }
  if (s.selection.length) {
    store.clearSelection();
    return;
  }
  if (isAttrTableOpen()) {
    closeAttrTable();
    return;
  }
  if (s.tool !== 'navigate') store.setTool('navigate');
}

/** Qué hace cada acción de la tabla de atajos. */
function shortcutActions() {
  return {
    'tool-navigate': () => pickTool('navigate'),
    'tool-select': () => pickTool('select'),
    'tool-line': () => pickTool('line'),
    'tool-polygon': () => pickTool('polygon'),
    'tool-hole': () => pickTool('hole'),
    'tool-vertices': () => pickTool('vertices'),
    'tool-cut': () => pickTool('cut'),
    'tool-reshape': () => pickTool('reshape'),
    'tool-measure': () => pickTool('measure'),
    'tool-profile': () => pickTool('profile'),

    'toggle-snap': () => store.setSnapEnabled(!store.getState().snapEnabled),
    'toggle-trace': () => store.setTraceEnabled(!store.getState().traceEnabled),
    'toggle-terrain': () => $('t-3d').click(),
    'cycle-certainty': cycleCertainty,
    locate: () => locateHandler?.(),

    finish: () => store.finishDraft(),
    'undo-vertex': () => store.undoVertex(),
    escape: handleEscape,
    'delete-selection': () => {
      if (store.getState().selection.length) store.deleteSelected();
      else showBanner('Nothing selected. Pick features with V first.');
    },
    undo: () => {
      if (!store.undo()) showBanner('Nothing left to undo.');
    },
    redo: () => {
      if (!store.redo()) showBanner('Nothing left to redo.');
    },
    'select-all': () => {
      const ids = store.workingFeatures().map((f) => f.properties.id);
      if (!ids.length) return;
      store.setTool('select');
      store.setSelection(ids);
    },
    merge: () => {
      if ($('t-merge').disabled) {
        showBanner('Merge needs two or more features of the same geometry type selected.');
        return;
      }
      runMerge();
    },
    topology: () => {
      if ($('t-topo').disabled) return;
      $('t-topo').click();
    },

    'panel-layers': () => togglePanel('layer-panel'),
    'panel-units': () => togglePanel('units-panel'),
    'panel-symbology': () => togglePanel('symbology-panel'),
    'panel-strabo': () => togglePanel('strabo-panel'),
    'panel-scale': () => {
      togglePanel('scale-menu');
      if (!$('scale-menu').classList.contains('hidden')) renderScaleMenu();
    },
    'panel-settings': () => togglePanel('settings'),
    'project-save': doSaveProject,
    'project-open': () => $('file-project').click(),
    'export-gpkg': () => {
      if (!$('btn-export').disabled) doExportGeoPackage();
    },
    help: () => togglePanel('shortcuts'),

    'camera-pan': (e) => {
      const dir = ARROW_DIR[String(e.key || '').toLowerCase()];
      if (dir && mapBridge) mapBridge.camera.panBy(dir[0] * PAN_STEP_PX, dir[1] * PAN_STEP_PX);
    },
    'camera-orbit': (e) => {
      const dir = ARROW_DIR[String(e.key || '').toLowerCase()];
      if (dir && mapBridge) mapBridge.camera.orbit(dir[0] * BEARING_STEP, -dir[1] * PITCH_STEP);
    },
    'camera-zoom-in': () => mapBridge && mapBridge.camera.zoom(1),
    'camera-zoom-out': () => mapBridge && mapBridge.camera.zoom(-1),
    'camera-reset': () => mapBridge && mapBridge.camera.reset(),
  };
}

/* ---------- cámara desde el teclado ---------- */

/*
 * Los mismos pasos que usa MapLibre con su propio teclado, para que quien ya
 * conozca un visor no tenga que aprender otros. La flecha mueve la cámara, no
 * el mapa: pulsar → enseña lo que hay a la derecha.
 */
const PAN_STEP_PX = 100;
const BEARING_STEP = 15; // grados
const PITCH_STEP = 10; // grados

/** Flecha → vector de pantalla. Arriba es -Y, como en el DOM. */
const ARROW_DIR = {
  arrowup: [0, -1],
  arrowdown: [0, 1],
  arrowleft: [-1, 0],
  arrowright: [1, 0],
};

/* ---------- About ---------- */

/** Un párrafo de ayuda, que es el formato en el que habla el resto de paneles. */
function aboutHint(parent, texto, cls = 'hint') {
  const p = document.createElement('p');
  p.className = cls;
  p.textContent = texto;
  parent.appendChild(p);
  return p;
}

function aboutSection(parent, titulo) {
  const h = document.createElement('span');
  h.className = 'palette-label';
  h.textContent = titulo;
  parent.appendChild(h);
}

/**
 * Pinta el panel «About» desde `src/version.js`.
 *
 * Se dibuja una sola vez, al arrancar: ni la versión ni el registro de
 * cambios dependen de nada que pase durante la sesión.
 */
/** Cuántas versiones recientes traen el detalle completo de sus cambios;
 * las anteriores se resumen a una sola línea — ver la nota en `renderAbout`. */
const ABOUT_DETAILED_RELEASES = 2;

function renderAbout() {
  const body = $('about-body');
  body.replaceChildren();

  // El mismo dibujo que la pestaña del navegador y el icono del lanzador:
  // referenciado, no copiado (sale de `tools/make-icons.mjs`).
  const logo = document.createElement('img');
  logo.className = 'about-logo';
  logo.src = 'icons/favicon.svg';
  logo.width = 72;
  logo.height = 72;
  logo.alt = 'FieldDraw';
  body.appendChild(logo);

  const version = document.createElement('p');
  version.className = 'about-version';
  version.textContent = `v${APP_VERSION}${APP_STAGE ? ` ${APP_STAGE}` : ''}`;
  body.appendChild(version);

  aboutHint(body, `${APP_AUTHOR} · ${APP_ORG} · 2026`);
  aboutHint(body, 'Free for academic use, not commercial. Built with AI assistance.');

  // El correo es lo que se viene a buscar cuando algo falla en terreno, así
  // que va enlazado y no como texto suelto que haya que copiar a mano, y en
  // naranjo (`.about-mail`) para que un vistazo rápido lo encuentre entre el
  // resto de texto gris de este panel.
  const contacto = document.createElement('p');
  contacto.className = 'hint';
  contacto.append(document.createTextNode('Bugs & feedback: '));
  const mail = document.createElement('a');
  mail.className = 'about-mail';
  mail.href = `mailto:${APP_CONTACT}?subject=${encodeURIComponent(`FieldDraw v${APP_VERSION} — report`)}`;
  mail.textContent = APP_CONTACT;
  contacto.appendChild(mail);
  body.appendChild(contacto);

  aboutSection(body, 'Tools');
  const tools = document.createElement('dl');
  tools.className = 'about-tools';
  for (const [nombre, texto] of APP_TOOLS) {
    const dt = document.createElement('dt');
    dt.textContent = nombre;
    const dd = document.createElement('dd');
    dd.textContent = texto;
    tools.append(dt, dd);
  }
  body.appendChild(tools);

  aboutSection(body, "What's new");
  /*
   * Detalle completo solo de las últimas `ABOUT_DETAILED_RELEASES` versiones
   * —lo que de verdad se viene a leer después de una actualización—, y en
   * inglés y corto (`entrada.highlights`, no `entrada.items`): ese último es
   * el registro interno, en español y con el detalle de cómo se investigó
   * cada arreglo, pensado para quien desarrolla, no para quien abre este
   * panel a mirar qué cambió. El resto del historial ni se lista: con más de
   * treinta versiones en `CHANGELOG`, una línea de "arreglos varios" por
   * cada una seguía siendo un muro de texto, no un resumen.
   */
  for (const entrada of CHANGELOG.slice(0, ABOUT_DETAILED_RELEASES)) {
    const h = document.createElement('p');
    h.className = 'about-release';
    h.textContent = `v${entrada.version}`;
    body.appendChild(h);
    const ul = document.createElement('ul');
    ul.className = 'about-list';
    for (const item of entrada.highlights) {
      const li = document.createElement('li');
      li.textContent = item;
      ul.appendChild(li);
    }
    body.appendChild(ul);
  }
}

/** Pinta la ayuda a partir de la misma tabla que alimenta el despachador. */
function renderShortcutsHelp() {
  const body = $('shortcuts-body');
  body.replaceChildren();
  for (const grupo of SHORTCUT_GROUPS) {
    const bloque = document.createElement('div');
    bloque.className = 'shortcut-group';
    const h = document.createElement('span');
    h.className = 'palette-label';
    h.textContent = grupo;
    bloque.appendChild(h);
    for (const s of SHORTCUTS.filter((x) => x.group === grupo)) {
      const fila = document.createElement('div');
      fila.className = 'shortcut-row';
      const teclas = document.createElement('span');
      teclas.className = 'shortcut-keys';
      for (const k of s.keys) {
        const kbd = document.createElement('kbd');
        kbd.textContent = comboLabel(k, IS_MAC);
        teclas.appendChild(kbd);
      }
      const texto = document.createElement('span');
      texto.className = 'shortcut-label';
      texto.textContent = s.label;
      fila.append(teclas, texto);
      bloque.appendChild(fila);
    }
    body.appendChild(bloque);
  }
}

/** Añade el atajo a la ayuda del botón, para que se descubra usándolo. */
function annotateToolbarShortcuts() {
  const porBoton = {
    't-nav': 'tool-navigate',
    't-select': 'tool-select',
    't-line': 'tool-line',
    't-poly': 'tool-polygon',
    't-vertices': 'tool-vertices',
    't-cut': 'tool-cut',
    't-hole': 'tool-hole',
    't-reshape': 'tool-reshape',
    't-measure': 'tool-measure',
    't-profile': 'tool-profile',
    't-snap': 'toggle-snap',
    't-trace': 'toggle-trace',
    't-3d': 'toggle-terrain',
    't-merge': 'merge',
    't-topo': 'topology',
    'btn-layers': 'panel-layers',
    'btn-units': 'panel-units',
    'btn-symbology': 'panel-symbology',
    'btn-strabo': 'panel-strabo',
    't-scale': 'panel-scale',
    'btn-scale': 'panel-scale',
    'btn-settings': 'panel-settings',
    'btn-project': 'project-save',
    'btn-export': 'export-gpkg',
  };
  for (const [id, accion] of Object.entries(porBoton)) {
    const el = $(id);
    if (!el) continue;
    const teclas = labelsFor(accion, IS_MAC);
    if (!teclas.length) continue;
    const base = defaultTitle(id) || el.textContent.trim();
    // Se guarda como base la ayuda YA anotada: `defaultTitle` la cachea, y el
    // bloqueo por relieve la restaura desde ahí.
    const anotada = `${base} (${teclas[0]})`;
    el.title = anotada;
    defaultTitles.set(id, anotada);
  }
}

function wireShortcuts() {
  const acciones = shortcutActions();
  window.addEventListener('keydown', (e) => {
    const id = shortcutFor(e);
    if (!id) return;
    // Mover la vista vale mantenido; cambiar de herramienta, no.
    if (e.repeat && !repeatsAllowed(id)) return;

    /*
     * Escribiendo, el teclado es del campo — con una excepción: Escape.
     *
     * Sin ella, con el cursor en la clave de OpenTopography no había forma de
     * cerrar Ajustes con el teclado. Primero suelta el foco y solo entonces
     * hace su cascada, así que el primer Escape sale del campo y el segundo
     * cierra el panel, que es lo que uno espera de un formulario.
     */
    if (isTyping(e.target)) {
      if (id !== 'escape') return;
      e.target.blur();
      return;
    }

    const fn = acciones[id];
    if (!fn) return;
    if (consumesDefault(id)) e.preventDefault();
    fn(e);
  });
}

/* ---------- perfil topográfico ---------- */

/**
 * La vista del mapa, para poder encuadrar la traza de un perfil pedido desde
 * el menú de propiedades. Llega por `wireMapView` porque `createMapView` se
 * construye después de `initUI()`.
 */
let mapBridge = null;

export function wireMapView(view) {
  mapBridge = view;
  wireCoordReadout(view.map);
}

/**
 * Coordenadas y cota junto a la escala numérica.
 *
 * Con ratón se lee bajo el cursor —es lo que uno apunta—; en táctil no hay
 * cursor, así que se lee el centro de la vista. La cota sale del mismo DEM que
 * los perfiles (el propio si está elegido, si no el terrarium), con un pequeño
 * retardo para no pedir una tesela por cada píxel que se mueve el ratón.
 * OpenTopography no sirve aquí: cada lectura sería una descarga.
 */
function wireCoordReadout(map) {
  const el = $('coord-readout');
  if (!el || !map) return;
  let token = 0;
  let timer = null;
  let sobreMapa = false;

  /*
   * Lectura en la misma fila que la escala gráfica: se cuelga del contenedor
   * de controles de abajo a la izquierda de MapLibre, junto a la barra.
   */
  const esquina = map.getContainer().querySelector('.maplibregl-ctrl-bottom-left');
  if (esquina) esquina.appendChild(el);

  const fmt = (v) => v.toFixed(2);
  function mostrar(lngLat) {
    const { lng, lat } = lngLat;
    const base = `${fmt(lat)}, ${fmt(lng)}`;
    el.textContent = `${base}  ·  … m`;
    const mio = ++token;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const st = store.getState();
      const sampler =
        st.profileSource === 'imported' && st.demSet
          ? demSamplerFor(st.demSet)
          : (terrariumSampler ||= new DemSampler());
      let z = null;
      try {
        z = await sampler.elevationAt(lng, lat);
      } catch {
        z = null;
      }
      if (mio !== token) return;
      el.textContent = `${base}  ·  ${Number.isFinite(z) ? `${Math.round(z)} m` : '— m'}`;
    }, 120);
  }

  const centro = () => {
    if (!sobreMapa) mostrar(map.getCenter());
  };
  /*
   * `pointermove` nativo y no el `mousemove` de MapLibre: con una herramienta
   * de dibujo el controlador se traga el hover, y aquí se quiere igual. Uno
   * por cuadro como mucho —con relieve, proyectar el píxel no es gratis—.
   */
  const cont = map.getCanvasContainer();
  let pendiente = null;
  let raf = 0;
  cont.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const rect = cont.getBoundingClientRect();
    pendiente = [e.clientX - rect.left, e.clientY - rect.top];
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (!pendiente) return;
      sobreMapa = true;
      mostrar(map.unproject(pendiente));
    });
  });
  cont.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    pendiente = null;
    sobreMapa = false;
    centro();
  });
  map.on('moveend', centro);
  if (map.loaded()) centro();
  else map.once('load', centro);
  // Cambiar de DEM cambia la cota de lo que ya se está mirando.
  store.subscribe(() => {
    if (store.changed('demSet') || store.changed('profileSource')) centro();
  });
}

/** Handle del gráfico dibujado, para mover el cursor sin repintar todo. */
let chart = null;
/** Exageración vertical del perfil: null = ajustar a la hoja, número = fija. */
let profileVE = null;
/** Alto del gráfico en «Fit» (px); lo cambia la esquina de la hoja. */
let profileFitHeight = 168;
let profileFitStart = null;
let profileBusy = false;

/**
 * Muestreador del terrarium, reutilizado entre perfiles y medidas.
 *
 * Guarda las teselas ya decodificadas, así que dos perfiles sobre la misma
 * ladera no vuelven a descargar ni a decodificar nada. Uno nuevo por
 * operación tiraría esa caché justo cuando más sirve: en terreno se perfila
 * varias veces la misma zona.
 */
let terrariumSampler = null;

function samplerFor(state) {
  // El DEM propio manda cuando está elegido: es el único que puede tener
  // metros donde los demás tienen decenas.
  if (state.profileSource === 'imported' && state.demSet) {
    return demSamplerFor(state.demSet);
  }
  if (state.profileSource === 'opentopo') {
    // Este sí se crea nuevo cada vez: cachea UN recorte, y el recorte depende
    // de la traza que se acaba de dibujar.
    return new OpenTopoSampler({
      key: (state.opentopoKey || '').trim(),
      demtype: state.opentopoDem,
    });
  }
  if (!terrariumSampler) terrariumSampler = new DemSampler();
  return terrariumSampler;
}

/**
 * Calcula el perfil de una traza. Es lo único asíncrono de todo el camino: el
 * store publica la traza y aquí se muestrea el DEM, igual que con el corte.
 */
async function runProfile(pending) {
  // Descartar en silencio dejaba a la herramienta pareciendo rota: se cerraba
  // la traza, no pasaba nada, y no había forma de saber que había otra en
  // curso. Ahora se dice; y como el muestreo del DEM ya no puede quedarse
  // pendiente para siempre, la bandera siempre acaba bajando.
  if (profileBusy) {
    store.clearPendingProfile();
    showBanner('Still reading the elevations of the previous profile.');
    return;
  }
  const coords = pending && pending.coords;
  if (!coords || coords.length < 2) {
    store.clearPendingProfile();
    return;
  }

  profileBusy = true;
  const st = store.getState();
  setBusy(st.profileSource === 'opentopo' ? 'Downloading the DEM…' : 'Reading elevations…');
  try {
    const result = await samplerFor(st).profile(coords, st.profileSamples);
    if (result.stats.samples === 0) {
      showBanner(
        st.profileSource === 'opentopo'
          ? 'The DEM has no data over that line.'
          : 'No elevation tiles for that line. Off the network only ground you have already looked at is available.',
      );
      store.clearProfile();
      return;
    }
    // Una traza de longitud cero —dos toques en el mismo sitio— no tiene
    // perfil: el eje horizontal no existe y el gráfico saldría degenerado.
    if (!(result.stats.length > 0)) {
      showBanner('That line has no length: draw it across the ground you want to section.');
      store.clearPendingProfile();
      return;
    }
    if (result.stats.missing > 0) {
      showBanner(
        `${result.stats.missing} of ${result.samples.length} samples had no elevation; the profile is drawn with gaps.`,
      );
    }
    store.setProfile({ ...result, coords });
  } catch (err) {
    showBanner(err.message);
    store.clearPendingProfile();
  } finally {
    setBusy(null);
    profileBusy = false;
  }
}

/** Fila del resumen: una etiqueta y su valor. */
function statChip(parent, label, value, live = false) {
  const s = document.createElement('span');
  s.className = `pf-stat${live ? ' live' : ''}`;
  s.append(`${label} `);
  const b = document.createElement('b');
  b.textContent = value;
  s.appendChild(b);
  parent.appendChild(s);
  return s;
}

function renderProfileStats(result, index) {
  const box = $('profile-stats');
  box.replaceChildren();
  const { stats } = result;

  const m = Number.isInteger(index) ? result.samples[index] : null;
  if (m && Number.isFinite(m.elevation)) {
    statChip(box, 'At', formatDistance(m.distance), true);
    statChip(box, '·', formatElevation(m.elevation), true);
    const g = chart ? chart.slopeAt(index) : NaN;
    if (Number.isFinite(g)) {
      statChip(box, '·', formatSlope({ degrees: g, percent: Math.tan((g * Math.PI) / 180) * 100 }), true);
    }
  }
  statChip(box, 'Length', formatDistance(stats.length));
  statChip(box, 'Min', formatElevation(stats.min));
  statChip(box, 'Max', formatElevation(stats.max));
  statChip(box, 'Relief', formatElevation(stats.max - stats.min));
  statChip(box, 'Ascent', formatElevation(stats.gain));
  statChip(box, 'Descent', formatElevation(stats.loss));
  // Se calcula una vez por perfil y se guarda en el propio resultado: el
  // resumen se vuelve a pintar con cada movimiento del cursor.
  let media = meanSlopeCache.get(result);
  if (media === undefined) {
    media = meanSlope(result.samples);
    meanSlopeCache.set(result, media);
  }
  statChip(box, 'Mean slope', formatSlope(media));
}

const meanSlopeCache = new WeakMap();

/** Leyenda de la paleta de pendiente local, bajo el gráfico. Se arma una vez. */
function renderSlopeLegend() {
  const box = $('profile-slope-legend');
  if (!box || box.childElementCount) return;
  const t = document.createElement('span');
  t.className = 'pf-legend-title';
  t.textContent = 'Local slope (°)';
  box.appendChild(t);
  for (const k of slopeLegend()) {
    const it = document.createElement('span');
    it.className = 'pf-legend-item';
    const sw = document.createElement('i');
    sw.style.background = k.color;
    it.append(sw, k.label);
    box.appendChild(it);
  }
}

/**
 * Nota al pie del gráfico. Dice de dónde salió la cota y con qué resolución,
 * porque un perfil sin eso invita a leer detalle que el dato no tiene: sobre
 * un DEM de 30 m, un escalón de 40 m de ancho no existe.
 */
function profileNote(result) {
  const partes = [
    `${result.label} · nominal resolution ≈ ${Math.round(result.nominal)} m`,
    `${result.stats.samples} samples`,
  ];
  if (Number.isFinite(result.step)) {
    partes.push(`sampling step ≈ ${Math.round(result.stats.length / (result.samples.length - 1))} m`);
  }
  if (!result.offline) partes.push('needs a connection');
  return `${partes.join(' · ')}. Detail finer than the DEM's resolution is interpolation, not data.`;
}

/** Dibuja el gráfico al tamaño real que tiene el contenedor en pantalla. */
function renderProfilePanel() {
  const result = store.getState().profile;
  const sheet = $('profile-sheet');
  if (!result) {
    sheet.classList.add('hidden');
    chart = null;
    return;
  }
  sheet.classList.remove('hidden');
  $('profile-source-label').textContent = result.label;

  const wrap = $('profile-chart-wrap');
  const svg = $('profile-chart');
  const width = Math.max(240, Math.round(wrap.clientWidth));
  let height;
  if (profileVE === null) {
    // «Fit»: la curva se estira al alto de la hoja.
    wrap.classList.remove('pf-scroll');
    wrap.style.height = `${profileFitHeight}px`;
    svg.style.height = '';
    height = Math.max(60, profileFitHeight);
  } else {
    // Exageración fija: el alto sale de la cota y la hoja desplaza si no cabe.
    height = profileHeightFor(result, width, profileVE);
    wrap.classList.add('pf-scroll');
    wrap.style.height = `${Math.min(height, Math.round(window.innerHeight * 0.5))}px`;
    svg.style.height = `${height}px`;
  }
  chart = renderProfileChart(svg, result, { width, height });
  const ve = verticalExaggeration(chart.scales);
  $('profile-ve-label').textContent = profileVE === null
    ? `Fit ≈×${Number.isFinite(ve) ? (ve < 10 ? ve.toFixed(1) : Math.round(ve)) : '—'}`
    : `×${profileVE}`;
  drawWalkOverlay();

  renderSlopeLegend();
  renderProfileStats(result, null);
  $('profile-note').textContent = profileNote(result);
}

/**
 * Puntero sobre el gráfico: mueve el cursor y, sobre todo, marca en el MAPA la
 * muestra señalada. Es lo que convierte la curva en algo que se puede leer
 * geológicamente — ver qué quiebre del perfil cae sobre qué contacto.
 */
function wireProfilePointer() {
  const svg = $('profile-chart');

  const señalar = (e) => {
    if (isWalkActive()) return;
    const result = store.getState().profile;
    if (!result || !chart) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return;
    // El viewBox se dibuja al tamaño real del elemento y con
    // `preserveAspectRatio="none"`, así que la conversión es una regla de tres.
    const px = ((e.clientX - rect.left) / rect.width) * chart.width;
    const d = chart.scales.distanceAt(px);
    const i = indexAtDistance(result.samples, Math.min(Math.max(0, d), chart.scales.total));
    if (i < 0) return;
    chart.setCursor(i);
    renderProfileStats(result, i);
    store.setProfileCursor(i);
  };

  svg.addEventListener('pointerdown', (e) => {
    svg.setPointerCapture(e.pointerId);
    señalar(e);
  });
  svg.addEventListener('pointermove', (e) => {
    if (e.buttons === 0 && e.pointerType !== 'mouse') return;
    señalar(e);
  });
  svg.addEventListener('pointerleave', () => {
    if (isWalkActive()) return;
    const result = store.getState().profile;
    if (!result || !chart) return;
    chart.setCursor(-1);
    renderProfileStats(result, null);
    store.setProfileCursor(null);
  });

  // Al girar la tablet el ancho cambia y el SVG quedaría estirado.
  window.addEventListener('resize', () => {
    if (store.getState().profile) renderProfilePanel();
  });
}

function downloadProfileCSV() {
  const result = store.getState().profile;
  if (!result) return;
  downloadText(profileCSV(result), `${profileBaseName()}.csv`, 'text/csv;charset=utf-8');
}

/**
 * El perfil topográfico como proyecto de StructuralSketcher (solo la
 * topografía: los manteos y cruces se agregan desde «Structural section»).
 */
function downloadProfileSketcher() {
  const st = store.getState();
  const result = st.profile;
  if (!result || !result.coords || result.coords.length < 2) return;
  const section = buildSection({ coords: result.coords, profile: result });
  const doc = sketcherDocument(section, {
    name: `FieldDraw profile ${Math.round(section.azimuth)}°`,
    exaggeration: 1,
  });
  downloadText(
    JSON.stringify(doc),
    `${profileBaseName()}.sketch.json`,
    'application/json',
  );
}

/** El perfil topográfico que se ve, directo a StructuralSketcher. */
function openProfileInSketcher() {
  const result = store.getState().profile;
  if (!result || !result.coords || result.coords.length < 2) return;
  const section = buildSection({ coords: result.coords, profile: result });
  const doc = sketcherDocument(section, {
    name: `FieldDraw profile ${Math.round(section.azimuth)}°`,
    exaggeration: 1,
  });
  showBanner(sketcherMessage(openInSketcher(doc, `${profileBaseName()}.sketch.json`)), 'info');
}

/** Nombre de archivo de las salidas del perfil: la fecha basta para ordenarlas. */
function profileBaseName() {
  return `profile-${new Date().toISOString().slice(0, 10)}`;
}

/**
 * La figura se exporta en claro aunque la app se vea en oscuro.
 *
 * Un perfil guardado termina en un informe, en una diapositiva o pegado en un
 * Word, y ahí el fondo es blanco: un PNG de fondo negro obliga a rehacerlo.
 * Quien lo quiera oscuro tiene el SVG, donde cambiar dos colores es trivial.
 */
const PROFILE_FIGURE = { width: 1200, height: 560, theme: 'light' };

function downloadProfileSVG() {
  const result = store.getState().profile;
  if (!result) return;
  downloadBlob(
    new Blob([profileSVG(result, PROFILE_FIGURE)], { type: 'image/svg+xml' }),
    `${profileBaseName()}.svg`,
  );
  showBanner('Profile saved as SVG — editable in Illustrator or Inkscape.', 'info');
}

async function downloadProfilePNG() {
  const result = store.getState().profile;
  if (!result) return;
  setBusy('Rendering the figure…');
  try {
    const blob = await profilePNG(result, { ...PROFILE_FIGURE, scale: 2 });
    downloadBlob(blob, `${profileBaseName()}.png`);
    showBanner('Profile saved as a 2400 × 1120 PNG, ready to drop into a report.', 'info');
  } catch (err) {
    showBanner(`Could not render the figure: ${err.message}`);
  } finally {
    setBusy(null);
  }
}

/* ---------- rumbo y manteo ---------- */

/** Refleja en los controles del panel de símbolos lo que dice el store. */
function syncStructureControls() {
  const st = store.getState().structureStyle;
  const size = $('structure-size');
  if (document.activeElement !== size) size.value = String(st.size);
  $('structure-size-num').textContent = `${st.size.toFixed(1)}×`;
  const mz = $('structure-minzoom');
  if (document.activeElement !== mz) mz.value = String(st.minzoom);
  $('structure-minzoom-num').textContent = String(st.minzoom);
  $('structure-labels').checked = st.showLabels;
  const lz = $('structure-label-minzoom');
  if (document.activeElement !== lz) lz.value = String(st.labelMinzoom);
  lz.disabled = !st.showLabels;
  $('structure-label-minzoom-num').textContent = String(st.labelMinzoom);
}

/** Corta la escucha de sensores en curso, si hay una. */
let stopDeviceCapture = null;
/** La brújula del panel Device, construida una sola vez sobre su `<svg>`. */
let deviceCompass = null;
/**
 * Lectura CONGELADA con un toque sobre la brújula, o `null` mientras se lee
 * en vivo.
 *
 * Con el teléfono apoyado contra la roca, la mano que lo sostiene no alcanza
 * cómodamente el botón de abajo, y apartarlo para apretarlo mueve justo lo que
 * se estaba midiendo. Tocar la brújula —que ocupa medio panel, se acierta con
 * cualquier dedo— detiene la medida en ese instante: la lectura queda fija, se
 * puede separar el teléfono y guardarla con calma. Otro toque la reanuda.
 */
let deviceHeld = null;

/** Lectura vigente del panel Device: la congelada si la hay, si no la en vivo. */
const deviceReadingNow = () => deviceHeld || store.getState().deviceReading;

/** Toque sobre la brújula: detiene la medida o la reanuda. */
function toggleDeviceHold() {
  if (deviceHeld) {
    deviceHeld = null;
  } else {
    const r = store.getState().deviceReading;
    // Sin al menos dos muestras no hay medida que detener: sería un número
    // sin dispersión, que no dice si el teléfono estaba quieto.
    if (!r || !(r.n >= 2) || !Number.isFinite(r.strike) || !Number.isFinite(r.dip)) {
      showBanner('Nothing to stop yet — hold the phone against the surface until a reading shows.', 'warn');
      return;
    }
    deviceHeld = { ...r };
  }
  renderDevicePanel();
}

/**
 * El método Device ancla la medida en la posición del GPS, así que sin GPS
 * activo no tiene dónde ponerla. Se comprueba ANTES de arrancar los sensores
 * —pedir permiso de orientación para nada, si total no se va a poder guardar
 * la medida, sería un permiso pedido de más— y otra vez al apretar Done, por
 * si el GPS se apagó mientras tanto.
 */
function gpsReadyForDevice() {
  return !!(mapBridge && mapBridge.isGpsActive());
}

function openGpsRequiredDialog() {
  openPanel('gps-required-dialog');
}

/**
 * Arranca o corta la escucha del giroscopio/magnetómetro, y muestra u oculta
 * el panel de la brújula, según si la herramienta de medir está activa con el
 * método 'device'. Vive fuera del store porque hablar con
 * `DeviceOrientationEvent` y con el GPS es asunto de la capa de aplicación,
 * no del estado.
 */
/** ¿La herramienta está en Create → Dip → Device? */
function deviceWanted() {
  const s = store.getState();
  return s.tool === 'measure' && s.measureMethod === 'device';
}

/**
 * Cuánto siguen escuchando los sensores después de salir de Device.
 *
 * EL NORTE DE iOS VIVE EN LA CAPTURA: es un desfase entre el giroscopio y la
 * brújula, fijado con el teléfono nivelado, y cortar la escucha lo pierde
 * —Safari para el giroscopio y al volver arranca con otro origen—. Y la
 * escucha se cortaba en CADA medida: «Add measurement» pasa la herramienta un
 * instante por Elegir antes de volver a armar Device, así que había que
 * nivelar el teléfono antes de cada plano. Con este margen, ese parpadeo, o
 * salir a mirar el mapa y volver dentro de un minuto, no tocan los sensores.
 */
const DEVICE_STOP_GRACE_MS = 60 * 1000;
let deviceStopTimer = null;

function stopDeviceCaptureNow() {
  if (deviceStopTimer) {
    clearTimeout(deviceStopTimer);
    deviceStopTimer = null;
  }
  if (stopDeviceCapture) {
    stopDeviceCapture();
    stopDeviceCapture = null;
    store.setDeviceReading(null);
  }
}

function syncDeviceCapture() {
  const quiere = deviceWanted();

  if (!quiere) {
    if (stopDeviceCapture && !deviceStopTimer) {
      deviceStopTimer = setTimeout(() => {
        deviceStopTimer = null;
        if (!deviceWanted()) stopDeviceCaptureNow();
      }, DEVICE_STOP_GRACE_MS);
    }
    deviceHeld = null;
    $('device-panel').classList.add('hidden');
    return;
  }
  if (deviceStopTimer) {
    clearTimeout(deviceStopTimer);
    deviceStopTimer = null;
  }

  if (!gpsReadyForDevice()) {
    // Se revierte al método manual y se explica por qué en vez de dejar la
    // herramienta puesta en un método que no va a poder guardar nada.
    store.setMeasureMethod('manual');
    openGpsRequiredDialog();
    return;
  }

  $('device-panel').classList.remove('hidden');
  if (!deviceCompass) deviceCompass = buildCompass($('device-compass'), { style: 'symbol' });
  renderDevicePanel();

  if (stopDeviceCapture) return; // ya está escuchando

  const begin = () => {
    // Puede haber cambiado de herramienta o de método mientras se esperaba
    // el permiso; no arrancar la escucha sobre un estado que ya no aplica.
    const st = store.getState();
    if (st.tool !== 'measure' || st.measureMethod !== 'device') return;
    stopDeviceCapture = startOrientationCapture({
      // Norte verdadero: la declinación del WMM en la última posición del GPS.
      getDeclination: activeDeclination,
      // Con la medida detenida los sensores siguen escuchando —reanudar es
      // instantáneo—, pero la lectura mostrada no se toca. Fuera de Device (en el margen de `DEVICE_STOP_GRACE_MS`) los sensores
      // siguen escuchando para no perder el norte, pero no se publica nada:
      // sesenta lecturas por segundo en el store mientras se dibuja otra cosa
      // serían sesenta repasos de suscriptores para nada.
      onReading: (r) => {
        if (!deviceHeld && deviceWanted()) store.setDeviceReading(r);
      },
      onError: (msg) => {
        // Si ya se salió de Device (margen de cierre), no se toca la paleta.
        if (!deviceWanted()) return;
        showBanner(msg, 'warn');
        store.setMeasureMethod('manual');
      },
    });
  };

  if (!deviceOrientationSupported()) {
    showBanner('This device or browser has no orientation sensor available.', 'warn');
    store.setMeasureMethod('manual');
    return;
  }

  if (needsOrientationPermission()) {
    requestOrientationPermission().then((granted) => {
      if (granted) begin();
      else {
        showBanner(
          'Motion & orientation access was not granted. Allow it in Settings to read the device sensors.',
          'warn',
        );
        store.setMeasureMethod('manual');
      }
    });
  } else {
    begin();
  }
}

/** Refresca la aguja, el texto y el botón Done del panel Device. */
function renderDevicePanel() {
  if ($('device-panel').classList.contains('hidden')) return;
  const r = deviceReadingNow();
  const stC = store.getState();
  const kindC = stC.measureLine ? LINE_KIND_BY_STRUCTURE[stC.measureType] : null;
  if (deviceCompass) deviceCompass.update(r, { line: kindC });
  $('device-compass').classList.toggle('held', !!deviceHeld);

  const fix = mapBridge && mapBridge.getGpsFix();
  const dHere = declinationHere();
  $('device-true-north').checked = getTrueNorth();
  $('device-decl').textContent = Number.isFinite(dHere)
    ? `· declination ${formatDeclination(dHere)} (${WMM_NAME})`
    : '· declination: waiting for a GPS position';
  const note = $('device-gps-note');
  if (!fix) {
    note.textContent = 'Waiting for a GPS fix…';
  } else {
    note.textContent = `GPS fix: ±${Math.round(fix.accuracy)} m`;
  }
  // El mismo consejo que da la pestaña Compass, palabra por palabra: los dos
  // sitios leen los mismos sensores y no pueden discrepar sobre si la lectura
  // vale (ver `compassHint`).
  const kindL = kindC;
  const lineNote = $('device-line-note');
  lineNote.classList.toggle('hidden', !kindL);
  if (kindL) {
    lineNote.textContent = r && Number.isFinite(r.lineTrend)
      ? `${kindL.label} from the long edge: ${formatTrendPlunge(r.lineTrend, r.linePlunge)}${
        Number.isFinite(r.lineSpread) ? ` ±${round1(r.lineSpread)}°` : ''
      } — back flat on the plane, long edge along the line.`
      : `${kindL.label}: lay the phone's long edge along the line.`;
  }
  $('device-read-note').textContent = deviceHeld
    ? `Stopped — ${compassHint(r)}. Tap the compass to resume.`
    : `${compassHint(r)} · Tap the compass to stop.`;

  // Detenida, vale lo que se congeló aunque no hubiera llegado a «firme»: es
  // una decisión de quien mide, y la dispersión viaja con el dato.
  const listo = (deviceHeld ? true : !!(r && r.ready)) && !!fix;
  const boton = $('btn-device-done');
  boton.disabled = !listo;
  boton.textContent = listo ? 'Add measurement' : 'Hold steady…';
}

/**
 * Botón Done del panel Device: crea la medida en la posición GPS actual, con
 * la lectura acumulada de los sensores. No hay toque en el mapa que valga
 * aquí — es el mismo motivo por el que el manteo se lee apoyando el teléfono
 * contra la roca y no mirando dónde cae el dedo.
 */
function commitDeviceReading() {
  const r = deviceReadingNow();
  const fix = mapBridge && mapBridge.getGpsFix();
  if (!fix) {
    openGpsRequiredDialog();
    return;
  }
  if (!r || (!r.ready && !deviceHeld)) {
    showBanner('Still reading — hold the phone still against the surface a moment longer.', 'warn');
    return;
  }
  // Plano + línea con Device: la línea es SIEMPRE el canto largo del
  // teléfono, leído en la misma tanda que el plano (ver `edgeFromOrientation`).
  const st = store.getState();
  const conLinea = st.measureLine && LINE_KIND_BY_STRUCTURE[st.measureType];
  if (conLinea && !Number.isFinite(r.lineTrend)) {
    showBanner('The phone edge has not been read yet — hold it a moment longer along the line.', 'warn');
    return;
  }
  const chequeo = lastCompassCheck();
  store.createMeasurement({
    lngLat: fix.lngLat,
    strike: r.strike,
    dip: r.dip,
    dipAzimuth: r.dipAzimuth,
    line: conLinea ? { trend: r.lineTrend, plunge: r.linePlunge, input: 'edge' } : null,
    method: 'device',
    quality: {
      strikeSd: round1(r.strikeSd),
      dipSd: round1(r.dipSd),
      // Dispersión angular del polo en la tanda: es la cifra que de verdad
      // dice si el teléfono estaba quieto, y viaja con el dato porque sin ella
      // nadie puede volver a juzgar la medida meses después.
      poleSpread: round1(r.spread),
      n: r.n,
      gpsAccuracy: Math.round(fix.accuracy),
      ...(conLinea && Number.isFinite(r.lineSpread) ? { lineSd: round1(r.lineSpread) } : {}),
      // El estado de la brújula al medir: una dispersión chica no dice nada
      // de un magnetómetro descalibrado, que sesga el rumbo sin hacerlo
      // temblar. Viaja con el dato para poder descartarlo después.
      ...(Number.isFinite(r.compassAccuracy) ? { compassAccuracy: Math.round(r.compassAccuracy) } : {}),
      ...(chequeo ? { compassCheckDeg: round1(chequeo.errorDeg) } : {}),
      // A qué norte va referido el rumbo, y con qué declinación: sin esto un
      // dato de hace un año no se puede volver a llevar al otro norte.
      north: r.declination ? 'true' : 'magnetic',
      ...(r.declination ? { declination: round1(r.declination), declinationModel: WMM_NAME } : {}),
    },
  });
  // La siguiente medida arranca en vivo: dejarla detenida guardaría dos veces
  // el mismo número sobre dos afloramientos distintos.
  deviceHeld = null;
  /*
   * `createMeasurement` devuelve la herramienta a Elegir, pero con Device se
   * toman varios datos parecidos seguidos: se vuelve a armar la medida con el
   * mismo tipo de superficie, unidad y línea (siguen en la paleta), lista para
   * tocar la brújula otra vez. Para cambiar de tipo o unidad basta cerrar el
   * panel (otra herramienta) y modificar la paleta.
   */
  store.setTool('measure');
  renderDevicePanel();
}

/**
 * Color único de lo traído de StraboSpot. La casilla y el selector van juntos:
 * apagarla no borra el color elegido, solo deja de aplicarlo, así que volver a
 * encenderla devuelve el mismo mapa de antes.
 */
function syncImportControls() {
  const st = store.getState().importStyle;
  $('import-uniform').checked = st.uniform;
  const color = $('import-color');
  if (document.activeElement !== color) color.value = st.color;
  color.disabled = !st.uniform;
}

function wireImportControls() {
  $('import-uniform').addEventListener('change', (e) =>
    store.setImportStyle({ uniform: e.target.checked }),
  );
  $('import-color').addEventListener('input', (e) =>
    store.setImportStyle({ color: e.target.value }),
  );
}

function wireStructureControls() {
  $('structure-size').addEventListener('input', (e) =>
    store.setStructureStyle({ size: Number(e.target.value) }),
  );
  $('structure-minzoom').addEventListener('input', (e) =>
    store.setStructureStyle({ minzoom: Number(e.target.value) }),
  );
  $('structure-labels').addEventListener('change', (e) =>
    store.setStructureStyle({ showLabels: e.target.checked }),
  );
  $('structure-label-minzoom').addEventListener('input', (e) =>
    store.setStructureStyle({ labelMinzoom: Number(e.target.value) }),
  );
  $('plane-notation').value = store.getState().planeNotation;
  $('plane-notation').addEventListener('change', (e) => store.setPlaneNotation(e.target.value));
}

/**
 * Qué campo rotula un punto de control es un ajuste de PANTALLA —cómo se ve
 * el mapa mientras se trabaja— y no un dato del punto, así que vive aquí, con
 * el resto de la simbología, y no en la paleta donde se anota cada uno.
 */
function wireControlPointStyleControls() {
  $('cpoint-size').addEventListener('input', (e) =>
    store.setControlPointStyle({ size: Number(e.target.value) }),
  );
  $('cpoint-minzoom').addEventListener('input', (e) =>
    store.setControlPointStyle({ minzoom: Number(e.target.value) }),
  );
  const label = $('cpoint-label');
  for (const f of CONTROL_POINT_LABEL_FIELDS) {
    const opt = document.createElement('option');
    opt.value = f.id;
    opt.textContent = f.label;
    label.appendChild(opt);
  }
  label.addEventListener('change', () => store.setControlPointStyle({ labelField: label.value }));

  const icons = $('cpoint-icons');
  for (const i of CONTROL_POINT_ICONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cp-icon';
    b.dataset.icon = i.id;
    b.textContent = i.glyph;
    b.title = i.label;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', i.label);
    b.addEventListener('click', () => store.setControlPointStyle({ icon: i.id }));
    icons.appendChild(b);
  }
}

function syncControlPointStyleControls() {
  const st = store.getState().controlPointStyle;
  const size = $('cpoint-size');
  if (document.activeElement !== size) size.value = String(st.size);
  $('cpoint-size-num').textContent = `${st.size.toFixed(1)}×`;
  const mz = $('cpoint-minzoom');
  if (document.activeElement !== mz) mz.value = String(st.minzoom);
  $('cpoint-minzoom-num').textContent = String(st.minzoom);
  $('cpoint-label').value = st.labelField;
  for (const b of $('cpoint-icons').children) {
    const on = b.dataset.icon === st.icon;
    b.classList.toggle('active', on);
    b.setAttribute('aria-checked', String(on));
  }
}

let planeBusy = false;

/**
 * Resuelve una medida estructural a partir de los puntos marcados.
 *
 * Los tres pasos son: leer la cota de cada punto en el DEM, ajustar el plano y
 * —lo que de verdad decide si el número sirve— comprobar la geometría de la
 * base. Un manteo sobre una base más corta que dos celdas del modelo es ruido,
 * y aquí se dice en vez de dibujarlo como si fuera un dato.
 */
async function runPlane(pending) {
  if (planeBusy) {
    store.clearPendingPlane();
    showBanner('Still reading the elevations of the previous measurement.');
    return;
  }
  const coords = pending && pending.coords;
  if (!coords || coords.length < 3) {
    store.clearPendingPlane();
    showBanner('Three points are needed to define a plane.');
    return;
  }

  planeBusy = true;
  const st = store.getState();
  setBusy('Reading elevations…');
  try {
    const sampler = samplerFor(st);
    // Un muestreador de OpenTopography necesita descargar su recorte antes de
    // poder contestar; el de terrarium resuelve tesela a tesela.
    if (sampler.loadGrid) await sampler.loadGrid(coords);
    const cotas = await Promise.all(coords.map((c) => sampler.elevationAt(c[0], c[1])));
    const puntos = coords.map((c, i) => ({ lngLat: c, elevation: cotas[i] }));

    // La resolución del modelo es lo que decide si una base es suficiente, así
    // que se pasa la real y no un valor fijo: con COP90 hace falta el triple
    // de base que con COP30 para el mismo margen de error.
    const dem = OPENTOPO_DEM_BY_ID.get(st.opentopoDem);
    const nominal = st.profileSource === 'opentopo' && dem ? dem.nominal : TERRARIUM_NOMINAL_M;
    const r = planeFromPoints(puntos, { resolution: nominal });
    if (!r.ok) {
      showBanner(r.reason);
      store.clearPendingPlane();
      return;
    }

    store.createMeasurement({
      lngLat: r.lngLat,
      strike: r.strike,
      dip: r.dip,
      dipAzimuth: r.dipAzimuth,
      method: pending.method,
      quality: {
        strikeSd: round1(r.strikeSd),
        dipSd: round1(r.dipSd),
        rms: round1(r.rms),
        n: r.n,
        baseline: Math.round(r.baseline),
        minorSpread: Math.round(r.minorSpread),
        demSource: st.profileSource,
      },
    });

    const resumen = `${formatStrikeDip(r.strike, r.dip)} (dip ${quadrant(r.dipAzimuth)}) ±${round1(r.dipSd)}° over a ${Math.round(r.baseline)} m base.`;
    if (r.warnings.length) showBanner(`${resumen} ${r.warnings.join(' ')}`);
    else showBanner(`${resumen} Tap it to see the full quality figures.`, 'info');
    // De qué modelo salió el número, que es lo que decide cuánto vale.
    showDemNotice(pending.method === 'three-point' ? 'That three-point plane' : 'That fitted plane');
  } catch (err) {
    showBanner(err.message);
    store.clearPendingPlane();
  } finally {
    setBusy(null);
    planeBusy = false;
  }
}

let thicknessBusy = false;

/**
 * Espesor estratigráfico entre la medida elegida y el punto marcado.
 *
 * Las dos cotas salen del DEM —también la del punto donde está la medida, que
 * el símbolo no guarda— y por eso esto es asíncrono, igual que el perfil.
 */
async function runThickness(pending) {
  if (thicknessBusy) {
    store.clearPendingThickness();
    showBanner('Still reading the elevations of the previous measurement.');
    return;
  }
  const { from, to: toque } = pending || {};
  if (!from || !toque) {
    store.clearPendingThickness();
    return;
  }

  // El toque se lleva a la ortogonal al rumbo antes de pedir ninguna cota.
  const ajuste = snapAcrossStrike(from.lngLat, toque, from.strike, from.dip);
  if (Math.abs(ajuste.across) < MIN_ACROSS_STRIKE_M) {
    store.clearPendingThickness();
    showBanner('That point is along strike from the measurement, so there is no thickness between them. Mark one across strike.', 'warn');
    return;
  }
  const to = ajuste.lngLat;

  thicknessBusy = true;
  const st = store.getState();
  setBusy('Reading elevations…');
  try {
    const sampler = samplerFor(st);
    if (sampler.loadGrid) await sampler.loadGrid([from.lngLat, to]);
    const [zBase, zTecho] = await Promise.all([
      sampler.elevationAt(from.lngLat[0], from.lngLat[1]),
      sampler.elevationAt(to[0], to[1]),
    ]);

    const dem = OPENTOPO_DEM_BY_ID.get(st.opentopoDem);
    const nominal = st.profileSource === 'opentopo' && dem ? dem.nominal : TERRARIUM_NOMINAL_M;

    /*
     * La incertidumbre de la orientación sale de la propia medida cuando se
     * calculó sobre el modelo; si se tomó con brújula, del error típico de una
     * lectura de campo. Usar cero en ese caso daría un margen falsamente
     * estrecho, que es la manera de mentir con una barra de error.
     */
    const q = from.quality || {};
    const sigmaStrike = Number.isFinite(Number(q.strikeSd)) ? Number(q.strikeSd) : COMPASS_STRIKE_SIGMA_DEG;
    const sigmaDip = Number.isFinite(Number(q.dipSd)) ? Number(q.dipSd) : COMPASS_DIP_SIGMA_DEG;

    const r = measureThickness({
      base: { lngLat: from.lngLat, elevation: zBase },
      top: { lngLat: to, elevation: zTecho },
      strike: from.strike,
      dip: from.dip,
      resolution: nominal,
      sigmaStrike,
      sigmaDip,
    });
    if (!r.ok) {
      showBanner(r.reason);
      store.clearPendingThickness();
      return;
    }

    store.setThickness({
      ...r,
      from: from.lngLat,
      to,
      elevations: [zBase, zTecho],
      demSource: st.profileSource,
    });

    /*
     * El dibujo auxiliar —la línea punteada entre las dos superficies y el
     * punto desde el que se midió— vive lo que vive el aviso. Es lo que
     * explica el número mientras se lee; en cuanto el aviso se va, sin nada
     * que lo nombre, queda como un trazo suelto sobre la carta que además no
     * se puede seleccionar ni borrar como los demás.
     */
    // Si el toque se corrió, se dice cuánto: el punto ajustado puede haber
    // quedado fuera del contacto que se quería marcar.
    const corrido =
      ajuste.shift >= 1 ? ` Point moved ${formatMetres(ajuste.shift)} onto the line perpendicular to strike.` : '';
    const resumen = `True thickness ${formatMetres(r.thickness)} ±${formatMetres(r.sd)} · ${Math.round(r.separation)} m apart, ${Math.round(r.obliquity)}° off the bedding normal.${corrido}`;
    // Solo limpia SU medida: si mientras tanto se empezó otra, el aviso viejo
    // se cierra al abrir el nuevo y se llevaría la que está en curso.
    const medida = store.getState().thickness;
    const limpiar = {
      onDismiss: () => {
        if (store.getState().thickness === medida) store.clearThickness();
      },
    };
    if (r.warnings.length) showBanner(`${resumen} ${r.warnings.join(' ')}`, 'warn', limpiar);
    else showBanner(resumen, 'info', limpiar);
  } catch (err) {
    showBanner(err.message);
    store.clearPendingThickness();
  } finally {
    setBusy(null);
    thicknessBusy = false;
  }
}

/* ---------- de qué modelo de elevación salen los números ---------- */

const DEM_NOTICE_MUTE_KEY = 'fielddraw.demNotice.muted';

function demNoticeMuted() {
  try {
    return localStorage.getItem(DEM_NOTICE_MUTE_KEY) === '1';
  } catch {
    // Safari en privado lanza al leer; el aviso simplemente se enseña.
    return false;
  }
}

/**
 * Formatos de elevación que se pueden traer de fuera, de mejor a peor.
 *
 * **PMTiles with Terrain-RGB tiles es el formato**, y la respuesta no es de
 * gusto sino de lo que un navegador puede hacer sin ayuda:
 *
 * - Es **un solo archivo** y se lee por **rangos HTTP**: se baja el pedazo que
 *   se está mirando y nada más. Un GeoTIFF de una hoja entera hay que cargarlo
 *   completo en memoria antes de poder leer una cota — en una tablet eso es la
 *   diferencia entre funcionar y quedarse sin RAM.
 * - Viene **piramidado**: cada zoom tiene su propio nivel ya remuestreado, que
 *   es justo lo que necesitan tanto el relieve como las curvas de nivel.
 * - Sus teselas son **PNG Terrain-RGB**, el mismo empaquetado que ya decodifica
 *   la app para el DEM de AWS. No hace falta ni un decodificador nuevo ni una
 *   dependencia más, que en un proyecto sin `node_modules` no es un detalle.
 * - Y la app **ya lo abre**: es el formato con el que se llevan los mapas base
 *   a terreno.
 *
 * MBTiles sirve igual de bien salvo por una cosa que importa en tablet: es
 * SQLite y se carga entero en memoria. Para un DEM de una zona de trabajo
 * pequeña da lo mismo; para una región, no.
 */
const DEM_IMPORT_FORMATS = [
  {
    ext: '.pmtiles',
    label: 'PMTiles with Terrain-RGB tiles',
    note: 'one file, read by ranges: the recommended one',
  },
  {
    ext: '.mbtiles',
    label: 'MBTiles with Terrain-RGB tiles',
    note: 'just as good, but loaded whole into memory',
  },
];

/**
 * Qué modelo está en uso ahora mismo y qué resolución tiene.
 * @returns {{label: string, nominal: number, offline: boolean}}
 */
function demInUse(st) {
  if (st.profileSource === 'imported' && st.demSet) {
    const s = demSamplerFor(st.demSet);
    return { label: `${s.label} (imported)`, nominal: Math.round(s.nominal), offline: true };
  }
  if (st.profileSource === 'opentopo') {
    const dem = OPENTOPO_DEM_BY_ID.get(st.opentopoDem);
    return {
      label: dem ? `${dem.label} (OpenTopography)` : 'OpenTopography',
      nominal: dem ? dem.nominal : 30,
      offline: false,
    };
  }
  return { label: 'AWS Terrain Tiles', nominal: TERRARIUM_NOMINAL_M, offline: true };
}

/**
 * Avisa de con qué modelo se acaba de calcular, y de qué vale por eso.
 *
 * Se enseña después de ajustar un plano y después de proyectar una traza: son
 * las dos cuentas en las que la resolución del DEM NO es un detalle de fondo
 * sino el límite del resultado. Un manteo sacado de una base de cien metros
 * sobre celdas de treinta arrastra varios grados de error, y una traza a un
 * kilómetro los amplifica todo lo que haga falta.
 *
 * Se puede callar para siempre, porque quien ya lo sabe no necesita leerlo en
 * cada medida; pero se enseña por omisión, porque quien no lo sabe está
 * citando un número sin su letra pequeña.
 */
function showDemNotice(contexto) {
  if (demNoticeMuted()) return;
  const st = store.getState();
  const dem = demInUse(st);

  $('dem-notice-source').textContent =
    `${contexto} used ${dem.label}, about ${dem.nominal} m per cell${dem.offline ? ' — the same tiles that draw the contour lines, so it works with no signal' : ''}.`;
  $('dem-notice-effect').textContent =
    `A ${dem.nominal} m cell is the floor on what any of this can resolve: a dip fitted over a base shorter than two cells is noise, and every metre of vertical error moves a projected trace sideways by that metre divided by the tangent of the dip.`;

  const advice = $('dem-notice-advice');
  advice.replaceChildren();
  const h = document.createElement('span');
  h.className = 'palette-label';
  h.textContent = 'A finer model, if you have one';
  advice.appendChild(h);

  const lista = document.createElement('div');
  lista.className = 'hint';
  lista.textContent =
    'A LiDAR or photogrammetric DEM of the survey area — 1 to 5 m — changes what these numbers are worth. Bring it in as Terrain-RGB tiles:';
  advice.appendChild(lista);

  for (const f of DEM_IMPORT_FORMATS) {
    const fila = document.createElement('div');
    fila.className = 'attrs-row';
    const k = document.createElement('span');
    k.className = 'k';
    k.textContent = f.ext;
    const v = document.createElement('span');
    v.className = 'v';
    v.textContent = f.note;
    fila.append(k, v);
    advice.appendChild(fila);
  }

  $('dem-notice-mute').checked = false;
  openPanel('dem-notice');
}

function wireDemNotice() {
  $('btn-close-dem-notice').addEventListener('click', () =>
    $('dem-notice').classList.add('hidden'),
  );
  $('dem-notice-import').addEventListener('click', () => {
    $('dem-notice').classList.add('hidden');
    $('file-gpkg').click();
  });
  $('dem-notice-mute').addEventListener('change', (e) => {
    try {
      if (e.target.checked) localStorage.setItem(DEM_NOTICE_MUTE_KEY, '1');
      else localStorage.removeItem(DEM_NOTICE_MUTE_KEY);
    } catch {
      /* sin almacenamiento el aviso seguirá saliendo, que es el lado seguro */
    }
  });
}

/* ---------- traza de un plano sobre el terreno ---------- */

/**
 * La medida desde la que se está proyectando. Se guarda porque el cálculo es
 * asíncrono y el menú de propiedades ya se cerró cuando termina.
 */
let traceFrom = null;
let traceBusy = false;

/** La resolución real del modelo en uso: decide el paso y el detalle posible. */
function demResolution(st) {
  const dem = OPENTOPO_DEM_BY_ID.get(st.opentopoDem);
  return st.profileSource === 'opentopo' && dem ? dem.nominal : TERRARIUM_NOMINAL_M;
}

/**
 * Abre el diálogo de la traza para una medida concreta.
 *
 * Los dos rótulos se escriben con el cuadrante hacia el que va cada lado —«NE»
 * y «SW», no «adelante» y «atrás»—: sobre el terreno uno sabe hacia dónde
 * quiere estirar el contacto, y no hacia qué extremo arbitrario de un vector.
 */
function openTraceMenu(medida) {
  const p = medida.properties;
  const strike = Number(p.strike);
  const dip = Number(p.dip);
  const az = Number.isFinite(Number(p.dipAzimuth)) ? Number(p.dipAzimuth) : strike + 90;
  const rumbo = ((az - 90) % 360 + 360) % 360;

  traceFrom = {
    id: p.id,
    origin: medida.geometry.coordinates.slice(0, 2),
    strike: rumbo,
    dip,
    dipAzimuth: az,
    type: p.type,
  };

  $('trace-from').textContent =
    `From ${formatStrikeDip(rumbo, dip)} (dip ${quadrant(az)}). The trace runs along strike from this point.`;
  $('trace-back-label').textContent = `Toward ${quadrant((rumbo + 180) % 360)} (${Math.round((rumbo + 180) % 360)}°)`;
  $('trace-forward-label').textContent = `Toward ${quadrant(rumbo)} (${Math.round(rumbo)}°)`;
  $('trace-back').value = String(DEFAULT_TRACE_KM);
  $('trace-forward').value = String(DEFAULT_TRACE_KM);

  openPanel('trace-menu');

  // Un manteo bajo el umbral no se traza, pero el diálogo se abre igual: es
  // donde está escrito por qué, y esconder el botón dejaría la pregunta.
  const puede = Number.isFinite(dip) && dip >= MIN_TRACE_DIP_DEG;
  $('trace-run').disabled = !puede;
  if (!puede) {
    $('trace-from').textContent =
      `A ${Number.isFinite(dip) ? dip.toFixed(0) : '—'}° dip is below the ${MIN_TRACE_DIP_DEG}° floor: that flat, the plane crops out along a contour line and its strike points nowhere, so there is no line to run along.`;
  }
}

/** Calcula la traza con los kilómetros que dice el diálogo. */
async function runPlaneTrace() {
  if (traceBusy || !traceFrom) return;
  const backKm = Number($('trace-back').value);
  const forwardKm = Number($('trace-forward').value);

  traceBusy = true;
  const st = store.getState();
  setBusy(st.profileSource === 'opentopo' ? 'Downloading the DEM…' : 'Reading elevations…');
  try {
    const sampler = samplerFor(st);
    const resolution = demResolution(st);
    /*
     * OpenTopography necesita el recorte antes de contestar, y el recorte
     * tiene que cubrir el corredor entero, no solo la recta del rumbo: la
     * traza se aparta de ella justamente donde el terreno es accidentado, que
     * es donde interesa. Se le pasan las cuatro esquinas.
     */
    if (sampler.loadGrid) {
      await sampler.loadGrid(corridorCorners(traceFrom, backKm, forwardKm));
    }

    const r = await traceFromPlane({
      ...traceFrom,
      backKm,
      forwardKm,
      resolution,
      elevationAt: (lng, lat) => sampler.elevationAt(lng, lat),
    });

    if (!r.ok) {
      showBanner(r.reason);
      return;
    }

    store.setPlaneTrace({
      coords: r.coords,
      origin: traceFrom.origin,
      from: traceFrom.id,
      strike: r.strike,
      dip: r.dip,
      dipAzimuth: r.dipAzimuth,
      elevation: r.elevation,
      demSource: st.profileSource,
      stats: r.stats,
      warnings: r.warnings,
    });
    /*
     * Primero el panel y después el encuadre, no al revés: en un teléfono el
     * cuadro de «¿qué es esta línea?» se lleva media pantalla, y encuadrar
     * sobre el centro de la ventana dejaría la traza justo detrás de él —que
     * es lo único que hay que mirar para contestar la pregunta.
     */
    openTraceTypeMenu();
    // Solo se toca el zoom si la traza se sale de lo que ya se ve: tocarla
    // salió a acercarla, se sabe dónde está mirando el usuario, y alejar la
    // vista de golpe cada vez —incluso cuando la traza entera ya cabía— era
    // el salto que sobraba.
    if (mapBridge) mapBridge.fitToCoordsIfOffscreen(r.coords, paddingParaPanel('trace-type-menu'));
    if (r.warnings.length) showBanner(r.warnings.join(' '));
    demNoticePendiente = 'That projected trace';
  } catch (err) {
    showBanner(err.message);
  } finally {
    setBusy(null);
    traceBusy = false;
  }
}

/**
 * Márgenes de encuadre que dejan libre el panel abierto.
 *
 * Se mide el panel de verdad en vez de suponer su alto: cambia con la
 * disposición —al costado en una tablet, media pantalla en un teléfono— y con
 * lo que tenga dentro.
 */
function paddingParaPanel(id) {
  const el = $(id);
  if (!el || el.classList.contains('hidden')) return 60;
  const r = el.getBoundingClientRect();
  const base = { top: 60, bottom: 60, left: 40, right: 40 };
  // El panel ocupa el borde del que esté más cerca.
  if (r.top > window.innerHeight - r.bottom) base.bottom = Math.round(r.height) + 24;
  else base.top = Math.round(r.height) + 24;
  // Un margen mayor que la ventana haría que `fitBounds` no encuadrara nada.
  const alto = window.innerHeight - 80;
  if (base.top + base.bottom > alto) {
    const sobra = base.top + base.bottom - alto;
    if (base.bottom > base.top) base.bottom = Math.max(40, base.bottom - sobra);
    else base.top = Math.max(40, base.top - sobra);
  }
  return base;
}

/** Las cuatro esquinas del corredor que la traza puede llegar a recorrer. */
function corridorCorners(from, backKm, forwardKm) {
  const DEG = Math.PI / 180;
  const ancho = Math.min(8000, Math.max(750, (backKm + forwardKm) * 1000));
  const largo = Math.max(backKm, forwardKm) * 1000;
  const r = Math.hypot(largo, ancho);
  const dLat = r / 110540;
  const dLng = r / (111320 * Math.max(Math.cos(from.origin[1] * DEG), 1e-6));
  const [lng, lat] = from.origin;
  return [
    [lng - dLng, lat - dLat],
    [lng + dLng, lat - dLat],
    [lng + dLng, lat + dLat],
    [lng - dLng, lat + dLat],
  ];
}

/**
 * Segundo paso: con la traza ya dibujada, qué es.
 *
 * Los tipos son los mismos de la paleta y no una lista aparte: una traza
 * proyectada acaba siendo un contacto o una falla como cualquier otra, y
 * ofrecerle un vocabulario propio solo produciría dos cartografías que después
 * no se pueden mezclar.
 */
function openTraceTypeMenu() {
  if (!store.getState().planeTrace) return;
  openPanel('trace-type-menu');
  renderTraceTypeMenu();
}

/**
 * Repinta el contenido sin volver a abrir el panel.
 *
 * Separado de `openTraceTypeMenu` por un motivo concreto: elegir un tipo
 * repinta la lista para marcar el chip activo, y si eso pasara por `openPanel`
 * —que cierra todo lo demás antes de abrir— el cierre se llevaría por delante
 * la propia traza que se está tipificando. Se abre una vez; después solo se
 * repinta.
 */
function renderTraceTypeMenu() {
  const t = store.getState().planeTrace;
  if (!t) return;

  const km = (t.stats.backKm + t.stats.forwardKm).toFixed(2);
  $('trace-summary').textContent =
    `${km} km of trace from ${formatStrikeDip(t.strike, t.dip)} at ${Math.round(t.elevation)} m, ${t.stats.points} points. It wanders up to ${Math.round(t.stats.maxOffset)} m off the strike line.`;

  const body = $('trace-type-body');
  body.replaceChildren();
  const s = store.getState();

  for (const g of LINE_GROUPS) {
    const items = LINE_TYPES.filter((x) => x.group === g);
    if (!items.length) continue;
    const grupo = document.createElement('div');
    grupo.className = 'palette-group';
    const gl = document.createElement('span');
    gl.className = 'palette-label';
    gl.textContent = g;
    grupo.appendChild(gl);
    const fila = document.createElement('div');
    fila.className = 'palette-row';
    for (const t2 of items) {
      fila.appendChild(
        chip({
          label: t2.short,
          title: t2.label,
          color: effectiveLineColor(t2.id, s.ornaments),
          dash: (CERTAINTY_BY_ID.get(s.certainty) || {}).dash ?? null,
          active: s.lineType === t2.id,
          onClick: () => {
            store.setLineType(t2.id);
            renderTraceTypeMenu();
          },
        }),
      );
    }
    grupo.appendChild(fila);
    body.appendChild(grupo);
  }

  // La certeza, aquí más que en ninguna otra parte: una traza proyectada a dos
  // kilómetros del único punto medido es, por definición, inferida.
  const cert = document.createElement('div');
  cert.className = 'palette-group';
  const cl = document.createElement('span');
  cl.className = 'palette-label';
  cl.textContent = 'Certainty';
  cert.appendChild(cl);
  const certFila = document.createElement('div');
  certFila.className = 'palette-row';
  const soloObservado = isObservedOnly(s.lineType);
  for (const c of CERTAINTIES) {
    certFila.appendChild(
      chip({
        label: c.label,
        color: '#e6edf3',
        dash: c.dash,
        active: s.certainty === c.id,
        disabled: soloObservado && c.id !== 'observed',
        onClick: () => {
          store.setCertainty(c.id);
          renderTraceTypeMenu();
        },
      }),
    );
  }
  cert.appendChild(certFila);
  body.appendChild(cert);
}

/** Pasa la traza al dibujo con el tipo elegido. */
function addTraceAsLine() {
  const t = store.getState().planeTrace;
  if (!t) return;
  const s = store.getState();
  const f = store.createTraceLine({
    coords: t.coords,
    type: s.lineType,
    certainty: s.certainty,
    /*
     * De dónde salió, escrito en el dato y no solo en la pantalla. El proyecto
     * `.fdproj.json` lo guarda entero, y el GeoPackage lo resume en sus
     * columnas `method` y `source` (ver gpkg/index.js): quien abra la carta
     * dentro de un año tiene que poder distinguir un contacto caminado de uno
     * proyectado desde un manteo y un modelo de elevación.
     */
    source: {
      traceFrom: t.from,
      traceStrike: Math.round(t.strike * 10) / 10,
      traceDip: Math.round(t.dip * 10) / 10,
      traceKm: Math.round((t.stats.backKm + t.stats.forwardKm) * 100) / 100,
      demSource: t.demSource,
    },
  });
  $('trace-type-menu').classList.add('hidden');
  flushDemNotice();
  if (f) {
    const tipo = LINE_TYPE_BY_ID.get(f.properties.type);
    showBanner(
      `Trace added as ${tipo ? tipo.label.toLowerCase() : f.properties.type}. Undo removes it in one step.`,
      'info',
    );
  }
}

function discardTrace() {
  store.clearPlaneTrace();
  $('trace-type-menu').classList.add('hidden');
  flushDemNotice();
}

/**
 * El aviso del modelo, aplazado hasta que el cuadro de la traza se cierre.
 *
 * Los dos son desplegables y se taparían uno al otro. El de «¿qué es esta
 * línea?» va primero porque es el que hay que contestar; el del modelo llega
 * después, cuando ya hay algo que juzgar.
 */
let demNoticePendiente = null;

function flushDemNotice() {
  const ctx = demNoticePendiente;
  demNoticePendiente = null;
  if (ctx) showDemNotice(ctx);
}

function wireTraceMenus() {
  $('btn-close-trace').addEventListener('click', () => $('trace-menu').classList.add('hidden'));
  $('trace-run').addEventListener('click', runPlaneTrace);
  $('btn-close-trace-type').addEventListener('click', discardTrace);
  $('trace-discard').addEventListener('click', discardTrace);
  $('trace-add').addEventListener('click', addTraceAsLine);

  for (const id of ['trace-back', 'trace-forward']) {
    $(id).addEventListener('change', (e) => {
      const v = Math.max(0, Math.min(MAX_TRACE_KM, Number(e.target.value) || 0));
      e.target.value = String(v);
    });
  }
}

/** Metros con la precisión que el número aguanta, no la que sobra. */
function formatMetres(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1000) return `${(v / 1000).toFixed(2)} km`;
  if (v >= 100) return `${Math.round(v)} m`;
  return `${v.toFixed(1)} m`;
}

const round1 = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);

/** Una fila «clave: valor» del bloque de calidad de una medida. */
function measureRow(parent, k, v, title) {
  const row = document.createElement('div');
  row.className = 'attrs-row';
  const ke = document.createElement('span');
  ke.className = 'k';
  ke.textContent = k;
  const ve = document.createElement('span');
  ve.className = 'v';
  ve.textContent = v;
  if (title) row.title = title;
  row.append(ke, ve);
  parent.appendChild(row);
}

/**
 * Bloque de una medida dentro del menú de propiedades: los dos números
 * editables y, debajo, de dónde salieron y cuánto valen.
 */
/**
 * Un punto de control ya puesto: sus cuatro campos, su unidad y cuándo se tomó.
 *
 * La fecha se enseña y no se edita. Es el sello del momento en que se estuvo
 * ahí; dejarla corregir convertiría el único dato que nadie escribió —y por eso
 * el único en el que se puede confiar sin más— en uno más que alguien recordó
 * mal al volver.
 */
function controlPointSection(body, punto, reabrir) {
  const p = punto.properties;

  const identidad = section(body, 'Point');
  identidad.appendChild(
    textField(
      'Name',
      p.name,
      { placeholder: 'e.g. DCR02', event: 'change', title: 'The station or outcrop, not the sample' },
      (v) => store.updateControlPoint({ name: v }),
    ),
  );

  /*
   * Las muestras se editan sobre una copia local: una fila recién añadida y
   * todavía vacía no es una muestra para el store —la descartaría—, pero tiene
   * que seguir en pantalla hasta que se escriba en ella.
   */
  const muestra = section(body, 'Samples');
  const filas = samplesOf(p);
  const host = document.createElement('div');
  host.className = 'cp-samples';
  muestra.appendChild(host);
  const pintar = (enfocar = -1) =>
    sampleRowsEditor(host, filas, {
      event: 'change',
      onField: (i, patch) => {
        filas[i] = { ...filas[i], ...patch };
        store.updateControlPoint({ samples: filas });
      },
      onRemove: (i) => {
        filas.splice(i, 1);
        store.updateControlPoint({ samples: filas });
        pintar();
      },
      focus: enfocar,
    });
  pintar();
  const otra = document.createElement('button');
  otra.type = 'button';
  otra.className = 'pill wide';
  otra.textContent = '+ Add sample';
  otra.title = 'Add another sample to this point (coded with the sample prefix, if one is set)';
  otra.addEventListener('click', () => {
    const st = store.getState();
    const fila = {
      sampleId: store.nextSampleName(filas.map((m) => m.sampleId)),
      sampleDescription: '',
      purpose: st.controlPointPurpose,
    };
    filas.push(fila);
    if (fila.sampleId || fila.purpose) store.updateControlPoint({ samples: filas });
    pintar(filas.length - 1);
  });
  muestra.appendChild(otra);

  const notas = section(body, 'Notes');
  notas.appendChild(
    textareaField(
      'Notes',
      p.note,
      { placeholder: 'lithology, outcrop, what you saw', event: 'change', rows: 10, large: true },
      (v) => store.updateControlPoint({ note: v }),
    ),
  );

  const uni = section(body, 'Unit');
  const uniRow = document.createElement('div');
  uniRow.className = 'palette-row';
  unitChips(uniRow, store.getState().units, p.unitId ?? null, (id) => {
    store.assignUnitToSelection(id);
    reabrir();
  });
  uni.appendChild(uniRow);

  const cuando = section(body, 'Recorded');
  measureRow(
    cuando,
    'Date and time',
    formatCaptureDate(p.createdAt),
    'Stamped when the point was placed, in the local time of the device that took it',
  );
  if (p.purpose) measureRow(cuando, 'Sampling purpose', purposeLabel(p.purpose));
}

function measurementSection(body, medida, reabrir) {
  const p = medida.properties;

  const sec = section(body, 'Strike and dip');

  const fila = document.createElement('div');
  fila.className = 'palette-row';
  fila.append(
    ...planeFields(p.strike ?? 0, p.dip ?? 0, {
      strike: (v) => store.updateMeasurement({ strike: v }),
      dip: (v) => store.updateMeasurement({ dip: v }),
    }),
  );
  sec.appendChild(fila);

  const tipos = document.createElement('div');
  tipos.className = 'palette-row';
  for (const t of STRUCTURE_TYPES) {
    tipos.appendChild(
      chip({
        label: t.short,
        title: t.label,
        color: t.color,
        swatch: true,
        active: p.type === t.id,
        onClick: () => {
          store.updateMeasurement({ type: t.id });
          reabrir();
        },
      }),
    );
  }
  sec.appendChild(tipos);

  if (p.type === 'fault-plane') {
    const sentido = document.createElement('div');
    sentido.className = 'palette-row';
    for (const f of FAULT_SENSES) {
      sentido.appendChild(
        chip({
          label: f.label,
          title: `${f.label} fault`,
          active: p.faultSense === f.id,
          onClick: () => {
            store.updateMeasurement({ faultSense: f.id });
            reabrir();
          },
        }),
      );
    }
    sec.appendChild(sentido);
  }

  if (p.type === 'bedding') {
    const inv = document.createElement('div');
    inv.className = 'palette-row';
    inv.appendChild(
      chip({
        label: 'Overturned',
        glyph: '⤣',
        active: !!p.overturned,
        onClick: () => {
          store.updateMeasurement({ overturned: !p.overturned });
          reabrir();
        },
      }),
    );
    sec.appendChild(inv);
  }

  /*
   * Plano + línea. Solo Flt (estría) y S₁ (lineación L₁) la admiten; el rake
   * y cuánto se sale la línea del plano se recalculan en el store.
   */
  const lineKind = LINE_KIND_BY_STRUCTURE[p.type];
  if (lineKind) {
    const lin = section(body, lineKind.label);
    const tiene = Number.isFinite(p.lineTrend) && Number.isFinite(p.linePlunge);
    if (!tiene) {
      const add = document.createElement('button');
      add.className = 'pill wide';
      add.textContent = `Add ${lineKind.label.toLowerCase()}`;
      add.title = `${lineKind.help}: trend and plunge`;
      add.addEventListener('click', () => {
        // Arranca en la línea de máxima pendiente (rake 90°), que es lo más
        // común en una estría normal o inversa; se corrige al escribir.
        store.updateMeasurement({ line: { trend: norm360(p.dipAzimuth ?? (p.strike ?? 0) + 90), plunge: p.dip ?? 0 } });
        reabrir();
      });
      lin.appendChild(add);
    } else {
      /*
       * CÓMO SE MIDIÓ LA LÍNEA manda qué se edita: medida como rake, el rake
       * es el dato y trend/plunge se enseñan ya calculados; medida como
       * trend/plunge (o con el canto del teléfono), al revés. Las dos formas
       * se ven siempre, y las dos viajan al exportar.
       */
      const comoRake = p.lineInput === 'rake';
      const modo = document.createElement('div');
      modo.className = 'palette-row';
      for (const [id, label, title] of [
        ['trend', 'Trend/plunge', 'The line was measured as trend and plunge; the rake is computed'],
        ['rake', 'Rake', 'The line was measured as a rake within the plane; trend and plunge are computed'],
      ]) {
        modo.appendChild(
          chip({
            label: `Measured as ${label.toLowerCase()}`,
            title,
            active: comoRake === (id === 'rake'),
            onClick: () => {
              store.updateMeasurement({ lineInput: id });
              reabrir();
            },
          }),
        );
      }
      lin.appendChild(modo);

      if (comoRake) {
        const filaR = document.createElement('div');
        filaR.className = 'palette-row';
        const rakeField = numberField('Rake (from strike, RHR)', p.lineRake ?? p.rake ?? 90, { min: 0, max: 180, step: 1 }, () => {});
        const rakeInput = rakeField.querySelector('input');
        rakeInput.addEventListener('change', () => {
          const v = Number(rakeInput.value);
          if (!Number.isFinite(v)) return;
          store.updateMeasurement({ rake: v });
          reabrir();
        });
        rakeField.title = 'Angle within the plane from the right-hand-rule strike to the line (0–180°)';
        filaR.appendChild(rakeField);
        lin.appendChild(filaR);
        measureRow(
          lin,
          'Trend / plunge',
          `${Math.round(p.lineTrend)}° / ${Math.round(p.linePlunge)}° (${formatTrendPlunge(p.lineTrend, p.linePlunge)}) · from the rake`,
          'Computed from the rake and the plane; this is what the export writes as line_trend / line_plunge',
        );
      } else {
        const filaL = document.createElement('div');
        filaL.className = 'palette-row';
        filaL.append(
          numberField('Trend', p.lineTrend, { min: 0, max: 359.9, step: 1 }, (v) =>
            store.updateMeasurement({ line: { trend: v } }),
          ),
          numberField('Plunge', p.linePlunge, { min: 0, max: 90, step: 1 }, (v) =>
            store.updateMeasurement({ line: { plunge: v } }),
          ),
        );
        lin.appendChild(filaL);
        if (Number.isFinite(p.rake)) {
          measureRow(
            lin,
            'Rake',
            `${Math.round(p.rake)}° from strike (RHR) · from trend/plunge`,
            'Computed from the trend/plunge and the plane; the export writes it as rake',
          );
        }
        if (p.lineInput === 'edge') {
          measureRow(lin, 'Measured with', 'the long edge of the phone (Device)');
        }
      }
      if (Number.isFinite(p.lineMisfit) && p.lineMisfit > 10) {
        measureRow(
          lin,
          'Check',
          `the line is ${Math.round(p.lineMisfit)}° off the plane`,
          'A line measured on a surface should lie in it: re-check the trend and plunge',
        );
      }
      const quitar = document.createElement('button');
      quitar.className = 'pill';
      quitar.textContent = `Remove ${lineKind.label.toLowerCase()}`;
      quitar.addEventListener('click', () => {
        store.updateMeasurement({ line: null });
        reabrir();
      });
      lin.appendChild(quitar);
    }
  }

  const rating = section(body, 'Quality');
  const ratingRow = document.createElement('div');
  ratingRow.className = 'palette-row';
  qualityChips(ratingRow, Number.isFinite(p.quality) ? p.quality : null, (q) => {
    store.updateMeasurement({ quality: q });
    reabrir();
  });
  rating.appendChild(ratingRow);

  const notas = section(body, 'Notes');
  notas.appendChild(
    textareaField(
      'Notes',
      p.note,
      { placeholder: 'outcrop, kinematic indicators, what you saw', event: 'change', rows: 4 },
      (v) => store.updateMeasurement({ note: v }),
    ),
  );

  const uni = section(body, 'Unit');
  const uniRow = document.createElement('div');
  uniRow.className = 'palette-row';
  unitChips(uniRow, store.getState().units, p.unitId ?? null, (id) => {
    store.assignUnitToSelection(id);
    reabrir();
  });
  uni.appendChild(uniRow);

  /*
   * Calidad. Es la parte que justifica todo el módulo: un manteo sacado de un
   * DEM sin la base sobre la que se midió y sin su incertidumbre es un número
   * que nadie puede evaluar, y que acaba citado como si fuera de brújula.
   */
  const met = METHOD_BY_ID.get(p.method);
  const cal = section(body, 'Method and uncertainty');
  // Los dos métodos que no salen del catálogo: una medida retocada a mano y una
  // adoptada de StraboSpot, que se tomó con brújula pero no aquí.
  const OTROS_METODOS = {
    edited: 'Edited by hand',
    strabospot: 'Field compass, imported from StraboSpot',
  };
  measureRow(cal, 'Method', met ? met.label : OTROS_METODOS[p.method] || p.method);
  measureRow(cal, 'Dip direction', `${Math.round(p.dipAzimuth ?? 0)}° (${quadrant(p.dipAzimuth)})`);

  if (DEM_METHODS.has(p.method)) {
    measureRow(
      cal,
      'Uncertainty',
      `±${p.strikeSd ?? '—'}° strike · ±${p.dipSd ?? '—'}° dip`,
      'One standard deviation, propagated from the DEM vertical error by Monte Carlo',
    );
    measureRow(cal, 'Base', `${p.baseline ?? '—'} m long · ${p.minorSpread ?? '—'} m across`);
    measureRow(cal, 'Fit', `${p.n ?? '—'} points · RMS ${p.rms ?? '—'} m`);
    measureRow(cal, 'Elevations from', p.demSource === 'opentopo' ? 'OpenTopography' : 'AWS Terrain Tiles');
  } else if (p.method === 'device') {
    measureRow(
      cal,
      'Uncertainty',
      `±${p.strikeSd ?? '—'}° strike · ±${p.dipSd ?? '—'}° dip`,
      'One standard deviation across the samples taken while the phone was held against the surface',
    );
    measureRow(cal, 'Samples', `${p.n ?? '—'}`);
    if (Number.isFinite(p.lineSd)) {
      measureRow(cal, 'Line spread', `±${p.lineSd}°`, 'Angular spread of the phone long edge across the samples');
    }
    if (p.north === 'true' || p.north === 'magnetic') {
      measureRow(
        cal,
        'North',
        p.north === 'true'
          ? `true · declination ${formatDeclination(p.declination)}${p.declinationModel ? ` (${p.declinationModel})` : ''}`
          : 'magnetic (no declination applied)',
        'Reference of the strike and dip direction read from the phone compass',
      );
    }
    if (Number.isFinite(p.compassCheckDeg)) {
      measureRow(cal, 'Compass check', `±${p.compassCheckDeg}°`, 'Heading error found by the last “Check compass” before this measurement');
    }
    if (Number.isFinite(p.compassAccuracy)) {
      measureRow(cal, 'Compass accuracy', `±${p.compassAccuracy}°`, 'Heading accuracy reported by iOS when the measurement was taken');
    }
    if (Number.isFinite(p.gpsAccuracy)) {
      measureRow(cal, 'GPS accuracy', `±${p.gpsAccuracy} m`, 'The point was placed at the GPS position, not a tapped location');
    }
  } else if (p.method === 'edited') {
    measureRow(cal, 'Uncertainty', 'not applicable — typed in by hand');
  } else if (p.method === 'digitize') {
    measureRow(cal, 'Uncertainty', 'not applicable — traced from a map symbol, not measured in the field');
  }

  /*
   * Espesor estratigráfico desde esta medida.
   *
   * Vive aquí y no en la barra porque necesita una orientación, y la única que
   * tiene sentido usar es la de la capa sobre la que se está midiendo: el
   * espesor es la separación proyectada sobre la normal a ESE plano. Desde un
   * punto cualquiera del mapa no significaría nada.
   */
  const esp = section(body, 'Stratigraphic thickness');
  const btnEsp = document.createElement('button');
  btnEsp.className = 'pill wide';
  btnEsp.textContent = 'Measure thickness from here';
  btnEsp.title = 'Tap the other bounding surface on the map; the DEM supplies both elevations';
  btnEsp.addEventListener('click', () => {
    closePropsMenu();
    if (store.startThickness(p.id)) {
      showBanner(
        `Now tap the other surface of the unit. The point snaps to the line perpendicular to strike, and the thickness is measured normal to ${formatStrikeDip(p.strike, p.dip)}.`,
        'info',
      );
    } else {
      showBanner('That measurement has no strike and dip to measure against.');
    }
  });
  esp.appendChild(btnEsp);

  /*
   * Traza de afloramiento. Vive junto al espesor porque son las dos cosas que
   * un manteo permite calcular y que no son el manteo: una mira hacia dentro
   * de la unidad y la otra a lo largo de ella.
   */
  const tr = section(body, 'Trace from the DEM');
  const btnTr = document.createElement('button');
  btnTr.className = 'pill wide';
  btnTr.textContent = 'Retrieve trace from DEM intersection';
  btnTr.title =
    'Project this plane along strike and draw where it would crop out on the terrain';
  btnTr.addEventListener('click', () => {
    closePropsMenu();
    openTraceMenu(medida);
  });
  tr.appendChild(btnTr);
}

/* ---------- proyectos ---------- */

function setProjectStatus(text) {
  $('project-status').textContent = text;
}

/** @returns {Promise<boolean>} si quedó guardado */
async function doSaveProject() {
  const name = $('project-name').value.trim();
  try {
    const { data, blob, gzip, plainBytes } = await saveProject(name);
    projectDirty = false;
    setProjectStatus(
      `Saved at ${new Date(data.savedAt).toLocaleTimeString()} · ${data.features.length} feature(s), ${fmtMB(blob.size)}${
        gzip ? ` (compressed from ${fmtMB(plainBytes)})` : ''
      }.`,
    );
    showBanner('Project saved. On iPadOS it lands in the Files app.', 'info');
    return true;
  } catch (err) {
    showBanner(`The project could not be saved: ${err.message}`, 'warn');
    return false;
  }
}

/**
 * Los mapas offline y el DEM que están abiertos ahora, con sus bytes (de
 * IndexedDB, que es donde se guardó cada archivo al importarlo).
 */
async function currentOfflineFiles() {
  const st = store.getState();
  const abiertos = new Set([
    ...st.tileSets.map((t) => t.id),
    ...(st.demSet ? [st.demSet.id] : []),
    // Los GeoPackage con capas editadas: sin ellos, el otro dispositivo no
    // podría guardar los cambios sobre el archivo original.
    ...st.imported.filter((l) => l.sourceKey && layerChanges(l).total).map((l) => l.sourceKey),
  ]);
  if (!abiertos.size) return [];
  const records = await listImportedFiles();
  return records
    .filter((r) => abiertos.has(r.id) && r.file)
    .map((r) => {
      const f = { role: r.role === 'dem' ? 'dem' : 'tiles', name: r.name || r.file.name, file: r.file, epsg: r.derived && r.derived.epsg };
      return r.role === ROLE_GPKG ? { ...f, role: ROLE_GPKG, id: r.id } : f;
    });
}

/** ¿Hay algo que el `.json` deja fuera y el paquete sí lleva? */
const hasPackageExtras = (st) => !!(st.tileSets.length || st.demSet || st.imported.length);

/** Habilita «Save with offline maps» solo si hay algo que meter. */
function renderPackageButton() {
  const st = store.getState();
  const btn = $('btn-save-package');
  if (btn) btn.disabled = !hasPackageExtras(st);
}

/** @returns {Promise<boolean>} si quedó guardado */
async function doSaveProjectPackage() {
  const name = $('project-name').value.trim();
  setBusy('Packing the project…');
  try {
    const files = await currentOfflineFiles();
    const imported = store.getState().imported;
    if (!files.length && !imported.length) {
      showBanner('No offline map, elevation model or imported layer is open: saving the plain project instead.', 'warn');
      return doSaveProject();
    }
    const { data, blob } = await buildProjectPackage(
      name,
      files,
      (hechos, total) => {
        setBusy(`Packing the project… ${total ? Math.round((hechos / total) * 100) : 100}%`);
      },
      { imported },
    );
    downloadBlob(blob, packageFilename(name));
    projectDirty = false;
    const extras = [
      files.length ? `${files.length} map/DEM file(s)` : '',
      imported.length ? `${imported.length} imported layer(s)` : '',
    ].filter(Boolean);
    setProjectStatus(
      `Saved at ${new Date(data.savedAt).toLocaleTimeString()} · ${data.features.length} feature(s) + ${extras.join(' + ')}, ${fmtMB(blob.size)}.`,
    );
    const que = [...files.map((f) => f.name), ...imported.map((l) => l.label || l.id)];
    showBanner(
      `Project packed with ${que.join(', ')} (${fmtMB(blob.size)}). Open the .zip with Open project on the other device.`,
      'info',
    );
    return true;
  } catch (err) {
    showBanner(`Could not pack the project: ${err.message}`);
    return false;
  } finally {
    setBusy(null);
  }
}

/*
 * Cambios sin guardar EN UN ARCHIVO. El autoguardado del navegador no cuenta:
 * protege de un cierre accidental, pero no es el proyecto —se pisa con el
 * siguiente y no sale del dispositivo—.
 *
 * Arranca en `true` porque al abrir la app no se sabe si lo restaurado del
 * autoguardado llegó a guardarse alguna vez. Preguntar de más cuesta un toque;
 * preguntar de menos, una jornada de terreno.
 */
let projectDirty = true;
/** La recarga que pide una versión nueva del service worker no pregunta. */
let unloadAllowed = false;
export function allowUnload() {
  unloadAllowed = true;
}
const PROJECT_KEYS = [
  'features',
  'units',
  'ornaments',
  'structureStyle',
  'controlPointStyle',
  'importStyle',
  'imported',
  'tileSets',
  'demSet',
  'straboDatasets',
  'savedSections',
];

function projectHasContent() {
  const st = store.getState();
  return !!(
    st.features.length ||
    st.imported.length ||
    st.tileSets.length ||
    st.demSet ||
    st.straboDatasets.length ||
    st.savedSections.length
  );
}

/** Si cerrar el proyecto ahora perdería algo que no está en un archivo. */
export function projectNeedsSave() {
  return projectDirty && projectHasContent();
}

/**
 * Pregunta si guardar antes de cerrar el proyecto actual.
 *
 * @returns {Promise<'save'|'discard'|'cancel'>}
 */
function askSaveProject(text) {
  const dlg = $('save-prompt');
  $('save-prompt-text').textContent = text;
  return new Promise((resolve) => {
    const done = (answer) => {
      dlg.removeEventListener('cancel', onCancel);
      for (const [id, fn] of handlers) $(id).removeEventListener('click', fn);
      if (dlg.open) dlg.close();
      resolve(answer);
    };
    // Escape cierra el diálogo: equivale a Cancel, nunca a descartar.
    const onCancel = (e) => {
      e.preventDefault();
      done('cancel');
    };
    const handlers = [
      ['save-prompt-save', () => done('save')],
      ['save-prompt-discard', () => done('discard')],
      ['save-prompt-cancel', () => done('cancel')],
    ];
    dlg.addEventListener('cancel', onCancel);
    for (const [id, fn] of handlers) $(id).addEventListener('click', fn);
    dlg.showModal();
  });
}

/**
 * El paso previo a cerrar el proyecto: si hay algo sin guardar, pregunta.
 *
 * @returns {Promise<boolean>} true si se puede seguir cerrando
 */
async function confirmCloseProject(text) {
  if (!projectNeedsSave()) return true;
  const answer = await askSaveProject(text);
  if (answer === 'cancel') return false;
  if (answer === 'discard') return true;
  // Con mapas offline o DEM abiertos se guarda el paquete: el .json solo
  // dejaría fuera justo lo que el proyecto nuevo va a quitar.
  const st = store.getState();
  if (hasPackageExtras(st)) return doSaveProjectPackage();
  return doSaveProject();
}

/**
 * Abre los mapas offline y el DEM de un paquete. Uno ya abierto con el mismo
 * nombre y tamaño no se duplica.
 */
async function openPackagedFiles(files) {
  const yaGuardados = await listImportedFiles().catch(() => []);
  const st = store.getState();
  const abiertos = new Set([...st.tileSets.map((t) => t.id), ...(st.demSet ? [st.demSet.id] : [])]);
  const repetido = (f) =>
    yaGuardados.some((r) => abiertos.has(r.id) && r.name === f.name && r.bytes === f.file.size);
  const hechos = [];
  const fallos = [];
  for (const f of files) {
    if (repetido(f)) {
      hechos.push(`${f.name} (already open)`);
      continue;
    }
    setBusy(`Opening ${f.name}…`);
    if (f.role === ROLE_GPKG) {
      // No se abre: sus capas ya vinieron en el paquete, y lo citan por clave.
      if (f.id) await rememberImported(f.id, ROLE_GPKG, f.file);
      continue;
    }
    try {
      const id = `${f.role === 'dem' ? 'dem' : 'tiles'}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      const descriptor = await openTileFile(f.file, id, {
        epsg: f.epsg,
        onProgress: (p) => setBusy(`Preparing ${f.name}… ${Math.round(p * 100)}%`),
      });
      if (f.role === 'dem') store.setDemSet(descriptor);
      else store.addTileSet(descriptor);
      await rememberImported(id, f.role === 'dem' ? 'dem' : 'tiles', f.file, descriptor.derived);
      hechos.push(f.name);
    } catch (err) {
      fallos.push(`${f.name}: ${err.message}`);
    }
  }
  return { hechos, fallos };
}

/**
 * @param {File} file
 * @param {{reason?: string, ask?: boolean, driveFile?: {id: string, name: string}}} [opts]
 *   `reason`: por qué se toma la foto previa del historial; `driveFile`: el
 *   archivo de Drive del que viene, para seguir autoguardando en él.
 * @returns {Promise<boolean>} si se abrió
 */
async function doOpenProject(file, { reason = 'before-open', driveFile = null } = {}) {
  setBusy(`Opening ${file.name}…`);
  try {
    let text;
    let empaquetados = [];
    let capasPaquete = [];
    let avisosPaquete = [];
    if (await isZip(file)) {
      const pkg = await readProjectPackage(file);
      text = pkg.text;
      empaquetados = pkg.files;
      capasPaquete = pkg.importedLayers;
      avisosPaquete = pkg.warnings;
    } else {
      // `.fdproj.json` o `.fdproj.json.gz`: se reconoce por la firma.
      text = await readProjectText(file);
    }
    const { project, warnings: avisos } = parseProject(text);
    const warnings = [...avisos, ...avisosPaquete];
    // Se pregunta DESPUÉS de validar: no tiene sentido avisar de que se va a
    // perder el dibujo si el archivo ni siquiera era un proyecto.
    setBusy(null);
    const seguir = await confirmCloseProject(
      `Opening ${file.name} closes the current project. Save it first?`,
    );
    if (!seguir) return false;
    setBusy(`Opening ${file.name}…`);
    // Lo de antes queda en el historial (y en Drive, si había señal), pase lo que pase.
    await beforeProjectSwitch(reason);
    if (driveFile) driveBindTo(driveFile);
    const n = openProject(project);
    if (capasPaquete.length) {
      /*
       * Las capas importadas del paquete (puntos de control, datos
       * estructurales de un GeoPackage…). Una con el mismo id ya presente no se
       * duplica. Después hay que reaplicar visibilidad y opacidad: el proyecto
       * las aplicó cuando estas capas todavía no existían.
       */
      const nuevas = capasPaquete.filter((l) => !store.getState().imported.some((x) => x.id === l.id));
      store.restoreImportedLayers(capasPaquete);
      store.applyLayerState(project.layers);
      const feats = capasPaquete.reduce((t, l) => t + l.geojson.features.length, 0);
      warnings.push(
        `Imported layers: ${capasPaquete.map((l) => l.label || l.id).join(', ')} (${feats} feature(s)${
          nuevas.length < capasPaquete.length ? `, ${capasPaquete.length - nuevas.length} already open` : ''
        }).`,
      );
    }
    if (empaquetados.length) {
      const { hechos, fallos } = await openPackagedFiles(empaquetados);
      if (hechos.length) warnings.push(`Offline maps / DEM: ${hechos.join(', ')}.`);
      if (fallos.length) warnings.push(`Could not open: ${fallos.join('; ')}.`);
    }
    // La vista va a donde está lo que se acaba de abrir: el proyecto puede
    // ser de otra zona, y quedarse mirando la anterior lo haría parecer vacío.
    if (mapBridge) mapBridge.fitToFeatures(project.features);
    if (project.name) {
      $('project-name').value = project.name;
      saveProjectName(project.name);
    }
    // Recién abierto, el proyecto coincide con su archivo.
    projectDirty = false;
    setProjectStatus(`Opened ${file.name} · ${n} feature(s).`);
    showBanner(
      [`Project opened: ${n} feature(s).`, ...warnings].join(' '),
      warnings.length ? 'warn' : 'info',
    );
    return true;
  } catch (err) {
    showBanner(`Could not open the project: ${err.message}`);
    return false;
  } finally {
    setBusy(null);
  }
}

/**
 * Proyecto en blanco: sin dibujo, sin capas importadas, sin mapas offline ni
 * DEM propio. Lo importado se olvida también del almacenamiento del
 * navegador, o volvería a abrirse solo al recargar.
 */
async function doNewProject() {
  if (projectHasContent()) {
    const seguir = await confirmCloseProject(
      'Starting a new project closes the current one and removes its drawing and imported layers. Save it first?',
    );
    if (!seguir) return;
  }
  await beforeProjectSwitch('before-new');
  store.resetProject();
  try {
    for (const rec of await listImportedFiles()) await forgetImportedFile(rec.id);
  } catch (err) {
    console.warn('[importados] no se pudo vaciar lo guardado:', err);
  }
  $('project-name').value = '';
  saveProjectName('');
  projectDirty = false;
  setProjectStatus('New project, not saved yet.');
}

/* ---------- respaldo: historial de versiones y Google Drive ---------- */

/** «14:32» si es de hoy; si no, «12 nov 14:32». */
function fmtWhen(ms) {
  const d = new Date(ms);
  const hora = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (new Date().toDateString() === d.toDateString()) return hora;
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${hora}`;
}

/** Tamaño de un archivo de proyecto: los de datos suelen pesar KB, no MB. */
function fmtSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : fmtMB(bytes);
}

/** Abre el diálogo de lista y devuelve su `<ul>` vacía. */
function openListDialog(title, text) {
  $('list-dialog-title').textContent = title;
  $('list-dialog-text').textContent = text;
  const ul = $('list-dialog-items');
  ul.replaceChildren();
  const dlg = $('list-dialog');
  if (!dlg.open) dlg.showModal();
  return ul;
}

function closeListDialog() {
  const dlg = $('list-dialog');
  if (dlg.open) dlg.close();
}

/** Una fila: título, detalle y botones `[texto, fn, clase?]`. */
function listRow(ul, title, detail, buttons = []) {
  const li = document.createElement('li');
  const meta = document.createElement('div');
  meta.className = 'list-dialog-meta';
  const t = document.createElement('strong');
  t.textContent = title;
  const d = document.createElement('span');
  d.textContent = detail;
  meta.append(t, d);
  li.appendChild(meta);
  if (buttons.length) {
    const acts = document.createElement('div');
    acts.className = 'list-dialog-actions';
    for (const [txt, fn, cls] of buttons) {
      const b = document.createElement('button');
      b.className = `pill${cls ? ` ${cls}` : ''}`;
      b.textContent = txt;
      b.addEventListener('click', fn);
      acts.appendChild(b);
    }
    li.appendChild(acts);
  }
  ul.appendChild(li);
  return li;
}

async function openHistory() {
  const ul = openListDialog(
    'Version history',
    'Saved automatically on this device: the last 30 versions, plus the last one of each day for two weeks. Restoring opens that version as the current project; the current one is kept in this list first.',
  );
  const list = await listSnapshots();
  if (!list.length) {
    listRow(ul, 'No versions yet', 'The first one is saved a minute after you start drawing.');
    return;
  }
  for (const s of list) {
    const detalle = [
      SNAPSHOT_REASONS[s.reason] || s.reason,
      s.name || 'unnamed',
      `${s.features} feature(s)`,
      fmtSize(s.bytes),
    ].join(' · ');
    const li = listRow(ul, fmtWhen(s.savedAt), detalle, [
      [
        'Restore',
        async () => {
          closeListDialog();
          await doOpenProject(new File([s.blob], snapshotFilename(s)), { reason: 'before-restore' });
        },
        'accent',
      ],
      ['Download', () => downloadBlob(s.blob, snapshotFilename(s))],
      [
        'Delete',
        async () => {
          if (!confirm(`Delete the version from ${fmtWhen(s.savedAt)}?`)) return;
          await deleteSnapshot(s.id);
          li.remove();
        },
        'danger',
      ],
    ]);
  }
}

/** Se avisa una vez por cada vez que la sesión de Google caduca con cambios pendientes. */
let driveAuthNoticed = false;

function renderDrive(st = driveStatus()) {
  const configured = driveConfigured();
  const connected = driveConnected();
  const btn = $('btn-drive-connect');
  btn.disabled = !configured || st.state === 'connecting';
  btn.textContent = connected ? 'Disconnect Google Drive' : st.email ? 'Reconnect Google Drive' : 'Connect Google Drive';
  btn.classList.toggle('accent', !connected);
  const auto = $('drive-autosave');
  auto.checked = driveAutosaveOn();
  auto.disabled = !configured;
  $('btn-drive-backup').disabled = !connected;
  $('btn-drive-open').disabled = !connected;
  if (!configured) $('drive-setup').open = true;

  const cuenta = st.email ? ` (${st.email})` : '';
  const pend = st.pending ? ' Changes are waiting to upload.' : '';
  let txt;
  if (!configured) txt = 'Set a Google Cloud Client ID below to use Drive.';
  else if (st.state === 'connecting') txt = 'Waiting for Google sign-in…';
  else if (st.state === 'needs-auth') txt = `The Google sign-in expired${cuenta}. Tap Reconnect.${pend}`;
  else if (st.state === 'offline') txt = `No signal: Drive autosave resumes when it comes back.${pend}`;
  else if (st.state === 'saving') txt = 'Saving to Drive…';
  else if (st.state === 'saved') txt = `Saved to Drive at ${fmtWhen(st.at)}${st.fileName ? ` · ${st.fileName}` : ''}${cuenta}.`;
  else if (st.state === 'error') txt = `Drive: ${st.message}. It will retry on its own.`;
  else if (connected) txt = `Connected${cuenta}. Autosave ${driveAutosaveOn() ? 'on' : 'off'}.`;
  else txt = st.message ? `Not connected: ${st.message}.` : 'Not connected. Your work stays on this device.';
  $('drive-status').textContent = txt;

  if (st.state === 'needs-auth' && st.pending && driveAutosaveOn()) {
    if (!driveAuthNoticed) {
      driveAuthNoticed = true;
      showBanner('Drive autosave is paused: the Google sign-in expired. Project → Reconnect Google Drive.', 'warn');
    }
  } else if (st.state !== 'needs-auth') {
    driveAuthNoticed = false;
  }
}

async function doDriveConnect() {
  if (driveConnected()) {
    if (!confirm('Disconnect Google Drive? Autosave to Drive stops; the files already in Drive stay there.')) return;
    await driveDisconnect();
    renderDrive();
    return;
  }
  try {
    await driveConnect();
    showBanner('Google Drive connected. The project data is saved to the FieldDraw folder of your Drive.', 'info');
  } catch (err) {
    showBanner(`Could not connect Google Drive: ${err.message}`);
  }
  renderDrive();
}

/** Más de esto pide confirmación antes de subir: con datos móviles se nota. */
const DRIVE_CONFIRM_BYTES = 50 * 1024 * 1024;

async function doDriveBackup() {
  const name = $('project-name').value.trim();
  setBusy('Packing the project…');
  try {
    const files = await currentOfflineFiles();
    const imported = store.getState().imported;
    const { blob } = await buildProjectPackage(
      name,
      files,
      (hechos, total) => setBusy(`Packing the project… ${total ? Math.round((hechos / total) * 100) : 100}%`),
      { imported },
    );
    if (
      blob.size > DRIVE_CONFIRM_BYTES &&
      !confirm(`This uploads ${fmtMB(blob.size)} to Google Drive. Over mobile data that can be slow and costly. Continue?`)
    ) {
      return;
    }
    setBusy('Uploading to Drive… 0%');
    const f = await driveUploadPackage(blob, packageFilename(name), {
      onProgress: (b, t) =>
        setBusy(`Uploading to Drive… ${t ? Math.round((b / t) * 100) : 100}% (${fmtMB(b)} of ${fmtMB(t)})`),
    });
    projectDirty = false;
    setProjectStatus(`Backed up to Drive at ${new Date().toLocaleTimeString()} · ${f.name}, ${fmtMB(blob.size)}.`);
    showBanner(`Project backed up to Google Drive as ${f.name} (${fmtMB(blob.size)}).`, 'info');
  } catch (err) {
    showBanner(`Could not back up to Drive: ${err.message}`);
  } finally {
    setBusy(null);
    renderDrive();
  }
}

const PROJECT_FILE_RE = /\.(fdproj\.json(\.gz)?|fdproj\.zip|fdproj|geojson|json)$/i;

async function openFromDrive() {
  const ul = openListDialog(
    'Open from Google Drive',
    'Projects in the FieldDraw folder of your Drive. The data files (.fdproj.json.gz) keep autosaving to the same file once opened.',
  );
  const cargando = listRow(ul, 'Loading…', '');
  let files;
  try {
    files = (await driveList()).filter((f) => PROJECT_FILE_RE.test(f.name));
  } catch (err) {
    cargando.remove();
    listRow(ul, 'Could not list the Drive folder', err.message);
    renderDrive();
    return;
  }
  cargando.remove();
  if (!files.length) {
    listRow(ul, 'The FieldDraw folder is empty', 'Turn on autosave or back up a project first.');
    return;
  }
  for (const f of files) {
    const esDatos = !/\.zip$/i.test(f.name);
    const detalle = [
      esDatos ? 'Project data' : 'Full package',
      f.modifiedTime ? fmtWhen(Date.parse(f.modifiedTime)) : '',
      f.size ? fmtSize(Number(f.size)) : '',
    ]
      .filter(Boolean)
      .join(' · ');
    listRow(ul, f.name, detalle, [
      [
        'Open',
        async () => {
          closeListDialog();
          setBusy(`Downloading ${f.name}…`);
          let blob;
          try {
            blob = await driveDownload(f.id);
          } catch (err) {
            setBusy(null);
            showBanner(`Could not download ${f.name}: ${err.message}`);
            renderDrive();
            return;
          }
          setBusy(null);
          await doOpenProject(new File([blob], f.name), { driveFile: esDatos ? { id: f.id, name: f.name } : null });
        },
        'accent',
      ],
    ]);
  }
}

function initBackupUI() {
  const vuelta = initBackups();
  if (vuelta && vuelta.ok) showBanner('Google Drive connected.', 'info');
  else if (vuelta) showBanner(`Could not connect Google Drive: ${vuelta.error}`);
  onDriveStatus(() => renderDrive());
  $('btn-history').addEventListener('click', openHistory);
  $('list-dialog-close').addEventListener('click', closeListDialog);
  $('btn-drive-connect').addEventListener('click', doDriveConnect);
  $('drive-autosave').addEventListener('change', (e) => {
    setDriveAutosave(e.target.checked);
    renderDrive();
  });
  $('btn-drive-backup').addEventListener('click', doDriveBackup);
  $('btn-drive-open').addEventListener('click', openFromDrive);
  $('drive-client-id').value = driveClientId();
  $('btn-drive-client-save').addEventListener('click', () => {
    const id = $('drive-client-id').value.trim();
    if (id && !looksLikeClientId(id)) {
      showBanner('That does not look like a Google OAuth Client ID (…apps.googleusercontent.com).');
      return;
    }
    setDriveClientId(id);
    $('drive-setup').open = !id;
    renderDrive();
    showBanner(id ? 'Client ID saved. Now tap Connect Google Drive.' : 'Client ID removed.', 'info');
  });
  // Al abrir el panel, la hora «Saved at» y el estado de la sesión al día.
  $('btn-project').addEventListener('click', () => renderDrive());
  renderDrive();
}

async function runMerge() {
  if (editBusy) return;
  editBusy = true;
  setBusy('Merging…');
  try {
    const { desde, hasta, puenteadas } = await applyMerge();
    showBanner(
      puenteadas
        ? `${desde} features merged into ${hasta}; ${puenteadas} segment(s) did not touch and were joined by their nearest endpoints.`
        : `${desde} features merged into ${hasta}.`,
      'info',
    );
  } catch (err) {
    showBanner(err.message);
  } finally {
    setBusy(null);
    editBusy = false;
  }
}

/** Qué DEM propio hay cargado, si hay alguno. */
function renderImportMenu() {
  const { demSet } = store.getState();
  $('import-dem-current').textContent = demSet
    ? `Loaded: ${demSet.label} · z${demSet.minzoom}–${demSet.maxzoom}, about ${Math.round(demSamplerFor(demSet).nominal)} m per cell.`
    : 'No elevation model imported: the AWS tiles (~30 m) are in use.';
}

/**
 * Abre un DEM propio y lo deja como origen de cotas.
 *
 * Se comprueba leyendo una tesela de verdad y mirando si los números que salen
 * son cotas plausibles. Un PNG de mapa base decodificado como Terrain-RGB da
 * valores disparatados —decenas de miles de metros, o el fondo del mar en una
 * cumbre—, y cargarlo en silencio dejaría todos los manteos de la sesión
 * calculados sobre el color de una imagen satelital.
 */
async function doImportDem(file) {
  if (isGeoTiffName(file.name)) {
    showBanner(
      'A GeoTIFF cannot be the elevation source yet: convert it to Terrain-RGB PMTiles. To see it as an image on the map, use Choose files… above.',
      'warn',
    );
    return;
  }
  setBusy(`Opening ${file.name}…`);
  try {
    const id = `dem-${Date.now().toString(36)}`;
    const descriptor = await openTileFile(file, id);
    if (descriptor.tileKind !== 'raster') {
      showBanner('An elevation model has to be raster tiles; that file holds vector tiles.');
      return;
    }

    const sampler = demSamplerFor(descriptor);
    const centro = descriptor.bounds
      ? [
          (descriptor.bounds[0] + descriptor.bounds[2]) / 2,
          (descriptor.bounds[1] + descriptor.bounds[3]) / 2,
        ]
      : null;
    const z = centro ? await sampler.elevationAt(centro[0], centro[1]) : null;
    if (!Number.isFinite(z) || z < -500 || z > 9000) {
      showBanner(
        centro
          ? `That file does not decode as Terrain-RGB: the middle of its coverage reads ${z === null ? 'no data' : `${Math.round(z)} m`}. Is it a basemap rather than an elevation model?`
          : 'That file declares no bounds, so it cannot be checked as an elevation model.',
      );
      return;
    }

    store.setDemSet(descriptor);
    await rememberImported(descriptor.id, 'dem', file);
    showBanner(
      `${descriptor.label}: elevation model at about ${Math.round(sampler.nominal)} m per cell (z${descriptor.maxzoom}). Profiles, plane fits, traces, hillshade and 3D relief now read from it.`,
      'info',
    );
  } catch (err) {
    showBanner(`Could not open the elevation model: ${err.message}`);
  } finally {
    setBusy(null);
  }
}

/** Un muestreador por descriptor; decodificar teselas se cachea dentro. */
const demSamplers = new WeakMap();
function demSamplerFor(descriptor) {
  let s = demSamplers.get(descriptor);
  if (!s) {
    s = new TileDemSampler(descriptor, readTileBytes);
    demSamplers.set(descriptor, s);
  }
  return s;
}

/**
 * Guarda el archivo recién importado para la próxima sesión.
 *
 * Un fallo aquí NO invalida la importación: el archivo ya está abierto y
 * funcionando, y lo único que se pierde es que siga estando mañana. Pero se
 * dice, en vez de dejar creer que quedó guardado: alguien que cuenta con su
 * mapa base cargado se entera en el cerro, no antes.
 */
async function rememberImported(id, role, file, derived, say = showBanner) {
  try {
    // Del modelo de elevación hay uno solo: el anterior deja de servir en
    // cuanto se carga otro, y quedaría ocupando disco para siempre.
    if (role === 'dem') await forgetImportedFilesByRole('dem');
    await rememberImportedFile({ id, role, file, derived });
  } catch (err) {
    say(
      `${file.name} is open for this session, but could not be stored for the next one (${err.message}). You will have to import it again after a reload.`,
      'warn',
    );
  }
}

/* ------------------------------------------- descargar un área a la caché */

/** Descarga en curso, para poder cancelarla. */
let areaAbort = null;

/** Tamaños legibles. Sube a GB porque la cuota del navegador llega ahí. */
function fmtMB(bytes) {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  // Un área pequeña no pesa «0 MB»: se ve como que no se guardó nada.
  return mb < 10 ? `${mb.toFixed(1)} MB` : `${Math.round(mb)} MB`;
}

/** El recuadro que se está mirando, que es lo que se va a descargar. */
function currentBbox() {
  if (!mapBridge || !mapBridge.map) return null;
  const b = mapBridge.map.getBounds();
  return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
}

function areaPlanFromForm() {
  const bbox = currentBbox();
  if (!bbox) return null;
  // DEM y basemap van por separado: «None» en cualquiera de los dos deja
  // bajar solo el otro. `Number('')` es 0, no «nada», así que se mira antes.
  const demVal = $('area-dem-zoom').value;
  return planArea({
    bbox,
    demZoom: demVal === '' ? null : Number(demVal),
    basemapId: $('area-basemap').value || null,
    basemapZoom: Number($('area-basemap-zoom').value),
  });
}

/**
 * Cuánto se va a bajar, dicho antes de bajarlo.
 *
 * Es la mitad del valor de esta herramienta: sin la cuenta por delante, "bajar
 * el área" es una apuesta que se cobra en datos móviles y en minutos, y en
 * terreno se descubre tarde.
 */
function renderAreaEstimate() {
  const plan = areaPlanFromForm();
  const salida = $('area-estimate');
  const boton = $('area-download');
  if (!plan) {
    salida.textContent = 'The map is not ready yet.';
    boton.disabled = true;
    return;
  }

  const bbox = currentBbox();
  const lat = (bbox[1] + bbox[3]) / 2;
  const anchoKm = Math.round((metresPerTile(0, lat) * (bbox[2] - bbox[0])) / 360 / 1000);
  const usables = plan.partes.filter((p) => !p.blocked);
  // Lo vetado se nombra aquí y no solo en el aviso de términos: si no, el
  // botón diría "Download" sin dejar claro que ese basemap no va dentro.
  const vetadas = plan.partes.filter((p) => p.blocked).map((p) => p.label);
  const coletilla = vetadas.length ? ` ${vetadas.join(' and ')} will be skipped: not allowed.` : '';

  if (plan.excede.length) {
    const p = plan.excede[0];
    salida.textContent =
      `${p.label} would need ${p.tiles.toLocaleString()} tiles, over the ${p.limit.toLocaleString()} cap. ` +
      `Zoom in, or ask for less detail. A whole region belongs in a PMTiles file, not in a browser cache.` +
      coletilla;
    boton.disabled = true;
    return;
  }
  if (!plan.partes.length) {
    salida.textContent = 'Choose the elevation, a basemap, or both.';
    boton.disabled = true;
    return;
  }
  if (!usables.length) {
    salida.textContent = `Nothing here can be downloaded.${coletilla}`;
    boton.disabled = true;
    return;
  }

  const partes = usables.map((p) => {
    let t = `${p.label}: ${p.tiles.toLocaleString()} tiles to z${p.zmax}`;
    if (p.kind === 'basemap') {
      const bm = BASEMAPS.find((b) => b.id === p.basemapId);
      if (p.topado != null) t += ` (this basemap has nothing finer)`;
      // Lo que de verdad se pregunta quien elige el zoom: hasta dónde podrá
      // acercarse sin que se vea pixelado.
      if (bm) t += `, sharp up to map zoom ${sharpUntilZoom(bm, p.zmax)}`;
    }
    return t;
  });
  salida.textContent =
    `About ${anchoKm} km across · ${partes.join(' · ')} · ` +
    `roughly ${fmtMB(plan.bytes)}. Sizes are estimates; tiles already downloaded are not fetched again.` +
    coletilla;
  boton.disabled = false;
}

/** El aviso de términos de uso del basemap elegido, si lo hay. */
function renderAreaTos() {
  const id = $('area-basemap').value;
  const nota = $('area-tos');
  const bm = BASEMAPS.find((b) => b.id === id);
  if (!bm) {
    nota.textContent = '';
    return;
  }
  if (bm.prefetch === PREFETCH_BLOCKED) {
    nota.textContent =
      `${bm.label} cannot be downloaded in advance: its tile usage policy forbids bulk downloading, ` +
      `and those servers are paid for by donations, not by this app. Browsing it normally is fine — ` +
      `what is off limits is saving an area for later. For guaranteed coverage, convert your zone to ` +
      `PMTiles and import it.`;
    return;
  }
  nota.textContent =
    `${bm.attribution}. Downloading an area uses someone else's servers, so it is capped and meant for ` +
    `your working area, not for a region. Keep the attribution on anything you publish.`;
}

async function renderAreaStorage() {
  const uso = await storageUse();
  $('area-storage').textContent = uso
    ? `Browser storage in use: ${fmtMB(uso.usage)} of about ${fmtMB(uso.quota)} available.`
    : '';
}

async function renderAreaList() {
  const cont = $('area-list');
  cont.textContent = '';
  let areas = [];
  try {
    areas = await listAreas();
  } catch {
    cont.textContent = 'Downloaded areas cannot be listed in this browser.';
    return;
  }
  if (!areas.length) {
    const p = document.createElement('p');
    p.className = 'hint footnote';
    p.textContent = 'Nothing downloaded yet.';
    cont.appendChild(p);
    return;
  }
  for (const a of areas) {
    const fila = document.createElement('div');
    fila.className = 'export-row';
    const txt = document.createElement('span');
    txt.className = 'hint';
    const que = a.partes.map((p) => `${p.label} z${p.zmax}`).join(', ');
    txt.textContent =
      `${a.name} — ${a.tiles.toLocaleString()} tiles, ${fmtMB(a.bytes)} · ${que}` +
      (a.fallidas ? ` · ${a.fallidas} failed` : '') +
      (a.cancelada ? ' · cancelled' : '');
    const ver = document.createElement('button');
    ver.className = 'pill';
    ver.textContent = 'Show';
    ver.title = 'Go to this area and switch to the basemap that was downloaded with it';
    ver.addEventListener('click', () => showDownloadedArea(a));
    const comprobar = document.createElement('button');
    comprobar.className = 'pill';
    comprobar.textContent = 'Check';
    comprobar.title = 'Count the tiles of this area that are stored right now, without using the network';
    comprobar.addEventListener('click', () => doCheckArea(a, comprobar));
    const completar = document.createElement('button');
    completar.className = 'pill';
    completar.textContent = 'Complete';
    completar.title = 'Download only the tiles of this area that are missing';
    completar.addEventListener('click', () => doCompleteArea(a));
    // Lo que hay que completar se marca: es lo que se ve en blanco sin señal.
    if (a.fallidas || a.cancelada) completar.textContent = 'Complete ⚠';
    const del = document.createElement('button');
    del.className = 'icon-btn';
    del.textContent = '✕';
    del.setAttribute('aria-label', `Delete ${a.name}`);
    del.addEventListener('click', async () => {
      del.disabled = true;
      try {
        const { borradas } = await deleteArea(a.id);
        showBanner(`${a.name} deleted: ${borradas.toLocaleString()} tiles freed.`, 'info');
      } catch (err) {
        showBanner(`Could not delete the area: ${err.message}`);
      }
      await renderAreaList();
      await renderAreaStorage();
    });
    fila.appendChild(txt);
    fila.appendChild(ver);
    fila.appendChild(comprobar);
    fila.appendChild(completar);
    fila.appendChild(del);
    cont.appendChild(fila);
  }
}

/**
 * Lleva el mapa a un área descargada y enciende su basemap.
 *
 * Lo descargado solo se ve si el mapa está AHÍ y con ESE basemap encendido:
 * la lista de áreas no tenía forma de llegar, y quien volvía a abrir la app
 * veía otra zona (o el satélite de siempre sobre un área de CARTO) y concluía
 * que no se había guardado nada. Las áreas bajadas antes de guardar el id del
 * basemap se reconocen por su rótulo.
 */
function showDownloadedArea(area) {
  if (!mapBridge || !mapBridge.map || !Array.isArray(area.bbox)) return;
  const parte = (area.partes || []).find((p) => p.kind === 'basemap');
  const bm = parte && (BASEMAPS.find((b) => b.id === parte.basemapId) || BASEMAPS.find((b) => b.label === parte.label));
  if (bm) {
    // El rotulado de Esri es una capa superpuesta: se respeta como esté. Los
    // demás basemaps se apagan para que ninguno tape al elegido.
    const capas = store.getState().layers;
    for (const l of capas) {
      if (l.kind !== 'basemap' || l.id === 'esri-labels') continue;
      const debe = l.id === bm.id;
      if (l.visible !== debe) store.setLayerVisible(l.id, debe);
    }
  }
  const [w, so, e, n] = area.bbox;
  mapBridge.map.fitBounds([[w, so], [e, n]], { padding: 0, duration: 600 });
  $('area-menu').classList.add('hidden');
  showBanner(
    bm
      ? `${area.name}: showing ${bm.label}. Anything beyond the downloaded zoom is blank without signal.`
      : `${area.name}: showing the area. Elevation, contours and hillshade use the downloaded data.`,
    'info',
  );
}

export function renderAreaMenu() {
  const sel = $('area-basemap');
  if (sel.options.length <= 1) {
    for (const b of BASEMAPS) {
      const o = document.createElement('option');
      o.value = b.id;
      o.textContent = b.prefetch === PREFETCH_BLOCKED ? `${b.label} — not allowed` : b.label;
      sel.appendChild(o);
    }
    /*
     * Arranca SIN basemap, no con el que se está mirando.
     *
     * Parecía más servicial preseleccionarlo, pero con la vista por omisión
     * —decenas de km de ancho— cualquier basemap a z16 se pasa del tope, así
     * que el panel recibía a todo el mundo con un "no se puede" antes de que
     * hubiera pedido nada. El DEM solo, en cambio, casi siempre cabe, es lo
     * barato y es lo que más desbloquea sin señal: ese es el punto de partida
     * honesto, y añadir imagen es una decisión aparte.
     */
  }
  renderAreaTos();
  renderAreaEstimate();
  renderAreaList();
  renderAreaStorage();
}

/**
 * Cuenta lo que hay guardado de un área, sin red. Es la respuesta honesta a
 * «¿lo tengo para mañana?»: lo que hay en el disco ahora, no lo que dijo la
 * descarga hace una semana.
 */
async function doCheckArea(area, boton) {
  boton.disabled = true;
  boton.textContent = 'Checking…';
  try {
    const r = await checkArea(area);
    const detalle = r.porParte
      .map((p) => `${p.kind === 'dem' ? 'Elevation' : p.label}: ${p.presentes.toLocaleString()} of ${p.esperadas.toLocaleString()}`)
      .join(' · ');
    if (!r.faltan) {
      showBanner(`${area.name}: complete — every tile is stored and will show with no signal. ${detalle}.`, 'info');
    } else {
      showBanner(
        `${area.name}: ${r.faltan.toLocaleString()} of ${r.esperadas.toLocaleString()} tiles are missing and will show as gaps with no signal (${detalle}). ` +
          'Press Complete while you still have signal.',
        'warn',
      );
    }
  } catch (err) {
    showBanner(`Could not check the area: ${err.message}`);
  } finally {
    boton.disabled = false;
    boton.textContent = 'Check';
  }
}

/** Baja lo que le falta a un área ya guardada, con la misma barra y el mismo Cancel. */
async function doCompleteArea(area) {
  if (areaAbort) {
    showBanner('A download is already running. Wait for it, or cancel it first.', 'warn');
    return;
  }
  areaAbort = new AbortController();
  $('area-cancel').classList.remove('hidden');
  $('area-download').disabled = true;
  try {
    const res = await completeArea(area, {
      signal: areaAbort.signal,
      onProgress: ({ hechas, total, fallidas }) => {
        $('area-estimate').textContent =
          `Completing ${area.name}: ${hechas.toLocaleString()} of ${total.toLocaleString()}` +
          (fallidas ? ` · ${fallidas} failed` : '') +
          '. Tiles already stored are not fetched again.';
      },
    });
    showBanner(
      res.cancelada
        ? `Stopped: ${res.tiles.toLocaleString()} tiles of ${area.name} are stored.`
        : res.fallidas
          ? `${area.name}: ${res.tiles.toLocaleString()} tiles stored, ${res.fallidas} still failed. Try Complete again with a better signal.`
          : `${area.name} is complete: ${res.tiles.toLocaleString()} tiles, all of them usable with no signal.`,
      res.fallidas || res.cancelada ? 'warn' : 'info',
    );
  } catch (err) {
    showBanner(`Could not complete the area: ${err.message}`);
  } finally {
    areaAbort = null;
    $('area-cancel').classList.add('hidden');
    $('area-download').disabled = false;
    renderAreaEstimate();
    await renderAreaList();
    await renderAreaStorage();
  }
}

async function doDownloadArea() {
  const plan = areaPlanFromForm();
  if (!plan) return;
  const usables = plan.partes.filter((p) => !p.blocked);
  if (!usables.length || plan.excede.length) return;

  if (areaAbort) return;
  const bbox = currentBbox();
  const id = `area-${Date.now().toString(36)}`;
  const centro = `${Math.abs((bbox[1] + bbox[3]) / 2).toFixed(2)}°${(bbox[1] + bbox[3]) / 2 < 0 ? 'S' : 'N'}`;
  // Con DEM y basemap por separado, la lista se llena de áreas parecidas:
  // el nombre dice qué lleva cada una.
  const que = usables.map((p) => (p.kind === 'dem' ? 'Elevation' : p.label.replace(/^Esri — /, ''))).join(' + ');
  const name = `${que} · ${centro} · ${new Date().toISOString().slice(0, 10)}`;

  areaAbort = new AbortController();
  $('area-cancel').classList.remove('hidden');
  $('area-download').disabled = true;

  try {
    const res = await downloadArea(
      { id, name, bbox, partes: plan.partes },
      {
        signal: areaAbort.signal,
        onProgress: ({ hechas, total, fallidas }) => {
          $('area-estimate').textContent =
            `Downloading ${hechas.toLocaleString()} of ${total.toLocaleString()}` +
            (fallidas ? ` · ${fallidas} failed` : '') +
            '. You can keep working; leaving this page stops it.';
        },
      },
    );
    showBanner(
      res.cancelada
        ? `Stopped: ${res.tiles.toLocaleString()} tiles kept. What was downloaded works offline.`
        : `${name}: ${res.tiles.toLocaleString()} tiles downloaded` +
            (res.fallidas
              ? `, ${res.fallidas} failed even after retrying and will show as gaps — press Complete on it while you have signal`
              : '') +
            '. This area now works with no signal.',
      res.fallidas ? 'warn' : 'info',
    );
  } catch (err) {
    showBanner(`The download failed: ${err.message}`);
  } finally {
    areaAbort = null;
    $('area-cancel').classList.add('hidden');
    $('area-download').disabled = false;
    renderAreaEstimate();
    await renderAreaList();
    await renderAreaStorage();
  }
}

/**
 * Vuelve a abrir los mapas offline y el modelo de elevación de la sesión
 * anterior.
 *
 * Lo llama `app.js` al arrancar, sin bloquear el resto de la restauración: un
 * `.mbtiles` se carga entero en memoria y puede tardar, y no hay motivo para
 * que el dibujo guardado espere por eso.
 *
 * Lo que no vuelve es el ORDEN y la opacidad que tuvieran en el panel de
 * capas: eso vive en el proyecto, no en el archivo, así que cada mapa
 * reaparece con sus valores por omisión.
 */
export async function restoreImportedFiles() {
  let records;
  try {
    records = (await listImportedFiles()).filter((r) => r.role !== ROLE_GPKG);
  } catch (err) {
    // Sin IndexedDB —modo privado, almacenamiento bloqueado— la app funciona
    // igual, solo que sin recordar nada. No es motivo para molestar a nadie.
    console.warn('[importados] no se pudo leer lo guardado:', err);
    return;
  }
  if (!records.length) return;

  /*
   * Lo barato primero y en paralelo —un PMTiles solo lee su cabecera—, y los
   * MBTiles después y de a uno: sql.js tiene que cargarlos ENTEROS en memoria,
   * y uno de cientos de MB delante de todo era lo que hacía que el mapa
   * offline tardara en aparecer al abrir la app.
   */
  const esCaro = (r) => /\.mbtiles$/i.test(r.name || (r.file && r.file.name) || '');
  const fallidos = [];

  const abrir = (rec) =>
    openTileFile(rec.file, rec.id, { derived: rec.derived }).then(
      (descriptor) => ({ descriptor }),
      (error) => ({ error }),
    );

  /** Pone lo abierto en el store, o decide qué hacer con lo que falló. */
  const aplicar = async (rec, { descriptor, error }) => {
    if (descriptor) {
      if (rec.role === 'dem') store.setDemSet(descriptor);
      else store.addTileSet(descriptor);
      return;
    }
    /*
     * NO se olvida el archivo por un fallo al abrirlo.
     *
     * Antes sí, y era la forma en que la app "borraba lo descargado": con
     * señal intermitente, el fallo casi nunca es del archivo sino de lo que
     * hace falta para leerlo —el script de PMTiles o el wasm de sql.js, que
     * vienen del shell—, y un fallo pasajero terminaba borrando para siempre
     * un mapa de varios GB. Ahora `openTileFile` marca con `transient` lo que
     * falló ANTES de tocar el archivo: eso queda guardado y se reintenta en el
     * próximo arranque. Solo se olvida si el archivo mismo está mal (los
     * lectores cargaron y aun así no se abre) o el navegador perdió sus bytes.
     */
    if (!error.transient || (await archivoPerdido(rec.file))) {
      forgetImportedFile(rec.id).catch(() => {});
      showBanner(
        `${rec.name || 'An imported file'} is no longer readable on this device and was dropped: ${error.message}`,
        'warn',
      );
    } else {
      fallidos.push(rec.name || 'an imported file');
      console.warn('[importados] no se pudo reabrir, se reintentará:', rec.name, error);
    }
  };

  setBusy(`Reopening ${records.length} imported file(s)…`);
  try {
    // Lo barato —un PMTiles solo lee su cabecera— se abre todo a la vez desde
    // ya; los MBTiles, de a uno y cuando les toca, porque sql.js tiene que
    // cargarlos ENTEROS en memoria y uno de cientos de MB delante de todo era
    // lo que retrasaba la aparición del resto. Se aplican en el orden en que
    // se importaron, para que las capas queden donde estaban.
    const enCurso = new Map(records.filter((r) => !esCaro(r)).map((r) => [r, abrir(r)]));
    for (const rec of records) {
      if (!enCurso.has(rec)) await new Promise((r) => setTimeout(r, 0)); // que el mapa pinte
      await aplicar(rec, await (enCurso.get(rec) || abrir(rec)));
    }
  } finally {
    setBusy(null);
  }
  if (fallidos.length) {
    showBanner(
      `Could not reopen ${fallidos.join(', ')} right now. Nothing was deleted — it will be retried the next time the app opens.`,
      'warn',
    );
  }
}

/**
 * ¿El navegador perdió los bytes de un archivo guardado?
 *
 * Leer 16 bytes basta para saberlo: un `File` cuyo respaldo desapareció lanza
 * `NotFoundError`/`NotReadableError` al leerse, mientras que uno sano los da
 * al instante sin tocar la red. Es la única condición que justifica olvidarlo.
 */
async function archivoPerdido(file) {
  if (!file || typeof file.slice !== 'function') return true;
  try {
    await file.slice(0, 16).arrayBuffer();
    return false;
  } catch {
    return true;
  }
}

/** Lee un .qgz/.qgs elegido por la persona; lanza con un mensaje legible. */
async function readQgisProjectFile(file) {
  const [{ parseQgisProject, projectTextFrom }, { readZip }] = await Promise.all([
    import('./gpkg/qgisProject.js'),
    import('./zip.js'),
  ]);
  const text = await projectTextFrom(file, readZip);
  const project = parseQgisProject(text);
  project.label = file.name;
  return project;
}

/** Resume avisos repetidos para que el cartel no ocupe media pantalla. */
function compactWarnings(warnings, max = 6) {
  const unicos = [...new Set(warnings)];
  if (unicos.length <= max) return unicos.join(' ');
  return `${unicos.slice(0, max).join(' ')} (+${unicos.length - max} more notes)`;
}

/**
 * Importa uno o varios GeoPackage y cuenta el resultado en UN aviso.
 *
 * Van de a uno —sql.js carga cada archivo entero en memoria y lo suelta al
 * terminar— y cada uno con su propio `try`: el que falla se nombra al final y
 * los demás entran igual.
 *
 * @param {File[]} files
 * @param {File|null} projectFile el .qgz/.qgs elegido con ellos
 * @param {(text: string, variant?: string) => void} say
 */
async function doImportGeoPackages(files, projectFile, say) {
  const notas = [];
  const hechos = [];
  const fallidos = [];
  let project = null;
  try {
    if (projectFile) {
      setBusy(`Reading ${projectFile.name}…`);
      try {
        project = await readQgisProjectFile(projectFile);
      } catch (err) {
        notas.push(`The QGIS project ${projectFile.name} could not be read (${readableError(err)}); layers are shown without it.`);
      }
    }
    for (const [i, file] of files.entries()) {
      setBusy(files.length > 1 ? `Reading ${file.name} (${i + 1} of ${files.length})…` : `Reading ${file.name}…`);
      try {
        const res = await importGeoPackage(await file.arrayBuffer(), {
          project,
          fileName: file.name,
          siblings: project ? files.filter((f) => f !== file).map((f) => f.name) : [],
        });
        if (!res.layers.length) {
          const detalle = res.warnings.length ? ` (${compactWarnings(res.warnings)})` : '';
          fallidos.push({ name: file.name, reason: `it has no usable feature layers${detalle}` });
          continue;
        }
        // El original se guarda aparte: es donde se escriben las ediciones.
        const sourceKey = `gpkg-src-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
        for (const l of res.layers) Object.assign(l, { sourceKey, sourceFile: file.name });
        // Con un proyecto común las capas esperan a estar todas: su orden y sus
        // grupos cruzan de un archivo a otro. Sin él, cada archivo entra ya.
        if (!(project && files.length > 1)) store.addImportedLayers(res.layers);
        hechos.push({ file, res });
        try {
          await rememberImportedFile({ id: sourceKey, role: ROLE_GPKG, file });
        } catch (err) {
          notas.push(
            `${file.name} is imported, but its original could not be stored on this device (${err.message}). If you edit its layers, they will be saved to a new file without the QGIS style.`,
          );
        }
      } catch (err) {
        console.warn('[importar]', file.name, err);
        fallidos.push({ name: file.name, reason: readableError(err) });
      }
    }
    if (project && files.length > 1) store.addImportedLayers(inProjectOrder(hechos.map((h) => h.res)));
  } finally {
    setBusy(null);
  }
  say(...geoPackageSummary(hechos, fallidos, notas, project));
}

/** Las capas de varios archivos en el orden del proyecto; lo que no usa, al final. */
function inProjectOrder(results) {
  return results
    .flatMap((res) =>
      res.layers.map((layer, i) => ({ layer, at: (res.matches && res.matches.order[i]) ?? Infinity })),
    )
    .sort((a, b) => (a.at === b.at ? 0 : a.at - b.at))
    .map((x) => x.layer);
}

/** El aviso de lo importado: `[texto, variante]`. */
function geoPackageSummary(hechos, fallidos, notas, project) {
  const varios = hechos.length + fallidos.length > 1;
  const malos = fallidos.map((f) => `${f.name}: ${f.reason}`).join('; ');
  if (!hechos.length) {
    return [[`Could not import ${malos}.`, ...notas].join(' '), 'warn'];
  }
  const layers = hechos.flatMap((h) => h.res.layers);
  const total = layers.reduce((n, l) => n + l.geojson.features.length, 0);
  const styled = layers.filter((l) => l.style).length;
  const apagadas = layers.filter((l) => l.visible === false).length;
  const off = apagadas ? ` (${apagadas} layer(s) off, as in QGIS)` : '';
  const conProyecto = hechos.filter((h) => h.res.project);

  const parts = [];
  if (varios) {
    parts.push(
      `${hechos.length} of ${hechos.length + fallidos.length} GeoPackages imported: ` +
        `${hechos.map((h) => `${h.file.name} (${h.res.layers.length})`).join(', ')}.`,
    );
  }
  if (malos) parts.push(`Not imported — ${malos}.`);
  parts.push(`${layers.length} layer(s), ${total} feature(s).`);
  parts.push(styled ? `${styled} with QGIS symbology applied.` : 'No QGIS styles: the default style is used.');
  if (conProyecto.length) {
    const nombres = [...new Set(conProyecto.map((h) => `“${h.res.project.label}”`))].join(', ');
    parts.push(`Order, groups and visibility from the QGIS project ${nombres}${off}.`);
  } else {
    parts.push(
      'The GeoPackage does not record which layers were on in QGIS: choose the .qgz together with the .gpkg to bring order, groups and visibility.',
    );
  }

  const avisos = [...notas];
  for (const h of hechos) avisos.push(...h.res.warnings.map((w) => (varios ? `${h.file.name}: ${w}` : w)));
  if (project && varios) {
    // Lo que falta en un archivo y está en otro de los elegidos no falta.
    const usadas = new Set(hechos.flatMap((h) => (h.res.matches ? h.res.matches.ids : [])));
    const fuera = new Map();
    for (const h of hechos) {
      for (const o of h.res.matches ? h.res.matches.outside : []) if (!usadas.has(o.id)) fuera.set(o.id, o.name);
    }
    if (fuera.size) {
      const lista = [...fuera.values()];
      avisos.push(
        `${lista.length} layer(s) of the QGIS project are not in these GeoPackages and were not imported: ${lista.slice(0, 6).join(', ')}${lista.length > 6 ? ', …' : ''}.`,
      );
    }
  }
  if (avisos.length) parts.push(compactWarnings(avisos));
  return [parts.join(' '), avisos.length || malos ? 'warn' : 'info'];
}

/** Importaciones en fila: elegir más archivos mientras se leen otros no las mezcla. */
let importQueue = Promise.resolve();

/** Lo elegido en Import ▸ Choose files…: se reparte por contenido y se abre todo. */
function importFiles(files) {
  importQueue = importQueue.then(async () => {
    // Un solo aviso al final: cada `showBanner` borra el anterior, y con él se
    // perdía el motivo del archivo que falló.
    const avisos = [];
    const say = (text, variant = 'warn') => avisos.push({ text, variant });
    try {
      setBusy(files.length > 1 ? `Checking ${files.length} files…` : `Checking ${files[0].name}…`);
      const { gpkgs, projects, maps, rejected } = await sortImportFiles(files);
      setBusy(null);
      for (const r of rejected) say(`Could not import ${r.name}: ${r.reason}.`);
      if (gpkgs.length) await doImportGeoPackages(gpkgs, projects[0] || null, say);
      else if (projects.length) await doApplyQgisProject(projects[0], say);
      if (projects.length > 1) {
        say(`Only one QGIS project is used at a time: ${projects[0].name}. Choose the others separately.`);
      }
      for (const f of maps) await doOpenTiles(f, say);
    } catch (err) {
      console.error('[importar]', err);
      say(`The import stopped: ${readableError(err)}.`);
    } finally {
      setBusy(null);
    }
    if (avisos.length) {
      showBanner(avisos.map((a) => a.text).join(' '), avisos.some((a) => a.variant !== 'info') ? 'warn' : 'info');
    }
  });
  return importQueue;
}

/** Un .qgz elegido solo: se aplica a lo ya importado de sus GeoPackages. */
async function doApplyQgisProject(file, say = showBanner) {
  setBusy(`Reading ${file.name}…`);
  try {
    const project = await readQgisProjectFile(file);
    const { applyProjectToImported } = await import('./gpkg/index.js');
    const { updates, outside, warnings } = applyProjectToImported(project, store.getState().imported);
    if (!updates.length) {
      say(
        `None of the imported layers belongs to ${file.name}. Choose the .gpkg and the .qgz together in the same dialog.`,
        'warn',
      );
      return;
    }
    store.applyImportedUpdates(updates);
    const parts = [`QGIS project applied to ${updates.length} layer(s): names, styles, order, groups and visibility.`];
    if (outside.length) {
      parts.push(`${outside.length} project layer(s) are not among the imported ones: ${outside.slice(0, 5).join(', ')}${outside.length > 5 ? ', …' : ''}.`);
    }
    if (warnings.length) parts.push(compactWarnings(warnings));
    say(parts.join(' '), warnings.length ? 'warn' : 'info');
  } catch (err) {
    say(`Could not read the QGIS project: ${readableError(err)}`);
  } finally {
    setBusy(null);
  }
}

/* ---------- barra de herramientas y estado ---------- */

/**
 * Botones que crean o mueven geometría, y que el relieve 3D deshabilita.
 * Línea, Polígono y Edit Nodes quedan fuera: esos tres sí se ofrecen con el
 * relieve puesto, avisando de la pérdida de precisión en vez de bloquearlos.
 * Ver `DRAWING_TOOLS_3D_OK` en store.js.
 */
const GEOMETRY_TOOL_BUTTONS = ['t-hole', 't-measure', 't-cpoint', 't-cut', 't-reshape', 't-profile'];

/**
 * Qué herramientas hay detrás de cada botón de grupo (Create, Topology), para
 * que el botón se marque activo aunque el menú volante esté cerrado: sin
 * esto, elegir Dip y cerrar el menú dejaría la barra sin decir con qué se
 * está dibujando.
 */
const TOOL_GROUPS = {
  create: {
    toggle: 'tg-create',
    flyout: 'flyout-create',
    tools: new Set(['line', 'polygon', 'measure', 'control-point']),
  },
  topology: {
    toggle: 'tg-topology',
    flyout: 'flyout-topology',
    tools: new Set(['vertices', 'hole', 'cut', 'reshape']),
  },
};

const LAYER_TOOL_TITLE =
  'Not available for this layer. Press Done in the layer bar to go back to the drawing.';

/** Botón de cada herramienta que una capa importada puede no admitir. */
const LAYER_TOOL_BUTTONS = [
  ['t-line', 'line'],
  ['t-poly', 'polygon'],
  ['t-hole', 'hole'],
  ['t-cut', 'cut'],
  ['t-reshape', 'reshape'],
  ['t-profile', 'profile'],
  ['t-measure', 'measure'],
  ['t-cpoint', 'control-point'],
];

const TERRAIN_BLOCKED_TITLE =
  'Not available while 3D terrain is on: on tilted ground the point you touch is not the point on the map';

const TERRAIN_LOW_PRECISION_WARNING =
  '3D terrain is on: the point you tap may not match the actual point on the ground, so quality here is not the best. Shift + drag tilts and rotates the view, the arrow keys pan it, and the wheel zooms — all without leaving the tool.';

/**
 * Ayuda original de cada botón, capturada del HTML la primera vez. Hace falta
 * para poder devolverla al apagar el relieve, en vez de dejar el mensaje del
 * bloqueo puesto para siempre.
 */
const defaultTitles = new Map();
function defaultTitle(id) {
  if (!defaultTitles.has(id)) defaultTitles.set(id, $(id).title);
  return defaultTitles.get(id);
}

function renderToolbar() {
  const s = store.getState();
  const hasDraft = !!s.draft && s.draft.coords.length > 0;
  for (const [id, tool] of [
    ['t-nav', 'navigate'],
    ['t-line', 'line'],
    ['t-poly', 'polygon'],
    ['t-hole', 'hole'],
    ['t-select', 'select'],
    ['t-vertices', 'vertices'],
    ['t-cut', 'cut'],
    ['t-reshape', 'reshape'],
    ['t-profile', 'profile'],
    ['t-measure', 'measure'],
    ['t-cpoint', 'control-point'],
  ]) {
    $(id).classList.toggle('active', s.tool === tool);
  }
  $('t-snap').classList.toggle('active', s.snapEnabled);
  $('t-trace').classList.toggle('active', s.traceEnabled);
  $('t-3d').classList.toggle('active', s.terrain3d);

  /*
   * El botón de grupo se enciende SOLO si la herramienta activa vive dentro.
   *
   * Snap y Follow trace no cuentan aunque estén encendidos: son ajustes que
   * acompañan al dibujo, no una herramienta elegida, y teñirlos de verde
   * dejaba Topology marcado de forma permanente —Snap suele quedarse puesto
   * toda la jornada—, que es justo lo contrario de lo que el resalte tiene
   * que decir: en qué modo está el puntero ahora mismo.
   */
  for (const grupo of Object.values(TOOL_GROUPS)) {
    $(grupo.toggle).classList.toggle('active', grupo.tools.has(s.tool));
  }

  /*
   * Con el relieve puesto, las herramientas que dependen de tocar con
   * exactitud algo que ya existe se apagan en vez de fallar en silencio.
   * Línea y Polígono no están en la lista: esos dos sí se ofrecen, avisando
   * de que la precisión baja.
   */
  // Editando una capa importada, solo las herramientas de su geometría.
  const deLaCapa = s.layerEdit ? store.layerEditTools() : null;
  for (const [id, tool] of LAYER_TOOL_BUTTONS) {
    const btn = $(id);
    const original = defaultTitle(id);
    const bloqueado = !!deLaCapa && !deLaCapa.has(tool);
    const porRelieve = s.terrain3d && GEOMETRY_TOOL_BUTTONS.includes(id);
    btn.disabled = bloqueado || porRelieve;
    btn.title = bloqueado ? LAYER_TOOL_TITLE : porRelieve ? TERRAIN_BLOCKED_TITLE : original;
  }

  // Unir exige dos o más elementos del mismo tipo de geometría.
  const sel = store.selectedFeatures();
  const kinds = new Set(sel.map((f) => f.geometry.type));
  $('t-merge').disabled = s.terrain3d || sel.length < 2 || kinds.size > 1;

  // La topología trabaja sobre la selección, o sobre todo si no hay ninguna.
  const alcance = sel.length || store.workingFeatures().length;
  $('t-topo').disabled = s.terrain3d || alcance < 2;
  $('t-topo').title = s.terrain3d
    ? TERRAIN_BLOCKED_TITLE
    : sel.length
      ? `Make the ${sel.length} selected features share vertices`
      : 'Make all adjacent features share vertices';

  /*
   * El deshacer de la barra —que solo retiraba el último VÉRTICE del trazo en
   * curso— se quitó por redundante con el de la esquina («ya está»), que
   * deshace la última operación sobre el dibujo. El atajo `undo-vertex` sigue
   * vivo para quien lo usaba desde el teclado.
   */
  $('btn-undo').disabled = !store.canUndo();
  $('btn-redo').disabled = !store.canRedo();
  // Digitize, en su fase de ajuste, no tiene nada que guardar hasta el primer
  // arrastre soltado: Done apagado explica por qué no basta con las dos
  // puntas de la traza, sin necesidad de tocarlo y que no pase nada.
  const digitizeSinLectura = s.draft && s.draft.kind === 'digitize-dip' && !s.draft.reading;
  $('t-finish').disabled = !hasDraft || digitizeSinLectura;
  $('t-finish').title = digitizeSinLectura ? 'Drag to set the dip first' : 'Finish feature';
  $('t-cancel').disabled = !hasDraft;
  $('t-delete').disabled = s.selection.length === 0;
  $('t-delete').title = `Delete ${s.selection.length} selected feature(s)`;
  $('btn-export').disabled = s.features.length === 0;

  /*
   * Deshacer y Rehacer se quedan siempre a la vista —son del documento
   * entero, no de lo que se esté mirando ahora— pero Hecho, Cancelar y
   * Borrar solo dicen algo cuando hay a qué aplicarlos: un elemento a medio
   * trazar (línea, polígono, medida o perfil) para los dos primeros, una
   * selección para Borrar —«hay features guardadas en alguna parte» se
   * cumple casi siempre con el proyecto autoguardado en localStorage, así
   * que Borrar quedaba a la vista todo el rato igual que Deshacer y
   * Rehacer, y eso es justo lo que este botón no debía hacer. Se esconden y
   * no solo se apagan, y el separador que los antecede se va con ellos para
   * no dejar una rayita suelta entre Rehacer y el siguiente botón visible.
   */
  /*
   * La línea de Reshape abierta se anuncia con su propia barra, en el sitio de
   * la de la capa: mientras está abierta los toques agregan nodos en vez de
   * seleccionar, y tiene que verse. Tapar la otra evita además dos Listo y dos
   * Descartar que significan cosas distintas.
   */
  const reshapeAbierto = hasDraft && s.draft.kind === 'reshape';
  $('reshape-bar').classList.toggle('hidden', !reshapeAbierto);
  $('layer-edit-bar').classList.toggle('behind', reshapeAbierto);
  if (reshapeAbierto) {
    $('reshape-count').textContent = `${s.draft.coords.length} node(s) · keep adding taps or strokes`;
    $('reshape-done').disabled = s.draft.coords.length < 2;
  }

  $('sep-draft').classList.toggle('hidden', !hasDraft);
  $('t-finish').classList.toggle('hidden', !hasDraft);
  $('t-cancel').classList.toggle('hidden', !hasDraft);
  const haySeleccion = s.selection.length > 0;
  $('sep-delete').classList.toggle('hidden', !haySeleccion);
  $('t-delete').classList.toggle('hidden', !haySeleccion);

  /*
   * Snap y Follow trace, a la vista con cualquier herramienta que trace, desde
   * que se elige: hay que poder decidirlos antes del primer punto, y en una
   * tablet no hay otra forma de cambiarlos.
   */
  const editandoFeature = ['line', 'polygon', 'hole', 'cut', 'reshape'].includes(s.tool);
  $('sep-snap').classList.toggle('hidden', !editandoFeature);
  $('t-snap').classList.toggle('hidden', !editandoFeature);
  $('t-trace').classList.toggle('hidden', !editandoFeature);
}

function renderStatus() {
  const s = store.getState();
  const n = s.draft ? s.draft.coords.length : 0;
  const total = store.workingFeatures().length;
  $('status-count').textContent = `${total} feature${total === 1 ? '' : 's'}`;
  if (s.terrain3d && s.tool === 'navigate') {
    $('status-text').textContent =
      '3D terrain on — two fingers or the right button tilt the view; Line and Polygon can draw here too (lower quality)';
  } else if (s.tool === 'navigate') {
    $('status-text').textContent = 'Navigation mode — pick Line or Polygon to draw';
  } else if (s.tool === 'profile') {
    $('status-text').textContent =
      n > 0
        ? `Profile line with ${n} vertices · close it to read the terrain along it`
        : 'Draw the line to profile · press and hold for freehand, double tap to close';
  } else if (s.tool === 'measure') {
    const superficie = STRUCTURE_TYPE_BY_ID.get(s.measureType);
    const que = superficie ? superficie.label.toLowerCase() : 'surface';
    if (s.measureMethod === 'manual') {
      $('status-text').textContent =
        s.measurePlace === 'tap'
          ? `Tap where you measured the ${que} · its strike and dip are asked right after`
          : s.measurePlace === 'gps'
            ? 'Waiting for a GPS position…'
            : `Choose where the ${que} goes: Tap on the map or your GPS position`;
    } else if (s.measureMethod === 'three-point') {
      $('status-text').textContent =
        n === 0
          ? `Tap three points on the same ${que}, spread as widely as the outcrop allows`
          : `${n} of 3 points · spread them out: a short or collinear base gives a worthless dip`;
    } else if (s.measureMethod === 'device') {
      const r = s.deviceReading;
      if (!r) {
        $('status-text').textContent = `Requesting sensor access… hold the phone flat against the ${que}`;
      } else if (!r.ready) {
        // El mismo consejo que da el panel de la brújula: si la barra de
        // estado dijera «sostén el teléfono contra la roca» mientras el panel
        // pide nivelarlo para encontrar el norte, se estarían contradiciendo.
        $('status-text').textContent = compassHint(r);
      } else {
        $('status-text').textContent =
          `${formatStrikeDip(r.strike, r.dip)} ±${round1(r.strikeSd)}°/±${round1(r.dipSd)}° · press Add measurement in the compass panel to record it at your GPS position`;
      }
    } else if (s.measureMethod === 'digitize') {
      const adjusting = s.draft && s.draft.kind === 'digitize-dip' ? s.draft : null;
      if (!adjusting) {
        $('status-text').textContent = `Drag along the ${que}'s strike trace on the map`;
      } else if (!adjusting.reading) {
        // La traza de rumbo ya está puesta y el mapa enseña el palito
        // vertical de guía: falta decir que hay que arrastrar para
        // convertirlo en una lectura de verdad.
        $('status-text').textContent =
          'Drag to one side to set the dip direction and magnitude · release to freeze it, drag again to refine';
      } else {
        $('status-text').textContent =
          `${formatStrikeDip(adjusting.strike, adjusting.reading.dip)} frozen · drag again to adjust, or press Done to save it`;
      }
    } else {
      $('status-text').textContent =
        n > 0
          ? `${n} nodes along the trace · close it to fit the plane`
          : `Draw along the trace of the ${que} · every node is sampled on the DEM`;
    }
  } else if (s.tool === 'control-point' && s.layerEdit) {
    $('status-text').textContent = 'Tap where the new point goes · its attributes open right after';
  } else if (s.tool === 'control-point') {
    $('status-text').textContent = s.pendingControlPoint
      ? 'Fill in the point and press Save · tap the map again to move it · date and time are stamped for you'
      : 'Choose where the point goes: tap the map, or use your GPS position';
  } else if (s.tool === 'select') {
    // El arrastre es el lazo, no el desplazamiento: decirlo al revés mandaba a
    // la gente a buscar una herramienta de selección múltiple que ya tenía.
    const gesto = s.selectMode === 'rect' ? 'drag a rectangle' : 'draw a lasso';
    $('status-text').textContent = s.addingToSelection
      ? `Adding to the selection · ${s.selection.length} selected · lift your finger to finish`
      : s.selection.length
      ? `${s.selection.length} selected · ${gesto} or hold a finger (or Shift) and tap to add · right-click opens the menu`
      : `Tap a feature to select it · ${gesto} around several · touching them is enough`;
  } else if (s.tool === 'vertices') {
    const base =
      s.vertexMode === 'add'
        ? 'Add mode · tap an edge to insert a vertex, drag to place it'
        : s.vertexMode === 'delete'
          ? 'Delete mode · tap a vertex to remove it'
          : 'Drag a vertex to move it · a midpoint to insert · double tap to delete';
    // El clic derecho se anuncia aquí igual que en Elegir: es la puerta al
    // menú de propiedades sin soltar la herramienta, y sin decirlo no se
    // descubre.
    const conMenu = `${base} · right-click opens the menu`;
    $('status-text').textContent = s.topoEdit
      ? `${conMenu} · topological editing on: magenta ones move together`
      : conMenu;
  } else if (s.tool === 'thickness') {
    $('status-text').textContent = s.thicknessFrom
      ? `Tap the other surface of the unit · it snaps perpendicular to strike · thickness normal to ${formatStrikeDip(s.thicknessFrom.strike, s.thicknessFrom.dip)}`
      : 'Pick a strike and dip measurement first';
  } else if (s.tool === 'hole') {
    /*
     * Se dice a QUÉ va a afectar antes de dibujarlo, no después. Con una
     * selección es a ella; sin selección, al único polígono que contenga el
     * área — y si acaban solapando varios, la operación se detiene y lo pide.
     */
    $('status-text').textContent =
      n > 0
        ? `Hole outline with ${n} vertices · close it to remove that area`
        : s.selection.length
          ? `Draw the area to remove from the ${s.selection.length} selected polygon(s)`
          : 'Draw the area to remove · it comes out of the polygon it falls inside';
  } else if (s.tool === 'reshape') {
    $('status-text').textContent = !s.selection.length
      ? 'Tap the feature to reshape, then draw the new stretch of its outline'
      : n > 0
        ? `Reshape line still open · ${n} nodes · Done applies it`
        : `Draw the new outline of the ${s.selection.length} selected feature(s), with taps, strokes or both · then Done`;
  } else if (s.tool === 'cut') {
    if (s.cutSource === 'feature') {
      $('status-text').textContent = s.selection.length
        ? `Tap the feature to use as the blade · it will only cut the ${s.selection.length} selected`
        : 'Tap the feature to use as the blade · it will cut everything it crosses';
    } else {
      $('status-text').textContent =
        n > 0
          ? `Split line with ${n} vertices · close it to apply the split`
          : (s.selection.length
              ? `Draw the split line · it will only affect the ${s.selection.length} selected features`
              : 'Draw the split line · it will affect everything it crosses');
    }
  } else if (s.extendFrom) {
    // El primer clic decide por qué extremo se sigue, así que eso es lo único
    // que hay que decir aquí.
    $('status-text').textContent =
      'Continuing the selected line — click near the end you want to carry on from (both are marked)';
  } else if (s.traceEnabled) {
    $('status-text').textContent =
      n > 0
        ? `${n} vertices · Trace on: tap another feature and the stroke will follow its edge`
        : 'Trace on · tap an existing feature to start following its edge';
  } else if (n > 0) {
    $('status-text').textContent = s.terrain3d
      ? `${n} vertex${n === 1 ? '' : 'es'} · 3D terrain on, quality here is not the best · tap to add, press and hold for freehand, double tap to close`
      : `${n} vertex${n === 1 ? '' : 'es'} · tap to add, press and hold for freehand, double tap to close`;
  } else {
    $('status-text').textContent = s.terrain3d
      ? 'Tap for the first vertex · 3D terrain on, quality here is not the best · press and hold for freehand'
      : 'Tap for the first vertex · press and hold for freehand';
  }
}

/**
 * Rumbo y manteo del método Digitize, en vivo mientras dura un arrastre y
 * congelados mientras no lo hay. `mapView.js` llama esto en cada fotograma
 * de un arrastre —escribir en el store ahí dispararía a todos los
 * suscriptores por cada píxel— y también, una sola vez, al soltar, al abrir
 * la fase de ajuste o al abortar un arrastre a medio camino.
 *
 * Dos fases, con `geo.phase` distinguiéndolas: `'strike'` mientras se dibuja
 * la traza de rumbo arrastrando —solo hay rumbo, así que solo se actualiza la
 * barra de estado— y la fase del manteo (`phase` ausente), donde además se
 * enciende el número grande.
 *
 * `geo` es `null` cuando no hay ningún número que afirmar todavía —la traza
 * de rumbo puesta pero ni un arrastre soltado— y entonces solo manda
 * `renderStatus()`, que es quien explica en la barra de estado que hay que
 * arrastrar. Con `geo`, además del texto se enciende el número grande: es lo
 * único que se puede leer de un vistazo con el dedo tapando media pantalla.
 */
export function renderDigitizePreview(geo) {
  if (!geo) {
    hideDigitizeReadout();
    renderStatus();
    return;
  }
  // Dibujando la traza de rumbo con el arrastre: todavía no hay manteo que
  // mostrar, así que no se enciende el número grande —eso es cosa de la
  // segunda fase— y la barra de estado dice nada más el rumbo en vivo.
  if (geo.phase === 'strike') {
    $('status-text').textContent = `Strike ${String(Math.round(geo.strike)).padStart(3, '0')}° · release to set it`;
    hideDigitizeReadout();
    return;
  }
  $('status-text').textContent = geo.live
    ? `${formatStrikeDip(geo.strike, geo.dip)} · release to freeze it`
    : `${formatStrikeDip(geo.strike, geo.dip)} frozen · drag again to adjust, or press Done to save it`;
  showDigitizeReadout(geo);
}

/**
 * El número grande del manteo mientras se ajusta con Digitize: vive fuera de
 * la barra de estado, que un dedo arrastrando tapa justo en esa esquina.
 * `live` distingue el arrastre en curso —fondo activo— de una lectura ya
 * congelada a la espera de Done o de un nuevo arrastre.
 */
function showDigitizeReadout(geo) {
  const el = $('digitize-readout');
  el.classList.remove('hidden');
  el.classList.toggle('live', !!geo.live);
  $('digitize-readout-value').textContent = `${Math.round(geo.dip)}°`;
  $('digitize-readout-sub').textContent = `${formatStrikeDip(geo.strike, geo.dip)} · dips ${quadrant(geo.dipAzimuth)}`;
}

function hideDigitizeReadout() {
  $('digitize-readout').classList.add('hidden');
}

/* ---------- cableado ---------- */

/**
 * Controles de Ajustes que reflejan estado del store. Se declaran una vez para
 * poder repintarlos en bloque cuando el estado cambia sin pasar por ellos —al
 * abrir un proyecto, por ejemplo.
 */
const SETTING_INPUTS = [
  { key: 'fingerDraw', id: 'opt-finger', kind: 'check' },
  { key: 'smoothing', id: 'opt-smooth', kind: 'check' },
  { key: 'topoEdit', id: 'opt-topo', kind: 'check' },
  { key: 'tolerance', id: 'opt-tol', out: 'tol-value', fmt: (v) => `${v.toFixed(1)} px` },
  { key: 'snapTolerance', id: 'opt-snap-tol', out: 'snap-tol-value', fmt: (v) => `${v} px` },
  { key: 'traceTolerance', id: 'opt-trace-tol', out: 'trace-tol-value', fmt: (v) => `${v} px` },
  // La tolerancia topológica tiene dos controles (deslizador y número) que se
  // sincronizan en syncTopoTolerance; aquí solo se refresca su valor.
  { key: 'topoTolerance', id: 'opt-topo-tol' },
  { key: 'topoTolerance', id: 'opt-topo-tol-num' },
  { key: 'terrain3d', id: 'opt-terrain', kind: 'check' },
  {
    key: 'terrainExaggeration',
    id: 'opt-terrain-exag',
    out: 'terrain-exag-value',
    fmt: (v) => `${v.toFixed(1)}×`,
  },
  { key: 'opentopoDem', id: 'opt-opentopo-dem' },
  { key: 'opentopoKey', id: 'opt-opentopo-key' },
  {
    key: 'profileSamples',
    id: 'opt-profile-samples',
    out: 'profile-samples-value',
    fmt: (v) => String(v),
  },
];

/** Ajustes que se ven en un grupo de radios y no en un control con valor. */
const RADIO_SETTING_KEYS = ['freehandMode', 'cutSource', 'profileSource', 'selectMode'];

function syncSettingsUI() {
  const s = store.getState();
  for (const item of SETTING_INPUTS) {
    const el = $(item.id);
    if (!el) continue;
    if (item.kind === 'check') {
      el.checked = !!s[item.key];
      continue;
    }
    // No se pisa un deslizador que el usuario está arrastrando.
    if (document.activeElement === el) continue;
    el.value = String(s[item.key]);
    if (item.out) $(item.out).textContent = item.fmt(s[item.key]);
  }
  $(s.freehandMode === 'drag' ? 'fh-drag' : 'fh-hold').checked = true;
  $(s.cutSource === 'feature' ? 'cut-feature' : 'cut-draw').checked = true;
  $(s.selectMode === 'rect' ? 'sel-rect' : 'sel-lasso').checked = true;
  // La tercera opción solo existe si hay un DEM propio cargado: ofrecerla
  // vacía sería un botón que no hace nada.
  const propio = !!s.demSet;
  $('dem-imported-row').hidden = !propio;
  $('dem-imported-sub').hidden = !propio;
  if (propio) {
    const sam = demSamplerFor(s.demSet);
    $('dem-imported-label').textContent = `${sam.label} (~${Math.round(sam.nominal)} m)`;
  }
  const elegida =
    s.profileSource === 'imported' && propio
      ? 'dem-imported'
      : s.profileSource === 'opentopo'
        ? 'dem-opentopo'
        : 'dem-terrarium';
  $(elegida).checked = true;
}

export function initUI() {
  wireSliders();
  wireLayerPanelDrag();
  $('t-nav').addEventListener('click', () => store.setTool('navigate'));
  $('t-line').addEventListener('click', () => store.setTool('line'));
  $('t-poly').addEventListener('click', () => store.setTool('polygon'));
  $('t-snap').addEventListener('click', () => store.setSnapEnabled(!store.getState().snapEnabled));
  $('t-trace').addEventListener('click', () =>
    store.setTraceEnabled(!store.getState().traceEnabled),
  );
  $('t-finish').addEventListener('click', () => store.finishDraft());
  $('t-cancel').addEventListener('click', () => store.cancelDraft());
  $('reshape-undo').addEventListener('click', () => store.undoReshapeStretch());
  $('reshape-discard').addEventListener('click', () => store.cancelDraft());
  $('reshape-done').addEventListener('click', () => store.finishDraft());
  $('t-select').addEventListener('click', () => store.setTool('select'));
  $('t-vertices').addEventListener('click', () => store.setTool('vertices'));
  $('t-cut').addEventListener('click', () => store.setTool('cut'));
  $('t-hole').addEventListener('click', () => pickTool('hole'));
  $('t-reshape').addEventListener('click', () => store.setTool('reshape'));
  $('t-profile').addEventListener('click', () => store.setTool('profile'));
  $('t-measure').addEventListener('click', () => store.setTool('measure'));
  $('t-cpoint').addEventListener('click', () => pickTool('control-point'));
  $('t-3d').addEventListener('click', () => {
    const encender = !store.getState().terrain3d;
    store.setTerrain3d(encender);
    /*
     * Se lee el estado DE VUELTA en vez de dar por hecho que se aplicó: si el
     * dispositivo no puede con el terreno, `applyTerrain` lo revierte y deja su
     * propio aviso. Anunciar aquí "modo de visualización" a ciegas pisaría ese
     * mensaje y dejaría al usuario creyendo que el 3D está puesto cuando no lo
     * está — y sin entender por qué no puede dibujar... o por qué sí puede.
     */
    if (store.getState().terrain3d !== encender) return;
    showBanner(
      encender
        ? 'The drawing is draped over the relief, and Line and Polygon still draw on it — the rest of the tools need plan view, where a tap lands exactly on what it touches. Off the cached tiles the ground renders flat, and on an older tablet this costs noticeably more to render.'
        : 'Back to plan view: every tool is available again.',
      'info',
    );
  });
  $('t-merge').addEventListener('click', runMerge);
  // El botón abre el desplegable en vez de aplicar a ciegas: el umbral es el
  // parámetro que decide el resultado y tiene que verse antes de tocarlo.
  $('t-topo').addEventListener('click', () => {
    if (!$('topo-menu').classList.contains('hidden')) closeOverlays();
    else openTopoMenu();
  });
  $('btn-close-topo').addEventListener('click', () => $('topo-menu').classList.add('hidden'));
  wireDipDialog();
  $('btn-close-device').addEventListener('click', () => store.setMeasureMethod('manual'));
  $('btn-device-done').addEventListener('click', commitDeviceReading);
  // La prueba de calibración, a mano desde el mismo panel en que se mide: el
  // consejo de la lectura lleva aquí cuando la brújula falla (ver `compassHint`).
  $('btn-device-check-compass').addEventListener('click', () => openCompassCheck({ onClose: renderDevicePanel }));
  $('device-true-north').addEventListener('change', (e) => {
    setTrueNorth(e.target.checked);
    window.dispatchEvent(new Event('fielddraw:truenorth'));
  });
  window.addEventListener('fielddraw:truenorth', renderDevicePanel);
  $('btn-close-selection-picker').addEventListener('click', () => {
    const sel = store.getState().selection;
    if (sel.length >= 2) pickerDismissedFor = selectionKey(sel);
    // Cerrar la lista mientras se edita uno de ella deja ese seleccionado y su
    // ficha abierta: solo se va la lista.
    pickerGroup = null;
    pickerCurrent = null;
    renderSelectionPicker();
  });
  const pasoEnLista = (delta) => {
    if (!pickerGroup || !pickerGroup.length) return;
    const i = pickerGroup.indexOf(pickerCurrent);
    const id = pickerGroup[(i + delta + pickerGroup.length) % pickerGroup.length];
    const f = store.getState().features.find((x) => x.properties.id === id);
    if (f) pickFromList(f);
  };
  $('btn-picker-prev').addEventListener('click', () => pasoEnLista(-1));
  $('btn-picker-next').addEventListener('click', () => pasoEnLista(1));
  $('btn-picker-select-all').addEventListener('click', () => {
    if (!pickerGroup) return;
    const grupo = pickerGroup.slice();
    closePropsMenu();
    store.setSelection(grupo);
  });
  $('device-compass').addEventListener('click', toggleDeviceHold);
  $('device-compass').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleDeviceHold();
    }
  });
  $('btn-close-gps-required').addEventListener('click', closeOverlays);
  $('btn-gps-required-enable').addEventListener('click', () => {
    if (mapBridge) mapBridge.locateMe();
    closeOverlays();
  });
  $('topo-apply').addEventListener('click', () => {
    closeOverlays();
    runTopology();
  });
  $('topo-menu-range').addEventListener('input', (e) =>
    syncTopoTolerance(e.target.value, 'topo-menu-range'),
  );
  $('topo-menu-num').addEventListener('input', (e) =>
    syncTopoTolerance(e.target.value, 'topo-menu-num'),
  );
  $('opt-topo-tol-num').addEventListener('input', (e) =>
    syncTopoTolerance(e.target.value, 'opt-topo-tol-num'),
  );

  $('btn-strabo').addEventListener('click', () => togglePanel('strabo-panel'));
  $('btn-close-strabo').addEventListener('click', () =>
    $('strabo-panel').classList.remove('open'),
  );
  // Visible y activo solo con selección (ver `renderToolbar()`), así que
  // aquí ya no hace falta el «si no hay nada elegido, borra lo último».
  $('t-delete').addEventListener('click', () => store.deleteSelected());

  $('btn-layers').addEventListener('click', () => togglePanel('layer-panel'));
  $('btn-close-layers').addEventListener('click', () => $('layer-panel').classList.remove('open'));
  $('btn-units').addEventListener('click', () => togglePanel('units-panel'));
  $('btn-samples').addEventListener('click', () => {
    togglePanel('samples-panel');
    renderSamplesPanel();
  });
  $('btn-close-samples').addEventListener('click', () => $('samples-panel').classList.remove('open'));
  $('samples-filter').addEventListener('input', () => renderSamplesPanel());
  $('btn-close-units').addEventListener('click', () => $('units-panel').classList.remove('open'));
  $('btn-symbology').addEventListener('click', () => togglePanel('symbology-panel'));
  $('btn-close-symbology').addEventListener('click', () =>
    $('symbology-panel').classList.remove('open'),
  );
  $('btn-reset-symbology').addEventListener('click', () => {
    store.resetOrnaments();
    showBanner('Line symbology reset to defaults.', 'info');
  });
  wireImportControls();

  $('btn-project').addEventListener('click', () => togglePanel('project-menu'));
  $('btn-close-project').addEventListener('click', () => $('project-menu').classList.add('hidden'));
  // El nombre del proyecto se recuerda entre aperturas: se repone al arrancar y
  // se guarda al teclearlo, al abrir un proyecto y al empezar uno nuevo.
  $('project-name').value = loadSavedProjectName();
  $('project-name').addEventListener('input', () => {
    saveProjectName($('project-name').value);
    markProjectChanged();
  });
  $('btn-save-project').addEventListener('click', doSaveProject);
  $('btn-save-package').addEventListener('click', doSaveProjectPackage);
  renderPackageButton();
  initBackupUI();
  store.subscribe(() => {
    if (store.changed('tileSets') || store.changed('demSet') || store.changed('imported')) renderPackageButton();
    if (PROJECT_KEYS.some((k) => store.changed(k))) projectDirty = true;
  });
  /*
   * Cerrar la pestaña o la app con cambios sin archivo. El navegador solo deja
   * mostrar su propio aviso genérico; en iOS no llega nunca, y por eso el
   * autoguardado sigue existiendo.
   */
  addEventListener('beforeunload', (e) => {
    if (!projectNeedsSave() || unloadAllowed) return;
    e.preventDefault();
    e.returnValue = '';
  });
  $('btn-new-project').addEventListener('click', doNewProject);
  $('btn-open-project').addEventListener('click', () => $('file-project').click());
  $('file-project').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = ''; // permite reabrir el mismo archivo
    if (file) doOpenProject(file);
  });
  $('btn-close-props').addEventListener('click', closePropsMenu);
  $('unit-labels').addEventListener('change', (e) => store.setUnitLabels(e.target.checked));

  $('btn-map-image').addEventListener('click', () => {
    openPanel('map-export-menu');
    // El nombre del proyecto es el título que uno querría casi siempre; se
    // propone y se puede cambiar, en vez de dejarlo en blanco.
    const titulo = $('map-export-title');
    if (!titulo.value.trim()) titulo.value = $('project-name').value.trim();
    renderMapExportNote();
  });
  $('btn-close-map-export').addEventListener('click', () => closeOverlays());
  $('btn-map-svg').addEventListener('click', () => doExportMapImage('svg'));
  $('btn-map-png').addEventListener('click', () => doExportMapImage('png'));
  $('btn-map-pdf').addEventListener('click', () => doExportMapImage('pdf'));
  $('btn-map-tif').addEventListener('click', () => doExportMapImage('tif'));
  $('btn-add-unit').addEventListener('click', () => {
    const name = $('new-unit-name').value.trim();
    if (!name) return;
    const unit = store.addUnit({
      name,
      code: $('new-unit-code').value.trim(),
      color: $('new-unit-color').value,
    });
    $('new-unit-name').value = '';
    $('new-unit-code').value = '';
    store.setPolygonType(unit.id);
  });
  $('btn-settings').addEventListener('click', () => togglePanel('settings'));
  $('btn-close-settings').addEventListener('click', () => $('settings').classList.add('hidden'));
  $('btn-export').addEventListener('click', doExportGeoPackage);
  $('btn-export-geojson').addEventListener('click', () =>
    downloadGeoJSON(store.getState().features),
  );
  $('btn-export-cpoints').addEventListener('click', doExportControlPointsCSV);
  $('btn-import').addEventListener('click', () => {
    renderImportMenu();
    togglePanel('import-menu');
  });
  $('btn-close-import').addEventListener('click', () => $('import-menu').classList.add('hidden'));

  $('open-area-menu').addEventListener('click', () => {
    $('import-menu').classList.add('hidden');
    renderAreaMenu();
    openPanel('area-menu');
  });
  $('btn-close-area').addEventListener('click', () => $('area-menu').classList.add('hidden'));
  $('area-basemap').addEventListener('change', () => {
    renderAreaTos();
    renderAreaEstimate();
  });
  $('area-dem-zoom').addEventListener('change', renderAreaEstimate);
  $('area-basemap-zoom').addEventListener('change', renderAreaEstimate);
  $('area-download').addEventListener('click', doDownloadArea);
  $('area-cancel').addEventListener('click', () => {
    if (areaAbort) areaAbort.abort();
  });
  $('import-map').addEventListener('click', () => {
    $('import-menu').classList.add('hidden');
    $('file-gpkg').click();
  });
  $('import-dem').addEventListener('click', () => {
    $('import-menu').classList.add('hidden');
    $('file-dem').click();
  });
  $('file-gpkg').addEventListener('change', (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = ''; // permite reimportar el mismo archivo
    if (!files.length) return;
    importFiles(files);
  });
  $('file-dem').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (file) doImportDem(file);
  });
  $('banner-close').addEventListener('click', () => {
    // Cerrar a mano también apaga los relojes: sin esto, el desvanecimiento
    // programado le quitaba la clase `hidden` que la persona acababa de poner.
    clearTimeout(bannerFadeTimer);
    clearTimeout(bannerHideTimer);
    $('banner').classList.remove('fade-out');
    $('banner').classList.add('hidden');
    runBannerCleanup();
  });

  $('fh-hold').addEventListener('change', () => store.setFreehandMode('hold'));
  $('fh-drag').addEventListener('change', () => store.setFreehandMode('drag'));
  $('opt-finger').addEventListener('change', (e) => store.setFingerDraw(e.target.checked));
  $('opt-smooth').addEventListener('change', (e) => store.setSmoothing(e.target.checked));
  $('opt-tol').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('tol-value').textContent = `${v.toFixed(1)} px`;
    store.setTolerance(v);
  });
  $('opt-topo').addEventListener('change', (e) => store.setTopoEdit(e.target.checked));
  $('cut-draw').addEventListener('change', () => store.setCutSource('draw'));
  $('cut-feature').addEventListener('change', () => store.setCutSource('feature'));
  $('sel-lasso').addEventListener('change', () => store.setSelectMode('lasso'));
  $('sel-rect').addEventListener('change', () => store.setSelectMode('rect'));
  $('opt-snap-tol').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('snap-tol-value').textContent = `${v} px`;
    store.setSnapTolerance(v);
  });
  $('opt-trace-tol').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('trace-tol-value').textContent = `${v} px`;
    store.setTraceTolerance(v);
  });
  $('opt-topo-tol').addEventListener('input', (e) =>
    syncTopoTolerance(e.target.value, 'opt-topo-tol'),
  );
  $('btn-clear').addEventListener('click', () => {
    if (confirm('Delete every drawn feature?')) store.clearFeatures();
  });

  /* ---------- elevación y relieve ---------- */

  const demSelect = $('opt-opentopo-dem');
  for (const d of OPENTOPO_DEMS) {
    const opt = document.createElement('option');
    opt.value = d.id;
    opt.textContent = `${d.label} (~${d.nominal} m)`;
    demSelect.appendChild(opt);
  }
  // Texto y no enlace: abrir el navegador desde una PWA en terreno saca de la
  // app, y la clave se pega igual copiándola desde otro dispositivo. Solo el
  // dominio, no la URL entera: es lo que hace falta para encontrar la
  // página, y una ruta larga sin espacios no tiene dónde partir la línea.
  $('opentopo-signup').textContent = new URL(OPENTOPO_SIGNUP).host;

  $('dem-terrarium').addEventListener('change', () => store.setProfileSource('terrarium'));
  $('dem-imported').addEventListener('change', () => store.setProfileSource('imported'));
  $('dem-opentopo').addEventListener('change', () => {
    store.setProfileSource('opentopo');
    if (!store.getState().opentopoKey.trim()) {
      showBanner('OpenTopography needs a free API key. Paste it just below.');
    }
  });
  demSelect.addEventListener('change', (e) => store.setOpenTopoDem(e.target.value));
  $('opt-opentopo-key').addEventListener('change', (e) => {
    const key = e.target.value.trim();
    store.setOpenTopoKey(key);
    saveOpenTopoKey(key);
  });
  $('opt-profile-samples').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('profile-samples-value').textContent = String(v);
    store.setProfileSamples(v);
  });

  $('opt-terrain').addEventListener('change', (e) => store.setTerrain3d(e.target.checked));
  $('opt-terrain-exag').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('terrain-exag-value').textContent = `${v.toFixed(1)}×`;
    store.setTerrainExaggeration(v);
  });

  $('btn-close-profile').addEventListener('click', () => store.clearProfile());
  $('btn-section').addEventListener('click', openSectionFromProfile);
  $('btn-project-dips').addEventListener('click', () => {
    syncProjectDipsMenu();
    togglePanel('project-dips-menu');
  });
  $('btn-close-project-dips').addEventListener('click', () => closeOverlays());
  for (const id of ['dip-proj-orthogonal', 'dip-proj-plunge']) {
    $(id).addEventListener('change', syncProjectDipsMenu);
  }
  $('dip-proj-pick').addEventListener('click', pickDipsOnMap);
  $('pickdips-confirm').addEventListener('click', () => {
    if (!store.confirmPickDips()) showBanner('Select at least one dip measurement first.');
  });
  $('pickdips-cancel').addEventListener('click', () => store.cancelPickDips());
  $('btn-profile-csv').addEventListener('click', downloadProfileCSV);
  $('btn-profile-sketcher').addEventListener('click', downloadProfileSketcher);
  $('btn-profile-png').addEventListener('click', downloadProfilePNG);
  $('btn-profile-svg').addEventListener('click', downloadProfileSVG);
  wireProfilePointer();
  $('saved-sections-show').addEventListener('change', (e) => store.setShowSavedSections(e.target.checked));
  renderSavedSections();
  initProfileWalk({ chart: () => chart });
  // La hoja del perfil se puede mover, achicar y plegar: tapa el mapa justo
  // donde hay que ver la traza o elegir los manteos.
  makeFloating({
    panel: $('profile-sheet'),
    handle: $('profile-sheet').querySelector('header'),
    grip: $('profile-grip'),
    collapseBtn: $('btn-profile-collapse'),
    onGrip: (dw, dh, st) => {
      // En «Fit» el alto del gráfico también se redimensiona con la esquina.
      if (profileVE === null) {
        profileFitHeight = Math.min(600, Math.max(70, (profileFitStart ?? profileFitHeight) + dh));
      }
    },
    onLayout: () => {},
  });
  $('profile-grip').addEventListener('pointerdown', () => {
    profileFitStart = profileFitHeight;
  });
  if (typeof ResizeObserver !== 'undefined') {
    let ultimo = 0;
    new ResizeObserver(() => {
      const w = Math.round($('profile-chart-wrap').clientWidth);
      if (store.getState().profile && w > 0 && Math.abs(w - ultimo) > 2) {
        ultimo = w;
        renderProfilePanel();
      }
    }).observe($('profile-chart-wrap'));
  }
  $('btn-profile-open-sketcher').addEventListener('click', openProfileInSketcher);
  $('profile-ve').addEventListener('input', (e) => {
    profileVE = Number(e.target.value);
    renderProfilePanel();
  });
  $('btn-profile-ve-fit').addEventListener('click', () => {
    profileVE = null;
    renderProfilePanel();
  });
  wireStructureControls();
  syncStructureControls();
  wireControlPointStyleControls();
  syncControlPointStyleControls();
  wireTraceMenus();
  wireDemNotice();

  // Mismo gancho de depuración que monta mapView: la traza se abre desde el
  // menú de propiedades de una medida, y eso desde una prueba de navegador
  // significaría simular un long-press sobre un símbolo de 20 px.
  if (typeof window !== 'undefined') {
    window.__fielddraw = Object.assign(window.__fielddraw || {}, { openTraceMenu, store });
  }

  $('btn-undo').addEventListener('click', () => {
    if (!store.undo()) showBanner('Nothing left to undo.');
  });
  $('btn-redo').addEventListener('click', () => {
    if (!store.redo()) showBanner('Nothing left to redo.');
  });

  $('btn-about').addEventListener('click', () => togglePanel('about'));
  $('btn-close-about').addEventListener('click', () => $('about').classList.add('hidden'));
  renderAbout();

  $('btn-shortcuts').addEventListener('click', () => togglePanel('shortcuts'));
  $('btn-close-shortcuts').addEventListener('click', () => $('shortcuts').classList.add('hidden'));
  renderShortcutsHelp();
  // Anotar ANTES de que renderToolbar cachee las ayudas originales, para que
  // el bloqueo por relieve 3D restaure la versión con el atajo incluido.
  annotateToolbarShortcuts();
  $('btn-close-attrs').addEventListener('click', () => {
    closeAttrs();
    if (mapBridge) mapBridge.clearForeignHighlight();
  });
  // El perfil estructural comparte el muestreador del DEM con el topográfico:
  // dos muestreadores distintos pedirían dos veces las mismas teselas.
  initSectionPanel({ message: showBanner, busy: setBusy, sampler: samplerFor });
  initStereogramPanel({ message: showBanner });
  wireScale();
  wireShortcuts();
  wireClickOutside();
  wireToolbarWidth();
  wireTopRowFade();
  wireToolGroups();

  // StraboSpot vive en su propio módulo: la API, el aplanado de spots y su
  // simbología no tienen por qué mezclarse con el resto de la interfaz.
  initStraboPanel({ message: showBanner, busy: setBusy });
  initLayerEdit({
    message: showBanner,
    busy: setBusy,
    closeOverlays,
    openPanel,
    position: positionPropsMenu,
    adopt: adoptLayerInto,
    openTable: openAttrTable,
    map: () => mapBridge && mapBridge.map,
  });
  initAttrStyle({ openPanel, closeOverlays });
  initAttrTable({
    message: showBanner,
    closeOverlays,
    highlight: (geometrias) => mapBridge && mapBridge.highlightGeometries(geometrias),
    zoom: (geometrias, cubierto) => mapBridge && mapBridge.fitGeometries(geometrias, cubierto),
  });

  buildPalette();
  renderLayers();
  renderUnits();
  renderSymbology();
  syncImportControls();
  renderToolbar();
  renderStatus();
  syncSettingsUI();

  store.subscribe(() => {
    if (
      store.changed('tool') ||
      store.changed('certainty') ||
      store.changed('lineType') ||
      store.changed('polygonType') ||
      store.changed('vertexMode') ||
      store.changed('measureMethod') ||
      store.changed('measurePlace') ||
      store.changed('measureType') ||
      store.changed('measureOverturned') ||
      store.changed('measureFaultSense') ||
      store.changed('measureLine') ||
      store.changed('measureLineMode') ||
      store.changed('measureQuality') ||
      store.changed('measureUnit') ||
      // Los campos de TEXTO del punto de control quedan fuera a propósito:
      // repintar la paleta en cada tecla le quitaría el foco al campo.
      store.changed('controlPointUnit') ||
      store.changed('controlPointPurpose') ||
      store.changed('pendingControlPoint') ||
      store.changed('layerEdit') ||
      store.changed('units')
    ) {
      if (store.changed('tool')) {
        cpMode = 'choose';
        stopCpGpsWait();
      }
      if (store.getState().measurePlace !== 'gps') stopDipGpsWait();
      if (store.changed('measurePlace') && store.getState().measurePlace) dismissDipPlaceNudge();
      buildPalette();
    }
    if (store.changed('units') || store.changed('unitLabels')) renderUnits();
    if (store.changed('features') || store.changed('units')) renderSamplesPanel();
    if (store.changed('ornaments')) renderSymbology();
    if (store.changed('importStyle')) syncImportControls();
    if (
      store.changed('layers') ||
      store.changed('layerGroups') ||
      store.changed('straboDatasets') ||
      store.changed('imported') ||
      store.changed('layerEdit')
    ) {
      renderLayers();
    }
    if (store.changed('savedSections') || store.changed('showSavedSections')) renderSavedSections();
    // Abrir un proyecto reescribe los ajustes: los controles tienen que
    // reflejarlo, o mostrarían valores que ya no son los que rigen.
    if (
      SETTING_INPUTS.some((s) => store.changed(s.key)) ||
      RADIO_SETTING_KEYS.some((k) => store.changed(k))
    ) {
      syncSettingsUI();
    }
    // Si la selección desaparece, el menú de propiedades ya no aplica a nada.
    if (store.changed('selection') && store.getState().selection.length === 0) closePropsMenu();
    if (store.changed('selection') || store.changed('features') || store.changed('units')) {
      renderSelectionPicker();
    }
    if (store.changed('deviceReading')) renderDevicePanel();
    if (
      store.changed('tool') ||
      store.changed('draft') ||
      store.changed('features') ||
      store.changed('imported') ||
      store.changed('layerEdit') ||
      store.changed('selection') ||
      store.changed('addingToSelection') ||
      store.changed('snapEnabled') ||
      store.changed('traceEnabled') ||
      store.changed('topoEdit') ||
      store.changed('vertexMode') ||
      store.changed('cutSource') ||
      store.changed('extendFrom') ||
      store.changed('measureMethod') ||
      store.changed('measurePlace') ||
      store.changed('measureType') ||
      store.changed('planeNotation') ||
      store.changed('deviceReading') ||
      store.changed('pendingControlPoint') ||
      store.changed('thicknessFrom')
    ) {
      renderToolbar();
      renderStatus();
    }
    if (store.changed('tool') || store.changed('measureMethod')) syncDeviceCapture();
    // Un toque en el mapa con Manual antes de elegir Tap o GPS: se vuelve a
    // enseñar la pregunta, que en el teléfono pudo quedar escondida.
    if (store.changed('pendingDip')) syncDipDialog();
    if (store.changed('planeNotation') && $('dip-dialog').open) {
      // Se cambió la notación con el cuadro abierto: lo escrito se conserva,
      // leído en la notación anterior y vuelto a poner en la nueva.
      const antes = store.getState().planeNotation === NOTATION_DIPDIR ? NOTATION_RHR : NOTATION_DIPDIR;
      const { strike, dip } = readDipDialog(antes);
      buildDipDialogFields(strike, dip);
    }
    if (store.changed('measurePlaceNudge')) {
      $('palette').classList.remove('hidden');
      showBanner(DIP_PLACE_NUDGE, 'info');
    }
    // La línea de corte se publica desde el store; aquí es donde se aplica,
    // porque cargar JSTS es asíncrono y el store se mantiene síncrono.
    if (store.changed('pendingCut')) {
      const cut = store.getState().pendingCut;
      if (cut) runCut(cut);
    }
    if (store.changed('pendingReshape')) {
      const linea = store.getState().pendingReshape;
      if (linea) runReshape(linea);
    }
    if (store.changed('pendingHole')) {
      const area = store.getState().pendingHole;
      if (area) runHole(area);
    }
    // Mismo patrón que el corte: el store publica la traza y aquí se muestrea
    // el DEM, que es asíncrono.
    if (store.changed('pendingProfile')) {
      const traza = store.getState().pendingProfile;
      if (traza) runProfile(traza);
    }
    if (store.changed('pendingPlane')) {
      const puntos = store.getState().pendingPlane;
      if (puntos) runPlane(puntos);
    }
    if (store.changed('pendingSection')) {
      const pedido = store.getState().pendingSection;
      if (pedido) runSection(pedido);
    }
    if (store.changed('section') || store.changed('sectionOpts') || store.changed('pickDips') || store.changed('pickBand')) {
      renderSectionPanel();
    }
    if (store.changed('pickDips') || (store.getState().pickDips && store.changed('selection'))) {
      renderPickDipsBar();
    }
    if (store.changed('pendingThickness')) {
      const par = store.getState().pendingThickness;
      if (par) runThickness(par);
    }
    if (
      store.changed('scaleLock') ||
      store.changed('scalePresets') ||
      store.changed('scalePixelMm')
    ) {
      // La píldora refleja el candado; la escala en sí la manda el mapa.
      const fijada = store.getState().scaleLock;
      $('scale-lock-mark').hidden = !fijada;
      $('btn-scale').classList.toggle('locked', !!fijada);
      $('t-scale').classList.toggle('active', !!fijada);
      if (!$('scale-menu').classList.contains('hidden')) renderScaleMenu();
    }
    if (store.changed('structureStyle')) syncStructureControls();
    if (store.changed('planeNotation')) {
      $('plane-notation').value = store.getState().planeNotation;
      buildPalette();
      renderDevicePanel();
      renderSectionPanel();
      // El menú de una medida abierta muestra los números: se rehace con la
      // notación nueva en el mismo sitio.
      if (!$('props-menu').classList.contains('hidden') && lastPropsScreen) openPropsMenu(lastPropsScreen);
    }
    if (store.changed('controlPointStyle')) syncControlPointStyleControls();
    if (store.changed('profile')) renderProfilePanel();
    if (store.changed('terrain3d')) {
      renderToolbar();
      renderStatus();
      buildPalette();
    }
    // Línea y Polígono siguen disponibles con el relieve puesto, pero con
    // menos precisión: se avisa cada vez que se entra a dibujar así, sea por
    // la barra, el teclado o al encender el 3D estando ya en una de las dos.
    if (
      (store.changed('tool') || store.changed('terrain3d')) &&
      store.getState().terrain3d &&
      store.DRAWING_TOOLS_3D_OK.includes(store.getState().tool)
    ) {
      showBanner(TERRAIN_LOW_PRECISION_WARNING, 'warn');
    }
  });
}
