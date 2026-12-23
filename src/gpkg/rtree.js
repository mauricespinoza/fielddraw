/**
 * El índice espacial (R-tree) de una tabla de GeoPackage, escrito a mano.
 *
 * QGIS mantiene una tabla virtual `rtree_<tabla>_<geom>` y unos disparadores
 * que la actualizan con cada cambio. El sql.js que lleva la app no trae el
 * módulo `rtree` ni las funciones `ST_*`, así que aquí esos disparadores
 * fallan y la tabla virtual no se puede ni abrir. Pero su contenido vive en
 * tres tablas corrientes —`_node`, `_parent` y `_rowid`— con un formato
 * documentado y estable (https://www.sqlite.org/rtree.html#shadow_tables), y
 * esas sí se pueden escribir: se rehace el árbol entero de una vez.
 *
 * Cada nodo es un bloque de tamaño fijo, en big-endian: profundidad del árbol
 * (2 bytes, solo en el nodo 1, que es la raíz), número de celdas (2 bytes) y
 * las celdas de 24 bytes: clave de 64 bits y minx, maxx, miny, maxy en
 * float32. En una hoja la clave es el rowid; más arriba, el nodo hijo.
 */

const CELL = 24;

const f32 = new Float32Array(1);
const i32 = new Int32Array(f32.buffer);

/** Al float32 de al lado, hacia abajo (-1) o hacia arriba (+1). */
function toFloat32(v, dir) {
  f32[0] = v;
  if (dir < 0 ? f32[0] > v : f32[0] < v) {
    // La caja tiene que CONTENER a la geometría: redondear al más cercano
    // puede dejarla fuera por medio metro y esconderla de las búsquedas.
    if (f32[0] === 0) f32[0] = dir * 1.401298464324817e-45;
    else i32[0] += f32[0] > 0 === dir > 0 ? 1 : -1;
  }
  return f32[0];
}

/** Ordena por franjas para que cada nodo junte elementos vecinos (STR). */
function sortTile(cells, capacity) {
  const centro = (c, i) => c.box[i] + c.box[i + 1];
  const hojas = Math.ceil(cells.length / capacity);
  const porFranja = Math.ceil(Math.sqrt(hojas)) * capacity;
  const porX = cells.slice().sort((a, b) => centro(a, 0) - centro(b, 0));
  const out = [];
  for (let i = 0; i < porX.length; i += porFranja) {
    out.push(...porX.slice(i, i + porFranja).sort((a, b) => centro(a, 2) - centro(b, 2)));
  }
  return out;
}

/** Reparte en grupos de `capacity` sin dejar un último grupo casi vacío. */
function chunk(cells, capacity) {
  const n = Math.ceil(cells.length / capacity);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(cells.slice(Math.round((i * cells.length) / n), Math.round(((i + 1) * cells.length) / n)));
  }
  return out;
}

/**
 * @param {{key: number, box: [number, number, number, number]}[]} entries
 *   una por fila, con la caja en el orden minx, maxx, miny, maxy
 * @param {number} nodeSize bytes por nodo
 * @returns {{nodes: {no: number, data: Uint8Array}[], parents: [number, number][], rowids: [number, number][]}}
 */
export function buildRTree(entries, nodeSize) {
  const capacity = Math.floor((nodeSize - 4) / CELL);
  let level = sortTile(
    entries.map((e) => ({
      key: e.key,
      box: [
        toFloat32(e.box[0], -1),
        toFloat32(e.box[1], 1),
        toFloat32(e.box[2], -1),
        toFloat32(e.box[3], 1),
      ],
    })),
    capacity,
  );

  const nodes = [];
  const parents = [];
  const rowids = [];
  let next = 2; // el 1 es la raíz
  let depth = 0;

  const write = (no, cells, d) => {
    const data = new Uint8Array(nodeSize);
    const dv = new DataView(data.buffer);
    dv.setUint16(0, d);
    dv.setUint16(2, cells.length);
    cells.forEach((c, i) => {
      const o = 4 + i * CELL;
      dv.setBigInt64(o, BigInt(c.key));
      c.box.forEach((v, k) => dv.setFloat32(o + 8 + k * 4, v));
    });
    nodes.push({ no, data });
    for (const c of cells) (depth === 0 ? rowids : parents).push([c.key, no]);
  };

  while (level.length > capacity) {
    const arriba = [];
    for (const cells of chunk(level, capacity)) {
      const no = next++;
      write(no, cells, 0);
      const box = [Infinity, -Infinity, Infinity, -Infinity];
      for (const c of cells) {
        box[0] = Math.min(box[0], c.box[0]);
        box[1] = Math.max(box[1], c.box[1]);
        box[2] = Math.min(box[2], c.box[2]);
        box[3] = Math.max(box[3], c.box[3]);
      }
      arriba.push({ key: no, box });
    }
    level = arriba;
    depth++;
  }
  write(1, level, depth);
  return { nodes, parents, rowids };
}
