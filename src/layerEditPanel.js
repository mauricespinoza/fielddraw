/**
 * La interfaz de editar una capa de GeoPackage: el menú del ✎ con las dos
 * maneras de hacerlo, la barra que acompaña a la edición, el recuadro de
 * atributos y el guardado del `.gpkg`.
 *
 * Lo que necesita de `ui.js` llega en `initLayerEdit`: importarlo de vuelta
 * cerraría un ciclo entre los dos módulos.
 */
import * as store from './store.js';
import { formatValue } from './attrs.js';
import {
  distinctValues,
  fieldFamily,
  fieldsOf,
  isMultipart,
  layerChanges,
  parseFieldValue,
  sameSource,
} from './layerEdit.js';
import { getSourceFile } from './importedFiles.js';
import { buildLayerGeoPackage, writeBackToGeoPackage } from './gpkg/writeBack.js';
import { downloadBlob } from './persistence.js';

const $ = (id) => document.getElementById(id);

let ui = null;

const plural = (n, que) => `${n} ${que}${n === 1 ? '' : 's'}`;

function changesText(layer) {
  const c = layerChanges(layer);
  const partes = [
    c.changed ? `${c.changed} changed` : '',
    c.added ? `${c.added} new` : '',
    c.deleted ? `${c.deleted} deleted` : '',
  ].filter(Boolean);
  return partes.join(', ') || 'no changes';
}

function button(texto, onClick, cls = 'pill wide') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = texto;
  b.addEventListener('click', onClick);
  return b;
}

function hint(texto) {
  const p = document.createElement('p');
  p.className = 'hint';
  p.textContent = texto;
  return p;
}

/* ---------- el menú del ✎ ---------- */

/** Las dos maneras de editar una capa importada, y qué cuesta cada una. */
export function openLayerEditMenu(id) {
  const capa = store.getState().imported.find((l) => l.id === id);
  if (!capa) return;
  const n = capa.geojson.features.length;
  const cambios = layerChanges(capa);
  $('layer-edit-title').textContent = `Edit “${capa.label}”`;
  const body = $('layer-edit-body');
  body.replaceChildren();

  body.append(
    button('Edit the GeoPackage layer', () => begin(id), 'pill accent wide'),
    hint(
      'It stays a GeoPackage layer: same QGIS style, columns and features. Move, draw, split or delete, and edit its attributes; then save the .gpkg.',
    ),
  );

  const pasar = button('Convert to FieldDraw', () => {
    ui.closeOverlays();
    ui.adopt(capa);
  });
  pasar.disabled = n === 0;
  body.append(
    pasar,
    hint(
      `Moves its ${plural(n, 'feature')} into the drawing, with FieldDraw symbology, units and every tool. The QGIS style is lost and the layer leaves the list; Undo brings it back.`,
    ),
  );

  if (cambios.total) {
    body.append(
      button('Save .gpkg', () => {
        ui.closeOverlays();
        saveLayer(id);
      }),
      hint(`Edited: ${changesText(capa)}.`),
    );
  }
  ui.openPanel('layer-edit-menu');
}

function begin(id) {
  ui.closeOverlays();
  if (!store.startLayerEdit(id)) return;
  const capa = store.editedLayer();
  const dibujar = { point: 'Control adds a point', line: 'Line draws a new one', polygon: 'Polygon draws a new one' };
  ui.message(
    `Editing “${capa.label}”. Tap a feature to select it, press and hold for its attributes. ${dibujar[capa.kind] || dibujar.line}, all from the Create menu.`,
    'info',
  );
}

/* ---------- la barra ---------- */

function renderBar() {
  const capa = store.editedLayer();
  $('layer-edit-bar').classList.toggle('hidden', !capa);
  if (!capa) return;
  $('layer-edit-note').textContent = capa.label;
  $('layer-edit-count').textContent = changesText(capa);
  $('layer-edit-attrs').disabled = store.getState().selection.length === 0;
  $('layer-edit-save').disabled = layerChanges(capa).total === 0;
}

function finish() {
  /*
   * Con una línea de Reshape, Split o Hole a medias, Listo la aplica y no
   * cierra la capa. Hay dos botones con ese nombre a la vez, el del trazo y el
   * de la capa, y éste descartaba la línea sin decir nada.
   */
  const { draft } = store.getState();
  if (draft && ['reshape', 'cut', 'hole'].includes(draft.kind) && draft.coords.length > 1) {
    store.finishDraft();
    return;
  }
  const capa = store.editedLayer();
  store.finishLayerEdit();
  const despues = capa && store.getState().imported.find((l) => l.id === capa.id);
  if (despues && layerChanges(despues).total) {
    ui.message(
      `“${despues.label}” keeps its edits here (${changesText(despues)}). To take them to QGIS, use ✎ › Save .gpkg in Layers.`,
      'info',
    );
  }
}

function discard() {
  const { layerEdit } = store.getState();
  if (!layerEdit) return;
  const tocada = store.canUndo() || store.canRedo();
  if (tocada && !confirm('Discard everything done to this layer since you opened it for editing?')) return;
  store.discardLayerEdit();
}

/* ---------- atributos ---------- */

const NOTES = /^(notes?|notas?|observ.*|comment.*|descri.*)$/i;

/** Lo tecleado que todavía no llegó a la capa: columna → texto. */
let pending = new Map();
let editing = null;

const abierto = () => editing && !$('attrs').classList.contains('hidden');

/**
 * Escribe lo que quede a medio teclear. Cerrar el recuadro tocando el mapa lo
 * esconde antes de que el campo avise de su cambio, y sin esto lo último que
 * se escribió se perdería.
 */
export function flushLayerAttributes() {
  if (!pending.size) return;
  const campos = pending;
  pending = new Map();
  if (!editing || !store.getState().layerEdit) return;
  const patch = {};
  const errores = [];
  for (const [name, { raw, type }] of campos) {
    const r = parseFieldValue(raw, type);
    if (r.error) errores.push(`${name} takes ${r.error}`);
    else patch[name] = r.value;
  }
  if (Object.keys(patch).length) store.updateLayerAttributes(patch);
  if (errores.length) ui.message(`Not saved: ${errores.join('; ')}.`, 'warn');
}

let listas = 0;

/**
 * El control de una columna según su tipo, con su valor puesto. Lo comparten
 * este recuadro y las celdas de la tabla (`attrTablePanel.js`). Si trae
 * `listEl`, quien llama lo cuelga al lado.
 */
export function fieldControl(campo, valor, capa, distintos = false) {
  const familia = fieldFamily(campo.type);
  let el;
  if (familia === 'boolean') {
    el = document.createElement('select');
    for (const [v, t] of [['', distintos ? '(several)' : '—'], ['1', 'true'], ['0', 'false']]) {
      el.append(new Option(t, v));
    }
    el.value = valor === null ? '' : String(Number(valor));
  } else {
    const texto = valor === null ? '' : String(valor);
    const largo = familia === 'text' && (NOTES.test(campo.name) || texto.length > 60 || texto.includes('\n'));
    el = document.createElement(largo ? 'textarea' : 'input');
    if (largo) el.rows = 3;
    else {
      el.type = familia === 'date' ? 'date' : 'text';
      if (familia === 'text') {
        // Los valores que ya usa la columna: en una carta la unidad tiene que
        // escribirse igual que las demás o el estilo no la reconoce.
        const lista = document.createElement('datalist');
        lista.id = `le-dl-${++listas}`;
        for (const v of distinctValues(capa, campo.name)) lista.append(new Option('', v));
        el.setAttribute('list', lista.id);
        el.listEl = lista;
      }
    }
    el.value = texto;
    el.placeholder = distintos ? '(several values)' : '';
  }
  return el;
}

function control(campo, valores, capa) {
  const distintos = new Set(valores.map((v) => v ?? null)).size > 1;
  const el = fieldControl(campo, distintos ? null : (valores[0] ?? null), capa, distintos);
  const anotar = () => pending.set(campo.name, { raw: el.value, type: campo.type });
  el.addEventListener('input', anotar);
  el.addEventListener('change', () => {
    anotar();
    flushLayerAttributes();
  });
  return el;
}

/** El recuadro de atributos de lo elegido en la capa, editable. */
export function openLayerAttributes(screen) {
  const capa = store.editedLayer();
  const sel = store.selectedFeatures();
  if (!capa || !sel.length) return;
  flushLayerAttributes();
  editing = store.getState().selection;

  $('attrs-title').textContent =
    sel.length === 1 ? `${capa.label}: 1 feature` : `${capa.label}: ${sel.length} features`;
  const body = $('attrs-body');
  body.replaceChildren();
  const campos = fieldsOf(capa);
  if (!campos.length) body.append(hint('This layer has no attribute columns.'));

  for (const campo of campos) {
    const valores = sel.map((f) => f.src.properties[campo.name]);
    const fijo = campo.pk || fieldFamily(campo.type) === 'binary';
    const row = document.createElement(fijo ? 'div' : 'label');
    row.className = fijo ? 'attrs-row' : 'attrs-row attrs-edit';
    const k = document.createElement('span');
    k.className = 'k';
    k.textContent = campo.name;
    row.append(k);
    if (fijo) {
      const v = document.createElement('span');
      v.className = 'v';
      v.textContent = sel.length > 1 ? '…' : formatValue(valores[0]);
      row.append(v);
    } else {
      const el = control(campo, valores, capa);
      row.append(el);
      if (el.listEl) row.append(el.listEl);
    }
    body.append(row);
  }

  const acciones = document.createElement('div');
  acciones.className = 'attrs-actions';
  acciones.append(
    button('Edit nodes', () => {
      ui.closeOverlays();
      store.setTool('vertices');
    }, 'pill'),
    button('Table', () => ui.openTable(capa.id), 'pill'),
  );
  if (sel.some((f) => isMultipart(f.geometry))) {
    acciones.append(
      button('Separate parts', () => {
        ui.closeOverlays();
        const n = store.explodeSelected();
        if (n) ui.message(`Separated into ${plural(n, 'feature')}.`, 'info');
      }, 'pill'),
    );
  }
  acciones.append(
    button('Delete', () => {
      ui.closeOverlays();
      store.deleteSelected();
    }, 'pill danger'),
  );
  body.append(acciones);
  ui.position($('attrs'), screen);
}

/** Dónde está en pantalla lo elegido, para abrir el recuadro a su lado. */
function screenOfSelection() {
  const map = ui.map();
  const f = store.selectedFeatures()[0];
  if (!map || !f) return [window.innerWidth / 2, 120];
  let c = f.geometry.coordinates;
  while (typeof c[0] !== 'number') c = c[0];
  const p = map.project(c);
  const r = map.getContainer().getBoundingClientRect();
  return [r.left + p.x, r.top + p.y];
}

/* ---------- guardar ---------- */

const baseName = (s) => String(s || '').replace(/\.(gpkg|geopackage)$/i, '');

/**
 * Descarga el GeoPackage con lo editado. Si el original está en el
 * dispositivo, es ese mismo archivo con sus cambios —los de TODAS las capas
 * que salieron de él, o guardar una dejaría fuera a las demás—. Si no está,
 * uno nuevo con esta capa, diciendo qué no lleva.
 */
export async function saveLayer(id) {
  const imported = store.getState().imported;
  const capa = imported.find((l) => l.id === id);
  if (!capa) return;
  ui.busy('Saving the GeoPackage…');
  try {
    const original = await getSourceFile(capa.sourceKey);
    let bytes;
    let nombre;
    let texto;
    let avisos = [];
    if (original) {
      const editadas = imported.filter((l) => l.sourceKey === capa.sourceKey && layerChanges(l).total);
      // Dos capas sobre una tabla llevan los mismos cambios: se escriben una vez.
      const capas = editadas.filter((l, i) => editadas.findIndex((x) => sameSource(x, l)) === i);
      ({ bytes, warnings: avisos } = await writeBackToGeoPackage(await original.arrayBuffer(), capas));
      nombre = `${baseName(capa.sourceFile || original.name) || 'layer'}-edited.gpkg`;
      texto = `${nombre}: the original GeoPackage with your edits in ${capas.map((l) => `“${l.label}” (${changesText(l)})`).join(', ')}.`;
    } else {
      bytes = await buildLayerGeoPackage(capa);
      nombre = `${baseName(capa.label).replace(/[\\/:*?"<>|]+/g, '_') || 'layer'}-edited.gpkg`;
      texto = `${nombre}: a new GeoPackage with this layer in EPSG:4326.`;
      avisos = [
        'The original file is not on this device, so the QGIS style, its CRS and its other tables are not included. Importing it again keeps them for the next edits.',
      ];
    }
    downloadBlob(new Blob([bytes], { type: 'application/geopackage+sqlite3' }), nombre);
    ui.message([texto, ...avisos].join(' '), avisos.length ? 'warn' : 'info');
  } catch (err) {
    ui.message(`Could not save the GeoPackage: ${err.message}`);
  } finally {
    ui.busy(null);
  }
}

/**
 * @param {object} deps `message`, `busy`, `closeOverlays`, `openPanel`,
 *   `position(menu, screen)`, `adopt(layer)`, `openTable(id)` y `map()`
 */
export function initLayerEdit(deps) {
  ui = deps;
  $('btn-close-layer-edit-menu').addEventListener('click', () => ui.closeOverlays());
  $('layer-edit-attrs').addEventListener('click', () => openLayerAttributes(screenOfSelection()));
  $('layer-edit-save').addEventListener('click', () => {
    const capa = store.editedLayer();
    if (capa) saveLayer(capa.id);
  });
  $('layer-edit-discard').addEventListener('click', discard);
  $('layer-edit-done').addEventListener('click', finish);
  store.subscribe(() => {
    if (store.changed('layerEdit') || store.changed('imported') || store.changed('selection')) renderBar();
    // El recuadro habla de una selección: si cambió, ya no es de nadie.
    if (abierto() && (store.changed('selection') || store.changed('layerEdit'))) {
      if (editing !== store.getState().selection) {
        pending.clear();
        editing = null;
        $('attrs').classList.add('hidden');
      }
    }
    if (store.changed('layerFeatureAdded') && store.getState().layerEdit) {
      openLayerAttributes(screenOfSelection());
    }
  });
}
