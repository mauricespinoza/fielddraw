/**
 * El panel de simbología de una capa importada: por qué columna se colorea, con
 * qué paleta y qué color lleva cada valor. Todo se aplica al momento; el cálculo
 * está en `attrStyle.js`.
 */
import * as store from './store.js';
import {
  MAX_CATEGORIES,
  attrStyle,
  makeSymbology,
  newSeed,
  originalStyle,
  refreshSymbology,
  styleFields,
  valuesOf,
  withColor,
} from './attrStyle.js';
import { t } from './i18n/index.js';

const $ = (id) => document.getElementById(id);
const ORIGINAL = 'original';
const SINGLE = 'single';

let ui = null;
let abierta = null;

const layer = () => store.getState().imported.find((l) => l.id === abierta) || null;
const symbology = (capa) => (capa.style && capa.style.byAttr) || null;

function apply(sym) {
  const capa = layer();
  if (capa) store.setImportedStyle(capa.id, sym ? attrStyle(capa, sym) : originalStyle(capa.style));
}

/* ---------- pintar ---------- */

function renderFields(capa, sym) {
  const sel = $('attr-style-field');
  sel.replaceChildren();
  const opcion = (value, texto, padre = sel) => {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = texto;
    padre.append(o);
  };
  opcion(ORIGINAL, t(originalStyle(capa.style) ? 'Original style (QGIS)' : 'Original style'));
  opcion(SINGLE, t('One colour'));
  const columnas = document.createElement('optgroup');
  columnas.label = t('Attributes');
  // El número de valores ya dice si la columna sirve para colorear.
  for (const c of styleFields(capa)) opcion(`f:${c.name}`, `${c.name} (${c.count})`, columnas);
  if (columnas.children.length) sel.append(columnas);
  sel.value = !sym ? ORIGINAL : sym.field ? `f:${sym.field}` : SINGLE;
}

function colorRow(sym, value, color, texto, count, propio) {
  const li = document.createElement('li');
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'color';
  input.value = color;
  /*
   * El selector del sistema manda un cambio por cada movimiento del dedo, y
   * cada uno rehace la capa en el mapa: se aplica al parar.
   */
  let espera = 0;
  const poner = () => {
    clearTimeout(espera);
    const actual = layer() && symbology(layer());
    if (actual && actual.field === sym.field) apply(withColor(actual, value, input.value));
  };
  input.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(poner, 180);
  });
  input.addEventListener('change', poner);
  const nombre = document.createElement('span');
  nombre.className = 'attr-style-name';
  nombre.textContent = texto;
  nombre.title = texto;
  // Un valor de la capa es dato, no interfaz: no se traduce.
  if (!propio) nombre.dataset.noI18n = '';
  label.append(input, nombre);
  li.append(label);
  if (count !== null) {
    const n = document.createElement('span');
    n.className = 'count';
    n.textContent = String(count);
    li.append(n);
  }
  return li;
}

function render() {
  const capa = layer();
  if (!capa) return;
  const sym = symbology(capa);
  $('attr-style-layer').textContent = capa.label;
  renderFields(capa, sym);
  $('attr-style-palettes').classList.toggle('hidden', !sym || !sym.field);
  for (const b of $('attr-style-palettes').querySelectorAll('button')) {
    const activa = !!sym && sym.palette === b.dataset.palette;
    b.classList.toggle('active', activa);
    b.setAttribute('aria-pressed', String(activa));
  }
  const lista = $('attr-style-list');
  lista.replaceChildren();
  lista.scrollTop = 0;
  $('attr-style-hint').classList.add('hidden');
  if (!sym) return;
  if (!sym.field) {
    lista.append(colorRow(sym, null, sym.other, 'All features', capa.geojson.features.length, true));
    return;
  }
  const cuenta = new Map(valuesOf(capa, sym.field).map((v) => [v.value, v.count]));
  for (const c of sym.categories) {
    lista.append(
      colorRow(sym, c.value, c.color, c.value === '' ? 'No value' : c.value, cuenta.get(c.value) || 0, c.value === ''),
    );
    cuenta.delete(c.value);
  }
  if (cuenta.size) {
    const resto = [...cuenta.values()].reduce((a, b) => a + b, 0);
    lista.append(colorRow(sym, null, sym.other, 'Other values', resto, true));
    $('attr-style-hint').textContent =
      `This attribute has too many values: the ${MAX_CATEGORIES} most frequent get their own colour and the rest share one.`;
    $('attr-style-hint').classList.remove('hidden');
  }
}

/* ---------- abrir ---------- */

export function openAttrStyle(id) {
  abierta = id;
  const capa = layer();
  if (!capa) return;
  // Si se editaron atributos desde la última vez, puede haber valores nuevos.
  const sym = symbology(capa);
  if (sym) {
    const alDia = refreshSymbology(capa, sym);
    if (alDia !== sym) apply(alDia);
  }
  render();
  ui.openPanel('attr-style');
}

export function initAttrStyle(deps) {
  ui = deps;
  $('btn-close-attr-style').addEventListener('click', ui.closeOverlays);
  $('attr-style-field').addEventListener('change', (e) => {
    const capa = layer();
    if (!capa) return;
    const v = e.target.value;
    const antes = symbology(capa);
    if (v === ORIGINAL) apply(null);
    else {
      const campo = v === SINGLE ? null : v.slice(2);
      apply(makeSymbology(capa, campo, { palette: (antes && antes.palette) || 'random' }));
    }
    render();
  });
  $('attr-style-palettes').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-palette]');
    const capa = layer();
    const sym = capa && symbology(capa);
    if (!b || !sym) return;
    const { palette } = b.dataset;
    // Vivid y Soft dan siempre lo mismo; Random sortea en cada toque.
    apply(makeSymbology(capa, sym.field, { palette, seed: palette === 'random' ? newSeed() : 7 }));
    render();
  });
}
