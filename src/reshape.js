/**
 * Reshape: redibujar un tramo de una geometría trazando una línea nueva, como
 * la herramienta "Reshape Features" de QGIS.
 *
 * Es geometría pura sobre coordenadas —sin JSTS y sin mapa— por dos motivos:
 * el algoritmo necesita saber POR DÓNDE de la geometría original pasa la línea
 * (una posición a lo largo del contorno, no solo un conjunto de puntos de
 * corte), que es justo lo que las operaciones booleanas pierden; y así la
 * herramienta funciona sin descargar los ~500 KB de JSTS, que en terreno
 * importa.
 *
 * Trabaja en lng/lat. Para decidir cuál de los dos trozos se queda usa área en
 * un plano local aproximado, que a escala de una hoja de terreno basta: solo
 * hay que comparar dos áreas entre sí, no medirlas.
 */

const EPS = 1e-12;

/**
 * Intersección de los segmentos p1→p2 y p3→p4.
 *
 * @returns {{t: number, u: number, point: [number, number]}|null} `t` es la
 *   posición sobre el primer segmento y `u` sobre el segundo, ambas en [0,1].
 */
export function segmentIntersection(p1, p2, p3, p4) {
  const d1x = p2[0] - p1[0];
  const d1y = p2[1] - p1[1];
  const d2x = p4[0] - p3[0];
  const d2y = p4[1] - p3[1];
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < EPS) return null; // paralelos o degenerados

  const t = ((p3[0] - p1[0]) * d2y - (p3[1] - p1[1]) * d2x) / den;
  const u = ((p3[0] - p1[0]) * d1y - (p3[1] - p1[1]) * d1x) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u, point: [p1[0] + t * d1x, p1[1] + t * d1y] };
}

/**
 * Cruces de la polilínea `line` contra `target`, ordenados por su avance a lo
 * largo de `line`.
 *
 * @param {Array} target anillo o polilínea contra la que se cruza
 * @param {Array} line línea trazada por el usuario
 * @param {boolean} closed si `target` cierra (polígono)
 * @returns {Array<{onTarget: number, onLine: number, point: [number, number]}>}
 *   `onTarget` y `onLine` son posiciones continuas (índice de segmento + t),
 *   que es lo que permite ordenarlas y cortar por ellas.
 */
export function crossings(target, line, closed) {
  const out = [];
  const nT = closed ? target.length : target.length - 1;
  for (let i = 0; i < line.length - 1; i++) {
    for (let j = 0; j < nT; j++) {
      const hit = segmentIntersection(
        line[i],
        line[i + 1],
        target[j],
        target[(j + 1) % target.length],
      );
      if (hit) out.push({ onTarget: j + hit.u, onLine: i + hit.t, point: hit.point });
    }
  }
  out.sort((a, b) => a.onLine - b.onLine);

  // Dos segmentos consecutivos comparten su vértice, así que un cruce que caiga
  // justo sobre él se cuenta dos veces: se descarta el duplicado.
  return out.filter((c, i) => i === 0 || Math.abs(c.onLine - out[i - 1].onLine) > 1e-9);
}

/** Punto de `target` más cercano a `p`, si cae a `tolerance` o menos. */
function touchPoint(target, p, closed, tolerance) {
  // En un plano local: un grado de longitud mide menos que uno de latitud.
  const kx = Math.cos(p[1] * (Math.PI / 180)) || 1;
  const n = closed ? target.length : target.length - 1;
  let best = null;
  for (let j = 0; j < n; j++) {
    const a = target[j];
    const b = target[(j + 1) % target.length];
    const dx = (b[0] - a[0]) * kx;
    const dy = b[1] - a[1];
    const len = dx * dx + dy * dy;
    const u = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * kx * dx + (p[1] - a[1]) * dy) / len)) : 0;
    const point = [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])];
    const d = Math.hypot((point[0] - p[0]) * kx, point[1] - p[1]);
    if (d <= tolerance && (!best || d < best.d)) best = { d, onTarget: j + u, point };
  }
  return best;
}

/**
 * Los cruces de la línea y, si no llegan a dos, los extremos que quedaron
 * APOYADOS en el contorno sin atravesarlo.
 *
 * Con el lápiz se empieza y se termina el trazo sobre el borde, no pasado de
 * él; y el snapping remata el gesto dejando el extremo exactamente encima,
 * donde la intersección depende del último decimal. Para quien dibuja, la
 * línea sí toca el contorno.
 *
 * @returns {{line: Array, cuts: Array}} la línea, alargada hasta el contorno
 *   donde haga falta, y sus cortes ordenados
 */
function contacts(target, line, closed, tolerance) {
  const cuts = crossings(target, line, closed);
  if (cuts.length >= 2 || !(tolerance > 0) || line.length < 2) return { line, cuts };
  const out = line.slice();
  const kx = Math.cos(line[0][1] * (Math.PI / 180)) || 1;
  // Un extremo que está junto al cruce que ya hay es ese mismo contacto.
  const yaCruza = (p) =>
    cuts.some((c) => Math.hypot((c.point[0] - p[0]) * kx, c.point[1] - p[1]) <= tolerance);
  const inicio = yaCruza(line[0]) ? null : touchPoint(target, line[0], closed, tolerance);
  const fin = yaCruza(line.at(-1)) ? null : touchPoint(target, line.at(-1), closed, tolerance);
  const todos = cuts.slice();
  if (inicio) {
    out.unshift(inicio.point);
    for (const c of todos) c.onLine += 1;
    todos.unshift({ onTarget: inicio.onTarget, onLine: 0, point: inicio.point });
  }
  if (fin) {
    out.push(fin.point);
    todos.push({ onTarget: fin.onTarget, onLine: out.length - 1, point: fin.point });
  }
  return { line: out, cuts: todos };
}

/** Punto de una polilínea en una posición continua (índice + fracción). */
function interpolateAt(pts, pos) {
  const n = pts.length;
  const i = Math.floor(pos) % n;
  const t = pos - Math.floor(pos);
  const a = pts[i];
  const b = pts[(i + 1) % n];
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

/** Trozo de una polilínea entre dos posiciones continuas, extremos incluidos. */
function sliceAt(pts, from, to, closed) {
  const out = [interpolateAt(pts, from)];
  const n = pts.length;
  // En un anillo el trozo puede pasar por el vértice 0; se recorre sumando n
  // y se toma el módulo al indexar.
  const limit = closed && to < from ? to + n : to;
  for (let i = Math.floor(from) + 1; i < limit; i++) out.push(pts[i % n].slice());
  out.push(interpolateAt(pts, to));
  return out;
}

/**
 * Área con signo en un plano local. Solo sirve para comparar dos candidatos
 * entre sí, no como medida: la corrección por latitud es un coseno constante.
 */
function planarArea(ring) {
  if (ring.length < 3) return 0;
  const lat0 = (ring.reduce((s, p) => s + p[1], 0) / ring.length) * (Math.PI / 180);
  const kx = Math.cos(lat0) || 1;
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += ring[j][0] * kx * ring[i][1] - ring[i][0] * kx * ring[j][1];
  }
  return Math.abs(sum) / 2;
}

/** Quita vértices repetidos consecutivos, que la interpolación puede generar. */
function dedupe(pts) {
  const out = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (!last || Math.abs(last[0] - p[0]) > 1e-12 || Math.abs(last[1] - p[1]) > 1e-12) {
      out.push(p);
    }
  }
  return out;
}

/**
 * Redibuja el contorno de un polígono con la línea trazada.
 *
 * La línea tiene que cruzar el contorno al menos dos veces. Entre el primer y
 * el último cruce quedan dos candidatos: cada uno de los dos arcos del
 * contorno, cerrado con el tramo de la línea. **Se queda el de mayor área.**
 *
 * Esa regla, que suena arbitraria, es la que hace que la herramienta se
 * comporte como uno espera en los dos usos reales:
 *
 * - Línea que sale del polígono y vuelve a entrar: los candidatos son "el
 *   polígono entero más la panza" y "solo la panza". Gana el primero, o sea el
 *   polígono CRECE.
 * - Línea que lo atraviesa de lado a lado: los candidatos son los dos trozos en
 *   que queda partido. Gana el mayor, o sea se RECORTA el pequeño, que es el
 *   lado que uno acaba de dejar fuera al trazar.
 *
 * @param {number} [tolerance] a qué distancia del contorno, en grados de
 *   latitud, un extremo de la línea cuenta como apoyado en él
 * @returns {Array<[number,number]>|null} anillo abierto (sin repetir el primer
 *   punto al final), o null si la línea no cruza lo suficiente.
 */
export function reshapeRing(ring, trazo, tolerance = 0) {
  const { line, cuts } = contacts(ring, trazo, true, tolerance);
  if (cuts.length < 2) return null;

  const first = cuts[0];
  const last = cuts[cuts.length - 1];
  if (Math.abs(first.onTarget - last.onTarget) < 1e-12) return null;

  // Tramo de la línea entre un cruce y el otro: es el que sustituye al arco.
  const mid = sliceAt(line, first.onLine, last.onLine, false);

  // Los dos arcos del contorno entre ambos cruces. Cada uno se cierra con el
  // tramo en el sentido que le corresponde.
  const arcoA = sliceAt(ring, first.onTarget, last.onTarget, true);
  const arcoB = sliceAt(ring, last.onTarget, first.onTarget, true);

  const candA = dedupe([...arcoA, ...mid.slice().reverse()]);
  const candB = dedupe([...arcoB, ...mid]);

  const validos = [candA, candB].filter((c) => c.length >= 3);
  if (validos.length === 0) return null;

  validos.sort((a, b) => planarArea(b) - planarArea(a));
  return validos[0];
}

/**
 * Redibuja una polilínea abierta. Aquí no hay nada que elegir: el tramo entre
 * el primer y el último cruce se reemplaza por la línea trazada, y las dos
 * puntas se conservan.
 */
export function reshapeLine(coords, trazo, tolerance = 0) {
  const { line, cuts } = contacts(coords, trazo, false, tolerance);
  if (cuts.length < 2) return null;

  const first = cuts[0];
  const last = cuts[cuts.length - 1];
  const desde = Math.min(first.onTarget, last.onTarget);
  const hasta = Math.max(first.onTarget, last.onTarget);
  if (hasta - desde < 1e-12) return null;

  const mid = sliceAt(line, first.onLine, last.onLine, false);
  // El tramo dibujado se orienta como la línea original, para no invertirla.
  const midOrientado = first.onTarget <= last.onTarget ? mid : mid.slice().reverse();

  const cabeza = sliceAt(coords, 0, desde, false);
  const cola = sliceAt(coords, hasta, coords.length - 1, false);
  const out = dedupe([...cabeza, ...midOrientado, ...cola]);
  return out.length >= 2 ? out : null;
}

function dropClosing(ring) {
  if (ring.length > 1) {
    const a = ring[0];
    const b = ring[ring.length - 1];
    if (a[0] === b[0] && a[1] === b[1]) return ring.slice(0, -1);
  }
  return ring.slice();
}

/**
 * Redibuja el contorno de una parte: el anillo exterior si la línea lo cruza y,
 * si no, los huecos que cruce. Nunca los dos a la vez: con el exterior cruzado,
 * tocar además un hueco haría impredecible el gesto. El hueco solo se mueve
 * cuando es lo único que la línea atraviesa —el contacto con la unidad que lo
 * rellena—, y ahí no hay duda de qué se está corrigiendo.
 */
function reshapePart(anillos, line, tolerance) {
  if (!anillos.length) return null;
  const redibujar = (r) => {
    const out = reshapeRing(dropClosing(r), line, tolerance);
    return out && [...out, out[0]];
  };
  const exterior = redibujar(anillos[0]);
  if (exterior) return [exterior, ...anillos.slice(1)];
  let toco = false;
  const huecos = anillos.slice(1).map((r) => {
    const out = redibujar(r);
    if (out) toco = true;
    return out || r;
  });
  return toco ? [anillos[0], ...huecos] : null;
}

/** Redibuja las partes que la línea cruce y deja las demás como están. */
function reshapeParts(partes, fn) {
  let toco = false;
  const out = partes.map((p) => {
    const nueva = fn(p);
    if (nueva) toco = true;
    return nueva || p;
  });
  return toco ? out : null;
}

/**
 * Aplica el reshape a una geometría GeoJSON, simple o de varias partes.
 *
 * Primero cuentan solo los cruces de verdad; los extremos apoyados en el
 * contorno (`tolerance`) se miran si con ellos no bastó. En ese orden, el
 * extremo de un trazo que ya redibujó una parte no arrastra a la de al lado.
 *
 * @returns {object|null} geometría nueva, o null si la línea no cruzó.
 */
export function reshapeGeometry(geometry, line, tolerance = 0) {
  if (!geometry || !Array.isArray(line) || line.length < 2) return null;
  const { type, coordinates } = geometry;

  const aplicar = {
    LineString: (tol) => reshapeLine(coordinates, line, tol),
    MultiLineString: (tol) => reshapeParts(coordinates, (p) => reshapeLine(p, line, tol)),
    Polygon: (tol) => reshapePart(coordinates, line, tol),
    MultiPolygon: (tol) => reshapeParts(coordinates, (p) => reshapePart(p, line, tol)),
  }[type];
  if (!aplicar) return null;

  const out = aplicar(0) || (tolerance > 0 ? aplicar(tolerance) : null);
  return out ? { type, coordinates: out } : null;
}
