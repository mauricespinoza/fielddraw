/** Importar GeoTIFF: sistemas de coordenadas, descompresores y teselas. */
import { encodeGeoTiff } from '../src/geotiff.js';
import { crsFromEpsg, crsFromGeoKeys, makeTransform, towgs84For } from '../src/geotiffCrs.js';
import { TILE_PX, blobSource, openGeoTiffReader, pixelTransform, setupGeoTiffLib } from '../src/geotiffRead.js';
import { BW, TIFS } from './geotiffFixtures.mjs';

let fails = 0;
const ok = (name, cond, extra = '') => {
  if (cond) console.log(`  ok   ${name}`);
  else { fails++; console.log(`  FAIL ${name} ${extra}`); }
};

globalThis.Worker ??= class {}; // geotiff.js hereda de él al cargarse
const GeoTIFF = (await import('../vendor/geotiff.js')).default;
const proj4 = (await import('../vendor/proj4.js')).default;
setupGeoTiffLib(GeoTIFF);
const abrir = (blob, extra = {}) => openGeoTiffReader(blob, { GeoTIFF, proj4, ...extra });
const codigo = async (p) => { try { await p; return 'abrió'; } catch (e) { return e.code; } };

console.log('== sistemas de coordenadas ==');
{
  const metros = (a, b) => Math.hypot((a[0] - b[0]) * 88800, (a[1] - b[1]) * 111000);
  const P = [302000.5, 5897000.5];
  // Referencias calculadas con PROJ (pyproj), transformación EPSG para 36°–43,5° S.
  const casos = {
    32719: [-71.22668471722999, -37.05235751501125],
    24879: [-71.22885679553579, -37.05571495159163],
    29189: [-71.2274030701324, -37.052631439392506],
    5361: [-71.2266847172455, -37.0523575159963],
  };
  for (const [epsg, ref] of Object.entries(casos)) {
    const p = makeTransform(proj4, crsFromEpsg(epsg), P).toLonLat(P);
    ok(`EPSG:${epsg} a menos de 5 cm de PROJ`, metros(p, ref) < 0.05, `${metros(p, ref)} m`);
  }
  ok('PSAD56 cambia de parámetros con la latitud', towgs84For('PSAD56', -70, -24) !== towgs84For('PSAD56', -70, -30));
  ok('SIRGAS-Chile 2002 tiene los husos al revés', crsFromEpsg(5361).zone === 19 && crsFromEpsg(5362).zone === 18);
  const u = crsFromGeoKeys({ GTModelTypeGeoKey: 1, ProjectedCSTypeGeoKey: 32767, PCSCitationGeoKey: 'PSAD_1956_UTM_Zone_18S' });
  ok('UTM solo en el texto (ArcGIS)', u.zone === 18 && u.south && u.datum === 'PSAD56');
  ok('sin claves, null', crsFromGeoKeys(null) === null);
  const t = pixelTransform({ ModelPixelScale: [10, 10, 0], ModelTiepoint: [0, 0, 0, 100, 200, 0] }, { GTRasterTypeGeoKey: 2 });
  ok('PixelIsPoint corre medio píxel', t.c === 95 && t.f === 205);
}

console.log('== descompresores, contra archivos de GDAL ==');
{
  for (const [k, b64] of Object.entries(TIFS)) {
    const blob = new Blob([Buffer.from(b64, 'base64')]);
    const tiff = await GeoTIFF.GeoTIFF.fromSource(blobSource(blob));
    const img = await tiff.getImage(0);
    const [r, g, b] = await img.readRasters();
    let bien = true;
    for (let i = 0; i < 37 * 24; i++) {
      const [x, y] = [i % 37, Math.floor(i / 37)];
      if (k === 'lzw') bien &&= r[i] === x * 6 && g[i] === y * 10 && b[i] === (x * y) % 256;
      else bien &&= r[i] === Number(BW[i]);
    }
    ok(k, bien);
  }
}

console.log('== teselas ==');
{
  const W = 300;
  const H = 200;
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) rgba.set([(i % W) < 150 ? 200 : 20, Math.floor(i / W) < 100 ? 200 : 20, 90, 255], i * 4);
  const transform = { a: 10, b: 0, c: 300000, d: 0, e: -10, f: 5900000 };
  const blob = new Blob([await encodeGeoTiff({ rgba, width: W, height: H, transform, epsg: 32719 })]);
  const r = await abrir(blob);
  ok('nombra su sistema', r.info.crs === 'WGS 84 / UTM 19S');
  const tf = makeTransform(proj4, crsFromEpsg(32719), [301000, 5899000]);
  const color = async (este, norte, z) => {
    const [lon, lat] = tf.toLonLat([este, norte]);
    const n = 2 ** z;
    const x = ((lon + 180) / 360) * n;
    const y = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
    const t = await r.tile(z, Math.floor(x), Math.floor(y));
    if (!t) return [0, 0, 0, 0];
    const o = (Math.floor((y % 1) * TILE_PX) * TILE_PX + Math.floor((x % 1) * TILE_PX)) * 4;
    return [...t.slice(o, o + 4)];
  };
  for (const z of [r.info.maxzoom, r.info.maxzoom - 3]) {
    ok(`z${z}: esquina NO`, String(await color(300400, 5899600, z)) === '200,200,90,255');
    ok(`z${z}: esquina SE`, String(await color(302600, 5898400, z)) === '20,20,90,255');
    ok(`z${z}: fuera, transparente`, (await color(299500, 5899000, z))[3] === 0);
  }
  ok('lejos no hay tesela', (await r.tile(10, 0, 0)) === null);
  const otra = await abrir(blob, { derived: r.derived });
  ok('reabre con lo calculado antes', otra.info.maxzoom === r.info.maxzoom);
}

console.log('== lo que no se puede abrir se dice ==');
ok('no es TIFF', (await codigo(abrir(new Blob(['hola, no soy un tiff'])))) === 'FORMAT');
{
  const rgba = new Uint8ClampedArray(16).fill(255);
  const raro = await encodeGeoTiff({ rgba, width: 2, height: 2, transform: { a: 1, b: 0, c: 0, d: 0, e: -1, f: 0 }, epsg: 5880 });
  ok('EPSG desconocido', (await codigo(abrir(new Blob([raro])))) === 'UNKNOWN_CRS');
  const mal = await encodeGeoTiff({ rgba, width: 2, height: 2, transform: { a: 10, b: 0, c: 300000, d: 0, e: -10, f: 5900000 }, epsg: 4326 });
  ok('coordenadas que no calzan con su sistema', (await codigo(abrir(new Blob([mal])))) === 'FORMAT');
}

console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK');
process.exit(fails ? 1 : 0);
