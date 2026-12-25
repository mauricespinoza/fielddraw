import * as store from './store.js';
import { chainLines } from './geom.js';
import {
  differencePolygons,
  mergeLines,
  splitLine,
  splitPolygon,
  unionPolygons,
  yieldTo,
} from './geometryOps.js';
import { confirmTopology } from './topology.js';
import { crossings, reshapeGeometry } from './reshape.js';
import { isMultipart } from './layerEdit.js';

/**
 * Orquestación de las herramientas de edición avanzada. Aísla al store de
 * JSTS: aquí se decide qué elementos se tocan y con qué atributos quedan las
 * piezas resultantes.
 */

/**
 * Cortar, restar y unir trabajan con geometrías simples. En el dibujo todas lo
 * son; en una capa de GeoPackage un elemento puede tener varias partes, y
 * elegir por la persona cuál se toca saldría mal. Redibujar no lo necesita: la
 * parte la dice la propia línea, que es la que la cruza.
 */
function requireSingleParts(list) {
  if (list.some((f) => isMultipart(f.geometry))) {
    throw new Error(
      'That feature has several parts. Open its attributes and use Separate parts first.',
    );
  }
}

/**
 * Aplica una línea de corte. Si hay selección, corta solo lo seleccionado;
 * si no, cualquier elemento que la línea cruce — igual que la herramienta de
 * corte de QGIS respecto de la capa activa.
 */
export async function applyCut(cut) {
  const st = store.getState();

  let cutter;
  let cutterId = null;
  if (cut && cut.type === 'feature') {
    const f = store.workingFeatures().find((x) => x.properties.id === cut.id);
    if (!f) throw new Error('The cutting feature no longer exists');
    // Un polígono corta por su borde; de eso se encarga geometryOps.
    cutter = f.geometry;
    cutterId = cut.id;
  } else {
    if (!cut || !Array.isArray(cut.coords) || cut.coords.length < 2) {
      throw new Error('Invalid split line: expected {type:"coords", coords:[...]}');
    }
    cutter = { type: 'LineString', coordinates: cut.coords };
  }

  // Sin selección, todo lo editable: un dataset de StraboSpot cerrado no se toca.
  const base = st.selection.length ? store.selectedFeatures() : store.unlockedFeatures();
  // El cortador nunca se corta a sí mismo.
  const targets = base.filter((f) => f.properties.id !== cutterId);
  requireSingleParts(targets);

  const removed = [];
  const added = [];
  for (const f of targets) {
    const geom = f.geometry;
    const pieces =
      geom.type === 'Polygon'
        ? await splitPolygon(geom, cutter)
        : await splitLine(geom, cutter);
    if (!pieces) continue;
    removed.push(f.properties.id);
    for (const g of pieces) added.push(store.derivedFeature(f, g));
  }

  if (removed.length === 0) return { cortados: 0, piezas: 0 };
  store.replaceFeatures(removed, added);
  return { cortados: removed.length, piezas: added.length };
}

/**
 * Resta un área dibujada a los polígonos: abre una ventana dentro de ellos.
 *
 * A qué se aplica:
 *
 * - con selección, a los polígonos seleccionados y a nadie más;
 * - sin selección, SOLO si hay exactamente un polígono que contenga el área
 *   dibujada. Ahí no hay ambigüedad posible y pedir que se seleccione primero
 *   sería un paso de más en terreno.
 *
 * Con dos o más candidatos se para y se pide elegir. Restarle el mismo hueco a
 * todo lo que se solape borraría área de unidades que nadie nombró, y eso es
 * justo lo que hace que una herramienta destructiva dé miedo usarla.
 *
 * @returns {{abiertos: number, piezas: number, partidos: number}}
 */
export async function applyHole(hole) {
  const st = store.getState();
  if (!hole || !Array.isArray(hole.coords) || hole.coords.length < 3) {
    throw new Error('The area to remove needs at least three vertices.');
  }
  const ring = closeRing(hole.coords);
  if (!ring) {
    throw new Error('That outline encloses no area: it needs three distinct vertices.');
  }
  const cutter = { type: 'Polygon', coordinates: [ring] };

  // Sin selección, todo lo editable: un dataset de StraboSpot cerrado no se toca.
  const base = st.selection.length ? store.selectedFeatures() : store.unlockedFeatures();
  if (st.selection.length) requireSingleParts(base);
  let targets = base.filter((f) => f.geometry && f.geometry.type === 'Polygon');

  if (!st.selection.length) {
    // Sin selección: solo el que de verdad contiene lo dibujado, y solo si es
    // uno. `pointInPolygon` no vale aquí —el hueco puede asomar por el borde—
    // así que se pregunta por el solape real, que es lo que importa.
    const dentro = [];
    for (const f of targets) {
      const r = await differencePolygons(f.geometry, cutter);
      if (r !== null) dentro.push(f);
    }
    if (dentro.length === 0) {
      throw new Error('That area does not fall on any polygon.');
    }
    if (dentro.length > 1) {
      throw new Error(
        `That area overlaps ${dentro.length} polygons. Select the one to open first (Select tool).`,
      );
    }
    targets = dentro;
  }

  if (targets.length === 0) {
    throw new Error('Holes are only cut out of polygons; nothing selected is one.');
  }

  const removed = [];
  const added = [];
  let partidos = 0;
  let vaciados = 0;
  for (const f of targets) {
    const piezas = await differencePolygons(f.geometry, cutter);
    if (piezas === null) continue;
    if (piezas.length === 0) {
      // El área cubría el polígono entero. Borrarlo sin decirlo sería la peor
      // respuesta posible a un trazo que se pasó de largo.
      vaciados++;
      continue;
    }
    removed.push(f.properties.id);
    if (piezas.length > 1) partidos++;
    for (const g of piezas) added.push(store.derivedFeature(f, g));
  }

  if (removed.length === 0) {
    if (vaciados) {
      throw new Error(
        `That area covers ${vaciados === 1 ? 'the whole polygon' : 'the whole of every polygon'}. Nothing was removed: draw the hole inside it.`,
      );
    }
    return { abiertos: 0, piezas: 0, partidos: 0 };
  }

  store.replaceFeatures(removed, added);
  return { abiertos: removed.length, piezas: added.length, partidos };
}

/**
 * Aplica una línea de reshape a los elementos seleccionados.
 *
 * Exige selección, por lo mismo que Cortar: el gesto es una línea cualquiera
 * sobre el mapa y, sin acotar a qué afecta, redibujaría de golpe todo lo que
 * cruce. Los que la línea no cruce lo suficiente se quedan como estaban, sin
 * que eso sea un error — es lo normal al trazar sobre un mapa con varias
 * geometrías cerca.
 *
 * Es síncrono: no usa JSTS, así que no hay nada que descargar ni esperar.
 *
 * @param {{coords: Array, tolerance?: number}} linea `tolerance`: ver
 *   `reshapeGeometry`
 * @returns {{redibujados: number, intactos: number, cambios: Array}} `cambios`:
 *   los contornos redibujados, para `settleNeighbours`
 */
export function applyReshape(linea) {
  const st = store.getState();
  if (!linea || !Array.isArray(linea.coords) || linea.coords.length < 2) {
    throw new Error('Invalid reshape line');
  }
  if (st.selection.length === 0) {
    throw new Error(
      'Select what you want to reshape first: Select tool, tap it, then come back to Reshape.',
    );
  }

  const ids = new Set(st.selection);
  let redibujados = 0;
  const cambios = [];
  const features = store.workingFeatures().map((f) => {
    if (!ids.has(f.properties.id)) return f;
    const geometry = reshapeGeometry(f.geometry, linea.coords, linea.tolerance);
    if (!geometry) return f;
    redibujados++;
    if (isPolygonal(geometry)) cambios.push({ antes: f.geometry, despues: geometry });
    return { ...f, geometry };
  });

  if (redibujados > 0) {
    store.pushHistory();
    store.setFeatures(features);
  }
  return { redibujados, intactos: st.selection.length - redibujados, cambios };
}

const isPolygonal = (g) => !!g && (g.type === 'Polygon' || g.type === 'MultiPolygon');

function bboxOfPolygon(g) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    for (const [x, y] of p[0]) {
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
  }
  return b;
}

/** Cuántas veces cruza la línea el contorno, contando todos sus anillos. */
function timesCrossed(g, line) {
  return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
    .flat()
    .reduce((n, r) => n + crossings(r.slice(0, -1), line, true).length, 0);
}

/** Área plana, respecto de un origen cercano para no perder decimales. */
function planeArea(g, [ox, oy]) {
  let total = 0;
  for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    p.forEach((r, i) => {
      let s = 0;
      for (let k = 1; k < r.length; k++) {
        s += (r[k - 1][0] - ox) * (r[k][1] - oy) - (r[k][0] - ox) * (r[k - 1][1] - oy);
      }
      total += (i ? -1 : 1) * Math.abs(s / 2);
    });
  }
  return total;
}

/**
 * Después de un Reshape, acomoda los polígonos VECINOS al contorno nuevo.
 *
 * En un mapa geológico el borde de una unidad es también el de la de al lado.
 * Redibujar solo una la dejaba metida debajo de su vecina —que se pinta encima
 * y tapa el cambio, como si no hubiera pasado nada— o abría un hueco entre las
 * dos. Va con la edición topológica, igual que mover un nodo compartido.
 *
 * - Si el tramo redibujado era el contacto con UN vecino, la misma línea lo
 *   redibuja a él: gana lo que el otro pierde, o al revés.
 * - Si el polígono creció sobre varios, cada uno cede lo que quedó cubierto.
 * - Si se encogió ante varios no hay forma de saber de quién es lo que soltó:
 *   queda libre.
 *
 * Entra en el mismo paso de Deshacer que el Reshape.
 *
 * @returns {Promise<{vecinos: number, cubiertos: number, fallidos: number}>}
 *   `cubiertos`: los que habrían desaparecido enteros, y se dejan como estaban;
 *   `fallidos`: los que no se pudieron calcular
 */
export async function settleNeighbours(cambios, linea) {
  const st = store.getState();
  const nada = { vecinos: 0, cubiertos: 0, fallidos: 0 };
  if (!st.topoEdit || !cambios.length) return nada;
  const lista = store.workingFeatures();
  const elegidos = new Set(st.selection);
  const visibles = new Set(store.pickableFeatures().map((f) => f.properties.id));
  const vecinos = store
    .unlockedFeatures()
    .filter((f) => isPolygonal(f.geometry) && !elegidos.has(f.properties.id) && visibles.has(f.properties.id));

  const nuevas = new Map(); // id → geometrías; la primera es la del elemento
  const actual = (f) => (nuevas.has(f.properties.id) ? nuevas.get(f.properties.id)[0] : f.geometry);
  let cubiertos = 0;
  let fallidos = 0;
  for (const { antes, despues } of cambios) {
    const a = bboxOfPolygon(antes);
    const d = bboxOfPolygon(despues);
    const caja = [Math.min(a[0], d[0]), Math.min(a[1], d[1]), Math.max(a[2], d[2]), Math.max(a[3], d[3])];
    const cerca = vecinos.filter((f) => {
      const b = bboxOfPolygon(actual(f));
      return b[0] <= caja[2] && b[2] >= caja[0] && b[1] <= caja[3] && b[3] >= caja[1];
    });
    const gano = planeArea(despues, caja) - planeArea(antes, caja);

    // El contacto con un solo vecino: lo que uno gana es justo lo que cede el otro.
    let resuelto = false;
    for (const f of cerca) {
      const g = actual(f);
      const out = reshapeGeometry(g, linea.coords, linea.tolerance);
      // Si la línea lo cruza más veces, pasó a un tercero: no es solo suyo.
      if (!out || timesCrossed(g, linea.coords) > 2) continue;
      const cedio = planeArea(g, caja) - planeArea(out, caja);
      if (Math.abs(cedio - gano) > Math.abs(gano) * 1e-6) continue;
      nuevas.set(f.properties.id, [out, ...(nuevas.get(f.properties.id) || []).slice(1)]);
      resuelto = true;
      break;
    }
    if (resuelto) continue;

    for (const f of cerca) {
      const g = actual(f);
      let piezas;
      try {
        piezas = await yieldTo(g, antes, despues);
      } catch {
        // Una geometría que no se deja calcular no impide acomodar las demás.
        fallidos++;
        continue;
      }
      if (!piezas) continue;
      if (!piezas.length) {
        cubiertos++;
        continue;
      }
      const resto = (nuevas.get(f.properties.id) || []).slice(1);
      nuevas.set(
        f.properties.id,
        g.type === 'MultiPolygon'
          ? [{ type: 'MultiPolygon', coordinates: piezas.map((p) => p.coordinates) }, ...resto]
          : [...piezas, ...resto],
      );
    }
  }
  // Mientras se calculaba se pudo deshacer o cerrar la capa.
  if (!nuevas.size || store.workingFeatures() !== lista) return { ...nada, cubiertos, fallidos };
  store.setFeatures(
    lista.flatMap((f) => {
      const gs = nuevas.get(f.properties.id);
      if (!gs) return [f];
      return [{ ...f, geometry: gs[0] }, ...gs.slice(1).map((g) => store.derivedFeature(f, g))];
    }),
  );
  return { vecinos: nuevas.size, cubiertos, fallidos };
}

/**
 * Confirmación topológica sobre la selección, o sobre todo el dibujo si no hay
 * nada seleccionado. Deja a los elementos contiguos compartiendo vértices.
 */
export function applyTopology() {
  const st = store.getState();
  // Lo de un dataset cerrado no entra: la topología movería sus vértices.
  const targets = st.selection.length ? store.selectedFeatures() : store.unlockedFeatures();
  if (targets.length < 2) {
    throw new Error('The topology check needs at least two features.');
  }

  const result = confirmTopology(targets, { toleranceMeters: st.topoTolerance });
  const byId = new Map(result.features.map((f) => [f.properties.id, f]));
  const actuales = store.workingFeatures();
  const features = actuales.map((f) => byId.get(f.properties.id) || f);

  const cambio =
    result.fusionados > 0 || result.insertados > 0
      ? features.some((f, i) => f !== actuales[i])
      : false;
  if (cambio) {
    store.pushHistory();
    store.setFeatures(features);
  }
  return { ...result, revisados: targets.length, cambio };
}

/**
 * Convierte las líneas seleccionadas en un polígono, cerrando el anillo.
 *
 * Con varias líneas se encadenan primero por sus extremos más próximos: en el
 * terreno el borde de una unidad casi nunca es un solo trazo, sino un contacto
 * más una falla más otro contacto, y lo que se quiere al seleccionarlos todos
 * es el polígono que encierran, no un polígono por trazo. El puente entre
 * pieza y pieza queda como un segmento recto, igual que en Unir.
 *
 * El polígono nace con la unidad de los contactos (la más repetida) o, si no
 * la tienen, con la activa de la paleta —una línea no tiene
 * unidad de la que heredarla— y conserva certeza y opacidad de la primera
 * línea. Las líneas de origen desaparecen: es una conversión, no una copia.
 */
export function applyLinesToPolygon() {
  const st = store.getState();
  const sel = store.selectedFeatures();
  const lineas = sel.filter((f) => f.geometry.type === 'LineString');
  if (lineas.length === 0) throw new Error('Select at least one line to convert');

  const chained =
    lineas.length === 1
      ? lineas[0].geometry.coordinates.slice()
      : chainLines(lineas.map((f) => f.geometry.coordinates));
  const ring = closeRing(chained || []);
  if (!ring) {
    throw new Error('The line does not enclose an area: it needs three distinct vertices.');
  }

  // Si los contactos traen unidad asignada, el polígono conserva la que más
  // se repite (en un empate, la de la primera línea que la nombra); sin
  // ninguna, vale la activa de la paleta.
  const votos = new Map();
  for (const l of lineas) {
    const u = l.properties.unitAboveId;
    if (u && st.units.some((x) => x.id === u)) votos.set(u, (votos.get(u) || 0) + 1);
  }
  let unitId = st.polygonType;
  let mejor = 0;
  for (const [id, n] of votos) {
    if (n > mejor) {
      mejor = n;
      unitId = id;
    }
  }
  const unit = st.units.find((u) => u.id === unitId);
  const source = lineas[0];
  const polygon = store.derivedFeature(source, { type: 'Polygon', coordinates: [ring] });
  // `flip` es del ornamento de la falla y no significa nada en un polígono;
  // `type` pasa de ser el tipo de línea a ser el id de la unidad.
  delete polygon.properties.flip;
  polygon.properties = {
    ...polygon.properties,
    kind: 'polygon',
    type: unitId,
    unit: unit ? unit.name : '',
    code: unit ? unit.code : '',
  };
  for (const k of ['unitAboveId', 'unitBelowId', 'contactLabel']) delete polygon.properties[k];

  store.replaceFeatures(
    lineas.map((f) => f.properties.id),
    [polygon],
  );
  return { desde: lineas.length, unidad: unit ? unit.name : '' };
}

/**
 * Anillo cerrado a partir de una polilínea: quita los puntos repetidos
 * seguidos —que un trazo a pulso deja de sobra— y repite el primero al final
 * si hacía falta. Devuelve null si no quedan tres vértices distintos, que es
 * lo mínimo para encerrar área.
 */
function closeRing(coords) {
  const pts = [];
  for (const c of coords) {
    const last = pts[pts.length - 1];
    if (!last || last[0] !== c[0] || last[1] !== c[1]) pts.push(c.slice());
  }
  // Un anillo que ya venía cerrado no debe contar dos veces su primer punto.
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (pts.length > 1 && first[0] === last[0] && first[1] === last[1]) pts.pop();
  if (pts.length < 3) return null;
  return [...pts, first.slice()];
}

/** Une los elementos seleccionados; todos deben ser del mismo tipo. */
export async function applyMerge() {
  const sel = store.selectedFeatures();
  if (sel.length < 2) throw new Error('Select at least two features to merge');
  requireSingleParts(sel);

  const kinds = new Set(sel.map((f) => f.geometry.type));
  if (kinds.size > 1) throw new Error('Lines and polygons cannot be merged together');

  const esPoligono = kinds.has('Polygon');
  // Antes de unir polígonos se fuerza la topología entre ellos: dos bordes
  // que no coincidían al milímetro producirían slivers, y un sliver es un
  // hueco interior en la unión. Snapear primero es más barato que limpiarlos
  // después, y deja el resultado con nodos compartidos de verdad.
  const geoms = esPoligono
    ? confirmTopology(sel, { toleranceMeters: store.getState().topoTolerance }).features.map(
        (f) => f.geometry,
      )
    : sel.map((f) => f.geometry);

  let result = esPoligono ? await unionPolygons(geoms) : await mergeLines(geoms);
  if (!result || result.length === 0) throw new Error('The merge produced no geometry');

  // Líneas que no se tocan: en vez de rendirse, se encadenan por sus extremos
  // más próximos, que es lo que uno haría a mano.
  let puenteadas = 0;
  if (!esPoligono && result.length > 1) {
    const chained = chainLines(result.map((g) => g.coordinates));
    if (chained) {
      puenteadas = result.length - 1;
      result = [{ type: 'LineString', coordinates: chained }];
    }
  }

  store.replaceFeatures(
    sel.map((f) => f.properties.id),
    result.map((g) => store.derivedFeature(sel[0], g)),
  );
  return { desde: sel.length, hasta: result.length, puenteadas };
}
