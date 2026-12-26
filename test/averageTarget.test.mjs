/** Dónde se guarda un plano promedio: capa nueva, del dibujo o importada. */
import * as store from '../src/store.js';
import { averageMeasurements } from '../src/average.js';
import { acceptsMeasurements, averageRow, measurementColumns } from '../src/averageTarget.js';
import { serializeProject } from '../src/project.js';
import { layerChanges } from '../src/layerEdit.js';

let fails = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log(`  ok   ${name}`);
  else {
    fails++;
    console.log(`  FAIL ${name} ${extra}`);
  }
};
const S = () => store.getState();
const propias = () => S().layers.filter((l) => l.kind === store.DIP_LAYER_KIND);
const promedios = () => S().features.filter((f) => f.properties.method === 'average');

function empezar() {
  store.resetProject();
  for (const [s, d] of [[10, 30], [20, 40], [15, 35]]) {
    store.createMeasurement({ lngLat: [-71, -37], strike: s, dip: d, type: 'bedding', line: null });
  }
  return averageMeasurements(S().features);
}
const capaPuntos = (fields, features = []) => ({
  table: 't', label: 'Planares', kind: 'point', fields, style: null,
  geojson: { type: 'FeatureCollection', features },
});

console.log('== capa nueva ==');
{
  const avg = empezar();
  const r = store.saveAverage(avg, { newLayer: ' Flanco oeste ' });
  ok('fila con el nombre elegido', propias().length === 1 && propias()[0].label === 'Flanco oeste');
  ok('devuelve la capa', r.layerId === propias()[0].id && r.removed === 0);
  ok('cuelga justo de Dips', S().layers.findIndex((l) => l.kind === 'dips') + 1 === S().layers.indexOf(propias()[0]));
  ok('los originales siguen', S().features.length === 4);

  store.saveAverage(avg, { layerId: r.layerId });
  ok('guardar en la existente no crea otra', propias().length === 1 && promedios().length === 2);
  store.undo();
  store.undo();
  ok('deshacer quita la fila', propias().length === 0 && S().features.length === 3);
  store.redo();
  ok('rehacer la devuelve', propias().length === 1 && propias()[0].label === 'Flanco oeste');

  store.setLayerVisible('geology-dips', false);
  ok('apagar Dips deja solo los promedios', store.visibleFeatures().length === 1);
  store.setLayerVisible('geology-dips', true);
  store.setLayerVisible(r.layerId, false);
  ok('apagar la capa deja solo los originales', store.visibleFeatures().length === 3);

  const texto = JSON.parse(JSON.stringify(serializeProject('p')));
  store.resetProject();
  ok('proyecto nuevo, sin la fila', propias().length === 0);
  store.loadProject(texto);
  ok('el proyecto la trae, apagada', propias().length === 1 && propias()[0].visible === false && propias()[0].label === 'Flanco oeste');

  store.saveAverage(avg, { layerId: r.layerId });
  ok('guardar en una apagada la enciende', propias()[0].visible);
  store.renameDipLayer(propias()[0].dipLayer, 'Flanco este');
  ok('cambiar el nombre', propias()[0].label === 'Flanco este');
  store.removeDipLayer(propias()[0].dipLayer);
  ok('eliminarla se lleva solo lo suyo', propias().length === 0 && S().features.length === 3);
}

console.log('== en Dips, quitando los originales ==');
{
  const avg = empezar();
  const r = store.saveAverage(avg, { layerId: 'geology-dips' }, { removeSources: true });
  ok('queda solo el promedio, sin capa propia', S().features.length === 1 && propias().length === 0 && r.removed === 3);
  store.undo();
  ok('un solo deshacer los devuelve', S().features.length === 3 && promedios().length === 0);
  ok('capa que no existe', store.saveAverage(avg, { layerId: 'nada' }) === null && S().features.length === 3);
}

console.log('== columnas de una capa importada ==');
{
  const f = (name, type, pk = false) => ({ name, type, pk });
  ok('rumbo y manteo', acceptsMeasurements(capaPuntos([f('fid', 'INTEGER', true), f('Rumbo', 'REAL'), f('Manteo', 'INTEGER')])));
  ok('dirección de manteo', acceptsMeasurements(capaPuntos([f('Dip_Dir', 'REAL'), f('Dip', 'REAL')])));
  ok('sin rumbo no', !acceptsMeasurements(capaPuntos([f('dip', 'REAL')])));
  ok('rumbo de texto no', !acceptsMeasurements(capaPuntos([f('rumbo', 'TEXT'), f('manteo', 'REAL')])));
  ok('líneas no', !acceptsMeasurements({ ...capaPuntos([f('strike', 'REAL'), f('dip', 'REAL')]), kind: 'line' }));
  const capa = capaPuntos(
    [f('Dip_Dir', 'REAL'), f('Dip', 'INTEGER'), f('Tipo', 'TEXT(20)'), f('Notas', 'TEXT(12)'), f('Autor', 'TEXT')],
    [{ type: 'Feature', id: 1, properties: { Tipo: 'BEDDING' }, geometry: { type: 'Point', coordinates: [0, 0] } }],
  );
  const fila = averageRow(capa, { strike: 300, dip: 35, type: 'bedding', notes: 'Average of n=3 planes', n: 3 });
  ok('reparte los valores', fila.Dip_Dir === 30 && fila.Dip === 35 && fila.Tipo === 'BEDDING', JSON.stringify(fila));
  ok('respeta el largo del texto', fila.Notas === 'Average of n');
  ok('no toca lo que no reconoce', !('Autor' in fila) && !measurementColumns(capa).strike);
}

console.log('== guardar en una importada ==');
{
  const avg = empezar();
  store.addImportedLayers([capaPuntos([
    { name: 'fid', type: 'INTEGER', pk: true }, { name: 'strike', type: 'REAL', pk: false }, { name: 'dip', type: 'REAL', pk: false },
  ])]);
  const id = S().imported[0].id;
  ok('se ofrece', store.averageTargets().imported.length === 1);
  store.setLayerVisible(id, false);
  store.saveAverage(avg, { layerId: id }, { removeSources: true });
  const g = S().imported[0].geojson.features;
  ok('fila nueva con rumbo y manteo', g.length === 1 && g[0].properties.strike === avg.strike && g[0].properties.dip === avg.dip);
  ok('cuenta como añadida para Save .gpkg', layerChanges(S().imported[0]).added === 1);
  ok('se enciende', S().layers.find((l) => l.id === id).visible);
  ok('quitó los originales', S().features.length === 0);
  store.undo();
  ok('deshacer: capa y originales', S().imported[0].geojson.features.length === 0 && S().features.length === 3);
  store.redo();
  ok('rehacer', S().imported[0].geojson.features.length === 1 && S().features.length === 0);
}

console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden');
process.exit(fails ? 1 : 0);
