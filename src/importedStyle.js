import { markerImageName, patternImageName } from './qgisSymbols.js';
import { metresPerPixel, zoomFor } from './scale.js';

/**
 * Traduce el estilo leído de QGIS (ver `gpkg/qgisStyle.js`) a capas de MapLibre.
 *
 * Tres restricciones de MapLibre gobiernan la forma del resultado:
 *
 * 1. Algunas propiedades no admiten expresiones por elemento —`line-dasharray`,
 *    `line-cap`, `symbol-spacing`—: hay que emitir una capa por valor distinto.
 * 2. En QGIS cada símbolo es una PILA de capas (la línea de la falla y, encima,
 *    sus dientes). Aquí cada nivel de la pila es una capa de MapLibre; los
 *    niveles se apilan en el mismo orden, así que los dientes quedan sobre las
 *    líneas, como en QGIS.
 * 3. En un renderer categorizado o graduado gana una sola categoría; en uno
 *    por reglas QGIS dibuja TODAS las reglas que se cumplen. Lo primero se
 *    resuelve con `case` (la primera que se cumple), lo segundo con una capa
 *    por regla.
 */

const DEFAULT_LINE = { t: 'line', color: '#4b5563', opacity: 1, width: 1.5, dash: null, cap: 'round', join: 'round', offset: 0 };
const DEFAULT_FILL = [
  { t: 'fill', color: '#9ca3af', opacity: 0.4 },
  { t: 'line', color: '#374151', opacity: 0.9, width: 1.2, dash: null, cap: 'round', join: 'round', offset: 0 },
];
const DEFAULT_MARKER = {
  t: 'marker',
  marker: {
    parts: [
      {
        shape: 'circle',
        size: 10,
        angle: 0,
        offset: [0, 0],
        anchor: [1, 1],
        fill: { color: '#ef4444', opacity: 1 },
        stroke: { color: '#ffffff', opacity: 1, width: 1.2 },
      },
    ],
    rotation: null,
  },
};

/** Más reglas que esto en un renderer por reglas y se agrupan como si fueran categorías. */
const MAX_RULE_LAYERS = 60;

const GEOM = {
  Point: ['in', ['geometry-type'], ['literal', ['Point', 'MultiPoint']]],
  LineString: ['in', ['geometry-type'], ['literal', ['LineString', 'MultiLineString']]],
  Polygon: ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]],
  LineOrPolygon: [
    'in',
    ['geometry-type'],
    ['literal', ['LineString', 'MultiLineString', 'Polygon', 'MultiPolygon']],
  ],
};

/* --------------------------------------------------- estilos heredados */

/**
 * Las capas importadas antes de esta versión guardaron el estilo en el
 * formato 1 (un solo nivel por símbolo). Se traducen al vuelo para que una
 * sesión restaurada se siga viendo.
 */
function upgradeLegacy(style) {
  const rules = (style.rules || []).map((r) => {
    const s = r.symbol || {};
    let layers;
    if (s.kind === 'fill') {
      layers = [
        { t: 'fill', color: s.color, opacity: s.opacity ?? 1 },
        {
          t: 'line',
          color: s.outlineColor,
          opacity: s.outlineOpacity ?? 1,
          width: s.outlineWidth ?? 1,
          dash: s.outlineDash || null,
          cap: 'round',
          join: 'round',
          offset: 0,
        },
      ];
    } else if (s.kind === 'marker') {
      layers = [
        {
          t: 'marker',
          marker: {
            parts: [
              {
                shape: s.shape || 'circle',
                size: (s.radius || 5) * 2,
                angle: 0,
                offset: [0, 0],
                anchor: [1, 1],
                fill: { color: s.color, opacity: s.opacity ?? 1 },
                stroke: s.outlineColor ? { color: s.outlineColor, opacity: s.outlineOpacity ?? 1, width: s.outlineWidth || 1 } : null,
              },
            ],
            rotation: null,
          },
        },
      ];
    } else {
      layers = [
        { t: 'line', color: s.color, opacity: s.opacity ?? 1, width: s.width ?? 1.5, dash: s.dash || null, cap: 'round', join: 'round', offset: 0 },
      ];
    }
    return { filter: r.filter ?? null, label: r.label || '', scale: null, symbol: { type: s.kind, layers } };
  });
  return { version: 2, rendererType: style.rendererType || 'legacy', opacity: 1, scale: null, rules, labels: [], warnings: [] };
}

function defaultStyle(kind) {
  const layers = kind === 'polygon' ? DEFAULT_FILL : kind === 'point' ? [DEFAULT_MARKER] : [DEFAULT_LINE];
  return { version: 2, rendererType: 'default', opacity: 1, scale: null, rules: [{ filter: null, label: '', scale: null, symbol: { layers } }], labels: [] };
}

export function normalizeStyle(style, kind) {
  if (!style || !Array.isArray(style.rules)) return defaultStyle(kind);
  if (style.version !== 2) return upgradeLegacy(style);
  return style;
}

/* ---------------------------------------------------------- utilidades */

/** Filtros efectivos: cada regla excluye a las que la preceden. */
function exclusiveFilters(rules) {
  const out = [];
  const previous = [];
  for (const r of rules) {
    const own = r.filter ?? true;
    const negations = previous.filter((f) => f !== true).map((f) => ['!', f]);
    out.push(negations.length ? (own === true ? ['all', ...negations] : ['all', own, ...negations]) : own);
    previous.push(own);
  }
  return out;
}

function caseExpr(pairs, fallback) {
  if (pairs.length === 0) return fallback;
  if (pairs.every(([, v]) => JSON.stringify(v) === JSON.stringify(pairs[0][1]))) return pairs[0][1];
  if (pairs[0][0] === true) return pairs[0][1];
  const parts = [];
  for (const [cond, value] of pairs) {
    if (cond === true) return parts.length ? ['case', ...parts, value] : value;
    parts.push(cond, value);
  }
  return ['case', ...parts, fallback];
}

const anyOf = (filters) => {
  if (filters.some((f) => f === true)) return true;
  return filters.length === 1 ? filters[0] : ['any', ...filters];
};

const dashKey = (dash) => (dash && dash.length ? dash.map((d) => Number(d).toFixed(3)).join(',') : 'solid');
const sizeKey = (w) => (typeof w === 'number' ? w.toFixed(2) : `m${w && w.m}`);
const scaleKey = (s) => (s ? `${s.min || 0}-${s.max || 0}` : '');

/** Ancho fijo o en metros → valor de MapLibre (con zoom si hace falta). */
function widthValue(members, getter, lat, fallback) {
  const anyMetres = members.some((m) => {
    const w = getter(m);
    return w && typeof w === 'object';
  });
  const at = (z) =>
    caseExpr(
      members.map((m) => {
        const w = getter(m);
        const px = typeof w === 'number' ? w : w && Number.isFinite(w.m) ? w.m / metresPerPixel(z, lat) : fallback;
        return [m.filter, Math.max(0, Math.min(400, px))];
      }),
      fallback,
    );
  if (!anyMetres) return at(0);
  // metros/píxel se divide por dos con cada nivel: interpolación exponencial
  // de base 2 entre dos extremos lejanos es exacta en todo el medio.
  return ['interpolate', ['exponential', 2], ['zoom'], 0, at(0), 24, at(24)];
}

/** Rango de escala de QGIS → minzoom/maxzoom de MapLibre. */
function zoomRange(scale, lat) {
  if (!scale) return {};
  const out = {};
  // `max` es el denominador más grande que se ve: por debajo de ese zoom, nada.
  if (scale.max > 0) out.minzoom = Math.max(0, Math.min(24, zoomFor(scale.max, lat)));
  if (scale.min > 0) out.maxzoom = Math.max(0, Math.min(24, zoomFor(scale.min, lat)));
  if (out.minzoom != null && out.maxzoom != null && out.maxzoom <= out.minzoom) out.maxzoom = out.minzoom + 0.01;
  return out;
}

function intersect(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  const maxs = [a.max, b.max].filter((x) => x > 0);
  return { min: Math.max(a.min || 0, b.min || 0), max: maxs.length ? Math.min(...maxs) : 0 };
}

/* ----------------------------------------------- puntos a lo largo de líneas */

function bearing(a, b) {
  const lat = ((a[1] + b[1]) / 2) * (Math.PI / 180);
  const dx = (b[0] - a[0]) * Math.cos(lat);
  const dy = b[1] - a[1];
  return (Math.atan2(dx, dy) * 180) / Math.PI;
}

/**
 * Para los marcadores en los vértices (primero, último, todos) MapLibre no
 * tiene colocación propia: se fabrican puntos con su ángulo, que heredan los
 * atributos de la línea para que los filtros sigan valiendo.
 */
function vertexPoints(features, mode) {
  const out = [];
  for (const f of features) {
    const g = f.geometry;
    if (!g) continue;
    let parts = [];
    if (g.type === 'LineString') parts = [g.coordinates];
    else if (g.type === 'MultiLineString') parts = g.coordinates;
    else if (g.type === 'Polygon') parts = g.coordinates;
    else if (g.type === 'MultiPolygon') parts = g.coordinates.flat();
    for (const c of parts) {
      if (!c || c.length < 2) continue;
      const push = (i, rot) =>
        out.push({ type: 'Feature', properties: { ...f.properties, __fd_rot: rot - 90 }, geometry: { type: 'Point', coordinates: c[i] } });
      if (mode === 'first') push(0, bearing(c[0], c[1]));
      else if (mode === 'last') push(c.length - 1, bearing(c[c.length - 2], c[c.length - 1]));
      else if (mode === 'segment') {
        for (let i = 0; i < c.length - 1; i++) {
          const mid = [(c[i][0] + c[i + 1][0]) / 2, (c[i][1] + c[i + 1][1]) / 2];
          out.push({ type: 'Feature', properties: { ...f.properties, __fd_rot: bearing(c[i], c[i + 1]) - 90 }, geometry: { type: 'Point', coordinates: mid } });
        }
      } else {
        for (let i = 0; i < c.length; i++) {
          const a = c[Math.max(0, i - 1)];
          const b = c[Math.min(c.length - 1, i + 1)];
          push(i, bearing(a, b));
        }
      }
    }
  }
  return { type: 'FeatureCollection', features: out };
}

/* ---------------------------------------------------------------- capas */

/**
 * @param {{id: string, sourceId: string, kind: 'point'|'line'|'polygon',
 *          style: object|null, lat?: number, geojson?: object}} args
 * @returns {{layers: object[], ids: string[], sources: {id: string, data: object, build: (geojson: object) => object}[]}}
 */
export function buildImportedLayers({ id, sourceId, kind, style: rawStyle, lat = 0, geojson = null }) {
  const style = normalizeStyle(rawStyle, kind);
  const rules = style.rules.filter((r) => r && r.symbol && Array.isArray(r.symbol.layers));
  // `exclusive`: las reglas ya no se pisan entre sí (un valor, una regla) y no
  // hay que negar las anteriores, que con cientos de valores crece al cuadrado.
  const perRule = rules.some((r) => r.all) && rules.length <= MAX_RULE_LAYERS;
  const filters = perRule ? rules.map((r) => r.filter ?? true) : style.exclusive ? rules.map((r) => r.filter ?? true) : exclusiveFilters(rules);
  const layerScale = style.scale || null;

  // Cada nivel de cada símbolo, con su regla.
  const items = [];
  rules.forEach((r, ri) => {
    r.symbol.layers.forEach((sl, j) => {
      items.push({ ri, j, sl, filter: filters[ri], scale: intersect(layerScale, r.scale) });
    });
  });

  const slotKey = (it) => {
    const sl = it.sl;
    const base = `${it.j}|${scaleKey(it.scale)}|${perRule ? it.ri : ''}`;
    switch (sl.t) {
      case 'fill':
        return `fill|${base}`;
      case 'pattern':
        return `pattern|${base}`;
      case 'line':
        return `line|${base}|${dashKey(sl.dash)}|${sl.cap}`;
      case 'markers':
        return `markers|${base}|${sl.placement}|${sizeKey(sl.interval)}|${sl.rotate}`;
      case 'marker':
        return `marker|${base}|${sl.centroid ? 'c' : ''}|${sl.marker && sl.marker.rotation ? JSON.stringify(sl.marker.rotation) : ''}`;
      default:
        return null;
    }
  };

  const slots = new Map();
  for (const it of items) {
    const k = slotKey(it);
    if (!k) continue;
    if (!slots.has(k)) slots.set(k, { key: k, j: it.j, ri: it.ri, t: it.sl.t, scale: it.scale, members: [] });
    slots.get(k).members.push(it);
  }

  // De abajo hacia arriba: por nivel de la pila, y dentro del nivel por regla.
  const ordered = [...slots.values()].sort((a, b) => a.j - b.j || a.ri - b.ri);

  const layers = [];
  const sources = [];
  let n = 0;
  const lid = (suffix) => `${id}-${suffix}-${n++}`;

  for (const slot of ordered) {
    const m = slot.members;
    const ruleFilter = anyOf(m.map((x) => x.filter));
    const zr = zoomRange(slot.scale, lat);
    const first = m[0].sl;

    if (slot.t === 'fill') {
      if (kind !== 'polygon') continue;
      layers.push({
        id: lid('fill'),
        type: 'fill',
        source: sourceId,
        ...zr,
        filter: ['all', GEOM.Polygon, ruleFilter],
        paint: {
          'fill-color': caseExpr(m.map((x) => [x.filter, x.sl.color]), first.color),
          'fill-opacity': caseExpr(m.map((x) => [x.filter, x.sl.opacity ?? 1]), 1),
        },
      });
    } else if (slot.t === 'pattern') {
      if (kind !== 'polygon') continue;
      layers.push({
        id: lid('pattern'),
        type: 'fill',
        source: sourceId,
        ...zr,
        filter: ['all', GEOM.Polygon, ruleFilter],
        paint: {
          'fill-pattern': caseExpr(m.map((x) => [x.filter, patternImageName(x.sl.pattern)]), patternImageName(first.pattern)),
          'fill-opacity': caseExpr(m.map((x) => [x.filter, x.sl.opacity ?? 1]), 1),
        },
      });
    } else if (slot.t === 'line') {
      if (kind === 'point') continue;
      const paint = {
        'line-color': caseExpr(m.map((x) => [x.filter, x.sl.color]), first.color),
        'line-width': widthValue(m, (x) => x.sl.width, lat, 1),
        'line-opacity': caseExpr(m.map((x) => [x.filter, x.sl.opacity ?? 1]), 1),
      };
      if (m.some((x) => x.sl.offset)) {
        // QGIS desplaza a la izquierda con valores positivos; MapLibre, a la derecha.
        paint['line-offset'] = caseExpr(m.map((x) => [x.filter, -(x.sl.offset || 0)]), 0);
      }
      if (first.dash) paint['line-dasharray'] = first.dash;
      layers.push({
        id: lid('line'),
        type: 'line',
        source: sourceId,
        ...zr,
        filter: ['all', kind === 'polygon' ? GEOM.Polygon : GEOM.LineOrPolygon, ruleFilter],
        layout: {
          'line-cap': first.cap === 'square' ? 'square' : first.cap === 'butt' ? 'butt' : 'round',
          'line-join': caseExpr(m.map((x) => [x.filter, x.sl.join || 'round']), 'round'),
        },
        paint,
      });
    } else if (slot.t === 'markers') {
      if (kind === 'point') continue;
      const icon = caseExpr(m.map((x) => [x.filter, markerImageName(x.sl.marker, { lineFrame: true })]), markerImageName(first.marker, { lineFrame: true }));
      const opacity = caseExpr(m.map((x) => [x.filter, 1]), 1);
      const geomFilter = kind === 'polygon' ? GEOM.Polygon : GEOM.LineOrPolygon;
      if (first.placement === 'interval' || first.placement === 'center') {
        const spacing = Math.max(1, pxAtZoom(first.interval, lat, 14));
        layers.push({
          id: lid('markers'),
          type: 'symbol',
          source: sourceId,
          ...zr,
          filter: ['all', geomFilter, ruleFilter],
          layout: {
            'symbol-placement': first.placement === 'center' ? 'line-center' : 'line',
            'symbol-spacing': spacingValue(first.interval, lat),
            'icon-image': icon,
            'icon-rotation-alignment': first.rotate === false ? 'viewport' : 'map',
            'icon-pitch-alignment': 'map',
            'icon-keep-upright': false,
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
            'icon-padding': 0,
            ...(first.offset ? { 'icon-offset': [0, -first.offset] } : {}),
            ...(spacing > 0 ? {} : {}),
          },
          paint: { 'icon-opacity': opacity },
        });
      } else if (geojson) {
        const srcId = `${sourceId}-v${n}`;
        const build = (fc) => vertexPoints(fc.features || [], first.placement);
        sources.push({ id: srcId, data: build(geojson), build });
        layers.push({
          id: lid('vmarkers'),
          type: 'symbol',
          source: srcId,
          ...zr,
          filter: ruleFilter === true ? true : ruleFilter,
          layout: {
            'icon-image': icon,
            'icon-rotate': first.rotate === false ? 0 : ['coalesce', ['get', '__fd_rot'], 0],
            'icon-rotation-alignment': 'map',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          },
          paint: { 'icon-opacity': opacity },
        });
      }
    } else if (slot.t === 'marker') {
      const centroid = !!first.centroid;
      if (!centroid && kind !== 'point') continue;
      const rotation = first.marker && first.marker.rotation;
      layers.push({
        id: lid('marker'),
        type: 'symbol',
        source: sourceId,
        ...zr,
        filter: ['all', centroid ? GEOM.Polygon : GEOM.Point, ruleFilter],
        layout: {
          'symbol-placement': 'point',
          'icon-image': caseExpr(m.map((x) => [x.filter, markerImageName(x.sl.marker)]), markerImageName(first.marker)),
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-rotation-alignment': 'map',
          'icon-pitch-alignment': 'map',
          ...(rotation ? { 'icon-rotate': rotation } : {}),
        },
        paint: { 'icon-opacity': 1 },
      });
    }
  }

  // Rótulos, siempre encima de los símbolos de su capa.
  for (const lab of style.labels || []) {
    const zr = zoomRange(intersect(layerScale, lab.scale), lat);
    const text = ['to-string', ['coalesce', lab.text, '']];
    const layout = {
      'text-field': text,
      'text-font': ['Noto Sans Regular'],
      'text-size': Math.round(lab.size * 10) / 10,
      'text-max-width': 12,
      'text-allow-overlap': false,
      'text-optional': true,
    };
    if (lab.placement === 'line') {
      layout['symbol-placement'] = 'line';
      layout['text-max-angle'] = 30;
      layout['symbol-spacing'] = 350;
      layout['text-keep-upright'] = true;
    } else if (lab.placement === 'line-center') {
      layout['symbol-placement'] = 'line-center';
    } else if (lab.placement === 'around') {
      layout['text-variable-anchor'] = ['top-right', 'top-left', 'bottom-right', 'bottom-left', 'right', 'left'];
      layout['text-radial-offset'] = 0.7;
      layout['text-justify'] = 'auto';
    }
    const paint = {
      'text-color': lab.color,
      'text-opacity': lab.opacity ?? 1,
    };
    if (lab.halo) {
      paint['text-halo-color'] = lab.halo.color;
      paint['text-halo-width'] = Math.min(10, lab.halo.width);
    }
    const geomFilter = kind === 'polygon' ? GEOM.Polygon : kind === 'line' ? GEOM.LineOrPolygon : GEOM.Point;
    layers.push({
      id: lid('label'),
      type: 'symbol',
      source: sourceId,
      ...zr,
      filter: lab.filter == null ? ['all', geomFilter, ['!=', text, '']] : ['all', geomFilter, ['!=', text, ''], lab.filter],
      layout,
      paint,
    });
  }

  return { layers, ids: layers.map((l) => l.id), sources };
}

function pxAtZoom(w, lat, z) {
  if (typeof w === 'number') return w;
  if (w && Number.isFinite(w.m)) return w.m / metresPerPixel(z, lat);
  return 1;
}

function spacingValue(w, lat) {
  if (typeof w === 'number') return Math.max(1, w);
  if (w && Number.isFinite(w.m)) {
    return ['interpolate', ['exponential', 2], ['zoom'], 0, Math.max(1, pxAtZoom(w, lat, 0)), 24, Math.max(1, pxAtZoom(w, lat, 24))];
  }
  return 20;
}

/** Opacidad base por capa generada, para que el slider del panel multiplique. */
export function baseOpacityOf(layer) {
  const paint = layer.paint || {};
  const key =
    layer.type === 'fill' ? 'fill-opacity' : layer.type === 'circle' ? 'circle-opacity' : 'line-opacity';
  const v = paint[key];
  return typeof v === 'number' ? v : 1;
}

/**
 * Lo mismo para las capas importadas, pero conservando la opacidad por regla:
 * una categoría al 25 % tiene que seguir al 25 % después de tocar el
 * deslizador de la capa. Puede devolver una expresión.
 */
export function importedBaseOpacityOf(layer) {
  const paint = layer.paint || {};
  const key =
    layer.type === 'fill'
      ? 'fill-opacity'
      : layer.type === 'circle'
        ? 'circle-opacity'
        : layer.type === 'symbol'
          ? paint['text-opacity'] !== undefined
            ? 'text-opacity'
            : 'icon-opacity'
          : 'line-opacity';
  const v = paint[key];
  return v === undefined ? 1 : v;
}
