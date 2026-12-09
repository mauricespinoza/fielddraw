/**
 * Cliente de la API REST de StraboSpot (https://strabospot.org).
 *
 * Los endpoints son los mismos que usa el plugin de QGIS `Strabo_to_Spots`,
 * más los de escritura que ese plugin no implementa. Documentación oficial:
 * https://strabospot.org/api
 *
 * Que esto funcione desde el navegador no era evidente y se comprobó antes de
 * escribirlo: StraboSpot responde `Access-Control-Allow-Origin: *` y admite la
 * cabecera `authorization`, así que una app servida desde otro dominio puede
 * llamarla directamente. Sin eso habría hecho falta un proxy propio y la app
 * dejaría de ser estática.
 *
 * Autenticación: HTTP Basic con el correo como usuario. Las credenciales se
 * guardan SOLO en memoria, nunca en localStorage: Basic obliga a reenviar la
 * contraseña en cada petición, y dejarla escrita en el disco de una tablet que
 * va a terreno es un riesgo que no compensa el ahorro de volver a escribirla.
 */

const BASE = 'https://strabospot.org';
const DB = `${BASE}/db`;

/** Credenciales de la sesión. Se pierden al recargar, a propósito. */
let auth = null;

export function isAuthenticated() {
  return auth !== null;
}

export function currentUser() {
  return auth ? auth.email : null;
}

export function signOut() {
  auth = null;
}

function authHeader() {
  if (!auth) throw new Error('Not signed in to StraboSpot.');
  return `Basic ${auth.token}`;
}

/**
 * `btoa` no admite caracteres fuera de latin1 y una contraseña puede traerlos.
 * Se codifica a UTF-8 primero, que es lo que espera el servidor.
 */
function basicToken(email, password) {
  const bytes = new TextEncoder().encode(`${email}:${password}`);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function request(method, url, { body, auth: needsAuth = true, timeout = 60000 } = {}) {
  // Fuera del try de red: un fallo al serializar es un TypeError, y dentro se
  // confundía con «no hay internet».
  const payload = body ? JSON.stringify(body) : undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, {
      method,
      // Deliberadamente SIN `Accept`. StraboSpot responde 406 "Not
      // Acceptable" si se manda `Accept: application/json` — comprobado
      // contra el servidor con curl antes de escribir esto, aislando la
      // cabecera exacta: `Accept: */*` y la ausencia total de `Accept`
      // funcionan los dos, solo el valor `application/json` falla. El plugin
      // de QGIS tampoco la manda. (`Accept-Charset`, que el plugin sí manda,
      // ni se intenta aquí: es una cabecera prohibida para `fetch()` y el
      // navegador la descarta en silencio.)
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(needsAuth ? { Authorization: authHeader() } : {}),
      },
      body: payload,
      signal: controller.signal,
    });

    if (res.status === 401) throw new Error('StraboSpot rejected the credentials (HTTP 401).');
    if (!res.ok) throw new Error(`StraboSpot returned HTTP ${res.status} for ${method} ${url}`);

    const text = await res.text();
    if (!text || text.trim() === '' || text.trim() === 'null') return null;
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`StraboSpot returned a non-JSON response for ${method} ${url}`);
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      const e = new Error('StraboSpot did not respond in time.');
      e.network = true;
      throw e;
    }
    // Un fallo de red aquí casi siempre es falta de señal, no un error de la API.
    if (err instanceof TypeError) {
      // Con un GET sí suele ser falta de señal. Con una escritura, la app
      // acaba de leer de StraboSpot segundos antes: lo más probable es que la
      // conexión se cortara a medio envío o que el servidor contestara un
      // error sin cabeceras CORS, que el navegador presenta igual.
      const detalle = err.message ? ` (${err.message})` : '';
      const e = new Error(
        method === 'GET'
          ? `Could not reach StraboSpot. Is there an internet connection?${detalle}`
          : `The connection to StraboSpot was lost while sending ${method} ${url.replace(BASE, '')}${detalle}.`,
      );
      e.network = true;
      throw e;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * POST con progreso de subida. `fetch` no lo da; `XMLHttpRequest` sí
 * (`upload.onprogress`), y llega con las mismas cabeceras CORS. Devuelve el
 * estado y el texto, y deja el manejo de errores a quien llama.
 */
function xhrPost(url, bodyText, { timeout, onProgress }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.timeout = timeout;
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Authorization', authHeader());
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText || '' });
    // Los tres son lo mismo para quien llama: la petición no terminó.
    xhr.onerror = () => reject(Object.assign(new Error('network error'), { name: 'NetworkError' }));
    xhr.onabort = () => reject(Object.assign(new Error('aborted'), { name: 'NetworkError' }));
    xhr.ontimeout = () => reject(Object.assign(new Error('timeout'), { name: 'AbortError' }));
    xhr.send(bodyText);
  });
}

/* ---------------------------------------------------------------- sesión */

/**
 * Valida las credenciales y las deja en memoria para las siguientes llamadas.
 * `/userAuthenticate` responde `{valid: "true"}` cuando son correctas.
 */
export async function signIn(email, password) {
  const res = await request('POST', `${BASE}/userAuthenticate`, {
    body: { email, password },
    auth: false,
  });
  const valid = res && (res.valid === true || res.valid === 'true');
  if (!valid) throw new Error('Wrong email or password.');
  auth = { email, token: basicToken(email, password) };
  return { email };
}

/* ---------------------------------------------------------------- lectura */

export async function listProjects() {
  const res = await request('GET', `${DB}/myProjects`);
  return ((res && res.projects) || []).map((p) => ({ id: p.id, name: p.name || '(unnamed)' }));
}

/** Info completa del proyecto; de aquí salen los tags que dan la columna Unit. */
export async function getProject(projectId) {
  return request('GET', `${DB}/project/${projectId}`);
}

export async function listDatasets(projectId) {
  const res = await request('GET', `${DB}/projectDatasets/${projectId}`);
  return ((res && res.datasets) || []).map((d) => ({ id: d.id, name: d.name || '(unnamed)' }));
}

/**
 * Spots de un dataset para un tipo de geometría. Un dataset sin geometrías de
 * ese tipo devuelve cuerpo vacío, que no es un error: son cero features.
 */
export async function getDatasetSpots(datasetId, geotype) {
  const res = await request('GET', `${DB}/datasetspotsarc/${datasetId}/${geotype}`);
  const features = (res && res.features) || [];
  for (const f of features) f.__geotype__ = geotype;
  return features;
}

export async function getAllDatasetSpots(datasetId) {
  const [point, line, polygon] = await Promise.all([
    getDatasetSpots(datasetId, 'point'),
    getDatasetSpots(datasetId, 'line'),
    getDatasetSpots(datasetId, 'polygon'),
  ]);
  return { point, line, polygon };
}

/**
 * Spots de un dataset en su forma NATIVA, completa: lo que hay que reenviar
 * intacto al escribir en un dataset existente (ver `push.js`).
 *
 * Es el mismo camino que la escritura, con GET, como lo documenta la API. No
 * se pudo comprobar contra el servidor al escribirlo, así que se valida la
 * forma de la respuesta y, antes de escribir nada, quien llama compara sus
 * ids con los de `datasetspotsarc`: si no cuadran, no se escribe.
 */
export async function getNativeDatasetSpots(datasetId) {
  const res = await request('GET', `${DB}/datasetspots/${datasetId}`);
  if (res === null) return { type: 'FeatureCollection', features: [] };
  if (!res || !Array.isArray(res.features)) {
    throw new Error('StraboSpot did not return the dataset spots in the expected form.');
  }
  return res;
}

/* --------------------------------------------------------------- escritura */

export async function createDataset(name) {
  // El id lo genera el cliente, como hace la app móvil de StraboSpot: es un
  // entero grande derivado del reloj, único de sobra para este uso.
  const id = newStraboId();
  await request('POST', `${DB}/dataset`, {
    body: { id, name, modified_timestamp: Date.now(), date: new Date().toISOString() },
  });
  return { id, name };
}

export async function addDatasetToProject(projectId, datasetId) {
  await request('POST', `${DB}/projectDatasets/${projectId}`, { body: { id: datasetId } });
}

export async function createProject(name) {
  const id = newStraboId();
  await request('POST', `${DB}/project`, {
    body: {
      id,
      description: { project_name: name, start_date: new Date().toISOString() },
      modified_timestamp: Date.now(),
    },
  });
  return { id, name };
}

/**
 * Sube una FeatureCollection completa a un dataset.
 *
 * OJO, y está en mayúsculas en la documentación oficial: esto **reemplaza
 * todos los spots del dataset**. No hay forma de añadir sin reenviar todo. Por
 * eso la app solo sube a datasets que acaba de crear, nunca a uno existente.
 */
export async function uploadSpots(datasetId, featureCollection, { onProgress } = {}) {
  const url = `${DB}/datasetspots/${datasetId}`;
  const body = JSON.stringify(featureCollection);
  const intentos = 3;
  /*
   * Reenviar la MISMA colección es seguro: reemplaza el dataset por lo mismo.
   * Un navegador no puede seguir enviando con la pantalla apagada o con otra
   * app delante (iOS suspende la página y corta la petición), así que un corte
   * se reintenta: si la página está oculta, esperando a que vuelva.
   */
  for (let intento = 1; ; intento++) {
    try {
      if (onProgress) onProgress(0);
      const { status } = await xhrPost(url, body, { timeout: 180000, onProgress: onProgress || (() => {}) });
      if (status === 401) throw new Error('StraboSpot rejected the credentials (HTTP 401).');
      if (status < 200 || status >= 300) throw new Error(`StraboSpot returned HTTP ${status} for POST /db/datasetspots/${datasetId}`);
      if (onProgress) onProgress(1);
      return;
    } catch (err) {
      const red = err.name === 'NetworkError' || err.name === 'AbortError';
      if (!red) throw err;
      if (intento >= intentos) {
        const e = new Error(
          err.name === 'AbortError'
            ? 'StraboSpot did not respond in time. Keep FieldDraw open and in front while it uploads.'
            : 'The connection to StraboSpot was lost while uploading. Keep FieldDraw open and in front ' +
              '(switching to another app pauses the upload) and try again.',
        );
        e.network = true;
        throw e;
      }
      await waitUntilVisible();
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

/** Espera a que la página vuelva a estar a la vista (no hace nada si ya lo está). */
function waitUntilVisible() {
  if (typeof document === 'undefined' || document.visibilityState === 'visible') return Promise.resolve();
  return new Promise((resolve) => {
    const listo = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', listo);
      resolve();
    };
    document.addEventListener('visibilitychange', listo);
  });
}

/**
 * Escribe las propiedades del proyecto (descripción, tags, …).
 *
 * OJO: el cuerpo es el proyecto ENTERO, no un parche. Hay que partir del que
 * devuelve `getProject` y modificarlo, porque lo que no se mande se pierde. Es
 * lo mismo que hace la app oficial al sincronizar.
 */
export async function updateProject(project) {
  return request('POST', `${DB}/project`, { body: project });
}

/**
 * Ids al estilo StraboSpot: 14 dígitos, milisegundos por diez más un dígito
 * aleatorio, que es como los genera la app oficial.
 *
 * Con esa fórmula solo caben diez ids por milisegundo, y una subida crea
 * cientos en un bucle apretado: la colisión no es hipotética. El contador
 * monótono garantiza que no se repitan sin salirse del formato — dos spots con
 * el mismo id serían uno solo al llegar.
 */
let lastStraboId = 0;

export function newStraboId() {
  const id = Math.floor((Date.now() + Math.random()) * 10);
  lastStraboId = id > lastStraboId ? id : lastStraboId + 1;
  return lastStraboId;
}
