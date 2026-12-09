import * as api from '../src/strabo/api.js';
import { keepAwake, release } from '../src/keepAwake.js';

let fails = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log(`  ok   ${name}`);
  else { fails++; console.log(`  FAIL ${name} ${extra}`); }
};

/** XMLHttpRequest falso: cada instancia consume el siguiente guion. */
let script = [];
let sent = 0;
globalThis.XMLHttpRequest = class {
  constructor() { this.upload = {}; this.headers = {}; }
  open(m, u) { this.method = m; this.url = u; }
  setRequestHeader(k, v) { this.headers[k] = v; }
  send() {
    sent++;
    const step = script.shift();
    queueMicrotask(() => {
      if (step.progress) for (const f of step.progress) this.upload.onprogress({ lengthComputable: true, loaded: f * 100, total: 100 });
      if (step.fail) this[step.fail]();
      else { this.status = step.status; this.responseText = ''; this.onload(); }
    });
  }
};

// Sin sesión no se puede subir; se entra con fetch simulado.
globalThis.fetch = async () => ({ status: 200, ok: true, text: async () => '{"valid":"true"}' });
await api.signIn('a@b.cl', 'x');

console.log('== progreso de la subida ==');
{
  script = [{ status: 200, progress: [0.25, 0.5, 1] }];
  sent = 0;
  const seen = [];
  await api.uploadSpots(1, { type: 'FeatureCollection', features: [] }, { onProgress: (f) => seen.push(f) });
  ok('informa 0 … 1', seen[0] === 0 && seen.at(-1) === 1 && seen.includes(0.5), JSON.stringify(seen));
  ok('una sola petición', sent === 1);
}

console.log('== un corte se reintenta ==');
{
  script = [{ fail: 'onerror' }, { status: 200 }];
  sent = 0;
  await api.uploadSpots(1, { type: 'FeatureCollection', features: [] });
  ok('segundo intento sale bien', sent === 2);
}

console.log('== tres cortes: error claro ==');
{
  script = [{ fail: 'onerror' }, { fail: 'onabort' }, { fail: 'onerror' }];
  sent = 0;
  let msg = '';
  try { await api.uploadSpots(1, { type: 'FeatureCollection', features: [] }); } catch (e) { msg = e.message; }
  ok('se rinde a los 3', sent === 3);
  ok('el mensaje pide mantener la app abierta', /Keep FieldDraw open/.test(msg), msg);
}

console.log('== un HTTP de error no se reintenta ==');
{
  script = [{ status: 500 }];
  sent = 0;
  let msg = '';
  try { await api.uploadSpots(1, { type: 'FeatureCollection', features: [] }); } catch (e) { msg = e.message; }
  ok('una petición y HTTP 500', sent === 1 && /HTTP 500/.test(msg), msg);
}

console.log('== pantalla encendida ==');
{
  let requested = 0;
  let released = 0;
  globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { wakeLock: { request: async () => { requested++; return { addEventListener() {}, release: async () => { released++; } }; } } },
  });
  keepAwake();
  await new Promise((r) => setTimeout(r, 0));
  ok('la pide', requested === 1);
  release();
  ok('la suelta', released === 1);
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  keepAwake();
  release();
  ok('sin soporte no falla', true);
}

if (fails) { console.log(`\n${fails} FAIL`); process.exit(1); }
console.log('\nTODO OK');
