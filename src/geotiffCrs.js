/**
 * En qué sistema de coordenadas viene un GeoTIFF, dicho para proj4.
 *
 * Un GeoTIFF declara su sistema con un código EPSG y proj4 no trae la base de
 * datos EPSG: aquí se traducen los que aparecen en la cartografía con la que
 * se trabaja —UTM en WGS84, SIRGAS, SIRGAS-Chile, PSAD56 y SAD69, geográficas
 * y Web Mercator—. Lo que no se reconoce se dice, en vez de adivinar.
 *
 * EL DATUM IMPORTA. PSAD56 y SAD69 no son WGS84 con otro nombre: en Chile la
 * misma coordenada UTM cae del orden de 400 m y 80 m más allá. La
 * transformación oficial además cambia con la latitud, así que se elige la de
 * la franja donde está el mapa, con los parámetros del registro EPSG (los
 * mismos que usa QGIS). Su exactitud es la que declara EPSG: ±17 m en PSAD56
 * y ±4 a 7 m en SAD69.
 *
 * Módulo puro: sin DOM ni proj4, se prueba en Node.
 */

/** Franjas de Chile: [latitud sur, latitud norte, towgs84]. */
const CHILE = {
  // EPSG:PSAD56 to WGS 84 (15), (16) y (17)
  PSAD56: [
    [-26, -17.5, '-302,272,-360'],
    [-36, -26, '-328,340,-329'],
    [-43.5, -36, '-352,403,-287'],
  ],
  // EPSG:SAD69 to WGS 84 (17), (18), (19) y (20)
  SAD69: [
    [-32, -17.5, '-59,-11,-52'],
    [-36, -32, '-64,0,-32'],
    [-43.5, -36, '-72,10,-32'],
    [-56, -52, '-79,13,-14'],
  ],
};

/** Fuera de Chile, o entre franjas: la media sudamericana de EPSG. */
const MEDIA = { PSAD56: '-288,175,-376', SAD69: '-57,1,-41' };

const DATUMS = {
  WGS84: { label: 'WGS 84', proj: '+datum=WGS84' },
  // Coinciden con WGS84 a nivel de decímetros: irrelevante para mapear.
  GRS80: { label: 'SIRGAS', proj: '+ellps=GRS80 +towgs84=0,0,0' },
  PSAD56: { label: 'PSAD56', proj: '+ellps=intl' },
  SAD69: { label: 'SAD69', proj: '+ellps=aust_SA' },
  NAD27: { label: 'NAD27', proj: '+ellps=clrk66 +towgs84=-8,160,176' },
  WGS72: { label: 'WGS 72', proj: '+ellps=WGS72 +towgs84=0,0,4.5,0,0,0.554,0.219' },
};

/** `towgs84` para un datum clásico en una posición (lon/lat aproximadas). */
export function towgs84For(datum, lon, lat) {
  if (!MEDIA[datum]) return null;
  if (lon > -76 && lon < -66) {
    const f = CHILE[datum].find(([s, n]) => lat >= s && lat < n);
    if (f) return f[2];
  }
  return MEDIA[datum];
}

const utm = (datum, zone, south) => ({ kind: 'utm', datum, zone, south });
const geo = (datum) => ({ kind: 'geographic', datum });

/** Rangos de códigos EPSG de UTM: [primero, último, huso del primero, sur, datum]. */
const RANGOS_UTM = [
  [32601, 32660, 1, false, 'WGS84'],
  [32701, 32760, 1, true, 'WGS84'],
  [32201, 32260, 1, false, 'WGS72'],
  [32301, 32360, 1, true, 'WGS72'],
  [24817, 24821, 17, false, 'PSAD56'],
  [24877, 24882, 17, true, 'PSAD56'],
  [29168, 29172, 18, false, 'SAD69'],
  [29187, 29195, 17, true, 'SAD69'],
  [31965, 31976, 11, false, 'GRS80'], // SIRGAS 2000
  [31977, 31985, 17, true, 'GRS80'],
  [31986, 31991, 17, false, 'GRS80'], // SIRGAS 1995
  [31992, 32000, 17, true, 'GRS80'],
  [20048, 20049, 18, true, 'GRS80'], // SIRGAS-Chile 2021
  [9154, 9155, 18, true, 'GRS80'], // SIRGAS-Chile 2016
  [9149, 9150, 18, true, 'GRS80'], // SIRGAS-Chile 2013
  [8950, 8951, 18, true, 'GRS80'], // SIRGAS-Chile 2010
  [5362, 5362, 18, true, 'GRS80'], // SIRGAS-Chile 2002, con los husos al revés
  [5361, 5361, 19, true, 'GRS80'],
  [9265, 9265, 19, true, 'GRS80'], // POSGAR 2007
  [25828, 25837, 28, false, 'GRS80'], // ETRS89
  [26901, 26923, 1, false, 'GRS80'], // NAD83
  [26701, 26722, 1, false, 'NAD27'],
];

const GEOGRAFICOS = {
  4326: 'WGS84',
  4979: 'WGS84',
  4322: 'WGS72',
  4248: 'PSAD56',
  4618: 'SAD69',
  4674: 'GRS80',
  4170: 'GRS80',
  5360: 'GRS80',
  8949: 'GRS80',
  9148: 'GRS80',
  9153: 'GRS80',
  20041: 'GRS80',
  5340: 'GRS80',
  4258: 'GRS80',
  4269: 'GRS80',
  4267: 'NAD27',
};

/** Descripción del sistema de un código EPSG, o null si no se conoce. */
export function crsFromEpsg(code) {
  const c = Number(code);
  if ([3857, 900913, 3785, 102100, 102113].includes(c)) return { kind: 'mercator', epsg: 3857 };
  if (GEOGRAFICOS[c]) return { ...geo(GEOGRAFICOS[c]), epsg: c };
  for (const [a, b, z, south, datum] of RANGOS_UTM) {
    if (c >= a && c <= b) return { ...utm(datum, z + c - a, south), epsg: c };
  }
  return null;
}

/** El datum que nombra un texto (cita del GeoTIFF o WKT de ESRI). */
export function datumFromText(text) {
  const t = String(text || '');
  if (/PSAD[ _]?(19)?56|Provisional[ _]S(outh)?[ _]American/i.test(t)) return 'PSAD56';
  if (/SAD[ _]?(19)?69|South[ _]American[ _](Datum[ _])?1969/i.test(t)) return 'SAD69';
  if (/SIRGAS|POSGAR|ETRS|ETRF|North[ _]American[ _](Datum[ _])?1983|NAD[ _]?(19)?83|GRS[ _]?(19)?80/i.test(t)) return 'GRS80';
  if (/WGS[ _]?(19)?84/i.test(t)) return 'WGS84';
  return null;
}

const DEFINIDO = (v) => Number.isFinite(v) && v > 0 && v < 32767;

/**
 * El sistema que declaran las claves de un GeoTIFF (con los nombres que les da
 * geotiff.js).
 *
 * @returns {{kind: string, epsg?: number, datum?: string}|null} null si el
 *   archivo no declara ninguno
 * @throws si declara uno que no sabemos traducir
 */
export function crsFromGeoKeys(keys) {
  if (!keys) return null;
  const texto = [keys.GTCitationGeoKey, keys.PCSCitationGeoKey, keys.GeogCitationGeoKey]
    .filter((s) => typeof s === 'string')
    .join('|');
  const pcs = keys.ProjectedCSTypeGeoKey;
  const gcs = keys.GeographicTypeGeoKey;

  if (DEFINIDO(pcs)) {
    const crs = crsFromEpsg(pcs);
    if (crs) return crs;
  } else if (keys.GTModelTypeGeoKey === 2 || (keys.GTModelTypeGeoKey === undefined && DEFINIDO(gcs))) {
    const crs = DEFINIDO(gcs) ? crsFromEpsg(gcs) : null;
    if (crs) return crs;
    const datum = datumFromText(texto);
    if (datum) return geo(datum);
  }

  // «Definido por el usuario»: ArcGIS y Global Mapper lo escriben a menudo aun
  // siendo un UTM corriente, y el nombre va en el texto o en los parámetros.
  const datum =
    (DEFINIDO(gcs) && crsFromEpsg(gcs)?.datum) ||
    (keys.GeogGeodeticDatumGeoKey >= 6000 && crsFromEpsg(keys.GeogGeodeticDatumGeoKey - 2000)?.datum) ||
    datumFromText(texto);
  if (datum) {
    const m = /UTM[ _,]*(?:zone|huso)?[ _]*(\d{1,2})[ _]*([NS])/i.exec(texto);
    if (m && Number(m[1]) >= 1 && Number(m[1]) <= 60) return utm(datum, Number(m[1]), /s/i.test(m[2]));
    // 16001–16060 y 16101–16160: UTM norte y sur como «proyección» suelta.
    const p = keys.ProjectionGeoKey;
    if (p > 16000 && p <= 16060) return utm(datum, p - 16000, false);
    if (p > 16100 && p <= 16160) return utm(datum, p - 16100, true);
    if (keys.ProjCoordTransGeoKey === 1 && (keys.ProjLinearUnitsGeoKey ?? 9001) === 9001) {
      return {
        kind: 'tm',
        datum,
        lon0: keys.ProjNatOriginLongGeoKey ?? keys.ProjCenterLongGeoKey ?? 0,
        lat0: keys.ProjNatOriginLatGeoKey ?? 0,
        k: keys.ProjScaleAtNatOriginGeoKey ?? 1,
        x0: keys.ProjFalseEastingGeoKey ?? 0,
        y0: keys.ProjFalseNorthingGeoKey ?? 0,
      };
    }
  }
  if (!DEFINIDO(pcs) && !DEFINIDO(gcs) && !texto) return null;
  const nombre = DEFINIDO(pcs) ? `EPSG:${pcs}` : texto.split('|')[0] || 'user-defined';
  const err = new Error(
    `its coordinate system (${nombre}) is not one FieldDraw can place. Export it from QGIS in WGS 84 / UTM or EPSG:4326 and import that copy`,
  );
  err.code = 'UNKNOWN_CRS';
  throw err;
}

/** Nombre corto para mostrar: `PSAD56 / UTM 19S`. */
export function crsLabel(crs) {
  if (crs.kind === 'mercator') return 'Web Mercator';
  const d = DATUMS[crs.datum].label;
  if (crs.kind === 'geographic') return `${d} lat/long`;
  if (crs.kind === 'utm') return `${d} / UTM ${crs.zone}${crs.south ? 'S' : 'N'}`;
  return `${d} / Transverse Mercator`;
}

/** Cadena proj4 del sistema; `towgs84` solo lo llevan PSAD56 y SAD69. */
export function projString(crs, towgs84 = null) {
  if (crs.kind === 'mercator') return 'EPSG:3857';
  const datum = `${DATUMS[crs.datum].proj}${towgs84 ? ` +towgs84=${towgs84}` : ''}`;
  if (crs.kind === 'geographic') return `+proj=longlat ${datum} +no_defs`;
  if (crs.kind === 'utm') {
    return `+proj=utm +zone=${crs.zone}${crs.south ? ' +south' : ''} ${datum} +units=m +no_defs`;
  }
  return `+proj=tmerc +lat_0=${crs.lat0} +lon_0=${crs.lon0} +k=${crs.k} +x_0=${crs.x0} +y_0=${crs.y0} ${datum} +units=m +no_defs`;
}

/**
 * La transformación entre el sistema del archivo y lon/lat WGS84.
 *
 * `center` es un punto del mapa en su propio sistema: decide qué parámetros de
 * datum tocan cuando dependen de la latitud.
 */
export function makeTransform(proj4, crs, center) {
  let towgs84 = null;
  if (MEDIA[crs.datum]) {
    const [lon, lat] = proj4(projString(crs, MEDIA[crs.datum]), 'EPSG:4326').forward([...center]);
    towgs84 = towgs84For(crs.datum, lon, lat);
  }
  const t = proj4(projString(crs, towgs84), 'EPSG:4326');
  return { toLonLat: (p) => t.forward([p[0], p[1]]), fromLonLat: (p) => t.inverse([p[0], p[1]]), towgs84 };
}
