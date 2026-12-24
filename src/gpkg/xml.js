/**
 * Un lector de XML mínimo, sin DOM.
 *
 * Existe por dos razones. La primera, las pruebas: el QML de QGIS se leía con
 * `DOMParser`, que no hay en Node, así que la parte más delicada del
 * importador —traducir la simbología— solo se podía probar abriendo una
 * página en el navegador. La segunda, que un proyecto de QGIS (.qgs) puede
 * pesar decenas de MB y recorrerlo con `querySelectorAll` desde la raíz era
 * lento y, peor, ambiguo: los símbolos de los perfiles de elevación
 * (`profileLineSymbol`, …) también son `<symbol>` y se colaban como si fueran
 * del renderer.
 *
 * Cubre lo que QGIS escribe: etiquetas, atributos con comillas simples o
 * dobles, texto, entidades (con y sin código numérico), CDATA, comentarios,
 * DOCTYPE e instrucciones de proceso. No valida: un documento roto lanza.
 *
 * Cada nodo es `{ name, attrs, children, text }`.
 */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeEntities(s) {
  if (s.indexOf('&') < 0) return s;
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e] ?? m;
  });
}

const ATTR_RE = /([^\s=/>]+)\s*=\s*("([^"]*)"|'([^']*)')/g;

function parseAttrs(src) {
  const attrs = {};
  ATTR_RE.lastIndex = 0;
  let m;
  while ((m = ATTR_RE.exec(src))) attrs[m[1]] = decodeEntities(m[3] ?? m[4] ?? '');
  return attrs;
}

/** @returns {{name:string, attrs:object, children:object[], text:string}} la raíz */
export function parseXml(text) {
  const src = String(text);
  const root = { name: '#document', attrs: {}, children: [], text: '' };
  const stack = [root];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt < 0) {
      appendText(stack[stack.length - 1], src.slice(i));
      break;
    }
    if (lt > i) appendText(stack[stack.length - 1], src.slice(i, lt));
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4);
      if (end < 0) throw new Error('XML: comment not closed');
      i = end + 3;
    } else if (src.startsWith('<![CDATA[', lt)) {
      const end = src.indexOf(']]>', lt + 9);
      if (end < 0) throw new Error('XML: CDATA not closed');
      stack[stack.length - 1].text += src.slice(lt + 9, end);
      i = end + 3;
    } else if (src.startsWith('<?', lt)) {
      const end = src.indexOf('?>', lt + 2);
      if (end < 0) throw new Error('XML: processing instruction not closed');
      i = end + 2;
    } else if (src.startsWith('<!', lt)) {
      // DOCTYPE, quizá con un subconjunto interno entre corchetes.
      let j = lt + 2;
      let depth = 0;
      while (j < n) {
        const ch = src[j];
        if (ch === '[') depth++;
        else if (ch === ']') depth--;
        else if (ch === '>' && depth <= 0) break;
        j++;
      }
      i = j + 1;
    } else if (src[lt + 1] === '/') {
      const end = src.indexOf('>', lt);
      if (end < 0) throw new Error('XML: closing tag not finished');
      const name = src.slice(lt + 2, end).trim();
      const top = stack.pop();
      if (!top || top.name !== name) throw new Error(`XML: </${name}> does not close <${top && top.name}>`);
      i = end + 1;
    } else {
      // Fin de la etiqueta: el primer '>' fuera de comillas.
      let j = lt + 1;
      let quote = null;
      while (j < n) {
        const ch = src[j];
        if (quote) {
          if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '>') break;
        j++;
      }
      if (j >= n) throw new Error('XML: tag not finished');
      let body = src.slice(lt + 1, j);
      const selfClosing = body.endsWith('/');
      if (selfClosing) body = body.slice(0, -1);
      const sp = body.search(/\s/);
      const name = sp < 0 ? body : body.slice(0, sp);
      const node = { name, attrs: sp < 0 ? {} : parseAttrs(body.slice(sp)), children: [], text: '' };
      stack[stack.length - 1].children.push(node);
      if (!selfClosing) stack.push(node);
      i = j + 1;
    }
  }
  if (stack.length !== 1) throw new Error(`XML: <${stack[stack.length - 1].name}> not closed`);
  return root;
}

function appendText(node, raw) {
  if (node === undefined) return;
  // El espacio entre etiquetas no es texto de nadie.
  if (!raw.trim() && node.children.length) return;
  node.text += decodeEntities(raw);
}

/* ------------------------------------------------------------- recorrido */

/** Primer hijo DIRECTO con ese nombre. */
export const child = (node, name) => (node ? node.children.find((c) => c.name === name) || null : null);

/** Hijos directos con ese nombre. */
export const kids = (node, name) => (node ? node.children.filter((c) => c.name === name) : []);

/** Camino de hijos directos: `path(n, 'renderer-v2', 'symbols')`. */
export function path(node, ...names) {
  let cur = node;
  for (const nm of names) {
    cur = child(cur, nm);
    if (!cur) return null;
  }
  return cur;
}

/** Primer descendiente (en profundidad) con ese nombre. */
export function find(node, name) {
  if (!node) return null;
  for (const c of node.children) {
    if (c.name === name) return c;
    const r = find(c, name);
    if (r) return r;
  }
  return null;
}

/** Todos los descendientes con ese nombre. */
export function findAll(node, name, out = []) {
  if (!node) return out;
  for (const c of node.children) {
    if (c.name === name) out.push(c);
    findAll(c, name, out);
  }
  return out;
}

/** Texto de un hijo directo, recortado; '' si no está. */
export const textOf = (node, name) => {
  const c = child(node, name);
  return c ? c.text.trim() : '';
};

/**
 * Lee un `<Option type="Map">` de QGIS como objeto plano (anidado si hace falta).
 * Las listas (`type="List"`) vuelven como arrays.
 */
export function readOption(opt) {
  if (!opt) return null;
  const type = opt.attrs.type;
  if (type === 'Map') {
    const out = {};
    for (const c of opt.children) {
      if (c.name !== 'Option') continue;
      const k = c.attrs.name;
      if (k == null) continue;
      out[k] = c.children.length || c.attrs.type === 'Map' || c.attrs.type === 'List' ? readOption(c) : c.attrs.value ?? '';
    }
    return out;
  }
  if (type === 'List' || type === 'StringList') {
    return opt.children.filter((c) => c.name === 'Option').map((c) => (c.children.length ? readOption(c) : c.attrs.value ?? ''));
  }
  if (!opt.attrs.type && opt.children.length) {
    // `<Option name="properties">` sin tipo pero con hijos: es un mapa.
    const out = {};
    for (const c of opt.children) if (c.name === 'Option' && c.attrs.name != null) out[c.attrs.name] = readOption(c);
    return out;
  }
  return opt.attrs.value ?? '';
}
