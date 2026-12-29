/** Simbología por atributo: valores, colores y las capas de mapa que salen. */
import { MAX_CATEGORIES, attrStyle, distinctColors, makeSymbology, originalStyle, refreshSymbology, styleFields, valuesOf, withColor } from '../src/attrStyle.js';
import { buildImportedLayers } from '../src/importedStyle.js';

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
  { name: 'orden', type: 'REAL', pk: false },
  { name: 'vacia', type: 'TEXT', pk: false },
  { name: 'foto', type: 'BLOB', pk: false },
];
const cuadro = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] };
const capaDe = (filas) => ({
  id: 'x',
  label: 'L',
  kind: 'polygon',
  fields,
  style: null,
  geojson: {
    type: 'FeatureCollection',
    features: filas.map(([unidad, orden], i) => ({ type: 'Feature', properties: { fid: i, unidad, orden, vacia: null, foto: null }, geometry: cuadro })),
  },
});
const capa = capaDe([['Kv 10', 2], ['Kv 2', 10], [null, 1.5], ['', 2], ['Kv 2', null]]);

console.log('== valores ==');
ok('orden natural, nulo y vacío juntos y al final', eq(valuesOf(capa, 'unidad'), [{ value: 'Kv 2', count: 2 }, { value: 'Kv 10', count: 1 }, { value: '', count: 2 }]));
ok('números como números', eq(valuesOf(capa, 'orden').map((v) => v.value), ['1.5', '2', '10', '']));
ok('columnas: sin clave, binarios ni vacías', eq(styleFields(capa), [{ name: 'unidad', count: 2 }, { name: 'orden', count: 3 }]));

console.log('== colores ==');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const minDist = (cs) => {
  let m = Infinity;
  for (let i = 0; i < cs.length; i++) for (let j = 0; j < i; j++) m = Math.min(m, Math.hypot(...rgb(cs[i]).map((v, k) => v - rgb(cs[j])[k])));
  return m;
};
for (const palette of ['random', 'vivid', 'soft', 'ramp']) {
  for (const n of [1, 2, 15, 32, MAX_CATEGORIES]) {
    const c = distinctColors(n, { palette, seed: 3 });
    ok(`${palette} ${n}: todos válidos y distintos`, c.length === n && new Set(c).size === n && c.every((x) => /^#[0-9a-f]{6}$/.test(x)));
  }
}
const peor = Math.min(...Array.from({ length: 30 }, (_, seed) => minDist(distinctColors(15, { seed }))));
ok('quince al azar nunca se confunden', peor > 35, peor);
ok('misma semilla, mismos colores; otra, otros', eq(distinctColors(9, { seed: 5 }), distinctColors(9, { seed: 5 })) && !eq(distinctColors(9, { seed: 5 }), distinctColors(9, { seed: 6 })));

console.log('== estilo ==');
const sym = makeSymbology(capa, 'unidad', { seed: 1 });
const gris = sym.categories.find((c) => c.value === '').color;
ok('los vacíos en gris', gris === '#b4bac2');
const estilo = attrStyle(capa, sym);
const { layers } = buildImportedLayers({ id: 'x', sourceId: 's', kind: 'polygon', style: estilo });
ok('un relleno y un borde', eq(layers.map((l) => l.type), ['fill', 'line']));
/** Lo justo de las expresiones de MapLibre para leer el color de un elemento. */
const ev = (e, p) => {
  if (!Array.isArray(e)) return e;
  const [op, ...a] = e;
  if (op === 'get') return p[a[0]] ?? null;
  if (op === 'to-string') return ev(a[0], p) === null ? '' : String(ev(a[0], p));
  if (op === '==') return ev(a[0], p) === ev(a[1], p);
  if (op === 'case') {
    for (let i = 0; i + 1 < a.length; i += 2) if (ev(a[i], p)) return ev(a[i + 1], p);
    return ev(a[a.length - 1], p);
  }
  throw new Error(op);
};
const colorDe = (unidad) => ev(layers[0].paint['fill-color'], { unidad });
ok('cada elemento con el color de su valor', sym.categories.every((c) => colorDe(c.value) === c.color));
ok('null va con los vacíos, y lo que no está en la lista, en «otros»', colorDe(null) === gris && colorDe('Nuevo') === sym.other);
for (const kind of ['line', 'point']) {
  const r = buildImportedLayers({ id: 'x', sourceId: 's', kind, style: attrStyle({ ...capa, kind }, sym) });
  ok(`también en capas de ${kind}`, r.layers.length === 1 && r.layers[0].type === (kind === 'line' ? 'line' : 'symbol'));
}
ok('un solo color', buildImportedLayers({ id: 'x', sourceId: 's', kind: 'polygon', style: attrStyle(capa, makeSymbology(capa, null)) }).layers[0].paint['fill-color'] === '#2dd4bf');

const qgis = { version: 2, rendererType: 'x', rules: [], labels: [{ text: ['get', 'unidad'], size: 10, color: '#000' }], scale: { min: 0, max: 5e5 } };
const uno = attrStyle({ ...capa, style: qgis }, sym);
const dos = attrStyle({ ...capa, style: uno }, makeSymbology(capa, 'orden'));
ok('el estilo original sobrevive a varios cambios', originalStyle(dos) === qgis && originalStyle(estilo) === null);
ok('se conservan rótulos y rango de escala', dos.labels === qgis.labels && dos.scale === qgis.scale);

console.log('== cambios ==');
const pintado = withColor(sym, 'Kv 2', '#123456');
const mas = capaDe([['Kv 10', 1], ['Kv 2', 1], ['Nuevo', 1]]);
const alDia = refreshSymbology(mas, pintado);
ok('un valor nuevo recibe color y los demás conservan el suyo', alDia.categories.length === 3 && alDia.categories.find((c) => c.value === 'Kv 2').color === '#123456' && new Set(alDia.categories.map((c) => c.color)).size === 3);
ok('sin cambios, la misma', refreshSymbology(capa, pintado) === pintado);

const enorme = capaDe(Array.from({ length: 1200 }, (_, i) => [i < 600 ? 'común' : `v${i}`, i]));
const t0 = Date.now();
const grande = makeSymbology(enorme, 'unidad');
buildImportedLayers({ id: 'x', sourceId: 's', kind: 'polygon', style: attrStyle(enorme, grande) });
ok('con cientos de valores hay tope, entra el más repetido y no se arrastra', grande.categories.length === MAX_CATEGORIES && grande.categories.some((c) => c.value === 'común') && Date.now() - t0 < 1500);

store.addImportedLayers([capa]);
const { id } = store.getState().imported[0];
store.setImportedStyle(id, estilo);
store.startLayerEdit(id);
store.updateLayerAttributes({ unidad: 'Z' }, [store.getState().editFeatures[0].properties.id]);
store.finishLayerEdit();
store.undo();
ok('editar y deshacer no tocan la simbología', store.getState().imported[0].style === estilo);

console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden');
process.exit(fails ? 1 : 0);
