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

export const APP_VERSION = '1.8.0';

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
  ['Create · Line', 'Contacts, faults, folds, dykes — type and certainty come from the palette.'],
  ['Create · Polygon', 'Map units. Each polygon carries the active unit, colour and code.'],
  ['Create · Dip', 'Strike/dip by compass (placed by tap or at your GPS position), 3 points on the DEM, a drawn plane, live phone sensors, or digitised.'],
  ['Create · Control', 'Observation points: choose tap or GPS, then fill in name (or an automatic consecutive code from a prefix), unit, one or more samples (ID — also consecutive from a prefix —, description, purpose) and notes. Date and time are stamped for you; the colour follows the unit, the icon and label are yours to pick.'],
  ['Stereogram', 'Schmidt net of selected dips, with a mean vector, error cone, lasso (freehand or box), and a beta (fold) axis. The Faults tab gives the fault-plane solution (P/T axes, beachball, σ1–σ3, R) of faults with striae and sense, with a checkbox per fault and a lasso on the P and T axes to keep or leave out a population.'],
  ['Select', 'Tap to pick one, or drag a lasso — freehand or rectangle — to touch several at once. From Navigate, rest a finger or the pencil on an empty spot and drag to start the lasso. Several selected show up in a list: tap one to open its attributes and edit them, ‹ › to go through the rest.'],
  ['Topology · Edit Nodes', 'Move, add or delete vertices of existing features.'],
  ['Topology · Hole', 'Subtract an area from a polygon, leaving a hole.'],
  ['Topology · Split · Reshape', 'Cut a feature with a line, or redraw part of its outline.'],
  ['Topology · Snap · Follow trace', 'Snap to existing geometry, or trace along another feature.'],
  ['Topology · Merge', 'Merge two or more selected features of the same geometry type.'],
  ['Profile', 'Topographic profile of a line, from the elevation model.'],
  ['3D', 'Terrain relief to read the slope. Line and Polygon still draw.'],
  ['Scale', 'Pick a working scale, snap the map to it, calibrate the screen.'],
  ['Samples', 'Every sample on the map in one filterable list; tap one to fly to its point and read its description.'],
  ['Layers · Units · Symbols', 'Layer visibility, the unit catalogue, and line styling.'],
  ['Import · Export', 'GeoPackage, Shapefile, GeoJSON, offline maps (MBTiles/PMTiles), georeferenced images (GeoTIFF).'],
  ['StraboSpot', 'Load several datasets of a project, each locked 🔒 and with its eye 👁; unlock one or several to edit them, ⟳ to bring in what others changed, ⬆ to send your edits back. Or upload the drawing as a new dataset.'],
  ['Project', 'Save/open the project, export the map as an SVG/PNG/PDF sheet.'],
];

/**
 * Registro de cambios, del más nuevo al más viejo. `items` son frases
 * completas: quien lo lee quiere saber qué cambió para él, no qué archivo se
 * tocó.
 */
export const CHANGELOG = [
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
  {
    version: '1.6.1',
    highlights: [
      'Every slider in the app (layer opacity and image adjustments, symbology, settings, profile) now follows your finger, the Pencil or the mouse from anywhere on the bar, and the map changes while you drag. Before, on iPhone and iPad the ones in Layers mostly only jumped when tapped.',
    ],
  },
  {
    version: '1.6.0',
    highlights: [
      'Imported GeoPackage layers can now be edited in two ways; ✎ in Layers asks which. Edit the GeoPackage layer keeps it as it is — QGIS style, columns, every point — while you move nodes, draw, split, merge, reshape or delete, and edit its attributes (press and hold a feature, or the Attributes button). Save .gpkg then gives you the original file with only those rows changed: same coordinate system, styles and other tables. Convert to FieldDraw is what ✎ did before: the layer moves into the drawing with FieldDraw symbology.',
      'To save on top of the original, import the GeoPackage again if it was imported with an earlier version; otherwise the edits go to a new file without the QGIS style.',
      'GeoPackage layers in PSAD56 or SAD69 now land where they should: without the datum shift they were drawn about 500 m (PSAD56) or 80 m (SAD69) off. Import again the ones you already had.',
    ],
  },
  {
    version: '1.5.0',
    highlights: [
      'Import georeferenced images (.tif, GeoTIFF): Import ▸ Choose a file… places a scanned map or an orthophoto by its own coordinates, under your drawing. UTM and lat/long in WGS 84, SIRGAS, PSAD56 and SAD69 are reprojected on the fly, with the datum shift for Chile. It behaves like any offline map — order, opacity, image adjustments, back after a reload without signal, and included in the .zip package. A large file without pyramids takes a while the first time only.',
    ],
  },
  {
    version: '1.3.1',
    highlights: [
      'StraboSpot upload (⬆) fixes: a dataset that was adopted and then reopened no longer lists almost every spot as “Changes: location” — the ~1 cm rounding of saved projects is no longer taken for a move. The upload now waits for the backup download to finish before sending (on iPhone the download sheet could cut the request, reported as “Could not reach StraboSpot” even with signal), retries once if the connection drops mid-send, and says exactly what failed.',
    ],
  },
  {
    version: '1.3.0',
    highlights: [
      'Image adjustments for basemaps and raster offline maps (PMTiles, MBTiles): the half-filled circle button on the layer row opens brightness, contrast, saturation and hue sliders, an Invert switch and four presets — Mapping base (grey and light, so your units and traces stand out), High contrast, Faded and Inverted (for night work). Each layer keeps its own settings on this device; they do not travel with the project. What you see is what the PNG, PDF and GeoTIFF exports show.',
    ],
  },
  {
    version: '1.2.0',
    highlights: [
      'The first time FieldDraw is opened in the browser of a phone or tablet, a short guide shows how to add it to the Home screen — with the right steps for Safari, Chrome, Samsung Internet or Firefox, and an Install button where Android offers one. Installed, it opens full screen, works best without signal and, on iOS, keeps your work: Safari can erase a website’s saved data after 7 days without opening it. About → Add FieldDraw to the Home screen shows it again.',
    ],
  },
  {
    version: '1.1.0',
    highlights: [
      'Version history: the project is saved automatically on this device every few minutes while you work — the last 30 versions, plus the last one of each day for two weeks. Project → Version history… restores, downloads or deletes any of them. Opening another project, starting a new one or restoring a version first keeps the current one in the list.',
      'Google Drive: connect your Google account in Project → Google Drive and the project data autosaves to a FieldDraw folder in your Drive, always to the same file (Drive keeps its earlier revisions). With no signal it waits and uploads when the signal returns. FieldDraw only sees the files it creates.',
      'Back up everything to Drive (.zip): the full package — imported layers, offline maps and elevation model — uploaded in 8 MB pieces that resume after a dropped connection. Open from Drive… lists the projects there and opens them.',
    ],
  },
  {
    version: '1.0.0',
    highlights: [
      'FieldDraw 1.0: the first stable version.',
      'New icon: a pencil drawing a reverse fault on a simplified geological map, in the colours of the chronostratigraphic chart. The same drawing in the browser tab, the home screen, the app bar, About and the loading screen.',
      'Loading screen: while the app starts you now see shaded relief and contour lines of Antuco volcano, with the app icon and the version number, instead of a half-ready interface over an empty map.',
      'The map buttons (zoom, north, GPS, zoom to data), the scale bar and the map credits now wear the same dark theme as the rest of the app.',
      'On a phone, the top row of buttons fades at the edge where more buttons are hidden, so it is clear that it slides.',
      'With a keyboard, the focused button is outlined; buttons respond to the pointer with a short transition.',
    ],
  },
  {
    version: '0.64.0',
    highlights: [
      'Smaller projects: coordinates are stored with 7 decimals (about 1 cm), which cuts a large drawing by about a third in every autosave and saved file, and makes the autosave a little faster.',
      'Save project now writes a compressed .fdproj.json.gz, about a quarter of the size, easier to send by mail or chat. It is still the same JSON inside; Open project reads it and the old .fdproj.json alike.',
      'The .fdproj.zip package compresses the project and the imported layers; offline maps and the DEM go in as before, uncompressed.',
    ],
  },
  {
    version: '0.63.0',
    highlights: [
      'Dip ▸ Manual asks where each measurement goes before placing it: Tap (the next tap on the map places it) or GPS (it goes at your current position, and the GPS accuracy is stored with it). A tap on the map before choosing no longer creates a measurement by accident; it just shows the question again. Device keeps re-arming itself after each Add measurement, as before.',
      'Faster start-up: the fault, fold and strike-and-dip symbols are now drawn on the CPU instead of being read back from the graphics card, which took about a second on the first launch.',
    ],
  },
  {
    version: '0.62.2',
    highlights: [
      'Large drawings respond faster: an edit (dragging a vertex, adding a line, changing a note, deleting) now sends the map only the element that changed instead of the whole drawing. With thousands of elements, each change used to freeze the app for a fraction of a second.',
    ],
  },
  {
    version: '0.62.1',
    highlights: [
      'Stereogram on the phone: dragging a finger on the net now draws the lasso straight away (Plot and Faults), instead of scrolling the view and dropping the lasso.',
      'The net stays still: the view scrolls only when dragging from the controls below the net (or the header), never from the net itself.',
    ],
  },
  {
    version: '0.62.0',
    highlights: [
      'Stereogram lasso: choose ✎ Lasso (freehand) or ▭ Box in the bar above the net, the same two shapes as Select on the map. Hold Shift to add to what is already lassoed.',
      'Fault-plane solution (Faults tab): drag a lasso over the per-fault P (circles) and T (squares) axes to pick their faults. They are highlighted on the net and in the list, and the rest is dimmed. “Only these” computes the solution from just that population, “Leave these out” switches them off, and “Select on map” selects them on the map.',
      'StraboSpot datasets: several can now be unlocked 🔓 and edited at the same time. Opening one no longer locks the others; each row keeps its own ⬆ to upload only its own edits.',
    ],
  },
  {
    version: '0.61.0',
    highlights: [
      'Topographic profile: the line is now coloured by the local slope of each stretch between samples, from cold (blue, gentle) to warm (red, steep), with fixed classes (<2° … >40°) and a legend under the chart. The summary shows the mean slope of the route in degrees and %, and dragging over the chart also reads the slope at that point. The PNG/SVG figure carries the same colours, legend and mean slope.',
      'Plane + line with Device: the live compass now draws the line (striae or lineation) in plan view and reads its trend/plunge and its rake within the plane right under the strike/dip, warning when the line falls off the plane.',
      'New structure type: Magmatic foliation (Sm), drawn with an open triangle tick so it is not confused with tectonic foliation S₁. It can carry its magmatic lineation as plane + line, and goes to StraboSpot as foliation with foliation_type magmatic (and comes back as such).',
    ],
  },
  {
    version: '0.60.0',
    highlights: [
      'Lasso selection list: tapping one of the points or structures caught by the lasso now opens its attributes next to it, ready to read and edit — notes, name, unit, samples, strike and dip… If it is off screen, the map pans to it first.',
      'The list stays open while you edit, with the current one highlighted: tap another to move to it, or use ‹ › in the list header to go to the previous or next one. “Select all again” brings back the whole lasso selection, and ✕ closes the list while leaving the feature you were editing open.',
    ],
  },
  {
    version: '0.59.1',
    highlights: [
      'GeoPackages downloaded from StraboSpot now read properly: the Notes field — the outcrop descriptions — no longer arrives empty. Notes stored as binary text are read as text, accents garbled into “PlutÃ³n” are repaired, and notes with HTML markup (<p>, <br>, &oacute;…) become plain text with their line breaks.',
      'Long-press a point of the imported layer and Notes (and any description) shows as a full-width paragraph.',
      'Edit (move into the drawing) keeps the descriptions: StraboSpot stations and samples without strike and dip become control points — name, unit, sample ID, description, purpose, date and altitude — with Notes in their Notes field instead of being dropped. Measurements, lines and polygons also bring Notes into their own note.',
    ],
  },
  {
    version: '0.59.0',
    highlights: [
      'Several samples per control point: the point form has a Samples group where “+ Add sample” adds as many as the outcrop gave, each with its own Sample ID, description and purpose (✕ removes one). The properties of a point already placed edit, add and remove samples the same way.',
      'Consecutive sample codes: set a Sample code prefix (e.g. ACRC) and each new sample arrives coded ACRC01, ACRC02… — the next number after the highest sample on the map, counting the ones already on the form. It is separate from the point prefix (DCR01…) and is remembered between sessions.',
      'New Samples panel (flask button, top right): every sample of every point in one list, sorted by code, with its point, unit, purpose and description, and a filter. Tap one and the map flies to its point, selects it and opens its sheet with the point’s description.',
      'Exports and StraboSpot: in the CSV and GeoPackage the samples of a point share one cell, separated by “; ”. Uploading to StraboSpot creates one sample per sample, and sending edits back to an existing dataset adds the new ones to the spot without touching the ones already there.',
    ],
  },
  {
    version: '0.58.2',
    highlights: [
      'The project name is remembered: what you type in Project → Name is still there the next time you open the app, and it follows the project you open (and clears with New project).',
    ],
  },
  {
    version: '0.58.1',
    highlights: [
      'Save with maps, DEM & layers (.zip) now packs everything: the imported GeoPackage layers — the control points and structural data that came from a GeoPackage — travel inside the zip, next to the project, the offline maps and the DEM. They used to be left out, so on the other device those points and measurements were missing.',
      'Opening the zip brings the layers back with their style, visibility and opacity; one that is already open is not duplicated. The button is enabled whenever there is an imported layer, offline map or DEM to pack, and closing a project asks to save the full package in those cases. Older zips still open.',
    ],
  },
  {
    version: '0.58.0',
    highlights: [
      'Navigate → Select without the button: rest a finger or the pencil on an empty spot of the map for a moment (a ring confirms it) and drag — the app switches to Select and the drag becomes the lasso, starting where you rested. A normal drag still pans the map.',
      'It only triggers where there is nothing drawn, imported or from StraboSpot under the point; on top of something, holding still opens its properties as before. A second finger cancels it and goes back to moving the map.',
    ],
  },
  {
    version: '0.57.1',
    highlights: [
      'Stereogram on a phone: the net now fits whole — it used to overflow its frame and lose the N and S ends and the fault-solution header. In portrait the net takes the full screen width with the controls below (scroll to reach them); the type filter is a single sliding row and the tabs span the width. In landscape, net on the left at full height, controls on the right.',
      'Faults tab: if the solution cannot be computed, the tab now says why instead of staying blank.',
      'Faster start after an update: a new version only downloads the files that changed (unchanged ones are revalidated, a few bytes each) instead of the whole app again, so the one-time reload after publishing comes sooner and competes less with the map tiles.',
      'Faster first paint of the map: strike/dip symbols and control-point shapes are drawn when first needed instead of all at start-up, and the layout is measured once instead of four times.',
    ],
  },
  {
    version: '0.57.0',
    highlights: [
      'Stereogram → new Faults tab: the fault-plane solution of the faults with full datum (plane + striae + sense of slip), ported from the Fault-plane Solver QGIS plugin — per-fault P/T axes, Bingham mean axes P̄/T̄/B̄, the double-couple beachball shaded by regime, and the Michael stress inversion (σ1/σ2/σ3, R, R′, misfit β) with 4 faults or more.',
      'Each fault has a checkbox: untick it to leave it out and watch the regime, R and β change at once. Faults without striae or with an undetermined sense are listed as left out; inconsistent ones are flagged with the reason.',
      'Draw options like the plugin: fault planes, poles, striae with hanging-wall arrows, P and T axes, mean axes, nodal planes, beachball shading, stress axes and header, plus best-fit double-couple or full tensor. PNG, SVG and Copy export the solution as shown.',
    ],
  },
  {
    version: '0.56.2',
    highlights: [
      'Stereogram: the type filter and “Clear lasso” moved to a bar above the net. On a phone they used to sit far below the net, out of reach, so they seemed not to work.',
      'Stereogram: tapping outside the poles (on the net or on the margin around it) now clears the lasso.',
    ],
  },
  {
    version: '0.56.1',
    highlights: [
      'Device method: the compass is bigger. The panel is wider and the dial grows to fill it (up to about 390 px, limited by screen height so “Add measurement” stays reachable), so the strike/dip reading below no longer shrinks it.',
    ],
  },
  {
    version: '0.56.0',
    highlights: [
      'Stereogram from a map selection: when the lasso or rectangle wraps dip measurements together with contacts, polygons or control points, only the structural data are plotted, and the note says how many other features were left out.',
      'Stereogram filter by type: the “By type” legend is now a set of checkboxes. Untick bedding, foliation, joints or fault planes to hide them from the net, the mean vector, the beta axis and the average plane; the choice is kept while the app is open.',
    ],
  },
  {
    version: '0.55.3',
    highlights: [
      'iPhone/iPad, Device method: level the phone ONCE and measure plane after plane. “Add measurement” no longer drops north (it used to restart the sensors, so you had to level before every measurement), and leaving Device for up to a minute keeps it too.',
      'North is now held by the gyroscope for 3 minutes instead of 45 s. Each time the phone passes level again it renews north by itself and measures how much this phone’s gyroscope drifts, and the hold time adapts to that (2° of drift, between 45 s and 10 min).',
    ],
  },
  {
    version: '0.55.2',
    highlights: [
      'iPhone/iPad: fixed the Device method failing with “No compass-referenced orientation arrived” and falling back to Manual when it was opened with the phone tilted (a regression in 0.55.0). It now asks you to hold the phone level for a moment to find north, and actually locks north even with normal sensor jitter.',
    ],
  },
  {
    version: '0.55.1',
    highlights: [
      'The map buttons — go to my GPS position, zoom, compass, fit all — now work with the Select tool (and every drawing tool) active. The selection lasso was swallowing their taps.',
    ],
  },
  {
    version: '0.55.0',
    highlights: [
      'New “Check compass” button (Device panel and Compass tab): turn the phone one full circle, level, and FieldDraw compares the compass against the gyroscope to tell you whether it is calibrated (±° of heading error), with figure-8 calibration steps when it is not.',
      'The Device reading now warns when the compass is out of calibration — from iOS’s own accuracy figure, the browser’s calibration alert, or a failed check — and each measurement stores the compass accuracy / check result in its properties.',
      'Magnetic declination: the phone compass readings (Device method and Compass tab) are now corrected to TRUE north with the local declination from the World Magnetic Model (WMM2025), computed on the device, offline, at your last GPS position. A “True north” checkbox switches back to magnetic north; each measurement records which north and which declination it used.',
      'The Position tab shows the magnetic declination at your location (with a Copy button).',
      'iOS: fixed strikes on steep planes. North was being re-fixed while the phone was tilted on its way to the outcrop, where iOS’s compass heading is unreliable; it is now fixed only with the phone level and still, then held by the gyroscope.',
    ],
  },
  {
    version: '0.54.0',
    highlights: [
      'The Unit list of a control point (and of a dip measurement) now ends with “+ New unit…”: type a name and a code and the new unit is created and selected on the spot, without leaving the form.',
      'Fault type for fault-plane measurements has a new option, UND (undetermined), for faults whose sense of movement could not be determined. It is drawn without a kinematic ornament, shown as “Undetermined” in the tables and the GeoPackage, and the stereogram draws no motion arrow for it.',
    ],
  },
  {
    version: '0.53.0',
    highlights: [
      'Create ▸ Control has a Code prefix field: with “DCR”, each new observation point is named DCR01, DCR02, DCR03… automatically, continuing from the highest number already on the map. The prefix is remembered between points and sessions; the name can still be edited by hand.',
      'Fixed: points from an imported GeoPackage seemed to vanish when the app was reopened without signal. They were kept on the device, but the map reopened at its default view, far from them. The opening view now frames the restored GeoPackage layers together with the drawing, they are drawn even if they load before the map, and they are also saved when the app is closed from the app switcher.',
    ],
  },
  {
    version: '0.52.1',
    highlights: [
      'GPS position (latitude, longitude, UTM) moved to its own Position tab in the Stereogram, so the compass keeps its full size. The coordinates are now dark and larger on a light background: they could not be read before.',
    ],
  },
  {
    version: '0.52.0',
    highlights: [
      'The Compass tab of the Stereogram now shows your GPS position under the compass: latitude, longitude and UTM (WGS84, zone and band, easting and northing), with the accuracy and elevation of the fix. Each coordinate has a Copy button. The heading is the same live reading as before. The position uses the phone GPS and needs HTTPS, like the rest of the location features.',
    ],
  },
  {
    version: '0.51.0',
    highlights: [
      'Imported GeoPackage layers now stay on the device: they are still there when you reopen the app, with no signal and without picking the file again. Their eye and opacity are remembered too.',
      'Every restored layer keeps its ✎ button, so it can be moved into the drawing and edited with all the tools (vertices, split, merge, reshape, holes). Once edited, it is saved with the rest of the drawing.',
    ],
  },
  {
    version: '0.50.0',
    highlights: [
      'Downloaded satellite imagery now shows with no signal. Esri tiles (Imagery, Topographic, Terrain, Hillshade, place names) have no file extension in their address, and the offline layer was not recognising them as map tiles: they were downloaded and stored, but never served from storage. Any Esri area downloaded before this version starts working as it is — nothing to download again.',
      'Elevation and basemap download separately: set either one to «None». Typical use: the elevation of a wide area, then the satellite image of a smaller zone at full detail.',
      'Basemaps can be downloaded to z18 (~0.6 m/px) and z19 (~0.3 m/px), and the per-area cap went from 1500 to 5000 tiles, enough for about 15 × 15 km at z17 or 7 × 7 km at z18. The estimate says up to what map zoom the area will look sharp.',
      'Satellite imagery looks sharp on iPad and phone screens: it is now requested at the screen\'s real resolution instead of being stretched to double size. Maps with text (topographic, place names) are unchanged, so their labels keep their size.',
      'Each downloaded area has «Check» (counts, with no network, how many of its tiles are really stored) and «Complete» (downloads only what is missing). Every tile is retried up to three times before it counts as failed, and the app asks the browser to keep the storage persistent.',
    ],
  },
  {
    version: '0.49.2',
    highlights: [
      'Device mode: after adding a measurement the app goes straight back to reading with the same surface type, unit and line, ready to tap the compass — so several similar measurements can be taken quickly. To change type or unit, close the compass panel and edit the palette.',
    ],
  },
  {
    version: '0.49.1',
    highlights: [
      'The app now reopens where you left off — same view and same basemap — instead of always starting at the default location. Before, a downloaded area looked missing on reopening simply because the map was looking somewhere else (or at a different basemap).',
      'Import → Download this area: each downloaded area has a «Show» button that flies to it and switches to the basemap it was downloaded with.',
      'Downloaded tiles are now matched regardless of the server\'s Vary header (the elevation server sends one), so they are served from the cache every time.',
    ],
  },
  {
    version: '0.49.0',
    highlights: [
      'Intermittent signal no longer deletes or hides what you downloaded: an offline map (MBTiles/PMTiles) that fails to reopen is kept and retried on the next launch instead of being dropped, and an app update that only half-downloads is discarded — the previous version keeps running, intact.',
      'Zooming past the downloaded detail without signal shows the parent tile enlarged instead of a blank hole; tiles that failed during a signal drop are requested again when it comes back.',
      'Much faster start: the app opens straight from the cache instead of waiting on a weak network, modules load in parallel, and offline maps reopen without the large MBTiles holding up the rest. Updates apply when the app opens, never mid-session.',
      'Plane notation: choose Strike (RHR) / Dip (045/32) or Dip / Dip azimuth (32/135) in Symbology, or with the RHR ⇄ Dip/Az button in the palette. It changes how planes are typed and shown; the data is still stored as RHR strike.',
    ],
  },
  {
    version: '0.48.0',
    highlights: [
      'New project now starts truly blank: the drawing, units, symbology, saved sections, StraboSpot datasets, imported GeoPackage layers, offline maps and the imported elevation model are all removed — and forgotten by the browser, so they do not reopen on the next launch.',
      'Before a project is closed —New project or Open project— the app asks whether to save it first: Save, Don\'t save or Cancel. With offline maps or a DEM open, Save writes the .zip package. Closing the tab with unsaved changes shows the browser\'s own warning.',
      'Two free basemaps with place names: «Esri — Place names (overlay)», transparent labels (toponymy, boundaries, roads) that sit on top of the imagery or any other basemap, and «CARTO — Voyager», a street map built on OpenStreetMap.',
    ],
  },
  {
    version: '0.47.0',
    highlights: [
      'Export the map view as a georeferenced GeoTIFF (Web Mercator, EPSG:3857, rotated views included): just the map, no frame, at 1×–3× resolution. It opens in place in StructuralSketcher\'s map view, QGIS or ArcGIS.',
    ],
  },
  {
    version: '0.46.1',
    highlights: [
      'Autosave no longer stops silently when browser storage fills up: the drawing also goes to IndexedDB, the newest copy wins on reopen, and you get a warning if neither copy fits.',
      'Pending changes are saved when the app goes to the background or closes (iPad included).',
      'Offline tiles: cached tiles are no longer downloaded again in the background, and broken or opaque responses are not stored.',
    ],
  },
  {
    version: '0.46.0',
    highlights: [
      'Structural section: mouse-wheel zoom, projected contacts drawn as lines at their elevation, dips coloured by unit, and the section can open in its own window.',
    ],
    items: [
      'La vista de perfil hace zoom con la rueda del ratón (bajo el cursor) además de con dos dedos; el doble clic vuelve a 1×.',
      'Los contactos proyectados ya no son un punto con texto: se dibuja la línea del contacto, vértice a vértice, cada uno a su posición proyectada en el perfil y a la cota del DEM por la que pasa. El borde de un polígono se pinta con el color de su unidad; también salen como línea en StructuralSketcher. Hay que volver a pulsar «Project contacts» en perfiles ya guardados para que tengan trazo.',
      'Casilla «By unit» en el perfil: colorea cada manteo con el color de la unidad en que se midió.',
      'Botón ⧉ en el perfil: lo abre en una ventana aparte (para llevarlo a otra pantalla) con todos sus controles; al cerrarla vuelve a la ventana de la app.',
    ],
  },
  {
    version: '0.45.0',
    highlights: [
      'Zoom-to-all-data button next to the map zoom; average plane from the stereogram; create StraboSpot projects and add just the selected features to a dataset; profiles open in StructuralSketcher.',
    ],
    items: [
      'Botón «Zoom to all data» junto al zoom del mapa: encuadra el dibujo, las capas importadas y los spots de StraboSpot.',
      'Stereogram · «Create average plane»: crea un plano con el rumbo/manteo medio (vector medio de los polos) de lo graficado o lassado, en el centroide de sus posiciones, con el tipo y la unidad de la mayoría. Pregunta si se borran los originales (un solo paso de deshacer). La nota guarda n, cada dato fuente en RHR (rumbo/manteo) y la desviación estándar.',
      'StraboSpot: crear un proyecto nuevo desde FieldDraw; subir solo lo seleccionado; y añadir lo subible a un dataset existente (se relee, se descarga un respaldo, se envía lo que había más lo nuevo y se verifica).',
      'Los desplegables ya no salen con letra blanca sobre fondo blanco: la lista emergente usa los colores del panel.',
      'StructuralSketcher: el proyecto exportado se abre sin cambios en la webapp (comprobado contra la app real), se llama .sketch.json como los que guarda ella, y la topografía sale con un color que se ve sobre su lienzo claro. El perfil topográfico exporta también su propio proyecto, y ambas vistas enlazan a la webapp.',
    ],
  },
  {
    version: '0.44.0',
    highlights: [
      'Send your edits back to the StraboSpot dataset you are editing with ⬆: only what you changed is updated, everything else in it goes back untouched, after a review and a backup.',
    ],
    items: [
      'Botón ⬆ en el dataset abierto: sube las ediciones al MISMO dataset de StraboSpot. Cada spot editado parte de su versión de allá y cambia solo lo editado aquí —tipo de traza, certeza, rumbo y manteo, tipo de plano, calidad, ubicación, notas, nombre y datos de la muestra—; fotos, otras mediciones del spot, muestras y campos que FieldDraw no conoce viajan intactos.',
      'Antes de subir: si el dataset cambió en StraboSpot desde la última sincronización, se pide ⟳ primero; se lee el dataset completo y sus spots tienen que coincidir; se revisa la lista de lo que cambia; y se descarga un respaldo del dataset tal como está. Después se verifica que arriba quedaron exactamente los spots enviados.',
      'Lo que no se puede traducir sin adivinar no se sube y se dice por qué: un spot partido o unido aquí, una medida que no se sabe a cuál orientación corresponde, un cambio de unidad (vive en los tags del proyecto) o de estría/lineación. Esos siguen marcados como editados.',
      'Opcional en la revisión: añadir lo dibujado aquí como spots nuevos del dataset, y borrar allá los spots que se borraron aquí (apagado por omisión).',
    ],
  },
  {
    version: '0.43.0',
    highlights: [
      'Update a StraboSpot dataset with ⟳ to see what its author changed since you loaded it. You review first; when a spot changed on both sides, you choose which version stays.',
    ],
    items: [
      'Botón ⟳ en cada dataset del panel StraboSpot: vuelve a bajarlo y lo compara spot por spot con lo que había al bajarlo (cada spot guarda una huella). Muestra cuántos son nuevos, cuántos cambiaron y cuántos se borraron allá, y no aplica nada hasta confirmar.',
      'En un dataset ya abierto, lo nuevo entra, y lo cambiado o borrado allá se actualiza solo si aquí no se tocó. Si se editó en los dos lados —o se borró aquí y se cambió allá— es un conflicto: se elige «Mine» (lo de aquí) o «Web» (lo de StraboSpot) para cada uno, y por omisión se queda lo de aquí.',
      'Cada elemento adoptado guarda la huella de cómo entró; cortarlo no cuenta como editarlo, mover un vértice o cambiarle el tipo sí. La actualización va al historial en un paso: deshacer la revierte.',
      'Un dataset sin abrir simplemente recarga su capa. Los bajados antes de esta versión no tienen huellas: la primera actualización solo añade lo que falta y desde ahí ya compara.',
    ],
  },
  {
    version: '0.42.0',
    highlights: [
      'Load several StraboSpot datasets at once — say, one per person in the project. Each comes in locked 🔒 with its own colour and eye 👁; unlock one to edit it.',
    ],
    items: [
      'Varios datasets de StraboSpot a la vez: bajar uno ya no reemplaza al anterior, se suma a la lista. Cada uno entra con el candado cerrado: se ve y se toca para leer sus datos, pero no se puede seleccionar, mover, cortar ni tocar con la topología.',
      'El candado elige qué dataset se edita, y solo uno a la vez: abrir otro cierra el anterior. La primera apertura trae sus elementos al dibujo traduciendo su simbología (lo que antes era «Make these spots editable»); deshacer lo devuelve cerrado a su capa. Volver a cerrarlo congela lo editado sin perderlo.',
      'El ojo apaga el dataset entero, también lo que ya pasó al dibujo. Cada dataset tiene su color en el mapa y en la lista, y una fila propia en Capas (ojo, candado, quitar, orden y opacidad) y en el panel StraboSpot.',
      'Tocar un elemento cerrado abre sus atributos en solo lectura, con el nombre del dataset. Los datasets, sus candados y sus ojos se guardan en el proyecto y en el dispositivo, así que siguen a la vista sin señal.',
      'Cada elemento conserva el id de su spot en StraboSpot, para poder devolverle los cambios más adelante. La subida como dataset nuevo ya no incluye lo de los datasets cerrados: es trabajo de otra persona que ya está en StraboSpot.',
    ],
  },
  {
    version: '0.41.1',
    highlights: [
      'Fix: importing your own elevation model (Terrain-RGB .pmtiles) was always rejected as "does not decode as Terrain-RGB"; it now loads.',
    ],
    items: [
      'Importar → Elevation model rechazaba cualquier archivo, incluso un Terrain-RGB correcto: el muestreador leía el tamaño de la tesela después de cerrar la imagen, que entonces medía 0 × 0, y toda cota salía vacía. Ahora se lee antes de cerrarla.',
    ],
  },
  {
    version: '0.41.0',
    highlights: [
      'A line measured as a rake keeps the rake as the measured value; the measurement menu and the exports also give its trend and plunge.',
    ],
    items: [
      'Línea medida como rake: el rake queda como el dato medido y trend/plunge se calculan de él y del plano. Si después se corrige el rumbo o el manteo, la línea sigue al plano con el mismo rake. El menú de la medida dice cómo se midió («Measured as rake» / «Measured as trend/plunge»), deja editar ese valor y muestra el otro ya calculado.',
      'Exportación: el GeoPackage escribe siempre line_trend, line_plunge y rake, más la columna nueva line_input (rake, trend o edge) y la línea en el rótulo («Striae 19→024 (rake 30°)»). StraboSpot recibe trend, plunge y rake, con rake_calculated = no cuando se midió como rake. Al reimportar el GeoPackage se recupera el rake como dato.',
    ],
  },
  {
    version: '0.40.0',
    highlights: [
      'Device plane + line: the plane comes from the back of the phone and the line (striae, L₁) from its long edge, read in the same sample.',
      'The stereogram plots each line as a square; faults with a sense of slip get an arrow showing how the hanging wall moves.',
      'The line can be typed as a rake: it is converted to trend and plunge on the measured plane.',
    ],
    items: [
      'Método Device con «+ Str» o «+ L₁»: el plano sale del dorso del teléfono apoyado sobre la superficie (su normal, el eje +Z) y la línea del canto largo (eje +Y), alineado con la estría o la lineación. La línea se promedia en la misma tanda que el plano, se proyecta sobre él y se anota hacia abajo; su dispersión viaja como Line spread. El panel Device muestra la línea en vivo.',
      'Estereograma: cada línea se dibuja como un cuadrado del color de su superficie, con su propia casilla («Lines»). En una falla con sentido de movimiento, una flecha sobre la estría indica hacia dónde se mueve el bloque colgante (convención de Angelier: hacia afuera en una normal, hacia el centro en una inversa, casi tangente al primitivo en una de rumbo).',
      'Rake → trend/plunge: en la paleta se elige escribir la línea como T/P o como Rake (0–180° desde el rumbo RHR), y en el menú de la medida el rake también se edita; en ambos casos se traduce a trend y plunge con el plano de la medida.',
    ],
  },
  {
    version: '0.39.0',
    highlights: [
      'Plane + line: fault planes (Flt) can carry their striae and foliation (S₁) its lineation L₁, as trend/plunge; the rake is computed and a line that falls off its plane is flagged.',
      'Every structural measurement has Notes and a Quality rating from 1 to 5.',
      'Observation points: a much larger Notes box that grows with the text; on a computer, drag its corner to resize it.',
      'Stereogram ▸ Compass: no needle — the compass rose turns so N stays on true north, and the strike of the top of the device from north is shown.',
    ],
    items: [
      'Plano + línea: al elegir Flt o S₁ la paleta ofrece «+ Striae» o «+ Lineation L₁» con Trend y Plunge; la línea se guarda en la misma medida (lineTrend, linePlunge) con su rake desde el rumbo RHR. También se agrega, edita o quita desde el menú de la medida, que avisa si la línea se sale más de 10° del plano. Viaja al GeoPackage (line_type, line_trend, line_plunge, rake) y a StraboSpot como `associated_orientation` lineal del plano, y vuelve de ambos.',
      'Cada medida estructural tiene Notes y Quality 1–5 en su menú; la calidad también se elige en la paleta antes de medir. Quality va al GeoPackage (columna quality) y a StraboSpot como el `quality` de la medición; si no se califica, no se inventa.',
      'Puntos de observación: el recuadro de Notes es mucho más alto y crece con el texto para leer la nota de corrido; en pantalla grande tiene esquina para estirarlo en alto y ancho, y la paleta se ensancha con él.',
      'Pestaña Compass del Stereograma: sin aguja. La rosa de puntos cardinales (con NE, SE, SW, NW y grados cada 30°) gira en pantalla manteniendo la N en el norte real, con los rótulos derechos; una marca fija arriba señala el borde superior del teléfono y debajo se lee su rumbo desde el norte.',
    ],
  },
  {
    version: '0.38.0',
    highlights: [
      'Line symbology is set per group — one colour and width for all contacts, all faults, all folds — with ornaments tuned by family instead of type by type.',
      'Observation points can use a circle, square, triangle, diamond, star, pentagon or cross; the fill still follows the unit, and the icon travels to QGIS.',
      'Placing an observation point now asks first: tap the map or use the GPS. The form opens after, full screen on a phone, and the point is only created when you save it.',
    ],
    items: [
      'Panel de simbología: los once tipos de línea se ajustan por grupo (contactos, fallas, pliegues, diques) con un solo color y un solo grosor; los ornamentos, por familia —ticks de inversa y normal, medias flechas de rumbo, flechas de pliegue— con un único zoom mínimo por grupo. El proyecto sigue guardando cada tipo, así que nada cambia al abrir uno anterior.',
      'Puntos de observación con icono a elección (círculo, cuadrado, triángulo, rombo, estrella, pentágono, cruz), dibujados como SDF para conservar el relleno de la unidad y el borde morado de lo adoptado. El QML y el SLD del GeoPackage usan la misma forma.',
      'Colocar un punto: primero se elige tocar el mapa o usar el GPS (si no hay posición, enciende el seguimiento y espera); luego se abre el formulario, a pantalla completa en el teléfono. Un segundo toque mueve el marcador; el punto solo se crea con «Save point».',
    ],
  },
  {
    version: '0.37.0',
    highlights: [
      'With several features selected, a list shows them all by name; tap one to keep only that one.',
      'Device method: tap the compass to stop the measurement, tap again to resume.',
      'StraboSpot fault lines with no sense of slip come in as undifferentiated faults, and go back up as plain faults.',
      'The logo on the main screen now carries the app name.',
    ],
    items: [
      'Con más de un elemento seleccionado aparece una lista con cada uno —tipo, certeza, unidad o rumbo/manteo— y un toque deja seleccionado solo ese. Sirve para lo apilado (un contacto sobre el borde de un polígono, dos medidas en el mismo afloramiento) y para depurar un rectángulo de selección. La ✕ la cierra conservando todo lo seleccionado.',
      'Método Device: un toque sobre la brújula detiene la medida en ese instante —la lectura queda fija, con un marco de acento— para poder separar el teléfono de la roca y guardarla con calma; otro toque la reanuda. Tras guardar, la siguiente medida arranca en vivo.',
      'Las trazas de falla de StraboSpot sin sentido de movimiento —sin `shear_sense`, con «unknown», o con la traza aplanada en el spot en vez de en su objeto `trace`— entran como falla indiferenciada; antes, la forma aplanada llegaba sin tipo y caía en contacto. La indiferenciada sube como falla sin sentido.',
      'El logo de la pantalla principal lleva el nombre de la app a su derecha: «Field» liviano y «Draw» firme en el turquesa del icono. Si no cabe, se retira primero el nombre y después el logo.',
    ],
  },
  {
    version: '0.36.0',
    highlights: [
      'Fixed: zooming repeatedly in 3D could freeze the map for minutes.',
      'Fault lines: change the fault type (Thrust, Normal, Dextral, Sinistral, Undifferentiated) from the line menu.',
      'GeoPackage: new fault_type column on lines and fault_sense column on measurements, read back on import.',
      'The white halo of fault and fold ornaments now merges with the line halo instead of drawing over the line.',
    ],
    items: [
      'Corregido el congelamiento al hacer zoom repetidas veces en la vista 3D. Con relieve, MapLibre resuelve cada paso de pantalla al terreno leyendo la GPU de forma sincrónica (`readPixels`), y lo hacía varias veces por cuadro: la barra de escala, el ancla del zoom, cada movimiento del puntero y el reajuste del centro al terminar cada paso. Medido: entre 2 y 11 s de bloqueo por paso de rueda, casi todo dentro de esa lectura. Ahora esas llamadas se contestan con el rayo contra el plano a la cota del centro, sin GPU; la lectura de verdad queda solo para lo que la app necesita exacto —el punto donde se pone un vértice—, que además se sigue refinando contra el DEM.',
      'Las líneas de falla conservan el tipo con que se dibujaron (Thrust, Normal, Dextral, Sinistral, Undifferentiated) y ahora se puede cambiar desde su menú de línea, sin redibujarlas; certeza, flip y geometría se mantienen. Solo se ofrecen tipos de falla: convertir un contacto en falla se hace con la paleta.',
      'GeoPackage: columna `fault_type` en `geol_lines` (vacía en lo que no es falla) y columna `fault_sense` en `geol_points` (Normal, Inverse, Left-lateral, Right-lateral en los planos de falla). Al importar un GeoPackage, las dos se leen de vuelta.',
      'El halo blanco de los ornamentos —dientes, bolas, medias flechas y flechas de pliegue— ya no se pinta encima de la línea: va en una capa propia por debajo de la traza, con la misma opacidad que su halo, así que el blanco envuelve solo por fuera al conjunto línea + símbolo.',
    ],
  },
  {
    version: '0.35.0',
    highlights: [
      'Opening a project moves the map to where its features are.',
      'StraboSpot geologic-unit tags now fill the Unit of imported measurements, and go back up with them.',
      'Bedding (S₀), foliation (S₁) and fault planes (Flt) have their own symbols; Flt asks Normal, Inverse, Left- or Right-lateral and draws it.',
      'Fault ornaments (teeth, balls, half-arrows, fold arrows) get the same white halo as the trace; strike-slip arrows have an adjustable separation.',
      'Pick the zoom from which dip values are written next to their symbols.',
      'Stereogram ▸ Compass: the needle stays fixed and the dial turns, so N always points to true north.',
    ],
    items: [
      'Al abrir un proyecto —o al restaurar el de la sesión anterior— el mapa encuadra lo que trae, en vez de quedarse mirando la zona del proyecto anterior o el centro fijo de arranque.',
      'Los tags `geologic_unit` de StraboSpot llenan el campo Unit de las MEDIDAS importadas, enlazadas al catálogo de unidades igual que los puntos de control; antes solo quedaba el nombre como texto suelto. Solo cuentan los tags de unidad: un tag «Outcrop» ya no puede colarse como unidad. Al subir, una medida con unidad sale con su tag, aunque venga de una adopción anterior que guardó solo el nombre.',
      'Símbolos propios para cada superficie: S₀ con el tic de siempre, S₁ con un triángulo relleno hacia el manteo (cuadrado con cruz si es horizontal), y Flt con trazo grueso y el ornamento de su cinemática: bola en la normal, diente en la inversa y medias flechas desfasadas en las de rumbo. Al elegir Flt se pregunta el tipo, y viaja a StraboSpot como `fault_or_sz_type` (y vuelve de allá).',
      'Los ornamentos de las trazas —dientes, bolas, medias flechas y flechas de pliegue— llevan el mismo halo blanco que la línea, para que la cinemática se lea sobre la ortofoto. En las fallas de rumbo se ajusta además la separación de las medias flechas respecto de la traza (Symbology ▸ Separation).',
      'El zoom desde el que se escribe el manteo junto a cada símbolo se elige en Symbology (antes fijo en 13).',
      'Stereogram ▸ Compass: la aguja queda fija hacia lo alto de la pantalla y lo que gira es el marco, de modo que su N queda sobre el norte real mientras se gira el teléfono.',
    ],
  },
  {
    version: '0.34.0',
    highlights: [
      'Control points get a Name field — the station or outcrop, for a point with no sample to name it by.',
      'The Create ▸ Control panel is bigger and laid out top to bottom, with a proper multi-line box for Notes.',
      'Place a control point at your current GPS position, not only by tapping the map.',
      'A visible Done button closes the point, both while placing one and while editing an existing one.',
      'Control point label and size settings moved to the Symbology panel, next to the dip symbols.',
    ],
    items: [
      'Puntos de control: nuevo campo Name, el nombre del PUNTO —la estación, el afloramiento— y no el de la muestra. Sube a StraboSpot como el `name` del spot (antes se usaba el código de muestra, o un número si no había ninguno), y es la opción de rótulo que hacía falta para un punto sin muestra: antes no tenía cómo llamarse.',
      'El panel de Create ▸ Control se agranda y pasa de los 106 px de siempre a una columna propia, más ancha, diagramada de arriba hacia abajo: Name, Sample ID, Sample Description, Unit, Purpose, Notes y Placement, cada uno en su fila.',
      'Notes deja de ser una sola línea y pasa a un cuadro de varias, con más espacio: la litología es prosa —«granodiorita de bt, grano medio, equigranular»— y recortarla a una línea obligaba a escribir la mitad y confiar en la memoria para el resto.',
      'Se puede colocar un punto de control en la posición actual del GPS, además de tocando el mapa: el botón «Place at GPS position» usa la última posición de Locate, igual que ya hacía el método Device para rumbo y manteo.',
      'Un botón Done, ancho y siempre a la vista, cierra la sesión de anotar un punto nuevo (vuelve a Elegir) y cierra la edición de uno ya puesto (el mismo menú de propiedades de siempre, con Done arriba del todo).',
      'El tamaño del símbolo, el zoom mínimo y qué campo lo rotula en el mapa —antes en la propia paleta de crear— pasan al panel de Symbology, junto a los mismos ajustes de las medidas de rumbo y manteo: es una preferencia de PANTALLA y no un dato del punto, y no tenía por qué preguntarse en cada uno.',
    ],
  },
  {
    version: '0.33.0',
    highlights: [
      'New Create ▸ Control tool: control points with unit, sample ID, description, sampling purpose and notes.',
      'The date and time of capture are stamped when you place the point and written out on export — never typed by hand.',
      'Control points are coloured by their unit, and you choose what the map label shows (sample ID, unit, purpose…).',
      'They export as a GeoPackage layer with its QGIS symbology, and as a CSV for the spreadsheet.',
      'StraboSpot observations and samples now come in as control points, and go back up as native samples.',
      'Fixed: exporting a GeoPackage failed outright — the points table was missing a column it was writing.',
    ],
    items: [
      'Nueva herramienta Create ▸ Control: puntos de control con Unit, Sample ID, Sample Description, Purpose y Notes. La litología va en las notas y no en un campo propio: es prosa, y el modelo de muestra de StraboSpot no tiene dónde ponerla.',
      'El propósito del muestreo es una lista cerrada con los valores de StraboSpot (`main_sampling_purpose`), no texto libre: el valor viaja tal cual a su formulario, y uno escrito a mano llega allá como un campo vacío.',
      'La fecha y la hora de toma se sellan solas al colocar el punto y se escriben al exportar, en la hora local del equipo; en el GeoPackage viaja además la misma marca en ISO/UTC. No se piden nunca: copiar a mano lo que el reloj ya sabe, y encima al volver del terreno, es la forma más fácil de equivocarse.',
      'El código de muestra, la descripción y las notas se vacían al colocar cada punto; la unidad y el propósito se quedan puestos para el siguiente. Heredar el código en silencio produce dos muestras que en el laboratorio ya no se pueden separar.',
      'Los puntos se dibujan del color de su unidad —el mismo catálogo que pinta los polígonos— y el rótulo del mapa se elige en la paleta: Sample ID, unidad, código, propósito, notas o ninguno.',
      'Exportación a GeoPackage en su propia capa `geol_control_points`, con estilo QGIS categorizado por unidad y etiquetado por el campo elegido, y exportación a CSV (con BOM, para que Excel no rompa los acentos) desde Ajustes.',
      'Las observaciones y muestras que se bajan de StraboSpot entran ahora como puntos de control —con su código, descripción, propósito y la fecha en que se tomaron— en vez de quedarse en una capa de solo consulta. Las mediciones siguen entrando como mediciones; las fotos no se importan.',
      'Un punto de control sube a StraboSpot como muestra nativa: Sample ID alimenta su «Sample Specific ID/Name», la descripción su homóloga, el propósito su lista, y la unidad el tag `geologic_unit`. La fecha de recolección es la de la toma, no la de la subida. Lo que nadie observó —tipo de material, grado de meteorización, si estaba in situ— se deja vacío en vez de rellenarlo con su valor más frecuente.',
      'Corregido un fallo que rompía la exportación a GeoPackage ENTERA: la tabla de medidas escribía una columna (`pole_sd`) que su esquema no declaraba, y sqlite rechaza la sentencia al prepararla aunque no haya ni una fila que escribir, así que no se descargaba ningún archivo. Un test nuevo compara esquema e inserciones tabla por tabla para que no vuelva a pasar.',
    ],
  },
  {
    version: '0.32.0',
    // Resumen corto en inglés para el panel About — ver la nota junto a
    // `ABOUT_DETAILED_RELEASES` en `ui.js` sobre por qué es un campo aparte
    // y no una traducción de `items`.
    highlights: [
      'Redesigned toolbar icons (Units, Symbols, Stereogram, StraboSpot, Settings), 10% bigger.',
      'StraboSpot sign-in remembers the last email on this device.',
      'Compass tab: just the heading from north, smoothed for a steady reading.',
      'Stereogram: mean vector now shows its 95% error cone; the lasso drives Mean vector and a new Beta (fold) axis; About shows the app logo.',
      'Settings panel: fixed text overflowing its boxes, and trimmed throughout.',
    ],
    items: [
      'Los iconos de la barra superior se rediseñan (Units, Symbols, Stereogram, StraboSpot) y el de Ajustes pasa a ser un engranaje de verdad; los diez crecen un 10%. El icono de atajos de teclado solo se ve en PC (con ratón y hover).',
      'El login de StraboSpot suma «Remember me»: guarda el correo —nunca la contraseña— en este dispositivo y lo rellena solo la próxima vez.',
      'La pestaña Compass del estereograma deja de reusar la lectura de rumbo/manteo pensada para apoyar el teléfono contra una roca: ahora es una brújula de verdad, solo el ángulo desde el norte al que apunta el teléfono, con la lectura suavizada (media móvil circular) para que no tiemble con cada muestra del magnetómetro.',
      'El vector medio del estereograma dibuja su cono de confianza al 95% (Fisher). El lazo pasa a controlar directamente de qué polos se promedia —con algo marcado, Mean vector y el nuevo Beta axis (eje de pliegue, por el método de los autovalores) se calculan solo con esos—.',
      'El panel About enseña el logo de la app; solo las últimas dos versiones traen el detalle completo de sus cambios, el resto se resume a una línea.',
      'La marca de la app en la franja superior se reduce al logo, un poco más grande: la autoría y la universidad viven solo en About, sin repetirse encima del mapa.',
      'El panel de Ajustes tenía varias filas cuyo texto se pintaba fuera de su caja, montado sobre la fila siguiente —un contenedor flex con `min-height` no crecía para un segundo hijo—; corregido, y el texto de todo el panel se recorta a la mitad.',
    ],
  },
  {
    version: '0.31.0',
    highlights: [
      'Placing a measurement no longer re-asks its type and unit — that now happens beforehand, in the palette.',
      'Digitize sets strike with a single drag, like drawing with a ruler.',
      "Stereogram gets a Mean vector checkbox: the cluster's average strike/dip, with a concentration figure.",
      'The Device method settles on a reading faster, without accepting a noisier one.',
      'The live compass needle now looks like a real compass needle.',
    ],
    items: [
      'El cuadro de tipo y unidad que se abría al colocar una medida se retira: el tipo de superficie y la unidad ya se eligen en la paleta ANTES de tocar el mapa, y preguntarlos otra vez apenas nace la medida era la misma pregunta dos veces, no dos preguntas. Corregirlos después sigue siendo cosa del menú de propiedades (mantener pulsado sobre la medida).',
      'Se quita «Dyke margin» del catálogo de superficies medibles: un dique es un cuerpo, no una superficie suelta, y ya se cartografía como tal —con su propia traza y, si hace falta, su propia unidad—. Tratarlo además como un quinto tipo de medida puntual duplicaba la pregunta que la traza o el polígono ya contestan.',
      'Digitize cambia otra vez de gesto: la traza de rumbo se dibuja con UN arrastre —el punto donde baja el dedo es el primer extremo— en vez de con dos toques, como se traza una línea con una regla. El palito del manteo, además, se dibuja SIEMPRE ortogonal al rumbo por más que el dedo se vaya de lado, y arrastrar al lado contrario del que ya se había elegido voltea el rumbo guardado 180° para que `dipAzimuth = rumbo + 90` siga cumpliéndose siempre, como en cualquier otro método.',
      'El estereograma suma una casilla «Mean vector»: el promedio de los polos que se están mirando, con su rumbo y manteo (regla de la mano derecha) y una cifra de qué tan apretado está el cúmulo. Se dibuja con una mira propia —círculo magenta con una cruz blanca— para que nunca se confunda con un polo de verdad.',
      'El método Device se da por listo bastante antes que antes, sin aceptar una lectura más ruidosa: la ventana de muestras baja de 2 a 1 segundo. La demora no la ponía cuántas muestras hacían falta —el sensor entrega de sobra en un puñado de milisegundos— sino cuánto tiempo seguido tenía que verse quieto: acortar la ventana acorta exactamente eso, sin tocar el umbral de dispersión que decide si la lectura es buena.',
      'La brújula en vivo —panel Device y pestaña Compass del estereograma— se dibuja como una aguja de verdad: un rombo partido en dos mitades de color, la punta hacia la dirección de manteo. Antes dibujaba el mismo símbolo de rumbo y manteo que va en el mapa, que sobre un disco graduado se leía como una brújula mal calibrada y no como una brújula.',
    ],
  },
  {
    version: '0.30.0',
    items: [
      'Colocar una medida devuelve la herramienta a Elegir: el toque siguiente ya no crea otra sin querer, y la medida recién puesta queda seleccionada para corregirla.',
      'Se deja de preguntar el tipo de superficie en dos sitios a la vez. Al crear la medida solo queda el cuadro de tipo y unidad, y baja al PIE de la pantalla —apoyado sobre la barra de herramientas— para contestarlo con el pulgar sin soltar el teléfono. Encabeza con el rumbo y el manteo que se acaban de anotar, para poder desmentirlos ahí mismo y no en casa.',
      'El método Device ya no salta en superficies subverticales, que es justo donde más se usa. Eran tres fallos encadenados: la normal del teléfono se iba al hemisferio de abajo y el rumbo saltaba 180° entre dos lecturas de la misma pared; el promedio se hacía sobre ángulos en vez de sobre vectores, y promediar 0° y 180° no da nada; y en iOS el rumbo de la brújula se traducía con la fórmula del teléfono tumbado cuando ya estaba de pie, con otros 180° de error.',
      'En iOS, además, apoyar el teléfono en vertical contra una pared deja al magnetómetro sin poder decir dónde está el norte: ahora la app FIJA el norte mientras el teléfono está nivelado y lo mantiene con el giroscopio mientras se apoya, en vez de entregar un rumbo inventado. Si nunca se niveló, lo pide en vez de callarlo.',
      'La lectura llega con rechazo de atípicos —un clavo o la hebilla del cinturón metían una muestra disparatada— y no se da por buena hasta que el teléfono está de verdad quieto: el botón lo dice y la dispersión medida viaja con el dato al GeoPackage.',
      'La brújula se ve en tonos claros, que es lo único que se lee al sol, con el número grande y rotulado Strike (RHR) / Dip: un «120/45» a secas no dice si esos 120 son rumbo o dirección de manteo, y las dos lecturas difieren en 90°. Debajo, hacia dónde mantea. Antes el número quedaba fuera del lienzo y no se veía en ninguna parte.',
      'El estereograma dibuja ahora la RED DE SCHMIDT de verdad —círculos máximos y menores cada 10°— en vez de circunferencias concéntricas con seis radios, que era un papel polar y no una red: sobre aquello no se podía rotar un dato, ni leer la intersección de dos planos, ni sacar un eje de pliegue.',
      'Y dibuja los planos además de los polos, cada familia con su casilla para apagarla: con cinco medidas se miran los ciclogramas y con cien los polos. Los polos se agrandan a 7 px, que era lo que costaba distinguirlos de un cruce de la propia red.',
      'La red va sobre papel claro: al sol una malla de líneas finas sobre fondo oscuro no se ve, y el SVG y el PNG exportados ya salen con el fondo que van a tener en una memoria.',
      'Digitize cambia de gesto: puestos los dos extremos de la traza de rumbo aparece un palito vertical de guía y arrastrar hacia un lado lo convierte en el manteo, con el número grande en pantalla mientras dura el gesto. Soltar el dedo lo CONGELA, no lo guarda: se puede volver a arrastrar cuantas veces haga falta para afinarlo, y solo Done —ya con el manteo puesto— lo convierte en la medida. Antes un solo arrastre decidía todo de una vez, sin poder corregirlo antes de soltarlo.',
    ],
  },
  {
    version: '0.29.0',
    items: [
      'Nueva pestaña Stereogram, arriba junto a Layers y Symbols: red estereográfica equiareal de los manteos seleccionados en el mapa —o de todos, si no hay selección—, coloreada por tipo de superficie. Un lazo propio sobre la red marca un cúmulo de polos y lo puede volver a seleccionar en el mapa. Exporta a SVG y PNG, y copia la imagen al portapapeles. Su pestaña Compass enseña la brújula en vivo del teléfono, de referencia, sin anotar nada.',
      'Nuevo método de medida: Create → Dip → Digitize levanta rumbo y manteo de un símbolo dibujado en el mapa —por ejemplo, en una carta geológica escaneada e importada—: dos toques marcan la traza del rumbo y un arrastre hacia un lado fija la dirección y la magnitud del manteo. La medida queda en el punto medio de los dos toques.',
      'El método Device cambia de flujo: en vez de tocar el mapa, se ve una brújula en vivo con el rumbo, el manteo y su error, y el botón Done ancla la medida en la posición del GPS —no donde caiga el dedo—. Por eso exige el GPS activo: sin posición no hay dónde ponerla, y lo avisa con un cuadro propio en vez de dejarlo fallar en silencio.',
      'Al colocar una medida —cualquiera sea el método— se abre solo un cuadro compacto para confirmar el tipo de superficie y la unidad, anclado arriba a la derecha para no taparle nunca Done/Cancelar/Borrar a la columna de la esquina, que era el fallo que se reportó con el método manual.',
    ],
  },
  {
    version: '0.28.0',
    items: [
      'Nuevo método de medida: Create → Dip → Device lee rumbo y manteo en vivo del giroscopio y el magnetómetro del teléfono, apoyando el dorso contra la superficie. La incertidumbre no es una cifra de catálogo: sale de cuánto varían entre sí las muestras tomadas mientras el teléfono está apoyado, igual que la de un plano ajustado al DEM.',
      'Se agrega el tipo «Dyke margin» a las superficies medibles, en el mismo rojo que la traza de un dique.',
      'Elegido el método de una medida, el panel se esconde para dejarle sitio al mapa —antes solo pasaba al elegir tipo de línea o de polígono—.',
      'La unidad geológica de una medida se elige en un menú desplegable en vez de una fila de chips, para no empujar el resto del panel fuera de la pantalla.',
      'Se quita de la barra de herramientas el botón de deshacer el último vértice: quedaba redundante con el Deshacer general de la esquina. El atajo de teclado (Backspace) sigue funcionando.',
    ],
  },
  {
    version: '0.27.0',
    items: [
      'Nuevo: Import → «Download this area…» baja el recuadro que se está mirando y lo deja disponible sin señal, diciendo cuánto pesa ANTES de empezar, con progreso y con botón de cancelar. Va a una caché propia que no se poda nunca y que sobrevive a publicar versiones nuevas.',
      'El modelo de elevación se baja con holgura porque es dominio público y pesa poco: un área de 10 × 10 km son unos 5 MB y con eso quedan offline las curvas, el sombreado, el relieve 3D, los perfiles y los ajustes de plano. El panel abre con el basemap en «None» por eso mismo.',
      'Los basemaps de OpenStreetMap y OpenTopoMap NO se pueden bajar por adelantado, y la app lo dice en vez de hacerlo igual: sus políticas prohíben expresamente la descarga masiva y son servidores pagados con donaciones. Para cobertura garantizada de imagen, la vía sigue siendo convertir la zona a PMTiles e importarla.',
      'Los de Esri sí, con tope de 1500 teselas por área y con la atribución a la vista.',
      'Borrar un área libera sus teselas, salvo las que compartan con otra área guardada.',
    ],
  },
  {
    version: '0.26.0',
    items: [
      'El lazo de Elegir se dibuja a mano alzada, que es lo de fábrica; el rectángulo sigue disponible en Ajustes.',
      'Elegir con el lazo ya no exige envolver el elemento entero: basta con rozarlo.',
      'Las cruces de cerrar de los paneles son cuadrados rojos con el aspa blanca: se ven y se aciertan con el dedo.',
      'La simbología de línea cubre también los contactos, y todo tipo de línea tiene color y grosor editables.',
      'El panel de capas reparte el dibujo en Unidades, Fallas y Medidas, y anida los fondos bajo su propia cabecera.',
      'Al bajar un dataset de StraboSpot se pregunta si se quiere editar: adoptarlo traduce su simbología —una falla inversa entra como cabalgamiento, la calidad de la traza como certeza, los tags de unidad como unidades— y lo deja editable.',
      'Lo adoptado de StraboSpot se dibuja de un color único, configurable en Símbolos, para distinguirlo de lo cartografiado aquí.',
    ],
  },
  {
    version: '0.25.5',
    items: [
      'Se arregla exportar a GeoPackage con al menos una medida de rumbo/manteo en el proyecto: la tabla de puntos no tenía las columnas de unidad que la propia exportación intentaba llenar, y la app fallaba en vez de entregar el archivo. Cualquier proyecto con medidas quedaba sin poder exportar desde que existe la unidad en la medida.',
      'La suite de pruebas de navegador (`test/browser.html`) vuelve a llegar al final: un fallo suelto de esa misma tabla la cortaba a la mitad en silencio, y una sección que depende de un CDN externo hacía lo mismo con todo lo que viene después si no hay red hasta ella. Las dos quedan aisladas para que un fallo no tape a los demás.',
    ],
  },
  {
    version: '0.25.4',
    items: [
      'Los mapas offline (.pmtiles/.mbtiles) y el modelo de elevación importados vuelven solos al abrir la app: hasta ahora se perdían al recargar y había que ir a buscarlos otra vez a Archivos antes de poder trabajar.',
      'Quitar un mapa del panel de capas lo borra también de lo guardado, y cargar un modelo de elevación nuevo reemplaza al anterior en vez de acumularlo.',
      'Lo que no vuelve es el orden ni la opacidad que tuvieran en el panel: eso es del proyecto, no del archivo, así que cada mapa reaparece con sus valores por omisión.',
    ],
  },
  {
    version: '0.25.3',
    items: [
      'El modelo de elevación propio (Import → Elevation model) ya alimenta el sombreado y el relieve 3D, no solo los perfiles y los ajustes de plano: antes esos dos seguían leyendo de AWS aunque hubiera un DEM cargado y con más señal en terreno del que la app usaba.',
      'Las curvas de nivel, por ahora, siguen leyendo de AWS pase lo que pase: la librería que las genera no deja sustituir de dónde lee sus teselas.',
    ],
  },
  {
    version: '0.25.2',
    items: [
      'La caché de basemaps y DEM ya no se borra al publicar una versión nueva: antes llevaba el número de versión en el nombre, así que un arreglo cualquiera de interfaz tiraba de un plumazo los cientos de MB que alguien había precargado la noche antes de salir a terreno.',
      'La app pide almacenamiento persistente al navegador, para que esa misma caché no la evicte el sistema bajo presión de disco ni, en Safari fuera de pantalla de inicio, por no abrirse en una semana.',
    ],
  },
  {
    version: '0.25.1',
    items: [
      'Borrar se esconde salvo con algo elegido con Elegir: mostrarlo cada vez que el proyecto tiene features guardadas lo dejaba a la vista todo el rato, igual que Deshacer y Rehacer, que es justo lo que no debía.',
      'En teléfono, dos dedos ya no bascula la vista en 3D con Elegir puesto, igual que ya no la giran: solo desplazan y hacen zoom.',
    ],
  },
  {
    version: '0.25.0',
    items: [
      'Merge se muda a Topology, junto a las demás herramientas que trabajan sobre la selección; su volante ya no recorta con una barra de desplazamiento, se ve entero.',
      'En teléfono, dos dedos ya no giran la vista: con Elegir puesto, arrastrarlos desplaza y separarlos hace zoom, como el pellizco de siempre.',
      'En teléfono, la tira de herramientas baja hasta el borde de abajo: ya no reserva sitio para una barra de estado que se fue arriba.',
      'Deshacer y Rehacer se quedan siempre a la vista en su columna; Hecho, Cancelar y Borrar solo aparecen cuando hay algo a medio trazar o ya guardado.',
    ],
  },
  {
    version: '0.24.0',
    items: [
      'Deshacer, Rehacer, Hecho, Cancelar y Borrar se van de la barra de herramientas a su propia columna: arriba a la derecha en PC, abajo a la derecha en tablet, abajo a la izquierda sobre la tira en teléfono.',
      'En teléfono, la escala gráfica se muda arriba a la izquierda y la numérica arriba a la derecha; el mensaje de estado y el contador de elementos, que ya no cabían abajo, se retiran.',
      'En teléfono, elegir un tipo de línea o de polígono en la paleta la cierra sola: en PC y tablet se queda abierta.',
      'Elegir ya no se ve con la manito de Navegar: es una flecha, como en cualquier programa de escritorio.',
      'El botón central del ratón desplaza la vista también con Elegir puesto, no solo mientras se dibuja.',
    ],
  },
  {
    version: '0.23.0',
    items: [
      'Los grupos Create y Topology se despliegan también en teléfono: antes la tira de abajo recortaba el menú y parecía que el botón no hacía nada.',
      'Topology ya no se queda marcado en verde solo porque Snap o Follow trace estén encendidos.',
      'Vuelve el lazo rectangular: con Elegir, arrastrar encierra y selecciona; un toque simple sigue eligiendo de a uno.',
      'Este panel.',
    ],
  },
  {
    version: '0.22.0',
    items: [
      'Los botones de la barra se agrupan en Create y Topology, que se abren al lado como en Illustrator.',
      'Una medida de rumbo y manteo puede llevar unidad geológica, igual que un polígono.',
      'Al subir a StraboSpot, el error del ajuste sobre el DEM (σ, RMS, base) va en las notas del spot.',
      'Se retira el diagnóstico del lápiz (presión, inclinación) de la pantalla.',
    ],
  },
  {
    version: '0.21.0',
    items: [
      'Exportar la vista del mapa como lámina: marco con coordenadas, escala gráfica y norte, en SVG, PNG o PDF.',
      'Rotular los polígonos con el código de su unidad, solo donde cabe y repartido entre unidades.',
      'En tablet, todas las herramientas quedan a la vista: la barra envuelve en columnas en vez de recortarse.',
    ],
  },
  {
    version: '0.20.0',
    items: [
      'Subida a StraboSpot en su modelo nativo: las medidas llegan como orientaciones planares, las líneas como trazas y las unidades como tags del proyecto.',
      'Clic derecho y pulsación sostenida abren el menú de atributos en cualquier herramienta.',
      'Dibujar sobre el relieve 3D deja de trabarse.',
    ],
  },
  {
    version: '0.19.0',
    items: [
      'Perfiles estructurales: proyectar manteos a una sección con su manteo aparente.',
      'Espesor estratigráfico medido desde una medida y el DEM.',
      'Traza de afloramiento: proyectar un plano medido sobre el terreno.',
    ],
  },
];
