/**
 * Editar una capa de GeoPackage en su propio formato: la lista de trabajo, el
 * store y el viaje de vuelta al archivo.
 *
 * El archivo de prueba se hace aquí con el mismo sql.js de la app. No lleva la
 * tabla virtual del índice espacial —ese build no la puede crear—, pero sí sus
 * tres tablas de contenido y un disparador como los de QGIS, que es lo que de
 * verdad se toca.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const vendor = (f) => fileURLToPath(new URL(`../vendor/${f}`, import.meta.url));
const initSqlJs = require(vendor('sql-wasm.js'));
globalThis.initSqlJs = () => initSqlJs({ locateFile: (f) => vendor(f) });
// `loadVendorScript` pide un <script>: aquí se ejecuta el archivo y ya.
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
const { importGeoPackage, rowsOf, SCHEMA, WGS84_WKT } = await import('../src/gpkg/index.js');
const { buildLayerGeoPackage, fitDeclaredType, writeBackToGeoPackage } = await import('../src/gpkg/writeBack.js');
const { datumWithoutShift, shiftFor, withShift } = await import('../src/gpkg/datum.js');
const { buildRTree } = await import('../src/gpkg/rtree.js');
const { decodeGeoPackageBinaryFull, encodeGeoPackageBinaryDims } = await import('../src/gpkg/wkb.js');
const { fieldsOf, layerChanges, parseFieldValue } = await import('../src/layerEdit.js');
const { applyCut, applyMerge, applyReshape, settleNeighbours } = await import('../src/editOps.js');
const { deleteVertices, insertVertex, moveVertices } = await import('../src/vertexEdit.js');
const { featuresInBox, pickFeature } = await import('../src/geom.js');

let fails = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log(`  ok   ${name}`);
  else {
    fails++;
    console.log(`  FAIL ${name} ${extra}`);
  }
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const UTM19S =
  'PROJCS["WGS 84 / UTM zone 19S",GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",0],PARAMETER["central_meridian",-69],PARAMETER["scale_factor",0.9996],PARAMETER["false_easting",500000],PARAMETER["false_northing",10000000],UNIT["metre",1]]';
const caja = (x, y, d = 1000) => [[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]];

const SQL = await globalThis.initSqlJs();

function archivo() {
  const db = new SQL.Database();
  db.run(SCHEMA);
  db.run(`INSERT INTO gpkg_spatial_ref_sys VALUES ('WGS 84', 4326, 'EPSG', 4326, ?, NULL), ('UTM 19S', 32719, 'EPSG', 32719, ?, NULL)`, [WGS84_WKT, UTM19S]);
  const tabla = (n, tipo, z, cols) => {
    db.run(`CREATE TABLE "${n}" (fid INTEGER PRIMARY KEY AUTOINCREMENT, geom ${tipo}, ${cols})`);
    db.run(`INSERT INTO gpkg_contents (table_name, data_type, identifier, srs_id) VALUES (?, 'features', ?, 32719)`, [n, n]);
    db.run(`INSERT INTO gpkg_geometry_columns VALUES (?, 'geom', ?, 32719, ?, 0)`, [n, tipo, z]);
  };
  tabla('unidades', 'MULTIPOLYGON', 0, 'unidad TEXT(20), id INTEGER, espesor REAL, nota TEXT, foto BLOB');
  const pol = (coordinates) => encodeGeoPackageBinaryDims({ type: 'MultiPolygon', coordinates }, 32719);
  const html = '<p>Lava <b>bas&aacute;ltica</b></p>';
  const ins = (g, ...v) => db.run('INSERT INTO unidades (geom, unidad, id, espesor, nota, foto) VALUES (?,?,?,?,?,?)', [g, ...v]);
  ins(pol([[caja(300000, 5850000)]]), 'Kiag', 70, 10.5, html, new Uint8Array([1, 0, 255]));
  ins(pol([[caja(301000, 5850000)]]), 'Jurásico', 71, null, null, null);
  ins(pol([[caja(305000, 5850000)], [caja(307000, 5850000)]]), 'Kiag', 72, 3, null, null);
  ins(null, 'sin geometría', 73, null, null, null);
  // El índice, como lo deja GDAL: contenido, extensión y disparadores.
  db.run('CREATE TABLE rtree_unidades_geom_node (nodeno INTEGER PRIMARY KEY, data)');
  db.run('CREATE TABLE rtree_unidades_geom_parent (nodeno INTEGER PRIMARY KEY, parentnode)');
  db.run('CREATE TABLE rtree_unidades_geom_rowid (rowid INTEGER PRIMARY KEY, nodeno)');
  db.run('INSERT INTO rtree_unidades_geom_node VALUES (1, zeroblob(1228))');
  db.run('CREATE TRIGGER rtree_unidades_geom_delete AFTER DELETE ON unidades BEGIN DELETE FROM rtree_unidades_geom WHERE id = OLD.fid; END');
  tabla('fallas', 'LINESTRING', 1, 'tipo TEXT');
  const lin = (coordinates) => encodeGeoPackageBinaryDims({ type: 'LineString', coordinates }, 32719, 'z');
  db.run('INSERT INTO fallas (geom, tipo) VALUES (?, ?), (?, ?)', [
    lin([[300000, 5850000, 100], [300500, 5850500, 200], [301000, 5851000, 300]]), 'normal',
    lin([[301000, 5851000, 300], [302000, 5851000, 400]]), 'normal',
  ]);
  tabla('puntos', 'POINT', 0, 'estacion TEXT');
  const pto = (x, y) => encodeGeoPackageBinaryDims({ type: 'Point', coordinates: [x, y] }, 32719);
  db.run('INSERT INTO puntos (geom, estacion) VALUES (?, ?), (?, NULL)', [pto(300100, 5850100), 'E1', pto(300200, 5850200)]);
  db.run(`INSERT INTO layer_styles (f_table_name, styleQML, useAsDefault) VALUES ('puntos', '<qgis/>', 1)`);
  db.run('CREATE TABLE otra (a TEXT)');
  db.run(`INSERT INTO otra VALUES ('intacta')`);
  const bytes = db.export();
  db.close();
  return bytes;
}

const original = archivo();
const { layers } = await importGeoPackage(original);
store.addImportedLayers(layers);
const capa = (t) => store.getState().imported.find((l) => l.table === t);
const guardar = async (...tablas) => {
  const r = await writeBackToGeoPackage(original, tablas.map(capa));
  return { ...r, db: new SQL.Database(r.bytes) };
};
const filas = (db, t) => rowsOf(db, `SELECT * FROM "${t}" ORDER BY fid`);
const geom = (row) => decodeGeoPackageBinaryFull(row.geom);

console.log('== importar deja la clave y el esquema ==');
{
  const u = capa('unidades');
  ok('cada elemento trae su rowid', eq(u.geojson.features.map((f) => f.id), [1, 2, 3]));
  ok('el rowid no aparece como atributo', eq(Object.keys(u.geojson.features[0].properties), ['fid', 'unidad', 'id', 'espesor', 'nota', 'foto']));
  ok('columnas con su tipo', u.fields.find((c) => c.name === 'espesor').type === 'REAL' && u.fields[0].pk);
}

console.log('== sesión ==');
const dibujo = store.getState().features;
{
  const id = capa('unidades').id;
  ok('abre', store.startLayerEdit(id) && store.getState().layerEdit.id === id);
  const w = store.workingFeatures();
  ok('Multi de una parte se trabaja simple', w[0].geometry.type === 'Polygon' && w[2].geometry.type === 'MultiPolygon');
  ok('abrir no cambia nada', capa('unidades').geojson.features[0].geometry.type === 'MultiPolygon' && layerChanges(capa('unidades')).total === 0);
  ok('no deja herramientas ajenas', store.setTool('line') === false && store.setTool('measure') === false && store.setTool('polygon') === true);
  store.setTool('select');

  const h = { featureId: w[0].properties.id, ring: 0, index: 2 };
  store.pushHistory();
  store.setFeatures(moveVertices(w, [h], [-71.2, -37.4]), { live: true });
  ok('un cuadro de arrastre no toca la capa', layerChanges(capa('unidades')).total === 0);
  store.setFeatures(store.workingFeatures());
  ok('soltar sí', layerChanges(capa('unidades')).changed === 1);
  ok('el dibujo no se entera', store.getState().features === dibujo);

  store.setSelection([w[1].properties.id]);
  store.updateLayerAttributes({ espesor: 12.25, unidad: 'JKv' });
  const f1 = capa('unidades').geojson.features[1];
  ok('atributos', f1.properties.espesor === 12.25 && eq(f1.edited.p, ['espesor', 'unidad']));
  ok('el campo «id» de la tabla sigue siendo suyo', f1.properties.id === 71);

  store.undo();
  ok('deshacer dentro de la capa', capa('unidades').geojson.features[1].properties.unidad === 'Jurásico');
  store.redo();
  ok('rehacer', capa('unidades').geojson.features[1].properties.unidad === 'JKv');

  // Cortar lo elegido: una pieza conserva la fila.
  store.setSelection([w[1].properties.id]);
  const lat = w[1].geometry.coordinates[0].reduce((t, c) => t + c[1], 0) / 5;
  await applyCut({ type: 'coords', coords: [[-72, lat], [-70, lat]] });
  const c = capa('unidades').geojson.features;
  ok('cortar deja dos piezas', c.length === 4, String(c.length));
  ok('una sigue siendo la fila 2 y la otra es copia suya', c.filter((f) => f.id === 2).length === 1 && c.some((f) => f.isNew && f.from === 2 && f.properties.fid === null));

  // Multiparte: se redibuja la parte cruzada, y se puede separar.
  const multi = store.workingFeatures().find((f) => f.geometry.type === 'MultiPolygon');
  store.setSelection([multi.properties.id]);
  {
    const g = store.selectedFeatures()[0].geometry;
    const xs = g.coordinates[0][0].map((c) => c[0]);
    const ys = g.coordinates[0][0].map((c) => c[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const x = x0 + (x1 - x0) * 0.8;
    const r = applyReshape({ coords: [[x, y0 - 1], [x, y1 + 1]] });
    const despues = store.selectedFeatures()[0].geometry;
    ok('reshape sobre multiparte redibuja la parte cruzada', r.redibujados === 1 && despues.type === 'MultiPolygon' && despues.coordinates[0] !== g.coordinates[0]);
    store.undo();
    store.setSelection([store.getState().editFeatures.find((f) => f.geometry === g).properties.id]);
  }
  ok('separar partes', store.explodeSelected() === 2 && capa('unidades').geojson.features.length === 5);

  // Dibujar uno nuevo.
  store.setTool('polygon');
  for (const p of [[-71.1, -37.5], [-71, -37.5], [-71, -37.4]]) store.addVertex(p);
  store.finishDraft();
  const nuevo = capa('unidades').geojson.features.at(-1);
  ok('lo dibujado entra en la capa y no en el dibujo', nuevo.isNew && store.getState().features === dibujo);
  ok('con todas sus columnas vacías y elegido', nuevo.properties.unidad === null && store.getState().selection.length === 1);
  store.updateLayerAttributes({ unidad: 'Q' });
  store.finishLayerEdit();
  ok('cerrar', !store.getState().layerEdit && store.getState().editFeatures === null);
}

console.log('== de vuelta al archivo ==');
{
  const { db, warnings } = await guardar('unidades');
  const antes = filas(new SQL.Database(original), 'unidades');
  const r = filas(db, 'unidades');
  ok('filas: 4 + pieza + parte + nueva', r.length === 7, String(r.length));
  ok('la que no tiene geometría sigue ahí', r[3].unidad === 'sin geometría' && r[3].geom === null);
  const g = geom(r[0]).geometry;
  const g0 = geom(antes[0]).geometry;
  ok('sigue siendo MULTIPOLYGON', g.type === 'MultiPolygon' && r.filter((x) => x.geom).every((x) => geom(x).geometry.type === 'MultiPolygon'));
  ok('vértices no movidos, idénticos', [0, 1, 3, 4].every((i) => eq(g.coordinates[0][0][i], g0.coordinates[0][0][i])));
  const [x, y] = g.coordinates[0][0][2];
  ok('el movido, en UTM', x > 300000 && x < 310000 && y > 5850000 && y < 5870000, `${x},${y}`);
  ok('texto HTML y binario sin tocar', r[0].nota === antes[0].nota && eq([...r[0].foto], [1, 0, 255]));
  ok('atributos nuevos', r[1].unidad === 'JKv' && r[1].espesor === 12.25 && r[1].id === 71);
  ok('la pieza copia su fila', r.filter((q) => q.id === 71 && q.unidad === 'JKv').length === 2);
  ok('la nueva', r.some((q) => q.unidad === 'Q'));
  ok('otras tablas y estilos', rowsOf(db, 'SELECT a FROM otra')[0].a === 'intacta' && rowsOf(db, 'SELECT count(*) n FROM layer_styles')[0].n === 1);
  ok('el disparador del índice vuelve', rowsOf(db, `SELECT count(*) n FROM sqlite_master WHERE name='rtree_unidades_geom_delete'`)[0].n === 1);
  ok('el índice cubre todas las filas con geometría', rowsOf(db, 'SELECT count(*) n FROM rtree_unidades_geom_rowid')[0].n === 6);
  ok('la extensión se actualiza', rowsOf(db, `SELECT max_x FROM gpkg_contents WHERE table_name='unidades'`)[0].max_x > 308000);
  ok('sin avisos', warnings.length === 0, warnings.join());
  ok('guardar dos veces da lo mismo', filas((await guardar('unidades')).db, 'unidades').length === 7);
  const otra = await importGeoPackage((await guardar('unidades')).bytes);
  ok('el resultado se vuelve a importar', otra.layers.find((l) => l.table === 'unidades').geojson.features.length === 6);
}

console.log('== cotas, puntos y uniones ==');
{
  store.startLayerEdit(capa('fallas').id);
  let w = store.workingFeatures();
  store.pushHistory();
  store.setFeatures(moveVertices(w, [{ featureId: w[0].properties.id, ring: 0, index: 1 }], [-71.255, -37.473]));
  store.finishLayerEdit();
  let r = await guardar('fallas');
  let g = geom(filas(r.db, 'fallas')[0]);
  ok('la Z se conserva', g.dims === 'z' && g.geometry.coordinates[0][2] === 100 && g.geometry.coordinates[2][2] === 300);
  ok('el vértice movido toma la más cercana, y se avisa', g.geometry.coordinates[1][2] === 200 && /elevations/.test(r.warnings.join()));

  ok('toda la edición es un paso del historial', store.undo() && layerChanges(capa('fallas')).total === 0);
  store.redo();
  ok('y se rehace', layerChanges(capa('fallas')).changed === 1);

  store.startLayerEdit(capa('fallas').id);
  w = store.workingFeatures();
  store.setSelection([w[0].properties.id]);
  store.setTool('line');
  store.addVertex([-71.4, -37.6]);
  store.cancelDraft();
  ok('descartar una continuación devuelve la línea', store.workingFeatures().length === 2 && !capa('fallas').deletedIds.length);
  store.setSelection(store.workingFeatures().map((f) => f.properties.id));
  await applyMerge();
  ok('unir deja una fila y borra la otra', capa('fallas').geojson.features.length === 1 && capa('fallas').deletedIds.length === 1);
  store.discardLayerEdit();
  ok('descartar vuelve al estado de antes de abrir', capa('fallas').geojson.features.length === 2 && layerChanges(capa('fallas')).changed === 1);

  store.startLayerEdit(capa('puntos').id);
  w = store.workingFeatures();
  store.pushHistory();
  store.setFeatures(moveVertices(w, [{ featureId: w[1].properties.id, ring: 0, index: 0 }], [-71.25, -37.47]));
  store.setSelection([w[0].properties.id]);
  store.deleteSelected();
  store.setTool('control-point');
  store.addVertex([-71.26, -37.46]);
  store.updateLayerAttributes({ estacion: 'E3' });
  store.finishLayerEdit();
  r = await guardar('puntos', 'fallas');
  const p = filas(r.db, 'puntos');
  ok('punto movido, borrado y nuevo', eq(p.map((q) => [q.fid, q.estacion]), [[2, null], [3, 'E3']]), JSON.stringify(p.map((q) => [q.fid, q.estacion])));
  ok('dos capas en el mismo archivo', geom(filas(r.db, 'fallas')[0]).geometry.coordinates[1][0] !== 300500);
  store.startLayerEdit(capa('puntos').id);
  store.setSelection([store.workingFeatures()[0].properties.id]);
  store.deleteSelected();
  store.removeImported(capa('puntos').id);
  ok('quitar la capa cierra su edición', !store.getState().layerEdit && !capa('puntos'));
}

console.log('== sin el archivo original ==');
{
  const vieja = structuredClone(capa('unidades'));
  delete vieja.fields;
  const bytes = await buildLayerGeoPackage(vieja);
  const re = (await importGeoPackage(bytes)).layers[0];
  ok('GeoPackage nuevo con todos los elementos', re.geojson.features.length === 6 && re.srsId === 4326);
  ok('y sus columnas', re.geojson.features.some((f) => f.properties.unidad === 'JKv' && f.properties.espesor === 12.25));
  ok('tipos deducidos', fieldsOf(vieja).find((c) => c.name === 'espesor').type === 'REAL');
}

console.log('== piezas ==');
{
  ok('entero', eq(parseFieldValue('12', 'MEDIUMINT'), { value: 12 }) && !!parseFieldValue('1.5', 'INTEGER').error);
  ok('real con coma decimal', eq(parseFieldValue('1,5', 'REAL'), { value: 1.5 }));
  ok('vacío es NULL', eq(parseFieldValue('  ', 'TEXT'), { value: null }));
  ok('largo máximo', !!parseFieldValue('abcd', 'TEXT(3)').error);
  ok('fecha', !!parseFieldValue('ayer', 'DATE').error && eq(parseFieldValue('2026-12-23', 'DATE'), { value: '2026-12-23' }));
  ok('tipo declarado', fitDeclaredType({ type: 'Point', coordinates: [0, 0] }, 'MULTIPOINT').type === 'MultiPoint' && fitDeclaredType({ type: 'Point', coordinates: [0, 0] }, 'GEOMETRY').type === 'Point');

  const mp = { type: 'Feature', properties: { id: 'm' }, geometry: { type: 'MultiPolygon', coordinates: [[caja(0, 0, 10), caja(3, 3, 2)], [caja(20, 0, 10)]] } };
  const px = (c) => ({ x: c[0], y: c[1] });
  const m2 = moveVertices([mp], [{ featureId: 'm', ring: 2, index: 0 }], [19, -1])[0].geometry;
  ok('mover un vértice de otra parte', eq(m2.coordinates[1][0][0], [19, -1]) && eq(m2.coordinates[1][0].at(-1), [19, -1]) && m2.coordinates[0].length === 2);
  ok('insertar y borrar', insertVertex([mp], { featureId: 'm', ring: 1, index: 1 }, [4, 2])[0].geometry.coordinates[0][1].length === 6 && deleteVertices([mp], [{ featureId: 'm', ring: 2, index: 0 }]).borrados === 1);
  ok('elegir tocando el interior de una parte', pickFeature([mp], [25, 5], px, 1) === mp && pickFeature([mp], [15, 5], px, 1) === null);
  ok('pero no su hueco', pickFeature([mp], [4, 4], px, 0.5) === null);
  ok('lazo dentro de una parte', featuresInBox([mp], [24, 4, 26, 6], px).length === 1);

  const n = 3000;
  const t = buildRTree(Array.from({ length: n }, (_, i) => ({ key: i + 1, box: [i, i + 1, 0, 1] })), 1228);
  ok('índice: cada fila una vez', new Set(t.rowids.map((q) => q[0])).size === n);
  ok('índice: cada nodo con su padre', t.parents.length === t.nodes.length - 1);
  const v = buildRTree([], 1228);
  ok('índice vacío: solo la raíz', v.nodes.length === 1 && v.nodes[0].no === 1);
  const f = buildRTree([{ key: 1, box: [0.1, 0.1, -5850000.7, -5850000.7] }], 1228).nodes[0].data;
  const dv = new DataView(f.buffer);
  ok('las cajas contienen a la geometría', dv.getFloat32(12) <= 0.1 && dv.getFloat32(16) >= 0.1 && dv.getFloat32(20) <= -5850000.7 && dv.getFloat32(24) >= -5850000.7);
}

console.log('== PSAD56 y SAD69 sin parámetros de datum ==');
{
  const PSAD19 = UTM19S.replace('DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]]', 'DATUM["Provisional_South_American_Datum_1956",SPHEROID["International 1924",6378388,297,AUTHORITY["EPSG","7022"]],AUTHORITY["EPSG","6248"]]');
  ok('reconoce el datum', datumWithoutShift(PSAD19) === 'PSAD56' && datumWithoutShift(PSAD19.replace(/Provisional\w+/, 'South_American_Datum_1969')) === 'SAD69');
  ok('WGS84 no se toca', datumWithoutShift(UTM19S) === null);
  const puesto = withShift(PSAD19, [1, 2, 3]);
  ok('pone los parámetros una sola vez', puesto.includes(']],TOWGS84[1,2,3,0,0,0,0],AUTHORITY') && datumWithoutShift(puesto) === null);
  ok('la franja depende de la latitud', eq(shiftFor('PSAD56', [-71, -30]), [-328, 340, -329]) && eq(shiftFor('PSAD56', [-71, -37]), [-352, 403, -287]) && eq(shiftFor('PSAD56', null), [-288, 175, -376]));

  const db = new SQL.Database();
  db.run(SCHEMA);
  db.run(`INSERT INTO gpkg_spatial_ref_sys VALUES ('WGS 84', 4326, 'EPSG', 4326, ?, NULL), ('PSAD56', 24879, 'EPSG', 24879, ?, NULL)`, [WGS84_WKT, PSAD19]);
  db.run('CREATE TABLE pts (fid INTEGER PRIMARY KEY, geom POINT)');
  db.run(`INSERT INTO gpkg_contents (table_name, data_type, identifier, min_x, min_y, max_x, max_y, srs_id) VALUES ('pts','features','pts',320000,5850000,320000,5850000,24879)`);
  db.run(`INSERT INTO gpkg_geometry_columns VALUES ('pts','geom','POINT',24879,0,0)`);
  db.run('INSERT INTO pts VALUES (1, ?)', [encodeGeoPackageBinaryDims({ type: 'Point', coordinates: [320000, 5850000] }, 24879)]);
  const original = db.export();
  const capa = (await importGeoPackage(original)).layers[0];
  const c = capa.geojson.features[0].geometry.coordinates;
  // Referencia: PROJ, operación «PSAD56 to WGS 84 (17)».
  ok('cae donde dice PROJ', Math.hypot((c[0] - -71.03793144) * 88000, (c[1] - -37.48274145) * 111000) < 0.5, c);
  const f = capa.geojson.features[0];
  const editada = { ...capa, geojson: { ...capa.geojson, features: [{ ...f, edited: { g: true } }] } };
  const vuelta = new SQL.Database((await writeBackToGeoPackage(original, [editada])).bytes);
  const g = decodeGeoPackageBinaryFull(rowsOf(vuelta, 'SELECT geom FROM pts')[0].geom).geometry.coordinates;
  ok('y vuelve a su sitio al guardar', Math.hypot(g[0] - 320000, g[1] - 5850000) < 0.01, g);
}

console.log('== reshape acomoda a los vecinos ==');
{
  store.finishLayerEdit();
  const caja = (x0, y0, x1, y1) => ({ type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] });
  const area = (g) => {
    const r = g.coordinates[0];
    let s2 = 0;
    for (let i = 1; i < r.length; i++) s2 += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1];
    return Math.abs(s2 / 2);
  };
  const poner = (gs) => {
    store.loadFeatures(gs.map((geometry, i) => ({ type: 'Feature', id: `p${i}`, properties: { id: `p${i}`, kind: 'polygon', type: 'x' }, geometry })));
    store.setSelection(['p0']);
  };
  const areas = () => store.getState().features.map((f) => Math.round(area(f.geometry) * 1000) / 1000);
  const hacer = async (coords) => settleNeighbours(applyReshape({ coords }).cambios, { coords });

  const crece = [[9, 2], [13, 2], [13, 8], [9, 8]];
  poner([caja(0, 0, 10, 10), caja(10, 0, 20, 10)]);
  let r = await hacer(crece);
  ok('un vecino cede lo que el otro gana', r.vecinos === 1 && String(areas()) === '118,82', String(areas()));
  store.undo();
  ok('y es un solo paso de deshacer', String(areas()) === '100,100');

  poner([caja(0, 0, 10, 10), caja(10, 0, 20, 10)]);
  r = await hacer([[11, 2], [7, 2], [7, 8], [11, 8]]);
  ok('si se encoge, el vecino ocupa lo que soltó', r.vecinos === 1 && String(areas()) === '82,118', String(areas()));

  poner([caja(0, 0, 10, 10), caja(10, 0, 20, 5), caja(10, 5, 20, 10)]);
  r = await hacer(crece);
  ok('sobre dos vecinos, cede cada uno', r.vecinos === 2 && String(areas()) === '118,41,41', String(areas()));

  // Entra y sale por el mismo vecino, pero en medio pasa a otro.
  poner([caja(0, 0, 10, 10), caja(10, 0, 20, 10), caja(20, 0, 30, 10)]);
  r = await hacer([[9, 2], [23, 2], [23, 8], [9, 8]]);
  ok('si la línea pasa a un tercero, ceden los dos y el de en medio queda en dos', r.vecinos === 2 && String(areas()) === '178,20,20,82', `${r.vecinos} ${areas()}`);

  poner([caja(0, 0, 10, 10), caja(10, 0, 20, 10), caja(11, 4, 12, 5)]);
  r = await hacer(crece);
  ok('uno que quedaría cubierto entero no se borra', store.getState().features.length === 3 && areas()[2] === 1, String(areas()));

  poner([caja(0, 0, 10, 10), caja(5, 0, 20, 10)]);
  r = await hacer(crece);
  ok('uno que ya estaba encima no se toca', r.vecinos === 0 && areas()[1] === 150, String(areas()));

  store.setTopoEdit(false);
  poner([caja(0, 0, 10, 10), caja(10, 0, 20, 10)]);
  r = await hacer(crece);
  ok('sin edición topológica, los vecinos quedan igual', r.vecinos === 0 && areas()[1] === 100);
  store.setTopoEdit(true);

  store.setSelection(['p0']);
  store.setTool('reshape');
  for (const c of crece) store.addVertex(c);
  store.setTool('select');
  ok('volver a Elegir publica la línea en vez de perderla', !!store.getState().pendingReshape && store.getState().tool === 'select');
  store.clearPendingReshape();
}

console.log('== la línea de reshape se arma por tramos ==');
{
  store.loadFeatures([{ type: 'Feature', id: 'a', properties: { id: 'a', kind: 'polygon', type: 'x' }, geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] } }]);
  store.setSelection(['a']);
  store.setTool('reshape');
  store.appendStroke([[9, 2], [12, 2], [13, 3]]);
  store.addVertex([13, 5]);
  store.appendStroke([[13, 7], [12, 8], [9, 8]]);
  const n = () => (store.getState().draft ? store.getState().draft.coords.length : 0);
  ok('trazo, nodo y trazo quedan en una sola línea abierta', n() === 7 && !store.getState().pendingReshape);
  store.undoReshapeStretch();
  ok('quitar el último tramo quita el trazo entero', n() === 4);
  store.undoReshapeStretch();
  ok('y luego el nodo', n() === 3);
  store.undoVertex();
  store.addVertex([13, 8]);
  store.undoReshapeStretch();
  ok('también tras quitar un vértice suelto', n() === 2);
  store.finishDraft();
  const linea = store.getState().pendingReshape;
  store.clearPendingReshape();
  ok('Listo la publica', linea.coords.length === 2 && !store.getState().draft);
  ok('si no sirvió se puede reabrir', store.reopenReshape(linea) && n() === 2);
  store.cancelDraft();
  store.setTool('select');
  ok('fuera de Reshape no se reabre', store.reopenReshape(linea) === false && !store.getState().draft);
}

console.log(fails ? `\n${fails} fallo(s)` : '\ntodo bien');
process.exit(fails ? 1 : 0);
