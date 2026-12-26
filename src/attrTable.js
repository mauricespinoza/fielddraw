/**
 * La lógica de la tabla de atributos de una capa importada: qué filas se
 * enseñan, en qué orden y con qué ancho de columna. La interfaz está en
 * `attrTablePanel.js`.
 *
 * Una fila se nombra por su POSICIÓN en `geojson.features`. Es lo único que
 * vale igual con la capa cerrada y abierta para editar: la lista de trabajo de
 * `layerEdit.js` va en ese mismo orden, y un GeoPackage no garantiza `fid`.
 *
 * Funciones puras: ni DOM, ni mapa, ni store.
 */
import { formatValue } from './attrs.js';
import { fieldFamily } from './layerEdit.js';

/** Sin mayúsculas ni acentos: «jurasico» tiene que encontrar «Jurásico». */
export const fold = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const empty = (v) => v === null || v === undefined || v === '';

/*
 * El texto de cada fila para buscar. Cuelga de las propiedades y no del
 * elemento: editar un atributo crea unas nuevas y mover un nodo no.
 */
const textos = new WeakMap();
function rowText(properties, fields) {
  let t = textos.get(properties);
  if (t === undefined) {
    t = fold(fields.map((c) => (empty(properties[c.name]) ? '' : formatValue(properties[c.name]))).join('\n'));
    textos.set(properties, t);
  }
  return t;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/**
 * Las posiciones de los elementos que pasan el filtro, ordenadas.
 *
 * Cada palabra de la búsqueda tiene que estar en alguna columna. Los vacíos
 * van al final en los dos sentidos: quien ordena busca valores, no huecos.
 *
 * @param {object[]} features
 * @param {{name: string}[]} fields
 * @param {{query?: string, sort?: {name: string, dir: 1|-1}|null}} opts
 * @returns {number[]}
 */
export function tableRows(features, fields, { query = '', sort = null } = {}) {
  const palabras = fold(query).split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < features.length; i++) {
    if (palabras.length) {
      const t = rowText(features[i].properties || {}, fields);
      if (!palabras.every((p) => t.includes(p))) continue;
    }
    out.push(i);
  }
  if (!sort) return out;
  const valor = (i) => (features[i].properties || {})[sort.name];
  return out.sort((a, b) => {
    const x = valor(a);
    const y = valor(b);
    if (empty(x) || empty(y)) return empty(x) - empty(y) || a - b;
    const d = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
    return d * sort.dir || a - b;
  });
}

/** El siguiente orden al tocar una cabecera: ascendente, descendente, ninguno. */
export function nextSort(sort, name) {
  if (!sort || sort.name !== name) return { name, dir: 1 };
  return sort.dir === 1 ? { name, dir: -1 } : null;
}

/** ¿Se puede escribir en esta columna? Ni la clave de la fila ni un binario. */
export const isEditable = (field) => !field.pk && fieldFamily(field.type) !== 'binary';

export const isNumeric = (field) => ['integer', 'real'].includes(fieldFamily(field.type));

const MIN_W = 72;
const MAX_W = 260;
const MUESTRA = 300;

/**
 * Ancho de cada columna en píxeles, por una muestra repartida por la capa.
 * Fijo de antemano porque solo existen las filas a la vista: si lo midiera el
 * navegador, las columnas bailarían al desplazarse.
 */
export function columnWidths(features, fields) {
  const paso = Math.max(1, Math.floor(features.length / MUESTRA));
  return fields.map((c) => {
    let n = c.name.length + 2; // la flecha del orden
    for (let i = 0; i < features.length; i += paso) {
      n = Math.max(n, formatValue((features[i].properties || {})[c.name]).length);
    }
    return Math.round(Math.min(MAX_W, Math.max(MIN_W, n * 7.8 + 22)));
  });
}
