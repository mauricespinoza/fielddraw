/**
 * Importar varios GeoPackage: reconocerlos por su contenido, repartir lo
 * elegido sin que un archivo malo estorbe, y juntar sus capas.
 */
import { createRequire } from 'node:module';
import { buildZip } from '../src/zip.js';

const require = createRequire(import.meta.url);
globalThis.initSqlJs = require('../vendor/sql-wasm.js');
globalThis.proj4 = require('../vendor/proj4.js');
globalThis.document = {
  baseURI: 'http://localhost/',
  createElement: () => ({}),
  head: { appendChild: (s) => s.onload() },
};

const { importKind, readableError, sortImportFiles } = await import('../src/importKind.js');
const { importGeoPackage, SCHEMA, WGS84_WKT } = await import('../src/gpkg/index.js');
const { encodeGeoPackageBinaryDims } = await import('../src/gpkg/wkb.js');
const { parseQgisProject } = await import('../src/gpkg/qgisProject.js');
const store = await import('../src/store.js');

let fails = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log(`  ok   ${name}`);
  else {
    fails++;
    console.log(`  FAIL ${name} ${extra}`);
  }
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SQL = await globalThis.initSqlJs();

function gpkg(tablas, { appId = true, extra } = {}) {
  const db = new SQL.Database();
  db.run(SCHEMA);
  if (!appId) db.run('PRAGMA application_id = 0');
  db.run(`INSERT INTO gpkg_spatial_ref_sys VALUES ('WGS 84', 4326, 'EPSG', 4326, ?, NULL)`, [WGS84_WKT]);
  for (const t of tablas) {
    db.run(`CREATE TABLE "${t}" (fid INTEGER PRIMARY KEY, geom LINESTRING, tipo TEXT)`);
    db.run(`INSERT INTO gpkg_contents (table_name, data_type, identifier, srs_id) VALUES (?, 'features', ?, 4326)`, [t, t]);
    db.run(`INSERT INTO gpkg_geometry_columns VALUES (?, 'geom', 'LINESTRING', 4326, 0, 0)`, [t]);
    const g = encodeGeoPackageBinaryDims({ type: 'LineString', coordinates: [[-70, -33], [-70.1, -33.1]] }, 4326);
    db.run(`INSERT INTO "${t}" (geom, tipo) VALUES (?, 'x')`, [g]);
  }
  if (extra) extra(db);
  const bytes = db.export();
  db.close();
  return bytes;
}
const mbtiles = () => {
  const db = new SQL.Database();
  db.run('CREATE TABLE metadata (name TEXT, value TEXT); CREATE TABLE tiles (zoom_level INT, tile_column INT, tile_row INT, tile_data BLOB)');
  const b = db.export();
  db.close();
  return b;
};
const razon = async (f) => importKind(f).then(() => '', (e) => e.message);
const A = gpkg(['fallas', 'contactos']);
const B = gpkg(['fallas', 'pliegues']);

console.log('== reconocer por contenido ==');
for (const n of ['a.gpkg', 'A.GPKG', 'a', 'a.gpkg.sqlite', 'a.gpkg.txt', 'a.db', 'a.zip', 'a.mbtiles']) {
  ok(`GeoPackage llamado ${n}`, (await importKind(new File([A], n))) === 'gpkg');
}
const sinId = gpkg(['x'], { appId: false });
ok('sin application_id, por sus tablas', (await importKind(new File([sinId], 'x'))) === 'gpkg');
ok('un MBTiles no se confunde', (await importKind(new File([mbtiles()], 'm.mbtiles'))) === 'mbtiles');
ok('ni sin extensión', (await importKind(new File([mbtiles()], 'm'))) === 'mbtiles');
ok('GeoTIFF', (await importKind(new File([new Uint8Array([0x49, 0x49, 42, 0, 8, 0, 0, 0])], 'x'))) === 'geotiff');
ok('BigTIFF', (await importKind(new File([new Uint8Array([0x4d, 0x4d, 0, 43])], 'x'))) === 'geotiff');
ok('PMTiles', (await importKind(new File(['PMTiles\x03...'], 'x'))) === 'pmtiles');
ok('.qgs', (await importKind(new File(['<!DOCTYPE qgis PUBLIC "x">\n<qgis version="3">'], 'x.qgs'))) === 'qgis');
ok('vacío: dice por qué', /0 bytes/.test(await razon(new File([], 'v.gpkg'))));
ok('.gpkg con otra cosa dentro', /damaged/.test(await razon(new File(['<html>'], 'v.gpkg'))));
ok('.gpkg-wal: se pide el .gpkg', /choose the \.gpkg itself/.test(await razon(new File(['x'], 'v.gpkg-wal'))));

console.log('== repartir lo elegido ==');
{
  const zip = await buildZip([
    { name: 'terreno/', blob: new Blob([]) },
    { name: 'terreno/uno.gpkg', blob: new Blob([A]), deflate: true },
    { name: 'terreno/dos.gpkg', blob: new Blob([B]) },
    { name: '__MACOSX/terreno/._uno.gpkg', blob: new Blob(['x']) },
  ]);
  const qgz = await buildZip([{ name: 'p.qgs', blob: new Blob(['<qgis version="3">']), deflate: true }]);
  const r = await sortImportFiles([
    new File([A], 'a.gpkg'),
    new File([], 'vacio.gpkg'),
    new File([zip], 'terreno.zip'),
    new File([qgz], 'p.qgz'),
    new File([mbtiles()], 'base'),
    new File(['hola'], 'nota.txt'),
    new File([B], 'b'),
  ]);
  ok('entran todos los GeoPackage, también los del zip', eq(r.gpkgs.map((f) => f.name), ['a.gpkg', 'uno.gpkg', 'dos.gpkg', 'b']), JSON.stringify(r.gpkgs.map((f) => f.name)));
  ok('lo del zip llega intacto', (await importGeoPackage(await r.gpkgs[1].arrayBuffer())).layers.length === 2);
  ok('el .qgz es proyecto', eq(r.projects.map((f) => f.name), ['p.qgz']));
  ok('el mapa recibe la extensión que le falta', eq(r.maps.map((f) => f.name), ['base.mbtiles']));
  ok('los malos se nombran y no estorban', eq(r.rejected.map((f) => f.name), ['vacio.gpkg', 'nota.txt']));
  const z = await sortImportFiles([new File([qgz], 'p.zip')]);
  ok('un .qgz renombrado .zip sigue siendo proyecto', z.projects.length === 1 && !z.rejected.length);
}

console.log('== una capa dañada no se lleva el archivo ==');
{
  const roto = gpkg(['buena', 'mala'], {
    extra: (db) => {
      db.run('DROP TABLE mala');
      db.run('DROP TABLE layer_styles');
      db.run('CREATE TABLE layer_styles (otra TEXT)');
    },
  });
  const r = await importGeoPackage(roto.buffer);
  ok('entra la que se puede leer', eq(r.layers.map((l) => l.table), ['buena']), JSON.stringify(r.layers.map((l) => l.table)));
  ok('y se avisa de la otra', r.warnings.some((w) => w.includes('"mala"')));
  const corto = A.slice(0, Math.floor(A.length / 2));
  const e = await importGeoPackage(corto.buffer).then((x) => (x.layers.length ? null : new Error('sin capas')), (x) => x);
  ok('un archivo a medias falla con un motivo legible', e && /damaged|sin capas/.test(readableError(e)), e && e.message);
}

console.log('== varios archivos con un solo proyecto ==');
{
  const ml = (id, src) => `<maplayer type="vector" geometry="Line"><id>${id}</id><datasource>${src}</datasource><layername>${id}</layername><provider>ogr</provider></maplayer>`;
  const nodo = (id) => `<layer-tree-layer id="${id}" name="${id}" checked="Qt::Checked"/>`;
  const p = parseQgisProject(
    `<qgis version="3.40"><layer-tree-group><layer-tree-group name="G" checked="Qt::Checked" expanded="1">${nodo('b1')}${nodo('a1')}${nodo('b2')}</layer-tree-group></layer-tree-group><projectlayers>` +
      `${ml('a1', './a.gpkg|layername=fallas')}${ml('b1', './b.gpkg|layername=fallas')}${ml('b2', './b.gpkg|layername=pliegues')}</projectlayers></qgis>`,
  );
  const de = (bytes, fileName, siblings) => importGeoPackage(bytes.slice().buffer, { project: p, fileName, siblings });
  const a = await de(A, 'a.gpkg', ['b.gpkg', 'c.gpkg']);
  const b = await de(B, 'b.gpkg', ['a.gpkg', 'c.gpkg']);
  const c = await de(A, 'c.gpkg', ['a.gpkg', 'b.gpkg']);
  ok('cada archivo toma solo lo suyo', eq(a.matches.ids, ['a1']) && eq(b.matches.ids, ['b1', 'b2']));
  ok('con su sitio en el árbol', eq(a.matches.order, [1]) && eq(b.matches.order, [0, 2]));
  ok('no se avisa como ausente lo que está en el otro', !a.warnings.some((w) => /not in this GeoPackage/.test(w)));
  ok('uno que el proyecto no cita no usurpa las capas de los demás', c.project === null && c.layers.length === 2);
}

console.log('== ids del store ==');
{
  const real = Date.now;
  Date.now = () => 1700000000000;
  const capas = async (bytes, k) => (await importGeoPackage(bytes.slice().buffer)).layers.map((l) => ({ ...l, sourceKey: k, groups: [{ name: 'G' }] }));
  store.addImportedLayers(await capas(A, 'ka'));
  store.addImportedLayers(await capas(B, 'kb'));
  Date.now = real;
  const { imported, layerGroups } = store.getState();
  ok('dos archivos en el mismo milisegundo no chocan', new Set(imported.map((l) => l.id)).size === 4);
  ok('ni sus grupos', new Set(layerGroups.map((g) => g.id)).size === 2);
}

console.log(fails ? `\n${fails} fallos` : '\ntodo bien');
process.exit(fails ? 1 : 0);
