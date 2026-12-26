/**
 * Guardar un plano promedio en una capa de puntos importada.
 *
 * Una capa de GeoPackage tiene sus propias columnas, con los nombres que le
 * puso su autor: aquí se decide cuáles son las del rumbo y el manteo —sin
 * ellas la capa no se ofrece, porque el dato quedaría sin orientación— y se
 * reparte el promedio entre las que existan. Nunca se agregan columnas.
 *
 * Funciones puras: ni DOM, ni store.
 */

import { normalizeText } from './adopt.js';
import { fieldFamily, fieldsOf } from './layerEdit.js';
import { STRUCTURE_TYPE_BY_ID } from './symbology.js';
import { norm360 } from './structure.js';

/** Nombres de columna reconocidos, ya sin acentos, espacios ni guiones. */
const COLUMNS = {
  strike: ['strike', 'strikerhr', 'rhr', 'rumbo', 'rumborhr', 'rumbormd'],
  dip: ['dip', 'dipangle', 'manteo', 'mant', 'buzamiento'],
  dipAzimuth: ['dipdir', 'dipdirection', 'dipazimuth', 'dipazimut', 'dirmanteo', 'direccionmanteo', 'direcciondemanteo'],
  type: ['type', 'tipo'],
  note: ['note', 'notes', 'nota', 'notas', 'observaciones'],
  method: ['method', 'metodo'],
  strikeSd: ['strikesd'],
  dipSd: ['dipsd'],
  n: ['npoints', 'n'],
  unit: ['unit', 'unidad'],
  code: ['code', 'codigo'],
  overturned: ['overturned', 'volcado'],
  createdAt: ['createdat'],
};

const NUMERIC = new Set(['integer', 'real']);
const compact = (name) => normalizeText(name).replace(/[\s_.()-]+/g, '');

/** Qué columna de la capa lleva cada dato: `{strike: {name, type}, dip: …}`. */
export function measurementColumns(layer) {
  const campos = fieldsOf(layer).filter((c) => !c.pk);
  const out = {};
  for (const [dato, nombres] of Object.entries(COLUMNS)) {
    const numerico = ['strike', 'dip', 'dipAzimuth'].includes(dato);
    for (const n of nombres) {
      const c = campos.find((x) => compact(x.name) === n && (!numerico || NUMERIC.has(fieldFamily(x.type))));
      if (c) {
        out[dato] = c;
        break;
      }
    }
  }
  return out;
}

/** ¿Cabe un dato estructural en esta capa? Puntos, con manteo y rumbo (o dirección de manteo). */
export function acceptsMeasurements(layer) {
  if (!layer || layer.kind !== 'point') return false;
  const c = measurementColumns(layer);
  return !!c.dip && !!(c.strike || c.dipAzimuth);
}

/**
 * Cómo llama ESTA capa a un tipo de estructura. El estilo de QGIS suele
 * clasificar por ese texto, así que se copia el que ya usan sus filas.
 */
function typeValue(layer, column, type) {
  const label = STRUCTURE_TYPE_BY_ID.get(type)?.label || type;
  const buscados = new Set([normalizeText(type), normalizeText(label)]);
  for (const f of layer.geojson.features) {
    const v = f.properties && f.properties[column];
    if (typeof v === 'string' && buscados.has(normalizeText(v))) return v;
  }
  return label;
}

function fit(value, column) {
  if (value === null || value === undefined || value === '') return null;
  const familia = fieldFamily(column.type);
  if (NUMERIC.has(familia) || familia === 'boolean') {
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return familia === 'real' ? n : Math.round(n);
  }
  if (familia === 'binary' || familia === 'date') return null;
  const max = /^TEXT\s*\((\d+)\)/i.exec(String(column.type || ''));
  return max ? String(value).slice(0, Number(max[1])) : String(value);
}

/**
 * Los valores de la fila nueva, por nombre de columna.
 * @param {object} avg  lo que devuelve `averageMeasurements`, con `unit` y `code`
 */
export function averageRow(layer, avg) {
  const columnas = measurementColumns(layer);
  const datos = {
    strike: avg.strike,
    dip: avg.dip,
    dipAzimuth: norm360(avg.strike + 90),
    type: columnas.type ? typeValue(layer, columnas.type.name, avg.type) : null,
    note: avg.notes,
    method: 'average',
    strikeSd: avg.strikeSd,
    dipSd: avg.dipSd,
    n: avg.n,
    unit: avg.unit,
    code: avg.code,
    overturned: avg.overturned ? 1 : 0,
    createdAt: new Date().toISOString(),
  };
  const out = {};
  for (const [dato, c] of Object.entries(columnas)) out[c.name] = fit(datos[dato], c);
  return out;
}
