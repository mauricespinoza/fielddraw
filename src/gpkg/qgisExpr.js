/**
 * Expresiones y filtros de QGIS traducidos a expresiones de MapLibre.
 *
 * QGIS tiene un lenguaje de expresiones entero; aquí se cubre el subconjunto
 * que aparece de verdad en una carta geológica: comparar un campo con un
 * valor, combinarlo con AND/OR/NOT, IN, IS NULL, LIKE, y para rótulos y
 * rotaciones la concatenación, la aritmética simple y unas pocas funciones.
 *
 * Lo que no se entiende devuelve `undefined` —nunca un filtro inventado—, para
 * que quien llama decida: una regla sin filtro, un rótulo que no se pone, y en
 * cualquier caso un aviso legible.
 */

/* ------------------------------------------------------------ tokenizador */

function tokenize(src) {
  const out = [];
  let i = 0;
  const s = String(src);
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      let v = '';
      while (j < s.length) {
        if (s[j] === '"' && s[j + 1] === '"') {
          v += '"';
          j += 2;
        } else if (s[j] === '"') break;
        else v += s[j++];
      }
      if (j >= s.length) return null;
      out.push({ t: 'field', v });
      i = j + 1;
      continue;
    }
    if (ch === "'") {
      let j = i + 1;
      let v = '';
      while (j < s.length) {
        if (s[j] === "'" && s[j + 1] === "'") {
          v += "'";
          j += 2;
        } else if (s[j] === "'") break;
        else if (s[j] === '\\' && j + 1 < s.length) {
          v += s[j + 1];
          j += 2;
        } else v += s[j++];
      }
      if (j >= s.length) return null;
      out.push({ t: 'str', v });
      i = j + 1;
      continue;
    }
    const num = /^\d+(\.\d*)?([eE][+-]?\d+)?|^\.\d+/.exec(s.slice(i));
    if (num) {
      out.push({ t: 'num', v: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    const op = /^(\|\||<>|!=|>=|<=|=|<|>|\+|-|\*|\/|%|\(|\)|,)/.exec(s.slice(i));
    if (op) {
      out.push({ t: 'op', v: op[0] });
      i += op[0].length;
      continue;
    }
    const word = /^[A-Za-z_À-￿][\wÀ-￿]*/.exec(s.slice(i));
    if (word) {
      out.push({ t: 'word', v: word[0] });
      i += word[0].length;
      continue;
    }
    if (ch === '@') {
      // Variables (@map_scale, …): no se pueden evaluar aquí.
      return null;
    }
    return null;
  }
  return out;
}

/* ----------------------------------------------------------------- parser */

/**
 * Árbol: {k:'field',v} {k:'lit',v} {k:'bin',op,a,b} {k:'not',a}
 * {k:'in',a,list,neg} {k:'isnull',a,neg} {k:'like',a,pat,ci,neg} {k:'call',fn,args}
 */
function parse(src) {
  const toks = tokenize(src);
  if (!toks || !toks.length) return null;
  let p = 0;
  const peek = () => toks[p];
  const isWord = (w) => peek() && peek().t === 'word' && peek().v.toUpperCase() === w;
  const isOp = (o) => peek() && peek().t === 'op' && peek().v === o;
  const fail = () => {
    throw new Error('unsupported');
  };

  function orExpr() {
    let a = andExpr();
    while (isWord('OR')) {
      p++;
      a = { k: 'bin', op: 'or', a, b: andExpr() };
    }
    return a;
  }
  function andExpr() {
    let a = notExpr();
    while (isWord('AND')) {
      p++;
      a = { k: 'bin', op: 'and', a, b: notExpr() };
    }
    return a;
  }
  function notExpr() {
    if (isWord('NOT')) {
      p++;
      return { k: 'not', a: notExpr() };
    }
    return cmpExpr();
  }
  function cmpExpr() {
    const a = addExpr();
    const t = peek();
    if (!t) return a;
    if (t.t === 'op' && ['=', '<>', '!=', '<', '>', '<=', '>='].includes(t.v)) {
      p++;
      return { k: 'bin', op: t.v === '!=' ? '<>' : t.v, a, b: addExpr() };
    }
    let neg = false;
    if (isWord('IS')) {
      p++;
      if (isWord('NOT')) {
        p++;
        neg = true;
      }
      if (isWord('NULL')) {
        p++;
        return { k: 'isnull', a, neg };
      }
      // `a IS b` con b no nulo equivale a `=`.
      return { k: 'bin', op: neg ? '<>' : '=', a, b: addExpr() };
    }
    if (isWord('NOT')) {
      const save = p;
      p++;
      if (isWord('IN') || isWord('LIKE') || isWord('ILIKE')) neg = true;
      else {
        p = save;
        return a;
      }
    }
    if (isWord('IN')) {
      p++;
      if (!isOp('(')) fail();
      p++;
      const list = [];
      if (!isOp(')')) {
        list.push(addExpr());
        while (isOp(',')) {
          p++;
          list.push(addExpr());
        }
      }
      if (!isOp(')')) fail();
      p++;
      return { k: 'in', a, list, neg };
    }
    if (isWord('LIKE') || isWord('ILIKE')) {
      const ci = peek().v.toUpperCase() === 'ILIKE';
      p++;
      const pat = addExpr();
      return { k: 'like', a, pat, ci, neg };
    }
    return a;
  }
  function addExpr() {
    let a = mulExpr();
    while (isOp('+') || isOp('-') || isOp('||')) {
      const op = peek().v;
      p++;
      a = { k: 'bin', op, a, b: mulExpr() };
    }
    return a;
  }
  function mulExpr() {
    let a = unary();
    while (isOp('*') || isOp('/') || isOp('%')) {
      const op = peek().v;
      p++;
      a = { k: 'bin', op, a, b: unary() };
    }
    return a;
  }
  function unary() {
    if (isOp('-')) {
      p++;
      const a = unary();
      if (a.k === 'lit' && typeof a.v === 'number') return { k: 'lit', v: -a.v };
      return { k: 'bin', op: '-', a: { k: 'lit', v: 0 }, b: a };
    }
    if (isOp('+')) {
      p++;
      return unary();
    }
    return primary();
  }
  function primary() {
    const t = peek();
    if (!t) fail();
    if (t.t === 'op' && t.v === '(') {
      p++;
      const e = orExpr();
      if (!isOp(')')) fail();
      p++;
      return e;
    }
    if (t.t === 'field') {
      p++;
      return { k: 'field', v: t.v };
    }
    if (t.t === 'str' || t.t === 'num') {
      p++;
      return { k: 'lit', v: t.v };
    }
    if (t.t === 'word') {
      p++;
      const up = t.v.toUpperCase();
      if (up === 'NULL') return { k: 'lit', v: null };
      if (up === 'TRUE') return { k: 'lit', v: true };
      if (up === 'FALSE') return { k: 'lit', v: false };
      if (isOp('(')) {
        p++;
        const args = [];
        if (!isOp(')')) {
          args.push(orExpr());
          while (isOp(',')) {
            p++;
            args.push(orExpr());
          }
        }
        if (!isOp(')')) fail();
        p++;
        return { k: 'call', fn: t.v.toLowerCase(), args };
      }
      // Un nombre de campo sin comillas.
      return { k: 'field', v: t.v };
    }
    fail();
    return null;
  }

  try {
    const tree = orExpr();
    if (p !== toks.length) return null;
    return tree;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------- traducción */

const U = Symbol('unsupported');

/** Valor de un campo tal como llega en el GeoJSON. */
const getField = (name) => ['get', name];

function toValue(n) {
  switch (n.k) {
    case 'field':
      return getField(n.v);
    case 'lit':
      return n.v === null ? null : n.v;
    case 'bin': {
      if (n.op === '||') {
        const a = toValue(n.a);
        const b = toValue(n.b);
        if (a === U || b === U) return U;
        return ['concat', asText(a), asText(b)];
      }
      if (['+', '-', '*', '/', '%'].includes(n.op)) {
        const a = toValue(n.a);
        const b = toValue(n.b);
        if (a === U || b === U) return U;
        // En QGIS `'a' + 'b'` concatena; con números suma.
        if (n.op === '+' && (isText(n.a) || isText(n.b))) return ['concat', asText(a), asText(b)];
        return [n.op, asNumber(a), asNumber(b)];
      }
      return toBool(n);
    }
    case 'call':
      return callValue(n);
    default:
      return toBool(n);
  }
}

const isText = (n) => n.k === 'lit' && typeof n.v === 'string';
const asText = (v) => (typeof v === 'string' ? v : ['to-string', ['coalesce', v, '']]);
const asNumber = (v) => (typeof v === 'number' ? v : ['to-number', v, 0]);

function callValue(n) {
  const args = n.args.map(toValue);
  if (args.some((a) => a === U)) return U;
  switch (n.fn) {
    case 'concat':
      return args.length ? ['concat', ...args.map(asText)] : '';
    case 'to_string':
    case 'tostring':
    case 'to_str':
      return asText(args[0]);
    case 'to_int':
    case 'toint':
      return ['round', asNumber(args[0])];
    case 'to_real':
    case 'toreal':
      return asNumber(args[0]);
    case 'round':
      if (args.length < 2) return ['round', asNumber(args[0])];
      if (typeof args[1] === 'number') {
        const f = 10 ** args[1];
        return ['/', ['round', ['*', asNumber(args[0]), f]], f];
      }
      return U;
    case 'floor':
      return ['floor', asNumber(args[0])];
    case 'ceil':
      return ['ceil', asNumber(args[0])];
    case 'abs':
      return ['abs', asNumber(args[0])];
    case 'upper':
      return ['upcase', asText(args[0])];
    case 'lower':
      return ['downcase', asText(args[0])];
    case 'coalesce':
      return args.length ? ['coalesce', ...args] : null;
    case 'trim':
      return args[0];
    default:
      return U;
  }
}

/** Una comparación con NULL nunca es verdadera en QGIS (lógica de tres valores). */
function compare(op, a, b) {
  const mlOp = op === '=' ? '==' : op === '<>' ? '!=' : op;
  if (b === null || a === null) {
    // `campo = NULL` no hace match con nada en QGIS; se respeta.
    return false;
  }
  if (mlOp === '==' || mlOp === '!=') {
    // Los valores de un GeoPackage llegan con su tipo (número, texto), pero
    // QGIS compara '1' = 1 como iguales. Se compara como texto cuando uno de
    // los lados es literal de texto o número, que es el caso de los filtros.
    if (typeof b === 'string' || typeof b === 'number') {
      const eq = ['==', ['to-string', a], String(b)];
      return mlOp === '==' ? eq : ['all', ['!=', a, null], ['!', eq]];
    }
    if (typeof a === 'string' || typeof a === 'number') {
      const eq = ['==', ['to-string', b], String(a)];
      return mlOp === '==' ? eq : ['all', ['!=', b, null], ['!', eq]];
    }
    return [mlOp, a, b];
  }
  // Orden: numérico si alguno de los lados es número.
  if (typeof b === 'number' || typeof a === 'number') {
    return ['all', ['!=', a, null], ['!=', b, null], [mlOp, asNumber(a), asNumber(b)]];
  }
  if (typeof b === 'string' || typeof a === 'string') {
    return [mlOp, asText(a), asText(b)];
  }
  return [mlOp, asNumber(a), asNumber(b)];
}

function likeToExpr(a, pat, ci) {
  if (typeof pat !== 'string') return U;
  let text = asText(a);
  let p = pat;
  if (ci) {
    text = ['downcase', text];
    p = p.toLowerCase();
  }
  // Solo % al principio y/o al final, y sin _ : es lo que se usa en la práctica.
  const core = p.replace(/^%/, '').replace(/%$/, '');
  if (core.includes('%') || core.includes('_')) return U;
  const starts = !p.startsWith('%');
  const ends = !p.endsWith('%');
  if (starts && ends) return ['==', text, core];
  if (starts) return ['==', ['index-of', core, text], 0];
  if (ends) {
    return ['all', ['>=', ['length', text], core.length], ['==', ['slice', text, ['-', ['length', text], core.length]], core]];
  }
  return ['in', core, text];
}

function toBool(n) {
  switch (n.k) {
    case 'bin': {
      if (n.op === 'and' || n.op === 'or') {
        const a = toBool(n.a);
        const b = toBool(n.b);
        if (a === U || b === U) return U;
        return [n.op === 'and' ? 'all' : 'any', a, b];
      }
      if (['=', '<>', '<', '>', '<=', '>='].includes(n.op)) {
        const a = toValue(n.a);
        const b = toValue(n.b);
        if (a === U || b === U) return U;
        return compare(n.op, a, b);
      }
      return truthy(toValue(n));
    }
    case 'not': {
      const a = toBool(n.a);
      return a === U ? U : ['!', a];
    }
    case 'isnull': {
      const a = toValue(n.a);
      if (a === U) return U;
      return n.neg ? ['!=', a, null] : ['==', a, null];
    }
    case 'in': {
      const a = toValue(n.a);
      const list = n.list.map(toValue);
      if (a === U || list.some((v) => v === U || (v !== null && typeof v === 'object'))) return U;
      const vals = list.filter((v) => v !== null).map(String);
      const expr = ['in', ['to-string', a], ['literal', vals]];
      return n.neg ? ['all', ['!=', a, null], ['!', expr]] : expr;
    }
    case 'like': {
      const a = toValue(n.a);
      const pat = toValue(n.pat);
      if (a === U || pat === U) return U;
      const e = likeToExpr(a, pat, n.ci);
      if (e === U) return U;
      return n.neg ? ['!', e] : e;
    }
    case 'lit':
      return n.v ? true : false;
    default:
      return truthy(toValue(n));
  }
}

function truthy(v) {
  if (v === U) return U;
  if (v === null) return false;
  if (typeof v !== 'object') return !!v;
  return ['all', ['!=', v, null], ['!=', ['to-string', v], ''], ['!=', ['to-string', v], '0'], ['!=', ['to-string', v], 'false']];
}

/* ---------------------------------------------------------------- público */

/**
 * Filtro de una regla de QGIS → filtro de MapLibre.
 * @returns {Array|boolean|null|undefined} null = sin filtro (vacío o ELSE),
 *   undefined = no se pudo traducir.
 */
export function parseQgisFilter(expr) {
  if (expr == null) return null;
  const text = String(expr).trim();
  if (!text || text.toUpperCase() === 'ELSE') return null;
  const tree = parse(text);
  if (!tree) return undefined;
  const out = toBool(tree);
  return out === U ? undefined : out;
}

/**
 * Expresión de VALOR (rótulos, rotaciones) → MapLibre. `undefined` si no.
 */
export function qgisValueExpr(expr) {
  if (expr == null) return undefined;
  const text = String(expr).trim();
  if (!text) return undefined;
  const tree = parse(text);
  if (!tree) return undefined;
  const out = toValue(tree);
  return out === U ? undefined : out;
}

/** ¿La expresión es solo un nombre de campo? Devuelve el nombre o null. */
export function plainField(expr) {
  const tree = parse(String(expr || '').trim());
  return tree && tree.k === 'field' ? tree.v : null;
}
