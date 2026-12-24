/**
 * PSAD56 y SAD69 en el WKT de un GeoPackage.
 *
 * QGIS y GDAL escriben el sistema de coordenadas SIN los parámetros que lo
 * llevan a WGS84: dan por hecho que quien lo lea tiene la base de datos EPSG.
 * proj4 no la tiene, y a falta de parámetros supone que no hay cambio de datum:
 * una carta antigua en PSAD56 se dibujaba unos 500 m corrida, y sin aviso.
 *
 * La transformación oficial cambia con la latitud. Se usa la de la franja donde
 * está la capa, con los parámetros del registro EPSG. Su exactitud declarada es
 * de ±17 m en PSAD56 y de ±4 a 7 m en SAD69.
 *
 * Módulo puro, sin DOM ni proj4.
 */

/** Franjas de Chile: [latitud sur, latitud norte, parámetros]. */
const CHILE = {
  // EPSG: PSAD56 to WGS 84 (15), (16) y (17)
  PSAD56: [
    [-26, -17.5, [-302, 272, -360]],
    [-36, -26, [-328, 340, -329]],
    [-43.5, -36, [-352, 403, -287]],
  ],
  // EPSG: SAD69 to WGS 84 (17), (18), (19) y (20)
  SAD69: [
    [-32, -17.5, [-59, -11, -52]],
    [-36, -32, [-64, 0, -32]],
    [-43.5, -36, [-72, 10, -32]],
    [-56, -52, [-79, 13, -14]],
  ],
};

/** Fuera de Chile, o entre franjas: la media sudamericana de EPSG. */
const MEDIA = { PSAD56: [-288, 175, -376], SAD69: [-57, 1, -41] };

/** Datum clásico que nombra el WKT y al que le faltan los parámetros, o null. */
export function datumWithoutShift(wkt) {
  const t = String(wkt || '');
  if (/TOWGS84|ABRIDGEDTRANSFORMATION/i.test(t)) return null;
  const nombre = (t.match(/\bDATUM\s*\[\s*"([^"]*)"/i) || [])[1] || '';
  if (/PSAD[ _]?(19)?56|Provisional[ _]S(outh)?[ _]American/i.test(nombre)) return 'PSAD56';
  if (/SAD[ _]?(19)?69|South[ _]American[ _](Datum[ _])?1969/i.test(nombre)) return 'SAD69';
  return null;
}

/** Parámetros para un datum en una posición; sin posición, la media. */
export function shiftFor(datum, lonLat) {
  if (lonLat) {
    const [lon, lat] = lonLat;
    if (lon > -76 && lon < -66) {
      const franja = CHILE[datum].find(([s, n]) => lat >= s && lat < n);
      if (franja) return franja[2];
    }
  }
  return MEDIA[datum];
}

/** El WKT con sus parámetros puestos, justo detrás del elipsoide. */
export function withShift(wkt, params) {
  return wkt.replace(
    /(SPHEROID\s*\[(?:[^[\]]|\[[^\]]*\])*\])/i,
    (m) => `${m},TOWGS84[${params.join(',')},0,0,0,0]`,
  );
}
