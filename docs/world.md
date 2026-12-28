# The world and the road

Read before changing the shape of the land, water, the road, the bridge, greystones, nations, or where anything stands.

- **Per-file world seed, one map.** The shape of the world is `atlas.js` and
  is the same in every file. The seed bends the coast by some thirty metres
  and decides the hills, the weather and where the small places are.
- **J: "Do not interpret. I want the map from the picture I sent."** The
  coast, islands, lakes, ranges, road and marked places were plotted from
  the photo of the book's map, on a sheet of 1860 by 1270 units; `onSheet`
  turns units to metres. Do not tidy it. Not on that map, and placed by
  Claude with J's yes: Trebon, Levinshir, Haert, Severen, Newarre, the
  starting hill and the lane to Tarbean. The University, Imre and Tarbean
  stand a little apart from their dots, or they and the river overlap.
- **Haert and Levinshir are laid after the rain** (`settle`), so building them moved no
  other hill. `lean` is how far a town may slope each way: a plane is fitted to the land
  that is there and held between those, and the edges fade out over 60 m. Haert is 60 m
  south of its old mark, and Levinshir 140 m west of its, off a marsh. Haert is dry: it is
  hard against the edge of the map, and most weather goes by to the west of it.
- **Erosion is the terrain.** `rawHeight()` is only a starting point; the
  playable field is a grid of 2048 by 1400, four metres to a cell, eroded, then sampled. Detail noise fades
  out near sea level — without that it re-cuts the coastline into puddles.
- **The map says where the water is, not the rain.** `shoreAt` is metres in
  from the nearest water. `carveLandmarks` holds land above the line and
  water below it after erosion, so nothing silts up and no pit is a pond.
  `STILL` keeps the bend small where a channel is narrow, and at the bridge.
- **The Omethi lies at sea level**, from its lake to the Reft. That is why it
  works where the river tried before did not: one waterline, one sea shader.
- **Gullies are bare earth, and they wander.** `flowMap` shares each cell's
  water among all its lower neighbours; giving it all to one of four ruled
  straight dark stripes down every hill. `washAt` bends the line, breaks
  its edge and thins the grass. It is about 5-9% of the land. Flow is read
  after `carveLandmarks`, or a carved hill wears the old ground's streams.
- **The road is geometry, not a colour.** `textures.js` takes each
  straight piece of `ROADS` as a uniform and measures distance per fragment. Never infer
  "this is road" from the vertex colour — that paved every grey rock in the
  world and was the cause of a long bug.
- **The road is surveyed, not draped.** `gradeRoads` in `world.js` runs
  after erosion and after `carveLandmarks`: it samples the eroded land
  along the centreline, smooths it with three wide box blurs, caps the
  embankment at 11 m, then holds it to 8.5 % in two exact min-sweeps.
  Lowering only, so the cap survives and a spur is cut through rather
  than climbed. The grid is then blended toward that line over a width
  that grows with the depth of the cut, which is what makes a pass. The
  blend weight is kept in `ROADW` so `heightAt` can switch its detail
  noise off over a surface that was graded flat on purpose. Pairwise
  relaxation is *not* enough here — it diffuses about ten stations per
  ninety passes and leaves 30 % gradients standing.
- **`TRACKS` are not `ROADS`.** Bare earth one cart wide: no grading, no paving,
  no traffic, and not on the map, because J's map has no road there. The first
  three of `STREETS` in `trebon.js` end where they begin.
- **Buildings get the ground cut to fit.** `levelSites()` digs a flat pad into the baked field after
  `buildPOIs`, taking the **median** of the ground it covers so cut and
  fill are about equal and the terrace reads as dug rather than dropped
  on. It must run after `bakeTerrain` (sites are chosen from eroded
  land) and after `gradeRoad` (a pad must not lift the carriageway);
  it writes each site's new `y` back, so anything holding a height
  sampled earlier is stale.
  The flat is 1.5x the footprint and blends out to 2.6x — not for
  looks, but because a cell of the field is four metres. A pad the size of a five-metre slab spans one cell and
  bilinear sampling puts the slope straight back inside the footprint.
  Measured: worst relief under a delve went 3.55 m to 0.84 m.
- **A delve lies on the slope; an inn gets the slope dug flat.** Two
  different things and two different answers. Anything with
  `faceDownhill` in its userData is turned so its mouth looks downhill
  and *pitched to the ground normal* in `buildProp`, clamped to 21
  degrees — a stone arch set into a hill at fifteen degrees reads as
  built into it, the same arch held level reads as dropped on it.
  Those props are deliberately excluded from the dig: a flat pad under
  a pitched slab only fights the pitch.
- **A building is sited at its own scale.** `slopeAt(x, z)` samples at
  1.4 m; anything with a flat base is tested with `slopeAt(x, z, 5.5)`
  as well, or it gets placed on ground it does not stand on.
- **Nothing is propped up on a slab.** An apron used to be fitted round
  every prop to hide the gap under it, and on a slope it stood out as a
  black shelf. Now a building has `FOOTING` metres of its own foundation
  in the hill; loose pieces go in `userData.loose` and each is put on the
  ground beneath it; `userData.lie` pitches a chest or a stair to the
  slope and digs in whatever the clamp leaves over.
- **Ask for the ground where a piece ends up after its prop is turned.**
  Asked for before the turn, a ring of stones was seated on the far side
  of the hill and hung in the air on this one.
- **A stone is bedded in the ground you can see.** The mesh is a 2.4 m
  lattice, up to 0.36 m under `heightAt` in a dip, so `heightAt` alone
  leaves things hovering: use the lower of it and `drawnAt`. A piece with
  `userData.bed` (its radius) goes half its height into the lowest ground
  under its rim. Check floating against `drawnAt`, never `heightAt`.
- **The sheet is 8.4 km by 5.7**, wide enough for the marks round Imre to
  stand clear of each other. The land runs on off the east and south edges;
  he is stopped 90 m short of them.
- **Nations are an elliptical mask in `world.js`, not noise.**
  `nationAt()` names the country; `climateAt()` pulls temperature and
  moisture toward what that country should be. Without it the
  Commonwealth came out desert on some seeds. `money.js` `coinageAt()`
  reads the same mask — do not reintroduce a coordinate test there.
- **Mountains live in `rawHeight`, not `carveLandmarks`**, so erosion gets to
  cut them. `RANGES` says where; `mountains` bends the line and lifts the
  country in front of it, or a range stands on the map as a separate strip.
- **`WAYSTONE_SITES` keeps its order**: a greystone's `region` is its index. A
  save records a woken stone by its *position*, so `resettleWaystones` carries
  it to the nearest stone within 160 m.
- **`f.land` is the layout a file was last open on.** `resettle` brings a file
  from the old round world over: stones by name, him to the stone he was
  nearest, and the map he had walked is cleared, since it is of somewhere
  else. Move the whole world again and `LAND` goes up.
- **A road stops at a town's gate, not in its middle**, or the grading
  trenches the town's own floor, unless the town carries `meetsRoad`.
- **`meetsRoad` names the road brought in at the town's level.** `gradeRoads`
  pins the line to the pad across the footprint and lets it stray by no more
  than `ROAD_GRADE` beyond, so 8.5% still holds; the 11 m fill cap does not.
  The bridge and the mouth of the lane are pinned the same way. Two pins too
  close for the grade between them cannot both hold.
- **`levelled` runs twice**, before the rain and after it, so a blend in it
  bites twice. The University's ground is written as half a slope for that
  reason: written whole, a hill there was a 54 degree bank.
- **The Great Stone Road is one straight line**, from the foot of the Stormwal
  to the bridge. Traffic, `roadProject` and `roadPointAt` mean that road;
  `roadDist` means any.
- **The Omethi runs in a canyon at the bridge**, 36 m deep and about 70 from
  rim to rim (`gorge` in `world.js`). J's picture of the Great Stone Bridge: a
  very pronounced arch, high above the water, over two hundred feet long, two
  wagons wide. The country comes up to the deck, so the road reaches it on the
  level and stays straight on the map. `survey` ignores the drop (`over`),
  `dig` stays out of it, and `PAVED` is the road without the bridge, or the
  walls below are painted as carriageway.
- **Straight on the map, not level.** J's reading of the book. The road rides
  the swells of the land, 5 to 45 m high on most seeds, at up to 8.5%, and
  climbs to the bridge, because a river cuts its canyon through high ground.
  The blur in `survey` sets how short a swell it follows: 7 stations, was 11.
- **The Archives are first seen from the crest of the bridge.** J, from the
  book. The paving climbs 12 m at about 24 degrees (`bridgeRise`), and three
  things keep the rest of it true: the University stands exactly in line with
  the road, low in the country behind the canyon, and `UNIVERSITY.tall` is no
  more than the crest can hide. Raise any of them and they show from the road.
  `universityWood` is the trees round the town. A body feels half that
  slope (`bridgeSlope`), or a loaded cart takes two minutes to cross.
- **Measure a new town site on several seeds** before building it: one seed
  cannot tell a plain from a mountainside. Severen now stands on ground that
  falls 5 to 7 m across it before it is levelled, Atur and Newarre under 2.
- **`PLACES` is names, `TOWNS` is buildings.** A place with a name,
  a position and nothing standing on it lives in `PLACES` and is only
  ever a label; when something gets built there it moves to `TOWNS`
  and loses its `PLACES` entry, or the map letters it twice. Countries
  are drawn whether you have been or not — a map you buy in Imre has
  them on it — and everything else waits until you have seen it.
- **The seabed shelves by distance from the shore** (`seabed`), and is put
  back after the rain, or the bays fill and the sea reads as a flooded car park.
- **The Fae ring raises its own ground.** Anything under 3 m is dropped
  by `buildPOIs`, and the sea had taken the ring on one seed in twelve.
  `carveLandmarks` lifts a low hollow to 5 m there and nowhere else.
- **The lightning tree makes its own hill, clearing and brook.** `raiseTree`
  runs after the roads are graded, so nothing later cuts through them, and
  `LIGHTNING`, `brookLine` and `brookTop` in `world.js` say where all of it is.
  The bed is
  dug and the water drawn from the same two lines, so change those, not one side.
