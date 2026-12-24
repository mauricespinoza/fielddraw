/**
 * Simbología, proyecto y grupos de QGIS JUNTO con la edición de la capa en su
 * formato: lo que solo falla cuando las dos cosas coinciden.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { buildZip } from '../src/zip.js';

const require = createRequire(import.meta.url);
const vendor = (f) => fileURLToPath(new URL(`../vendor/${f}`, import.meta.url));
const initSqlJs = require(vendor('sql-wasm.js'));
globalThis.initSqlJs = () => initSqlJs({ locateFile: (f) => vendor(f) });
globalThis.document = {
  createElement: () => ({ remove() {} }),
  head: {
    appendChild(s) {
      vm.runInThisContext(readFileSync(fileURLToPath(s.src), 'utf8'));
      s.onload();
    },
  },
};

const store = await import('../src/store.js');
const { importGeoPackage, makeReprojector, rowsOf, SCHEMA, WGS84_WKT } = await import('../src/gpkg/index.js');
const { writeBackToGeoPackage } = await import('../src/gpkg/writeBack.js');
const { encodeGeoPackageBinaryDims } = await import('../src/gpkg/wkb.js');
const { buildImportedLayers } = await import('../src/importedStyle.js');
const { layerChanges } = await import('../src/layerEdit.js');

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

const linea = (color) =>
  `<layer class="SimpleLine" enabled="1"><Option type="Map"><Option name="line_color" type="QString" value="${color}"/><Option name="line_width" type="QString" value="0.5"/><Option name="line_width_unit" type="QString" value="MM"/></Option></layer>`;
const diente =
  '<layer class="MarkerLine" enabled="1"><Option type="Map"><Option name="placements" type="QString" value="FirstVertex"/><Option name="rotate" type="QString" value="1"/></Option><symbol type="marker" name="@0@1"><layer class="SimpleMarker" enabled="1"><Option type="Map"><Option name="name" type="QString" value="triangle"/><Option name="color" type="QString" value="0,0,0,255"/><Option name="size" type="QString" value="3"/><Option name="size_unit" type="QString" value="MM"/></Option></layer></symbol></layer>';
const categorias = `<renderer-v2 type="categorizedSymbol" attr="tipo" enableorderby="0"><categories><category value="normal" symbol="0" render="true" label="N"/><category value="inversa" symbol="1" render="true" label="I"/></categories><symbols><symbol type="line" name="0" alpha="1">${linea('0,0,255,255')}</symbol><symbol type="line" name="1" alpha="1">${linea('255,0,0,255')}${diente}</symbol></symbols></renderer-v2>`;
const simple = `<renderer-v2 type="singleSymbol"><symbols><symbol type="line" name="0" alpha="1">${linea('9,9,9,255')}</symbol></symbols></renderer-v2>`;
const maplayer = (id, src, r) =>
  `<maplayer type="vector" geometry="Line"><id>${id}</id><datasource>${src}</datasource><layername>${id}</layername><provider>ogr</provider>${r}</maplayer>`;
const proyecto = (src) =>
  `<qgis version="3.40"><layer-tree-group><layer-tree-group name="Estructuras" checked="Qt::Unchecked" expanded="1"><layer-tree-layer id="a" name="Por tipo" checked="Qt::Checked"/><layer-tree-layer id="b" name="Todas" checked="Qt::Checked"/></layer-tree-group></layer-tree-group><projectlayers>${maplayer('a', src, categorias)}${maplayer('b', src, simple)}</projectlayers></qgis>`;

async function archivo(src) {
  const db = new SQL.Database();
  db.run(SCHEMA);
  db.run(`INSERT INTO gpkg_spatial_ref_sys VALUES ('WGS 84', 4326, 'EPSG', 4326, ?, NULL)`, [WGS84_WKT]);
  db.run('CREATE TABLE fallas (fid INTEGER PRIMARY KEY AUTOINCREMENT, geom LINESTRING, tipo TEXT)');
  db.run(`INSERT INTO gpkg_contents (table_name, data_type, identifier, srs_id) VALUES ('fallas', 'features', 'fallas', 4326)`);
  db.run(`INSERT INTO gpkg_geometry_columns VALUES ('fallas', 'geom', 'LINESTRING', 4326, 0, 0)`);
  const g = (x) => encodeGeoPackageBinaryDims({ type: 'LineString', coordinates: [[x, -23], [x + 0.1, -23.1]] }, 4326);
  db.run(`INSERT INTO fallas (geom, tipo) VALUES (?, 'normal'), (?, 'inversa'), (?, 'normal')`, [g(-68), g(-68.2), g(-68.4)]);
  db.run(`INSERT INTO layer_styles (f_table_name, styleQML, useAsDefault) VALUES ('fallas', ?, 1)`, [`<qgis>${simple}</qgis>`]);
  // Como lo escribe QGIS: el .qgz en hexadecimal, guardado como texto.
  const qgz = await buildZip([{ name: 'carta.qgs', blob: new Blob([proyecto(src)]), deflate: true }]);
  db.run('CREATE TABLE qgis_projects (name TEXT PRIMARY KEY, metadata BLOB, content BLOB)');
  db.run('INSERT INTO qgis_projects VALUES (?, ?, ?)', ['carta', '{}', Buffer.from(await qgz.arrayBuffer()).toString('hex')]);
  const bytes = db.export();
  db.close();
  return bytes;
}

console.log('== proyecto guardado dentro del GeoPackage ==');
const original = await archivo('./carta.gpkg|layername=fallas');
const r = await importGeoPackage(original, { fileName: 'carta.gpkg' });
ok('se lee en hexadecimal', r.project && r.project.source === 'embedded', JSON.stringify(r.warnings));
ok('dos capas sobre la misma tabla, con su estilo', eq(r.layers.map((l) => [l.label, l.style.rules.length]), [['Por tipo', 2], ['Todas', 1]]));
ok('llevan las columnas para poder editarlas', r.layers.every((l) => eq(l.fields.map((c) => c.name), ['fid', 'tipo'])));
{
  const ajeno = await importGeoPackage(await archivo('C:/datos/otra_cosa.shp'), { fileName: 'carta.gpkg' });
  ok('un proyecto que no usa el archivo no apaga sus capas', ajeno.layers.length === 1 && ajeno.layers[0].visible && !ajeno.layers[0].groups.length);
  ok('y se avisa', ajeno.warnings.some((w) => /were not used/.test(w)));
}

console.log('== editar con grupos ==');
for (const l of r.layers) Object.assign(l, { sourceKey: 'src-1', sourceFile: 'carta.gpkg' });
store.addImportedLayers(r.layers);
const capa = (n) => store.getState().imported.find((l) => l.label === n);
const fila = (n) => store.getState().layers.find((l) => l.label === n);
const elegir = (i) => store.setSelection([store.workingFeatures()[i].properties.id]);
const estilo = capa('Por tipo').style;
ok('llega con el grupo apagado', !store.layerEffectiveVisible(fila('Por tipo')));
store.startLayerEdit(capa('Por tipo').id);
ok('editarla enciende su grupo', store.layerEffectiveVisible(fila('Por tipo')));
elegir(0);
store.updateLayerAttributes({ tipo: 'inversa' });
ok('el estilo es el mismo objeto', capa('Por tipo').style === estilo);
ok('la otra capa de la tabla recibe el cambio', capa('Todas').geojson.features[0].properties.tipo === 'inversa');
ok('y conserva su estilo', capa('Todas').style.rules.length === 1);
store.undo();
ok('deshacer vuelve en las dos', ['Por tipo', 'Todas'].every((n) => capa(n).geojson.features[0].properties.tipo === 'normal'));
store.redo();
elegir(2);
store.deleteSelected();
store.finishLayerEdit();
ok('borrar también', capa('Todas').geojson.features.length === 2 && eq(capa('Todas').deletedIds, [3]));
store.undo();
ok('deshacer la edición entera, en las dos', ['Por tipo', 'Todas'].every((n) => layerChanges(capa(n)).total === 0));
store.redo();

console.log('== marcadores en vértices ==');
{
  const l = capa('Por tipo');
  const built = buildImportedLayers({ id: 'x', sourceId: 'src-x', kind: 'line', style: l.style, geojson: l.geojson });
  ok('tienen su propia fuente', built.sources.length === 1);
  const movida = { ...l.geojson, features: l.geojson.features.map((f) => ({ ...f, geometry: { type: 'LineString', coordinates: [[-70, -30], [-70, -31]] } })) };
  ok('que se rehace con los datos editados', built.sources[0].build(movida).features.every((f) => eq(f.geometry.coordinates, [-70, -30])));
}

console.log('== guardar ==');
{
  const una = await writeBackToGeoPackage(original, [capa('Por tipo')]);
  const db = new SQL.Database(una.bytes);
  const antes = new SQL.Database(original);
  ok('la tabla lleva los cambios', eq(rowsOf(db, 'SELECT fid, tipo FROM fallas ORDER BY fid'), [{ fid: 1, tipo: 'inversa' }, { fid: 2, tipo: 'inversa' }]));
  for (const t of ['layer_styles', 'qgis_projects']) {
    ok(`${t} queda igual`, eq(rowsOf(db, `SELECT * FROM ${t}`), rowsOf(antes, `SELECT * FROM ${t}`)));
  }
}

console.log('== reabrir ==');
{
  const guardadas = JSON.parse(JSON.stringify(store.getState().imported));
  const filas = JSON.parse(JSON.stringify(store.currentLayerState()));
  store.resetProject();
  store.restoreImportedLayers(guardadas);
  store.applyLayerState(filas);
  ok('vuelven grupo, estilo y ediciones', fila('Por tipo').groupId && store.getState().layerGroups[0].name === 'Estructuras' && eq(capa('Por tipo').style, estilo) && layerChanges(capa('Por tipo')).total === 2);
}

console.log('== quitar el grupo mientras se edita ==');
store.startLayerEdit(capa('Por tipo').id);
store.removeGroupWithLayers(fila('Por tipo').groupId);
ok('cierra la edición', store.getState().layerEdit === null && store.getState().editFeatures === null && store.getState().imported.length === 0);

console.log('== datum ==');
{
  const db = new SQL.Database();
  db.run(SCHEMA);
  const geog = (datum, extra) =>
    `GEOGCS["x",DATUM["${datum}",SPHEROID["International 1924",6378388,297]${extra}],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]]`;
  db.run(`INSERT INTO gpkg_spatial_ref_sys VALUES ('PSAD56', 4248, 'EPSG', 4248, ?, NULL), ('WGS 84 3D', 99, 'NONE', 99, ?, NULL)`, [
    geog('Provisional_South_American_Datum_1956', ',TOWGS84[-288,175,-376,0,0,0,0]'),
    geog('WGS_1984', ''),
  ]);
  const w = [];
  const f = await makeReprojector(db, 4248, w, 'x');
  const [lon, lat] = f ? f([-70, -30]) : [-70, -30];
  const m = Math.hypot((lon + 70) * 96400, (lat + 30) * 110900);
  ok('PSAD56 en grados con TOWGS84 no se toma por WGS 84', m > 200 && m < 700, `${m}`);
  ok('WGS 84 no se reproyecta', (await makeReprojector(db, 99, w, 'x')) === null && !w.length);
}

console.log(fails ? `\n${fails} fallo(s)` : '\ntodo bien');
process.exit(fails ? 1 : 0);
