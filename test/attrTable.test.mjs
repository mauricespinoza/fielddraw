/** Tabla de atributos: qué filas, en qué orden, y escribir una celda en la capa. */
import { columnWidths, fold, isEditable, nextSort, tableRows } from '../src/attrTable.js';
import { layerChanges } from '../src/layerEdit.js';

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

const fields = [
  { name: 'fid', type: 'INTEGER', pk: true },
  { name: 'unidad', type: 'TEXT', pk: false },
  { name: 'espesor', type: 'REAL', pk: false },
  { name: 'foto', type: 'BLOB', pk: false },
];
const fila = (id, unidad, espesor) => ({
  type: 'Feature',
  id,
  properties: { fid: id, unidad, espesor, foto: null },
  geometry: { type: 'Point', coordinates: [-71 + id / 100, -37] },
});
const features = [fila(1, 'Jurásico 10', 30), fila(2, 'Jurásico 2', null), fila(3, null, 4), fila(4, 'Kiag', 100)];

console.log('== filas ==');
ok('sin filtro, el orden de la tabla', eq(tableRows(features, fields), [0, 1, 2, 3]));
ok('busca sin acentos ni mayúsculas', eq(tableRows(features, fields, { query: 'jurasico' }), [0, 1]));
ok('todas las palabras, en cualquier columna', eq(tableRows(features, fields, { query: '30 JUR' }), [0]));
ok('«null» no encuentra los vacíos', eq(tableRows(features, fields, { query: 'null' }), []));
ok('números como números', eq(tableRows(features, fields, { sort: { name: 'espesor', dir: 1 } }), [2, 0, 3, 1]));
ok('al revés, los vacíos siguen al final', eq(tableRows(features, fields, { sort: { name: 'espesor', dir: -1 } }), [3, 0, 2, 1]));
ok('texto con números, en orden natural', eq(tableRows(features, fields, { sort: { name: 'unidad', dir: 1 } }), [1, 0, 3, 2]));
ok('el orden da la vuelta y se quita', eq(nextSort(nextSort(null, 'a'), 'a'), { name: 'a', dir: -1 }) && nextSort({ name: 'a', dir: -1 }, 'a') === null);
ok('fold', fold('Ñuble Á') === 'nuble a');
ok('ni la clave ni el binario se escriben', eq(fields.map(isEditable), [false, true, true, false]));
ok('una columna no pasa del ancho máximo', columnWidths([fila(1, 'x'.repeat(500), 1)], fields)[1] === 260);

console.log('== escribir una celda ==');
const capa = { label: 'L', kind: 'point', table: 'l', sourceKey: 's', fields, geojson: { type: 'FeatureCollection', features } };
store.addImportedLayers([capa]);
const L = store.getState().imported[0].id;
const actual = () => store.getState().imported[0];
store.startLayerEdit(L);
const idDe = (i) => store.getState().editFeatures[i].properties.id;
store.setSelection([idDe(0)]);
store.updateLayerAttributes({ unidad: 'Tm' }, [idDe(2)]);
ok('cambia esa fila y no la elegida', eq(actual().geojson.features.map((f) => f.properties.unidad), ['Jurásico 10', 'Jurásico 2', 'Tm', 'Kiag']));
ok('queda anotada para el .gpkg', eq(actual().geojson.features[2].edited, { p: ['unidad'] }) && layerChanges(actual()).total === 1);
ok('la búsqueda ve el valor nuevo', eq(tableRows(actual().geojson.features, fields, { query: 'tm' }), [2]));
store.undo();
ok('Deshacer la devuelve', actual().geojson.features[2].properties.unidad === null);
store.updateLayerAttributes({ espesor: 5 }, [idDe(3)]);
store.finishLayerEdit();
ok('Listo la deja', actual().geojson.features[3].properties.espesor === 5);
store.setLayerVisible(L, false);
store.showLayer(L);
ok('showLayer enciende la capa', store.getState().layers.find((l) => l.id === L).visible === true);

console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden');
process.exit(fails ? 1 : 0);
