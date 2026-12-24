/**
 * Dibuja en un lienzo los marcadores y tramas de QGIS que MapLibre no sabe
 * pintar solo: formas de marcador (triángulo, estrella, cruz…), los dientes
 * de una falla inversa, un SVG incrustado, un rayado a 45°.
 *
 * Cada imagen se nombra por el hash de su descripción (`qg-…`), así que dos
 * capas con el mismo símbolo comparten imagen, y se dibuja a pedido: MapLibre
 * avisa con `styleimagemissing` justo antes de usar una que falta y lo que se
 * añade en ese momento sale en el mismo frame.
 */

const DPR = 2;

/* ------------------------------------------------------------ registro */

const defs = new Map();

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/** Nombre estable de la imagen de un marcador; lo registra para dibujarlo luego. */
export function markerImageName(marker, { lineFrame = false } = {}) {
  const key = JSON.stringify({ p: marker.parts, l: lineFrame });
  const name = `qg-m-${hash(key)}`;
  if (!defs.has(name)) defs.set(name, { kind: 'marker', marker, lineFrame });
  return name;
}

/** Nombre estable de una trama de relleno. */
export function patternImageName(pattern) {
  const name = `qg-p-${hash(JSON.stringify(pattern))}`;
  if (!defs.has(name)) defs.set(name, { kind: 'pattern', pattern });
  return name;
}

/* ------------------------------------------------------------- lienzos */

function makeCanvas(w, h) {
  const W = Math.max(1, Math.ceil(w * DPR));
  const H = Math.max(1, Math.ceil(h * DPR));
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(W, H);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return c;
}

function rgba(c, extraAlpha = 1) {
  if (!c) return null;
  const m = /^#([0-9a-f]{6})$/i.exec(c.color || '');
  const n = m ? parseInt(m[1], 16) : 0;
  const a = Math.max(0, Math.min(1, (c.opacity ?? 1) * extraAlpha));
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* -------------------------------------------------------------- formas */

const SQ3 = Math.sqrt(3) / 2;

function regular(n, r = 1, start = -90) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = ((start + (360 / n) * i) * Math.PI) / 180;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

function star(points, inner) {
  const out = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : 1;
    const a = ((-90 + (180 / points) * i) * Math.PI) / 180;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/**
 * Las formas de `QgsSimpleMarkerSymbolLayer`, en un cuadrado [-1,1] con la y
 * hacia abajo (Qt). Polígono = se rellena; `lines` = solo trazo.
 */
const SHAPES = {
  square: { poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]] },
  rectangle: { poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]] },
  diamond: { poly: [[-1, 0], [0, 1], [1, 0], [0, -1]] },
  pentagon: { poly: regular(5) },
  hexagon: { poly: regular(6) },
  octagon: { poly: regular(8, 1, -67.5) },
  decagon: { poly: regular(10, 1, -72) },
  square_with_corners: { poly: regular(8, 1, -67.5) },
  triangle: { poly: [[-1, 1], [1, 1], [0, -1]] },
  equilateral_triangle: { poly: [[-SQ3, 0.5], [SQ3, 0.5], [0, -1]] },
  left_half_triangle: { poly: [[0, 1], [1, 1], [0, -1]] },
  right_half_triangle: { poly: [[-1, 1], [0, 1], [0, -1]] },
  star: { poly: star(5, 0.3819) },
  star_diamond: { poly: star(4, 0.3) },
  heart: { poly: [[0, 1], [-1, -0.1], [-0.75, -0.75], [-0.3, -0.85], [0, -0.45], [0.3, -0.85], [0.75, -0.75], [1, -0.1]] },
  arrow: { poly: [[0, -1], [0.5, -0.5], [0.25, -0.5], [0.25, 1], [-0.25, 1], [-0.25, -0.5], [-0.5, -0.5]] },
  filled_arrowhead: { poly: [[0, 0], [-1, 1], [-1, -1]] },
  cross_fill: {
    poly: [[-1, -0.2], [-0.2, -0.2], [-0.2, -1], [0.2, -1], [0.2, -0.2], [1, -0.2], [1, 0.2], [0.2, 0.2], [0.2, 1], [-0.2, 1], [-0.2, 0.2], [-1, 0.2]],
  },
  trapezoid: { poly: [[-1, 1], [1, 1], [0.5, -1], [-0.5, -1]] },
  parallelogram_right: { poly: [[-1, 1], [0.5, 1], [1, -1], [-0.5, -1]] },
  parallelogram_left: { poly: [[-0.5, 1], [1, 1], [0.5, -1], [-1, -1]] },
  shield: { poly: [[-1, -1], [1, -1], [1, 0.2], [0, 1], [-1, 0.2]] },
  half_square: { poly: [[-1, -1], [0, -1], [0, 1], [-1, 1]] },
  diagonal_half_square: { poly: [[-1, -1], [1, 1], [-1, 1]] },
  cross: { lines: [[[-1, 0], [1, 0]], [[0, -1], [0, 1]]] },
  cross2: { lines: [[[-1, -1], [1, 1]], [[-1, 1], [1, -1]]] },
  x: { lines: [[[-1, -1], [1, 1]], [[-1, 1], [1, -1]]] },
  line: { lines: [[[0, -1], [0, 1]]] },
  arrowhead: { lines: [[[-1, -1], [0, 0], [-1, 1]]] },
  asterisk_fill: { lines: [[[-1, 0], [1, 0]], [[-0.5, -SQ3], [0.5, SQ3]], [[-0.5, SQ3], [0.5, -SQ3]]] },
};

function drawShape(ctx, part, r) {
  const shape = part.shape || 'circle';
  const fill = rgba(part.fill);
  const stroke = part.stroke ? rgba(part.stroke) : null;
  const sw = part.stroke ? part.stroke.width : 0;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
  if (shape === 'circle' || shape === 'ellipse' || !SHAPES[shape] && !/circle|arc/.test(shape)) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (/semi_circle/.test(shape)) {
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, 0);
    ctx.closePath();
  } else if (/third_circle/.test(shape)) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, Math.PI / 2, Math.PI * (7 / 6));
    ctx.closePath();
  } else if (/quarter_circle/.test(shape)) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, Math.PI, Math.PI * 1.5);
    ctx.closePath();
  } else if (/half_arc|third_arc|quarter_arc/.test(shape)) {
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, 0);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = sw;
      ctx.stroke();
    }
    return;
  } else {
    const def = SHAPES[shape];
    if (def.lines) {
      // Las formas de solo trazo se dibujan con el color del contorno, como en
      // QGIS; sin contorno, con el del relleno.
      ctx.strokeStyle = stroke || fill || 'rgba(0,0,0,1)';
      ctx.lineWidth = Math.max(1, sw || 1);
      ctx.lineCap = 'butt';
      ctx.beginPath();
      for (const seg of def.lines) {
        seg.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
      }
      ctx.stroke();
      return;
    }
    ctx.beginPath();
    def.poly.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
    ctx.closePath();
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = sw;
    ctx.stroke();
  }
}

/**
 * Reemplazo de un SVG que no vino en el archivo. No es el símbolo original,
 * pero se lee como lo que era: una T de rumbo y manteo (rumbo N–S, el manteo
 * hacia el E, que es lo que se espera de un SVG que se rota por el rumbo), una
 * flecha, un par de medias flechas de falla de rumbo, o un punto.
 */
function drawSubstitute(ctx, part, r) {
  const color = rgba(part.fill || part.stroke || { color: '#1f2937', opacity: 1 });
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'butt';
  const w = Math.max(1.2, r * 0.16);
  ctx.lineWidth = w;
  switch (part.hint) {
    case 'strike-dip':
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.5, 0);
      ctx.stroke();
      break;
    case 'strike-vertical':
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.moveTo(-r * 0.4, 0);
      ctx.lineTo(r * 0.4, 0);
      ctx.stroke();
      break;
    case 'horizontal':
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
      ctx.moveTo(-r * 0.7, 0);
      ctx.lineTo(r * 0.7, 0);
      ctx.moveTo(0, -r * 0.7);
      ctx.lineTo(0, r * 0.7);
      ctx.stroke();
      break;
    case 'arrow':
      ctx.beginPath();
      ctx.moveTo(0, r);
      ctx.lineTo(0, -r * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.35, -r * 0.35);
      ctx.lineTo(-r * 0.35, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      break;
    case 'dextral':
    case 'sinistral': {
      // Dos medias flechas paralelas a la traza, una a cada lado.
      const s = part.hint === 'dextral' ? 1 : -1;
      const half = (y, dir) => {
        ctx.beginPath();
        ctx.moveTo(-r * 0.8 * dir, y);
        ctx.lineTo(r * 0.8 * dir, y);
        ctx.lineTo(r * 0.35 * dir, y - Math.sign(y) * r * 0.35);
        ctx.stroke();
      };
      half(-r * 0.45, s);
      half(r * 0.45, -s);
      break;
    }
    default:
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
  }
}

function svgDataUrl(part) {
  if (!part.image) return null;
  if (part.image.kind === 'raster') return `data:image/png;base64,${part.image.data}`;
  let svg;
  try {
    svg = atob(part.image.data);
  } catch {
    return null;
  }
  // Los parámetros de los SVG de QGIS: param(fill), param(outline)…
  const fill = part.fill ? part.fill.color : '#000000';
  const stroke = part.stroke ? part.stroke.color : '#000000';
  svg = svg
    .replace(/param\(fill\)(\s*[^"']*)?/g, fill)
    .replace(/param\(fill-opacity\)(\s*[^"']*)?/g, String(part.fill ? part.fill.opacity : 1))
    .replace(/param\(outline\)(\s*[^"']*)?/g, stroke)
    .replace(/param\(outline-opacity\)(\s*[^"']*)?/g, String(part.stroke ? part.stroke.opacity : 1))
    .replace(/param\(outline-width\)(\s*[^"']*)?/g, String(part.stroke ? part.stroke.width / 3.78 : 0.2));
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const imageCache = new Map();
function loadImage(url) {
  if (!imageCache.has(url)) {
    imageCache.set(
      url,
      new Promise((resolve) => {
        if (typeof Image === 'undefined') return resolve(null);
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      }),
    );
  }
  return imageCache.get(url);
}

/* ------------------------------------------------------------ marcador */

/** Medio lado del cuadro que contiene la parte, contando el desplazamiento. */
function extentOf(part) {
  const r = part.size / 2 + (part.stroke ? part.stroke.width : 0) + 1;
  const ox = Math.abs(part.offset ? part.offset[0] : 0);
  const oy = Math.abs(part.offset ? part.offset[1] : 0);
  // El ancla corre la forma medio tamaño hacia un lado.
  const ax = part.anchor && part.anchor[0] !== 1 ? part.size / 2 : 0;
  const ay = part.anchor && part.anchor[1] !== 1 ? part.size / 2 : 0;
  return Math.hypot(ox + ax, oy + ay) + r * (part.shape === 'square' || part.image ? Math.SQRT2 : 1);
}

function placePart(ctx, part) {
  // QGIS rota el desplazamiento junto con el marcador.
  const a = ((part.angle || 0) * Math.PI) / 180;
  const [ox, oy] = part.offset || [0, 0];
  const rx = ox * Math.cos(a) - oy * Math.sin(a);
  const ry = ox * Math.sin(a) + oy * Math.cos(a);
  ctx.translate(rx, ry);
  ctx.rotate(a);
  const ax = part.anchor ? (1 - part.anchor[0]) * (part.size / 2) : 0;
  const ay = part.anchor ? (1 - part.anchor[1]) * (part.size / 2) : 0;
  ctx.translate(ax, ay);
}

/**
 * Dibuja un marcador completo. Con imágenes incrustadas devuelve además una
 * promesa con el dibujo definitivo, del mismo tamaño, para `updateImage`.
 */
function drawMarker(marker) {
  const half = Math.max(2, ...marker.parts.map(extentOf));
  const size = Math.ceil(half * 2);
  const paint = (images) => {
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.scale(DPR, DPR);
    ctx.translate(size / 2, size / 2);
    marker.parts.forEach((part, i) => {
      ctx.save();
      placePart(ctx, part);
      const r = part.size / 2;
      if (part.char) {
        ctx.fillStyle = rgba(part.fill) || '#000';
        ctx.font = `${part.size}px "${part.font}", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(part.char, 0, 0);
      } else if (part.image || part.file != null || part.url) {
        const img = images && images[i];
        if (img) {
          const ratio = img.width && img.height ? img.height / img.width : 1;
          ctx.drawImage(img, -r, -r * ratio, part.size, part.size * ratio);
        } else drawSubstitute(ctx, part, r);
      } else {
        drawShape(ctx, part, r);
      }
      ctx.restore();
    });
    return toImage(canvas);
  };
  const urls = marker.parts.map((p) => svgDataUrl(p));
  const first = paint(null);
  if (!urls.some(Boolean)) return { image: first };
  const later = Promise.all(urls.map((u) => (u ? loadImage(u) : null))).then((imgs) =>
    imgs.some(Boolean) ? paint(imgs) : null,
  );
  return { image: first, later };
}

function toImage(canvas) {
  const ctx = canvas.getContext('2d');
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data: data.data };
}

/* --------------------------------------------------------------- tramas */

function drawPattern(p) {
  if (p.kind === 'points') {
    const W = Math.max(4, p.dx);
    const H = Math.max(4, p.dy);
    const canvas = makeCanvas(W, H);
    const ctx = canvas.getContext('2d');
    ctx.scale(DPR, DPR);
    const m = drawMarker(p.marker).image;
    // El marcador al centro de la celda; lo que sobresale se repite en el borde.
    const tmp = makeCanvas(m.width / DPR, m.height / DPR);
    tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(m.data), m.width, m.height), 0, 0);
    for (const [dx, dy] of [[0, 0], [-W, 0], [W, 0], [0, -H], [0, H]]) {
      ctx.drawImage(tmp, W / 2 - m.width / DPR / 2 + dx, H / 2 - m.height / DPR / 2 + dy, m.width / DPR, m.height / DPR);
    }
    return toImage(canvas);
  }

  let angle = 0;
  let spacing = 8;
  let width = 1;
  let color = p.color;
  let cross = false;
  if (p.kind === 'hatch') {
    angle = (((p.angle % 180) + 180) % 180);
    spacing = p.spacing;
    width = p.width;
  } else {
    // Brochas de Qt: rayas finas cada 8 px.
    const brush = {
      horizontal: [0, false],
      vertical: [90, false],
      cross: [0, true],
      f_diagonal: [45, false],
      b_diagonal: [135, false],
      diagonal_x: [45, true],
    }[p.style];
    if (!brush) {
      // dense1..7: un punteado de densidad variable.
      const level = Number(String(p.style).replace('dense', '')) || 4;
      const cell = Math.max(2, 1 + level);
      const canvas = makeCanvas(cell, cell);
      const ctx = canvas.getContext('2d');
      ctx.scale(DPR, DPR);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      if (level <= 3) ctx.fillRect(cell / 2, cell / 2, cell / 2, cell / 2);
      return toImage(canvas);
    }
    [angle, cross] = brush;
  }
  // Una celda que se repite sin costuras: para un ángulo θ las rayas vuelven
  // a coincidir cada spacing/|sen θ| en x y spacing/|cos θ| en y. Cerca de
  // la horizontal o la vertical eso se dispara, y ahí se usa la celda recta.
  const rad = (angle * Math.PI) / 180;
  let s = Math.abs(Math.sin(rad));
  let c = Math.abs(Math.cos(rad));
  if (s < 0.17) {
    angle = 0;
    s = 0;
    c = 1;
  } else if (c < 0.17) {
    angle = 90;
    s = 1;
    c = 0;
  }
  const W = s === 0 ? spacing : Math.min(256, spacing / s);
  const H = c === 0 ? spacing : Math.min(256, spacing / c);
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.scale(DPR, DPR);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  const lines = (deg) => {
    // QGIS mide el ángulo contra reloj; en el lienzo la y va hacia abajo.
    const r = (deg * Math.PI) / 180;
    const dx = Math.cos(r);
    const dy = -Math.sin(r);
    const nx = -dy;
    const ny = dx;
    const L = W + H;
    ctx.beginPath();
    for (let k = -4; k <= 4 + Math.ceil(L / spacing); k++) {
      const cx = nx * k * spacing;
      const cy = ny * k * spacing;
      for (const [ox, oy] of [[0, 0], [W, 0], [0, H], [W, H]]) {
        ctx.moveTo(ox + cx - dx * L * 2, oy + cy - dy * L * 2);
        ctx.lineTo(ox + cx + dx * L * 2, oy + cy + dy * L * 2);
      }
    }
    ctx.stroke();
  };
  lines(angle);
  if (cross) lines(angle + 90);
  return toImage(canvas);
}

/* -------------------------------------------------------------- MapLibre */

const wired = new WeakSet();

/** Instala en el mapa el dibujo a pedido de las imágenes `qg-…`. */
export function installQgisImages(map) {
  if (wired.has(map)) return;
  wired.add(map);
  map.on('styleimagemissing', (e) => {
    const name = e && e.id;
    if (typeof name !== 'string' || !name.startsWith('qg-') || map.hasImage(name)) return;
    const def = defs.get(name);
    if (!def) return;
    try {
      if (def.kind === 'pattern') {
        map.addImage(name, drawPattern(def.pattern), { pixelRatio: DPR });
        return;
      }
      const { image, later } = drawMarker(def.marker);
      map.addImage(name, image, { pixelRatio: DPR });
      if (later) {
        later.then((img) => {
          if (img && map.hasImage(name)) map.updateImage(name, img);
        });
      }
    } catch (err) {
      console.warn('[fielddraw] could not draw QGIS symbol', name, err);
    }
  });
}

export const __test = { drawPattern, drawMarker, SHAPES };
