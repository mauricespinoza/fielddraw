import {
  CERTAINTY_BY_ID,
  LINE_TYPE_BY_ID,
  POLYGON_TYPE_BY_ID,
  effectiveLineColor,
  effectiveLineWeight,
} from '../symbology.js';

/**
 * Simbología QGIS: generación (al exportar) y lectura (al importar).
 *
 * QGIS guarda los estilos dentro del propio GeoPackage, en una tabla
 * `layer_styles`, con `styleQML` (nativo, completo) y `styleSLD` (estándar,
 * más pobre). Escribimos ambos: si nuestro QML tuviera algún detalle mal, el
 * SLD sirve de red de seguridad.
 */

const uuid = () =>
  `{${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(16).slice(2)}}`;

const xmlEscape = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

function hexToRgba(hex, alpha = 255) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return `0,0,0,${alpha}`;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha}`;
}

/** El grado de certeza mapea 1:1 a los estilos de línea nativos de QGIS. */
const QGIS_LINE_STYLE = { observed: 'solid', inferred: 'dash', covered: 'dot' };

/* ============================================================== GENERACIÓN */

function simpleLineLayer(color, widthMm, lineStyle) {
  return `        <layer class="SimpleLine" enabled="1" locked="0" pass="0">
          <Option type="Map">
            <Option name="capstyle" type="QString" value="round"/>
            <Option name="joinstyle" type="QString" value="round"/>
            <Option name="line_color" type="QString" value="${hexToRgba(color)}"/>
            <Option name="line_style" type="QString" value="${lineStyle}"/>
            <Option name="line_width" type="QString" value="${widthMm}"/>
            <Option name="line_width_unit" type="QString" value="MM"/>
            <Option name="offset" type="QString" value="0"/>
            <Option name="offset_unit" type="QString" value="MM"/>
            <Option name="use_custom_dash" type="QString" value="0"/>
          </Option>
        </layer>`;
}

function simpleFillLayer(color, outlineColor, outlineWidthMm, outlineStyle) {
  return `        <layer class="SimpleFill" enabled="1" locked="0" pass="0">
          <Option type="Map">
            <Option name="color" type="QString" value="${hexToRgba(color, 115)}"/>
            <Option name="outline_color" type="QString" value="${hexToRgba(outlineColor)}"/>
            <Option name="outline_style" type="QString" value="${outlineStyle}"/>
            <Option name="outline_width" type="QString" value="${outlineWidthMm}"/>
            <Option name="outline_width_unit" type="QString" value="MM"/>
            <Option name="style" type="QString" value="solid"/>
          </Option>
        </layer>`;
}

function wrapSymbol(name, type, layersXml) {
  return `      <symbol name="${name}" type="${type}" alpha="1" clip_to_extent="1" force_rhr="0" frame_rate="10" is_animated="0">
${layersXml}
      </symbol>`;
}

/**
 * Renderer basado en reglas: una regla por combinación tipo × certeza
 * presente en los datos. Así la leyenda que ve el geólogo en QGIS es
 * exactamente la de su mapa, sin categorías vacías.
 */
function buildRuleQML({ combos, geometryType, symbolFor, symbolType }) {
  const rules = [];
  const symbols = [];
  combos.forEach((combo, i) => {
    const filter = `&quot;type&quot; = '${combo.type}' AND &quot;certainty&quot; = '${combo.certainty}'`;
    rules.push(
      `      <rule key="${uuid()}" symbol="${i}" label="${xmlEscape(combo.label)}" filter="${filter}"/>`,
    );
    symbols.push(wrapSymbol(String(i), symbolType, symbolFor(combo)));
  });

  return `<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>
<qgis version="3.34.0" styleCategories="Symbology">
  <renderer-v2 type="RuleRenderer" forceraster="0" symbollevels="0" enableorderby="0" referencescale="-1">
    <rules key="${uuid()}">
${rules.join('\n')}
    </rules>
    <symbols>
${symbols.join('\n')}
    </symbols>
  </renderer-v2>
  <layerGeometryType>${geometryType}</layerGeometryType>
</qgis>`;
}

/**
 * `ornaments` es el estilo editable: si el usuario cambió el color de una falla
 * o de un pliegue, el QML tiene que llevar ese, no el del catálogo. Lo que se
 * abre en QGIS debe verse como lo que se dejó en la tablet.
 */
export function buildLineQML(combos, ornaments) {
  return buildRuleQML({
    combos,
    geometryType: 1,
    symbolType: 'line',
    symbolFor: (c) => {
      const widthMm = (0.5 * effectiveLineWeight(c.type, ornaments)).toFixed(2);
      return simpleLineLayer(
        effectiveLineColor(c.type, ornaments),
        widthMm,
        QGIS_LINE_STYLE[c.certainty] || 'solid',
      );
    },
  });
}

/** `units` son las definidas por el usuario; sin ellas se usa el catálogo base. */
export function buildPolygonQML(combos, units) {
  const colorOf = (id) => {
    const u = units && units.find((x) => x.id === id);
    if (u) return u.color;
    const t = POLYGON_TYPE_BY_ID.get(id);
    return t ? t.color : '#999999';
  };
  return buildRuleQML({
    combos,
    geometryType: 2,
    symbolType: 'fill',
    symbolFor: (c) => {
      const color = colorOf(c.type);
      return simpleFillLayer(color, shade(color), '0.4', QGIS_LINE_STYLE[c.certainty] || 'solid');
    },
  });
}

/**
 * Marcador simple de QGIS con forma de línea. Es la pieza con la que se arma
 * el símbolo de rumbo/manteo: una línea larga para el rumbo y una corta,
 * girada 90° y desplazada, para el tic de manteo.
 */
function lineMarkerLayer({ color, sizeMm, angle, offset, widthMm = '0.4' }) {
  return `        <layer class="SimpleMarker" enabled="1" locked="0" pass="0">
          <Option type="Map">
            <Option name="angle" type="QString" value="${angle}"/>
            <Option name="color" type="QString" value="${hexToRgba(color)}"/>
            <Option name="horizontal_anchor_point" type="QString" value="1"/>
            <Option name="joinstyle" type="QString" value="bevel"/>
            <Option name="name" type="QString" value="line"/>
            <Option name="offset" type="QString" value="${offset}"/>
            <Option name="offset_unit" type="QString" value="MM"/>
            <Option name="outline_color" type="QString" value="${hexToRgba(color)}"/>
            <Option name="outline_style" type="QString" value="solid"/>
            <Option name="outline_width" type="QString" value="${widthMm}"/>
            <Option name="outline_width_unit" type="QString" value="MM"/>
            <Option name="size" type="QString" value="${sizeMm}"/>
            <Option name="size_unit" type="QString" value="MM"/>
            <Option name="vertical_anchor_point" type="QString" value="1"/>
          </Option>
        </layer>`;
}

/** Círculo hueco: el símbolo de un plano horizontal, que no tiene rumbo. */
function circleMarkerLayer(color, sizeMm) {
  return `        <layer class="SimpleMarker" enabled="1" locked="0" pass="0">
          <Option type="Map">
            <Option name="angle" type="QString" value="0"/>
            <Option name="color" type="QString" value="0,0,0,0"/>
            <Option name="name" type="QString" value="circle"/>
            <Option name="offset" type="QString" value="0,0"/>
            <Option name="outline_color" type="QString" value="${hexToRgba(color)}"/>
            <Option name="outline_style" type="QString" value="solid"/>
            <Option name="outline_width" type="QString" value="0.4"/>
            <Option name="outline_width_unit" type="QString" value="MM"/>
            <Option name="size" type="QString" value="${sizeMm}"/>
            <Option name="size_unit" type="QString" value="MM"/>
          </Option>
        </layer>`;
}

/**
 * Rotación por dato aplicada al SÍMBOLO entero y no a cada capa.
 *
 * Es la diferencia que hace que el símbolo funcione: QGIS, al rotar un símbolo
 * de marcador por dato, gira también los desplazamientos de sus capas. Poner la
 * rotación capa a capa giraría cada trazo sobre su propio centro y el tic se
 * quedaría donde estaba, apuntando a cualquier lado.
 */
const ANGLE_FROM_STRIKE = `      <data_defined_properties>
        <Option type="Map">
          <Option name="name" type="QString" value=""/>
          <Option name="properties" type="Map">
            <Option name="angle" type="Map">
              <Option name="active" type="bool" value="true"/>
              <Option name="expression" type="QString" value="&quot;strike&quot;"/>
              <Option name="type" type="int" value="3"/>
            </Option>
          </Option>
          <Option name="type" type="QString" value="collection"/>
        </Option>
      </data_defined_properties>`;

function markerSymbol(name, layersXml, rotate) {
  return `      <symbol name="${name}" type="marker" alpha="1" clip_to_extent="1" force_rhr="0" frame_rate="10" is_animated="0">
${rotate ? `${ANGLE_FROM_STRIKE}\n` : ''}${layersXml}
      </symbol>`;
}

/**
 * QML de las medidas estructurales: una regla por tipo de superficie × variante
 * del símbolo, con los mismos umbrales que usa la app.
 *
 * Las variantes se separan en reglas y no en una sola con expresiones porque un
 * plano horizontal no lleva tic —no hay dirección de manteo que dibujar— y uno
 * vertical lo lleva a los dos lados. Son tres símbolos distintos, no uno con
 * parámetros.
 */
export function buildPointQML(types, { horizontalMax = 3, verticalMin = 87 } = {}) {
  const rules = [];
  const symbols = [];
  const push = (filtro, label, layersXml, rotate) => {
    const i = symbols.length;
    rules.push(
      `      <rule key="${uuid()}" symbol="${i}" label="${xmlEscape(label)}" filter="${filtro}"/>`,
    );
    symbols.push(markerSymbol(String(i), layersXml, rotate));
  };

  const campoDip = '&quot;dip&quot;';
  for (const t of types) {
    const color = t.color;
    const tipo = `&quot;type&quot; = '${t.id}'`;

    push(
      `${tipo} AND ${campoDip} <= ${horizontalMax}`,
      `${t.label} — horizontal`,
      [circleMarkerLayer(color, '2.4'), lineMarkerLayer({ color, sizeMm: '3.4', angle: '0', offset: '0,0' }), lineMarkerLayer({ color, sizeMm: '3.4', angle: '90', offset: '0,0' })].join('\n'),
      false,
    );
    push(
      `${tipo} AND ${campoDip} >= ${verticalMin}`,
      `${t.label} — vertical`,
      [
        lineMarkerLayer({ color, sizeMm: '5', angle: '0', offset: '0,0', widthMm: '0.5' }),
        lineMarkerLayer({ color, sizeMm: '1.6', angle: '90', offset: '0.8,0' }),
        lineMarkerLayer({ color, sizeMm: '1.6', angle: '90', offset: '-0.8,0' }),
      ].join('\n'),
      true,
    );
    push(
      `${tipo} AND ${campoDip} > ${horizontalMax} AND ${campoDip} < ${verticalMin}`,
      `${t.label} — inclined`,
      [
        lineMarkerLayer({ color, sizeMm: '5', angle: '0', offset: '0,0' }),
        lineMarkerLayer({ color, sizeMm: '1.8', angle: '90', offset: '0.9,0' }),
      ].join('\n'),
      true,
    );
  }

  return `<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>
<qgis version="3.34.0" styleCategories="Symbology|Labeling">
  <renderer-v2 type="RuleRenderer" forceraster="0" symbollevels="0" enableorderby="0" referencescale="-1">
    <rules key="${uuid()}">
${rules.join('\n')}
    </rules>
    <symbols>
${symbols.join('\n')}
    </symbols>
  </renderer-v2>
  <labeling type="simple">
    <settings>
      <text-style fieldName="if(&quot;dip&quot; &lt;= ${horizontalMax}, '', format_number(&quot;dip&quot;, 0))" isExpression="1" fontFamily="Arial" fontSize="8" textColor="0,0,0,255">
        <text-buffer bufferDraw="1" bufferSize="0.8" bufferColor="255,255,255,255"/>
      </text-style>
      <placement placement="1" dist="1.6" quadOffset="3"/>
    </settings>
  </labeling>
  <layerGeometryType>0</layerGeometryType>
</qgis>`;
}

/**
 * Marcador relleno con borde oscuro: el símbolo de un punto de control.
 * `shape` es el nombre del SimpleMarker de QGIS (circle, square, star…).
 */
function filledCircleMarkerLayer(color, sizeMm = '3', shape = 'circle') {
  return `        <layer class="SimpleMarker" enabled="1" locked="0" pass="0">
          <Option type="Map">
            <Option name="angle" type="QString" value="0"/>
            <Option name="color" type="QString" value="${hexToRgba(color)}"/>
            <Option name="name" type="QString" value="${xmlEscape(shape)}"/>
            <Option name="offset" type="QString" value="0,0"/>
            <Option name="outline_color" type="QString" value="${hexToRgba(shade(color, 0.45))}"/>
            <Option name="outline_style" type="QString" value="solid"/>
            <Option name="outline_width" type="QString" value="0.3"/>
            <Option name="outline_width_unit" type="QString" value="MM"/>
            <Option name="size" type="QString" value="${sizeMm}"/>
            <Option name="size_unit" type="QString" value="MM"/>
          </Option>
        </layer>`;
}

/**
 * QML de los puntos de control: una regla por UNIDAD, con el color de esa
 * unidad, y el rótulo del campo que se eligió en la app.
 *
 * Se categoriza por el NOMBRE de la unidad y no por su id porque el id no viaja
 * a la tabla: quien abra la capa en QGIS lee «Abanico» en la leyenda, que es lo
 * que necesita para armar la carta, y no un identificador interno.
 *
 * La regla ELSE del final no es un descarte: un punto de control sin unidad es
 * un punto legítimo —se estuvo ahí y todavía no se sabe de qué unidad es— y sin
 * ella desaparecería del mapa en vez de dibujarse en gris.
 *
 * @param {Array<{value: string, label: string, color: string}>} unidades
 * @param {?string} labelColumn columna por la que rotular, o null para no rotular
 */
export function buildControlPointQML(
  unidades,
  labelColumn,
  noUnitColor = '#b0bec5',
  shape = 'circle',
) {
  const rules = [];
  const symbols = [];
  unidades.forEach((u, i) => {
    rules.push(
      `      <rule key="${uuid()}" symbol="${i}" label="${xmlEscape(u.label)}" filter="&quot;unit&quot; = '${String(u.value).replace(/'/g, "''")}'"/>`,
    );
    symbols.push(markerSymbol(String(i), filledCircleMarkerLayer(u.color, '3', shape), false));
  });
  const iElse = symbols.length;
  rules.push(`      <rule key="${uuid()}" symbol="${iElse}" label="No unit" filter="ELSE"/>`);
  symbols.push(markerSymbol(String(iElse), filledCircleMarkerLayer(noUnitColor, '3', shape), false));

  const labeling = labelColumn
    ? `
  <labeling type="simple">
    <settings>
      <text-style fieldName="${xmlEscape(labelColumn)}" isExpression="0" fontFamily="Arial" fontSize="8" textColor="0,0,0,255">
        <text-buffer bufferDraw="1" bufferSize="0.8" bufferColor="255,255,255,255"/>
      </text-style>
      <placement placement="1" dist="1.6" quadOffset="3"/>
    </settings>
  </labeling>`
    : '';

  return `<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>
<qgis version="3.34.0" styleCategories="Symbology|Labeling">
  <renderer-v2 type="RuleRenderer" forceraster="0" symbollevels="0" enableorderby="0" referencescale="-1">
    <rules key="${uuid()}">
${rules.join('\n')}
    </rules>
    <symbols>
${symbols.join('\n')}
    </symbols>
  </renderer-v2>${labeling}
  <layerGeometryType>0</layerGeometryType>
</qgis>`;
}

/** SLD de los puntos de control: la forma elegida, del color de cada unidad. */
export function buildControlPointSLD(unidades, wellKnownName = 'circle') {
  const reglas = unidades
    .map(
      (u) => `      <se:Rule>
        <se:Name>${xmlEscape(u.label)}</se:Name>
        <ogc:Filter xmlns:ogc="http://www.opengis.net/ogc">
          <ogc:PropertyIsEqualTo>
            <ogc:PropertyName>unit</ogc:PropertyName>
            <ogc:Literal>${xmlEscape(u.value)}</ogc:Literal>
          </ogc:PropertyIsEqualTo>
        </ogc:Filter>
        <se:PointSymbolizer>
          <se:Graphic>
            <se:Mark>
              <se:WellKnownName>${xmlEscape(wellKnownName)}</se:WellKnownName>
              <se:Fill>
                <se:SvgParameter name="fill">${u.color}</se:SvgParameter>
              </se:Fill>
              <se:Stroke>
                <se:SvgParameter name="stroke">${shade(u.color, 0.45)}</se:SvgParameter>
                <se:SvgParameter name="stroke-width">1</se:SvgParameter>
              </se:Stroke>
            </se:Mark>
            <se:Size>10</se:Size>
          </se:Graphic>
        </se:PointSymbolizer>
      </se:Rule>`,
    )
    .join('\n');
  return sldDocument('geol_control_points', reglas);
}

/**
 * SLD de las medidas. Es la red de seguridad del QML y por eso es más pobre:
 * SLD no tiene un marcador con forma de línea, así que se usa una cruz rotada
 * por el rumbo — se pierde el tic de manteo, pero la orientación se conserva.
 */
export function buildPointSLD(types) {
  const reglas = types
    .map(
      (t) => `      <se:Rule>
        <se:Name>${xmlEscape(t.label)}</se:Name>
        <ogc:Filter xmlns:ogc="http://www.opengis.net/ogc">
          <ogc:PropertyIsEqualTo>
            <ogc:PropertyName>type</ogc:PropertyName>
            <ogc:Literal>${xmlEscape(t.id)}</ogc:Literal>
          </ogc:PropertyIsEqualTo>
        </ogc:Filter>
        <se:PointSymbolizer>
          <se:Graphic>
            <se:Mark>
              <se:WellKnownName>cross</se:WellKnownName>
              <se:Stroke>
                <se:SvgParameter name="stroke">${t.color}</se:SvgParameter>
                <se:SvgParameter name="stroke-width">1.2</se:SvgParameter>
              </se:Stroke>
            </se:Mark>
            <se:Size>14</se:Size>
            <se:Rotation>
              <ogc:PropertyName>strike</ogc:PropertyName>
            </se:Rotation>
          </se:Graphic>
        </se:PointSymbolizer>
      </se:Rule>`,
    )
    .join('\n');
  return sldDocument('geol_points', reglas);
}

const SLD_DASH = { observed: null, inferred: '6 3', covered: '1 3' };

function sldRules(combos, symbolizer) {
  return combos
    .map(
      (c) => `      <se:Rule>
        <se:Name>${xmlEscape(c.label)}</se:Name>
        <se:Description><se:Title>${xmlEscape(c.label)}</se:Title></se:Description>
        <ogc:Filter xmlns:ogc="http://www.opengis.net/ogc">
          <ogc:And>
            <ogc:PropertyIsEqualTo>
              <ogc:PropertyName>type</ogc:PropertyName>
              <ogc:Literal>${xmlEscape(c.type)}</ogc:Literal>
            </ogc:PropertyIsEqualTo>
            <ogc:PropertyIsEqualTo>
              <ogc:PropertyName>certainty</ogc:PropertyName>
              <ogc:Literal>${xmlEscape(c.certainty)}</ogc:Literal>
            </ogc:PropertyIsEqualTo>
          </ogc:And>
        </ogc:Filter>
${symbolizer(c)}
      </se:Rule>`,
    )
    .join('\n');
}

function sldDocument(layerName, rulesXml) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor xmlns="http://www.opengis.net/sld" xmlns:se="http://www.opengis.net/se" xmlns:ogc="http://www.opengis.net/ogc" version="1.1.0">
  <NamedLayer>
    <se:Name>${xmlEscape(layerName)}</se:Name>
    <UserStyle>
      <se:Name>FieldDraw</se:Name>
      <se:FeatureTypeStyle>
${rulesXml}
      </se:FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>`;
}

export function buildLineSLD(combos, ornaments) {
  return sldDocument(
    'geol_lines',
    sldRules(combos, (c) => {
      const dash = SLD_DASH[c.certainty];
      return `        <se:LineSymbolizer>
          <se:Stroke>
            <se:SvgParameter name="stroke">${effectiveLineColor(c.type, ornaments)}</se:SvgParameter>
            <se:SvgParameter name="stroke-width">${(2 * effectiveLineWeight(c.type, ornaments)).toFixed(2)}</se:SvgParameter>
            <se:SvgParameter name="stroke-linecap">round</se:SvgParameter>${
              dash ? `\n            <se:SvgParameter name="stroke-dasharray">${dash}</se:SvgParameter>` : ''
            }
          </se:Stroke>
        </se:LineSymbolizer>`;
    }),
  );
}

export function buildPolygonSLD(combos) {
  return sldDocument(
    'geol_polygons',
    sldRules(combos, (c) => {
      const t = POLYGON_TYPE_BY_ID.get(c.type);
      const color = t ? t.color : '#999999';
      const dash = SLD_DASH[c.certainty];
      return `        <se:PolygonSymbolizer>
          <se:Fill>
            <se:SvgParameter name="fill">${color}</se:SvgParameter>
            <se:SvgParameter name="fill-opacity">0.45</se:SvgParameter>
          </se:Fill>
          <se:Stroke>
            <se:SvgParameter name="stroke">${shade(color)}</se:SvgParameter>
            <se:SvgParameter name="stroke-width">1.5</se:SvgParameter>${
              dash ? `\n            <se:SvgParameter name="stroke-dasharray">${dash}</se:SvgParameter>` : ''
            }
          </se:Stroke>
        </se:PolygonSymbolizer>`;
    }),
  );
}

/** Etiqueta legible de una combinación tipo × certeza. */
export function comboLabel(type, certainty) {
  const t = LINE_TYPE_BY_ID.get(type) || POLYGON_TYPE_BY_ID.get(type);
  const c = CERTAINTY_BY_ID.get(certainty);
  return `${t ? t.label : type} — ${c ? c.label.toLowerCase() : certainty}`;
}

function shade(hex, factor = 0.62) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/* ================================================================= LECTURA */

// La lectura vive en `qgisStyle.js` (sin DOM, para poder probarla en Node);
// se reexporta aquí para no romper a quien la importaba de este módulo.
export { parseQML, parseQgisColor } from './qgisStyle.js';
export { parseQgisFilter } from './qgisExpr.js';
