/**
 * Simbología de QGIS → FieldDraw, proyectos .qgs y grupos de capas.
 *
 * Los QML de aquí reproducen la forma EXACTA de lo que escribe QGIS 3.40
 * (opciones `<Option type="Map">`, la cola «rgb:» de los colores, los
 * símbolos de los perfiles de elevación antes del renderer…), recortados a lo
 * que cada prueba necesita.
 */
import { parseXml, child, readOption } from '../src/gpkg/xml.js';
import { parseQgisFilter, qgisValueExpr } from '../src/gpkg/qgisExpr.js';
import { parseQML } from '../src/gpkg/qgisStyle.js';
import { parseQgisProject, flattenTree, parseDatasource } from '../src/gpkg/qgisProject.js';
import { matchProject, applyProjectToImported } from '../src/gpkg/index.js';
import { buildImportedLayers, importedBaseOpacityOf } from '../src/importedStyle.js';
import * as store from '../src/store.js';

let fails = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log(`  ok   ${name}`);
  else {
    fails++;
    console.log(`  FAIL ${name} ${extra}`);
  }
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const has = (v, s) => JSON.stringify(v).includes(s);

/* ------------------------------------------------------------------ XML */
console.log('== XML mínimo ==');
{
  const doc = parseXml(`<?xml version="1.0"?><!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>
<!-- comentario --><qgis a="1" b='dos &amp; tres'><x>texto &lt;ok&gt;</x><y/><z><![CDATA[<raw>]]></z></qgis>`);
  const q = child(doc, 'qgis');
  ok('raíz y atributos', q && q.attrs.a === '1' && q.attrs.b === 'dos & tres');
  ok('entidades en texto', child(q, 'x').text === 'texto <ok>');
  ok('autocerrada', child(q, 'y') && child(q, 'y').children.length === 0);
  ok('CDATA', child(q, 'z').text === '<raw>');
  let threw = false;
  try {
    parseXml('<a><b></a>');
  } catch {
    threw = true;
  }
  ok('etiquetas cruzadas lanzan', threw);
  const opt = parseXml(`<Option type="Map"><Option name="a" type="QString" value="1"/><Option name="p" type="Map"><Option name="angle" type="Map"><Option name="active" type="bool" value="true"/><Option name="field" type="QString" value="Trd/Strk"/><Option name="type" type="int" value="2"/></Option></Option></Option>`);
  const o = readOption(opt.children[0]);
  ok('Option Map anidado', o.a === '1' && o.p.angle.field === 'Trd/Strk' && o.p.angle.type === '2');
}

/* ----------------------------------------------------------- expresiones */
console.log('== expresiones QGIS ==');
{
  ok('IN', eq(parseQgisFilter(`"tipo" IN ('a', 'b')`), ['in', ['to-string', ['get', 'tipo']], ['literal', ['a', 'b']]]));
  ok('IS NULL', eq(parseQgisFilter(`"x" IS NULL`), ['==', ['get', 'x'], null]));
  ok('IS NOT NULL', eq(parseQgisFilter(`"x" is not null`), ['!=', ['get', 'x'], null]));
  ok('NOT', eq(parseQgisFilter(`NOT "a" = 'b'`), ['!', ['==', ['to-string', ['get', 'a']], 'b']]));
  ok('LIKE prefijo', has(parseQgisFilter(`"u" LIKE 'Ign%'`), '"index-of"'));
  ok('ILIKE contiene', has(parseQgisFilter(`"u" ILIKE '%toba%'`), '"downcase"'));
  ok('and/or en minúsculas', parseQgisFilter(`"a" = 1 and "b" = 2 or "c" = 3`)[0] === 'any');
  ok('espacios dobles (como en la carta)', eq(parseQgisFilter(`"SUBTIPO_DE" = 'Dextral' AND  "TIPO_OBS" =  'Inferida' `),
    ['all', ['==', ['to-string', ['get', 'SUBTIPO_DE']], 'Dextral'], ['==', ['to-string', ['get', 'TIPO_OBS']], 'Inferida']]));
  ok('comilla escapada', eq(parseQgisFilter(`"n" = 'O''Higgins'`), ['==', ['to-string', ['get', 'n']], "O'Higgins"]));
  ok('campo = NULL nunca es verdad', parseQgisFilter(`"a" = NULL`) === false);
  ok('concatenación de rótulo', has(qgisValueExpr(`"Nombre" || ' (' || "Codigo" || ')'`), '"concat"'));
  ok('aritmética de rotación', eq(qgisValueExpr(`"dip_dir" - 90`), ['-', ['to-number', ['get', 'dip_dir'], 0], 90]));
  ok('round(x, 1)', has(qgisValueExpr('round("dip", 1)'), '"round"'));
  ok('variable @ no soportada', qgisValueExpr('@map_scale') === undefined);
  ok('función desconocida', parseQgisFilter(`buffer($geometry, 10)`) === undefined);
}

/* ---------------------------------------------------------- QML de falla */
const PROFILE_JUNK = `<elevation><profileLineSymbol><symbol type="line" name="" alpha="1"><layer class="SimpleLine" enabled="1"><Option type="Map"><Option name="line_color" type="QString" value="255,0,0,255"/></Option></layer></symbol></profileLineSymbol></elevation>`;

const markerLine = (interval, angle = '180', offset = '0,-1.33333333333333326') => `
      <layer locked="0" enabled="1" class="MarkerLine" pass="0">
       <Option type="Map">
        <Option type="QString" value="${interval}" name="interval"/>
        <Option type="QString" value="MM" name="interval_unit"/>
        <Option type="QString" value="0" name="offset"/>
        <Option type="QString" value="Interval" name="placements"/>
        <Option type="QString" value="1" name="rotate"/>
       </Option>
       <symbol type="marker" name="@0@1" alpha="1">
        <layer enabled="1" class="SimpleMarker" pass="0">
         <Option type="Map">
          <Option type="QString" value="${angle}" name="angle"/>
          <Option type="QString" value="1,56,255,255,rgb:0.0039,0.2196,1,1" name="color"/>
          <Option type="QString" value="triangle" name="name"/>
          <Option type="QString" value="${offset}" name="offset"/>
          <Option type="QString" value="MM" name="offset_unit"/>
          <Option type="QString" value="no" name="outline_style"/>
          <Option type="QString" value="2.5" name="size"/>
          <Option type="QString" value="MM" name="size_unit"/>
         </Option>
        </layer>
       </symbol>
      </layer>`;

const lineLayer = (color, style, custom = '0', dash = '5;2') => `
      <layer enabled="1" class="SimpleLine" pass="0">
       <Option type="Map">
        <Option type="QString" value="square" name="capstyle"/>
        <Option type="QString" value="${dash}" name="customdash"/>
        <Option type="QString" value="MM" name="customdash_unit"/>
        <Option type="QString" value="bevel" name="joinstyle"/>
        <Option type="QString" value="${color}" name="line_color"/>
        <Option type="QString" value="${style}" name="line_style"/>
        <Option type="QString" value="0.5" name="line_width"/>
        <Option type="QString" value="MM" name="line_width_unit"/>
        <Option type="QString" value="${custom}" name="use_custom_dash"/>
       </Option>
      </layer>`;

const FAULTS_QML = `<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>
<qgis version="3.40.12-Bratislava" labelsEnabled="1" hasScaleBasedVisibilityFlag="0" minScale="100000000" maxScale="0">
 ${PROFILE_JUNK}
 <renderer-v2 type="RuleRenderer" symbollevels="0" enableorderby="0" forceraster="0">
  <rules key="{root}">
   <rule key="{a}" filter="&quot;SUBTIPO_DE&quot; = 'Inversa' AND  &quot;TIPO_OBS&quot; = 'Observada'" symbol="0" label="Inversa observada"/>
   <rule key="{b}" filter="&quot;SUBTIPO_DE&quot; = 'Inversa' AND  &quot;TIPO_OBS&quot; = 'Inferida'" symbol="1" label="Inversa inferida"/>
   <rule key="{c}" filter="&quot;SUBTIPO_DE&quot; = 'Normal'" symbol="2" label="Normal">
    <rule key="{c1}" filter="&quot;TIPO_OBS&quot; = 'Cubierta'" symbol="3" label="Normal cubierta"/>
   </rule>
   <rule key="{off}" symbol="4" checkstate="0"/>
   <rule key="{else}" filter="ELSE" symbol="5" label="Otras"/>
  </rules>
  <symbols>
   <symbol type="line" name="0" alpha="1">${lineLayer('1,56,255,255,rgb:0.0039,0.2196,1,1', 'solid')}${markerLine('12.75')}
   </symbol>
   <symbol type="line" name="1" alpha="1">${lineLayer('1,56,255,255', 'solid', '1', '3.5;2')}${markerLine('20')}
   </symbol>
   <symbol type="line" name="2" alpha="1">${lineLayer('0,30,254,255', 'solid')}</symbol>
   <symbol type="line" name="3" alpha="1">${lineLayer('0,30,254,255', 'dot')}</symbol>
   <symbol type="line" name="4" alpha="1">${lineLayer('255,1,204,255', 'solid')}</symbol>
   <symbol type="line" name="5" alpha="1">${lineLayer('0,0,0,255', 'solid')}</symbol>
  </symbols>
 </renderer-v2>
 <labeling type="simple">
  <settings calloutType="simple">
   <text-style fieldName="NOMBRE" isExpression="0" fontSize="10" fontSizeUnit="Point" textColor="50,50,50,255,rgb:0.19,0.19,0.19,1" textOpacity="1"/>
   <text-buffer bufferDraw="1" bufferSize="0.5" bufferSizeUnits="MM" bufferColor="250,250,250,255" bufferOpacity="1"/>
   <placement placement="2"/>
   <rendering scaleVisibility="0" scaleMin="0" scaleMax="0"/>
  </settings>
 </labeling>
 <layerOpacity>1</layerOpacity>
</qgis>`;

console.log('== QML: fallas con dientes (RuleRenderer) ==');
{
  const s = parseQML(FAULTS_QML, { kind: 'line' });
  ok('versión 2', s.version === 2 && s.rendererType === 'RuleRenderer');
  ok('los símbolos del perfil de elevación no se cuelan', s.rules.every((r) => r.symbol.layers[0].color !== '#ff0000'));
  ok('la regla apagada (checkstate=0) no se dibuja', !s.rules.some((r) => r.symbol.layers[0].color === '#ff01cc'),
    JSON.stringify(s.rules.map((r) => r.label)));
  ok('reglas anidadas: el hijo suma el filtro del padre',
    s.rules.some((r) => r.label === 'Normal cubierta' && has(r.filter, 'Normal') && has(r.filter, 'Cubierta')));
  const otras = s.rules.find((r) => r.label === 'Otras');
  ok('ELSE niega a sus hermanas', otras && otras.filter[0] === '!' && has(otras.filter, 'Inversa'), JSON.stringify(otras && otras.filter));
  const inv = s.rules.find((r) => r.label === 'Inversa observada');
  ok('pila de dos capas: línea + marcadores', inv.symbol.layers.length === 2 &&
    inv.symbol.layers[0].t === 'line' && inv.symbol.layers[1].t === 'markers');
  const m = inv.symbol.layers[1];
  ok('intervalo 12,75 mm en px', Math.abs(m.interval - 12.75 * 96 / 25.4) < 1e-6);
  ok('triángulo girado 180° y desplazado', m.marker.parts[0].shape === 'triangle' && m.marker.parts[0].angle === 180 &&
    Math.abs(m.marker.parts[0].offset[1] + 1.3333 * 96 / 25.4) < 0.01);
  ok('sin contorno (outline_style=no)', m.marker.parts[0].stroke === null);
  const infer = s.rules.find((r) => r.label === 'Inversa inferida').symbol.layers[0];
  ok('guiones a medida: mm / ancho', eq(infer.dash.map((d) => +d.toFixed(3)), [7, 4]), JSON.stringify(infer.dash));
  ok('rótulo por campo con halo', s.labels.length === 1 && s.labels[0].placement === 'line' && s.labels[0].halo &&
    Math.abs(s.labels[0].size - 10 * 96 / 72) < 1e-6);

  const { layers } = buildImportedLayers({ id: 'f', sourceId: 's', kind: 'line', style: s, lat: -23 });
  const markers = layers.filter((l) => l.type === 'symbol' && l.layout['symbol-placement'] === 'line' && l.layout['icon-image']);
  ok('capas de dientes a lo largo de la línea', markers.length === 2, `-> ${markers.length}`);
  ok('los dientes no se dan vuelta (keep-upright off)', markers.every((l) => l.layout['icon-keep-upright'] === false));
  ok('espaciado del renderer = intervalo', markers.some((l) => Math.abs(l.layout['symbol-spacing'] - 12.75 * 96 / 25.4) < 1e-6));
  const lastLine = layers.map((l) => l.type).lastIndexOf('line');
  const firstMarker = layers.findIndex((l) => l.layout && l.layout['icon-image']);
  ok('los dientes van encima de las líneas', firstMarker > lastLine);
  ok('una capa de rótulos al final', layers[layers.length - 1].layout['text-field'] !== undefined);
  ok('renderer por reglas: una capa por regla', layers.filter((l) => l.type === 'line').length === 5,
    `-> ${layers.filter((l) => l.type === 'line').length}`);
}

/* ------------------------------------------------ categorías y opacidad */
const fillSym = (name, color, style = 'solid', alpha = '1', extra = '') => `
   <symbol type="fill" name="${name}" alpha="${alpha}">
    <layer enabled="1" class="SimpleFill" pass="0">
     <Option type="Map">
      <Option type="QString" value="${color}" name="color"/>
      <Option type="QString" value="35,35,35,255,rgb:0.13,0.13,0.13,1" name="outline_color"/>
      <Option type="QString" value="solid" name="outline_style"/>
      <Option type="QString" value="0.26" name="outline_width"/>
      <Option type="QString" value="MM" name="outline_width_unit"/>
      <Option type="QString" value="${style}" name="style"/>
     </Option>
    </layer>${extra}
   </symbol>`;

const HATCH = `
    <layer enabled="1" class="LinePatternFill" pass="0">
     <Option type="Map">
      <Option type="QString" value="0,0,0,255,rgb:0,0,0,1" name="color"/>
      <Option type="QString" value="5" name="distance"/>
      <Option type="QString" value="MM" name="distance_unit"/>
      <Option type="QString" value="45" name="lineangle"/>
     </Option>
     <symbol type="line" name="@0@1" alpha="1">${lineLayer('0,0,0,255', 'solid')}</symbol>
    </layer>`;

console.log('== QML: categorías, NULL, opacidades, rayado ==');
{
  const qml = `<qgis version="3.40"><renderer-v2 type="categorizedSymbol" attr="codigo_geo">
  <categories>
   <category value="Salino Cuaternario" symbol="0" label="Salino Cuaternario" render="true" type="string"/>
   <category value="1" symbol="1" label="Uno" render="true" type="string"/>
   <category value="NULL" symbol="2" label="" render="true" type="string"/>
   <category value="" symbol="3" label="" render="false" type="string"/>
  </categories>
  <symbols>${fillSym('0', '255,255,255,255', 'solid', '0.856', HATCH)}${fillSym('1', '133,239,255,64,rgb:0.52,0.94,1,0.25')}${fillSym('2', '99,80,207,255', 'solid', '0.4')}${fillSym('3', '0,0,0,255')}</symbols>
 </renderer-v2><layerOpacity>0.5</layerOpacity></qgis>`;
  const s = parseQML(qml, { kind: 'polygon' });
  ok('categoría desactivada (render=false) fuera', s.rules.length === 3, `-> ${s.rules.length}`);
  ok('comparación como texto (1 = "1")', eq(s.rules[1].filter, ['==', ['to-string', ['get', 'codigo_geo']], '1']));
  ok('categoría NULL', has(s.rules[2].filter, 'null'));
  const sal = s.rules[0].symbol.layers;
  ok('relleno + contorno + rayado', sal.map((l) => l.t).join(',') === 'fill,line,pattern', sal.map((l) => l.t).join(','));
  ok('alfa del símbolo × opacidad de la capa', Math.abs(sal[0].opacity - 0.856 * 0.5) < 1e-6, String(sal[0].opacity));
  ok('alfa del color (64/255)', Math.abs(s.rules[1].symbol.layers[0].opacity - (64 / 255) * 0.5) < 1e-6);
  ok('rayado a 45° cada 5 mm', sal[2].pattern.kind === 'hatch' && sal[2].pattern.angle === 45 &&
    Math.abs(sal[2].pattern.spacing - 5 * 96 / 25.4) < 1e-6);
  const { layers } = buildImportedLayers({ id: 'u', sourceId: 's', kind: 'polygon', style: s });
  const fill = layers.find((l) => l.type === 'fill' && l.paint['fill-color']);
  ok('opacidad por categoría en la capa', fill.paint['fill-opacity'][0] === 'case');
  ok('la base de opacidad conserva la expresión (el deslizador no la pisa)', Array.isArray(importedBaseOpacityOf(fill)));
  ok('trama como fill-pattern', layers.some((l) => l.paint && String(l.paint['fill-pattern']).startsWith('qg-p-')));
}

console.log('== QML: marcadores, SVG no incrustado, rotación por campo ==');
{
  const qml = `<qgis version="3.40"><renderer-v2 type="singleSymbol"><symbols>
  <symbol type="marker" name="0" alpha="1">
   <layer enabled="1" class="SvgMarker" pass="0">
    <Option type="Map">
     <Option type="QString" value="0" name="angle"/>
     <Option type="QString" value="220,50,161,255" name="color"/>
     <Option type="QString" value="D:/Memoria D/Simbología SVG/6.02_bdg_incld_medium_blue.svg" name="name"/>
     <Option type="QString" value="5" name="size"/>
     <Option type="QString" value="MM" name="size_unit"/>
    </Option>
    <data_defined_properties><Option type="Map"><Option type="QString" value="" name="name"/>
     <Option type="Map" name="properties"><Option type="Map" name="angle">
      <Option type="bool" value="true" name="active"/><Option type="QString" value="Trd/Strk" name="field"/><Option type="int" value="2" name="type"/>
     </Option></Option><Option type="QString" value="collection" name="type"/></Option></data_defined_properties>
   </layer>
   <layer enabled="0" class="SimpleMarker" pass="0"><Option type="Map"><Option type="QString" value="star" name="name"/></Option></layer>
  </symbol></symbols></renderer-v2></qgis>`;
  const s = parseQML(qml, { kind: 'point' });
  const mk = s.rules[0].symbol.layers[0].marker;
  ok('capa deshabilitada (enabled=0) fuera', mk.parts.length === 1);
  ok('rotación por campo', eq(mk.rotation, ['to-number', ['get', 'Trd/Strk'], 0]));
  ok('SVG ausente → reemplazo de rumbo y manteo', mk.parts[0].image === null && mk.parts[0].hint === 'strike-dip');
  ok('se avisa del SVG que no viajó', s.warnings.some((w) => w.includes('6.02_bdg_incld_medium_blue.svg')));
  const { layers } = buildImportedLayers({ id: 'p', sourceId: 's', kind: 'point', style: s });
  ok('icon-rotate por campo, alineado al mapa', eq(layers[0].layout['icon-rotate'], mk.rotation) &&
    layers[0].layout['icon-rotation-alignment'] === 'map');
}

console.log('== QML: escala visible y unidades de mapa ==');
{
  const qml = `<qgis version="3.40" hasScaleBasedVisibilityFlag="1" minScale="250000" maxScale="5000"><renderer-v2 type="singleSymbol"><symbols>
   <symbol type="line" name="0" alpha="1"><layer enabled="1" class="SimpleLine"><Option type="Map">
    <Option type="QString" value="0,0,0,255" name="line_color"/><Option type="QString" value="20" name="line_width"/><Option type="QString" value="MapUnit" name="line_width_unit"/>
   </Option></layer></symbol></symbols></renderer-v2></qgis>`;
  const s = parseQML(qml, { kind: 'line', mapUnitMetres: 1 });
  ok('rango de escala', s.scale && s.scale.max === 250000 && s.scale.min === 5000);
  ok('ancho en metros', eq(s.rules[0].symbol.layers[0].width, { m: 20 }));
  const { layers } = buildImportedLayers({ id: 'l', sourceId: 's', kind: 'line', style: s, lat: -23 });
  ok('minzoom/maxzoom desde la escala', layers[0].minzoom > 8 && layers[0].maxzoom > layers[0].minzoom,
    `${layers[0].minzoom} ${layers[0].maxzoom}`);
  ok('ancho que crece con el zoom', layers[0].paint['line-width'][0] === 'interpolate');
  ok('hairline (0 mm) = 1 px', (() => {
    const q = qml.replace('value="20"', 'value="0"').replace('MapUnit', 'MM');
    return parseQML(q).rules[0].symbol.layers[0].width === 1;
  })());
}

/* ------------------------------------------------------------- proyecto */
const PROJECT = `<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>
<qgis projectname="SDA" version="3.40.12-Bratislava">
 <title>SDA</title>
 <layer-tree-group>
  <layer-tree-group name="Estructural" checked="Qt::Checked" expanded="1">
   <layer-tree-layer id="fallas_1" name="Fallas (QGIS)" checked="Qt::Checked" source="./SDA.gpkg|layername=Estructuras" providerKey="ogr"/>
   <layer-tree-layer id="planares_1" name="Planares" checked="Qt::Unchecked" source="./SDA.gpkg|layername=SDA_planares_Oct-Nov" providerKey="ogr"/>
  </layer-tree-group>
  <layer-tree-group name="Unidades" checked="Qt::Unchecked" expanded="0">
   <layer-tree-group name="Ignimbritas" checked="Qt::Checked" expanded="1">
    <layer-tree-layer id="atana_1" name="Atana" checked="Qt::Checked" source="./SDA.gpkg|layername=Ignimbrita Atana Plia" providerKey="ogr"/>
   </layer-tree-group>
  </layer-tree-group>
  <layer-tree-layer id="dem_1" name="DEM" checked="Qt::Checked" source="./dem.tif" providerKey="gdal"/>
 </layer-tree-group>
 <projectlayers>
  <maplayer type="vector" geometry="Line"><id>fallas_1</id><datasource>./SDA.gpkg|layername=Estructuras</datasource><layername>Estructuras</layername><provider encoding="UTF-8">ogr</provider>
   <renderer-v2 type="singleSymbol"><symbols><symbol type="line" name="0" alpha="1">${lineLayer('255,0,0,255', 'solid')}</symbol></symbols></renderer-v2>
   <layerOpacity>1</layerOpacity>
  </maplayer>
  <maplayer type="vector" geometry="Point"><id>planares_1</id><datasource>./SDA.gpkg|layername=SDA_planares_Oct-Nov</datasource><layername>SDA_planares_Oct-Nov</layername><provider>ogr</provider></maplayer>
  <maplayer type="vector" geometry="Polygon"><id>atana_1</id><datasource>./SDA.gpkg|layername=Ignimbrita Atana Plia</datasource><layername>Ignimbrita Atana Plia</layername><provider>ogr</provider>
   <renderer-v2 type="singleSymbol"><symbols>${fillSym('0', '225,154,180,255')}</symbols></renderer-v2>
  </maplayer>
  <maplayer type="raster"><id>dem_1</id><datasource>./dem.tif</datasource><layername>DEM</layername><provider>gdal</provider></maplayer>
 </projectlayers>
</qgis>`;

console.log('== proyecto QGIS: árbol, visibilidad efectiva, emparejado ==');
{
  ok('datasource con layername', eq(parseDatasource('./x/SDA.gpkg|layername=A B|subset=x'), {
    path: './x/SDA.gpkg', file: 'SDA.gpkg', layername: 'A B', layerid: null,
  }));
  const p = parseQgisProject(PROJECT);
  ok('capas del proyecto', p.layers.size === 4 && p.layers.get('fallas_1').source.layername === 'Estructuras');
  const flat = flattenTree(p.tree);
  ok('orden del panel, de arriba hacia abajo', eq(flat.map((f) => f.layerId), ['fallas_1', 'planares_1', 'atana_1', 'dem_1']));
  ok('capa desmarcada', flat[1].visible === false && flat[1].checked === false);
  ok('marcada dentro de grupo desmarcado → no se ve', flat[2].checked === true && flat[2].visible === false);
  ok('camino de grupos', eq(flat[2].groups.map((g) => g.name), ['Unidades', 'Ignimbritas']));

  const tables = new Map([
    ['Estructuras', { table: 'Estructuras', kind: 'line', fields: new Set(['NOMBRE']), mapUnitMetres: 1, qml: FAULTS_QML }],
    ['SDA_planares_Oct-Nov', { table: 'SDA_planares_Oct-Nov', kind: 'point', fields: new Set(), mapUnitMetres: 1, qml: null }],
    ['Ignimbrita Atana Plia', { table: 'Ignimbrita Atana Plia', kind: 'polygon', fields: new Set(), mapUnitMetres: 1, qml: null }],
    ['Sin usar', { table: 'Sin usar', kind: 'polygon', fields: new Set(), mapUnitMetres: 1, qml: null }],
  ]);
  const r = matchProject(p, tables, 'SDA.gpkg');
  ok('tres capas del gpkg emparejadas', r.matched.length === 3, `-> ${r.matched.length}`);
  ok('el raster queda fuera (otro archivo)', eq(r.outside, ['DEM']));
  ok('el nombre del panel de QGIS manda', r.matched[0].label === 'Fallas (QGIS)');
  ok('el estilo del proyecto manda sobre el del gpkg', r.matched[0].style.rules[0].symbol.layers[0].color === '#ff0000');
  ok('sin estilo en el proyecto, se usa el del gpkg o ninguno', r.matched[1].style === null);
  ok('visibilidad que traía la casilla', r.matched[1].visible === false && r.matched[2].visible === true);
  ok('la tabla que el proyecto no usa se sabe', !r.used.has('Sin usar'));
  const renombrado = matchProject(p, tables, 'SDA_v2.gpkg');
  ok('gpkg renombrado: se empareja por tabla', renombrado.matched.length === 3);

  const imported = [
    { id: 'g1', table: 'Estructuras', kind: 'line', sourceFile: 'SDA.gpkg', label: 'Estructuras', geojson: { features: [{ properties: { NOMBRE: 'x' } }] } },
    { id: 'g2', table: 'Ignimbrita Atana Plia', kind: 'polygon', sourceFile: 'SDA.gpkg', label: 'Atana', geojson: { features: [] } },
  ];
  const ap = applyProjectToImported(p, imported);
  ok('aplicar un .qgz a lo ya importado', ap.updates.length === 2 && ap.updates[0].id === 'g1' && ap.updates[1].groups.length === 2);
}

/* --------------------------------------------------------------- grupos */
console.log('== grupos de capas en el store ==');
{
  store.resetProject();
  const fc = { type: 'FeatureCollection', features: [] };
  store.addImportedLayers([
    { table: 'a', label: 'Fallas', kind: 'line', geojson: fc, visible: true, groups: [{ name: 'Estructural', checked: true, expanded: true }] },
    { table: 'b', label: 'Planares', kind: 'point', geojson: fc, visible: false, groups: [{ name: 'Estructural', checked: true, expanded: true }] },
    { table: 'c', label: 'Atana', kind: 'polygon', geojson: fc, visible: true, groups: [{ name: 'Unidades', checked: false }, { name: 'Ign', checked: true }] },
    { table: 'd', label: 'Suelta', kind: 'polygon', geojson: fc },
  ]);
  let st = store.getState();
  const imp = st.layers.filter((l) => l.kind === 'imported');
  ok('cuatro filas importadas en orden', eq(imp.map((l) => l.label), ['Fallas', 'Planares', 'Atana', 'Suelta']));
  ok('tres grupos (uno anidado)', st.layerGroups.length === 3 && st.layerGroups.some((g) => g.parentId));
  ok('casilla de la capa respetada', imp[1].visible === false);
  ok('grupo apagado oculta a sus capas sin tocar su casilla',
    imp[2].visible === true && store.layerEffectiveVisible(imp[2]) === false);
  const unidades = st.layerGroups.find((g) => g.name === 'Unidades');
  store.setGroupVisible(unidades.id, true);
  ok('encender el grupo devuelve la capa', store.layerEffectiveVisible(store.getState().layers.find((l) => l.label === 'Atana')));

  // Mover: la suelta sube y salta el bloque entero de «Unidades».
  const suelta = imp[3];
  store.moveLayer(suelta.id, -1);
  st = store.getState();
  ok('una capa suelta salta un grupo entero',
    eq(st.layers.filter((l) => l.kind === 'imported').map((l) => l.label), ['Fallas', 'Planares', 'Suelta', 'Atana']));
  // Una agrupada no sale de su grupo con las flechas.
  ok('la primera de un grupo no puede subir', !store.canMoveLayer(imp[0].id, -1));
  store.moveLayer(imp[0].id, 1);
  ok('dentro del grupo sí se reordena',
    eq(store.getState().layers.filter((l) => l.kind === 'imported').map((l) => l.label).slice(0, 2), ['Planares', 'Fallas']));

  // Meter la suelta en «Estructural»: se muda junto a sus capas.
  const estructural = store.getState().layerGroups.find((g) => g.name === 'Estructural');
  store.setLayerGroup(suelta.id, estructural.id);
  st = store.getState();
  const orden = st.layers.filter((l) => l.kind === 'imported');
  ok('al entrar en un grupo queda en su bloque',
    eq(orden.map((l) => l.label), ['Planares', 'Fallas', 'Suelta', 'Atana']) && orden[2].groupId === estructural.id);

  // Mover un grupo entero.
  store.moveGroup(estructural.id, 1);
  ok('mover el grupo mueve el bloque',
    eq(store.getState().layers.filter((l) => l.kind === 'imported').map((l) => l.label), ['Atana', 'Planares', 'Fallas', 'Suelta']));

  // Nuevo grupo desde una capa.
  const atana = store.getState().layers.find((l) => l.label === 'Atana');
  const ign = atana.groupId;
  const nuevo = store.setLayerGroup(atana.id, null, { newName: 'Mis ignimbritas', parentId: ign });
  st = store.getState();
  ok('grupo nuevo, anidado donde estaba la capa', st.layerGroups.find((g) => g.id === nuevo).parentId === ign);
  ok('el grupo que se queda vacío desaparece… salvo si tiene subgrupos', st.layerGroups.some((g) => g.id === ign));

  // Persistencia: va todo en la misma lista.
  const saved = store.currentLayerState();
  ok('los grupos viajan en el estado de capas', saved.some((x) => x.group && x.name === 'Mis ignimbritas'));
  ok('y cada capa lleva su groupId', saved.some((x) => x.groupId === nuevo));

  // Deshacer el grupo.
  store.ungroup(estructural.id);
  st = store.getState();
  ok('desagrupar deja las capas sueltas', !st.layerGroups.some((g) => g.id === estructural.id) &&
    st.layers.filter((l) => ['Planares', 'Fallas', 'Suelta'].includes(l.label)).every((l) => !l.groupId));

  // Restaurar en limpio: mismo orden y mismos grupos.
  const capas = st.imported;
  const estado = store.currentLayerState();
  store.resetProject();
  store.restoreImportedLayers(capas);
  store.applyLayerState(estado);
  st = store.getState();
  ok('restaurar devuelve orden y grupos',
    eq(st.layers.filter((l) => l.kind === 'imported').map((l) => l.label), ['Atana', 'Planares', 'Fallas', 'Suelta']) &&
      st.layers.find((l) => l.label === 'Atana').groupId === nuevo);

  // Quitar un grupo con sus capas.
  store.removeGroupWithLayers(st.layerGroups.find((g) => g.name === 'Unidades').id);
  st = store.getState();
  ok('quitar el grupo quita sus capas', !st.imported.some((l) => l.label === 'Atana') && !st.layerGroups.length);
}

console.log(fails === 0 ? '\nTODO OK' : `\n${fails} FALLOS`);
process.exit(fails === 0 ? 0 : 1);
