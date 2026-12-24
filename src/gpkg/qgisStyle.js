import { child, find, kids, parseXml, path, readOption, textOf } from './xml.js';
import { parseQgisFilter, plainField, qgisValueExpr } from './qgisExpr.js';

/**
 * LECTURA DE LA SIMBOLOGÍA DE QGIS
 *
 * Convierte el estilo de una capa —el QML que QGIS guarda en `layer_styles`, o
 * el `<maplayer>` de un proyecto .qgs— en una descripción neutra que
 * `importedStyle.js` traduce después a capas de MapLibre.
 *
 * La regla de oro es la fidelidad: lo que se ve en QGIS es lo que se tiene que
 * ver aquí. De ahí que se lea TODA la pila de capas de cada símbolo (un
 * contacto con dientes de falla inversa son dos capas: la línea y los
 * triángulos a intervalos), la opacidad del símbolo y de la capa, las formas
 * de los marcadores, los rellenos rayados, la rotación por campo, los rótulos
 * y la visibilidad por escala. Lo que no se puede reproducir se aproxima, y
 * se dice: cada aproximación deja un aviso.
 *
 * Formato de salida (versión 2):
 *
 *   {
 *     version: 2, rendererType, opacity,
 *     scale: { min, max } | null      // denominadores; ver `scaleRange`
 *     rules: [{ filter, label, scale, symbol: { type, layers: [...] } }],
 *     labels: [{ filter, text, field, size, color, opacity, halo, placement, scale }],
 *     warnings: [string],
 *   }
 *
 * Capas de símbolo (`layers`), de abajo hacia arriba:
 *   { t: 'fill',    color, opacity }
 *   { t: 'pattern', pattern, opacity }                // rayado, trama de puntos
 *   { t: 'line',    color, opacity, width, dash, cap, join, offset }
 *   { t: 'markers', placement, interval, marker }     // marcadores a lo largo
 *   { t: 'marker',  marker }                          // punto (o centroide)
 *
 * Un ancho es un número en píxeles CSS, o `{ m: metros }` si en QGIS iba en
 * unidades de mapa (crece al acercarse).
 */

/** QGIS mide en milímetros; en pantalla se asume 96 dpi. */
export const MM_TO_PX = 96 / 25.4;

/* ================================================================ colores */

/**
 * QGIS escribe el color como "r,g,b,a" y, desde 3.30, añade una cola
 * "rgb:0.82,0.18,..." con más precisión. Nos quedamos con los 4 primeros
 * enteros. También acepta "#rrggbb" y "#rrggbbaa".
 */
export function parseQgisColor(value) {
  if (!value) return null;
  const v = String(value).trim();
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(v);
  if (hex) {
    return {
      color: `#${hex[1].toLowerCase()}`,
      opacity: hex[2] ? parseInt(hex[2], 16) / 255 : 1,
    };
  }
  const nums = v.split(',').map((s) => Number.parseInt(s, 10));
  if (nums.length < 3 || nums.slice(0, 3).some((n) => Number.isNaN(n))) return null;
  const [r, g, b] = nums;
  const a = Number.isFinite(nums[3]) ? nums[3] : 255;
  const hexOf = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return { color: `#${hexOf(r)}${hexOf(g)}${hexOf(b)}`, opacity: Math.max(0, Math.min(1, a / 255)) };
}

/* ================================================================ unidades */

/**
 * Un tamaño de QGIS → píxeles CSS, o `{m}` si va en unidades de mapa.
 * `mapUnitMetres` dice cuántos metros mide una unidad del CRS de la capa
 * (1 en UTM; ~111 km si la capa está en grados).
 */
function sizeOf(value, unit, ctx, fallback = 0) {
  const n = Number.parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  switch (unit) {
    case 'Pixel':
      return n;
    case 'Point':
      return (n * 96) / 72;
    case 'Inch':
      return n * 96;
    case 'MapUnit':
      return { m: n * (ctx.mapUnitMetres || 1) };
    case 'RenderMetersInMapUnits':
      return { m: n };
    case 'Percentage':
      return fallback;
    case 'MM':
    default:
      return n * MM_TO_PX;
  }
}

/** Un tamaño como número de píxeles, para lo que no puede crecer con el zoom. */
export function pxAt(size, metresPerPixel = 4) {
  if (typeof size === 'number') return size;
  if (size && Number.isFinite(size.m)) return size.m / metresPerPixel;
  return 0;
}

function pointOf(value, unit, ctx) {
  const parts = String(value || '0,0').split(',').map(Number.parseFloat);
  const x = Number.isFinite(parts[0]) ? parts[0] : 0;
  const y = Number.isFinite(parts[1]) ? parts[1] : 0;
  return [pxAt(sizeOf(x, unit, ctx)), pxAt(sizeOf(y, unit, ctx))];
}

/* ========================================================= propiedades */

/** Propiedades de un `<layer>`: formato `<Option type="Map">` (3.x) o `<prop k v>` (antiguo). */
function layerProps(layerEl) {
  const props = {};
  for (const p of kids(layerEl, 'prop')) props[p.attrs.k] = p.attrs.v;
  for (const map of kids(layerEl, 'Option')) {
    if (map.attrs.type !== 'Map') continue;
    for (const o of kids(map, 'Option')) {
      const name = o.attrs.name;
      if (name != null) props[name] = o.attrs.value ?? (o.children.length ? readOption(o) : '');
    }
  }
  return props;
}

/**
 * Propiedades definidas por datos (`<data_defined_properties>`), solo las
 * activas: `{ angle: { field } | { expression } | { value } }`.
 */
function dataDefined(node) {
  const out = {};
  const dd = child(node, 'data_defined_properties');
  if (!dd) return out;
  const map = readOption(child(dd, 'Option')) || {};
  const props = map.properties;
  if (!props || typeof props !== 'object') return out;
  for (const [name, p] of Object.entries(props)) {
    if (!p || typeof p !== 'object') continue;
    if (String(p.active) !== 'true' && String(p.active) !== '1') continue;
    const type = String(p.type);
    if (type === '2' && p.field) out[name] = { field: p.field };
    else if (type === '3' && p.expression) out[name] = { expression: p.expression };
    else if (type === '1' && p.val != null) out[name] = { value: p.val };
  }
  return out;
}

/** Expresión de MapLibre para una propiedad definida por datos; undefined si no se pudo. */
function ddExpr(prop) {
  if (!prop) return undefined;
  if (prop.field) return ['to-number', ['get', prop.field], 0];
  if (prop.expression) {
    const e = qgisValueExpr(prop.expression);
    return e === undefined ? undefined : ['to-number', e, 0];
  }
  if (prop.value != null && Number.isFinite(Number(prop.value))) return Number(prop.value);
  return undefined;
}

/* ============================================================== líneas */

/**
 * Patrones de Qt, en múltiplos del ancho de la línea, que es justo como los
 * entiende `line-dasharray` de MapLibre.
 */
const QT_DASH = {
  solid: null,
  dash: [4, 2],
  dot: [1, 2],
  'dash dot': [4, 2, 1, 2],
  'dash dot dot': [4, 2, 1, 2, 1, 2],
};

/** Brochas de relleno de Qt que no son lisas. */
const BRUSH_PATTERNS = new Set([
  'horizontal',
  'vertical',
  'cross',
  'b_diagonal',
  'f_diagonal',
  'diagonal_x',
  'dense1',
  'dense2',
  'dense3',
  'dense4',
  'dense5',
  'dense6',
  'dense7',
]);

function lineLayer(p, ctx, { color, style, width, widthUnit, opacity = 1 }) {
  if (style === 'no') return null;
  const c = parseQgisColor(color) || { color: '#333333', opacity: 1 };
  let w = sizeOf(width, widthUnit, ctx, 0);
  // Ancho 0 en QGIS es una línea «cosmética»: un píxel, a cualquier escala.
  if (typeof w === 'number' && w <= 0) w = 1;
  const wPx = Math.max(0.5, pxAt(w));
  let dash = QT_DASH[style] ?? null;
  if ((p.use_custom_dash === '1' || p.use_custom_dash === 'true') && p.customdash) {
    const parts = String(p.customdash)
      .split(';')
      .map((d) => pxAt(sizeOf(d, p.customdash_unit || 'MM', ctx)))
      .filter((d) => Number.isFinite(d) && d >= 0);
    if (parts.length >= 2) dash = parts.map((d) => Math.max(0.05, d / wPx));
  }
  const offset = Number.parseFloat(p.offset) ? pxAt(sizeOf(p.offset, p.offset_unit, ctx)) : 0;
  return {
    t: 'line',
    color: c.color,
    opacity: c.opacity * opacity,
    width: typeof w === 'number' ? Math.max(0.5, w) : w,
    dash,
    cap: p.capstyle === 'flat' ? 'butt' : p.capstyle === 'round' ? 'round' : 'square',
    join: p.joinstyle === 'miter' ? 'miter' : p.joinstyle === 'round' ? 'round' : 'bevel',
    offset,
  };
}

/* ========================================================== marcadores */

/**
 * Una capa de marcador → una «parte» del dibujo del marcador. Varias partes
 * (un círculo con una cruz encima) se pintan juntas en una sola imagen.
 */
function markerPart(el, ctx, alpha, warn) {
  const cls = el.attrs.class;
  const p = layerProps(el);
  const dd = dataDefined(el);
  const angle = Number.parseFloat(p.angle) || 0;
  const offset = pointOf(p.offset, p.offset_unit, ctx);
  const anchor = [Number(p.horizontal_anchor_point ?? 1), Number(p.vertical_anchor_point ?? 1)];
  const size = Math.max(0.5, pxAt(sizeOf(p.size ?? '2', p.size_unit, ctx, 2 * MM_TO_PX)));
  const fill = parseQgisColor(p.color);
  const stroke = parseQgisColor(p.outline_color || p.line_color);
  let strokeWidth = pxAt(sizeOf(p.outline_width ?? '0', p.outline_width_unit, ctx, 0));
  if (strokeWidth <= 0) strokeWidth = 1; // cosmético, como en las líneas
  const base = { angle, offset, anchor, size };
  const rotation = ddExpr(dd.angle);

  if (cls === 'SimpleMarker' || cls === 'FilledMarker' || cls === 'EllipseMarker') {
    let shape = p.name || 'circle';
    let fillC = fill;
    if (cls === 'FilledMarker') {
      // El relleno sale de su sub-símbolo de relleno.
      const sub = child(el, 'symbol');
      const subLayer = sub && kids(sub, 'layer')[0];
      const sp = subLayer ? layerProps(subLayer) : {};
      fillC = parseQgisColor(sp.color) || fill;
    }
    if (cls === 'EllipseMarker') {
      shape = p.symbolName === 'rectangle' ? 'square' : p.symbolName === 'triangle' ? 'triangle' : 'circle';
    }
    return {
      part: {
        ...base,
        shape,
        fill: fillC && p.style !== 'no' ? { color: fillC.color, opacity: fillC.opacity * alpha } : null,
        stroke:
          stroke && p.outline_style !== 'no'
            ? { color: stroke.color, opacity: stroke.opacity * alpha, width: strokeWidth }
            : null,
      },
      rotation,
    };
  }

  if (cls === 'SvgMarker' || cls === 'RasterMarker') {
    const name = String(p.name || p.imageFile || '');
    const embedded = /^base64:/i.test(name);
    const isUrl = /^https?:\/\//i.test(name);
    if (!embedded) {
      warn.svg(name);
    }
    return {
      part: {
        ...base,
        image: embedded
          ? { kind: cls === 'SvgMarker' ? 'svg' : 'raster', data: name.slice(7) }
          : null,
        url: isUrl ? name : null,
        file: embedded ? null : name.split(/[\\/]/).pop(),
        // Para la imagen de reemplazo, y para los parámetros de color del SVG.
        fill: fill ? { color: fill.color, opacity: fill.opacity * alpha } : null,
        stroke: stroke ? { color: stroke.color, opacity: stroke.opacity * alpha, width: strokeWidth } : null,
        // ¿Parece un símbolo de rumbo y manteo? Decide el reemplazo.
        hint: guessSvgHint(name, rotation !== undefined),
      },
      rotation,
    };
  }

  if (cls === 'FontMarker') {
    return {
      part: {
        ...base,
        char: p.chr || '?',
        font: p.font || 'sans-serif',
        fill: fill ? { color: fill.color, opacity: fill.opacity * alpha } : null,
        stroke: null,
      },
      rotation,
    };
  }

  warn.unsupported(cls);
  return {
    part: {
      ...base,
      shape: 'circle',
      fill: fill ? { color: fill.color, opacity: fill.opacity * alpha } : { color: '#ef4444', opacity: alpha },
      stroke: null,
    },
    rotation,
  };
}

/**
 * Los SVG de geología más comunes (FGDC, sets de QGIS) son rumbos y manteos
 * rotados por un campo. Cuando el archivo no viajó, se dibuja una «T» en vez
 * de un círculo: se reconoce como lo que es y señala hacia donde apuntaba.
 */
function guessSvgHint(name, rotated) {
  const n = name.toLowerCase();
  if (/(dextral|right.?lateral)/.test(n)) return 'dextral';
  if (/(sinistral|sinestral|left.?lateral)/.test(n)) return 'sinistral';
  if (/(bdg|bedding|strike|dip|manteo|rumbo|estrat|foli|incl|inc_|joint|fract|diacl|vein|vetill|cleav)/.test(n)) {
    if (/(vert)/.test(n)) return 'strike-vertical';
    if (/(horiz)/.test(n)) return 'horizontal';
    return 'strike-dip';
  }
  if (/(line|linea|lineac|plunge|arrow|flecha|trend)/.test(n)) return 'arrow';
  return rotated ? 'strike-dip' : 'dot';
}

/** Un símbolo de marcador completo → `{ parts, rotation }`. */
function markerOf(symbolEl, ctx, alpha, warn) {
  const salpha = (Number.parseFloat(symbolEl.attrs.alpha) || (symbolEl.attrs.alpha === '0' ? 0 : 1)) * alpha;
  const parts = [];
  let rotation;
  const symDd = dataDefined(symbolEl);
  if (symDd.angle) rotation = ddExpr(symDd.angle);
  for (const el of kids(symbolEl, 'layer')) {
    if (el.attrs.enabled === '0') continue;
    if (el.attrs.class === 'GeometryGenerator') {
      warn.generator();
      continue;
    }
    const r = markerPart(el, ctx, salpha, warn);
    if (!r) continue;
    parts.push(r.part);
    if (rotation === undefined && r.rotation !== undefined) rotation = r.rotation;
  }
  return parts.length ? { parts, rotation: rotation ?? null } : null;
}

/* ============================================================== símbolos */

/**
 * Un `<symbol>` → `{ type, layers }`, con la opacidad del símbolo y de la
 * capa ya multiplicadas en cada capa de símbolo.
 */
export function parseSymbol(symbolEl, ctx, warn) {
  if (!symbolEl) return null;
  const type = symbolEl.attrs.type;
  const alphaAttr = symbolEl.attrs.alpha;
  const alpha = (alphaAttr == null ? 1 : Number.parseFloat(alphaAttr)) * (ctx.opacity ?? 1);
  const out = { type, layers: [] };

  if (type === 'marker') {
    const m = markerOf(symbolEl, ctx, ctx.opacity ?? 1, warn);
    if (m) out.layers.push({ t: 'marker', marker: m });
    return out.layers.length ? out : null;
  }

  for (const el of kids(symbolEl, 'layer')) {
    if (el.attrs.enabled === '0') continue;
    const cls = el.attrs.class;
    const p = layerProps(el);
    switch (cls) {
      case 'SimpleFill': {
        const fill = parseQgisColor(p.color);
        const style = p.style || 'solid';
        if (fill && style === 'solid') {
          out.layers.push({ t: 'fill', color: fill.color, opacity: fill.opacity * alpha });
        } else if (fill && BRUSH_PATTERNS.has(style)) {
          out.layers.push({ t: 'pattern', pattern: { kind: 'brush', style, color: fill.color }, opacity: fill.opacity * alpha });
        }
        const ol = lineLayer(p, ctx, {
          color: p.outline_color,
          style: p.outline_style || 'solid',
          width: p.outline_width ?? '0.26',
          widthUnit: p.outline_width_unit,
          opacity: alpha,
        });
        if (ol) {
          ol.join = p.joinstyle === 'miter' ? 'miter' : p.joinstyle === 'round' ? 'round' : 'bevel';
          ol.cap = 'square';
          ol.offset = 0;
          out.layers.push(ol);
        }
        break;
      }
      case 'LinePatternFill': {
        const sub = child(el, 'symbol');
        const subLayer = sub && kids(sub, 'layer').find((l) => l.attrs.enabled !== '0');
        const sp = subLayer ? layerProps(subLayer) : {};
        const c = parseQgisColor(sp.line_color || p.color) || { color: '#000000', opacity: 1 };
        const subAlpha = sub && sub.attrs.alpha != null ? Number.parseFloat(sub.attrs.alpha) : 1;
        out.layers.push({
          t: 'pattern',
          pattern: {
            kind: 'hatch',
            angle: Number.parseFloat(p.lineangle ?? p.angle ?? '45') || 0,
            spacing: Math.max(2, pxAt(sizeOf(p.distance ?? '5', p.distance_unit, ctx, 5 * MM_TO_PX))),
            color: c.color,
            width: Math.max(0.5, pxAt(sizeOf(sp.line_width ?? p.linewidth ?? '0.26', sp.line_width_unit || p.line_width_unit, ctx, 1))),
          },
          opacity: c.opacity * alpha * subAlpha,
        });
        break;
      }
      case 'PointPatternFill':
      case 'RandomMarkerFill': {
        const sub = child(el, 'symbol');
        const m = sub ? markerOf(sub, ctx, 1, warn) : null;
        if (!m) break;
        const dx = Math.max(2, pxAt(sizeOf(p.distance_x ?? '5', p.distance_x_unit, ctx, 5 * MM_TO_PX)));
        const dy = Math.max(2, pxAt(sizeOf(p.distance_y ?? p.distance_x ?? '5', p.distance_y_unit, ctx, 5 * MM_TO_PX)));
        out.layers.push({ t: 'pattern', pattern: { kind: 'points', dx, dy, marker: m }, opacity: alpha });
        if (cls === 'RandomMarkerFill') warn.approx('random marker fill drawn as a regular grid');
        break;
      }
      case 'CentroidFill': {
        const sub = child(el, 'symbol');
        const m = sub ? markerOf(sub, ctx, alpha, warn) : null;
        if (m) out.layers.push({ t: 'marker', marker: m, centroid: true });
        break;
      }
      case 'GradientFill':
      case 'ShapeburstFill': {
        const c = parseQgisColor(p.color) || parseQgisColor(p.color1) || { color: '#999999', opacity: 1 };
        out.layers.push({ t: 'fill', color: c.color, opacity: c.opacity * alpha });
        warn.approx(`${cls === 'GradientFill' ? 'gradient' : 'shapeburst'} fill drawn flat`);
        break;
      }
      case 'SVGFill':
      case 'RasterFill': {
        const c = parseQgisColor(p.color) || { color: '#9ca3af', opacity: 0.5 };
        out.layers.push({ t: 'fill', color: c.color, opacity: c.opacity * alpha * 0.6 });
        warn.approx(`${cls === 'SVGFill' ? 'SVG' : 'image'} fill drawn as a flat tint`);
        break;
      }
      case 'SimpleLine': {
        const l = lineLayer(p, ctx, {
          color: p.line_color || p.color,
          style: p.line_style || 'solid',
          width: p.line_width ?? '0.26',
          widthUnit: p.line_width_unit,
          opacity: alpha,
        });
        if (l) out.layers.push(l);
        break;
      }
      case 'MarkerLine':
      case 'HashLine': {
        const r = markerLineLayer(el, p, ctx, alpha, warn);
        if (r) out.layers.push(r);
        break;
      }
      case 'ArrowLine': {
        const sub = child(el, 'symbol');
        const sl = sub && kids(sub, 'layer')[0];
        const sp = sl ? layerProps(sl) : {};
        const c = parseQgisColor(sp.color) || { color: '#333333', opacity: 1 };
        out.layers.push({
          t: 'line',
          color: c.color,
          opacity: c.opacity * alpha,
          width: Math.max(1, pxAt(sizeOf(p.arrow_width ?? '1', p.arrow_width_unit, ctx, 3))),
          dash: null,
          cap: 'butt',
          join: 'round',
          offset: 0,
        });
        warn.approx('arrow lines drawn without the arrow head');
        break;
      }
      case 'GeometryGenerator':
        warn.generator();
        break;
      default: {
        // Una línea o relleno desconocido: lo más honesto es su color.
        const c = parseQgisColor(p.color || p.line_color);
        if (c && type === 'fill') out.layers.push({ t: 'fill', color: c.color, opacity: c.opacity * alpha });
        else if (c && type === 'line') {
          out.layers.push({ t: 'line', color: c.color, opacity: c.opacity * alpha, width: 1.5, dash: null, cap: 'round', join: 'round', offset: 0 });
        }
        warn.unsupported(cls);
      }
    }
  }
  return out.layers.length ? out : null;
}

const PLACEMENT_ALIASES = {
  interval: 'interval',
  vertex: 'vertex',
  innervertices: 'vertex',
  firstvertex: 'first',
  lastvertex: 'last',
  centralpoint: 'center',
  centerpoint: 'center',
  curvepoint: 'vertex',
  segmentcenter: 'segment',
};

function markerLineLayer(el, p, ctx, alpha, warn) {
  // Desde 3.24 `placements` es una lista de banderas «Interval|FirstVertex».
  const raw = String(p.placements || p.placement || 'interval').toLowerCase();
  const placements = raw
    .split('|')
    .map((s) => PLACEMENT_ALIASES[s.trim()])
    .filter(Boolean);
  const placement = placements[0] || 'interval';
  if (placements.length > 1) warn.approx('marker lines with several placements use only the first');
  const interval = sizeOf(p.interval ?? '3', p.interval_unit, ctx, 3 * MM_TO_PX);
  const sub = child(el, 'symbol');
  let marker = null;
  if (el.attrs.class === 'HashLine') {
    const sl = sub && kids(sub, 'layer').find((l) => l.attrs.enabled !== '0');
    const sp = sl ? layerProps(sl) : {};
    const c = parseQgisColor(sp.line_color) || { color: '#333333', opacity: 1 };
    const len = Math.max(1, pxAt(sizeOf(p.hash_length ?? '3', p.hash_length_unit, ctx, 3 * MM_TO_PX)));
    const hashAngle = Number.parseFloat(p.hash_angle ?? '90');
    marker = {
      parts: [
        {
          shape: 'line',
          size: len,
          angle: (Number.isFinite(hashAngle) ? hashAngle : 90) - 90,
          offset: [0, 0],
          anchor: [1, 1],
          fill: null,
          stroke: {
            color: c.color,
            opacity: c.opacity * alpha,
            width: Math.max(0.5, pxAt(sizeOf(sp.line_width ?? '0.26', sp.line_width_unit, ctx, 1))),
          },
        },
      ],
      rotation: null,
    };
  } else if (sub) {
    marker = markerOf(sub, ctx, alpha, warn);
  }
  if (!marker) return null;
  const rotate = p.rotate !== '0' && p.rotate !== 'false';
  const offset = Number.parseFloat(p.offset) ? pxAt(sizeOf(p.offset, p.offset_unit, ctx)) : 0;
  return { t: 'markers', placement, interval, marker, rotate, offset };
}

/* ============================================================== rótulos */

/** Rango de escala visible: `{ min, max }` en denominadores (0 = sin límite). */
function scaleRange(zoomInLimit, zoomOutLimit) {
  const a = Number.parseFloat(zoomInLimit) || 0;
  const b = Number.parseFloat(zoomOutLimit) || 0;
  if (!a && !b) return null;
  // `max` es el denominador más grande que se ve (más alejado), `min` el más
  // chico (más cerca). Se ordenan por si vinieran al revés.
  if (a && b && a > b) return { min: b, max: a };
  return { min: a, max: b };
}

function parseLabelSettings(settings, ctx, kind) {
  const ts = child(settings, 'text-style');
  if (!ts) return null;
  const a = ts.attrs;
  const field = a.fieldName || '';
  if (!field) return null;
  let text;
  let plain = null;
  if (a.isExpression === '1') {
    plain = plainField(field);
    text = qgisValueExpr(field);
    if (text === undefined) return { unsupported: field };
  } else {
    plain = field;
    text = ['get', field];
  }
  const sizePx = Math.max(6, pxAt(sizeOf(a.fontSize ?? '10', a.fontSizeUnit || 'Point', ctx, 13)));
  const color = parseQgisColor(a.textColor) || { color: '#323232', opacity: 1 };
  const buf = child(settings, 'text-buffer');
  let halo = null;
  if (buf && buf.attrs.bufferDraw === '1') {
    const bc = parseQgisColor(buf.attrs.bufferColor) || { color: '#ffffff', opacity: 1 };
    halo = {
      color: bc.color,
      opacity: bc.opacity * (Number.parseFloat(buf.attrs.bufferOpacity ?? '1') || 1),
      width: Math.max(0.5, pxAt(sizeOf(buf.attrs.bufferSize ?? '1', buf.attrs.bufferSizeUnits || 'MM', ctx, 2))),
    };
  }
  const pl = child(settings, 'placement');
  const mode = Number(pl ? pl.attrs.placement : 0);
  let placement = 'point';
  if (kind === 'line' && (mode === 2 || mode === 3 || mode === 7)) placement = 'line';
  else if (kind === 'line') placement = 'line-center';
  else if (kind === 'point' && (mode === 0 || mode === 6)) placement = 'around';
  const ren = child(settings, 'rendering');
  const scale =
    ren && ren.attrs.scaleVisibility === '1' ? scaleRange(ren.attrs.scaleMin, ren.attrs.scaleMax) : null;
  const caps = Number(a.capitalization || 0);
  if (caps === 1) text = ['upcase', ['to-string', ['coalesce', text, '']]];
  else if (caps === 2) text = ['downcase', ['to-string', ['coalesce', text, '']]];
  return {
    text,
    field: plain,
    size: sizePx,
    color: color.color,
    opacity: color.opacity * (Number.parseFloat(a.textOpacity ?? '1') || 1) * (ctx.opacity ?? 1),
    halo,
    placement,
    scale,
  };
}

function parseLabeling(root, ctx, kind, warnings) {
  const lab = child(root, 'labeling');
  if (!lab) return [];
  // `labelsEnabled` viene en el QML desde 3.x; ausente, se fía del bloque.
  if (root.attrs.labelsEnabled === '0') return [];
  const out = [];
  const add = (settings, filter) => {
    const l = parseLabelSettings(settings, ctx, kind);
    if (!l) return;
    if (l.unsupported) {
      warnings.push(`Label expression not supported, labels skipped: ${l.unsupported}`);
      return;
    }
    out.push({ ...l, filter });
  };
  if (lab.attrs.type === 'simple') {
    const s = child(lab, 'settings');
    if (s) add(s, null);
  } else if (lab.attrs.type === 'rule-based') {
    const walk = (node, parentFilter) => {
      for (const r of kids(node, 'rule')) {
        if (r.attrs.active === '0') continue;
        const f = parseQgisFilter(r.attrs.filter);
        if (f === undefined) {
          warnings.push(`Label rule filter not understood, labels skipped: ${r.attrs.filter}`);
          continue;
        }
        const filter = combine(parentFilter, f);
        const s = child(r, 'settings');
        if (s) add(s, filter);
        walk(r, filter);
      }
    };
    walk(child(lab, 'rules') || lab, null);
  }
  return out;
}

const combine = (a, b) => (a == null ? b : b == null ? a : ['all', a, b]);

/* ============================================================== renderer */

function makeWarn(warnings) {
  const seen = new Set();
  const once = (key, msg) => {
    if (seen.has(key)) return;
    seen.add(key);
    warnings.push(msg);
  };
  const svgs = new Set();
  return {
    svgFiles: svgs,
    svg(name) {
      svgs.add(name.split(/[\\/]/).pop() || name);
    },
    unsupported(cls) {
      once(`u:${cls}`, `Symbol layer “${cls}” is not supported; it is drawn simplified.`);
    },
    generator() {
      once('gen', 'Geometry generator symbol layers are skipped.');
    },
    approx(what) {
      once(`a:${what}`, `Approximated: ${what}.`);
    },
  };
}

/**
 * Lee el estilo de una capa a partir del nodo que contiene `<renderer-v2>`:
 * la raíz `<qgis>` de un QML o el `<maplayer>` de un proyecto.
 *
 * @param {object} root nodo de `xml.js`
 * @param {{kind?: 'point'|'line'|'polygon', mapUnitMetres?: number}} [opts]
 */
export function parseLayerStyleNode(root, opts = {}) {
  const renderer = child(root, 'renderer-v2');
  if (!renderer) throw new Error('El QML no trae renderer-v2');
  const kind = renderer.attrs.type;
  const warnings = [];
  const warn = makeWarn(warnings);
  const opacityText = textOf(root, 'layerOpacity');
  const opacity = opacityText === '' ? 1 : Math.max(0, Math.min(1, Number.parseFloat(opacityText)));
  const ctx = { opacity: Number.isFinite(opacity) ? opacity : 1, mapUnitMetres: opts.mapUnitMetres || 1 };

  const symbolsById = new Map();
  const symbolsNode = child(renderer, 'symbols');
  for (const s of kids(symbolsNode, 'symbol')) symbolsById.set(s.attrs.name, s);
  const symbolCache = new Map();
  const symbolFor = (name) => {
    if (!symbolCache.has(name)) symbolCache.set(name, parseSymbol(symbolsById.get(name), ctx, warn));
    return symbolCache.get(name);
  };

  const rules = [];

  if (kind === 'singleSymbol') {
    const s = symbolFor('0') || (symbolsById.size ? symbolFor(symbolsById.keys().next().value) : null);
    if (s) rules.push({ filter: null, symbol: s, label: '', scale: null });
  } else if (kind === 'categorizedSymbol') {
    const attr = renderer.attrs.attr || '';
    const field = plainField(attr) ?? (/^[\wÀ-￿ ]+$/.test(attr) ? attr : null);
    const valueExpr = field != null ? ['get', field] : qgisValueExpr(attr);
    if (valueExpr === undefined) {
      warnings.push(`Categories by an expression that is not supported (${attr}); all features use one symbol.`);
    }
    let fallback = null;
    for (const c of kids(child(renderer, 'categories'), 'category')) {
      if (c.attrs.render === 'false') continue;
      const sym = symbolFor(c.attrs.symbol);
      if (!sym) continue;
      const raw = c.attrs.value;
      const vals = kids(c, 'val').map((v) => v.attrs.value);
      const label = c.attrs.label || raw || '';
      // Valor vacío = «todos los demás valores»: va al final o se comería al resto.
      if ((raw === '' || raw == null) && !vals.length) {
        fallback = { filter: null, symbol: sym, label, scale: null };
        continue;
      }
      if (valueExpr === undefined) continue;
      const list = vals.length ? vals : [raw];
      // La categoría NULL de QGIS se escribe value="NULL": recoge los vacíos
      // (y, por si acaso, un texto que diga literalmente NULL).
      const conds = list.map((v) =>
        v === 'NULL'
          ? ['any', ['==', valueExpr, null], ['==', ['to-string', valueExpr], 'NULL']]
          : ['==', ['to-string', valueExpr], String(v)],
      );
      rules.push({ filter: conds.length === 1 ? conds[0] : ['any', ...conds], symbol: sym, label, scale: null });
    }
    if (fallback) rules.push(fallback);
  } else if (kind === 'graduatedSymbol') {
    const attr = renderer.attrs.attr || '';
    const field = plainField(attr) ?? attr;
    const valueExpr = plainField(attr) || /^[\w ]+$/.test(attr) ? ['to-number', ['get', field], 0] : qgisValueExpr(attr);
    if (valueExpr === undefined) {
      warnings.push(`Ranges by an expression that is not supported (${attr}).`);
    } else {
      const ranges = kids(child(renderer, 'ranges'), 'range');
      ranges.forEach((r, i) => {
        if (r.attrs.render === 'false') return;
        const sym = symbolFor(r.attrs.symbol);
        if (!sym) return;
        const lower = Number(r.attrs.lower);
        const upper = Number(r.attrs.upper);
        // QGIS: el primer rango incluye su límite inferior; el resto no.
        const lo = i === 0 ? ['>=', valueExpr, lower] : ['>', valueExpr, lower];
        rules.push({
          filter: ['all', ['!=', ['get', field], null], lo, ['<=', valueExpr, upper]],
          symbol: sym,
          label: r.attrs.label || '',
          scale: null,
        });
      });
    }
  } else if (kind === 'RuleRenderer') {
    /*
     * En QGIS las reglas se anidan —el filtro de un hijo se suma al del
     * padre—, una regla apagada (`checkstate="0"`) no se dibuja con sus
     * hijas, y una regla ELSE recoge lo que no cogió ninguna hermana.
     */
    const walk = (node, parentFilter, parentScale) => {
      const siblings = kids(node, 'rule').filter((r) => r.attrs.checkstate !== '0');
      const ownFilters = [];
      const pending = [];
      for (const r of siblings) {
        const rawFilter = r.attrs.filter;
        const isElse = String(rawFilter || '').trim().toUpperCase() === 'ELSE' || r.attrs.isElse === '1';
        let f = isElse ? null : parseQgisFilter(rawFilter);
        if (f === undefined) {
          warnings.push(`Rule filter not understood, the rule is drawn without filter: ${rawFilter}`);
          f = null;
        }
        if (!isElse && f != null) ownFilters.push(f);
        pending.push({ r, f, isElse });
      }
      for (const { r, f, isElse } of pending) {
        let filter = f;
        if (isElse && ownFilters.length) filter = ['!', ownFilters.length === 1 ? ownFilters[0] : ['any', ...ownFilters]];
        const full = combine(parentFilter, filter);
        const own = scaleRange(r.attrs.scalemindenom, r.attrs.scalemaxdenom);
        const scale = intersectScale(parentScale, own);
        if (r.attrs.symbol != null) {
          const sym = symbolFor(r.attrs.symbol);
          if (sym) rules.push({ filter: full, symbol: sym, label: r.attrs.label || '', scale, all: true });
        }
        walk(r, full, scale);
      }
    };
    walk(child(renderer, 'rules') || renderer, null, null);
  } else if (kind === 'nullSymbol') {
    // «Sin símbolos»: la capa no dibuja geometrías (quizá solo rótulos).
  } else if (kind === 'invertedPolygonRenderer' || kind === 'mergedFeatureRenderer') {
    const sub = child(renderer, 'renderer-v2');
    if (sub) {
      const inner = parseLayerStyleNode({ ...root, children: [sub, ...root.children.filter((c) => c.name !== 'renderer-v2')] }, opts);
      warnings.push(`Renderer “${kind}” drawn as its inner renderer.`);
      rules.push(...inner.rules);
      warnings.push(...inner.warnings);
    }
  } else if (kind === 'pointDisplacement' || kind === 'pointCluster') {
    const sub = child(renderer, 'renderer-v2');
    if (sub) {
      const inner = parseLayerStyleNode({ ...root, children: [sub, ...root.children.filter((c) => c.name !== 'renderer-v2')] }, opts);
      rules.push(...inner.rules);
      warnings.push(...inner.warnings);
    }
  } else if (kind === 'heatmapRenderer') {
    warnings.push('Heatmap renderer is not supported; points are drawn as dots.');
  } else {
    throw new Error(`Renderer no soportado: ${kind}`);
  }

  if (warn.svgFiles.size) {
    const list = [...warn.svgFiles].slice(0, 3).join(', ');
    warnings.push(
      `SVG symbol(s) not embedded in the file (${list}${warn.svgFiles.size > 3 ? ', …' : ''}): they live on the computer that made the map, so a look-alike is drawn. In QGIS, embed them (SVG marker → ▾ → Embed File) before saving the style.`,
    );
  }

  const labels = parseLabeling(root, ctx, opts.kind, warnings);
  const scale =
    root.attrs.hasScaleBasedVisibilityFlag === '1' ? scaleRange(root.attrs.maxScale, root.attrs.minScale) : null;

  if (rules.length === 0 && kind !== 'nullSymbol' && !labels.length) {
    throw new Error('El QML no produjo ninguna regla utilizable');
  }
  return { version: 2, rendererType: kind, opacity: ctx.opacity, scale, rules, labels, warnings };
}

function intersectScale(a, b) {
  if (!a) return b;
  if (!b) return a;
  const min = Math.max(a.min || 0, b.min || 0);
  const maxs = [a.max, b.max].filter((x) => x > 0);
  return { min, max: maxs.length ? Math.min(...maxs) : 0 };
}

/**
 * Parsea un QML y devuelve el estilo en formato 2 (ver arriba).
 * @param {string} qmlText
 * @param {{kind?: string, mapUnitMetres?: number}} [opts]
 */
export function parseQML(qmlText, opts = {}) {
  let doc;
  try {
    doc = parseXml(qmlText);
  } catch (err) {
    throw new Error(`QML mal formado (${err.message})`);
  }
  const root = child(doc, 'qgis') || find(doc, 'qgis') || doc.children[0];
  if (!root) throw new Error('QML vacío');
  if (!child(root, 'renderer-v2')) {
    const r = path(root, 'maplayer') || null;
    if (r && child(r, 'renderer-v2')) return parseLayerStyleNode(r, opts);
    throw new Error('El QML no trae renderer-v2');
  }
  return parseLayerStyleNode(root, opts);
}
