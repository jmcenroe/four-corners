# Maps, menus and phones

Read before changing the big map, the mini map, the HUD, menus or touch.

- **The dial is not flipped.** North is -z and a canvas counts down, so one
  turn by `cam.yaw` is all of it. A flip drew left on the right for a long
  time. `#compassN` lies over the dial and carries N round the rim.
- **Leaving is the only warning a phone gives.** It drops a hidden page when
  it wants the memory, so `save(false, true)` writes quietly on
  `visibilitychange` and `pagehide`. Sound stops then too, and `resume`
  wakes any state but 'running': an iPhone says 'interrupted' after a call.
- **The frame round an artifact answers `confirm()` with no.** ERASE FILE did
  nothing for as long as it asked that way. Ask on the page.
- **The name box is the chosen file's name, and editing it renames the file**
  (J: no separate button). Leaving the box is what does it, which comes between
  a press on a row and its click, so `rename` must not build the rows again.
  Loading files refills the box only if nobody typed in it.
- **Overlays carry the safe area, panels fill what is left.** The Claude app
  draws the page under its top bar, and the map's CLOSE was beneath it.
- **On touch the way out of a panel is sticky**, or RESUME is 2000 px down.
- **The tray has three shapes**: a column on a tall phone, two by two under
  720 px, beside the cluster on its side. As a column it left the screen in
  landscape and lay over MENU.
- **The map is inked, not shaded.** `ensureParchment` builds it from
  the same height field as the world: paper grain, hillshade, hachures
  past slope 0.34, contours every 22 m, ruled hatching for the sea, an
  ink line along the coast. Land ink is clamped at 0.66 — ink that
  saturates stops carrying shape, and a mountain and a cliff print the
  same. It is a *second* canvas: the minimap keeps its colour base,
  because a dial read out of the corner of the eye wants hue and a map
  you stop to read does not.
- **The place name by the clock is `placeNameAt`**, not the nearest greystone,
  which called all of Yll Tarbean. An island first, then a named place within
  400 m, then the Eld or the Stormwal, then the country.
- **Unsurveyed country is bare paper, not black.** A cartographer
  leaves what he never saw empty.
- **Lettering is one pass at the end, strongest first.** Built places,
  then greystones, then countries, then named dots. A name takes the
  cheapest spot, counting symbols crossed and distance strayed, and
  never crosses another name; one with no room is dropped and its dot
  stays. Symbols are drawn over names. Countries hunt mostly *up and
  down* — sideways they would end up written over the neighbour, which
  is how ADEMRE once came to sit on the Eld.
- **The map opens close, on you.** Fitted whole into the window it came
  out near 400 px on a laptop and could not be read. `mapView` is
  `{x, z, side}`: a world position and the sheet's size in CSS pixels.
  It opens at one and a half times the browser's width, never under 2000 px. ALL shows
  the whole sheet, with the small places as dots. Names are laid out again on a zoom, only moved on a pan.
- **The mini map is the button for the big one**, on every device; Tab and
  the pad's Select still work. A locked mouse has no pointer to click with.
- **On a touchpad every swipe on the map pans**, whatever its size; a
  fast swipe looks just like a wheel notch. Pinch zooms about the cursor.
- **The map and its key draw from one table, `MARK`.** The old key used
  the menu icons, and none of them matched the map.
- **Small places are named by `nameSites` in `world.js`**: delves, camps,
  inns and iron wheels, from the ground they stand on and their own
  position, no two alike on a map. The name is `poi.title`; `poi.name`
  stays for places the world knows. Changing the word lists renames
  places in existing files. The map prints a name only on clean paper;
  pointing or tapping gives the name and `mapNote`'s one line for all.
- **Map canvases are kept per heightmap**, not once per page. A second
  file with another seed used to open on the first one's map.
- **The pointer is only ever held in play.** The browser grants a lock a moment
  after it is asked for. BEGIN asked as the choice of paths came up, so the
  mouse was gone and no path could be clicked. `onLockChange` in `ui.js` gives
  it straight back in any other state.
