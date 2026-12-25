/** Mover capas arrastrándolas: dónde cae cada una y qué hace el store. */
import * as store from '../src/store.js';
import { dropTarget } from '../src/layerDrag.js';

let fails = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log(`  ok   ${name}`);
  else { fails++; console.log(`  FAIL ${name} ${extra}`); }
};

console.log('== dónde cae ==');
{
  const fila = (key, i, extra = {}) => ({ key, root: key, top: i * 50, bottom: i * 50 + 40, left: 0, ...extra });
  const rows = [
    fila('L:a', 0),
    fila('G:g', 1, { folder: true }),
    fila('L:b', 2, { root: 'G:g', left: 14 }),
    fila('L:c', 3, { root: 'G:g', left: 14 }),
  ];
  const en = (y, rs = rows) => {
    const t = dropTarget(rs, y);
    return t && `${t.where} ${t.ref}`;
  };
  ok('mitad de arriba de una capa: antes', en(110) === 'before L:b');
  ok('mitad de abajo: después', en(135) === 'after L:b');
  ok('centro de la carpeta: dentro', en(70) === 'inside G:g');
  ok('borde de arriba de la carpeta: antes', en(53) === 'before G:g');
  ok('borde de abajo de la carpeta abierta: dentro', en(88) === 'inside G:g');
  ok('y de la plegada: después', en(88, [rows[0], { ...rows[1], collapsed: true }]) === 'after G:g');
  ok('bajo la última fila se sale del grupo', en(400) === 'after G:g');
  ok('sobre la primera', en(-30) === 'before L:a');
  ok('sobre sí misma, nada', en(20, [{ ...rows[0], self: true }, ...rows.slice(1)]) === null);
  ok('sin otra fila, nada', en(20, [{ ...rows[0], self: true }]) === null);
}

const capa = (id) => ({ id, label: id, style: null, geojson: { type: 'FeatureCollection', features: [] } });
const ver = () => {
  const { layers, layerGroups } = store.getState();
  const nombre = (id) => (layerGroups.find((g) => g.id === id) || {}).name;
  return layers.filter((l) => l.kind === 'imported').map((l) => (l.groupId ? `${nombre(l.groupId)}/${l.id}` : l.id)).join(' ');
};
const es = (name, esperado) => ok(name, ver() === esperado, `-> ${ver()}`);

console.log('== capas y grupos ==');
store.restoreImportedLayers(['a', 'b', 'c', 'd', 'e'].map(capa));
es('de partida', 'a b c d e');
store.placeLayerItem('L:e', 'L:b', 'before');
es('subir tres puestos de una vez', 'a e b c d');
store.placeLayerItem('L:a', 'L:d', 'after');
es('bajar al final', 'e b c d a');
const g = store.setLayerGroup('c', null, { newName: 'G' });
es('grupo nuevo', 'e b G/c d a');
ok('soltar en la carpeta avisa que cambió', store.placeLayerItem('L:a', `G:${g}`, 'inside') === true);
es('entra arriba del grupo', 'e b G/a G/c d');
store.placeLayerItem('L:d', 'L:c', 'after');
es('entra junto a una de dentro', 'e b G/a G/c G/d');
store.placeLayerItem('L:a', 'L:e', 'before');
es('sale del grupo al soltarla fuera', 'a e b G/c G/d');
store.placeLayerItem('L:c', `G:${g}`, 'after');
es('sale por debajo del grupo', 'a e b G/d c');
store.placeLayerItem(`G:${g}`, 'L:a', 'before');
es('el grupo se mueve entero', 'G/d a e b c');
const h = store.setLayerGroup('b', null, { newName: 'H' });
store.placeLayerItem(`G:${g}`, `G:${h}`, 'inside');
ok('un grupo dentro de otro', store.getState().layerGroups.find((x) => x.id === g).parentId === h);
es('y sus capas van con él', 'a e G/d H/b c');
ok('un grupo no entra en su propio subgrupo', store.placeLayerItem(`G:${h}`, `G:${g}`, 'inside') === false);
ok('soltar donde estaba no cambia nada', store.placeLayerItem('L:a', 'L:e', 'before') === false);
store.placeLayerItem('L:d', `G:${g}`, 'after');
ok('un grupo que queda vacío desaparece', !store.getState().layerGroups.some((x) => x.id === g));
es('y su capa sube un nivel', 'a e H/d H/b c');

console.log('== secciones ==');
ok('una importada no va entre los fondos', store.placeLayerItem('L:a', 'L:osm', 'before') === false);
ok('las del dibujo no se mueven', store.placeLayerItem('L:geology-units', 'L:geology-faults', 'before') === false);
ok('ni sirven de referencia', store.placeLayerItem('L:a', 'L:geology-units', 'before') === false);

console.log('== el orden de los fondos se guarda ==');
{
  const fondos = () => store.getState().layers.filter((l) => ['contours', 'hillshade', 'basemap', 'tiles'].includes(l.kind)).map((l) => l.id);
  const antes = fondos();
  store.addTileSet({ id: 'mapa', label: 'mapa' });
  store.placeLayerItem('L:mapa', `L:${antes[antes.length - 1]}`, 'after');
  store.placeLayerItem(`L:${antes[3]}`, 'L:contours', 'before');
  const orden = fondos();
  const guardado = JSON.parse(JSON.stringify(store.currentLayerState()));
  store.resetProject();
  ok('al reabrir vuelve el de fábrica', fondos().join() === antes.join());
  store.applyLayerState(guardado);
  ok('se restaura sin el mapa offline', fondos().join() === orden.filter((x) => x !== 'mapa').join(), fondos().join());
  store.addTileSet({ id: 'mapa', label: 'mapa' });
  store.applyBackdropOrder(guardado);
  ok('y con él, cuando se abre', fondos().join() === orden.join(), fondos().join());
  store.loadProject({ features: [], layers: guardado });
  ok('también al abrir el proyecto', fondos().join() === orden.join());
}

console.log(fails ? `\n${fails} fallo(s)` : '\ntodo bien');
process.exit(fails ? 1 : 0);
