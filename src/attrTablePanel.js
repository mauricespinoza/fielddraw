/**
 * La tabla de atributos de una capa importada, al pie del mapa.
 *
 * Una fila por elemento y una columna por campo. Tocar una fila la resalta en
 * el mapa, su mira encuadra el elemento, y con ✎ las celdas se escriben.
 *
 * Editar aquí ES editar la capa en su formato (`store.startLayerEdit`): el
 * mismo historial, la misma barra con Descartar / Guardar .gpkg / Listo y la
 * misma selección que en el mapa. La tabla es otra vista de esa edición, no
 * otro camino de guardado.
 *
 * Solo existen en el DOM las filas a la vista: una carta trae miles.
 */
import * as store from './store.js';
import { formatValue } from './attrs.js';
import { columnWidths, isEditable, isNumeric, nextSort, tableRows } from './attrTable.js';
import { fieldFamily, fieldsOf, parseFieldValue } from './layerEdit.js';
import { fieldControl } from './layerEditPanel.js';
import { t } from './i18n/index.js';

const $ = (id) => document.getElementById(id);

const ROW_H = 40;
const HEAD_H = 36;
/** La columna fija de la izquierda: la mira y el número de fila. */
const PIN_W = 84;
/** Filas de más por arriba y por abajo, para que no se vea el borde al deslizar. */
const EXTRA = 6;

const ZOOM_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

let ui = null;

/** Lo abierto, o null: `{id, fields, widths, order, count, query, sort, picked}`. */
let tabla = null;
/** La celda que se está escribiendo: `{el, inicial, campo, index}`. */
let celda = null;

const layer = () => (tabla ? store.getState().imported.find((l) => l.id === tabla.id) || null : null);
const editing = () => {
  const { layerEdit } = store.getState();
  return !!tabla && !!layerEdit && layerEdit.id === tabla.id;
};
/** Id de trabajo de una fila, con la capa abierta para editar. */
const workingId = (i) => store.getState().editFeatures[i].properties.id;

/** Las filas elegidas: la selección del mapa al editar; si no, la propia. */
function pickedRows() {
  if (!editing()) return tabla.picked;
  const ids = new Set(store.getState().selection);
  const out = new Set();
  if (ids.size) store.getState().editFeatures.forEach((f, i) => ids.has(f.properties.id) && out.add(i));
  return out;
}

/* ---------- pintar ---------- */

function computeOrder() {
  const { features } = layer().geojson;
  tabla.count = features.length;
  tabla.order = tableRows(features, tabla.fields, tabla);
}

function div(cls, role) {
  const el = document.createElement('div');
  el.className = cls;
  if (role) el.setAttribute('role', role);
  return el;
}

function renderHead() {
  const head = $('attr-table-head');
  head.replaceChildren();
  const fijo = div('at-pin', 'columnheader');
  fijo.style.width = `${PIN_W}px`;
  fijo.textContent = '#';
  head.append(fijo);
  tabla.fields.forEach((c, k) => {
    const h = div('at-cell at-th', 'columnheader');
    h.style.width = `${tabla.widths[k]}px`;
    const orden = tabla.sort && tabla.sort.name === c.name ? tabla.sort.dir : 0;
    h.setAttribute('aria-sort', orden ? (orden > 0 ? 'ascending' : 'descending') : 'none');
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${c.name}${orden ? (orden > 0 ? ' ▲' : ' ▼') : ''}`;
    b.title = `${c.name} (${c.type})`;
    b.addEventListener('click', () => {
      tabla.sort = nextSort(tabla.sort, c.name);
      computeOrder();
      renderHead();
      renderRows();
    });
    h.append(b);
    head.append(h);
  });
}

/** Un BOOLEAN de SQLite es 0 o 1; se enseña como lo ofrece su control. */
const cellText = (v, campo) =>
  fieldFamily(campo.type) === 'boolean' && (v === 0 || v === 1) ? String(v === 1) : formatValue(v);

function renderRows() {
  const capa = layer();
  if (!capa) return;
  const scroll = $('attr-table-scroll');
  const body = $('attr-table-rows');
  const { features } = capa.geojson;
  const { order, fields, widths } = tabla;
  const ancho = PIN_W + widths.reduce((a, b) => a + b, 0);
  const total = $('attr-table-grid');
  total.style.width = `max(100%, ${ancho}px)`;
  total.style.height = `${HEAD_H + order.length * ROW_H}px`;
  total.setAttribute('aria-rowcount', String(order.length + 1));
  const desde = Math.max(0, Math.floor(scroll.scrollTop / ROW_H) - EXTRA);
  const hasta = Math.min(order.length, Math.ceil((scroll.scrollTop + scroll.clientHeight) / ROW_H) + EXTRA);
  const elegidas = pickedRows();
  const escribe = editing();
  const filas = [];
  for (let pos = desde; pos < hasta; pos++) {
    const i = order[pos];
    const f = features[i];
    const fila = div('at-row', 'row');
    fila.style.top = `${HEAD_H + pos * ROW_H}px`;
    fila.dataset.index = String(i);
    fila.setAttribute('aria-rowindex', String(pos + 2));
    if (elegidas.has(i)) {
      fila.classList.add('picked');
      fila.setAttribute('aria-selected', 'true');
    }
    const fijo = div('at-pin', 'gridcell');
    fijo.style.width = `${PIN_W}px`;
    const mira = document.createElement('button');
    mira.type = 'button';
    mira.className = 'icon-btn at-zoom';
    mira.innerHTML = ZOOM_ICON;
    mira.title = t('Zoom to this feature');
    mira.setAttribute('aria-label', t('Zoom to this feature'));
    const num = document.createElement('span');
    num.textContent = String(i + 1);
    fijo.append(mira, num);
    fila.append(fijo);
    fields.forEach((c, k) => {
      const v = (f.properties || {})[c.name];
      const cel = div('at-cell', 'gridcell');
      cel.style.width = `${widths[k]}px`;
      cel.dataset.col = String(k);
      cel.textContent = cellText(v, c);
      if (isNumeric(c)) cel.classList.add('num');
      if (v === null || v === undefined || v === '') cel.classList.add('nil');
      if (escribe && isEditable(c)) cel.classList.add('editable');
      if (f.edited && (f.edited.p || []).includes(c.name)) cel.classList.add('changed');
      fila.append(cel);
    });
    filas.push(fila);
  }
  body.replaceChildren(...filas);
  $('attr-table-empty').classList.toggle('hidden', order.length > 0);
}

function renderChrome() {
  const capa = layer();
  $('attr-table-name').textContent = capa.label;
  const { order, count } = tabla;
  $('attr-table-count').textContent = order.length === count ? `${count} features` : `${order.length} of ${count} features`;
  $('attr-table-edit').classList.toggle('hidden', editing());
  $('attr-table').classList.toggle('editing', editing());
  $('attr-table-zoom').disabled = order.length === 0;
}

function renderAll() {
  renderChrome();
  renderHead();
  renderRows();
}

let pintar = 0;
function onScroll() {
  if (pintar) return;
  pintar = requestAnimationFrame(() => {
    pintar = 0;
    if (tabla) renderRows();
  });
}

/** Trae a la vista la primera fila elegida, si el filtro la deja ver. */
function revealPicked() {
  const elegidas = pickedRows();
  if (!elegidas.size) return;
  const pos = tabla.order.findIndex((i) => elegidas.has(i));
  if (pos < 0) return;
  const scroll = $('attr-table-scroll');
  const y = pos * ROW_H;
  const alto = scroll.clientHeight - HEAD_H;
  if (y < scroll.scrollTop || y + ROW_H > scroll.scrollTop + alto) {
    scroll.scrollTop = Math.max(0, y - (alto - ROW_H) / 2);
  }
}

/* ---------- elegir y encuadrar ---------- */

const geometrias = (filas) => {
  const { features } = layer().geojson;
  return filas.map((i) => features[i] && features[i].geometry).filter(Boolean);
};

/** El resalte de lo elegido; con la capa en edición lo pone el propio mapa. */
export function syncTableHighlight() {
  if (!tabla || editing() || !tabla.picked.size) return;
  ui.highlight(geometrias([...tabla.picked]));
}

let propia = false;
function pick(filas) {
  if (editing()) {
    propia = true;
    store.setSelection(filas.map(workingId));
    propia = false;
  } else {
    tabla.picked = new Set(filas);
    ui.highlight(geometrias(filas));
  }
  renderRows();
}

function zoomTo(filas) {
  const g = geometrias(filas);
  if (!g.length) return;
  // Encuadrar algo que está apagado enseñaría un trozo de mapa vacío.
  store.showLayer(tabla.id);
  // Lo que se ve del mapa: de la fila de arriba —o de la barra de edición, que
  // en el teléfono va debajo de ella— hasta el borde de la tabla.
  const y = $('attr-table').getBoundingClientRect().top;
  const barra = $('layer-edit-bar').getBoundingClientRect();
  const fila = document.querySelector('.top-right').getBoundingClientRect();
  ui.zoom(g, { top: Math.max(fila.bottom, barra.top < y / 2 ? barra.bottom : 0), bottom: window.innerHeight - y });
}

/**
 * Elegido en el mapa un elemento de la capa que enseña la tabla.
 * @returns {boolean} si su fila queda a la vista
 */
export function pickInTable(layerId, feature) {
  if (!tabla || tabla.id !== layerId || editing()) return false;
  const i = layer().geojson.features.indexOf(feature);
  if (i < 0) return false;
  tabla.picked = new Set([i]);
  revealPicked();
  renderRows();
  return tabla.order.includes(i);
}

/* ---------- escribir en una celda ---------- */

/** Cierra la celda abierta. Con `guardar`, lleva a la capa lo que cambió. */
function closeCell(guardar = true) {
  if (!celda) return true;
  const { el, inicial, campo, index } = celda;
  // Sin cambio no se toca la fila: el campo puede no saber enseñar lo que
  // había (una fecha mal escrita) y guardarlo tal cual lo borraría.
  if (guardar && el.value !== inicial && editing()) {
    const r = parseFieldValue(el.value, campo.type);
    if (r.error) {
      el.classList.add('invalid');
      ui.message(`Not saved: ${campo.name} takes ${r.error}.`, 'warn');
      return false;
    }
    celda = null;
    el.parentNode.remove();
    store.updateLayerAttributes({ [campo.name]: r.value }, [workingId(index)]);
    return true;
  }
  celda = null;
  el.parentNode.remove();
  return true;
}

function openCell(index, k) {
  if (!closeCell()) return;
  const campo = tabla.fields[k];
  const pos = tabla.order.indexOf(index);
  if (pos < 0 || !editing() || !isEditable(campo)) return;
  const capa = layer();
  const valor = capa.geojson.features[index].properties[campo.name] ?? null;
  const el = fieldControl(campo, valor, capa);
  el.setAttribute('aria-label', campo.name);
  // Va SOBRE la cuadrícula y no dentro de la celda: las filas se rehacen al
  // deslizar y se llevarían el campo con lo escrito.
  const caja = div('at-editor');
  const izq = PIN_W + tabla.widths.slice(0, k).reduce((a, b) => a + b, 0);
  const ancho = Math.max(tabla.widths[k], el.tagName === 'TEXTAREA' ? 260 : 150);
  caja.style.left = `${izq}px`;
  caja.style.top = `${HEAD_H + pos * ROW_H}px`;
  caja.style.width = `${ancho}px`;
  caja.append(el);
  if (el.listEl) caja.append(el.listEl);
  $('attr-table-grid').append(caja);
  celda = { el, inicial: el.value, campo, index };

  el.addEventListener('input', () => el.classList.remove('invalid'));
  if (el.tagName === 'SELECT') el.addEventListener('change', () => closeCell());
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeCell(false);
    } else if (e.key === 'Enter' && (el.tagName !== 'TEXTAREA' || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      closeCell();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const paso = e.shiftKey ? -1 : 1;
      let j = k + paso;
      while (tabla.fields[j] && !isEditable(tabla.fields[j])) j += paso;
      if (tabla.fields[j]) openCell(index, j);
      else closeCell();
    }
  });
  // El campo tiene que caber entre la columna fija y el borde derecho.
  const scroll = $('attr-table-scroll');
  if (izq - PIN_W < scroll.scrollLeft) scroll.scrollLeft = izq - PIN_W;
  else if (izq + ancho > scroll.scrollLeft + scroll.clientWidth) scroll.scrollLeft = izq + ancho - scroll.clientWidth;
  el.focus({ preventScroll: true });
  if (el.select && el.type === 'text') el.select();
}

function onRowsClick(e) {
  const fila = e.target.closest('.at-row');
  if (!fila) return;
  const i = Number(fila.dataset.index);
  if (e.target.closest('.at-zoom')) {
    pick([i]);
    zoomTo([i]);
    return;
  }
  const cel = e.target.closest('.at-cell');
  // La celda anterior no se pudo guardar: se queda abierta, con su aviso.
  if (celda) return;
  pick([i]);
  if (cel && editing()) openCell(i, Number(cel.dataset.col));
}

/* ---------- tamaño ---------- */

/** Alto elegido por el usuario arrastrando la cabecera, en píxeles. */
let alto = null;

/**
 * Coloca la tabla. Con el teclado en pantalla sube sobre él: iOS lo pone
 * encima de la página sin achicarla, y taparía la celda que se escribe.
 */
function layout() {
  const p = $('attr-table');
  const root = document.documentElement;
  if (!tabla) {
    root.classList.remove('attr-table-open');
    return;
  }
  root.classList.add('attr-table-open');
  const vv = window.visualViewport;
  const teclado = vv && celda && vv.scale === 1 ? Math.round(window.innerHeight - vv.height - vv.offsetTop) : 0;
  const conTeclado = teclado > 100;
  p.classList.toggle('over-keyboard', conTeclado);
  p.style.bottom = conTeclado ? `${teclado}px` : '';
  const disponible = conTeclado ? vv.height : window.innerHeight;
  // En el teléfono apaisado, dos filas y el mapa: con más no quedaría mapa.
  const h = alto ?? (window.innerHeight <= 520 ? 170 : Math.round(window.innerHeight * 0.42));
  p.style.height = `${Math.max(150, Math.min(h, disponible - (conTeclado ? 40 : 130)))}px`;
  root.style.setProperty('--table-top', `${Math.round(window.innerHeight - p.getBoundingClientRect().top)}px`);
  renderRows();
}

function wireResize() {
  const mango = $('attr-table-header');
  mango.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, input')) return;
    e.preventDefault();
    mango.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    const h0 = $('attr-table').getBoundingClientRect().height;
    const mover = (ev) => {
      alto = h0 + (y0 - ev.clientY);
      layout();
    };
    const soltar = () => {
      alto = $('attr-table').getBoundingClientRect().height;
      mango.removeEventListener('pointermove', mover);
      mango.removeEventListener('pointerup', soltar);
      mango.removeEventListener('pointercancel', soltar);
    };
    mango.addEventListener('pointermove', mover);
    mango.addEventListener('pointerup', soltar);
    mango.addEventListener('pointercancel', soltar);
  });
}

/* ---------- abrir y cerrar ---------- */

/**
 * Abre la tabla de una capa importada.
 * @param {string} id
 * @param {object} [feature] elemento que dejar elegido y a la vista
 */
export function openAttrTable(id, feature) {
  const capa = store.getState().imported.find((l) => l.id === id);
  if (!capa) return;
  if (!closeCell()) return;
  ui.closeOverlays();
  const fields = fieldsOf(capa);
  const otra = !tabla || tabla.id !== id;
  if (otra) {
    ui.highlight([]);
    tabla = { id, fields, widths: columnWidths(capa.geojson.features, fields), order: [], count: 0, query: '', sort: null, picked: new Set() };
    $('attr-table-search').value = '';
  }
  computeOrder();
  $('attr-table').classList.remove('hidden');
  if (otra) $('attr-table-scroll').scrollTo(0, 0);
  layout();
  renderAll();
  if (feature) {
    pickInTable(id, feature);
    syncTableHighlight();
  }
  revealPicked();
}

export function closeAttrTable() {
  if (!tabla) return;
  if (!closeCell()) closeCell(false);
  const resaltado = !editing() && tabla.picked.size > 0;
  tabla = null;
  $('attr-table').classList.add('hidden');
  $('attr-table-rows').replaceChildren();
  layout();
  if (resaltado) ui.highlight([]);
}

export const isAttrTableOpen = () => !!tabla;

function onStore() {
  if (!tabla) return;
  if (store.changed('imported') && !layer()) {
    if (celda) closeCell(false);
    closeAttrTable();
    return;
  }
  const cambioModo = store.changed('layerEdit');
  if (cambioModo) {
    if (celda) closeCell(false);
    tabla.picked = new Set();
  }
  if (store.changed('imported')) {
    /*
     * Escribir en una celda no reordena ni refiltra: la fila se iría de debajo
     * del dedo. Se rehace solo si hay elementos de más o de menos.
     */
    if (layer().geojson.features.length !== tabla.count) {
      if (celda) closeCell(false);
      tabla.picked = new Set();
      computeOrder();
    }
  }
  if (cambioModo || store.changed('imported')) {
    renderChrome();
    renderRows();
  } else if (editing() && store.changed('selection') && !propia) {
    revealPicked();
    renderRows();
  }
}

/**
 * @param {object} deps `message`, `closeOverlays`, `highlight(geometrías)` y
 *   `zoom(geometrías, {top, bottom})`, con lo que el mapa tiene tapado
 */
export function initAttrTable(deps) {
  ui = deps;
  $('attr-table-scroll').addEventListener('scroll', onScroll, { passive: true });
  $('attr-table-rows').addEventListener('click', onRowsClick);
  $('attr-table-close').addEventListener('click', closeAttrTable);
  $('attr-table-edit').addEventListener('click', () => {
    if (tabla) store.startLayerEdit(tabla.id);
  });
  $('attr-table-zoom').addEventListener('click', () => {
    if (!tabla) return;
    // Con filtro, lo encontrado queda además elegido: editando, el botón
    // Attributes de la barra cambia todos a la vez.
    if (tabla.order.length < tabla.count) pick(tabla.order.slice());
    zoomTo(tabla.order);
  });
  let espera = null;
  $('attr-table-search').addEventListener('input', (e) => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      if (!tabla) return;
      tabla.query = e.target.value;
      computeOrder();
      $('attr-table-scroll').scrollTop = 0;
      renderChrome();
      renderRows();
    }, 150);
  });
  /*
   * Tocar fuera de la celda la guarda ANTES de que actúe lo que se tocó: en
   * iOS un botón no le quita el foco al campo, y Listo o Guardar .gpkg se
   * harían sin lo último que se escribió.
   */
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (celda && !celda.el.contains(e.target)) closeCell();
    },
    { capture: true },
  );
  wireResize();
  window.addEventListener('resize', layout);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', layout);
    window.visualViewport.addEventListener('scroll', layout);
  }
  store.subscribe(onStore);
}
