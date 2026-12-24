# Historial de versiones

## 1.6.1

- Every slider in the app (layer opacity and image adjustments, symbology, settings, profile) now follows your finger, the Pencil or the mouse from anywhere on the bar, and the map changes while you drag. Before, on iPhone and iPad the ones in Layers mostly only jumped when tapped.

## 1.6.0

- Imported GeoPackage layers can now be edited in two ways; ✎ in Layers asks which. Edit the GeoPackage layer keeps it as it is — QGIS style, columns, every point — while you move nodes, draw, split, merge, reshape or delete, and edit its attributes (press and hold a feature, or the Attributes button). Save .gpkg then gives you the original file with only those rows changed: same coordinate system, styles and other tables. Convert to FieldDraw is what ✎ did before: the layer moves into the drawing with FieldDraw symbology.
- To save on top of the original, import the GeoPackage again if it was imported with an earlier version; otherwise the edits go to a new file without the QGIS style.
- GeoPackage layers in PSAD56 or SAD69 now land where they should: without the datum shift they were drawn about 500 m (PSAD56) or 80 m (SAD69) off. Import again the ones you already had.

## 1.5.0

- Import georeferenced images (.tif, GeoTIFF): Import ▸ Choose a file… places a scanned map or an orthophoto by its own coordinates, under your drawing. UTM and lat/long in WGS 84, SIRGAS, PSAD56 and SAD69 are reprojected on the fly, with the datum shift for Chile. It behaves like any offline map — order, opacity, image adjustments, back after a reload without signal, and included in the .zip package. A large file without pyramids takes a while the first time only.

## 1.3.1

- StraboSpot upload (⬆) fixes: a dataset that was adopted and then reopened no longer lists almost every spot as “Changes: location” — the ~1 cm rounding of saved projects is no longer taken for a move. The upload now waits for the backup download to finish before sending (on iPhone the download sheet could cut the request, reported as “Could not reach StraboSpot” even with signal), retries once if the connection drops mid-send, and says exactly what failed.

## 1.3.0

- Image adjustments for basemaps and raster offline maps (PMTiles, MBTiles): the half-filled circle button on the layer row opens brightness, contrast, saturation and hue sliders, an Invert switch and four presets — Mapping base (grey and light, so your units and traces stand out), High contrast, Faded and Inverted (for night work). Each layer keeps its own settings on this device; they do not travel with the project. What you see is what the PNG, PDF and GeoTIFF exports show.

## 1.2.0

- The first time FieldDraw is opened in the browser of a phone or tablet, a short guide shows how to add it to the Home screen — with the right steps for Safari, Chrome, Samsung Internet or Firefox, and an Install button where Android offers one. Installed, it opens full screen, works best without signal and, on iOS, keeps your work: Safari can erase a website’s saved data after 7 days without opening it. About → Add FieldDraw to the Home screen shows it again.

## 1.1.0

- Version history: the project is saved automatically on this device every few minutes while you work — the last 30 versions, plus the last one of each day for two weeks. Project → Version history… restores, downloads or deletes any of them. Opening another project, starting a new one or restoring a version first keeps the current one in the list.
- Google Drive: connect your Google account in Project → Google Drive and the project data autosaves to a FieldDraw folder in your Drive, always to the same file (Drive keeps its earlier revisions). With no signal it waits and uploads when the signal returns. FieldDraw only sees the files it creates.
- Back up everything to Drive (.zip): the full package — imported layers, offline maps and elevation model — uploaded in 8 MB pieces that resume after a dropped connection. Open from Drive… lists the projects there and opens them.

## 1.0.0

- FieldDraw 1.0: the first stable version.
- New icon: a pencil drawing a reverse fault on a simplified geological map, in the colours of the chronostratigraphic chart. The same drawing in the browser tab, the home screen, the app bar, About and the loading screen.
- Loading screen: while the app starts you now see shaded relief and contour lines of Antuco volcano, with the app icon and the version number, instead of a half-ready interface over an empty map.
- The map buttons (zoom, north, GPS, zoom to data), the scale bar and the map credits now wear the same dark theme as the rest of the app.
- On a phone, the top row of buttons fades at the edge where more buttons are hidden, so it is clear that it slides.
- With a keyboard, the focused button is outlined; buttons respond to the pointer with a short transition.

## 0.64.0

- Smaller projects: coordinates are stored with 7 decimals (about 1 cm), which cuts a large drawing by about a third in every autosave and saved file, and makes the autosave a little faster.
- Save project now writes a compressed .fdproj.json.gz, about a quarter of the size, easier to send by mail or chat. It is still the same JSON inside; Open project reads it and the old .fdproj.json alike.
- The .fdproj.zip package compresses the project and the imported layers; offline maps and the DEM go in as before, uncompressed.

## 0.63.0

- Dip ▸ Manual asks where each measurement goes before placing it: Tap (the next tap on the map places it) or GPS (it goes at your current position, and the GPS accuracy is stored with it). A tap on the map before choosing no longer creates a measurement by accident; it just shows the question again. Device keeps re-arming itself after each Add measurement, as before.
- Faster start-up: the fault, fold and strike-and-dip symbols are now drawn on the CPU instead of being read back from the graphics card, which took about a second on the first launch.

## 0.62.2

- Large drawings respond faster: an edit (dragging a vertex, adding a line, changing a note, deleting) now sends the map only the element that changed instead of the whole drawing. With thousands of elements, each change used to freeze the app for a fraction of a second.

## 0.62.1

- Stereogram on the phone: dragging a finger on the net now draws the lasso straight away (Plot and Faults), instead of scrolling the view and dropping the lasso.
- The net stays still: the view scrolls only when dragging from the controls below the net (or the header), never from the net itself.

## 0.62.0

- Stereogram lasso: choose ✎ Lasso (freehand) or ▭ Box in the bar above the net, the same two shapes as Select on the map. Hold Shift to add to what is already lassoed.
- Fault-plane solution (Faults tab): drag a lasso over the per-fault P (circles) and T (squares) axes to pick their faults. They are highlighted on the net and in the list, and the rest is dimmed. “Only these” computes the solution from just that population, “Leave these out” switches them off, and “Select on map” selects them on the map.
- StraboSpot datasets: several can now be unlocked 🔓 and edited at the same time. Opening one no longer locks the others; each row keeps its own ⬆ to upload only its own edits.

## 0.61.0

- Topographic profile: the line is now coloured by the local slope of each stretch between samples, from cold (blue, gentle) to warm (red, steep), with fixed classes (<2° … >40°) and a legend under the chart. The summary shows the mean slope of the route in degrees and %, and dragging over the chart also reads the slope at that point. The PNG/SVG figure carries the same colours, legend and mean slope.
- Plane + line with Device: the live compass now draws the line (striae or lineation) in plan view and reads its trend/plunge and its rake within the plane right under the strike/dip, warning when the line falls off the plane.
- New structure type: Magmatic foliation (Sm), drawn with an open triangle tick so it is not confused with tectonic foliation S₁. It can carry its magmatic lineation as plane + line, and goes to StraboSpot as foliation with foliation_type magmatic (and comes back as such).

## 0.60.0

- Lasso selection list: tapping one of the points or structures caught by the lasso now opens its attributes next to it, ready to read and edit — notes, name, unit, samples, strike and dip… If it is off screen, the map pans to it first.
- The list stays open while you edit, with the current one highlighted: tap another to move to it, or use ‹ › in the list header to go to the previous or next one. “Select all again” brings back the whole lasso selection, and ✕ closes the list while leaving the feature you were editing open.

## 0.59.1

- GeoPackages downloaded from StraboSpot now read properly: the Notes field — the outcrop descriptions — no longer arrives empty. Notes stored as binary text are read as text, accents garbled into “PlutÃ³n” are repaired, and notes with HTML markup (<p>, <br>, &oacute;…) become plain text with their line breaks.
- Long-press a point of the imported layer and Notes (and any description) shows as a full-width paragraph.
- Edit (move into the drawing) keeps the descriptions: StraboSpot stations and samples without strike and dip become control points — name, unit, sample ID, description, purpose, date and altitude — with Notes in their Notes field instead of being dropped. Measurements, lines and polygons also bring Notes into their own note.

## 0.59.0

- Several samples per control point: the point form has a Samples group where “+ Add sample” adds as many as the outcrop gave, each with its own Sample ID, description and purpose (✕ removes one). The properties of a point already placed edit, add and remove samples the same way.
- Consecutive sample codes: set a Sample code prefix (e.g. ACRC) and each new sample arrives coded ACRC01, ACRC02… — the next number after the highest sample on the map, counting the ones already on the form. It is separate from the point prefix (DCR01…) and is remembered between sessions.
- New Samples panel (flask button, top right): every sample of every point in one list, sorted by code, with its point, unit, purpose and description, and a filter. Tap one and the map flies to its point, selects it and opens its sheet with the point’s description.
- Exports and StraboSpot: in the CSV and GeoPackage the samples of a point share one cell, separated by “; ”. Uploading to StraboSpot creates one sample per sample, and sending edits back to an existing dataset adds the new ones to the spot without touching the ones already there.

## 0.58.2

- The project name is remembered: what you type in Project → Name is still there the next time you open the app, and it follows the project you open (and clears with New project).

## 0.58.1

- Save with maps, DEM & layers (.zip) now packs everything: the imported GeoPackage layers — the control points and structural data that came from a GeoPackage — travel inside the zip, next to the project, the offline maps and the DEM. They used to be left out, so on the other device those points and measurements were missing.
- Opening the zip brings the layers back with their style, visibility and opacity; one that is already open is not duplicated. The button is enabled whenever there is an imported layer, offline map or DEM to pack, and closing a project asks to save the full package in those cases. Older zips still open.

## 0.58.0

- Navigate → Select without the button: rest a finger or the pencil on an empty spot of the map for a moment (a ring confirms it) and drag — the app switches to Select and the drag becomes the lasso, starting where you rested. A normal drag still pans the map.
- It only triggers where there is nothing drawn, imported or from StraboSpot under the point; on top of something, holding still opens its properties as before. A second finger cancels it and goes back to moving the map.

## 0.57.1

- Stereogram on a phone: the net now fits whole — it used to overflow its frame and lose the N and S ends and the fault-solution header. In portrait the net takes the full screen width with the controls below (scroll to reach them); the type filter is a single sliding row and the tabs span the width. In landscape, net on the left at full height, controls on the right.
- Faults tab: if the solution cannot be computed, the tab now says why instead of staying blank.
- Faster start after an update: a new version only downloads the files that changed (unchanged ones are revalidated, a few bytes each) instead of the whole app again, so the one-time reload after publishing comes sooner and competes less with the map tiles.
- Faster first paint of the map: strike/dip symbols and control-point shapes are drawn when first needed instead of all at start-up, and the layout is measured once instead of four times.

## 0.57.0

- Stereogram → new Faults tab: the fault-plane solution of the faults with full datum (plane + striae + sense of slip), ported from the Fault-plane Solver QGIS plugin — per-fault P/T axes, Bingham mean axes P̄/T̄/B̄, the double-couple beachball shaded by regime, and the Michael stress inversion (σ1/σ2/σ3, R, R′, misfit β) with 4 faults or more.
- Each fault has a checkbox: untick it to leave it out and watch the regime, R and β change at once. Faults without striae or with an undetermined sense are listed as left out; inconsistent ones are flagged with the reason.
- Draw options like the plugin: fault planes, poles, striae with hanging-wall arrows, P and T axes, mean axes, nodal planes, beachball shading, stress axes and header, plus best-fit double-couple or full tensor. PNG, SVG and Copy export the solution as shown.

## 0.56.2

- Stereogram: the type filter and “Clear lasso” moved to a bar above the net. On a phone they used to sit far below the net, out of reach, so they seemed not to work.
- Stereogram: tapping outside the poles (on the net or on the margin around it) now clears the lasso.

## 0.56.1

- Device method: the compass is bigger. The panel is wider and the dial grows to fill it (up to about 390 px, limited by screen height so “Add measurement” stays reachable), so the strike/dip reading below no longer shrinks it.

## 0.56.0

- Stereogram from a map selection: when the lasso or rectangle wraps dip measurements together with contacts, polygons or control points, only the structural data are plotted, and the note says how many other features were left out.
- Stereogram filter by type: the “By type” legend is now a set of checkboxes. Untick bedding, foliation, joints or fault planes to hide them from the net, the mean vector, the beta axis and the average plane; the choice is kept while the app is open.

## 0.55.3

- iPhone/iPad, Device method: level the phone ONCE and measure plane after plane. “Add measurement” no longer drops north (it used to restart the sensors, so you had to level before every measurement), and leaving Device for up to a minute keeps it too.
- North is now held by the gyroscope for 3 minutes instead of 45 s. Each time the phone passes level again it renews north by itself and measures how much this phone’s gyroscope drifts, and the hold time adapts to that (2° of drift, between 45 s and 10 min).

## 0.55.2

- iPhone/iPad: fixed the Device method failing with “No compass-referenced orientation arrived” and falling back to Manual when it was opened with the phone tilted (a regression in 0.55.0). It now asks you to hold the phone level for a moment to find north, and actually locks north even with normal sensor jitter.

## 0.55.1

- The map buttons — go to my GPS position, zoom, compass, fit all — now work with the Select tool (and every drawing tool) active. The selection lasso was swallowing their taps.

## 0.55.0

- New “Check compass” button (Device panel and Compass tab): turn the phone one full circle, level, and FieldDraw compares the compass against the gyroscope to tell you whether it is calibrated (±° of heading error), with figure-8 calibration steps when it is not.
- The Device reading now warns when the compass is out of calibration — from iOS’s own accuracy figure, the browser’s calibration alert, or a failed check — and each measurement stores the compass accuracy / check result in its properties.
- Magnetic declination: the phone compass readings (Device method and Compass tab) are now corrected to TRUE north with the local declination from the World Magnetic Model (WMM2025), computed on the device, offline, at your last GPS position. A “True north” checkbox switches back to magnetic north; each measurement records which north and which declination it used.
- The Position tab shows the magnetic declination at your location (with a Copy button).
- iOS: fixed strikes on steep planes. North was being re-fixed while the phone was tilted on its way to the outcrop, where iOS’s compass heading is unreliable; it is now fixed only with the phone level and still, then held by the gyroscope.

## 0.54.0

- The Unit list of a control point (and of a dip measurement) now ends with “+ New unit…”: type a name and a code and the new unit is created and selected on the spot, without leaving the form.
- Fault type for fault-plane measurements has a new option, UND (undetermined), for faults whose sense of movement could not be determined. It is drawn without a kinematic ornament, shown as “Undetermined” in the tables and the GeoPackage, and the stereogram draws no motion arrow for it.

## 0.53.0

- Create ▸ Control has a Code prefix field: with “DCR”, each new observation point is named DCR01, DCR02, DCR03… automatically, continuing from the highest number already on the map. The prefix is remembered between points and sessions; the name can still be edited by hand.
- Fixed: points from an imported GeoPackage seemed to vanish when the app was reopened without signal. They were kept on the device, but the map reopened at its default view, far from them. The opening view now frames the restored GeoPackage layers together with the drawing, they are drawn even if they load before the map, and they are also saved when the app is closed from the app switcher.

## 0.52.1

- GPS position (latitude, longitude, UTM) moved to its own Position tab in the Stereogram, so the compass keeps its full size. The coordinates are now dark and larger on a light background: they could not be read before.

## 0.52.0

- The Compass tab of the Stereogram now shows your GPS position under the compass: latitude, longitude and UTM (WGS84, zone and band, easting and northing), with the accuracy and elevation of the fix. Each coordinate has a Copy button. The heading is the same live reading as before. The position uses the phone GPS and needs HTTPS, like the rest of the location features.

## 0.51.0

- Imported GeoPackage layers now stay on the device: they are still there when you reopen the app, with no signal and without picking the file again. Their eye and opacity are remembered too.
- Every restored layer keeps its ✎ button, so it can be moved into the drawing and edited with all the tools (vertices, split, merge, reshape, holes). Once edited, it is saved with the rest of the drawing.

## 0.50.0

- Downloaded satellite imagery now shows with no signal. Esri tiles (Imagery, Topographic, Terrain, Hillshade, place names) have no file extension in their address, and the offline layer was not recognising them as map tiles: they were downloaded and stored, but never served from storage. Any Esri area downloaded before this version starts working as it is — nothing to download again.
- Elevation and basemap download separately: set either one to «None». Typical use: the elevation of a wide area, then the satellite image of a smaller zone at full detail.
- Basemaps can be downloaded to z18 (~0.6 m/px) and z19 (~0.3 m/px), and the per-area cap went from 1500 to 5000 tiles, enough for about 15 × 15 km at z17 or 7 × 7 km at z18. The estimate says up to what map zoom the area will look sharp.
- Satellite imagery looks sharp on iPad and phone screens: it is now requested at the screen's real resolution instead of being stretched to double size. Maps with text (topographic, place names) are unchanged, so their labels keep their size.
- Each downloaded area has «Check» (counts, with no network, how many of its tiles are really stored) and «Complete» (downloads only what is missing). Every tile is retried up to three times before it counts as failed, and the app asks the browser to keep the storage persistent.

## 0.49.2

- Device mode: after adding a measurement the app goes straight back to reading with the same surface type, unit and line, ready to tap the compass — so several similar measurements can be taken quickly. To change type or unit, close the compass panel and edit the palette.

## 0.49.1

- The app now reopens where you left off — same view and same basemap — instead of always starting at the default location. Before, a downloaded area looked missing on reopening simply because the map was looking somewhere else (or at a different basemap).
- Import → Download this area: each downloaded area has a «Show» button that flies to it and switches to the basemap it was downloaded with.
- Downloaded tiles are now matched regardless of the server's Vary header (the elevation server sends one), so they are served from the cache every time.

## 0.49.0

- Intermittent signal no longer deletes or hides what you downloaded: an offline map (MBTiles/PMTiles) that fails to reopen is kept and retried on the next launch instead of being dropped, and an app update that only half-downloads is discarded — the previous version keeps running, intact.
- Zooming past the downloaded detail without signal shows the parent tile enlarged instead of a blank hole; tiles that failed during a signal drop are requested again when it comes back.
- Much faster start: the app opens straight from the cache instead of waiting on a weak network, modules load in parallel, and offline maps reopen without the large MBTiles holding up the rest. Updates apply when the app opens, never mid-session.
- Plane notation: choose Strike (RHR) / Dip (045/32) or Dip / Dip azimuth (32/135) in Symbology, or with the RHR ⇄ Dip/Az button in the palette. It changes how planes are typed and shown; the data is still stored as RHR strike.

## 0.48.0

- New project now starts truly blank: the drawing, units, symbology, saved sections, StraboSpot datasets, imported GeoPackage layers, offline maps and the imported elevation model are all removed — and forgotten by the browser, so they do not reopen on the next launch.
- Before a project is closed —New project or Open project— the app asks whether to save it first: Save, Don't save or Cancel. With offline maps or a DEM open, Save writes the .zip package. Closing the tab with unsaved changes shows the browser's own warning.
- Two free basemaps with place names: «Esri — Place names (overlay)», transparent labels (toponymy, boundaries, roads) that sit on top of the imagery or any other basemap, and «CARTO — Voyager», a street map built on OpenStreetMap.

## 0.47.0

- Export the map view as a georeferenced GeoTIFF (Web Mercator, EPSG:3857, rotated views included): just the map, no frame, at 1×–3× resolution. It opens in place in StructuralSketcher's map view, QGIS or ArcGIS.

## 0.46.1

- Autosave no longer stops silently when browser storage fills up: the drawing also goes to IndexedDB, the newest copy wins on reopen, and you get a warning if neither copy fits.
- Pending changes are saved when the app goes to the background or closes (iPad included).
- Offline tiles: cached tiles are no longer downloaded again in the background, and broken or opaque responses are not stored.

## 0.46.0

- Structural section: mouse-wheel zoom, projected contacts drawn as lines at their elevation, dips coloured by unit, and the section can open in its own window.

## 0.45.0

- Zoom-to-all-data button next to the map zoom; average plane from the stereogram; create StraboSpot projects and add just the selected features to a dataset; profiles open in StructuralSketcher.

## 0.44.0

- Send your edits back to the StraboSpot dataset you are editing with ⬆: only what you changed is updated, everything else in it goes back untouched, after a review and a backup.

## 0.43.0

- Update a StraboSpot dataset with ⟳ to see what its author changed since you loaded it. You review first; when a spot changed on both sides, you choose which version stays.

## 0.42.0

- Load several StraboSpot datasets at once — say, one per person in the project. Each comes in locked 🔒 with its own colour and eye 👁; unlock one to edit it.

## 0.41.1

- Fix: importing your own elevation model (Terrain-RGB .pmtiles) was always rejected as "does not decode as Terrain-RGB"; it now loads.

## 0.41.0

- A line measured as a rake keeps the rake as the measured value; the measurement menu and the exports also give its trend and plunge.

## 0.40.0

- Device plane + line: the plane comes from the back of the phone and the line (striae, L₁) from its long edge, read in the same sample.
- The stereogram plots each line as a square; faults with a sense of slip get an arrow showing how the hanging wall moves.
- The line can be typed as a rake: it is converted to trend and plunge on the measured plane.

## 0.39.0

- Plane + line: fault planes (Flt) can carry their striae and foliation (S₁) its lineation L₁, as trend/plunge; the rake is computed and a line that falls off its plane is flagged.
- Every structural measurement has Notes and a Quality rating from 1 to 5.
- Observation points: a much larger Notes box that grows with the text; on a computer, drag its corner to resize it.
- Stereogram ▸ Compass: no needle — the compass rose turns so N stays on true north, and the strike of the top of the device from north is shown.

## 0.38.0

- Line symbology is set per group — one colour and width for all contacts, all faults, all folds — with ornaments tuned by family instead of type by type.
- Observation points can use a circle, square, triangle, diamond, star, pentagon or cross; the fill still follows the unit, and the icon travels to QGIS.
- Placing an observation point now asks first: tap the map or use the GPS. The form opens after, full screen on a phone, and the point is only created when you save it.

## 0.37.0

- With several features selected, a list shows them all by name; tap one to keep only that one.
- Device method: tap the compass to stop the measurement, tap again to resume.
- StraboSpot fault lines with no sense of slip come in as undifferentiated faults, and go back up as plain faults.
- The logo on the main screen now carries the app name.

## 0.36.0

- Fixed: zooming repeatedly in 3D could freeze the map for minutes.
- Fault lines: change the fault type (Thrust, Normal, Dextral, Sinistral, Undifferentiated) from the line menu.
- GeoPackage: new fault_type column on lines and fault_sense column on measurements, read back on import.
- The white halo of fault and fold ornaments now merges with the line halo instead of drawing over the line.

## 0.35.0

- Opening a project moves the map to where its features are.
- StraboSpot geologic-unit tags now fill the Unit of imported measurements, and go back up with them.
- Bedding (S₀), foliation (S₁) and fault planes (Flt) have their own symbols; Flt asks Normal, Inverse, Left- or Right-lateral and draws it.
- Fault ornaments (teeth, balls, half-arrows, fold arrows) get the same white halo as the trace; strike-slip arrows have an adjustable separation.
- Pick the zoom from which dip values are written next to their symbols.
- Stereogram ▸ Compass: the needle stays fixed and the dial turns, so N always points to true north.

## 0.34.0

- Control points get a Name field — the station or outcrop, for a point with no sample to name it by.
- The Create ▸ Control panel is bigger and laid out top to bottom, with a proper multi-line box for Notes.
- Place a control point at your current GPS position, not only by tapping the map.
- A visible Done button closes the point, both while placing one and while editing an existing one.
- Control point label and size settings moved to the Symbology panel, next to the dip symbols.

## 0.33.0

- New Create ▸ Control tool: control points with unit, sample ID, description, sampling purpose and notes.
- The date and time of capture are stamped when you place the point and written out on export — never typed by hand.
- Control points are coloured by their unit, and you choose what the map label shows (sample ID, unit, purpose…).
- They export as a GeoPackage layer with its QGIS symbology, and as a CSV for the spreadsheet.
- StraboSpot observations and samples now come in as control points, and go back up as native samples.
- Fixed: exporting a GeoPackage failed outright — the points table was missing a column it was writing.

## 0.32.0

- Redesigned toolbar icons (Units, Symbols, Stereogram, StraboSpot, Settings), 10% bigger.
- StraboSpot sign-in remembers the last email on this device.
- Compass tab: just the heading from north, smoothed for a steady reading.
- Stereogram: mean vector now shows its 95% error cone; the lasso drives Mean vector and a new Beta (fold) axis; About shows the app logo.
- Settings panel: fixed text overflowing its boxes, and trimmed throughout.

## 0.31.0

- Placing a measurement no longer re-asks its type and unit — that now happens beforehand, in the palette.
- Digitize sets strike with a single drag, like drawing with a ruler.
- Stereogram gets a Mean vector checkbox: the cluster's average strike/dip, with a concentration figure.
- The Device method settles on a reading faster, without accepting a noisier one.
- The live compass needle now looks like a real compass needle.

## 0.30.0



## 0.29.0



## 0.28.0



## 0.27.0



## 0.26.0



## 0.25.5



## 0.25.4



## 0.25.3



## 0.25.2



## 0.25.1



## 0.25.0



## 0.24.0



## 0.23.0



## 0.22.0



## 0.21.0



## 0.20.0



## 0.19.0


