import { child, find, kids, parseXml, textOf } from './xml.js';

/**
 * PROYECTOS DE QGIS (.qgs / .qgz)
 *
 * Un GeoPackage guarda los datos y el estilo de cada capa, pero NO cómo se
 * estaba mirando el mapa: qué capas estaban encendidas, en qué orden y en qué
 * grupos. Eso vive en el proyecto. Este módulo lo lee para que la carta llegue
 * a FieldDraw como se veía en QGIS.
 *
 * El proyecto puede llegar de dos formas:
 *   - un archivo .qgz (un ZIP con el .qgs dentro) o .qgs elegido junto al
 *     GeoPackage;
 *   - guardado DENTRO del GeoPackage (Proyecto → Guardar en → GeoPackage), en
 *     la tabla `qgis_projects`, cuyo `content` es el mismo .qgz.
 *
 * El estilo de cada capa en el proyecto manda sobre el del GeoPackage: es el
 * que se estaba viendo (el de `layer_styles` es solo el «por omisión»).
 */

/**
 * @typedef {{type:'group', name:string, checked:boolean, expanded:boolean, children:TreeNode[]}
 *          | {type:'layer', id:string, name:string, checked:boolean}} TreeNode
 */

/** `./SDA.gpkg|layername=Fallas` → { file: 'SDA.gpkg', layername: 'Fallas', layerid } */
export function parseDatasource(ds) {
  const text = String(ds || '').trim();
  const parts = text.split('|');
  const filePath = parts[0];
  const out = { path: filePath, file: filePath.split(/[\\/]/).pop() || filePath, layername: null, layerid: null };
  for (const p of parts.slice(1)) {
    const m = /^(\w+)=(.*)$/.exec(p.trim());
    if (!m) continue;
    if (m[1] === 'layername') out.layername = m[2];
    else if (m[1] === 'layerid') out.layerid = Number(m[2]);
  }
  return out;
}

const isChecked = (v) => v == null || v === 'Qt::Checked' || v === '2' || v === 'true' || v === '1';

function readTree(node) {
  const out = [];
  for (const c of node.children) {
    if (c.name === 'layer-tree-group') {
      out.push({
        type: 'group',
        name: c.attrs.name || 'Group',
        checked: isChecked(c.attrs.checked),
        expanded: c.attrs.expanded !== '0',
        children: readTree(c),
      });
    } else if (c.name === 'layer-tree-layer') {
      out.push({
        type: 'layer',
        id: c.attrs.id,
        name: c.attrs.name || '',
        checked: isChecked(c.attrs.checked),
        source: c.attrs.source || '',
        provider: c.attrs.providerKey || '',
      });
    }
  }
  return out;
}

/**
 * Lee el XML de un proyecto.
 * @returns {{ title: string, layers: Map<string, object>, tree: TreeNode[], order: string[]|null }}
 */
export function parseQgisProject(xmlText) {
  const doc = parseXml(xmlText);
  const root = child(doc, 'qgis') || find(doc, 'qgis');
  if (!root) throw new Error('not a QGIS project (no <qgis> root)');

  const layers = new Map();
  const projectLayers = child(root, 'projectlayers');
  for (const ml of kids(projectLayers, 'maplayer')) {
    const id = textOf(ml, 'id');
    if (!id) continue;
    const datasource = textOf(ml, 'datasource');
    const provider = (child(ml, 'provider') || {}).text || '';
    layers.set(id, {
      id,
      name: textOf(ml, 'layername'),
      type: ml.attrs.type || '',
      geometry: ml.attrs.geometry || '',
      provider: provider.trim(),
      datasource,
      source: parseDatasource(datasource),
      node: ml,
    });
  }

  const treeRoot = child(root, 'layer-tree-group');
  const tree = treeRoot ? readTree(treeRoot) : [];

  // Orden de dibujo propio, si el proyecto lo tenía activado.
  let order = null;
  const canvas = child(root, 'layer-tree-canvas');
  const custom = canvas && child(canvas, 'custom-order');
  if (custom && custom.attrs.enabled === '1') {
    order = kids(custom, 'item').map((i) => i.text.trim()).filter(Boolean);
  }

  return { title: textOf(root, 'title') || root.attrs.projectname || '', layers, tree, order };
}

/* -------------------------------------------------------- aplanar el árbol */

/**
 * Recorre el árbol de arriba hacia abajo, como se lee el panel de QGIS, y
 * devuelve cada capa con su camino de grupos y su visibilidad EFECTIVA: en
 * QGIS una capa marcada dentro de un grupo desmarcado no se ve.
 *
 * @returns {{ layerId: string, name: string, checked: boolean, visible: boolean,
 *             groups: {name: string, checked: boolean, expanded: boolean}[] }[]}
 */
export function flattenTree(tree) {
  const out = [];
  const walk = (nodes, groups, parentVisible) => {
    for (const n of nodes) {
      if (n.type === 'group') {
        const g = { name: n.name, checked: n.checked, expanded: n.expanded };
        walk(n.children, [...groups, g], parentVisible && n.checked);
      } else {
        out.push({ layerId: n.id, name: n.name, checked: n.checked, visible: parentVisible && n.checked, groups });
      }
    }
  };
  walk(tree, [], true);
  return out;
}

/* ------------------------------------------------------------- .qgz → XML */

/**
 * Bytes de un .qgz o de un .qgs → texto del proyecto.
 * @param {Blob} blob
 * @param {(blob: Blob) => Promise<{name: string, blob: Blob|null}[]>} readZip
 */
export async function projectTextFrom(blob, readZip) {
  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  const isZip = head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
  if (!isZip) return blob.text();
  const entries = await readZip(blob);
  const qgs = entries.find((e) => /\.qgs$/i.test(e.name) && e.blob);
  if (!qgs) throw new Error('the .qgz has no .qgs project inside');
  return qgs.blob.text();
}
