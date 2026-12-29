/**
 * Simbología por atributo de una capa importada: un color por cada valor de una
 * columna, en el mismo formato de estilo que produce la simbología de QGIS
 * (`importedStyle.js` lo pinta sin saber de dónde salió).
 *
 * El estilo lleva dentro `byAttr` —la columna, la paleta y los colores— y
 * `base`, el que tenía la capa al importarla. Va todo en `layer.style`, así que
 * se guarda en el dispositivo y viaja en el paquete .zip con la capa.
 *
 * Funciones puras: ni DOM, ni mapa, ni store.
 */
import { fieldFamily, fieldsOf } from './layerEdit.js';

/** Los valores que pasan de aquí, los menos repetidos, comparten un color. */
export const MAX_CATEGORIES = 250;

const NO_VALUE_COLOR = '#b4bac2';
const OTHER_COLOR = '#7d8590';
const SINGLE_COLOR = '#2dd4bf';

export const PALETTES = ['random', 'vivid', 'soft', 'ramp'];

/**
 * Un valor como texto, igual que lo hace `to-string` de MapLibre: de eso
 * depende que la leyenda y el mapa hablen del mismo grupo. Vacío y nulo son lo
 * mismo.
 */
export function valueKey(v) {
  if (v === null || v === undefined) return '';
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/**
 * Los valores de una columna con cuántos elementos tiene cada uno, en orden
 * natural y con los vacíos al final.
 * @returns {{value: string, count: number}[]}
 */
export function valuesOf(layer, field) {
  const n = new Map();
  for (const f of layer.geojson.features) {
    const k = valueKey((f.properties || {})[field]);
    n.set(k, (n.get(k) || 0) + 1);
  }
  return [...n]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => (a.value === '') - (b.value === '') || collator.compare(a.value, b.value));
}

/** Las columnas por las que se puede colorear: ni la clave ni los binarios. */
export function styleFields(layer) {
  return fieldsOf(layer)
    .filter((c) => !c.pk && fieldFamily(c.type) !== 'binary')
    .map((c) => ({ name: c.name, count: valuesOf(layer, c.name).filter((v) => v.value !== '').length }))
    .filter((c) => c.count > 0);
}

/* ---------- colores ---------- */

function oklabToRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const toHex = (rgb) =>
  `#${rgb
    .map((c) => {
      const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
      return Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;

/** mulberry32: el mismo `seed` da siempre los mismos colores. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Claridad y croma de cada paleta, en OKLCH. */
const RANGES = {
  random: { L: [0.45, 0.88], C: [0.08, 0.22] },
  vivid: { L: [0.55, 0.8], C: [0.14, 0.26] },
  soft: { L: [0.76, 0.93], C: [0.05, 0.12] },
};

const RAMP = ['#440154', '#46327e', '#365c8d', '#277f8e', '#1fa187', '#4ac16d', '#a0da39', '#fde725'];

function rampColors(n) {
  const canal = (hex, i) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  return Array.from({ length: n }, (_, k) => {
    const x = n === 1 ? 0 : (k / (n - 1)) * (RAMP.length - 1);
    const i = Math.min(RAMP.length - 2, Math.floor(x));
    return `#${[0, 1, 2]
      .map((c) => Math.round(canal(RAMP[i], c) + (canal(RAMP[i + 1], c) - canal(RAMP[i], c)) * (x - i)))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')}`;
  });
}

/**
 * `n` colores distintos entre sí.
 *
 * No basta con sortearlos: al azar puro, entre quince unidades siempre hay dos
 * verdes iguales. Se sortean muchos candidatos y se toma cada vez el más
 * alejado de los ya elegidos, midiendo en OKLab, donde la distancia se parece a
 * la diferencia que ve el ojo. El azar está en el color de partida y en los
 * candidatos.
 */
export function distinctColors(n, { palette = 'random', seed = 1 } = {}) {
  if (n <= 0) return [];
  if (palette === 'ramp') return rampColors(n);
  const { L, C } = RANGES[palette] || RANGES.random;
  const r = rng(seed);
  const cand = [];
  const vistos = new Set();
  const quiero = Math.max(500, n * 5);
  for (let i = 0; i < quiero * 6 && cand.length < quiero; i++) {
    const l = L[0] + r() * (L[1] - L[0]);
    const c = C[0] + r() * (C[1] - C[0]);
    const h = r() * 2 * Math.PI;
    const lab = [l, c * Math.cos(h), c * Math.sin(h)];
    const rgb = oklabToRgb(...lab);
    if (rgb.some((x) => x < 0 || x > 1)) continue; // no cabe en la pantalla
    const hex = toHex(rgb);
    if (vistos.has(hex)) continue;
    vistos.add(hex);
    cand.push({ lab, hex, d: Infinity });
  }
  const out = [];
  let ultimo = cand[0];
  while (out.length < n) {
    out.push(ultimo.hex);
    ultimo.d = -1;
    let mejor = null;
    for (const c of cand) {
      if (c.d < 0) continue;
      const [x, y, z] = c.lab;
      const [u, v, w] = ultimo.lab;
      c.d = Math.min(c.d, (x - u) ** 2 + (y - v) ** 2 + (z - w) ** 2);
      if (!mejor || c.d > mejor.d) mejor = c;
    }
    if (!mejor) break;
    ultimo = mejor;
  }
  return out;
}

export const newSeed = () => Math.floor(Math.random() * 4294967296);

/* ---------- la simbología ---------- */

/**
 * La simbología de una columna: `{field, palette, seed, categories, other}`.
 * `other` es el color de lo que no está en la lista. Sin columna (`null`), toda
 * la capa va en `other`.
 */
export function makeSymbology(layer, field, { palette = 'random', seed = newSeed() } = {}) {
  if (!field) return { field: null, palette, seed, categories: [], other: SINGLE_COLOR };
  let valores = valuesOf(layer, field);
  if (valores.length > MAX_CATEGORIES) {
    const quedan = new Set([...valores].sort((a, b) => b.count - a.count).slice(0, MAX_CATEGORIES));
    valores = valores.filter((v) => quedan.has(v));
  }
  // Los vacíos no gastan un color: van en gris, que se lee como «sin dato».
  const colores = distinctColors(valores.filter((v) => v.value !== '').length, { palette, seed });
  let i = 0;
  return {
    field,
    palette,
    seed,
    categories: valores.map(({ value }) => ({ value, color: value === '' ? NO_VALUE_COLOR : colores[i++] })),
    other: OTHER_COLOR,
  };
}

/**
 * Pone la lista al día con los valores que la columna tiene ahora: los que ya
 * tenían color lo conservan, los nuevos reciben uno. Devuelve la misma
 * simbología si no hay nada que cambiar.
 */
export function refreshSymbology(layer, sym) {
  if (!sym.field) return sym;
  const antes = new Map(sym.categories.map((c) => [c.value, c.color]));
  const nueva = makeSymbology(layer, sym.field, sym);
  if (nueva.categories.length === antes.size && nueva.categories.every((c) => antes.has(c.value))) return sym;
  const usados = new Set(antes.values());
  const libres = nueva.categories.map((c) => c.color).filter((c) => !usados.has(c));
  const categories = nueva.categories.map(({ value, color }) => {
    if (antes.has(value)) return { value, color: antes.get(value) };
    return { value, color: usados.has(color) && value !== '' ? libres.pop() || color : color };
  });
  return { ...sym, categories };
}

/** El mismo reparto con un color cambiado; `value` null es `other`. */
export function withColor(sym, value, color) {
  if (value === null) return { ...sym, other: color };
  return { ...sym, categories: sym.categories.map((c) => (c.value === value ? { ...c, color } : c)) };
}

function symbolFor(kind, color) {
  const round = { cap: 'round', join: 'round', offset: 0, dash: null };
  if (kind === 'polygon') {
    return {
      type: 'fill',
      layers: [
        { t: 'fill', color, opacity: 0.7 },
        { t: 'line', color: '#1f2937', opacity: 0.85, width: 0.8, ...round },
      ],
    };
  }
  if (kind === 'point') {
    const parte = {
      shape: 'circle',
      size: 11,
      angle: 0,
      offset: [0, 0],
      anchor: [1, 1],
      fill: { color, opacity: 1 },
      stroke: { color: '#ffffff', opacity: 1, width: 1.2 },
    };
    return { type: 'marker', layers: [{ t: 'marker', marker: { parts: [parte], rotation: null } }] };
  }
  return { type: 'line', layers: [{ t: 'line', color, opacity: 1, width: 2.4, ...round }] };
}

/** El estilo con el que llegó la capa, esté o no puesto ahora. */
export const originalStyle = (style) => (style && style.byAttr ? style.base || null : style || null);

/**
 * La simbología como estilo de capa. Los rótulos y el rango de escala del
 * estilo original se conservan: aquí solo se eligen colores.
 */
export function attrStyle(layer, sym) {
  const base = originalStyle(layer.style);
  const v2 = base && base.version === 2 ? base : null;
  const texto = ['to-string', ['get', sym.field || '']];
  const rules = sym.categories.map((c) => ({
    filter: ['==', texto, c.value],
    label: c.value,
    scale: null,
    symbol: symbolFor(layer.kind, c.color),
  }));
  rules.push({ filter: null, label: '', scale: null, symbol: symbolFor(layer.kind, sym.other) });
  return {
    version: 2,
    rendererType: 'attribute',
    exclusive: true,
    opacity: 1,
    scale: v2 ? v2.scale || null : null,
    rules,
    labels: v2 ? v2.labels || [] : [],
    warnings: [],
    byAttr: sym,
    base,
  };
}
