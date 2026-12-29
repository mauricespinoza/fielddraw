/**
 * Versión de la app y registro de cambios.
 *
 * Vive en su propio módulo y no incrustado en el HTML del panel «About»
 * porque son datos, no maquetado: quien publica una versión toca esta lista y
 * nada más, y el panel se dibuja solo. Es también lo que se le pide a alguien
 * que reporta un fallo desde terreno —«¿qué versión te dice About?»—, así que
 * tiene que ser un dato exacto y no un número escrito a mano en dos sitios.
 *
 * `APP_VERSION` no es lo mismo que el `VERSION` de `sw.js`: aquel es la clave
 * de la caché del service worker, que cambia cada vez que se republica aunque
 * no cambie nada visible. Este numera lo que el usuario SÍ nota.
 */

export const APP_VERSION = '1.15.0';

/**
 * Etapa de la versión, detrás del número: «beta», «rc»… Vacía desde la 1.0,
 * que es la primera versión estable. Si vuelve a hacer falta, basta ponerla
 * aquí y en el `#splash-version` de index.html.
 */
export const APP_STAGE = '';

export const APP_AUTHOR = 'Mauricio Espinoza';
export const APP_ORG = 'Universidad de Concepción';
export const APP_CONTACT = 'mauricespinoza@udec.cl';

/**
 * Qué hace cada herramienta, en una línea.
 *
 * Es lo que se lee la primera vez que se abre la app sin nadie al lado que la
 * explique, así que cada entrada dice para QUÉ sirve y no cómo está hecha.
 */
export const APP_TOOLS = [
  ['Create · Line', 'Contacts, faults, folds, dykes; type and certainty from the palette.'],
  ['Create · Polygon', 'Map units with the active unit, colour and code.'],
  ['Create · Dip', 'Strike/dip by compass, three points on the DEM, a drawn plane, phone sensors or digitised.'],
  ['Create · Control', 'Observation points with unit, samples and notes; date and time are stamped.'],
  ['Stereogram', 'Schmidt net: mean vector, error cone, fold axis (β) and fault-plane solution (P/T, σ1–σ3).'],
  ['Select', 'Tap one, or drag a lasso to pick several.'],
  ['Topology · Edit Nodes', 'Move, add or delete vertices.'],
  ['Topology · Hole', 'Subtract an area from a polygon.'],
  ['Topology · Split · Reshape', 'Cut a feature with a line, or redraw part of its outline.'],
  ['Topology · Snap · Follow trace', 'Snap to existing geometry, or trace along it.'],
  ['Topology · Merge', 'Merge selected features of the same geometry.'],
  ['Profile', 'Topographic profile from the elevation model.'],
  ['3D', 'Terrain relief; Line and Polygon still draw.'],
  ['Scale', 'Working scale and screen calibration.'],
  ['Samples', 'Every sample in one filterable list.'],
  ['Layers · Units · Symbols', 'Visibility, unit catalogue and line styling.'],
  ['Import · Export', 'GeoPackage, Shapefile, GeoJSON, offline maps (MBTiles/PMTiles), GeoTIFF.'],
  ['StraboSpot', 'Load, edit and send back project datasets.'],
  ['Project', 'Save or open the project; export the map as SVG, PNG or PDF.'],
];

/**
 * Registro de cambios, del más nuevo al más viejo. `items` son frases
 * completas: quien lo lee quiere saber qué cambió para él, no qué archivo se
 * tocó.
 */
export const CHANGELOG = [
  {
    version: '1.15.0',
    highlights: [
      'Colour an imported layer by any of its attributes: the new Symbology button of each layer in Layers gives every value its own colour. Random colours draws a new set of clearly different ones each time you tap it; there are also vivid, soft and ramp palettes, and each colour can be changed by hand.',
      'Features with no value in that attribute are shown in grey, and Original style brings back the look the layer was imported with. The colours are kept with the layer on this device and in the .zip package.',
      'The Attribute table and Symbology buttons of each imported layer are now two large colour icons, under its opacity.',
    ],
  },
  {
    version: '1.14.1',
    highlights: [
      'Each imported layer in Layers now has a button that says Attribute table, on its own line. Before it was only a small icon next to ✎, easy to miss.',
    ],
  },
  {
    version: '1.14.0',
    highlights: [
      'Attribute table for imported GeoPackage layers: the table button of each layer in Layers opens it under the map, one row per feature and one column per field. Search in all the columns, tap a header to sort, drag the title bar to resize it.',
      'The target button of a row zooms to that feature and highlights it; Zoom to all frames everything the search found. Tapping a feature on the map finds its row.',
      'Edit lets you write in the cells, keeping the type of each column. It is the same edit as ✎: Undo, Discard and Save .gpkg work the same, and the file you save carries the new values.',
    ],
  },
  {
    version: '1.13.0',
    highlights: [
      'Create average plane (Stereogram) now asks where to save it: in a new layer with the name you choose, in Dips, in another layer of averages, or in an imported point layer that has strike and dip columns.',
      'The new layer appears under Dips in Layers, with its own checkbox: hide the original measurements and keep the averages. It can be renamed or deleted, and travels with the project and the GeoPackage (column layer).',
      'Deleting the original measurements is now a checkbox, off by default, and Cancel saves nothing.',
    ],
  },
  {
    version: '1.12.0',
    highlights: [
      'Dip ▸ Manual asks for the strike and dip as soon as the point is on the map, by Tap or by GPS. The fields start empty, and Cancel leaves nothing on the map. RHR ⇄ Dip/Az switches the notation right there.',
    ],
  },
  {
    version: '1.11.6',
    highlights: [
      'Select now takes a tap for a tap: with a finger or the Pencil, the small slip of the tip no longer turns it into a tiny lasso that misses what you pointed at. Dragging still draws the lasso.',
      'Tapping an imported layer with Select shows its attributes. To select its features, turn on its ✎ in Layers; the app says so if you lasso a layer that is not being edited.',
    ],
  },
  {
    version: '1.11.5',
    highlights: [
      'Measuring thickness against the dip direction no longer warns by mistake that the two points sit almost in the same bedding plane.',
    ],
  },
  {
    version: '1.11.3',
    highlights: [
      'Measure thickness from here now always measures perpendicular to strike: the second point snaps to the closest spot on that line, the elevation is read there, and the result says how far the point moved.',
      'Starting another thickness while the previous result is still on screen no longer cancels the new one.',
    ],
  },
  {
    version: '1.11.1',
    highlights: [
      'Reshape no longer ends when you lift the Pencil: build the line with freehand strokes, single nodes, Snap and Follow trace in any order, and press Done when it is ready.',
      'While the line is open, a bar on the map says so, with Undo last stretch, Discard and Done. If the line does not reach the outline, it stays open so you can carry on.',
    ],
  },
  {
    version: '1.11.0',
    highlights: [
      'Layers can be moved by dragging: hold a layer for a moment (with a mouse, just drag) and take it up or down. Drop it on a group folder to put it inside, or next to a layer outside the group to take it out. Groups are dragged the same way, with all their layers.',
      'Basemaps can be collapsed with the arrow next to their title, and stay that way the next time you open the app.',
      'The layer buttons (group, edit, adjust, remove…) are larger, and the ▲▼ arrows moved down next to the opacity, which leaves more room for the layer name.',
      'The order you give to basemaps, offline maps and StraboSpot datasets is now kept after closing the app.',
    ],
  },
  {
    version: '1.10.1',
    highlights: [
      'Reshape adjusts the neighbouring polygons to the new outline, so the change is no longer hidden under them and no gap or overlap is left. Undo takes it all back in one step; Settings ▸ Topological editing turns it off.',
      'With a Reshape, Split or Hole line still open, Done in the layer bar now applies it. Before, it closed the layer and the line was lost without a word. Going back to Select applies an open Reshape too.',
      'Snap and Follow trace are on show as soon as you pick Line, Polygon, Hole, Split or Reshape, not only after the first point.',
    ],
  },
  {
    version: '1.10.0',
    highlights: [
      'Select several features with the Pencil: keep one finger on the screen and each tap or lasso of the Pencil adds to the selection, until you lift the finger. On a computer, hold Shift and click.',
      'Reshape now works in one stroke: drag the new outline and it is applied when you lift, with or without pausing first. The line can start and end on the outline itself, and features with several parts or holes work too.',
      'After a Reshape you are back in Select, so the next tap selects. Before, the tool stayed on and every tap added a point to a new line, which looked as if selecting had stopped working.',
      'Resting your palm while you tap with the Pencil no longer cancels the selection.',
    ],
  },
  {
    version: '1.9.0',
    highlights: [
      'Interface in English or Spanish: the EN / ES button switches it at once, without reloading.',
      'Shorter help texts: long notes show two lines and open with a tap.',
      'Larger toolbar labels and touch targets; the phone toolbar shows that it scrolls.',
    ],
  },
  {
    version: '1.8.0',
    highlights: [
      'Several GeoPackages can be imported at once: Import ▸ Choose files… takes all the ones you select, and a single message says what came in from each. A damaged file, or a layer that cannot be read, no longer stops the others.',
      'GeoPackages are recognised by their content and not by their name, so on iPhone and iPad they are no longer filtered out of the file picker, and they open even if the extension was lost or changed on the way, or if they come inside a .zip.',
      'With several GeoPackages and their .qgz, the layers arrive in one single tree, in the order and groups of the QGIS project. When two files have a layer with the same name, Layers shows which file each one comes from; Save .gpkg still writes each layer to its own file.',
    ],
  },
  {
    version: '1.7.0',
    highlights: [
      'GeoPackages styled in QGIS now look much closer to QGIS: every layer of a symbol is drawn (fault teeth and ticks along the line, hatching, point patterns, outlines), all QGIS marker shapes, rotation by field, symbol and layer opacity, map-unit widths, labels, scale-dependent visibility, nested rules and rules switched off in QGIS. SVG symbols that were not embedded in the style get a look-alike (strike/dip, dextral/sinistral arrows) and a note on how to embed them.',
      'Layer on/off, order and groups from QGIS: choose the .qgz (or .qgs) together with the .gpkg, or save the project inside the GeoPackage in QGIS, and the layers arrive as they were in the QGIS Layers panel. A .qgz chosen later is applied to what is already imported.',
      'Layer groups for imported layers: the 📁 button puts a layer in a group or makes a new one; a group can be switched off, collapsed, moved as a block, renamed, nested, ungrouped or removed with its layers. Groups are saved with the project.',
    ],
  },
];
