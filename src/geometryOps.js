/**
 * Cortar y unir geometrías, sobre JSTS (el port JavaScript de JTS).
 *
 * Se carga por <script> y no como módulo: jsts no publica build ESM. Son ~500
 * KB que salen de `vendor/`, así que también están disponibles sin señal; se
 * piden la primera vez que se usa una de estas dos herramientas.
 */

import { removeCollinear } from './topology.js';
import { loadVendorScript } from './vendorPaths.js';

let jstsPromise = null;

export function loadJsts() {
  if (!jstsPromise) {
    jstsPromise = (async () => {
      if (!globalThis.jsts) await loadVendorScript('jsts.min.js');
      if (!globalThis.jsts) throw new Error('jsts did not load');
      return globalThis.jsts;
    })();
  }
  return jstsPromise;
}

/** JSTS devuelve colecciones estilo Java; esto las normaliza a un array. */
function toArray(collection) {
  if (!collection) return [];
  if (Array.isArray(collection)) return collection;
  if (typeof collection.toArray === 'function') return Array.from(collection.toArray());
  if (typeof collection.iterator === 'function') {
    const out = [];
    const it = collection.iterator();
    while (it.hasNext()) out.push(it.next());
    return out;
  }
  return [];
}

/**
 * Un polígono usado como cortador corta por su BORDE. Sin esto, `union` con
 * una geometría de área no noda nada útil y el corte no ocurriría.
 */
function asCutter(geometry) {
  return geometry.getDimension() === 2 ? geometry.getBoundary() : geometry;
}

function parts(geometry) {
  const n = geometry.getNumGeometries();
  const out = [];
  for (let i = 0; i < n; i++) out.push(geometry.getGeometryN(i));
  return out;
}

/**
 * Tolerancia para decidir si un trozo cae SOBRE una geometría.
 *
 * Relativa al tamaño de la propia geometría, porque las coordenadas pueden
 * venir en grados (valores ~70) o en metros UTM (~1e6) y una tolerancia fija
 * sería absurda en uno de los dos casos. A 1e-9 del largo, sobre un corte de
 * 8 km son ocho micras: muy por encima del ruido de coma flotante —del orden
 * de 1e-14 sobre valores de 71— y muy por debajo de cualquier geometría real.
 */
const ON_LINE_REL_TOL = 1e-9;

/**
 * Corta una línea con otra.
 *
 * `union` noda ambas geometrías en sus intersecciones; el resultado trae los
 * trozos de las DOS, así que hay que quedarse con los de la original.
 *
 * Esa criba se hace con el PUNTO INTERIOR de cada trozo y su distancia a la
 * línea, no preguntando si al restarle la original queda algo. Lo segundo es
 * lo que había y fallaba: un corte oblicuo cualquiera —dos líneas cruzándose
 * en aspa— devolvía `difference` no vacía para los cuatro trozos, incluidos
 * los dos que SÍ son de la línea, así que no sobrevivía ninguno y la
 * herramienta contestaba "no cruzó nada" sobre un cruce evidente. El punto de
 * intersección que calcula el nodado no es exactamente representable, de modo
 * que el trozo no queda como subconjunto exacto de la original y el predicado
 * booleano dice que no. Una distancia con tolerancia no tiene ese problema, y
 * es además la misma receta que ya usaba el corte de polígonos.
 *
 * @returns {object[]|null} geometrías GeoJSON, o null si no hubo corte real.
 */
export async function splitLine(lineGeoJSON, cutterGeoJSON) {
  const jsts = await loadJsts();
  const reader = new jsts.io.GeoJSONReader();
  const writer = new jsts.io.GeoJSONWriter();

  const line = reader.read(lineGeoJSON);
  const cutter = asCutter(reader.read(cutterGeoJSON));
  if (!line.intersects(cutter)) return null;

  const noded = line.union(cutter);
  const tol = Math.max(line.getLength(), 1e-12) * ON_LINE_REL_TOL;
  const kept = parts(noded).filter((g) => {
    if (g.isEmpty() || g.getLength() === 0) return false;
    return midpointOf(jsts, g).distance(line) <= tol;
  });
  return kept.length > 1 ? kept.map((g) => writer.write(g)) : null;
}

/**
 * Punto a MEDIA LONGITUD de una polilínea.
 *
 * No sirve `getInteriorPoint()`: en JTS eso devuelve un VÉRTICE —el más
 * cercano al centroide— y en un trozo de dos puntos ese vértice es uno de los
 * extremos. Justo el extremo que toca el cruce está sobre la otra línea, así
 * que la prueba de distancia daba cero y aceptaba también los trozos del
 * cortador: el corte devolvía cuatro pedazos donde había dos.
 */
function midpointOf(jsts, g) {
  const idx = new jsts.linearref.LengthIndexedLine(g);
  return g.getFactory().createPoint(idx.extractPoint(g.getLength() / 2));
}

/**
 * Corta un polígono con una línea.
 *
 * Receta clásica de JTS: se unen los anillos del polígono con la línea de
 * corte para nodarlos, se poligoniza el resultado y se descartan las piezas
 * que caen fuera del polígono original.
 */
export async function splitPolygon(polygonGeoJSON, cutterGeoJSON) {
  const jsts = await loadJsts();
  const reader = new jsts.io.GeoJSONReader();
  const writer = new jsts.io.GeoJSONWriter();

  const poly = reader.read(polygonGeoJSON);
  const cutter = asCutter(reader.read(cutterGeoJSON));
  if (!poly.intersects(cutter)) return null;

  const noded = poly.getBoundary().union(cutter);
  const polygonizer = new jsts.operation.polygonize.Polygonizer();
  polygonizer.add(noded);

  const pieces = toArray(polygonizer.getPolygons()).filter((p) => {
    if (p.isEmpty() || p.getArea() === 0) return false;
    return poly.contains(p.getInteriorPoint());
  });
  return pieces.length > 1 ? pieces.map((p) => writer.write(p)) : null;
}

/**
 * Une líneas contiguas en el menor número posible de polilíneas — el
 * equivalente de "Unir elementos seleccionados" de QGIS sobre líneas.
 * Las que no se tocan quedan como estaban.
 */
export async function mergeLines(geometries) {
  const jsts = await loadJsts();
  const reader = new jsts.io.GeoJSONReader();
  const writer = new jsts.io.GeoJSONWriter();

  const merger = new jsts.operation.linemerge.LineMerger();
  for (const g of geometries) merger.add(reader.read(g));
  const merged = toArray(merger.getMergedLineStrings());
  if (merged.length === 0) return null;
  return merged.map((g) => writer.write(g));
}

/**
 * Une polígonos. Si el resultado queda en piezas inconexas se devuelven por
 * separado: el modelo de datos guarda polígonos simples, no multiparte.
 *
 * Con `clean` (por omisión) el resultado se deja como un polígono limpio: solo
 * el anillo exterior y sin nodos colineales. Es lo que se quiere al fusionar
 * unidades contiguas — los huecos que aparecen ahí no son geología, son
 * slivers de dos bordes que no coincidían al milímetro, y la fila de vértices
 * que deja el borde común desaparecido no aporta forma.
 */
export async function unionPolygons(geometries, { clean = true } = {}) {
  const jsts = await loadJsts();
  const reader = new jsts.io.GeoJSONReader();
  const writer = new jsts.io.GeoJSONWriter();

  // `buffer(0)` normaliza geometrías con autointersecciones: sin esto, un
  // polígono dibujado a mano que se cruza a sí mismo hace fallar el union.
  const read = (g) => {
    const geom = reader.read(g);
    return geom.isValid() ? geom : geom.buffer(0);
  };

  let acc = read(geometries[0]);
  for (let i = 1; i < geometries.length; i++) acc = acc.union(read(geometries[i]));
  if (acc.isEmpty()) return null;

  const out = parts(acc).filter((p) => !p.isEmpty() && p.getArea() > 0);
  if (!out.length) return null;
  const written = out.map((p) => writer.write(p));
  return clean ? written.map(cleanPolygon) : written;
}

/**
 * Resta un área a un polígono.
 *
 * Es la operación que abre una ventana dentro de una unidad: un stock que la
 * atraviesa, una laguna, un techo colgante. El resultado puede ser de tres
 * formas, y las tres son legítimas:
 *
 * - un polígono CON ANILLO INTERIOR, si lo restado cae entero dentro;
 * - varias piezas, si lo restado lo atraviesa de lado a lado — ahí restar
 *   parte en dos, igual que un corte;
 * - nada, si lo restado lo cubre por completo. Eso se devuelve como lista
 *   vacía y NO como null: quien llama tiene que poder distinguir "no se tocaron"
 *   de "no queda nada", porque borrar el elemento entero sin decirlo sería la
 *   peor manera de responder a un trazo mal cerrado.
 *
 * @returns {object[]|null} piezas GeoJSON, [] si no queda nada, null si no se
 *   tocan y por tanto no hay nada que hacer.
 */
export async function differencePolygons(polygonGeoJSON, holeGeoJSON) {
  const jsts = await loadJsts();
  const reader = new jsts.io.GeoJSONReader();
  const writer = new jsts.io.GeoJSONWriter();

  // `buffer(0)` normaliza un trazo a mano que se cruza a sí mismo; sin esto,
  // un anillo con un lazo hace fallar la resta en vez de dar el hueco.
  const normaliza = (g) => {
    const geom = reader.read(g);
    return geom.isValid() ? geom : geom.buffer(0);
  };

  const poly = normaliza(polygonGeoJSON);
  const hueco = normaliza(holeGeoJSON);
  if (poly.isEmpty() || hueco.isEmpty()) return null;
  if (!poly.intersects(hueco)) return null;

  const resto = poly.difference(hueco);
  if (resto.isEmpty()) return [];

  const piezas = parts(resto).filter((g) => !g.isEmpty() && g.getArea() > 0);
  if (!piezas.length) return [];
  // Nada cambió de verdad: el área restada caía fuera salvo por el contacto.
  if (piezas.length === 1 && Math.abs(piezas[0].getArea() - poly.getArea()) < poly.getArea() * 1e-12) {
    return null;
  }
  return piezas.map((g) => writer.write(g));
}

/** Solape previo, respecto del vecino, a partir del cual se toma por deliberado. */
const OVERLAY_MIN = 0.01;

/**
 * Lo que le queda a un vecino cuando el polígono de al lado crece sobre él.
 *
 * El borde nuevo se toma del polígono que creció, así que los dos comparten sus
 * vértices exactos. Un vecino que YA se solapaba con él —un depósito encima de
 * su roca— no está al lado sino encima, y no se toca.
 *
 * @returns {object[]|null} piezas de mayor a menor, [] si no quedaría nada,
 *   null si no hay nada que ceder
 */
export async function yieldTo(neighbour, before, after) {
  const jsts = await loadJsts();
  /*
   * Dos bordes casi iguales son justo lo que hace fallar a JTS: el cruce cae
   * fuera de las dos líneas por el último decimal y lanza una excepción. Se
   * repite entonces redondeando a una grilla de ~0,01 mm, 0,1 mm y 1 mm.
   */
  let fallo;
  for (const grid of [0, 1e10, 1e9, 1e8]) {
    try {
      return giveUp(jsts, ...[neighbour, before, after].map((g) => (grid ? roundTo(g, grid) : g)));
    } catch (err) {
      fallo = err;
    }
  }
  throw fallo;
}

function roundTo(geometry, grid) {
  const r = (c) => (typeof c[0] === 'number' ? c.map((v) => Math.round(v * grid) / grid) : c.map(r));
  return { type: geometry.type, coordinates: r(geometry.coordinates) };
}

function giveUp(jsts, neighbour, before, after) {
  const reader = new jsts.io.GeoJSONReader();
  const writer = new jsts.io.GeoJSONWriter();
  const read = (g) => {
    const geom = reader.read(g);
    return geom.isValid() ? geom : geom.buffer(0);
  };
  const vecino = read(neighbour);
  const nuevo = read(after);
  if (!vecino.intersects(nuevo)) return null;
  const area = vecino.getArea();
  const previo = vecino.intersection(read(before)).getArea();
  if (previo > area * OVERLAY_MIN) return null;
  if (vecino.intersection(nuevo).getArea() - previo <= area * 1e-9) return null;
  return parts(vecino.difference(nuevo))
    .filter((g) => !g.isEmpty() && g.getArea() > area * 1e-9)
    .sort((a, b) => b.getArea() - a.getArea())
    .map((g) => writer.write(g));
}

/**
 * Compacidad de Polsby-Popper: 4π·área/perímetro².
 *
 * Vale 1 en un círculo y tiende a 0 en una astilla larga y fina. Es lo que
 * separa un hueco de verdad —un stock, una laguna: formas compactas— de un
 * sliver, que es el hilo que dejan dos bordes que no coincidían al milímetro.
 */
function compacidad(ring) {
  let area = 0;
  let perimetro = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    perimetro += Math.hypot(ring[i][0] - ring[j][0], ring[i][1] - ring[j][1]);
  }
  if (perimetro === 0) return 0;
  return (4 * Math.PI * Math.abs(area / 2)) / (perimetro * perimetro);
}

/** Por debajo de esto un anillo interior es un hilo, no una ventana. */
const SLIVER_MAX = 0.02;

/**
 * Quita los vértices redundantes de un polígono y descarta los anillos
 * interiores que son slivers.
 *
 * Antes tiraba TODOS los anillos interiores, porque los únicos que aparecían
 * eran los slivers que deja unir dos unidades contiguas. Desde que se puede
 * restar un área, un anillo interior puede ser un dato: una ventana
 * cartografiada a mano que fusionar la unidad con su vecina no tiene por qué
 * borrar. Se distinguen por la forma, no por el tamaño — un stock chico y un
 * sliver enorme existen los dos, pero solo el sliver es un hilo.
 *
 * La tolerancia de colinealidad va en grados: 1e-9° son ~0,1 mm, así que solo
 * cae lo que de verdad está sobre la recta.
 */
export function cleanPolygon(geometry) {
  if (!geometry || geometry.type !== 'Polygon' || !geometry.coordinates.length) return geometry;
  const shell = removeCollinear(geometry.coordinates[0]);
  const huecos = geometry.coordinates
    .slice(1)
    .filter((r) => r.length >= 4 && compacidad(r) >= SLIVER_MAX)
    .map((r) => removeCollinear(r))
    .filter((r) => r.length >= 4);
  return { type: 'Polygon', coordinates: [shell, ...huecos] };
}

/** ¿La línea de corte toca esta geometría? Filtro previo antes de cortar. */
export async function intersects(aGeoJSON, bGeoJSON) {
  const jsts = await loadJsts();
  const reader = new jsts.io.GeoJSONReader();
  return reader.read(aGeoJSON).intersects(reader.read(bGeoJSON));
}
