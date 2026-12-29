import { BASEMAPS } from './basemaps.js';
import { getPlaneNotation, setPlaneNotation as guardarNotacion } from './notation.js';
import { SectionTrace } from './section.js';
import {
  LINE_KIND_BY_STRUCTURE,
  clampPlunge,
  geoAzimuth,
  lineFromRake,
  lineOnPlane,
  lngLatMidpoint,
  sanitizeQuality,
} from './structure.js';
import { DEFAULT_SCALES, clampScale, sanitizeScales } from './scale.js';
import { adoptLayer } from './adopt.js';
import {
  commitWorking,
  deriveWorking,
  explodeWorking,
  fieldsOf,
  inheritRows,
  newWorking,
  patchAttributes,
  sameSource,
  startWorking,
} from './layerEdit.js';
import { acceptsMeasurements, averageRow } from './averageTarget.js';
import { isNeutral, sanitizeAdjust, sanitizeAdjustMap } from './rasterAdjust.js';
import { adoptStrabo } from './strabo/adopt.js';
import {
  FLIPPABLE_ORNAMENT_TYPES,
  POLYGON_TYPES,
  certaintyFor,
  defaultImportStyle,
  isFaultLine,
  isContactLine,
  defaultOrnaments,
  defaultStructureStyle,
  sanitizeFaultSense,
  sanitizeImportStyle,
  sanitizeOrnaments,
  sanitizeStructureStyle,
} from './symbology.js';
import { defaultStraboStyle, sanitizeStraboStyle } from './strabo/style.js';
import { STRABO_DATASET_COLORS } from './strabo/layers.js';
import { featureFingerprint, resolvePlan, subsetBySpot } from './strabo/sync.js';
import {
  CONTROL_POINT_KIND,
  CONTROL_POINT_TOOL,
  PURPOSE_BY_ID,
  defaultControlPointStyle,
  nextControlPointCode,
  nextSampleCode,
  samplesOf,
  sanitizeControlPointStyle,
  sanitizeSample,
  withSamples,
} from './controlPoints.js';

/** Unidades sembradas para que la paleta no arranque vacía. */
const DEFAULT_CODES = {
  'intrusive-unit': 'INT',
  'volcanic-unit': 'VOL',
  'sedimentary-unit': 'SED',
  'metamorphic-unit': 'MET',
  'quaternary-cover': 'Q',
  'alteration-zone': 'ALT',
};

function defaultUnits() {
  return POLYGON_TYPES.map((t) => ({
    id: t.id,
    name: t.label,
    code: DEFAULT_CODES[t.id] || '',
    color: t.color,
  }));
}

function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Las tres capas en que se reparte el dibujo propio.
 *
 * Antes era una sola —«Geology (drawing)»— y eso dejaba el panel de capas sin
 * nada que ofrecer: o se veía el dibujo entero o no se veía nada. Mirar los
 * contactos sin la mancha de las unidades encima, o quitar de en medio los
 * cientos de símbolos de rumbo y manteo para leer la traza que hay debajo, es
 * lo que uno hace todo el rato en QGIS, y aquí no se podía.
 *
 * El ORDEN DE PINTADO entre ellas no se negocia y por eso no llevan flechas
 * en el panel: las unidades son manchas de fondo, las trazas van encima de
 * ellas o no se leen, y las medidas y los puntos de control encima de todo
 * porque son puntos chicos. Cualquier otro orden produce un mapa peor, no un
 * mapa distinto.
 *
 * Los puntos de control van en capa propia y no con las medidas: contestan otra
 * pregunta —dónde se estuvo y qué se recogió, no cómo estaba orientado el
 * plano— y en una jornada de muestreo son los únicos que hay que ver.
 */
export const DRAWING_LAYERS = [
  { id: 'geology-control-points', kind: 'control-points', label: 'Control points' },
  { id: 'geology-dips', kind: 'dips', label: 'Dips (measurements)' },
  { id: 'geology-faults', kind: 'faults', label: 'Faults, contacts & folds' },
  { id: 'geology-units', kind: 'units', label: 'Units (polygons)' },
];

export const DRAWING_KINDS = new Set(DRAWING_LAYERS.map((l) => l.kind));

/**
 * CAPAS DE MEDIDAS DEL USUARIO
 *
 * Además de «Dips (measurements)», el dibujo puede tener capas de medidas con
 * nombre propio (la de los promedios, por ejemplo). Sus elementos son medidas
 * del dibujo como cualquier otra —mismas herramientas, mismo proyecto, misma
 * exportación— y llevan la marca `dipLayer` (clave) y `dipLayerName`.
 *
 * La fila del panel SALE de esas marcas: existe mientras haya una medida que
 * la lleve. Así deshacer, abrir un proyecto o borrar la última medida dejan
 * el panel como corresponde sin que cada operación tenga que acordarse.
 */
export const DIP_LAYER_KIND = 'dip-layer';
export const dipLayerId = (key) => `dips:${key}`;

const dipLayerOf = (f) => (f.properties.geomKind === 'measurement' && f.properties.dipLayer) || null;

/** `layers` con las filas de medidas que piden los elementos; el mismo array si nada cambia. */
function withDipLayers(features, layers) {
  const nombres = new Map();
  for (const f of features) {
    const k = dipLayerOf(f);
    if (k && !nombres.has(k)) nombres.set(k, f.properties.dipLayerName || 'Measurements');
  }
  const previas = layers.filter((l) => l.kind === DIP_LAYER_KIND);
  if (
    previas.length === nombres.size &&
    previas.every((l) => nombres.get(l.dipLayer) === l.label)
  ) {
    return layers;
  }
  const porClave = new Map(previas.map((l) => [l.dipLayer, l]));
  const filas = [...nombres].map(([k, label]) => ({
    visible: true,
    opacity: 1,
    ...porClave.get(k),
    id: dipLayerId(k),
    kind: DIP_LAYER_KIND,
    dipLayer: k,
    label,
  }));
  const resto = layers.filter((l) => l.kind !== DIP_LAYER_KIND);
  const at = resto.findIndex((l) => l.kind === 'dips') + 1;
  return [...resto.slice(0, at), ...filas, ...resto.slice(at)];
}

/** Dónde entra una capa nueva: justo debajo del dibujo propio, sin taparlo. */
function belowDrawing(layers) {
  let at = 0;
  layers.forEach((l, i) => {
    if (DRAWING_KINDS.has(l.kind)) at = i + 1;
  });
  return at;
}

/**
 * El array va de arriba hacia abajo tal como se ve en el panel: el índice 0 se
 * dibuja encima de todo. MapLibre pinta al revés, así que mapView lo invierte.
 */
function defaultLayers() {
  return [
    ...DRAWING_LAYERS.map((l) => ({ ...l, visible: true, opacity: 1 })),
    { id: 'contours', kind: 'contours', label: 'Contour lines', visible: true, opacity: 0.85 },
    // Sombreado calculado del mismo DEM que las curvas. Apagado por omisión:
    // sobre imagen satelital compite con el relieve que ya se ve, y encendido
    // sin querer haría descargar teselas DEM que en terreno no hacen falta.
    { id: 'hillshade', kind: 'hillshade', label: 'Hillshade (DEM)', visible: false, opacity: 0.5 },
    ...BASEMAPS.map((b) => ({
      id: b.id,
      kind: 'basemap',
      label: b.label,
      visible: b.id === 'esri-imagery',
      opacity: 1,
    })),
  ];
}

const listeners = new Set();

/** Qué cambió en el último `set`, para que la UI actualice solo lo necesario. */
let lastChanged = new Set();

let state = {
  tool: 'navigate',
  lineType: 'stratigraphic-contact',
  polygonType: 'sedimentary-unit',
  certainty: 'observed',

  freehandMode: 'hold',
  fingerDraw: true,
  smoothing: true,
  tolerance: 2,

  snapEnabled: true,
  snapTolerance: 14,
  traceEnabled: false,
  /**
   * Radio propio del trace, en px. Va suelto del snapping porque son dos cosas
   * distintas: enganchar un vértice quiere precisión, y agarrar el borde por el
   * que se va a trazar quiere holgura.
   */
  traceTolerance: 22,
  /** Al mover un vértice compartido, arrastra también el del vecino. */
  topoEdit: true,
  /** Tolerancia de la confirmación topológica, en metros de terreno. */
  topoTolerance: 5,
  /** Herramienta Edit Nodes: 'move' | 'add' | 'delete'. */
  vertexMode: 'move',
  /**
   * Forma del lazo de Elegir: 'lasso' es el trazo a mano alzada y 'rect' el
   * rectángulo de siempre. A mano alzada de fábrica: en terreno lo que se
   * quiere elegir es un grupo de trazos de un contacto, no lo que cabe en una
   * caja, y rodearlos con el dedo es el gesto directo.
   */
  selectMode: 'lasso',
  /** Cortar dibujando una línea, o usando un elemento que ya existe. */
  cutSource: 'draw',
  /** Simbología de línea: color y grosor de todos, ornamento de los que lo llevan. */
  ornaments: defaultOrnaments(),
  /**
   * Cómo se pinta lo adoptado desde StraboSpot: de un color único, para
   * distinguirlo de lo cartografiado aquí, o con la simbología normal.
   */
  importStyle: defaultImportStyle(),

  /*
   * Escala de trabajo.
   *
   * `scaleLock` es el denominador al que el mapa queda fijado, o null para
   * navegar libre. Fijarla es lo que hace que un levantamiento salga con un
   * detalle homogéneo: sin ella se digitaliza un tramo muy de cerca y el
   * siguiente muy de lejos, y el mapa resultante no está a ninguna escala.
   */
  scaleLock: null,
  /** Escalas ofrecidas en el desplegable. El usuario puede añadir las suyas. */
  scalePresets: [...DEFAULT_SCALES],
  /** Tamaño supuesto del píxel de pantalla, en mm. Ver scale.js. */
  scalePixelMm: 0.28,

  features: [],
  draft: null,
  layers: defaultLayers(),
  /** Capas traídas de un GeoPackage: {id, table, label, kind, geojson, style} */
  imported: [],
  /**
   * Grupos del panel de capas, como los de QGIS: `{id, name, parentId,
   * visible, collapsed}`. Una capa pertenece a uno por su `groupId`. Las capas
   * de un grupo van siempre seguidas en `layers`, así que el grupo se dibuja
   * como un bloque y moverlo es mover el bloque.
   */
  layerGroups: [],
  /**
   * Capa de GeoPackage que se está editando en su propio formato:
   * `{id, base, past, future}` —la capa al empezar y el historial del dibujo,
   * que espera fuera—, o null. Ver «editar una capa importada» más abajo.
   */
  layerEdit: null,
  /** Lista de trabajo de esa capa (ver `layerEdit.js`), o null. */
  editFeatures: null,
  /** Último elemento dibujado en la capa: la interfaz abre sus atributos. */
  layerFeatureAdded: null,
  /** Mapas offline MBTiles/PMTiles: descriptores de ./tiles.js */
  tileSets: [],
  /**
   * Ajustes de imagen de las capas raster (basemaps y mapas offline raster),
   * id de capa → ajuste de `rasterAdjust.js`. Del dispositivo: no viaja en el
   * proyecto ni se vacía al abrir otro. Solo guarda los que no son neutros.
   */
  rasterAdjust: {},
  /** Ids de elementos seleccionados, para cortar y unir. */
  selection: [],
  /** Un dedo apoyado hace que el lápiz SUME a la selección; ver drawController. */
  addingToSelection: false,
  /** Línea de corte recién terminada, a la espera de que se aplique. */
  pendingCut: null,
  /** Línea de reshape recién terminada, a la espera de que se aplique. */
  pendingReshape: null,
  /** Área dibujada para restarla a un polígono; la consume la interfaz. */
  pendingHole: null,
  /**
   * Medida desde la que se está midiendo un espesor: {id, lngLat, strike, dip}.
   * Mientras esté puesta, el siguiente toque marca el segundo punto.
   */
  thicknessFrom: null,
  /** Los dos puntos ya marcados; el muestreo del DEM lo hace la interfaz. */
  pendingThickness: null,
  /** Último espesor calculado, para poder mostrarlo y dibujarlo. */
  thickness: null,

  /**
   * Perfil estructural: la traza pedida, el corte ya construido y sus opciones
   * de dibujo. Vive en el store y no en la vista porque las intersecciones se
   * encienden y se apagan una a una, y eso es estado que hay que poder
   * consultar desde la exportación.
   */
  pendingSection: null,
  section: null,
  /**
   * Perfiles estructurales guardados: `{id, name, savedAt, data}`, con `data`
   * el corte sin su `trace` (que se reconstruye de `coords`). Se ven en el mapa
   * y se reabren desde el panel de capas.
   */
  savedSections: [],
  showSavedSections: true,
  /** Franja de contactos que se está fijando sobre el mapa: `{coords, width}`. */
  pickBand: null,
  sectionOpts: {
    exaggeration: 1,
    showIntersections: true,
    showLabels: true,
    showCrossLabels: true,
    showCodes: false,
    // Colorear los manteos por la unidad a la que pertenecen.
    dipsByUnit: false,
  },
  /**
   * Cómo se desliza un manteo hasta el corte: perpendicular (`'orthogonal'`,
   * de fábrica) o a lo largo de una tendencia/inclinación conocida
   * (`'plunge'`), para estructuras con un eje —un pliegue, una lineación—
   * donde deslizarlo perpendicular lo sacaría de la superficie que ocupa.
   * Se recuerda entre una sección y la siguiente porque quien fija un eje de
   * pliegue para su área de trabajo lo usa en todos los cortes que haga ahí.
   */
  dipProjection: { method: 'orthogonal', trend: 0, plunge: 30 },
  /**
   * Selección de medidas en curso PARA un corte, mientras se decide qué
   * manteos proyectar: {coords, method, trend, plunge}, o `null` fuera de
   * ese modo. Sale de la vista del corte a la del mapa —herramienta Elegir—
   * y vuelve al confirmar la selección (ver `confirmPickDips`); cancela sin
   * tocar el corte que ya hubiera, si lo hay.
   */
  pickDips: null,
  /** Traza recién terminada de la que hay que calcular el perfil. */
  pendingProfile: null,
  /** Puntos recién marcados de los que hay que resolver rumbo y manteo. */
  pendingPlane: null,

  /**
   * Traza de afloramiento calculada desde una medida y el DEM, todavía sin
   * decidir qué es. Vive aparte de `features` a propósito: hasta que no se le
   * pone tipo no es un contacto ni una falla, es una predicción geométrica, y
   * dejarla entrar al dibujo antes de eso sería cartografiar una hipótesis.
   * Ver `planeTrace.js`.
   */
  planeTrace: null,

  /* ---------- medidas estructurales ---------- */

  /** 'manual' | 'three-point' | 'plane-fit' (ver structure.js). */
  measureMethod: 'three-point',
  /**
   * Dónde va el próximo dato MANUAL: `null` mientras no se ha elegido —el
   * toque en el mapa no hace nada todavía—, `'tap'` (el próximo toque lo
   * coloca) o `'gps'` (se espera una posición del receptor). Se pregunta en
   * CADA dato: vuelve a `null` al entrar a la herramienta o cambiar de
   * método. No viaja en el proyecto ni en el historial: es un paso del gesto.
   */
  measurePlace: null,
  /**
   * Sube cada vez que se toca el mapa con Manual sin haber elegido dónde va
   * el dato: la interfaz lo usa para volver a enseñar la pregunta.
   */
  measurePlaceNudge: 0,
  /**
   * Dónde irá el dato manual que se está anotando: `{ lngLat, quality }`. Con
   * el punto ya puesto —por toque o por GPS— se pregunta su rumbo y manteo;
   * la medida no existe hasta confirmarlos (`commitPendingDip`), así que
   * cancelar no deja nada que deshacer.
   */
  pendingDip: null,
  /** Superficie que se está midiendo: estratificación, foliación, diaclasa… */
  measureType: 'bedding',
  /** Estratos invertidos: cambia el símbolo, no el número. */
  measureOverturned: false,
  /**
   * Sentido de movimiento del próximo plano de falla (Flt): normal, inverse,
   * left-lateral o right-lateral. Decide el ornamento del símbolo.
   */
  measureFaultSense: 'normal',
  /**
   * Unidad geológica en la que se toma la medida, o `null` si no se etiqueta.
   * A diferencia de un polígono —donde la unidad ES el tipo— una medida puede
   * tomarse sin saber todavía en qué unidad cae, así que "sin unidad" es un
   * estado válido y no solo el punto de partida.
   */
  measureUnit: null,
  /**
   * Cómo se leen y teclean los planos: `'rhr'` (rumbo/manteo) o `'dipdir'`
   * (manteo/dirección de manteo). Preferencia del dispositivo, no del
   * proyecto: el dato guardado es siempre el rumbo RHR. Ver `notation.js`.
   */
  planeNotation: getPlaneNotation(),
  /**
   * Plano + línea: si la próxima medida de Flt o S₁ lleva además su estría o
   * su lineación, y con qué trend/plunge. Solo se aplica a las superficies
   * de `LINE_KIND_BY_STRUCTURE`.
   */
  measureLine: false,
  /**
   * Cómo se escribe la línea en los métodos que no son Device: `'trend'`
   * (trend/plunge, lo que da la brújula sobre la línea) o `'rake'` (el ángulo
   * dentro del plano desde el rumbo RHR, que se traduce a trend/plunge con el
   * plano medido). Device no pregunta: la línea es el canto del teléfono.
   */
  measureLineMode: 'trend',
  manualTrend: 0,
  manualPlunge: 0,
  manualRake: 90,
  /** Calidad 1–5 de la próxima medida, o `null` si no se califica. */
  measureQuality: null,
  /**
   * Última lectura del método 'device': rumbo, manteo y su desviación
   * estándar entre las muestras tomadas mientras el teléfono está apoyado, o
   * `null` mientras no hay ninguna todavía. La capa de aplicación es quien
   * escucha los sensores; el store solo guarda el resultado (ver
   * `deviceOrientation.js`).
   */
  deviceReading: null,
  /** Tamaño y etiquetas de los símbolos de rumbo/manteo. */
  structureStyle: defaultStructureStyle(),

  /* ---------- puntos de control ---------- */

  /**
   * Lo que lleva escrito la paleta de puntos de control y que hereda el punto
   * siguiente. La unidad y el propósito se quedan puestos entre un punto y el
   * otro —son los que se repiten a lo largo de una jornada—; el código de
   * muestra, la descripción y las notas se VACÍAN al colocar el punto: dos
   * muestras con el mismo código son dos muestras que en el laboratorio ya no
   * se pueden separar, y heredarlo en silencio es la forma más fácil de
   * producirlas.
   */
  controlPointUnit: null,
  controlPointPurpose: '',
  controlPointName: '',
  /**
   * Las muestras que lleva escritas el formulario del punto siguiente:
   * `[{ sampleId, sampleDescription, purpose }]`. Un afloramiento puede dar
   * varias, o ninguna; la lista arranca vacía y se le añaden filas con
   * «Add sample». Se vacía al guardar el punto, por lo mismo que el código.
   */
  controlPointSamples: [],
  controlPointNote: '',
  /**
   * Prefijo del código correlativo de los puntos (p. ej. «DCR»). Con él, el
   * Name de cada punto nuevo llega ya escrito —DCR01, DCR02…— con el número
   * siguiente al mayor que hay en el dibujo (`nextControlPointCode`). Se queda
   * puesto entre puntos y entre sesiones: es el de la campaña, no el del punto.
   */
  controlPointPrefix: '',
  /**
   * Prefijo del código correlativo de las MUESTRAS (p. ej. «ACRC»): cada fila
   * nueva llega con ACRC01, ACRC02… — el número siguiente al mayor entre las
   * muestras de todos los puntos y las del formulario abierto
   * (`nextSampleCode`). Va aparte del de los puntos porque estación y muestra
   * se numeran por separado: la DCR02 puede dar la ACRC07 y la ACRC08.
   */
  controlPointSamplePrefix: '',
  /** Tamaño del punto, zoom mínimo y por qué campo se rotula. */
  controlPointStyle: defaultControlPointStyle(),
  /**
   * Dónde irá el punto de control que se está anotando: `{ lngLat, via }`,
   * con `via` 'tap' o 'gps'. Primero se decide DÓNDE —tocando el mapa o con
   * el GPS— y después se rellena el formulario; el punto no existe hasta
   * guardarlo, así que cancelar no deja nada que deshacer.
   */
  pendingControlPoint: null,

  /* ---------- perfil topográfico ---------- */

  /**
   * De dónde salen las cotas: 'terrarium' son las mismas teselas que ya
   * alimentan las curvas de nivel —funciona sin señal sobre lo cacheado— y
   * 'opentopo' es Copernicus vía OpenTopography, que da mejor resolución pero
   * exige clave y red, así que en terreno no sirve.
   */
  profileSource: 'terrarium',
  /**
   * Modelo de elevación propio, traído como teselas Terrain-RGB: el
   * descriptor que devuelve `openTileFile`. Mientras esté puesto, se puede
   * elegir como origen de cotas y pasa a ser el mejor que hay — un LiDAR de
   * la zona de trabajo son metros donde AWS da treinta.
   */
  demSet: null,
  /** Modelo pedido a OpenTopography cuando esa es la fuente. */
  opentopoDem: 'COP30',
  /** Clave de OpenTopography. Vive en el dispositivo, nunca en el proyecto. */
  opentopoKey: '',
  /** Puntos muestreados a lo largo de la traza. */
  profileSamples: 200,
  /** Perfil ya calculado que muestra el panel, o null si no hay ninguno. */
  profile: null,
  /** Índice de la muestra señalada en el gráfico, para marcarla en el mapa. */
  profileCursor: null,
  /** Tramo de marcha en el perfil: `{from, to, level}` (metros a lo largo) o null. */
  profileWalk: null,
  /** Unidades geológicas definidas por el usuario. */
  units: defaultUnits(),
  /**
   * Rotular los polígonos con el código de su unidad.
   *
   * Apagado de fábrica y a propósito. Mientras se levanta, el mapa está lleno
   * de polígonos chicos y a medio cerrar, y rotularlos todos tapa justo la
   * geometría que se está mirando. Encendido, tampoco se rotulan todos: el
   * mapa elige los que en el encuadre actual son lo bastante grandes para que
   * el código quepa dentro, y solo unos pocos de ellos (ver `syncUnitLabels`
   * en mapView). Un rótulo por polígono sería una mancha de texto, no un mapa.
   */
  unitLabels: false,
  /** Línea que se va a continuar en cuanto se ponga el primer vértice. */
  extendFrom: null,

  /**
   * Datasets traídos de StraboSpot, uno por fila del panel de capas:
   * `{key, datasetId, datasetName, projectId, color, locked, adopted,
   * estructuras, observacion, lineas, loadedAt}`. Las tres colecciones son la
   * capa de consulta, ya en GeoJSON; quedan vacías una vez que el dataset se
   * abrió y sus elementos pasaron al dibujo. Ver «StraboSpot» más abajo.
   */
  straboDatasets: [],
  /**
   * Escala del icono de las capas de StraboSpot. Independiente de los
   * ornamentos de falla propios: son símbolos ajenos, importados, y quien los
   * mira quiere poder agrandarlos sin tocar la simbología del dibujo propio.
   */
  straboStyle: defaultStraboStyle(),
  /**
   * Valores visibles por campo categórico, uno por capa de StraboSpot. `null`
   * significa "todos visibles" — es el estado por omisión y el que se recupera
   * al vaciar la selección, para no dejar al usuario con un filtro vacío que
   * parece que la capa desapareció.
   */
  straboFilters: { structures: null, observations: null, lines: null },

  /* ---------- relieve 3D ---------- */

  /**
   * Terreno real, no solo inclinación de cámara. Es modo de VISUALIZACIÓN: con
   * el relieve puesto, el punto que se toca y el punto del terreno dejan de
   * coincidir como en planta, así que digitalizar en 3D produce geometría
   * desplazada sin que se note. Por eso activarlo devuelve a navegación y
   * bloquea las herramientas de dibujo (ver `drawingBlocked`).
   */
  terrain3d: false,
  /** Exageración vertical. 1 es el relieve real; más de 2 caricaturiza. */
  terrainExaggeration: 1.4,
};

/* ---------- historial ---------- */

const HISTORY_LIMIT = 60;
let past = [];
let future = [];

/**
 * El historial guarda referencias al array de features, no copias: como cada
 * mutación crea un array nuevo, un snapshot cuesta lo que una referencia.
 */
export function pushHistory() {
  pushHistorySnapshot(workingFeatures());
}

/**
 * Lo que las herramientas están editando: el dibujo o, con una capa de
 * GeoPackage abierta, sus elementos. Todo lo que mueve, corta o borra
 * geometría pregunta aquí; lo que exporta, guarda o mide sigue leyendo
 * `features`, que es siempre el dibujo.
 */
export function workingFeatures() {
  return state.layerEdit ? state.editFeatures : state.features;
}

/** El cambio de estado que deja `list` como lo editado. */
function workingPatch(list) {
  if (!state.layerEdit) return { features: list };
  const { id, base } = state.layerEdit;
  const capa = state.imported.find((l) => l.id === id);
  return {
    editFeatures: list,
    imported: capa ? withLayerData(commitWorking(capa, base, list)) : state.imported,
  };
}

/**
 * Las importadas, con los datos de `capa` puestos en ella y en las que muestran
 * la MISMA tabla. Un proyecto de QGIS puede tener dos capas sobre una tabla,
 * cada una con su estilo: son los mismos elementos, así que editar una edita la
 * otra. Solo cambian los datos: el nombre y el estilo son de cada una.
 */
function withLayerData(capa) {
  return state.imported.map((l) =>
    l.id === capa.id || sameSource(l, capa) ? { ...l, geojson: capa.geojson, deletedIds: capa.deletedIds } : l,
  );
}

/**
 * Guarda un snapshot explícito, que puede no ser el estado actual. Lo usa la
 * edición de vértices: solo al soltar se sabe si el arrastre cambió algo, y
 * para entonces el estado ya se movió, así que hay que archivar el de antes.
 *
 * Admite además un snapshot ANCHO —`{features, imported, units, layers}`— para
 * las operaciones que mueven varias colecciones a la vez. Adoptar una capa es
 * la primera: quita una capa importada, añade sus elementos al dibujo y puede
 * crear unidades nuevas, y deshacer eso a medias dejaría el proyecto en un
 * estado que nunca existió.
 */
export function pushHistorySnapshot(snapshot) {
  past.push(snapshot);
  if (past.length > HISTORY_LIMIT) past.shift();
  future = [];
}

/** Lo que hay que guardar ahora mismo para poder volver aquí. */
function snapshotOf(claves) {
  const out = {};
  for (const k of claves) out[k] = state[k];
  return out;
}

/** Un snapshot puede ser el array de features de siempre o el objeto ancho. */
function restoreSnapshot(snapshot) {
  let patch;
  if (Array.isArray(snapshot)) patch = workingPatch(snapshot);
  else if (snapshot.importedLayer) {
    // Solo los datos: el nombre y el estilo pudieron cambiar después.
    patch = { imported: withLayerData(snapshot.importedLayer) };
    if (snapshot.features) patch.features = snapshot.features;
  } else patch = { ...snapshot };
  return { ...patch, draft: null, selection: [] };
}

/** El estado actual de las mismas claves que trae un snapshot. */
function mirrorOf(snapshot) {
  if (Array.isArray(snapshot)) return workingFeatures();
  if (snapshot.importedLayer) {
    const capa = state.imported.find((l) => l.id === snapshot.importedLayer.id);
    return {
      importedLayer: capa || snapshot.importedLayer,
      ...(snapshot.features ? { features: state.features } : {}),
    };
  }
  return snapshotOf(Object.keys(snapshot));
}

/** Corta el historial: lo que había antes deja de ser alcanzable. */
export function resetHistory() {
  past = [];
  future = [];
}

export function canUndo() {
  return past.length > 0;
}

export function canRedo() {
  return future.length > 0;
}

export function undo() {
  if (past.length === 0) return false;
  const anterior = past.pop();
  future.push(mirrorOf(anterior));
  set(restoreSnapshot(anterior));
  return true;
}

export function redo() {
  if (future.length === 0) return false;
  const siguiente = future.pop();
  past.push(mirrorOf(siguiente));
  set(restoreSnapshot(siguiente));
  return true;
}

const GEOM_KIND_FOR_TOOL = {
  polygon: 'polygon',
  thickness: 'thickness',
  hole: 'hole',
  cut: 'cut',
  reshape: 'reshape',
  profile: 'profile',
  // Los puntos que definen el plano; el método decide cuántos hacen falta.
  measure: 'plane',
};

const geomKindForTool = (tool) => GEOM_KIND_FOR_TOOL[tool] || 'line';

/**
 * Borradores que NO llegan a ser elementos del mapa: son una instrucción
 * (cortar, redibujar, perfilar) que se consume y desaparece. Cambiar de
 * herramienta con uno a medias lo descarta, porque aplicarlo sin querer sería
 * destructivo en los dos primeros casos y desconcertante en el tercero.
 */
const TRANSIENT_KINDS = new Set(['cut', 'reshape', 'profile', 'plane', 'hole', 'thickness']);

/**
 * Herramientas que crean o mueven geometría, y que por eso no se ofrecen con
 * el relieve 3D puesto —salvo las dos de `DRAWING_TOOLS_3D_OK`—: sobre terreno
 * inclinado el punto tocado y el punto del terreno no coinciden como en
 * planta, así que lo dibujado saldría corrido.
 */
export const DRAWING_TOOLS = [
  'line',
  'polygon',
  'hole',
  'thickness',
  'vertices',
  'cut',
  'reshape',
  'profile',
  'measure',
  'control-point',
];

/**
 * De las anteriores, las que sí se ofrecen con el relieve puesto: trazar un
 * contacto, levantar un polígono o corregir un nodo mirando el terreno
 * inclinado sirve para ubicarse, aunque el vértice caiga corrido. Las demás
 * —cortar, topología, perfil, rumbo/manteo— dependen de tocar con exactitud
 * un punto que se va a convertir en un dato (la cota de una medida, el
 * trazado de un corte) y ahí ese margen de error sí arruina el resultado. La
 * interfaz avisa de la pérdida de precisión al activarlas.
 *
 * Edit Nodes entró después que las otras dos, y por un motivo concreto: mirando la
 * ladera en 3D es cuando se ve que un contacto quedó corrido, y tener que
 * apagar el relieve, buscar el vértice en planta y volver a encenderlo era el
 * camino largo para algo que se estaba señalando con el cursor. Además aquí
 * el error de proyección se ve: la manija se agarra donde se ve dibujada.
 */
export const DRAWING_TOOLS_3D_OK = ['line', 'polygon', 'vertices'];

export function getState() {
  return state;
}

export function changed(key) {
  return lastChanged.has(key);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** ¿Estamos dentro del recorrido de suscriptores de un `set`? */
let notifying = false;
/** Claves cambiadas por un `set` disparado DESDE un suscriptor. */
let queued = null;

/**
 * Corta un ciclo entre suscriptores. Dos que se contesten el uno al otro
 * colgarían el hilo principal —la app entera congelada, sin ningún error— así
 * que se para y se deja dicho dónde mirar, en vez de repartir el bloqueo entre
 * las funciones que después parecen no responder.
 */
const MAX_ROUNDS = 24;

function set(patch) {
  let next = typeof patch === 'function' ? patch(state) : patch;
  if (!next) return;
  if (next.features || next.layers) {
    const layers = next.layers || state.layers;
    const conMedidas = withDipLayers(next.features || state.features, layers);
    if (conMedidas !== layers) next = { ...next, layers: conMedidas };
  }
  const keys = Object.keys(next);
  const dirty = keys.filter((k) => next[k] !== state[k]);
  if (dirty.length === 0) return;
  state = { ...state, ...next };

  /*
   * Cambio disparado desde dentro de un suscriptor.
   *
   * NO se puede pisar `lastChanged` a mitad del recorrido: los suscriptores
   * que todavía no han corrido preguntarían por el cambio equivocado y se
   * saltarían el suyo. Era la vía por la que un aviso nacido en el mapa
   * —revertir el relieve 3D al fallar, por ejemplo— dejaba a la barra de
   * herramientas y al panel mostrando un estado que ya no era el vigente.
   *
   * Se encola y se emite en una ronda aparte, cuando la actual termine.
   */
  if (notifying) {
    if (!queued) queued = new Set();
    for (const k of dirty) queued.add(k);
    return;
  }

  let ronda = new Set(dirty);
  notifying = true;
  try {
    for (let i = 0; ronda; i++) {
      if (i >= MAX_ROUNDS) {
        console.warn('[store] ciclo entre suscriptores; se corta en:', [...ronda].join(', '));
        break;
      }
      lastChanged = ronda;
      // Copia: un suscriptor puede darse de baja mientras se recorre.
      for (const fn of [...listeners]) fn(state);
      ronda = queued;
      queued = null;
    }
  } finally {
    notifying = false;
    queued = null;
  }
}

/* ---------- herramientas ---------- */

export function setTool(tool) {
  if (state.layerEdit && !layerEditTools().has(tool)) return false;

  // Salir a otra herramienta abandona la medida de espesor a medias: dejar el
  // ancla puesta haría que un toque cualquiera, mucho después, calculara un
  // espesor desde una medida que ya nadie tenía en mente.
  if (tool !== 'thickness' && state.thicknessFrom) set({ thicknessFrom: null });

  // Con el relieve puesto solo se digitaliza Línea y Polígono, y con menos
  // precisión: se avisa y no se cambia nada para el resto. El aviso lo da la
  // interfaz, que es quien puede explicarlo.
  if (state.terrain3d && DRAWING_TOOLS.includes(tool) && !DRAWING_TOOLS_3D_OK.includes(tool)) {
    return false;
  }

  // Con una sola línea seleccionada, pasar a Línea la continúa en vez de
  // empezar una nueva. Se resuelve al poner el primer vértice, que es cuando
  // se sabe por qué extremo seguir.
  const extendFrom = tool === 'line' ? extendCandidate(state.selection) : null;

  if (state.draft) {
    // Cambiar de herramienta cierra lo abierto, como en QGIS; los borradores
    // que son una instrucción y no un elemento se descartan.
    // Reshape sí se aplica al volver a Elegir: es como se sale de él, y perder
    // la línea ahí parecía que la herramienta no funcionara.
    const aplicar = state.draft.kind === 'reshape' && tool === 'select' && state.draft.coords.length > 1;
    if (TRANSIENT_KINDS.has(state.draft.kind) && !aplicar) cancelDraft();
    else finishDraft();
  }
  // La selección sobrevive al pasar a Vértices, Cortar, Reshape o a extender
  // una línea: en todos ellos define sobre qué se va a operar.
  if (!['select', 'vertices', 'cut', 'reshape'].includes(tool) && !extendFrom) {
    set({ selection: [] });
  }
  // Cada entrada a la herramienta de medir vuelve a preguntar dónde va el dato.
  set({ tool, extendFrom, pendingControlPoint: null, measurePlace: null, pendingDip: null });
  return true;
}

/**
 * Elegir un tipo con certeza acotada (los pliegues) baja también la certeza
 * activa a observado, en vez de dejar en la paleta una combinación que después
 * no se va a poder dibujar.
 */
export const setLineType = (lineType) =>
  set({ lineType, certainty: certaintyFor(lineType, state.certainty) });
export const setPolygonType = (polygonType) => set({ polygonType });
export const setCertainty = (certainty) =>
  set({ certainty: certaintyFor(state.lineType, certainty) });
export const setFreehandMode = (freehandMode) => set({ freehandMode });
export const setFingerDraw = (fingerDraw) => set({ fingerDraw });
export const setSmoothing = (smoothing) => set({ smoothing });
export const setTolerance = (tolerance) => set({ tolerance });
export const setSnapEnabled = (snapEnabled) => set({ snapEnabled });
export const setTopoEdit = (topoEdit) => set({ topoEdit });
export const setTopoTolerance = (topoTolerance) => set({ topoTolerance });
export const setCutSource = (cutSource) => set({ cutSource });
export const setSnapTolerance = (snapTolerance) => set({ snapTolerance });
export const setTraceTolerance = (traceTolerance) => set({ traceTolerance });
export const setVertexMode = (vertexMode) => set({ vertexMode });
export const setSelectMode = (selectMode) =>
  set({ selectMode: selectMode === 'rect' ? 'rect' : 'lasso' });

/* ---------- simbología de ornamentos ---------- */

export function setOrnament(type, patch) {
  const current = state.ornaments[type];
  if (!current) return;
  set({ ornaments: { ...state.ornaments, [type]: { ...current, ...patch } } });
}

/**
 * El mismo cambio sobre varios tipos a la vez, en una sola actualización: el
 * panel de simbología ajusta por GRUPO —todos los contactos, todas las fallas—
 * y no tipo por tipo. Cada tipo recibe solo los campos que de verdad tiene.
 */
export function setOrnamentGroup(types, patch) {
  const next = { ...state.ornaments };
  let tocado = false;
  for (const type of types) {
    const current = next[type];
    if (!current) continue;
    const own = {};
    for (const [k, v] of Object.entries(patch)) if (k in current) own[k] = v;
    if (Object.keys(own).length === 0) continue;
    next[type] = { ...current, ...own };
    tocado = true;
  }
  if (tocado) set({ ornaments: next });
}

export function setOrnaments(ornaments) {
  set({ ornaments: sanitizeOrnaments(ornaments) });
}

/** Fusiona un cambio parcial (color, interruptor) o un objeto completo. */
export function setImportStyle(patch) {
  set({ importStyle: sanitizeImportStyle({ ...state.importStyle, ...patch }) });
}

export function resetOrnaments() {
  set({ ornaments: defaultOrnaments() });
}

const FLIPPABLE = new Set(FLIPPABLE_ORNAMENT_TYPES);

/**
 * Refleja el ornamento respecto de la traza en los elementos seleccionados.
 *
 * Solo cuenta y toca los tipos que llevan un ornamento asimétrico: un contacto
 * no tiene nada que voltear, y las flechas de un pliegue son simétricas
 * respecto del eje, así que reflejarlas devuelve el mismo dibujo.
 */
export function flipSelectedOrnament() {
  if (state.layerEdit || state.selection.length === 0) return 0;
  pushHistory();
  const ids = new Set(state.selection);
  let n = 0;
  const features = state.features.map((f) => {
    if (!ids.has(f.properties.id) || !FLIPPABLE.has(f.properties.type)) return f;
    n++;
    return { ...f, properties: { ...f.properties, flip: !f.properties.flip } };
  });
  set({ features });
  return n;
}
/** Trazar exige snapping: sin él no hay geometría a la que engancharse. */
export const setTraceEnabled = (traceEnabled) =>
  set(traceEnabled ? { traceEnabled, snapEnabled: true } : { traceEnabled });

/* ---------- digitalización ---------- */

export function addVertex(p) {
  if (state.tool === 'navigate' || state.tool === 'select') return;

  /*
   * Espesor estratigráfico: un solo toque lo cierra. Se pide el punto y se
   * publica el par; muestrear las dos cotas en el DEM es asíncrono y de eso se
   * encarga la interfaz, igual que con el perfil y con el plano de tres puntos.
   */
  if (state.tool === 'thickness') {
    const desde = state.thicknessFrom;
    if (!desde) {
      set({ tool: 'navigate' });
      return;
    }
    set({
      tool: 'navigate',
      draft: null,
      thicknessFrom: null,
      pendingThickness: { from: desde, to: p },
    });
    return;
  }

  /*
   * Punto de control: el toque solo dice DÓNDE. El punto se crea al guardar
   * el formulario que se abre a continuación (ver `pendingControlPoint`), y un
   * segundo toque antes de guardar lo mueve en vez de crear otro.
   */
  if (state.tool === CONTROL_POINT_TOOL && state.layerEdit) {
    // En una capa de puntos el toque crea el punto: sus campos son los de la
    // tabla, no los del punto de control del dibujo.
    addToEditedLayer({ type: 'Point', coordinates: [p[0], p[1]] });
    return;
  }
  if (state.tool === CONTROL_POINT_TOOL) {
    set({ pendingControlPoint: { lngLat: [p[0], p[1]], via: 'tap' }, ...autoName() });
    return;
  }

  if (state.tool === 'measure') {
    // Con brújula no hay nada que muestrear: el toque solo dice dónde va la
    // medida, y enseguida se preguntan los números (ver `pendingDip`).
    if (state.measureMethod === 'manual') {
      // Antes de elegir Tap o GPS el toque no coloca nada: solo pide que se
      // elija. Así un toque para mirar el mapa no crea un dato sin querer.
      if (state.measurePlace !== 'tap') {
        set({ measurePlaceNudge: state.measurePlaceNudge + 1 });
        return;
      }
      setPendingDip({ lngLat: p });
      return;
    }

    // Sensores del teléfono: el toque en el mapa ya no coloca nada. La medida
    // se ancla en la posición del GPS y se confirma con el botón Done de la
    // brújula (ver `commitDeviceReading` en ui.js) — no donde caiga el dedo,
    // que puede estar lejos de donde el teléfono está apoyado contra la roca.
    if (state.measureMethod === 'device') return;

    // Digitalizar desde el mapa: la traza de rumbo se dibuja con UN
    // arrastre, no con dos toques —lo resuelve `beginStrikeDrag`/
    // `moveStrikeDrag`/`endStrikeDrag` en `mapView.js`, que llama a
    // `startDigitizeDip` al soltar—, así que un toque suelto aquí no tiene
    // nada que hacer: se ignora en vez de malinterpretarlo como un punto de
    // un plano de tres puntos.
    if (state.measureMethod === 'digitize') return;

    const draft = state.draft && state.draft.kind === 'plane' ? state.draft : { kind: 'plane', coords: [] };
    const coords = [...draft.coords, p];
    // El problema de tres puntos se cierra solo al tercero: pedir además que
    // se confirme sería un paso de más en el gesto más frecuente.
    if (state.measureMethod === 'three-point' && coords.length >= 3) {
      set({ draft: null, pendingPlane: { coords, method: 'three-point' } });
      return;
    }
    set({ draft: { ...draft, coords } });
    return;
  }

  // Continuación de una línea existente: se saca del mapa, se orienta para
  // que el extremo más cercano al toque quede al final, y pasa a ser el
  // borrador. Así se sigue dibujando donde se dejó.
  if (state.extendFrom && !state.draft) {
    const src = workingFeatures().find((f) => f.properties.id === state.extendFrom);
    if (src && src.geometry.type === 'LineString') {
      pushHistory();
      const coords = src.geometry.coordinates;
      const dStart = Math.hypot(coords[0][0] - p[0], coords[0][1] - p[1]);
      const dEnd = Math.hypot(coords.at(-1)[0] - p[0], coords.at(-1)[1] - p[1]);
      const oriented = dStart < dEnd ? coords.slice().reverse() : coords.slice();
      set({
        ...workingPatch(workingFeatures().filter((f) => f.properties.id !== state.extendFrom)),
        draft: {
          kind: 'line',
          coords: [...oriented, p],
          extendedFrom: src.properties,
          ...(state.layerEdit ? { extendedLayerFeature: src } : {}),
        },
        extendFrom: null,
        selection: [],
      });
      return;
    }
    set({ extendFrom: null });
  }

  const draft = state.draft || { kind: geomKindForTool(state.tool), coords: [] };
  set({ draft: { ...markStretch(draft), coords: [...draft.coords, p] } });
}

export function appendStroke(pts) {
  // El espesor es de un solo toque; si un trazo libre llega a colarse (ver el
  // comentario de `freehandMode` en mapView.js), se descarta aquí también en
  // vez de dejarlo abrir un borrador de línea que nadie pidió.
  if (state.tool === 'navigate' || state.tool === 'select' || state.tool === 'thickness' || pts.length === 0) return;
  const draft = state.draft || { kind: geomKindForTool(state.tool), coords: [] };
  set({ draft: { ...markStretch(draft), coords: [...draft.coords, ...pts] } });
}

/** En Reshape, anota dónde empieza cada tramo, para poder quitar el último. */
function markStretch(draft) {
  return draft.kind === 'reshape'
    ? { ...draft, stretches: [...(draft.stretches || []), draft.coords.length] }
    : draft;
}

/** Quita el último tramo de la línea de Reshape: un nodo o un trazo entero. */
export function undoReshapeStretch() {
  const d = state.draft;
  if (!d || d.kind !== 'reshape') return;
  const stretches = (d.stretches || []).slice();
  const at = stretches.pop() || 0;
  set({ draft: at ? { ...d, stretches, coords: d.coords.slice(0, at) } : null });
}

/** Devuelve la línea que no llegó a redibujar nada, para seguirla. */
export function reopenReshape(linea) {
  if (state.tool !== 'reshape' || state.draft) return false;
  set({ draft: { kind: 'reshape', coords: linea.coords, stretches: linea.stretches } });
  return true;
}

export function undoVertex() {
  if (!state.draft) return;
  // La fase de ajuste del manteo no tiene "un vértice más" que quitar: la
  // traza de rumbo se dibujó entera de un solo arrastre, así que deshacer
  // aquí descarta el intento completo, igual que Discard.
  if (state.draft.kind === 'digitize-dip') {
    set({ draft: null });
    return;
  }
  const coords = state.draft.coords.slice(0, -1);
  const stretches = state.draft.stretches?.filter((i) => i < coords.length);
  if (!coords.length) {
    cancelDraft();
    return;
  }
  set({ draft: { ...state.draft, coords, ...(stretches ? { stretches } : {}) } });
}

export function cancelDraft() {
  const d = state.draft;
  // Continuar una línea de una capa la saca de la lista mientras se dibuja;
  // descartar el trazo la devuelve como estaba, no borra la fila.
  if (d && d.extendedLayerFeature && state.layerEdit) {
    set({ ...workingPatch([...state.editFeatures, d.extendedLayerFeature]), draft: null });
    return;
  }
  set({ draft: null });
}

/**
 * Abre la fase de AJUSTE del manteo del método Digitize, con la traza de
 * rumbo ya dibujada de un solo arrastre en el mapa (ver `beginStrikeDrag` en
 * `mapView.js`). `reading` empieza en `null`: todavía no hay ningún manteo
 * que congelar, solo la traza y una guía vertical de referencia que el mapa
 * dibuja sin que el store tenga que saber nada de ella.
 */
export function startDigitizeDip(p1, p2) {
  set({
    draft: {
      kind: 'digitize-dip',
      coords: [p1, p2],
      mid: lngLatMidpoint(p1, p2),
      strike: geoAzimuth(p1, p2),
      reading: null,
    },
  });
}

/**
 * Congela la lectura del método Digitize tras soltar un arrastre: el manteo,
 * su dirección y el rumbo quedan guardados en el borrador, listos para que
 * `Done` —`finishDraft()`— los convierta en la medida, o para que un nuevo
 * arrastre los vuelva a corregir.
 *
 * El RUMBO viaja aquí y no se queda fijo desde `startDigitizeDip`: arrastrar
 * al lado opuesto del que ya se había elegido no es un manteo con la misma
 * traza, es la MISMA traza leída con la regla de la mano derecha volteada
 * 180° —`resolveDipSide` en `structure.js` hace esa cuenta—, y guardar el
 * rumbo viejo con el manteo nuevo rompería la relación `dipAzimuth = rumbo +
 * 90` que el resto de la app da por cierta siempre.
 */
export function setDigitizeDipReading({ strike, dip, dipAzimuth }) {
  const d = state.draft;
  if (!d || d.kind !== 'digitize-dip') return;
  set({ draft: { ...d, strike, reading: { dip, dipAzimuth } } });
}

export function finishDraft() {
  const d = state.draft;
  if (!d) return;

  // La línea de corte no es un elemento del mapa: se publica como trabajo
  // pendiente para que la capa de aplicación (que sí puede cargar JSTS) la use.
  if (d.kind === 'cut') {
    set({
      draft: null,
      pendingCut: d.coords.length >= 2 ? { type: 'coords', coords: d.coords } : null,
    });
    return;
  }

  /*
   * El contorno del hueco tampoco es un elemento del mapa: es un área que se
   * le RESTA a un polígono y desaparece. Se piden tres vértices, los mismos
   * que un polígono, porque con dos no se encierra nada que restar.
   */
  if (d.kind === 'hole') {
    set({
      draft: null,
      pendingHole: d.coords.length >= 3 ? { coords: d.coords } : null,
    });
    return;
  }

  // La línea de reshape tampoco es un elemento del mapa: redibuja el contorno
  // de lo que esté seleccionado y desaparece.
  if (d.kind === 'reshape') {
    set({
      draft: null,
      pendingReshape: d.coords.length >= 2 ? { coords: d.coords, stretches: d.stretches } : null,
    });
    return;
  }

  // La traza del perfil tampoco se guarda como elemento: es una pregunta sobre
  // el terreno, no algo cartografiado. El muestreo del DEM es asíncrono, así
  // que se publica y la capa de aplicación la resuelve.
  if (d.kind === 'profile') {
    set({
      draft: null,
      pendingProfile: d.coords.length >= 2 ? { coords: d.coords } : null,
    });
    return;
  }

  // Los puntos de una medida estructural tampoco se guardan tal cual: lo que
  // queda en el mapa es el símbolo de rumbo/manteo que sale de ellos.
  if (d.kind === 'plane') {
    set({
      draft: null,
      pendingPlane:
        d.coords.length >= 3 ? { coords: d.coords, method: state.measureMethod } : null,
    });
    return;
  }

  /*
   * Digitalizado desde el mapa: rumbo, manteo y punto ya están resueltos —no
   * hay DEM que muestrear ni geometría que ajustar—, así que Done crea la
   * medida directamente, igual que el método manual. Sin ninguna lectura
   * congelada todavía (`reading` sigue en `null` porque nunca se soltó un
   * arrastre) no hay nada que crear: el botón Done está apagado para ese
   * caso (ver `renderToolbar` en `ui.js`), y si de todos modos se llega aquí
   * —por ejemplo con el atajo de teclado— simplemente se descarta el intento
   * en vez de guardar una medida sin manteo.
   */
  if (d.kind === 'digitize-dip') {
    if (d.reading) {
      createMeasurement({
        lngLat: d.mid,
        strike: d.strike,
        dip: d.reading.dip,
        dipAzimuth: d.reading.dipAzimuth,
        method: 'digitize',
      });
    }
    set({ draft: null });
    return;
  }

  const minPts = d.kind === 'polygon' ? 3 : 2;
  if (d.coords.length < minPts) {
    set({ draft: null });
    return;
  }
  if (state.layerEdit) {
    const geometry =
      d.kind === 'polygon'
        ? { type: 'Polygon', coordinates: [[...d.coords, d.coords[0]]] }
        : { type: 'LineString', coordinates: d.coords };
    if (d.extendedLayerFeature) {
      // La línea continuada sigue siendo su fila, con su geometría nueva. El
      // historial ya guardó el estado anterior al empezar a continuarla.
      set({ ...workingPatch([...workingFeatures(), { ...d.extendedLayerFeature, geometry }]), draft: null });
    } else addToEditedLayer(geometry);
    return;
  }
  const id = newId();
  // Al continuar una línea existente se heredan sus atributos.
  const inherited = d.extendedFrom || {};
  const common = {
    ...inherited,
    id,
    kind: d.kind,
    // Provisional: en una línea el tipo definitivo se resuelve más abajo
    // (heredado o el de la paleta), y con él se reajusta la certeza.
    certainty: inherited.certainty ?? state.certainty,
    opacity: inherited.opacity ?? 1,
    createdAt: Date.now(),
  };

  let feature;
  if (d.kind === 'polygon') {
    const unit = state.units.find((u) => u.id === state.polygonType);
    feature = {
      type: 'Feature',
      id,
      properties: {
        ...common,
        type: state.polygonType,
        unit: unit ? unit.name : '',
        code: unit ? unit.code : '',
      },
      geometry: { type: 'Polygon', coordinates: [[...d.coords, d.coords[0]]] },
    };
  } else {
    const type = inherited.type ?? state.lineType;
    feature = {
      type: 'Feature',
      id,
      properties: { ...common, type, certainty: certaintyFor(type, common.certainty) },
      geometry: { type: 'LineString', coordinates: d.coords },
    };
  }

  pushHistory();
  set({ features: [...state.features, feature], draft: null });
}

export function deleteLastFeature() {
  if (state.layerEdit) return;
  // El último que se puede tocar: lo de un dataset cerrado no se borra así.
  const locked = lockedStraboKeys();
  let i = state.features.length - 1;
  while (i >= 0 && isLockedFeature(state.features[i], locked)) i--;
  if (i < 0) return;
  pushHistory();
  set({ features: [...state.features.slice(0, i), ...state.features.slice(i + 1)] });
}

/* ---------- selección, cortar y unir ---------- */

/**
 * Línea que una selección deja lista para continuarse: exactamente una, y de
 * tipo LineString. Con dos es ambiguo por qué extremo seguir, y un polígono no
 * tiene extremos.
 */
function extendCandidate(selection) {
  if (selection.length !== 1) return null;
  const sel = workingFeatures().find((f) => f.properties.id === selection[0]);
  return sel && sel.geometry.type === 'LineString' ? sel.properties.id : null;
}

/**
 * Rearma la continuación al cambiar la selección.
 *
 * Sin esto, continuar una línea solo funcionaba entrando a la herramienta
 * **Línea** DESPUÉS de haberla seleccionado. Si ya se estaba en Línea —que es
 * lo normal cuando se está cartografiando— seleccionar otra no marcaba nada y
 * el siguiente clic empezaba una línea nueva: exactamente el síntoma de "la
 * extensión no funciona".
 *
 * Con un borrador abierto no se toca: la selección no debe secuestrar un trazo
 * que ya está en curso.
 */
function extendPatch(selection) {
  if (state.tool !== 'line' || state.draft) return {};
  return { extendFrom: extendCandidate(selection) };
}

/*
 * La selección es la puerta de casi toda la edición —borrar, cortar, unir,
 * nodos, cambiar el tipo—, así que lo de un dataset con el candado cerrado se
 * queda fuera aquí, en un solo sitio, y no en cada herramienta.
 */
export function toggleSelection(id) {
  const selection = state.selection.includes(id)
    ? state.selection.filter((x) => x !== id)
    : sinCerrados([...state.selection, id]);
  set({ selection, ...extendPatch(selection) });
}

export const setAddingToSelection = (addingToSelection) => set({ addingToSelection });

export function clearSelection() {
  set({ selection: [], extendFrom: null });
}

export function setSelection(ids) {
  const selection = sinCerrados(Array.from(new Set(ids)));
  set({ selection, ...extendPatch(selection) });
}

export function selectedFeatures() {
  const ids = new Set(state.selection);
  return workingFeatures().filter((f) => ids.has(f.properties.id));
}

export function clearPendingReshape() {
  set({ pendingReshape: null });
}

/**
 * Arranca una medida de espesor desde una medida de rumbo y manteo.
 *
 * La orientación sale de la medida seleccionada y no se vuelve a pedir: el
 * espesor es la separación proyectada sobre la normal a ESA capa, así que
 * medirlo desde un punto sin orientación no significaría nada.
 */
export function startThickness(id) {
  const f = state.features.find((x) => x.properties.id === id);
  if (!f || f.geometry.type !== 'Point') return false;
  const { strike, dip } = f.properties;
  if (!Number.isFinite(Number(strike)) || !Number.isFinite(Number(dip))) return false;
  set({
    tool: 'thickness',
    draft: null,
    thickness: null,
    pendingThickness: null,
    thicknessFrom: {
      id,
      lngLat: f.geometry.coordinates,
      strike: Number(strike),
      dip: Number(dip),
      quality: f.properties.quality || null,
    },
  });
  return true;
}

/* ---------- perfil estructural ---------- */

/**
 * Pide construir el corte a partir de una traza.
 *
 * `measurementIds` es SIEMPRE la selección explícita de quien pide el corte:
 * un corte sin nada elegido no construye nada, en vez de adivinar "todo lo
 * que caiga cerca" — ver `beginPickDips`, que es el único camino normal hasta
 * aquí desde la interfaz.
 */
export function requestSection({ coords, measurementIds, maxOffset = null, projection = null }) {
  if (!Array.isArray(coords) || coords.length < 2) return false;
  // Un arreglo vacío es válido —un corte recién abierto, solo con
  // topografía, antes de que se pida "Project dips"—; lo que no vale es
  // `null`/`undefined`, que era como se pedía antes "todo lo que caiga
  // cerca" y es justo lo que ya no se quiere adivinar.
  if (!Array.isArray(measurementIds)) return false;
  set({ pendingSection: { coords, measurementIds, maxOffset, projection } });
  return true;
}

export function clearPendingSection() {
  set({ pendingSection: null });
}

const sameCoords = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function setSection(section) {
  // Reconstruir el corte (p. ej. al proyectar otros manteos) no debe tirar lo
  // dibujado ni los contactos ya proyectados sobre la misma traza.
  const prev = state.section;
  const mismo = prev && sameCoords(prev.coords, section.coords);
  set({
    section: {
      ...section,
      ink: section.ink && section.ink.length ? section.ink : mismo ? prev.ink || [] : [],
      contacts: section.contacts && section.contacts.length ? section.contacts : mismo ? prev.contacts || [] : [],
    },
    pendingSection: null,
  });
}

/* ---------- dibujo a mano sobre el corte ---------- */

export function addInkStroke(stroke) {
  const sec = state.section;
  if (!sec) return;
  set({ section: { ...sec, ink: [...(sec.ink || []), stroke] } });
}

export function removeInkStrokes(ids) {
  const sec = state.section;
  if (!sec || !ids.length) return;
  const quitar = new Set(ids);
  set({ section: { ...sec, ink: (sec.ink || []).filter((t) => !quitar.has(t.id)) } });
}

export function undoInkStroke() {
  const sec = state.section;
  if (!sec || !(sec.ink || []).length) return;
  set({ section: { ...sec, ink: sec.ink.slice(0, -1) } });
}

export function clearInk() {
  const sec = state.section;
  if (!sec || !(sec.ink || []).length) return;
  set({ section: { ...sec, ink: [] } });
}

/* ---------- contactos proyectados sobre el corte ---------- */

export function beginPickBand({ coords, width }) {
  if (!Array.isArray(coords) || coords.length < 2) return false;
  set({ pickBand: { coords, width: width > 0 ? width : 500 } });
  return true;
}

export function setBandWidth(width) {
  if (!state.pickBand || !(width > 0)) return;
  set({ pickBand: { ...state.pickBand, width } });
}

export function cancelPickBand() {
  set({ pickBand: null });
}

export function setSectionContacts(contacts, bandwidth) {
  const sec = state.section;
  if (!sec) return;
  set({ section: { ...sec, contacts, bandwidth }, pickBand: null });
}

export function toggleContact(index) {
  const sec = state.section;
  if (!sec || !sec.contacts[index]) return;
  set({
    section: {
      ...sec,
      contacts: sec.contacts.map((c, i) => (i === index ? { ...c, enabled: !c.enabled } : c)),
    },
  });
}

/* ---------- perfiles guardados ---------- */

const plainSection = (sec) => {
  const { trace, ...rest } = sec;
  return JSON.parse(JSON.stringify(rest));
};

export function saveCurrentSection(name) {
  const sec = state.section;
  if (!sec) return null;
  const id = `sec-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  const entry = {
    id,
    name: name || `Profile ${state.savedSections.length + 1}`,
    savedAt: new Date().toISOString(),
    data: plainSection(sec),
  };
  set({ savedSections: [...state.savedSections, entry] });
  return entry;
}

export function deleteSavedSection(id) {
  set({ savedSections: state.savedSections.filter((e) => e.id !== id) });
}

export function renameSavedSection(id, name) {
  set({ savedSections: state.savedSections.map((e) => (e.id === id ? { ...e, name } : e)) });
}

export function setShowSavedSections(show) {
  set({ showSavedSections: !!show });
}

export function loadSavedSections(list) {
  const ok = Array.isArray(list)
    ? list.filter((e) => e && e.id && e.data && Array.isArray(e.data.coords) && e.data.coords.length >= 2)
    : [];
  set({ savedSections: ok });
}

/** Reabre un perfil guardado como el corte actual. */
export function openSavedSection(id) {
  const e = state.savedSections.find((x) => x.id === id);
  if (!e) return null;
  const data = JSON.parse(JSON.stringify(e.data));
  const section = { ...data, trace: new SectionTrace(data.coords), ink: data.ink || [], contacts: data.contacts || [] };
  set({ section, pendingSection: null, pickDips: null });
  return section;
}

export function clearSection() {
  set({ section: null, pendingSection: null });
}

/** Recuerda el método de proyección elegido, para la próxima vez que se pida. */
export function setDipProjection(patch) {
  set({ dipProjection: { ...state.dipProjection, ...patch } });
}

/**
 * Abre el modo de selección: sale al mapa con la herramienta Elegir puesta y
 * la selección vacía, a la espera de que se marquen los manteos que van al
 * corte. `coords` es la traza del perfil sobre la que se va a proyectar.
 */
export function beginPickDips({ coords, method, trend, plunge }) {
  if (!Array.isArray(coords) || coords.length < 2) return false;
  // `setTool` es quien sabe cerrar un borrador a medias, soltar el ancla de
  // espesor pendiente, etc. — los mismos efectos que cualquier otro cambio de
  // herramienta necesita, y que poner `tool` a mano aquí se saltaría.
  setTool('select');
  set({ selection: [] });
  // El corte que ya hubiera NO se borra: si se cancela la selección, se
  // recupera tal cual estaba (ver `renderSectionPanel`, que oculta la vista
  // mientras `pickDips` está puesto sin tocar `section`).
  set({ pickDips: { coords, method, trend, plunge } });
  return true;
}

export function cancelPickDips() {
  set({ pickDips: null });
}

/**
 * Cierra la selección y pide el corte con lo elegido. Sin nada seleccionado
 * no hay qué proyectar, así que no hace nada y deja el modo puesto: quien
 * llama decide si eso merece un aviso.
 */
export function confirmPickDips() {
  const pick = state.pickDips;
  if (!pick || state.selection.length === 0) return false;
  const ok = requestSection({
    coords: pick.coords,
    measurementIds: state.selection.slice(),
    maxOffset: null,
    projection: { method: pick.method, trend: pick.trend, plunge: pick.plunge },
  });
  if (ok) set({ pickDips: null });
  return ok;
}

/** Enciende o apaga una intersección del corte. */
export function toggleIntersection(index) {
  const sec = state.section;
  if (!sec || !sec.intersections[index]) return;
  const intersections = sec.intersections.map((x, i) =>
    i === index ? { ...x, enabled: !x.enabled } : x,
  );
  set({ section: { ...sec, intersections } });
}

/** Enciende o apaga todas de una vez; con veinte, ir una a una es inviable. */
export function setAllIntersections(enabled) {
  const sec = state.section;
  if (!sec) return;
  set({ section: { ...sec, intersections: sec.intersections.map((x) => ({ ...x, enabled })) } });
}

export function setSectionOpts(patch) {
  set({ sectionOpts: { ...state.sectionOpts, ...patch } });
}

export function clearPendingThickness() {
  set({ pendingThickness: null });
}

export function setThickness(thickness) {
  set({ thickness, pendingThickness: null });
}

export function clearThickness() {
  set({ thickness: null, thicknessFrom: null, pendingThickness: null });
}

/* ---------- traza de un plano sobre el terreno ---------- */

/** Publica la traza recién calculada para que el mapa la enseñe. */
export function setPlaneTrace(planeTrace) {
  set({ planeTrace });
}

export function clearPlaneTrace() {
  set({ planeTrace: null });
}

/**
 * Convierte la traza en una línea del dibujo, ya con su tipo.
 *
 * Nace como cualquier otra línea —mismo `kind`, misma certeza, mismo
 * historial— y desde ese momento se edita, se mueve y se borra igual. Lo único
 * que la distingue es su procedencia, que se guarda en las propiedades: quien
 * abra el GeoPackage dentro de un año tiene derecho a saber que ese contacto
 * no se caminó, se proyectó desde una medida y un modelo de elevación.
 */
export function createTraceLine({ coords, type, certainty, source = {} }) {
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const id = newId();
  const tipo = type || state.lineType;
  const feature = {
    type: 'Feature',
    id,
    properties: {
      id,
      kind: 'line',
      type: tipo,
      certainty: certaintyFor(tipo, certainty || state.certainty),
      opacity: 1,
      method: 'dem-trace',
      ...source,
      createdAt: Date.now(),
    },
    geometry: { type: 'LineString', coordinates: coords.map((c) => [c[0], c[1]]) },
  };
  pushHistory();
  set({ features: [...state.features, feature], planeTrace: null, selection: [id], draft: null });
  return feature;
}

export function clearPendingHole() {
  set({ pendingHole: null });
}

export function clearPendingCut() {
  set({ pendingCut: null });
}

/* ---------- medidas estructurales ---------- */

export const setMeasureMethod = (measureMethod) =>
  set({ measureMethod, draft: null, deviceReading: null, measurePlace: null, pendingDip: null });
/** `null` (preguntar), `'tap'` o `'gps'`: ver `measurePlace`. */
export const setMeasurePlace = (place) =>
  set({ measurePlace: place === 'tap' || place === 'gps' ? place : null });
export const setMeasureType = (measureType) => set({ measureType });
export const setMeasureOverturned = (measureOverturned) => set({ measureOverturned });
export const setMeasureFaultSense = (sense) =>
  set({ measureFaultSense: sanitizeFaultSense(sense) || 'normal' });
export const setMeasureUnit = (measureUnit) => set({ measureUnit });
/** La capa de aplicación publica aquí lo que van diciendo los sensores. */
export const setDeviceReading = (deviceReading) => set({ deviceReading });
/** Fija (o descarta, con `null`) la posición del dato manual: ver `pendingDip`. */
export function setPendingDip(pending) {
  if (!pending) {
    set({ pendingDip: null });
    return;
  }
  const { lngLat, quality = {} } = pending;
  if (!Array.isArray(lngLat) || !Number.isFinite(lngLat[0]) || !Number.isFinite(lngLat[1])) return;
  set({ pendingDip: { lngLat: [lngLat[0], lngLat[1]], quality } });
}
/** Crea la medida en `pendingDip` con el rumbo (RHR) y manteo ya escritos. */
export function commitPendingDip({ strike, dip }) {
  const pending = state.pendingDip;
  if (!pending) return null;
  return createMeasurement({ ...pending, strike, dip, method: 'manual' });
}
export const setPlaneNotation = (n) => set({ planeNotation: guardarNotacion(n) });
export const setMeasureLine = (measureLine) => set({ measureLine: !!measureLine });
export const setManualTrend = (manualTrend) => set({ manualTrend: norm360(Number(manualTrend) || 0) });
export const setManualPlunge = (manualPlunge) => set({ manualPlunge: clampPlunge(manualPlunge) });
export const setMeasureLineMode = (mode) => set({ measureLineMode: mode === 'rake' ? 'rake' : 'trend' });
export const setManualRake = (manualRake) => set({ manualRake: clampRake(manualRake) });

/** El rake vive en [0, 180]: de 180 en adelante es la misma línea al revés. */
function clampRake(deg) {
  const v = Number(deg);
  return Number.isFinite(v) ? Math.min(180, Math.max(0, v)) : 0;
}
export const setMeasureQuality = (q) => set({ measureQuality: sanitizeQuality(q) });

/**
 * Deja coherentes los campos de la línea de una medida: solo Flt y S₁ la
 * llevan, y el rake y el desajuste se recalculan de rumbo, manteo y línea.
 */
function syncLineProps(props) {
  const limpiar = () => {
    for (const k of ['lineTrend', 'linePlunge', 'rake', 'lineMisfit', 'lineRake', 'lineInput']) delete props[k];
    return props;
  };
  if (!LINE_KIND_BY_STRUCTURE[props.type]) return limpiar();
  /*
   * MEDIDA COMO RAKE: el rake es el dato, y trend/plunge se DERIVAN de él y
   * del plano. Si después se corrige el rumbo o el manteo, la línea sigue al
   * plano con el mismo rake —que es lo que se midió—, en vez de quedarse fija
   * en el espacio y salirse del plano.
   */
  if (props.lineInput === 'rake' && Number.isFinite(props.lineRake)) {
    const l = lineFromRake(props.strike, props.dip, props.lineRake);
    props.lineTrend = Math.round(norm360(l.trend) * 10) / 10;
    props.linePlunge = Math.round(l.plunge * 10) / 10;
    props.rake = props.lineRake;
    props.lineMisfit = 0;
    return props;
  }
  if (!Number.isFinite(props.lineTrend) || !Number.isFinite(props.linePlunge)) return limpiar();
  if (props.lineInput === 'rake') props.lineInput = 'trend';
  delete props.lineRake;
  const r = lineOnPlane(props.strike, props.dip, props.lineTrend, props.linePlunge);
  if (r) {
    props.rake = Math.round(r.rake * 10) / 10;
    props.lineMisfit = Math.round(r.misfit * 10) / 10;
  }
  return props;
}

export function clearPendingPlane() {
  set({ pendingPlane: null });
}

export function setStructureStyle(patch) {
  set({ structureStyle: sanitizeStructureStyle({ ...state.structureStyle, ...patch }) });
}

const norm360 = (deg) => {
  const v = Number(deg);
  return Number.isFinite(v) ? ((v % 360) + 360) % 360 : 0;
};

/** El manteo de un plano vive en [0, 90]: 91° no es un plano, es otro rumbo. */
const clampDip = (deg) => {
  const v = Number(deg);
  return Number.isFinite(v) ? Math.min(90, Math.max(0, v)) : 0;
};

/**
 * Crea un punto de medida estructural.
 *
 * Es la primera geometría de PUNTO del modelo: hasta aquí solo había líneas y
 * polígonos. `geomKind: 'measurement'` la distingue de cualquier otro punto que
 * pudiera entrar por un GeoPackage ajeno, y es lo que filtran tanto las capas
 * del símbolo como la exportación.
 *
 * Los campos de calidad (`strikeSd`, `dipSd`, `rms`, `baseline`…) viajan con el
 * dato y no solo en pantalla: un manteo calculado sobre el DEM sin su
 * incertidumbre al lado es un número que después nadie sabe si puede usar.
 */
export function createMeasurement({
  lngLat,
  strike,
  dip,
  dipAzimuth,
  type,
  overturned,
  faultSense,
  method = 'manual',
  quality = {},
  note = '',
  unitId,
  line,
  rating,
  removeIds = [],
  dipLayer = null,
}) {
  const id = newId();
  const rumbo = norm360(strike);
  const manteo = clampDip(dip);
  // La unidad activa en la paleta se hereda, igual que el tipo de superficie o
  // el volcamiento; no asignar ninguna ('none' en la paleta) es tan válido
  // como asignar una, así que `unit` solo entra en las propiedades cuando de
  // verdad hay una.
  // `unitId` distingue "no se pasó" (hereda la paleta) de "se pasó null"
  // (sin unidad a propósito): `??` los trataría igual, y un `null` explícito
  // dejaría de poder forzar "sin unidad" cuando la paleta sí tiene una activa.
  const unit = state.units.find((u) => u.id === (unitId !== undefined ? unitId : state.measureUnit));
  const tipo = type ?? state.measureType;
  // Solo un plano de falla lleva sentido de movimiento: en una estratificación
  // no significaría nada, y guardarlo igual lo haría viajar a StraboSpot.
  const sentido =
    tipo === 'fault-plane'
      ? sanitizeFaultSense(faultSense ?? state.measureFaultSense) || 'normal'
      : '';
  const feature = {
    type: 'Feature',
    id,
    properties: {
      id,
      kind: 'point',
      geomKind: 'measurement',
      type: tipo,
      ...(sentido ? { faultSense: sentido } : {}),
      strike: rumbo,
      dip: manteo,
      dipAzimuth: Number.isFinite(dipAzimuth) ? norm360(dipAzimuth) : norm360(rumbo + 90),
      overturned: overturned ?? state.measureOverturned,
      method,
      // Una medida es siempre observada: no existe un rumbo "inferido".
      certainty: 'observed',
      opacity: 1,
      note,
      ...(unit ? { unitId: unit.id, unit: unit.name, code: unit.code } : {}),
      ...quality,
      // `{key, name}` de una capa de medidas propia; sin él, va a la de siempre.
      ...(dipLayer ? { dipLayer: dipLayer.key, dipLayerName: dipLayer.name } : {}),
      createdAt: Date.now(),
    },
    geometry: { type: 'Point', coordinates: [lngLat[0], lngLat[1]] },
  };
  // La línea (estría o lineación) se hereda de la paleta si no se pasó otra,
  // y solo en las superficies que la admiten.
  // `line` es `{trend, plunge, input?}` o `{rake}`; si no se pasa, sale de la
  // paleta: trend/plunge o rake, según cómo se eligió escribirla.
  let linea = line;
  if (linea === undefined) {
    if (!state.measureLine) linea = null;
    else if (state.measureLineMode === 'rake') linea = { rake: state.manualRake };
    else linea = { trend: state.manualTrend, plunge: state.manualPlunge };
  }
  if (linea && LINE_KIND_BY_STRUCTURE[tipo]) {
    if (Number.isFinite(Number(linea.rake)) && linea.rake !== null) {
      feature.properties.lineInput = 'rake';
      feature.properties.lineRake = clampRake(linea.rake);
    } else {
      feature.properties.lineInput = linea.input === 'edge' ? 'edge' : 'trend';
      feature.properties.lineTrend = norm360(Math.round((Number(linea.trend) || 0) * 10) / 10);
      feature.properties.linePlunge = clampPlunge(Math.round(Number(linea.plunge) * 10) / 10);
    }
  }
  syncLineProps(feature.properties);
  const calidad = sanitizeQuality(rating !== undefined ? rating : state.measureQuality);
  if (calidad !== null) feature.properties.quality = calidad;
  pushHistory();
  /*
   * Colocada la medida, la herramienta vuelve a ELEGIR.
   *
   * Un rumbo y manteo se toma de uno en uno y se confirma de uno en uno: lo
   * que sigue a colocarlo es mirar qué quedó, no colocar otro a ciegas.
   * Dejando puesta la herramienta de medir, el siguiente toque en el mapa
   * creaba una medida más —normalmente sin querer, al ir a tocar la que se
   * acababa de poner—. El tipo de superficie y la unidad ya se eligieron en
   * la paleta ANTES de tocar el mapa; corregirlos después, si hace falta, es
   * cosa del menú de propiedades (mantener pulsado), no de un cuadro que
   * los vuelva a preguntar.
   *
   * `selection` queda en la medida nueva, así que Elegir la muestra ya
   * seleccionada.
   */
  // `removeIds`: los datos que esta medida sustituye (el promedio de varios
  // planos), en el mismo paso de historial que su creación.
  const quitar = new Set(removeIds);
  set({
    features: [...state.features.filter((f) => !quitar.has(f.properties.id)), feature],
    draft: null,
    selection: [id],
    pendingPlane: null,
    pendingDip: null,
    tool: 'select',
    measurePlace: null,
  });
  return feature;
}

/** Lo que hay que encender para que una capa se vea: ella y sus grupos. */
function showLayerPatch(id) {
  const fila = state.layers.find((l) => l.id === id);
  if (!fila) return {};
  const apagados = new Set(
    (fila.groupId ? groupChain(fila.groupId, state.layerGroups) : [])
      .filter((g) => g.visible === false)
      .map((g) => g.id),
  );
  return {
    layers: fila.visible ? state.layers : state.layers.map((l) => (l === fila ? { ...l, visible: true } : l)),
    layerGroups: apagados.size
      ? state.layerGroups.map((g) => (apagados.has(g.id) ? { ...g, visible: true } : g))
      : state.layerGroups,
  };
}

/** Enciende una capa, y los grupos que la tapan. */
export function showLayer(id) {
  const fila = state.layers.find((l) => l.id === id);
  if (fila && !layerEffectiveVisible(fila)) set(showLayerPatch(id));
}

/** Las capas donde se puede guardar un plano promedio, además de una nueva. */
export function averageTargets() {
  return {
    drawing: state.layers.filter((l) => l.kind === 'dips' || l.kind === DIP_LAYER_KIND),
    imported: state.layers.filter(
      (l) => l.kind === 'imported' && acceptsMeasurements(state.imported.find((x) => x.id === l.id)),
    ),
  };
}

/**
 * Guarda un plano promedio (`averageMeasurements`) donde se eligió.
 *
 * `target` es `{newLayer: nombre}` o `{layerId}`. Los datos fuente que se
 * pidan quitar van en el mismo paso de historial; los de un dataset de
 * StraboSpot con el candado cerrado se quedan.
 *
 * @returns {null|{layerId: string, label: string, imported: boolean, removed: number}} null si
 *   la capa elegida ya no existe
 */
export function saveAverage(avg, target, { removeSources = false } = {}) {
  finishLayerEdit();
  const cerrados = lockedStraboKeys();
  const fuente = new Set(removeSources ? avg.sourceIds : []);
  const removeIds = state.features
    .filter((f) => fuente.has(f.properties.id) && !isLockedFeature(f, cerrados))
    .map((f) => f.properties.id);

  const fila = target.layerId ? state.layers.find((l) => l.id === target.layerId) : null;
  if (target.layerId && !fila) return null;

  if (fila && fila.kind === 'imported') {
    const capa = state.imported.find((l) => l.id === fila.id);
    if (!acceptsMeasurements(capa)) return null;
    const unidad = state.units.find((u) => u.id === avg.unitId);
    const nuevo = newWorking({ type: 'Point', coordinates: [...avg.lngLat] }, fieldsOf(capa));
    Object.assign(
      nuevo.src.properties,
      averageRow(capa, { ...avg, unit: unidad && unidad.name, code: unidad && unidad.code }),
    );
    const editada = commitWorking(capa, capa, [...startWorking(capa), nuevo]);
    const quitar = new Set(removeIds);
    pushHistorySnapshot({ importedLayer: capa, ...(quitar.size ? { features: state.features } : {}) });
    set({
      imported: withLayerData(editada),
      ...(quitar.size ? { features: state.features.filter((f) => !quitar.has(f.properties.id)) } : {}),
      selection: [],
      ...showLayerPatch(fila.id),
    });
    return { layerId: fila.id, label: fila.label, imported: true, removed: quitar.size };
  }

  let dipLayer = null;
  if (!fila) dipLayer = { key: newId(), name: cleanLayerName(target.newLayer) || 'Averages' };
  else if (fila.kind === DIP_LAYER_KIND) dipLayer = { key: fila.dipLayer, name: fila.label };
  createMeasurement({
    lngLat: avg.lngLat,
    strike: avg.strike,
    dip: avg.dip,
    type: avg.type,
    overturned: avg.overturned,
    faultSense: avg.faultSense,
    unitId: avg.unitId,
    line: null,
    method: 'average',
    note: avg.notes,
    quality: { avgN: avg.n, avgStrikeSd: avg.strikeSd, avgDipSd: avg.dipSd },
    removeIds,
    dipLayer,
  });
  if (fila) set(showLayerPatch(fila.id));
  return {
    layerId: fila ? fila.id : dipLayerId(dipLayer.key),
    label: fila ? fila.label : dipLayer.name,
    imported: false,
    removed: removeIds.length,
  };
}

const cleanLayerName = (name) => String(name || '').trim().slice(0, 200);

/** Cambia el nombre de una capa de medidas propia. Se puede deshacer. */
export function renameDipLayer(key, name) {
  const n = cleanLayerName(name);
  if (!n) return;
  finishLayerEdit();
  pushHistory();
  set({
    features: state.features.map((f) =>
      dipLayerOf(f) === key ? { ...f, properties: { ...f.properties, dipLayerName: n } } : f,
    ),
  });
}

/** Quita una capa de medidas propia, con sus medidas. Se puede deshacer. */
export function removeDipLayer(key) {
  finishLayerEdit();
  pushHistory();
  set({ features: state.features.filter((f) => dipLayerOf(f) !== key), selection: [] });
}

/* ---------- puntos de control ---------- */

export const setControlPointStyle = (patch) =>
  set({ controlPointStyle: sanitizeControlPointStyle({ ...state.controlPointStyle, ...patch }) });

const texto = (v) => (v === undefined || v === null ? '' : String(v));

/**
 * Escribe en la paleta del punto siguiente.
 *
 * El propósito se valida contra la lista cerrada: es lo que va al formulario de
 * StraboSpot en la subida, y un valor de fuera de su lista llega allá como un
 * campo vacío. Cualquier otra cosa se guarda como texto tal cual.
 */
export function setControlPointField(patch = {}) {
  const next = {};
  if (patch.unit !== undefined) next.controlPointUnit = patch.unit || null;
  if (patch.purpose !== undefined) {
    next.controlPointPurpose = PURPOSE_BY_ID.has(patch.purpose) ? patch.purpose : '';
  }
  if (patch.name !== undefined) next.controlPointName = texto(patch.name);
  if (Array.isArray(patch.samples)) {
    // Sin recortar: es lo que se está escribiendo. Se recorta al guardar.
    next.controlPointSamples = patch.samples.map((m) => ({
      sampleId: texto(m && m.sampleId),
      sampleDescription: texto(m && m.sampleDescription),
      purpose: m && PURPOSE_BY_ID.has(m.purpose) ? m.purpose : '',
    }));
  }
  /*
   * `sampleId` y `sampleDescription` sueltos escriben en la PRIMERA muestra
   * (creándola si no hay ninguna): es la forma de la paleta de cuando solo
   * cabía una, y la que siguen usando quienes no necesitan más.
   */
  if (patch.sampleId !== undefined || patch.sampleDescription !== undefined) {
    const filas = [...(next.controlPointSamples || state.controlPointSamples)];
    const primera = filas[0] || {
      sampleId: '',
      sampleDescription: '',
      purpose: next.controlPointPurpose !== undefined ? next.controlPointPurpose : state.controlPointPurpose,
    };
    filas[0] = {
      ...primera,
      ...(patch.sampleId !== undefined ? { sampleId: texto(patch.sampleId) } : {}),
      ...(patch.sampleDescription !== undefined ? { sampleDescription: texto(patch.sampleDescription) } : {}),
    };
    next.controlPointSamples = filas;
  }
  if (patch.note !== undefined) next.controlPointNote = texto(patch.note);
  if (patch.prefix !== undefined) next.controlPointPrefix = texto(patch.prefix).trim();
  if (patch.samplePrefix !== undefined) next.controlPointSamplePrefix = texto(patch.samplePrefix).trim();
  set(next);
}

/**
 * El código que tocaría a la siguiente muestra con el prefijo de muestras
 * puesto, contando también las filas del formulario abierto (`extraIds`).
 */
export const nextSampleName = (extraIds = state.controlPointSamples.map((m) => m.sampleId)) =>
  nextSampleCode(state.features, state.controlPointSamplePrefix, extraIds);

/**
 * Añade una fila de muestra al formulario del punto siguiente, con el código
 * correlativo si hay prefijo y el último propósito usado.
 */
export function addPendingSample() {
  const fila = { sampleId: nextSampleName(), sampleDescription: '', purpose: state.controlPointPurpose };
  set({ controlPointSamples: [...state.controlPointSamples, fila] });
  return fila;
}

/** Cambia una fila de muestra del formulario. */
export function updatePendingSample(index, patch = {}) {
  if (!state.controlPointSamples[index]) return;
  const next = {};
  const fila = { ...state.controlPointSamples[index] };
  if (patch.sampleId !== undefined) fila.sampleId = texto(patch.sampleId);
  if (patch.sampleDescription !== undefined) fila.sampleDescription = texto(patch.sampleDescription);
  if (patch.purpose !== undefined) {
    fila.purpose = PURPOSE_BY_ID.has(patch.purpose) ? patch.purpose : '';
    // El último propósito elegido es el que hereda la próxima fila.
    next.controlPointPurpose = fila.purpose;
  }
  next.controlPointSamples = state.controlPointSamples.map((m, i) => (i === index ? fila : m));
  set(next);
}

/** Quita una fila de muestra del formulario. */
export function removePendingSample(index) {
  set({ controlPointSamples: state.controlPointSamples.filter((_, i) => i !== index) });
}

/** El código que tocaría ahora con el prefijo puesto, o '' sin prefijo. */
export const nextControlPointName = () =>
  nextControlPointCode(state.features, state.controlPointPrefix);

/**
 * Al abrir el formulario de un punto nuevo, el Name llega con el código
 * correlativo si hay prefijo y no se había escrito ya otro a mano.
 */
function autoName() {
  if (state.pendingControlPoint || state.controlPointName.trim()) return {};
  const code = nextControlPointName();
  return code ? { controlPointName: code } : {};
}

/**
 * Crea un punto de control donde se tocó, con lo que llevara escrito la paleta.
 *
 * La fecha y la hora no se piden: `createdAt` las estampa aquí, que es el
 * instante en que se está en el afloramiento, y la exportación las formatea.
 * Pedirlas sería pedir que se copie a mano lo que el reloj ya sabe, y encima
 * tarde: al volver del terreno.
 */
export function createControlPoint({
  lngLat,
  unitId,
  name,
  samples,
  sampleId,
  sampleDescription,
  purpose,
  note,
  altitude,
} = {}) {
  if (!Array.isArray(lngLat) || !Number.isFinite(lngLat[0]) || !Number.isFinite(lngLat[1])) {
    return null;
  }
  const id = newId();
  // Igual que en una medida, `unitId` distingue "no se pasó" —hereda la
  // paleta— de "se pasó null", que es no etiquetar el punto a propósito.
  const unit = state.units.find(
    (u) => u.id === (unitId !== undefined ? unitId : state.controlPointUnit),
  );
  /*
   * Las muestras: las que se pasen, o las del formulario. Pasar `sampleId`,
   * `sampleDescription` o `purpose` sueltos describe un punto de UNA muestra,
   * como antes de que hubiera lista.
   */
  let muestras;
  if (Array.isArray(samples)) muestras = samples;
  else if (sampleId !== undefined || sampleDescription !== undefined || purpose !== undefined) {
    const base = state.controlPointSamples[0] || {};
    muestras = [
      {
        sampleId: sampleId !== undefined ? sampleId : base.sampleId,
        sampleDescription: sampleDescription !== undefined ? sampleDescription : base.sampleDescription,
        purpose: purpose !== undefined ? purpose : base.purpose,
      },
    ];
  } else muestras = state.controlPointSamples;
  muestras = muestras.map((m) => {
    const limpia = sanitizeSample(m);
    return { ...limpia, purpose: PURPOSE_BY_ID.has(limpia.purpose) ? limpia.purpose : '' };
  });
  const feature = {
    type: 'Feature',
    id,
    properties: {
      id,
      kind: 'point',
      geomKind: CONTROL_POINT_KIND,
      // El nombre del PUNTO —la estación, el afloramiento— y no el de la
      // muestra: un punto sin muestra sigue necesitando cómo llamarse.
      name:
        texto(name !== undefined ? name : state.controlPointName).trim() ||
        (name === undefined ? nextControlPointName() : ''),
      note: texto(note !== undefined ? note : state.controlPointNote).trim(),
      // Lo que se anota estando ahí es siempre observado; no existe un punto de
      // control inferido.
      certainty: 'observed',
      opacity: 1,
      ...(unit ? { unitId: unit.id, unit: unit.name, code: unit.code } : {}),
      ...(Number.isFinite(altitude) ? { altitude } : {}),
      createdAt: Date.now(),
    },
    geometry: { type: 'Point', coordinates: [lngLat[0], lngLat[1]] },
  };
  feature.properties = withSamples(feature.properties, muestras);
  pushHistory();
  set({
    features: [...state.features, feature],
    draft: null,
    selection: [id],
    // Lo propio de ESTE punto se va con él; la unidad y el propósito siguen
    // puestos para el siguiente (ver `controlPointSamples` en el estado).
    controlPointName: '',
    controlPointSamples: [],
    controlPointNote: '',
    pendingControlPoint: null,
    tool: 'select',
  });
  return feature;
}

/**
 * Fija (o borra, con `null`) la posición del punto de control que se está
 * anotando. La usa la colocación por GPS; la del toque pasa por `tap`.
 */
export function setPendingControlPoint(pending) {
  if (!pending) {
    set({ pendingControlPoint: null });
    return;
  }
  const { lngLat, via = 'gps', altitude } = pending;
  if (!Array.isArray(lngLat) || !Number.isFinite(lngLat[0]) || !Number.isFinite(lngLat[1])) return;
  set({
    pendingControlPoint: {
      lngLat: [lngLat[0], lngLat[1]],
      via,
      ...(Number.isFinite(altitude) ? { altitude } : {}),
    },
    ...autoName(),
  });
}

/** Edita los puntos de control seleccionados. */
export function updateControlPoint(patch = {}) {
  const ids = new Set(state.selection);
  if (ids.size === 0) return;
  pushHistory();
  set({
    features: state.features.map((f) => {
      if (!ids.has(f.properties.id) || f.properties.geomKind !== CONTROL_POINT_KIND) return f;
      let props = { ...f.properties };
      if (patch.name !== undefined) props.name = texto(patch.name).trim();
      if (patch.note !== undefined) props.note = texto(patch.note).trim();
      if (Array.isArray(patch.samples)) {
        // Un propósito que vino de StraboSpot fuera de la lista se respeta
        // mientras nadie lo cambie; uno puesto aquí tiene que ser de la lista.
        const antes = samplesOf(f.properties);
        const muestras = patch.samples.map((m, i) => {
          const limpia = sanitizeSample(m);
          const previo = antes[i] && antes[i].purpose;
          if (limpia.purpose && !PURPOSE_BY_ID.has(limpia.purpose) && limpia.purpose !== previo) {
            limpia.purpose = '';
          }
          return limpia;
        });
        props = withSamples(props, muestras);
      } else if (
        patch.sampleId !== undefined ||
        patch.sampleDescription !== undefined ||
        patch.purpose !== undefined
      ) {
        // Los campos sueltos editan la primera muestra (o la crean).
        const muestras = samplesOf(f.properties);
        const primera = { ...(muestras[0] || { sampleId: '', sampleDescription: '', purpose: '' }) };
        if (patch.sampleId !== undefined) primera.sampleId = texto(patch.sampleId).trim();
        if (patch.sampleDescription !== undefined) {
          primera.sampleDescription = texto(patch.sampleDescription).trim();
        }
        if (patch.purpose !== undefined) {
          primera.purpose = PURPOSE_BY_ID.has(patch.purpose) ? patch.purpose : '';
        }
        props = withSamples(props, [primera, ...muestras.slice(1)]);
      }
      return { ...f, properties: props };
    }),
  });
}

/**
 * Cambia rumbo o manteo de las medidas seleccionadas. Va aparte de
 * `updateSelectedProps` porque los dos números tienen dominio propio y porque
 * editarlos a mano invalida la incertidumbre calculada del DEM: el resultado
 * ya no es el del ajuste, es el que decidió quien lo corrigió.
 */
export function updateMeasurement(patch) {
  const ids = new Set(state.selection);
  if (ids.size === 0) return;
  pushHistory();
  set({
    features: state.features.map((f) => {
      if (!ids.has(f.properties.id) || f.properties.geomKind !== 'measurement') return f;
      const props = { ...f.properties };
      if (patch.strike !== undefined) props.strike = norm360(patch.strike);
      if (patch.dip !== undefined) props.dip = clampDip(patch.dip);
      if (patch.type !== undefined) props.type = patch.type;
      if (patch.faultSense !== undefined) props.faultSense = sanitizeFaultSense(patch.faultSense);
      // Pasar a plano de falla pide un sentido —el de la paleta si no se dio
      // otro—, y dejar de serlo lo quita: el símbolo lo lee del elemento.
      // Un plano de falla importado sin cinemática la sigue sin tener si solo
      // se retoca el rumbo: inventársela sería peor que no dibujarla.
      if (props.type === 'fault-plane') {
        if (patch.type === 'fault-plane' && !props.faultSense) {
          props.faultSense = state.measureFaultSense || 'normal';
        }
        if (!props.faultSense) delete props.faultSense;
      } else {
        delete props.faultSense;
      }
      if (patch.overturned !== undefined) props.overturned = !!patch.overturned;
      if (patch.note !== undefined) props.note = String(patch.note ?? '');
      if (patch.quality !== undefined) {
        const q = sanitizeQuality(patch.quality);
        if (q === null) delete props.quality;
        else props.quality = q;
      }
      // `line: null` quita la línea; `{trend, plunge}` (o uno de los dos) la
      // pone o la retoca.
      if (patch.line === null) {
        for (const k of ['lineTrend', 'linePlunge', 'lineRake', 'lineInput']) delete props[k];
      } else if (patch.rake !== undefined && Number.isFinite(Number(patch.rake))) {
        // Escribir el rake lo vuelve EL dato: trend/plunge se derivan de él.
        props.lineInput = 'rake';
        props.lineRake = clampRake(patch.rake);
      } else if (patch.lineInput === 'rake') {
        // Pasar a «medida como rake» conserva la línea actual: su rake.
        if (Number.isFinite(props.rake)) {
          props.lineInput = 'rake';
          props.lineRake = props.rake;
        }
      } else if (patch.lineInput === 'trend') {
        if (props.lineInput === 'rake') props.lineInput = 'trend';
        delete props.lineRake;
      } else if (patch.line) {
        const t = patch.line.trend ?? props.lineTrend ?? 0;
        const pl = patch.line.plunge ?? props.linePlunge ?? 0;
        props.lineTrend = norm360(Number(t) || 0);
        props.linePlunge = clampPlunge(pl);
        if (props.lineInput === 'rake') props.lineInput = 'trend';
        if (!props.lineInput) props.lineInput = 'trend';
        delete props.lineRake;
      }
      syncLineProps(props);
      if (patch.strike !== undefined || patch.dip !== undefined) {
        props.dipAzimuth = norm360(props.strike + 90);
        if (props.method !== 'manual') {
          props.method = 'edited';
          // Las barras de error eran del ajuste, no de este número escrito a
          // mano: dejarlas puestas afirmaría una precisión que ya no aplica.
          for (const k of ['strikeSd', 'dipSd', 'rms', 'baseline', 'minorSpread', 'n']) {
            delete props[k];
          }
        }
      }
      return { ...f, properties: props };
    }),
  });
}

/* ---------- perfil topográfico ---------- */

export const setProfileSource = (profileSource) => set({ profileSource });

/**
 * Adopta un DEM propio y lo deja elegido: quien acaba de importarlo lo quiere
 * usar, y obligar a ir a Ajustes a decirlo otra vez sería un paso de más.
 */
export function setDemSet(demSet) {
  set({ demSet, profileSource: demSet ? 'imported' : 'terrarium' });
}
export const setOpenTopoDem = (opentopoDem) => set({ opentopoDem });
export const setOpenTopoKey = (opentopoKey) => set({ opentopoKey });
export const setProfileSamples = (profileSamples) =>
  set({ profileSamples: Math.min(1000, Math.max(20, Math.round(profileSamples))) });

export function clearPendingProfile() {
  set({ pendingProfile: null });
}

/** Publica el perfil ya calculado. El cursor arranca sin señalar nada. */
export function setProfile(profile) {
  set({ profile, profileCursor: null, profileWalk: null, pendingProfile: null });
}

export function clearProfile() {
  set({ profile: null, profileCursor: null, profileWalk: null, pendingProfile: null });
}

export function setProfileCursor(profileCursor) {
  set({ profileCursor });
}

export function setProfileWalk(profileWalk) {
  set({ profileWalk });
}

/**
 * Perfila una línea que ya está dibujada, sin volver a trazarla. Es el camino
 * natural cuando el corte que interesa es justo un contacto o una falla que ya
 * se cartografió.
 */
export function requestProfileFor(id) {
  const f = state.features.find((x) => x.properties.id === id);
  if (!f || f.geometry.type !== 'LineString') return false;
  set({ pendingProfile: { coords: f.geometry.coordinates, fromFeature: id } });
  return true;
}

/* ---------- relieve 3D ---------- */

/**
 * Activar el relieve saca de cualquier herramienta de dibujo: es lo que evita
 * que se sigan poniendo vértices sobre un terreno inclinado, donde no caen
 * donde parece.
 */
/* ---------- escala ---------- */

/**
 * Fija el mapa a una escala, o lo suelta con null.
 *
 * El store solo guarda la intención; llevar el mapa a ese zoom y mantenerlo
 * ahí es cosa de la vista, que es la única que sabe cuántos metros mide un
 * píxel en la latitud en la que se está.
 */
export function setScaleLock(denominator) {
  set({ scaleLock: denominator === null ? null : clampScale(denominator) });
}

/** Añade una escala a la lista del desplegable. Devuelve la ya normalizada. */
export function addScalePreset(denominator) {
  const n = clampScale(denominator);
  if (state.scalePresets.includes(n)) return n;
  set({ scalePresets: sanitizeScales([...state.scalePresets, n]) });
  return n;
}

export function removeScalePreset(denominator) {
  const resto = state.scalePresets.filter((d) => d !== denominator);
  // Vaciar la lista dejaría el desplegable sin nada a lo que fijarse; se
  // vuelve a la de fábrica antes que quedarse sin ninguna.
  set({ scalePresets: sanitizeScales(resto) });
}

export function resetScalePresets() {
  set({ scalePresets: [...DEFAULT_SCALES] });
}

export function setScalePixelMm(mm) {
  const v = Number(mm);
  if (!Number.isFinite(v) || v <= 0) return;
  // Fuera de este rango no hay pantalla: es un dedo gordo en el teclado.
  set({ scalePixelMm: Math.min(1, Math.max(0.05, Math.round(v * 1000) / 1000)) });
}

/**
 * Enciende o apaga el relieve 3D.
 *
 * Con Línea o Polígono en la mano no se toca nada: esas dos sí dibujan sobre
 * el relieve, y encender la vista no debe tirar un contacto a medio trazar.
 * Con cualquier otra herramienta de geometría sí se sale a Navegar, porque ahí
 * el borrador dependía de tocar con exactitud algo que ya existe.
 */
export function setTerrain3d(terrain3d) {
  if (terrain3d && DRAWING_TOOLS.includes(state.tool) && !DRAWING_TOOLS_3D_OK.includes(state.tool)) {
    if (state.draft) cancelDraft();
    set({ tool: 'navigate', terrain3d, selection: [] });
    return;
  }
  set({ terrain3d });
}

export const setTerrainExaggeration = (terrainExaggeration) =>
  set({ terrainExaggeration: Math.min(3, Math.max(0.5, terrainExaggeration)) });

/** Usar un elemento ya existente como cortador, en vez de dibujar la línea. */
export function requestCutByFeature(id) {
  set({ pendingCut: { type: 'feature', id } });
}

/**
 * Reemplaza la geometría completa; lo usa la edición de vértices.
 *
 * `live` es un cuadro de un arrastre en curso: en una capa de GeoPackage solo
 * mueve la lista de trabajo. Rehacer la capa y volver a mandársela entera al
 * mapa en cada píxel la dejaría pegada; se hace una vez, al soltar.
 */
export function setFeatures(features, { live = false } = {}) {
  set(live && state.layerEdit ? { editFeatures: features } : workingPatch(features));
}

export function deleteSelected() {
  if (state.selection.length === 0) return;
  pushHistory();
  const ids = new Set(state.selection);
  set({
    ...workingPatch(workingFeatures().filter((f) => !ids.has(f.properties.id))),
    selection: [],
    extendFrom: null,
  });
}

/** Sustituye un conjunto de elementos por otro, en una sola operación. */
export function replaceFeatures(removedIds, added) {
  const ids = new Set(removedIds);
  const lista = workingFeatures();
  // Cortar y unir son asíncronos: si entre medio se abrió o se cerró la
  // edición de una capa, lo que llega es de la otra lista y no va aquí.
  if (ids.size && !lista.some((f) => ids.has(f.properties.id))) return;
  pushHistory();
  const nuevos = state.layerEdit
    ? inheritRows(lista.filter((f) => ids.has(f.properties.id)), added)
    : added;
  set({
    ...workingPatch([...lista.filter((f) => !ids.has(f.properties.id)), ...nuevos]),
    selection: [],
  });
}

/* ---------- atributos de la selección ---------- */

/**
 * Aplica un cambio de propiedades a todos los elementos seleccionados.
 *
 * La certeza se filtra por tipo: en una selección mixta, poner "inferido"
 * afecta a los contactos y deja los ejes de pliegue como estaban, en vez de
 * escribirles un valor que su simbología no admite.
 */
export function updateSelectedProps(patch) {
  if (state.layerEdit || state.selection.length === 0) return;
  pushHistory();
  const ids = new Set(state.selection);
  set({
    features: state.features.map((f) => {
      if (!ids.has(f.properties.id)) return f;
      const props = { ...f.properties, ...patch };
      if (patch.certainty !== undefined) {
        props.certainty = certaintyFor(props.type, props.certainty);
      }
      return { ...f, properties: props };
    }),
  });
}

/**
 * Cambia el tipo de las FALLAS seleccionadas —de inversa a normal, de rumbo a
 * indiferenciada…— sin redibujarlas.
 *
 * Solo toca líneas que ya son fallas y solo acepta un tipo de falla: pasar un
 * contacto a falla es reinterpretar el mapa, no corregir un dato, y eso se
 * hace con la paleta. Lo demás de la traza —certeza, flip, geometría, nota—
 * se conserva; la certeza se revalida contra el tipo nuevo como en cualquier
 * otro cambio.
 *
 * @returns {number} cuántas líneas cambiaron
 */
export function setSelectedFaultType(type) {
  if (state.layerEdit || !isFaultLine(type) || state.selection.length === 0) return 0;
  const ids = new Set(state.selection);
  const cambian = state.features.filter(
    (f) =>
      ids.has(f.properties.id) &&
      f.geometry &&
      f.geometry.type === 'LineString' &&
      isFaultLine(f.properties.type) &&
      f.properties.type !== type,
  );
  if (cambian.length === 0) return 0;
  const cambiar = new Set(cambian.map((f) => f.properties.id));
  pushHistory();
  set({
    features: state.features.map((f) => {
      if (!cambiar.has(f.properties.id)) return f;
      const props = { ...f.properties, type };
      props.certainty = certaintyFor(type, props.certainty);
      return { ...f, properties: props };
    }),
  });
  return cambian.length;
}

/**
 * Asigna una unidad a la selección.
 *
 * En un polígono la unidad ES el tipo —`type` pasa a ser el id de la
 * unidad— y por eso no se admite quitarla: un polígono sin unidad no
 * significa nada. En una medida es una etiqueta aparte y opcional, así que
 * `unitId` nulo la quita en vez de no hacer nada; es lo que necesita el chip
 * "None" del panel de propiedades.
 */
export function assignUnitToSelection(unitId) {
  if (state.layerEdit || state.selection.length === 0) return;
  const unit = unitId ? state.units.find((u) => u.id === unitId) : null;
  if (unitId && !unit) return;
  pushHistory();
  const ids = new Set(state.selection);
  set({
    features: state.features.map((f) => {
      if (!ids.has(f.properties.id)) return f;
      if (f.geometry.type === 'Polygon') {
        if (!unit) return f;
        return { ...f, properties: { ...f.properties, type: unit.id, unit: unit.name, code: unit.code } };
      }
      // Una medida y un punto de control llevan la unidad igual: como etiqueta
      // opcional, no como tipo. En el punto de control además decide su color.
      if (f.properties.geomKind === 'measurement' || f.properties.geomKind === CONTROL_POINT_KIND) {
        if (!unit) {
          const { unitId: _unitId, unit: _unit, code: _code, ...rest } = f.properties;
          return { ...f, properties: rest };
        }
        return { ...f, properties: { ...f.properties, unitId: unit.id, unit: unit.name, code: unit.code } };
      }
      return f;
    }),
  });
}

/** Reemplaza la geometría de los seleccionados aplicando una función. */
export function transformSelectedGeometry(fn) {
  if (state.selection.length === 0) return;
  pushHistory();
  const ids = new Set(state.selection);
  set(
    workingPatch(
      workingFeatures().map((f) => {
        if (!ids.has(f.properties.id)) return f;
        const geometry = fn(f.geometry);
        return geometry ? { ...f, geometry } : f;
      }),
    ),
  );
}

/* ---------- unidades en contacto ---------- */

/** Rótulo «arriba-abajo» con los códigos de las dos unidades de un contacto. */
function contactLabelFor(units, aboveId, belowId) {
  const code = (id) => {
    const u = units.find((x) => x.id === id);
    return u ? String(u.code || u.name || '') : '';
  };
  return [code(aboveId), code(belowId)].filter(Boolean).join('-');
}

/** Recalcula el rótulo de cada contacto que cita alguna de las unidades. */
function relabelContacts(features, units) {
  return features.map((f) => {
    const p = f.properties;
    if (!p.unitAboveId && !p.unitBelowId) return f;
    const contactLabel = contactLabelFor(units, p.unitAboveId, p.unitBelowId);
    return contactLabel === (p.contactLabel || '') ? f : { ...f, properties: { ...p, contactLabel } };
  });
}

/**
 * Indica qué unidades se ponen en contacto: la que queda arriba y la que queda
 * abajo. `undefined` deja el lado como está; `null` lo quita.
 *
 * @returns {number} cuántos contactos cambiaron
 */
export function setSelectedContactUnits({ above, below }) {
  const ids = new Set(state.selection);
  const objetivo = state.features.filter(
    (f) => ids.has(f.properties.id) && f.geometry.type === 'LineString' && isContactLine(f.properties.type),
  );
  if (objetivo.length === 0) return 0;
  pushHistory();
  const tocar = new Set(objetivo.map((f) => f.properties.id));
  set({
    features: state.features.map((f) => {
      if (!tocar.has(f.properties.id)) return f;
      const props = { ...f.properties };
      if (above !== undefined) {
        if (above) props.unitAboveId = above;
        else delete props.unitAboveId;
      }
      if (below !== undefined) {
        if (below) props.unitBelowId = below;
        else delete props.unitBelowId;
      }
      props.contactLabel = contactLabelFor(state.units, props.unitAboveId, props.unitBelowId);
      return { ...f, properties: props };
    }),
  });
  return objetivo.length;
}

/* ---------- unidades ---------- */

export function addUnit({ name, code, color }) {
  const unit = { id: newId(), name: name || 'Unnamed unit', code: code || '', color: color || '#9e9e9e' };
  set({ units: [...state.units, unit] });
  return unit;
}

export function updateUnit(id, patch) {
  const units = state.units.map((u) => (u.id === id ? { ...u, ...patch } : u));
  const unit = units.find((u) => u.id === id);
  // Los polígonos y las medidas guardan nombre y código denormalizados para
  // la exportación, así que hay que propagarles el cambio a los dos.
  const features = state.features.map((f) => {
    if (f.geometry.type === 'Polygon' && f.properties.type === id) {
      return { ...f, properties: { ...f.properties, unit: unit.name, code: unit.code } };
    }
    if (
      (f.properties.geomKind === 'measurement' || f.properties.geomKind === CONTROL_POINT_KIND) &&
      f.properties.unitId === id
    ) {
      return { ...f, properties: { ...f.properties, unit: unit.name, code: unit.code } };
    }
    return f;
  });
  set({ units, features: relabelContacts(features, units) });
}

export function removeUnit(id) {
  if (state.units.length <= 1) return;
  const units = state.units.filter((u) => u.id !== id);
  // Una medida y un punto de control solo referencian la unidad por id: hay que
  // quitarles la etiqueta entera o quedarían apuntando a una unidad que ya no
  // existe. Un polígono no se toca aquí: su unidad se resuelve más abajo,
  // cambiándole el tipo.
  const conEtiqueta = new Set(['measurement', CONTROL_POINT_KIND]);
  const features = state.features.map((f) => {
    if (!conEtiqueta.has(f.properties.geomKind) || f.properties.unitId !== id) return f;
    const { unitId: _unitId, unit: _unit, code: _code, ...rest } = f.properties;
    return { ...f, properties: rest };
  }).map((f) => {
    const p = f.properties;
    if (p.unitAboveId !== id && p.unitBelowId !== id) return f;
    const { unitAboveId, unitBelowId, ...rest } = p;
    if (unitAboveId !== id) rest.unitAboveId = unitAboveId;
    if (unitBelowId !== id) rest.unitBelowId = unitBelowId;
    return { ...f, properties: rest };
  });
  set({
    units,
    features: relabelContacts(features, units),
    polygonType: state.polygonType === id ? units[0].id : state.polygonType,
    measureUnit: state.measureUnit === id ? null : state.measureUnit,
    controlPointUnit: state.controlPointUnit === id ? null : state.controlPointUnit,
  });
}

/** Enciende o apaga el rótulo de código sobre los polígonos. */
export function setUnitLabels(on) {
  set({ unitLabels: !!on });
}

export function loadUnits(units) {
  if (Array.isArray(units) && units.length) set({ units });
}

/** Clona los atributos de un elemento para las piezas derivadas de él. */
export function derivedFeature(source, geometry) {
  if (state.layerEdit) return deriveWorking(source, geometry, fieldsOf(state.layerEdit.base));
  const id = newId();
  return {
    type: 'Feature',
    id,
    properties: { ...source.properties, id, createdAt: Date.now() },
    geometry,
  };
}

export function clearFeatures() {
  finishLayerEdit();
  // Los datasets cerrados son trabajo ajeno: se quitan desde su fila, no
  // borrando el dibujo.
  const quedan = state.features.filter((f) => isLockedFeature(f));
  if (state.features.length !== quedan.length) pushHistory();
  set({ features: quedan, draft: null, selection: [] });
}

export const setExtendFrom = (extendFrom) => set({ extendFrom });

/** Carga un conjunto de elementos como punto de partida: no se deshace más allá. */
export function loadFeatures(features) {
  resetHistory();
  set({
    layerEdit: null,
    editFeatures: null,
    features,
    selection: [],
    draft: null,
    extendFrom: null,
    ...straboPatch(state.straboDatasets, features, state.layers),
  });
}

/* ---------- proyectos ---------- */

/** Ajustes que viajan dentro de un proyecto. El resto es estado de sesión. */
export const SETTING_KEYS = [
  'lineType',
  'polygonType',
  'certainty',
  'freehandMode',
  'fingerDraw',
  'smoothing',
  'tolerance',
  'snapEnabled',
  'snapTolerance',
  'traceEnabled',
  'traceTolerance',
  'topoEdit',
  'topoTolerance',
  'cutSource',
  'selectMode',
  'measureMethod',
  'measureType',
  'measureOverturned',
  'measureFaultSense',
  'measureUnit',
  'measureLine',
  'measureLineMode',
  'measureQuality',
  'profileSource',
  'opentopoDem',
  'profileSamples',
  'terrainExaggeration',
  'scaleLock',
  'scalePresets',
  'scalePixelMm',
  'unitLabels',
];

/*
 * `opentopoKey` queda deliberadamente FUERA de los ajustes del proyecto: es una
 * credencial personal, y un `.fdproj.json` se manda por correo o se sube a un
 * repositorio como cualquier otro archivo del trabajo. Vive solo en el
 * dispositivo, en localStorage.
 *
 * `terrain3d` tampoco viaja: es cómo prefiere mirar el mapa quien lo dibujó, no
 * un dato del levantamiento, y además cuesta caro de pintar en una tablet
 * vieja — abrir un proyecto ajeno no debería arrancar en el modo más pesado.
 */

export function currentSettings() {
  const out = {};
  for (const k of SETTING_KEYS) out[k] = state[k];
  return out;
}

/** Visibilidad y opacidad de las capas propias y de las importadas (GeoPackage). */
export function currentLayerState() {
  const propias = new Set([...DRAWING_KINDS, DIP_LAYER_KIND, 'contours', 'hillshade', 'basemap', 'imported']);
  const filas = state.layers
    .filter((l) => propias.has(l.kind))
    .map((l) => {
      const fila = { id: l.id, visible: l.visible, opacity: l.opacity };
      if (l.groupId) fila.groupId = l.groupId;
      return fila;
    });
  /*
   * Los grupos viajan en la misma lista, como filas marcadas `group: true`.
   * Así no hace falta otra clave en el almacenamiento ni en el proyecto, y una
   * versión anterior que lea la lista los ignora sin más (su id no es el de
   * ninguna capa). Solo los que tienen algo dentro.
   */
  /*
   * De los mapas offline solo viaja el puesto: se abren aparte y más tarde,
   * y sin esta marca volverían siempre encima de los demás fondos.
   */
  state.layers.forEach((l, i) => {
    if (l.kind !== 'tiles') return;
    const antes = state.layers.slice(0, i).filter((x) => propias.has(x.kind) || x.kind === 'tiles').length;
    filas.splice(antes, 0, { id: l.id, tiles: true });
  });
  const usados = usedGroupIds(state.layers, state.layerGroups);
  const grupos = state.layerGroups
    .filter((g) => usados.has(g.id))
    .map((g) => ({ id: g.id, group: true, name: g.name, parentId: g.parentId || null, visible: g.visible, collapsed: !!g.collapsed }));
  return [...filas, ...grupos];
}

/**
 * Pone las capas que cumplen `cuales` en el orden guardado, sin moverlas de
 * los puestos que ya ocupan entre las demás.
 */
function inSavedOrder(layers, filas, cuales) {
  const pos = new Map(filas.map((l, i) => [l.id, i]));
  const huecos = [];
  layers.forEach((l, i) => {
    if (cuales(l) && pos.has(l.id)) huecos.push(i);
  });
  if (huecos.length < 2) return layers;
  const enOrden = huecos.map((i) => layers[i]).sort((a, b) => pos.get(a.id) - pos.get(b.id));
  const out = layers.slice();
  huecos.forEach((i, k) => {
    out[i] = enOrden[k];
  });
  return out;
}

const isBackdrop = (l) => BACKDROP_KINDS.has(l.kind);

/** Orden guardado de los fondos, cuando ya están abiertos los mapas offline. */
export function applyBackdropOrder(list) {
  if (!Array.isArray(list)) return;
  const layers = inSavedOrder(state.layers, list.filter((l) => l && !l.group), isBackdrop);
  if (layers.some((l, i) => l !== state.layers[i])) set({ layers });
}

/**
 * Aplica visibilidad y opacidad guardadas a las capas que existen. Lo usan el
 * arranque (lo recordado en el dispositivo) y el botón «Show» de un área
 * descargada; una capa que ya no existe se ignora sin más.
 */
export function applyLayerState(list) {
  if (!Array.isArray(list) || !list.length) return;
  const filas = list.filter((l) => l && !l.group);
  const guardados = sanitizeGroups(list.filter((l) => l && l.group));
  const grupos = guardados.length
    ? [...state.layerGroups.filter((g) => !guardados.some((x) => x.id === g.id)), ...guardados]
    : state.layerGroups;
  const existe = new Set(grupos.map((g) => g.id));
  const saved = new Map(filas.map((l) => [l.id, l]));
  let layers = state.layers.map((l) => {
    const s = saved.get(l.id);
    if (!s) return l;
    const out = {
      ...l,
      visible: typeof s.visible === 'boolean' ? s.visible : l.visible,
      opacity: Number.isFinite(s.opacity) ? s.opacity : l.opacity,
    };
    if (l.kind === 'imported') {
      if (s.groupId && existe.has(s.groupId)) out.groupId = s.groupId;
      else delete out.groupId;
    }
    return out;
  });
  /*
   * El ORDEN de las importadas también se restaura: se vuelven a poner en las
   * mismas posiciones que ocupan, pero en el orden guardado. Antes cada capa
   * volvía en el orden en que se importó, y reordenarlas no sobrevivía a
   * cerrar la app —con una carta de QGIS de cuarenta capas, eso es perder el
   * trabajo de ordenarla.
   */
  layers = inSavedOrder(layers, filas, (l) => l.kind === 'imported');
  layers = inSavedOrder(layers, filas, isBackdrop);
  set({ layers: keepGroupsContiguous(layers, grupos), layerGroups: grupos });
}

/**
 * Carga un proyecto completo en un solo `set`, para que la UI y el mapa se
 * repinten una vez. El historial se corta: deshacer no debe llevar de vuelta al
 * proyecto anterior.
 */
export function loadProject({
  features,
  units,
  ornaments,
  structureStyle,
  controlPointStyle,
  importStyle,
  settings,
  layers,
  straboDatasets,
  sections,
} = {}) {
  resetHistory();
  if (Array.isArray(sections)) loadSavedSections(sections);
  const patch = {
    layerEdit: null,
    editFeatures: null,
    features: Array.isArray(features) ? features : [],
    draft: null,
    selection: [],
    extendFrom: null,
    pendingCut: null,
    pendingReshape: null,
    pendingHole: null,
  };
  if (Array.isArray(units) && units.length) patch.units = units;
  if (ornaments) patch.ornaments = sanitizeOrnaments(ornaments);
  if (structureStyle) patch.structureStyle = sanitizeStructureStyle(structureStyle);
  if (controlPointStyle) patch.controlPointStyle = sanitizeControlPointStyle(controlPointStyle);
  if (importStyle) patch.importStyle = sanitizeImportStyle(importStyle);
  if (settings) {
    for (const k of SETTING_KEYS) {
      if (settings[k] !== undefined) patch[k] = settings[k];
    }
    // La lista de escalas viene de un archivo que se puede editar a mano; si
    // llega rota, el desplegable se quedaría vacío o con basura.
    patch.scalePresets = sanitizeScales(settings.scalePresets);
    if (settings.measureQuality !== undefined) patch.measureQuality = sanitizeQuality(settings.measureQuality);
    if (settings.measureLine !== undefined) patch.measureLine = !!settings.measureLine;
    if (settings.measureLineMode !== undefined) patch.measureLineMode = settings.measureLineMode === 'rake' ? 'rake' : 'trend';
    patch.scaleLock =
      Number.isFinite(Number(settings.scaleLock)) && Number(settings.scaleLock) > 0
        ? clampScale(Number(settings.scaleLock))
        : null;
  }
  /*
   * Los datasets de StraboSpot son del proyecto: abrir otro proyecto, o uno
   * anterior a que existieran, deja la lista que ese proyecto traiga —o
   * ninguna—, no la del que se estaba mirando.
   */
  Object.assign(
    patch,
    straboPatch(Array.isArray(straboDatasets) ? straboDatasets : [], patch.features, state.layers),
  );
  if (Array.isArray(layers) && layers.length) {
    const saved = new Map(layers.map((l) => [l.id, l]));
    // Un proyecto anterior al reparto del dibujo guarda una sola capa
    // «geology»: su visibilidad y su opacidad valen para las tres nuevas, que
    // es exactamente lo que ese proyecto quería decir.
    const viejo = saved.get('geology');
    if (viejo) for (const l of DRAWING_LAYERS) if (!saved.has(l.id)) saved.set(l.id, viejo);
    // Las filas de medidas propias salen de los elementos: tienen que estar
    // antes de ponerles la visibilidad guardada.
    patch.layers = withDipLayers(patch.features, patch.layers);
    patch.layers = patch.layers.map((l) => {
      const s = saved.get(l.id);
      if (!s) return l;
      return {
        ...l,
        visible: typeof s.visible === 'boolean' ? s.visible : l.visible,
        opacity: Number.isFinite(s.opacity) ? s.opacity : l.opacity,
      };
    });
    patch.layers = inSavedOrder(patch.layers, layers, isBackdrop);
  }
  set(patch);
}

/**
 * Proyecto en blanco: nada del anterior sobrevive.
 *
 * `loadProject({ features: [] })` no basta para esto: conserva lo que el
 * proyecto vacío no trae —unidades, simbología, perfiles guardados— y no toca
 * nada de lo importado, así que el «proyecto nuevo» arrancaba con el
 * GeoPackage, el MBTiles y el DEM del anterior encima. Los ajustes de trabajo
 * (tipo de línea, tolerancias, escalas) sí se quedan: son de quien dibuja, no
 * del mapa.
 */
export function resetProject() {
  resetHistory();
  set({
    layerEdit: null,
    editFeatures: null,
    features: [],
    draft: null,
    selection: [],
    extendFrom: null,
    pendingCut: null,
    pendingReshape: null,
    pendingHole: null,
    units: defaultUnits(),
    unitLabels: false,
    ornaments: defaultOrnaments(),
    structureStyle: defaultStructureStyle(),
    controlPointStyle: defaultControlPointStyle(),
    importStyle: defaultImportStyle(),
    layers: defaultLayers(),
    imported: [],
    layerGroups: [],
    tileSets: [],
    demSet: null,
    profileSource: 'terrarium',
    straboDatasets: [],
    straboFilters: { structures: null, observations: null, lines: null },
    savedSections: [],
    pendingSection: null,
    section: null,
    pickBand: null,
    pickDips: null,
    thicknessFrom: null,
    pendingThickness: null,
    thickness: null,
    pendingProfile: null,
    profile: null,
    profileCursor: null,
    profileWalk: null,
    pendingPlane: null,
    planeTrace: null,
    pendingControlPoint: null,
    pendingDip: null,
    measureUnit: null,
    controlPointUnit: null,
  });
}

/* ---------- capas ---------- */

export function setLayerVisible(id, visible) {
  set({ layers: state.layers.map((l) => (l.id === id ? { ...l, visible } : l)) });
}

export function setLayerOpacity(id, opacity) {
  set({ layers: state.layers.map((l) => (l.id === id ? { ...l, opacity } : l)) });
}

/* ---------- StraboSpot ---------- */

/**
 * VARIOS DATASETS, CADA UNO CON SU CANDADO Y SU OJO
 *
 * Un proyecto de StraboSpot suele tener un dataset por persona o por campaña,
 * y lo que se quiere al abrirlo aquí es ver el trabajo de todos sin arriesgar
 * el de nadie. Por eso cada dataset entra **con el candado cerrado**: se ve,
 * se toca para leer sus atributos, y nada más.
 *
 * Abrir el candado de uno es elegirlo para editar: sus elementos pasan al
 * dibujo (la misma adopción de siempre, con su simbología traducida) y todas
 * las herramientas trabajan sobre ellos. **Pueden ser varios a la vez**: abrir
 * otro no cierra el anterior, y cada elemento sigue marcado con su dataset,
 * así que el ⬆ de cada uno sube solo lo suyo.
 *
 * Volver a cerrar el candado NO devuelve los elementos a su capa de consulta:
 * ya son dibujo, quizá editado, y deshacer la traducción perdería ese trabajo.
 * Lo que hace es congelarlos —no se seleccionan, no se mueven, no los corta
 * ni los toca la topología— y un toque enseña sus atributos en solo lectura,
 * igual que antes de abrirlo.
 *
 * El ojo es la visibilidad de la fila en el panel de capas, y apaga las dos
 * cosas: la capa de consulta y los elementos ya adoptados.
 */

/** Id de la fila del panel de capas de un dataset. */
export const straboLayerId = (key) => `strabo:${key}`;

const EMPTY_COLLECTION = () => ({ type: 'FeatureCollection', features: [] });

/**
 * Clave estable y corta. Va en ids de capa de MapLibre y en cada elemento
 * adoptado, así que **nunca se reutiliza** en la sesión: si la de un dataset
 * quitado volviera a darse, deshacer la retirada traería de vuelta elementos
 * con la misma clave que otro dataset distinto.
 */
let straboKeyHigh = 0;

function nextStraboKey(list) {
  for (const d of list) {
    const n = Number(d.key);
    if (Number.isFinite(n) && n > straboKeyHigh) straboKeyHigh = n;
  }
  for (const f of state.features) {
    const n = Number(f.properties && f.properties.straboDataset);
    if (Number.isFinite(n) && n > straboKeyHigh) straboKeyHigh = n;
  }
  straboKeyHigh += 1;
  return String(straboKeyHigh);
}

/** El primer color de la paleta que ningún dataset está usando. */
function nextStraboColor(list) {
  const usados = new Set(list.map((d) => d.color));
  return STRABO_DATASET_COLORS.find((c) => !usados.has(c)) ||
    STRABO_DATASET_COLORS[list.length % STRABO_DATASET_COLORS.length];
}

const countOf = (fc) => (fc && Array.isArray(fc.features) ? fc.features.length : 0);

/** Cuántos elementos tiene todavía en su capa de consulta. */
export function straboReadOnlyCount(d) {
  return countOf(d.estructuras) + countOf(d.observacion) + countOf(d.lineas);
}

function straboLayerEntry(d, prev) {
  return {
    id: straboLayerId(d.key),
    kind: 'strabo',
    straboKey: d.key,
    // Va bajo la cabecera «StraboSpot» del panel: repetirlo cortaría el nombre.
    label: d.datasetName,
    color: d.color,
    // Lo que diga el registro —un proyecto o el autoguardado— manda sobre la
    // fila que ya hubiera; sin nada guardado, la fila se queda como estaba.
    visible: typeof d.visible === 'boolean' ? d.visible : prev ? prev.visible : true,
    opacity: Number.isFinite(d.opacity) ? d.opacity : prev ? prev.opacity : 1,
  };
}

/**
 * Normaliza una lista de datasets —recién bajada, del autoguardado o de un
 * proyecto— y le añade lo que falte: un dataset cuyo registro se perdió pero
 * cuyos elementos siguen en el dibujo vuelve como fila **cerrada** con su
 * nombre, para que esos elementos no queden huérfanos de candado. Un dataset
 * adoptado sin ningún elemento en el dibujo ni nada en su capa ya no
 * representa nada y se descarta.
 *
 * @returns {{straboDatasets: Array, layers: Array}}
 */
function straboPatch(list, features, layers) {
  const enDibujo = new Map();
  for (const f of features) {
    const k = f.properties && f.properties.straboDataset;
    if (!k) continue;
    if (!enDibujo.has(k)) enDibujo.set(k, f.properties.straboDatasetName || '');
  }

  const out = [];
  const vistos = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || raw.key === undefined || raw.key === null) continue;
    const key = String(raw.key);
    if (vistos.has(key)) continue;
    const d = {
      key,
      datasetId: raw.datasetId !== undefined ? String(raw.datasetId) : '',
      datasetName: String(raw.datasetName || raw.datasetId || 'Dataset'),
      projectId: raw.projectId !== undefined && raw.projectId !== null ? String(raw.projectId) : '',
      color: typeof raw.color === 'string' ? raw.color : '',
      locked: raw.locked !== false,
      adopted: !!raw.adopted,
      estructuras: raw.estructuras || EMPTY_COLLECTION(),
      observacion: raw.observacion || EMPTY_COLLECTION(),
      lineas: raw.lineas || EMPTY_COLLECTION(),
      loadedAt: raw.loadedAt || null,
      baseline: raw.baseline && typeof raw.baseline === 'object' ? raw.baseline : null,
      syncedAt: raw.syncedAt || raw.loadedAt || null,
      field: typeof raw.field === 'string' ? raw.field : '',
      geologist: typeof raw.geologist === 'string' ? raw.geologist : '',
      visible: raw.visible,
      opacity: raw.opacity,
    };
    if (d.adopted && !enDibujo.has(key) && straboReadOnlyCount(d) === 0) continue;
    vistos.add(key);
    out.push(d);
  }
  for (const [key, name] of enDibujo) {
    if (vistos.has(key)) continue;
    vistos.add(key);
    out.push({
      key,
      datasetId: '',
      datasetName: name || `Dataset ${key}`,
      projectId: '',
      color: '',
      locked: true,
      adopted: true,
      estructuras: EMPTY_COLLECTION(),
      observacion: EMPTY_COLLECTION(),
      lineas: EMPTY_COLLECTION(),
      loadedAt: null,
      baseline: null,
      syncedAt: null,
    });
  }
  for (const d of out) if (!d.color) d.color = nextStraboColor(out.filter((x) => x.color));

  // Varios pueden estar abiertos a la vez: cada uno guarda su candado tal
  // como venía en el archivo.

  const previas = new Map(layers.filter((l) => l.kind === 'strabo').map((l) => [l.straboKey, l]));
  const sinStrabo = layers.filter((l) => l.kind !== 'strabo');
  const at = belowDrawing(sinStrabo);
  const filas = out.map((d) => straboLayerEntry(d, previas.get(d.key)));
  // Los que ya estaban conservan el orden que se les dio en el panel.
  const puesto = [...previas.keys()];
  const conocidas = filas
    .filter((f) => previas.has(f.straboKey))
    .sort((a, b) => puesto.indexOf(a.straboKey) - puesto.indexOf(b.straboKey));
  filas.forEach((f, i) => {
    if (previas.has(f.straboKey)) filas[i] = conocidas.shift();
  });
  for (const d of out) {
    delete d.visible;
    delete d.opacity;
  }
  return {
    straboDatasets: out,
    layers: [...sinStrabo.slice(0, at), ...filas, ...sinStrabo.slice(at)],
  };
}

/** Claves de los datasets con el candado cerrado. */
export function lockedStraboKeys() {
  return new Set(state.straboDatasets.filter((d) => d.locked).map((d) => d.key));
}

/** Claves de los datasets apagados con el ojo. */
export function hiddenStraboKeys() {
  return new Set(
    state.layers.filter((l) => l.kind === 'strabo' && !l.visible).map((l) => l.straboKey),
  );
}

const keyOf = (f) => (f && f.properties && f.properties.straboDataset) || null;

/** ¿Es un elemento de un dataset cerrado? Esos no se tocan. */
export function isLockedFeature(f, locked = lockedStraboKeys()) {
  const k = keyOf(f);
  return !!k && locked.has(k);
}

/** Lo que las herramientas pueden modificar: todo menos lo que está cerrado. */
export function unlockedFeatures() {
  if (state.layerEdit) return state.editFeatures;
  const locked = lockedStraboKeys();
  if (locked.size === 0) return state.features;
  return state.features.filter((f) => !isLockedFeature(f, locked));
}

/**
 * Claves de las capas de medidas apagadas; `''` es «Dips (measurements)».
 *
 * Todas las medidas comparten capas en el mapa, así que con capas propias la
 * de siempre ya no se apaga allí —se llevaría a las demás— sino aquí,
 * quitando sus elementos. Sin capas propias no hace falta y no se toca.
 */
export function hiddenDipLayers() {
  const propias = state.layers.filter((l) => l.kind === DIP_LAYER_KIND);
  if (propias.length === 0) return new Set();
  const out = new Set(propias.filter((l) => !l.visible).map((l) => l.dipLayer));
  if (state.layers.some((l) => l.kind === 'dips' && !l.visible)) out.add('');
  return out;
}

/** Lo que se ve: todo menos los datasets y las capas de medidas apagados. */
export function visibleFeatures() {
  const hidden = hiddenStraboKeys();
  const medidas = hiddenDipLayers();
  if (hidden.size === 0 && medidas.size === 0) return state.features;
  return state.features.filter((f) => {
    const k = keyOf(f);
    if (k && hidden.has(k)) return false;
    return f.properties.geomKind !== 'measurement' || !medidas.has(dipLayerOf(f) || '');
  });
}

/**
 * Lo que un toque puede elegir: lo que se ve del dibujo o, editando una capa
 * de GeoPackage, solo lo de esa capa.
 */
export function pickableFeatures() {
  return state.layerEdit ? state.editFeatures : visibleFeatures();
}

/** Ids de elementos cerrados, para limpiar una selección. */
function sinCerrados(ids) {
  const locked = lockedStraboKeys();
  if (locked.size === 0) return ids;
  const cerrados = new Set(
    state.features.filter((f) => isLockedFeature(f, locked)).map((f) => f.properties.id),
  );
  return ids.filter((id) => !cerrados.has(id));
}

/**
 * Añade un dataset recién bajado, con el candado CERRADO.
 *
 * Si ese mismo dataset ya estaba cargado y nunca se abrió, se reemplaza su
 * capa de consulta: es la forma de traer lo último que haya subido su autor.
 * Si ya se abrió alguna vez, sus elementos viven en el dibujo —quizá
 * editados— y volver a bajarlo los duplicaría; eso se rechaza.
 *
 * @returns {{key: string, replaced: boolean}}
 */
export function addStraboDataset(data) {
  const list = state.straboDatasets;
  const previo = list.find(
    (d) => d.datasetId && String(d.datasetId) === String(data.datasetId),
  );
  if (previo && previo.adopted) {
    throw new Error(
      `“${previo.datasetName}” is already loaded and was opened for editing; ` +
        'its features are in the drawing. Use ⟳ on its row to bring in the changes made since.',
    );
  }
  const key = previo ? previo.key : nextStraboKey(list);
  const record = {
    key,
    datasetId: String(data.datasetId),
    datasetName: data.datasetName || String(data.datasetId),
    projectId: data.projectId !== undefined && data.projectId !== null ? String(data.projectId) : '',
    color: previo ? previo.color : nextStraboColor(list),
    locked: true,
    adopted: false,
    estructuras: data.estructuras || EMPTY_COLLECTION(),
    observacion: data.observacion || EMPTY_COLLECTION(),
    lineas: data.lineas || EMPTY_COLLECTION(),
    loadedAt: new Date().toISOString(),
    // Huellas de cada spot tal como llegó: contra ellas se mide, al
    // actualizar, qué cambió arriba (ver `strabo/sync.js`).
    baseline: data.baseline || null,
    // Campaña y geólogo con que se bajó: actualizar los reutiliza, para que
    // lo que llegue nuevo no se distinga de lo anterior por esos campos.
    field: data.field || '',
    geologist: data.geologist || '',
  };
  record.syncedAt = record.loadedAt;
  const nueva = previo ? list.map((d) => (d.key === key ? record : d)) : [...list, record];
  const layers = state.layers.slice();
  if (!previo) layers.splice(belowDrawing(layers), 0, straboLayerEntry(record));
  else {
    const i = layers.findIndex((l) => l.id === straboLayerId(key));
    if (i >= 0) layers[i] = { ...layers[i], label: straboLayerEntry(record).label };
  }
  // Un dataset nuevo puede no traer los mismos valores categóricos que los
  // anteriores; un filtro heredado dejaría capas en blanco sin explicación.
  set({
    straboDatasets: nueva,
    layers,
    straboFilters: { structures: null, observations: null, lines: null },
  });
  return { key, replaced: !!previo };
}

/**
 * Quita un dataset: su fila, su capa de consulta y, si se llegó a abrir, sus
 * elementos del dibujo. Va al historial en un paso, así que deshacer lo
 * devuelve entero.
 */
export function removeStraboDataset(key) {
  const d = state.straboDatasets.find((x) => x.key === key);
  if (!d) return 0;
  const quedan = state.features.filter((f) => keyOf(f) !== key);
  const quitados = state.features.length - quedan.length;
  pushHistorySnapshot(snapshotOf(['features', 'straboDatasets', 'layers']));
  set({
    features: quedan,
    straboDatasets: state.straboDatasets.filter((x) => x.key !== key),
    layers: state.layers.filter((l) => l.id !== straboLayerId(key)),
    selection: [],
  });
  return quitados;
}

/**
 * Abre o cierra el candado de un dataset.
 *
 * Abrir uno no toca los demás: se pueden editar varios datasets a la vez
 * (cada elemento sigue marcado con el suyo, y cada uno sube por su ⬆). La
 * primera vez que se abre, sus elementos
 * pasan de la capa de consulta al dibujo, traduciendo su simbología; eso va
 * al historial en un solo paso, así que deshacer lo devuelve cerrado y en su
 * capa. Abrir y cerrar después no va al historial: es elegir en qué se
 * trabaja, no un cambio del mapa.
 *
 * @returns {{features, units, warnings, stats}|null} el resultado de la
 *   adopción, cuando la hubo
 */
export function setStraboLocked(key, locked) {
  const d = state.straboDatasets.find((x) => x.key === key);
  if (!d) return null;

  if (locked) {
    const straboDatasets = state.straboDatasets.map((x) => (x.key === key ? { ...x, locked: true } : x));
    set({ straboDatasets });
    // Lo que estaba seleccionado de ese dataset deja de poder editarse.
    const selection = sinCerrados(state.selection);
    if (selection.length !== state.selection.length) setSelection(selection);
    return null;
  }

  if (d.adopted) {
    set({
      straboDatasets: state.straboDatasets.map((x) => (x.key === key ? { ...x, locked: false } : x)),
    });
    return null;
  }

  const r = adoptFromDataset(d, d, state.units);

  pushHistorySnapshot(snapshotOf(['features', 'units', 'straboDatasets', 'layers', 'straboFilters']));
  const straboDatasets = state.straboDatasets.map((x) =>
    x.key === key
      ? {
          ...x,
          locked: false,
          adopted: true,
          // Ya no hay nada en la capa de consulta: está todo en el dibujo.
          estructuras: EMPTY_COLLECTION(),
          observacion: EMPTY_COLLECTION(),
          lineas: EMPTY_COLLECTION(),
        }
      : x,
  );
  set({
    features: [...state.features, ...r.features],
    units: r.units,
    straboDatasets,
    // La selección apuntaba al dibujo anterior; dejarla sería señalar cosas
    // que ya no son las que se está mirando.
    selection: [],
  });
  return r;
}

/**
 * Adopta lo de un dataset (entero o un subconjunto de sus spots) dejando cada
 * elemento marcado con el nombre del dataset y con la huella de cómo entró:
 * es lo que permite saber después si se editó aquí.
 */
function adoptFromDataset(d, data, units) {
  const r = adoptStrabo({ ...data, key: d.key, datasetName: d.datasetName }, { units, newId });
  for (const f of r.features) {
    // El nombre del dataset viaja con cada elemento: si el registro se
    // pierde, la fila se rehace con su nombre y no como «Dataset 3».
    f.properties.straboDatasetName = d.datasetName;
    f.properties.straboLocalHash = featureFingerprint(f);
  }
  return r;
}

/**
 * Aplica una actualización ya revisada (ver `strabo/sync.js`).
 *
 * Un dataset sin abrir solo cambia su capa de consulta: no hay nada local que
 * proteger. Uno abierto cambia el dibujo spot por spot —quita lo que se borró
 * o se reemplaza, adopta lo nuevo o lo reemplazado— y deja intacto todo lo
 * demás, editado o no. Va al historial en un solo paso.
 *
 * @param {string} key
 * @param {{data: object, baseline: object, plan: object, choices?: object}} update
 *   `data` son las tres colecciones recién bajadas; `baseline`, sus huellas.
 * @returns {{added: number, removed: number, warnings: string[]}}
 */
export function applyStraboUpdate(key, { data, baseline, plan, choices = {} }) {
  const d = state.straboDatasets.find((x) => x.key === key);
  if (!d) throw new Error('That dataset is no longer loaded.');
  const syncedAt = new Date().toISOString();

  if (!d.adopted) {
    set({
      straboDatasets: state.straboDatasets.map((x) =>
        x.key === key
          ? {
              ...x,
              estructuras: data.estructuras,
              observacion: data.observacion,
              lineas: data.lineas,
              baseline,
              syncedAt,
            }
          : x,
      ),
      straboFilters: { structures: null, observations: null, lines: null },
    });
    return {
      added: plan.added.length,
      removed: plan.removed.length,
      replaced: plan.replaced.length,
      warnings: [],
    };
  }

  const { remove, add } = resolvePlan(plan, choices);
  const quitar = new Set(remove.map(String));
  const quedan = state.features.filter(
    (f) => !(keyOf(f) === key && quitar.has(String(f.properties.straboSpotId))),
  );
  const quitados = state.features.length - quedan.length;
  const r = add.length
    ? adoptFromDataset(d, subsetBySpot(data, add), state.units)
    : { features: [], units: state.units, warnings: [] };

  pushHistorySnapshot(snapshotOf(['features', 'units', 'straboDatasets']));
  set({
    features: [...quedan, ...r.features],
    units: r.units,
    straboDatasets: state.straboDatasets.map((x) => (x.key === key ? { ...x, baseline, syncedAt } : x)),
    selection: [],
  });
  return { added: r.features.length, removed: quitados, warnings: r.warnings };
}

/**
 * Deja constancia de una subida que ya llegó a StraboSpot.
 *
 * Lo de aquí y lo de allá vuelven a coincidir: las huellas de referencia son
 * las de lo recién subido, y cada elemento del dataset renueva la suya, así
 * que deja de contar como editado. Los elementos propios que se subieron como
 * spots nuevos pasan a ser del dataset, con el id de su spot.
 *
 * No va al historial: deshacer no puede deshacer la subida, que ya está allá.
 *
 * @param {string} key
 * @param {{baseline: object, newSpotIds?: Object<string,string>, deletedSpotIds?: string[]}} r
 *   `newSpotIds` va de id de elemento a id del spot nuevo; `skippedSpotIds`,
 *   los spots editados que no se pudieron subir.
 */
export function markStraboPushed(key, { baseline, newSpotIds = {}, deletedSpotIds = [], skippedSpotIds = [] }) {
  const d = state.straboDatasets.find((x) => x.key === key);
  if (!d) return;
  const syncedAt = new Date().toISOString();
  // Lo que no se subió sigue editado aquí: su huella no se renueva, o la
  // próxima actualización lo pisaría creyéndolo intacto.
  const borrados = new Set([...deletedSpotIds, ...skippedSpotIds].map(String));
  const features = state.features.map((f) => {
    const p = f.properties || {};
    const nuevo = newSpotIds[p.id];
    if (nuevo === undefined && p.straboDataset !== key) return f;
    if (nuevo === undefined && borrados.has(String(p.straboSpotId))) return f;
    const props = { ...p };
    if (nuevo !== undefined) {
      props.straboDataset = key;
      props.straboDatasetName = d.datasetName;
      props.straboSpotId = String(nuevo);
    }
    delete props.straboLocalHash;
    const g = { ...f, properties: props };
    props.straboLocalHash = featureFingerprint(g);
    return g;
  });
  set({
    features,
    straboDatasets: state.straboDatasets.map((x) => (x.key === key ? { ...x, baseline, syncedAt } : x)),
  });
}

/** Datasets listos para guardar, con su visibilidad y opacidad de capa. */
export function currentStraboDatasets() {
  const filas = new Map(state.layers.filter((l) => l.kind === 'strabo').map((l) => [l.straboKey, l]));
  const puesto = [...filas.keys()];
  return state.straboDatasets
    .map((d) => {
      const l = filas.get(d.key);
      return { ...d, visible: l ? l.visible : true, opacity: l ? l.opacity : 1 };
    })
    .sort((a, b) => puesto.indexOf(a.key) - puesto.indexOf(b.key));
}

/** Restaura los datasets guardados (autoguardado del dispositivo). */
export function loadStraboDatasets(list) {
  set(straboPatch(list, state.features, state.layers));
}

/** Fusiona un cambio parcial (deslizador) o un objeto completo (localStorage). */
export function setStraboStyle(patch) {
  set({ straboStyle: sanitizeStraboStyle({ ...state.straboStyle, ...patch }) });
}

export function resetStraboStyle() {
  set({ straboStyle: defaultStraboStyle() });
}

let lastStamp = 0;
/** Sello de tiempo que nunca se repite, aunque dos archivos entren en el mismo milisegundo. */
function uniqueStamp() {
  lastStamp = Math.max(Date.now(), lastStamp + 1);
  return lastStamp.toString(36);
}

/** @param {'structures'|'observations'|'lines'} category
 *  @param {string[]|null} values null = sin filtro, todos visibles */
export function setStraboFilter(category, values) {
  set({ straboFilters: { ...state.straboFilters, [category]: values } });
}

/* ---------- capas importadas ---------- */

export function addImportedLayers(list) {
  if (!list.length) return;
  const stamp = uniqueStamp();
  const nuevosGrupos = [];
  const porCamino = new Map();
  /*
   * Los grupos llegan como camino de nombres (los de QGIS). Dos capas con el
   * mismo camino comparten grupo; el mismo nombre bajo otro padre es otro
   * grupo, como en QGIS.
   */
  const grupoDe = (camino) => {
    let parentId = null;
    let clave = '';
    for (const g of camino || []) {
      clave += `/${g.name}`;
      if (!porCamino.has(clave)) {
        const id = `grp-${stamp}-${porCamino.size}`;
        nuevosGrupos.push({
          id,
          name: String(g.name || 'Group'),
          parentId,
          visible: g.checked !== false,
          collapsed: g.expanded === false,
        });
        porCamino.set(clave, id);
      }
      parentId = porCamino.get(clave);
    }
    return parentId;
  };
  const added = [];
  const entries = [];
  list.forEach((l, i) => {
    const { visible = true, groups, ...capa } = l;
    const id = `gpkg-${stamp}-${i}`;
    added.push({ ...capa, id });
    const groupId = grupoDe(groups);
    entries.push({
      id,
      kind: 'imported',
      label: l.label,
      visible: visible !== false,
      opacity: 1,
      ...(groupId ? { groupId } : {}),
    });
  });
  // Entran justo debajo del dibujo propio, para no taparlo.
  const at = belowDrawing(state.layers);
  const layers = state.layers.slice();
  layers.splice(at, 0, ...entries);
  set({ imported: [...state.imported, ...added], layers, layerGroups: [...state.layerGroups, ...nuevosGrupos] });
}

/**
 * Aplica un proyecto de QGIS a capas ya importadas: nombre, estilo,
 * visibilidad, grupos y orden (el del proyecto, de arriba hacia abajo).
 * @param {{id, label, style, visible, groups}[]} updates
 */
export function applyImportedUpdates(updates) {
  if (!updates.length) return;
  const stamp = uniqueStamp();
  const porId = new Map(updates.map((u) => [u.id, u]));
  const nuevosGrupos = [];
  const porCamino = new Map();
  const grupoDe = (camino) => {
    let parentId = null;
    let clave = '';
    for (const g of camino || []) {
      clave += `/${g.name}`;
      if (!porCamino.has(clave)) {
        const id = `grp-${stamp}-${porCamino.size}`;
        nuevosGrupos.push({ id, name: String(g.name || 'Group'), parentId, visible: g.checked !== false, collapsed: g.expanded === false });
        porCamino.set(clave, id);
      }
      parentId = porCamino.get(clave);
    }
    return parentId;
  };
  const imported = state.imported.map((l) => {
    const u = porId.get(l.id);
    return u ? { ...l, label: u.label, style: u.style } : l;
  });
  const filas = new Map();
  for (const u of updates) {
    const l = state.layers.find((x) => x.id === u.id);
    if (!l) continue;
    const groupId = grupoDe(u.groups);
    const { groupId: _viejo, ...resto } = l;
    filas.set(u.id, { ...resto, label: u.label, visible: u.visible !== false, ...(groupId ? { groupId } : {}) });
  }
  // Las filas actualizadas, en el orden del proyecto, donde estaba la primera.
  const sin = state.layers.filter((l) => !filas.has(l.id));
  let at = state.layers.findIndex((l) => filas.has(l.id));
  at = sin.indexOf(state.layers.slice(at).find((l) => !filas.has(l.id)));
  if (at < 0) at = belowDrawing(sin);
  const enOrden = updates.map((u) => filas.get(u.id)).filter(Boolean);
  const layers = [...sin.slice(0, at), ...enOrden, ...sin.slice(at)];
  const grupos = [...state.layerGroups, ...nuevosGrupos];
  set({ imported, layers: keepGroupsContiguous(layers, grupos), layerGroups: pruneGroups(layers, grupos) });
}

/** Cambia la simbología de una capa importada; `null` es la de por omisión. */
export function setImportedStyle(id, style) {
  if (!state.imported.some((l) => l.id === id)) return;
  set({ imported: state.imported.map((l) => (l.id === id ? { ...l, style } : l)) });
}

/* ---------- grupos de capas ---------- */

function sanitizeGroups(list) {
  const out = [];
  for (const g of list) {
    if (!g || typeof g.id !== 'string') continue;
    out.push({
      id: g.id,
      name: String(g.name || 'Group').slice(0, 200),
      parentId: typeof g.parentId === 'string' ? g.parentId : null,
      visible: g.visible !== false,
      collapsed: !!g.collapsed,
    });
  }
  // Un padre que no está, o un ciclo, deja al grupo en la raíz.
  const ids = new Set(out.map((g) => g.id));
  for (const g of out) {
    if (g.parentId && !ids.has(g.parentId)) g.parentId = null;
    const vistos = new Set([g.id]);
    let p = g.parentId;
    while (p) {
      if (vistos.has(p)) {
        g.parentId = null;
        break;
      }
      vistos.add(p);
      p = (out.find((x) => x.id === p) || {}).parentId || null;
    }
  }
  return out;
}

/** Cadena de grupos de una capa, del más cercano al más externo. */
export function groupChain(groupId, groups) {
  const out = [];
  const porId = new Map(groups.map((g) => [g.id, g]));
  let g = porId.get(groupId);
  const vistos = new Set();
  while (g && !vistos.has(g.id)) {
    vistos.add(g.id);
    out.push(g);
    g = g.parentId ? porId.get(g.parentId) : null;
  }
  return out;
}

/**
 * ¿Se ve la capa? Como en QGIS: marcada ella y marcados TODOS sus grupos.
 * Apagar un grupo no toca la casilla de sus capas, así que al volver a
 * encenderlo cada una vuelve como estaba.
 */
export function layerEffectiveVisible(layer, groups = state.layerGroups) {
  if (!layer || !layer.visible) return false;
  if (!layer.groupId) return true;
  return groupChain(layer.groupId, groups).every((g) => g.visible !== false);
}

/** Grupos con al menos una capa dentro (directa o en un subgrupo). */
function usedGroupIds(layers, groups) {
  const usados = new Set();
  for (const l of layers) {
    if (!l.groupId) continue;
    for (const g of groupChain(l.groupId, groups)) usados.add(g.id);
  }
  return usados;
}

function pruneGroups(layers, groups) {
  const usados = usedGroupIds(layers, groups);
  return groups.filter((g) => usados.has(g.id));
}

/** ¿`groupId` está dentro de `ancestorId` (o es él)? */
function within(groupId, ancestorId, groups) {
  return groupChain(groupId, groups).some((g) => g.id === ancestorId);
}

/**
 * Reordena lo mínimo para que las capas de cada grupo vayan seguidas: cada
 * capa agrupada se junta con la primera de su grupo más externo, respetando
 * el orden relativo. Es lo que garantiza que un grupo se pinte como bloque.
 */
function keepGroupsContiguous(layers, groups) {
  const raiz = (l) => {
    const c = l.groupId ? groupChain(l.groupId, groups) : [];
    return c.length ? c[c.length - 1].id : null;
  };
  const out = [];
  const colocado = new Set();
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    if (colocado.has(l.id)) continue;
    const r = raiz(l);
    if (!r) {
      out.push(l);
      colocado.add(l.id);
      continue;
    }
    // Todo el bloque de ese grupo raíz, con su orden interno ordenado por
    // subgrupo (los subgrupos también tienen que quedar seguidos).
    const bloque = layers.filter((x) => !colocado.has(x.id) && raiz(x) === r);
    for (const x of ordenarBloque(bloque, r, groups)) {
      out.push(x);
      colocado.add(x.id);
    }
  }
  return out;
}

function ordenarBloque(bloque, groupId, groups) {
  const out = [];
  const hecho = new Set();
  for (const l of bloque) {
    if (hecho.has(l.id)) continue;
    if (l.groupId === groupId) {
      out.push(l);
      hecho.add(l.id);
      continue;
    }
    // El hijo directo de `groupId` por el que pasa esta capa.
    const cadena = groupChain(l.groupId, groups);
    const idx = cadena.findIndex((g) => g.id === groupId);
    const hijo = cadena[idx - 1];
    if (!hijo) {
      out.push(l);
      hecho.add(l.id);
      continue;
    }
    const sub = bloque.filter((x) => !hecho.has(x.id) && x.groupId && within(x.groupId, hijo.id, groups));
    for (const x of ordenarBloque(sub, hijo.id, groups)) {
      out.push(x);
      hecho.add(x.id);
    }
  }
  return out;
}

/** Unidades de un nivel (capas sueltas o bloques de subgrupo) con su rango en `layers`. */
function unitsAt(layers, groups, parentId) {
  const units = [];
  layers.forEach((l, i) => {
    let key = null;
    if ((l.groupId || null) === parentId) key = `L:${l.id}`;
    else if (l.groupId) {
      const cadena = groupChain(l.groupId, groups);
      const idx = parentId ? cadena.findIndex((g) => g.id === parentId) : cadena.length;
      if (idx > 0) key = `G:${cadena[idx - 1].id}`;
    }
    if (!key) return;
    const last = units[units.length - 1];
    if (last && last.key === key && last.end === i - 1) last.end = i;
    else units.push({ key, start: i, end: i });
  });
  return units;
}

function swapUnits(layers, a, b) {
  // a va antes que b
  return [
    ...layers.slice(0, a.start),
    ...layers.slice(b.start, b.end + 1),
    ...layers.slice(a.end + 1, b.start),
    ...layers.slice(a.start, a.end + 1),
    ...layers.slice(b.end + 1),
  ];
}

function moveUnit(key, parentId, dir) {
  const units = unitsAt(state.layers, state.layerGroups, parentId);
  const i = units.findIndex((u) => u.key === key);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= units.length) return false;
  const [a, b] = dir > 0 ? [units[i], units[j]] : [units[j], units[i]];
  set({ layers: swapUnits(state.layers, a, b) });
  return true;
}

/** ¿Puede la fila subir (-1) o bajar (+1) dentro de su nivel? */
export function canMoveLayer(id, dir) {
  const l = state.layers.find((x) => x.id === id);
  if (!l) return false;
  const units = unitsAt(state.layers, state.layerGroups, l.groupId || null);
  const i = units.findIndex((u) => u.key === `L:${id}`);
  return i >= 0 && i + dir >= 0 && i + dir < units.length;
}

export function canMoveGroup(id, dir) {
  const g = state.layerGroups.find((x) => x.id === id);
  if (!g) return false;
  const units = unitsAt(state.layers, state.layerGroups, g.parentId || null);
  const i = units.findIndex((u) => u.key === `G:${id}`);
  return i >= 0 && i + dir >= 0 && i + dir < units.length;
}

export function moveGroup(id, dir) {
  const g = state.layerGroups.find((x) => x.id === id);
  if (!g) return;
  moveUnit(`G:${id}`, g.parentId || null, dir);
}

export function setGroupVisible(id, visible) {
  set({ layerGroups: state.layerGroups.map((g) => (g.id === id ? { ...g, visible: !!visible } : g)) });
}

export function setGroupCollapsed(id, collapsed) {
  set({ layerGroups: state.layerGroups.map((g) => (g.id === id ? { ...g, collapsed: !!collapsed } : g)) });
}

export function renameGroup(id, name) {
  const n = String(name || '').trim();
  if (!n) return;
  set({ layerGroups: state.layerGroups.map((g) => (g.id === id ? { ...g, name: n.slice(0, 200) } : g)) });
}

/** Secciones del panel: lo que se arrastra no sale de la suya. */
const BACKDROP_KINDS = new Set(['contours', 'hillshade', 'tiles', 'basemap']);
function sectionOf(layer) {
  if (!layer || DRAWING_KINDS.has(layer.kind)) return null;
  return BACKDROP_KINDS.has(layer.kind) ? 'backdrop' : layer.kind;
}

/**
 * Lleva una fila del panel a otro sitio, arrastrada. `key` y `refKey` son
 * `L:<capa>` o `G:<grupo>`; `where` dice si queda antes o después de `refKey`,
 * en su mismo nivel, o dentro de él (arriba de todo) si es un grupo. Así una
 * capa entra a un grupo o sale de él según junto a quién se suelte.
 * @returns {boolean} si algo cambió
 */
export function placeLayerItem(key, refKey, where) {
  if (key === refKey) return false;
  const id = key.slice(2);
  const refId = refKey.slice(2);
  const esGrupo = key.startsWith('G:');
  const refGrupo = refKey.startsWith('G:');
  let groups = state.layerGroups;
  const capasDe = (k, lista) =>
    k.startsWith('G:')
      ? lista.filter((l) => l.groupId && within(l.groupId, k.slice(2), state.layerGroups))
      : lista.filter((l) => l.id === k.slice(2));

  const bloque = capasDe(key, state.layers);
  const ref = capasDe(refKey, state.layers);
  if (!bloque.length || !ref.length) return false;
  const seccion = sectionOf(bloque[0]);
  if (!seccion || seccion !== sectionOf(ref[0])) return false;

  let parentId;
  if (where === 'inside') {
    if (!refGrupo) return false;
    parentId = refId;
  } else if (refGrupo) parentId = (groups.find((g) => g.id === refId) || {}).parentId || null;
  else parentId = ref[0].groupId || null;
  if (esGrupo && parentId && within(parentId, id, groups)) return false; // ciclo

  const enBloque = new Set(bloque.map((l) => l.id));
  let layers = state.layers.filter((l) => !enBloque.has(l.id));
  // Si el grupo de referencia no tenía más que lo que se mueve, su sitio es
  // el que ocupaba.
  const quedan = ref.filter((l) => !enBloque.has(l.id));
  let at;
  if (!quedan.length) at = state.layers.indexOf(bloque[0]);
  else if (where === 'after') at = layers.indexOf(quedan[quedan.length - 1]) + 1;
  else at = layers.indexOf(quedan[0]);

  let movidas = bloque;
  if (esGrupo) {
    groups = groups.map((g) => (g.id === id && (g.parentId || null) !== parentId ? { ...g, parentId } : g));
  } else if ((bloque[0].groupId || null) !== parentId) {
    const { groupId: _g, ...resto } = bloque[0];
    movidas = [parentId ? { ...resto, groupId: parentId } : resto];
  }
  layers.splice(at, 0, ...movidas);
  layers = keepGroupsContiguous(layers, groups);
  if (layers.every((l, i) => l === state.layers[i]) && groups.every((g, i) => g === state.layerGroups[i])) return false;
  set({ layers, layerGroups: pruneGroups(layers, groups) });
  return true;
}

/** Deshace el grupo: lo de dentro pasa a su padre, en el mismo sitio. */
export function ungroup(id) {
  const g = state.layerGroups.find((x) => x.id === id);
  if (!g) return;
  const parentId = g.parentId || null;
  const layers = state.layers.map((l) => {
    if (l.groupId !== id) return l;
    const { groupId: _g, ...resto } = l;
    return parentId ? { ...resto, groupId: parentId } : resto;
  });
  const groups = state.layerGroups
    .filter((x) => x.id !== id)
    .map((x) => (x.parentId === id ? { ...x, parentId } : x));
  set({ layers, layerGroups: pruneGroups(layers, groups) });
}

/** Ids de las capas dentro del grupo (también en sus subgrupos). */
export function layersInGroup(id) {
  return state.layers.filter((l) => l.groupId && within(l.groupId, id, state.layerGroups)).map((l) => l.id);
}

/** Quita el grupo y sus capas importadas del mapa. */
export function removeGroupWithLayers(id) {
  const dentro = new Set(layersInGroup(id));
  if (state.layerEdit && dentro.has(state.layerEdit.id)) discardLayerEdit();
  const fuera = state.layers.filter((l) => dentro.has(l.id) && l.kind !== 'imported').map((l) => l.id);
  let layers = state.layers.filter((l) => !dentro.has(l.id) || l.kind !== 'imported');
  layers = layers.map((l) => {
    if (!fuera.includes(l.id)) return l;
    const { groupId: _g, ...resto } = l;
    return resto;
  });
  set({
    imported: state.imported.filter((l) => !dentro.has(l.id)),
    layers,
    layerGroups: pruneGroups(layers, state.layerGroups),
  });
}

/**
 * Mete una capa en un grupo (o la saca, con `groupId` null). Con `newName`
 * crea el grupo, dentro de `parentId`. La capa se muda junto al resto del
 * grupo, para que siga siendo un bloque.
 * @returns {string|null} el id del grupo de destino
 */
export function setLayerGroup(layerId, groupId, { newName, parentId = null } = {}) {
  const l = state.layers.find((x) => x.id === layerId);
  if (!l || l.kind !== 'imported') return null;
  let groups = state.layerGroups;
  let destino = groupId || null;
  if (newName) {
    destino = `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    groups = [...groups, { id: destino, name: String(newName).trim().slice(0, 200) || 'Group', parentId: parentId || null, visible: true, collapsed: false }];
  }
  if (destino && !groups.some((g) => g.id === destino)) return null;
  const { groupId: _g, ...resto } = l;
  const movida = destino ? { ...resto, groupId: destino } : resto;
  let layers = state.layers.filter((x) => x.id !== layerId);
  // Dónde: al final del bloque del grupo de destino; si está vacío, donde
  // estaba la capa (o, al salir de un grupo, justo debajo de su bloque).
  const enDestino = destino
    ? layers.map((x, i) => (x.groupId && within(x.groupId, destino, groups) ? i : -1)).filter((i) => i >= 0)
    : [];
  let at;
  if (enDestino.length) at = enDestino[enDestino.length - 1] + 1;
  else if (!destino && l.groupId) {
    const raiz = groupChain(l.groupId, groups).slice(-1)[0];
    const bloque = layers.map((x, i) => (x.groupId && within(x.groupId, raiz.id, groups) ? i : -1)).filter((i) => i >= 0);
    at = bloque.length ? bloque[bloque.length - 1] + 1 : state.layers.indexOf(l);
  } else at = state.layers.indexOf(l);
  layers.splice(Math.min(at, layers.length), 0, movida);
  layers = keepGroupsContiguous(layers, groups);
  set({ layers, layerGroups: pruneGroups(layers, groups) });
  return destino;
}

/** Mete un grupo dentro de otro (o en la raíz con null). */
export function setGroupParent(id, parentId) {
  const g = state.layerGroups.find((x) => x.id === id);
  if (!g) return;
  const destino = parentId || null;
  if (destino && within(destino, id, state.layerGroups)) return; // ciclo
  const groups = state.layerGroups.map((x) => (x.id === id ? { ...x, parentId: destino } : x));
  // El bloque se muda al final del bloque del nuevo padre.
  const dentro = state.layers.filter((l) => l.groupId && within(l.groupId, id, groups));
  let layers = state.layers.filter((l) => !dentro.includes(l));
  if (destino) {
    const idx = layers.map((x, i) => (x.groupId && within(x.groupId, destino, groups) ? i : -1)).filter((i) => i >= 0);
    const at = idx.length ? idx[idx.length - 1] + 1 : state.layers.indexOf(dentro[0]);
    layers.splice(Math.min(at, layers.length), 0, ...dentro);
  } else {
    layers.splice(Math.min(state.layers.indexOf(dentro[0]), layers.length), 0, ...dentro);
  }
  layers = keepGroupsContiguous(layers, groups);
  set({ layers, layerGroups: pruneGroups(layers, groups) });
}

/**
 * Pasa una capa importada al dibujo, donde sí se puede editar.
 *
 * La capa deja de existir como tal: sus elementos son ya del dibujo, y
 * mantener las dos cosas a la vez dejaría el mapa con cada contacto pintado
 * dos veces, una editable y otra no. Va al historial en un solo paso, así que
 * deshacer devuelve exactamente el estado anterior — capa incluida.
 *
 * @returns {{features, units, warnings, stats}|null} null si la capa ya no está
 */
export function adoptImported(id) {
  finishLayerEdit();
  const capa = state.imported.find((l) => l.id === id);
  if (!capa) return null;

  const r = adoptLayer(capa, { units: state.units, newId });
  if (r.features.length === 0) return r;

  // Snapshot ancho: la operación toca cuatro colecciones y deshacerla a
  // medias dejaría el proyecto en un estado que nunca existió.
  pushHistorySnapshot(snapshotOf(['features', 'units', 'imported', 'layers', 'layerGroups']));
  set({
    features: [...state.features, ...r.features],
    units: r.units,
    imported: state.imported.filter((l) => l.id !== id),
    layers: state.layers.filter((l) => l.id !== id),
    layerGroups: pruneGroups(
      state.layers.filter((l) => l.id !== id),
      state.layerGroups,
    ),
    // La selección apuntaba al dibujo anterior; dejarla sería señalar cosas
    // que ya no son las que se está mirando.
    selection: [],
  });
  return r;
}

/**
 * Vuelve a poner capas importadas guardadas en una sesión anterior, con su id
 * original (la visibilidad y opacidad guardadas se aplican con
 * `applyLayerState`). No toca el historial: es restaurar, no editar.
 */
const restoredImportedIds = new Set();

/** ¿La capa importada volvió de una sesión anterior (y no se importó ahora)? */
export const isRestoredImported = (id) => restoredImportedIds.has(id);

export function restoreImportedLayers(list) {
  const nuevas = list.filter((l) => !state.imported.some((x) => x.id === l.id));
  if (!nuevas.length) return;
  for (const l of nuevas) restoredImportedIds.add(l.id);
  const entries = nuevas.map((l) => ({
    id: l.id,
    kind: 'imported',
    label: l.label,
    visible: true,
    opacity: 1,
  }));
  const layers = state.layers.slice();
  layers.splice(belowDrawing(layers), 0, ...entries);
  set({ imported: [...state.imported, ...nuevas], layers });
}

/* ---------- editar una capa importada en su propio formato ---------- */

/** Herramientas que sirven sobre la capa que se edita, según su geometría. */
export function layerEditTools() {
  const out = new Set(['navigate', 'select', 'vertices']);
  const capa = editedLayer();
  if (!capa) return out;
  if (capa.kind === 'point') return out.add(CONTROL_POINT_TOOL);
  out.add('cut').add('reshape').add(capa.kind === 'polygon' ? 'polygon' : 'line');
  if (capa.kind === 'polygon') out.add('hole');
  return out;
}

/** La capa que se está editando, o null. */
export function editedLayer() {
  if (!state.layerEdit) return null;
  return state.imported.find((l) => l.id === state.layerEdit.id) || null;
}

/**
 * Abre una capa importada para editarla tal cual, sin pasarla al dibujo.
 *
 * El historial del dibujo se aparta: dentro, deshacer recorre solo lo hecho en
 * la capa, y al terminar toda la edición queda como UN paso.
 */
export function startLayerEdit(id) {
  if (state.layerEdit) finishLayerEdit();
  const capa = state.imported.find((l) => l.id === id);
  if (!capa) return false;
  if (state.draft) setTool('navigate');
  const layerEdit = { id, base: capa, past, future };
  past = [];
  future = [];
  set({
    layerEdit,
    editFeatures: startWorking(capa),
    selection: [],
    extendFrom: null,
    pendingControlPoint: null,
    pendingDip: null,
    tool: 'select',
    // Editar a ciegas no sirve: se enciende ella y los grupos que la tapan.
    ...showLayerPatch(id),
  });
  return true;
}

/** Cierra la edición y deja los cambios en la capa. */
export function finishLayerEdit() {
  if (!state.layerEdit) return;
  if (state.draft) {
    if (TRANSIENT_KINDS.has(state.draft.kind)) cancelDraft();
    else finishDraft();
  }
  const { base, past: antes, future: despues } = state.layerEdit;
  const hubo = past.length > 0;
  const patch = hubo ? workingPatch(state.editFeatures) : {};
  past = antes;
  future = hubo ? [] : despues;
  if (hubo) pushHistorySnapshot({ importedLayer: base });
  set({ ...patch, layerEdit: null, editFeatures: null, selection: [], extendFrom: null, tool: 'navigate' });
}

/** Cierra la edición y devuelve la capa a como estaba al abrirla. */
export function discardLayerEdit() {
  if (!state.layerEdit) return;
  const { base, past: antes, future: despues } = state.layerEdit;
  past = antes;
  future = despues;
  set({
    imported: withLayerData(base),
    layerEdit: null,
    editFeatures: null,
    draft: null,
    selection: [],
    extendFrom: null,
    tool: 'navigate',
  });
}

/** Añade un elemento dibujado y lo deja elegido, para rellenar sus campos. */
function addToEditedLayer(geometry) {
  const nuevo = newWorking(geometry, fieldsOf(state.layerEdit.base));
  pushHistory();
  set({
    ...workingPatch([...state.editFeatures, nuevo]),
    draft: null,
    selection: [nuevo.properties.id],
    layerFeatureAdded: nuevo.properties.id,
  });
}

/** Escribe atributos en unos elementos de la capa: los elegidos, si no se dice cuáles. */
export function updateLayerAttributes(patch, ids = state.selection) {
  if (!state.layerEdit || !ids.length) return;
  const lista = patchAttributes(state.editFeatures, new Set(ids), patch);
  if (lista.every((f, i) => f === state.editFeatures[i])) return;
  pushHistory();
  set(workingPatch(lista));
}

/** Separa los elementos multiparte elegidos en uno por parte. */
export function explodeSelected() {
  if (!state.layerEdit || !state.selection.length) return 0;
  const ids = new Set(state.selection);
  const campos = fieldsOf(state.layerEdit.base);
  const elegidos = [];
  const lista = state.editFeatures.flatMap((f) => {
    if (!ids.has(f.properties.id)) return [f];
    const piezas = explodeWorking(f, campos);
    elegidos.push(...piezas.map((x) => x.properties.id));
    return piezas;
  });
  if (lista.length === state.editFeatures.length) return 0;
  pushHistory();
  set({ ...workingPatch(lista), selection: elegidos });
  return elegidos.length;
}

export function removeImported(id) {
  if (state.layerEdit && state.layerEdit.id === id) discardLayerEdit();
  const layers = state.layers.filter((l) => l.id !== id);
  set({
    imported: state.imported.filter((l) => l.id !== id),
    layers,
    layerGroups: pruneGroups(layers, state.layerGroups),
  });
}

/* ---------- mapas offline ---------- */

export function addTileSet(descriptor) {
  const entry = {
    id: descriptor.id,
    kind: 'tiles',
    label: descriptor.label,
    visible: true,
    opacity: 1,
  };
  // Encima de los basemaps, debajo del dibujo y de lo importado.
  const at = state.layers.findIndex((l) => l.kind === 'basemap');
  const layers = state.layers.slice();
  layers.splice(at < 0 ? layers.length : at, 0, entry);
  set({ tileSets: [...state.tileSets, descriptor], layers });
}

export function removeTileSet(id) {
  const patch = {
    tileSets: state.tileSets.filter((t) => t.id !== id),
    layers: state.layers.filter((l) => l.id !== id),
  };
  // Quitar el mapa es decidir que no vuelve: su ajuste tampoco.
  if (state.rasterAdjust[id]) {
    const { [id]: _fuera, ...resto } = state.rasterAdjust;
    patch.rasterAdjust = resto;
  }
  set(patch);
}

/* ---------- ajustes de imagen ---------- */

/** El ajuste de una capa raster; el neutro si no tiene. */
export function rasterAdjustOf(id) {
  return sanitizeAdjust(state.rasterAdjust[id]);
}

/** Fija el ajuste de una capa; uno neutro la deja sin entrada. */
export function setRasterAdjust(id, adjust) {
  const a = sanitizeAdjust(adjust);
  const { [id]: _antes, ...resto } = state.rasterAdjust;
  set({ rasterAdjust: isNeutral(a) ? resto : { ...resto, [id]: a } });
}

/** Lo guardado en el dispositivo, al arrancar. */
export function restoreRasterAdjust(raw) {
  set({ rasterAdjust: sanitizeAdjustMap(raw) });
}

export function moveLayer(id, dir) {
  const l = state.layers.find((x) => x.id === id);
  if (!l) return;
  // Con grupos, se mueve entre sus hermanas: una capa suelta salta un grupo
  // entero, y una agrupada no se sale del suyo (para eso, «Group»).
  if (l.groupId || state.layerGroups.length) {
    moveUnit(`L:${id}`, l.groupId || null, dir);
    return;
  }
  const i = state.layers.indexOf(l);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= state.layers.length) return;
  const layers = state.layers.slice();
  [layers[i], layers[j]] = [layers[j], layers[i]];
  set({ layers });
}
