/** Deslizadores del panel de capas: posición <-> valor, y qué repinta el mapa. */
import { thumbAt, valueAt } from '../src/slider.js';
import { opacityOnlyChanges } from '../src/layerOpacity.js';

let fails = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log(`  ok   ${name}`);
  else { fails++; console.log(`  FAIL ${name} ${extra}`); }
};

console.log('== posición <-> valor ==');
{
  const op = { min: 0, max: 1, step: 0.02 };
  ok('el extremo izquierdo es el mínimo', valueAt(-50, 200, op) === 0);
  ok('el extremo derecho es el máximo', valueAt(500, 200, op) === 1);
  ok('el centro es la mitad', valueAt(100, 200, op) === 0.5);
  const hue = { min: -180, max: 180, step: 5 };
  ok('con mínimo negativo, el centro es cero', valueAt(100, 200, hue) === 0);
  let ida = true;
  for (let i = 0; i <= 50; i++) {
    const v = Number((i * 0.02).toFixed(6));
    if (valueAt(thumbAt(v, 237, op), 237, op) !== v) ida = false;
  }
  ok('agarrar el botón no mueve el valor, en ningún paso', ida);
}

console.log('== solo cambió la opacidad ==');
{
  const a = { id: 'a', visible: true, opacity: 1 };
  const b = { id: 'b', visible: true, opacity: 1 };
  const b2 = { ...b, opacity: 0.4 };
  const r = opacityOnlyChanges([a, b], [a, b2]);
  ok('devuelve la capa que cambió', r && r.length === 1 && r[0] === b2);
  ok('la visibilidad obliga a rehacer', opacityOnlyChanges([a, b], [a, { ...b2, visible: false }]) === null);
  ok('un campo nuevo también', opacityOnlyChanges([a, b], [a, { ...b2, groupId: 'g' }]) === null);
  ok('el orden también', opacityOnlyChanges([a, b], [b, a]) === null);
  ok('altas y bajas también', opacityOnlyChanges([a, b], [a]) === null);
  ok('sin cambios no hay nada que atajar', opacityOnlyChanges([a, b], [a, b]) === null);
}

if (fails) {
  console.log(`\n${fails} FALLOS`);
  process.exit(1);
}
console.log('\ntodo ok');
