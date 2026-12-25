# The Four Corners

A third-person open-world game that runs in the browser, published as a
Claude Artifact at

    https://claude.ai/code/artifact/953ca670-1ffb-4119-a0a9-1c0007f8fa5e

**It is set in Patrick Rothfuss's Kingkiller Chronicle** — deliberately,
as fan work, drawing on *The Name of the Wind*, *The Wise Man's Fear*,
*The Lightning Tree* / *The Narrow Road Between Desires*, and a
speculative reading of *The Doors of Stone*. See `LORE.md`, which holds
the world mapping and the Doors of Stone interpretation the game is
built on; read it before adding any place, creature or line of dialogue.

Two rules on top of that:

- **No prose from the books is reproduced** — no verse, no song, no line
  of narration. Names, places and ideas are borrowed; every word in the
  game is written for it.
- **Not for sale.** It is a personal project in someone else's world.

The art, music, terrain and code are all still original to this project,
and still procedural — see the hard constraint below.

## Running it

```bash
python3 -c "import http.server,os;os.chdir('four-corners');H=type('H',(http.server.SimpleHTTPRequestHandler,),{'end_headers':lambda s:(s.send_header('Cache-Control','no-store'),http.server.SimpleHTTPRequestHandler.end_headers(s))});http.server.ThreadingHTTPServer(('127.0.0.1',8781),H).serve_forever()"
```

A plain `python3 -m http.server 8781` works too, but caches — see
Working style. Node 22 is installed via nvm (the system `node` is v8, so source
`~/.nvm/nvm.sh` first if a tool needs it).

## Hard constraints

**The artifact sandbox blocks every external fetch.** Scripts load only from
the allowlisted CDNs; no images, models, audio files or data can be
downloaded. Everything is generated at runtime. This is why the terrain,
textures, characters and score are all procedural — it is not a stylistic
choice that can be revisited without changing where the game is hosted.

`assets.js` is the one exception path: it probes `assets/manifest.json` at
boot, fails instantly inside the artifact, and falls through to the
procedural builders. Drop GLBs in `assets/` and serve locally to see model
versions. Slots: player, waystone, delve, chest, statue, inn, university.

## The standalone version

`standalone/` makes the same game into one page that asks nobody else for
anything (three, fonts and modules all inside `index.html`), for family to play
outside Claude. J: "It needs to perpetually include any updates we make here."

- A host that is connected to the repository builds it from `master`:
  `npm --prefix standalone ci && npm --prefix standalone run build`, out of
  `standalone/dist`. So a merge is a release. Publishing the artifact is still
  a separate step. Nothing in `dist` is committed.
- `build.mjs` reads the repo's own `index.html` and `main.js` and stops if the
  few lines it swaps have changed. The checks on GitHub run it.
- `wrap.js` is what only that page has: full screen, the home screen note, and
  `look`, which asks `version.txt` whether there is a newer build and changes over
  on the title page only. `sw.js` keeps the last version for playing offline.
- Saves there are in the browser (`save.js` finds no `window.claude`), apart
  from the artifact's, and never leave that device.

## The files

| File | What lives there |
|---|---|
| `main.js` | boot; puts `three` on `window` before anything imports |
| `game.js` | the game: input, camera, player, combat, props, traffic, moods |
| `world.js` | height field, erosion bake, biomes, POIs, the road, towns |
| `atlas.js` | the map in the front of the book, plotted: coast, islands, lakes, ranges, the Eld, the road |
| `erode.js` | hydraulic + thermal erosion, flow map |
| `terrain.js` | clipmap terrain, the sea shader |
| `textures.js` | procedural albedo/normal maps, triplanar application, paving |
| `look.js` | the material factory; ink vs natural pipelines, env probe |
| `post.js` | EffectComposer chain: SSAO, bloom, grading, SMAA |
| `stage.js` | shaders written before they are needed; giving memory back |
| `flora.js` | grass tufts, grown trees, boulders, bushes, road kerbs |
| `actors.js` | player, enemies, travellers, horses, carts, coaches, gear |
| `motion.js` | gaits, sword strokes, bow, swimming, horses, blending between poses |
| `humanoid.js` | the parametric body every biped is built from |
| `cloth.js` | the hero's cloak, simulated |
| `skin.js` | sweep-to-skinned-mesh engine underneath all of it |
| `solids.js` | triangles filed by the metre, boxes and circles: the arithmetic of not going through things |
| `bounds.js` | what is underfoot, what stops a body, where the lens may be |
| `wreck.js` | cutting grass, shrubs and trees; breaking jars, crates and carts; the pieces, and mending |
| `town.js` | the six towns and the wayside inn: houses, walls, shops, doors that open, plans |
| `trebon.js` | the plans of Trebon and the Mauthen farm, laid with the kit in `town.js` |
| `college.js` | the plan of the University and its town: streets, halls, shops, inns, laid with the kit in `town.js` |
| `docks.js` | the docks of Tarbean: quay, jetties, ships, cranes and warehouses, and the lanes of Waterside behind them, laid with the kit in `town.js`; the derrick's round |
| `severen.js` | the plan of Severen: the Sheer and its two stairs, the city below, the Maer's house and the streets above, laid with the kit in `town.js` |
| `lifts.js` | riding the two lifts up the Sheer, their fares, and the horses on the walk |
| `haven.js` | the plan of Haven, the asylum in the woods: the manor, its fence and its grounds |
| `rooms.js` | the insides: the Eolian, the playhouse and every taproom, each one built whole |
| `inns.js` | what is in each of the twelve inns round the University that are not Anker's |
| `indoors.js` | going in and out, who is in there, what is on, the bar, playing for the pipes |
| `instruments.js` | the fiddle, lute and flute, and how a body holds each |
| `fire.js` | the fires in hearths and camps: flames, burnt logs, coals, sparks, smoke |
| `masonry.js` | the town surfaces, and the builder that merges them |
| `props.js` | waystones, delves, the University, chests, effects |
| `warren.js` | the plan of the Underthing as numbers: rooms, passages, stairs, floors |
| `under.js` | the Underthing built from that plan, Auri, and going in and out |
| `undermap.js` | the map of the Underthing, drawn from that plan as he walks it |
| `archives.js` | the inside of the Archives: rooms, readers, and doors that swing |
| `sky.js` | sky dome, day cycle, the lighting rig, rain |
| `season.js` | the time of year, from the days a file has seen |
| `weather.js` | the systems that cross the map, and the snow they leave lying |
| `audio.js` | generative score, the lute voice, sound effects |
| `scores.js` | how written music is read: chords, lines, ways of playing them; which town plays what |
| `pieces.js` | the music: a piece for the orchestra for every place but the Underthing |
| `orchestra.js` | the orchestra: strings, winds, harp and drums worked out as samples, and the hall |
| `trade.js` | goods by the load, work from the inns, the smith's coats, and what each pays |
| `money.js` | the two coinages, purses, and which coin is good where |
| `assets.js` | optional GLB models from `assets/`; finds nothing in the artifact |
| `save.js` | three save files, artifact store with localStorage fallback |
| `ui.js` | HUD, menus, map, controls reference, world speech |

Plus `LORE.md` — the setting, and the reading of *The Doors of Stone*
that the waystones, the signs and the four-plate door are built on —
and `NEXT.md`, the roadmap: the economy,
towns worth stopping in, seasons, and making
it playable on a phone.

## Decisions worth knowing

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
- **Road traffic keeps its side.** A party's lane is its own half-width
  plus a little, so the two sides always have room to pass. `fore`, `aft`
  and `wide` are measured from its parts; `roadGap` is the clear road
  between two, and the one behind slows to nothing at 1.2 m. They stop for
  anybody `inTheWay`. At the end of the road they turn when nobody looks.
- **People are solid, speakable and mortal.** Travellers, their horses
  and townsfolk all carry `bulk`, `hp` and (for people) a `person` role.
  `eachPerson` walks them; `moveWithCollision`, `swingHit`, the arrow
  path and `folkInteraction` all go through it. Riders take their world
  position from their parent, which is set earlier in the same loop.
- **Bumping someone is an event.** The collision resolve calls `jostle`,
  which shoves them aside, turns them to face you and fires a `bark` —
  a line that rides above their head rather than opening the dialogue
  panel. The shove is re-applied every frame you stay leaning on them,
  so it is capped; without the cap a steady lean walks a traveller clean
  off the road.
- **Everyone keeps their own hand of lines.** `pickLine` deals each
  person a private shuffled deck of the pool for their role and refills
  it only once spent, so one person runs the whole pool before repeating
  and two people on the same stretch say different things.
- **Feet lead, joints follow.** A gait in `motion.js` is the path a foot
  takes, carried back at exactly the speed of the ground while it is down,
  and hip and knee are solved from it. Do not go back to swinging joints
  on a sine: that is what made feet skate at 5-6 m/s under a 7 m/s run
  (now 0.1-0.4). Stride length is `v^0.58` scaled by leg length; phase 0
  is the L foot landing and `floor(phase / PI)` counts footfalls. Every
  biped goes through `walk`, whichever builder made it; horses have their
  own walk, trot and canter.
- **A stroke is a table, and it bites at 0.34.** Each row of `STROKES` is
  a hand position, a blade direction, a turn and a lunge, and the arm is
  solved to it. Enemies land at 0.62 on the game's clock, so `poseEnemy`
  warps their time onto the same table.
- **A runner lands under himself and leaves from far behind.** `trail` in
  `gaitOf` shifts the foot path back, and the hips ride as high as the
  landing leg allows. Centred on the hip, both legs stay folded and he
  runs on his haunches. Check a gait from the side, not from behind.
- **Nobody moves on one beat.** The turn starts in the hips and reaches
  chest, arms, elbows and hands late; `mannerOf` gives each figure its own
  version, and `limber` lets the hero's spine lag behind changes of speed
  and direction.
- **The cloak is cloth, in world space.** A 13x10 net at 120 steps a
  second, pushed by air along its normals and off ten capsules, drawn
  through a spline. About 0.3 ms a frame with the pose, in one draw call.
  Hero only. It starts again from rest if he is carried more than a few
  metres in a frame.
- **Every figure is one skinned mesh**, hats and held things apart: people
  2-5 draw calls, horse and draccus 1. New parts go in as `parts`, not as
  child meshes. Culling uses `mesh.boundingSphere`, set by hand: three
  measures it from the first pose and never again.
- **The face is sculpted, not drawn on.** `SKULL` and `onSkull` give the
  surface; everything on a head sits on it. His hood lies on his shoulders
  so hair and face show.
- **`BODY_SKY` sets how much sky fills the shadow side of a figure**, warmed
  a little so skin does not go green. Turn it down if the world fill goes
  up. Bodies take no `grain`: it is fixed in the world and crawls over
  anything that moves.
- **Things are held at the palm.** The `hand` bone is the wrist; put what a
  hand holds at `palmOf(armR, side)`, which grows with the hand.
- **Outline shells show only in the ink look.** They used to draw black
  edges round everyone in the natural one.
- **`poseEnemy` is given `yaw: 0`.** The object is already turned; the
  crawlers used to turn a second time and face the wrong way.
- **`settle` blends by letting the gap close.** At a change of pose it
  notes how far the body is from the new one and shrinks that, so the new
  pose runs at full speed with no lag. It reads whatever it finds as the
  pose, so *every* pose must write *every* joint every frame.
- **Rig signs.** Facing +z with limbs down -y, positive `rotation.x`
  swings an arm or leg back and folds a chest forward. The "R" side is at
  +x, which makes everyone left-handed. Known, left alone.
- **The camera may not steer.** Movement keys are relative to the view, so
  automatic yaw turns the player. It follows by the *sine* of the angle,
  at most 0.35 rad/s: nothing when you run at it, nothing when you stand.
  Chasing the full angle spun the view 330 degrees a second with S held.
- **An upright screen has a wider lens** (`lensFor` in `bounds.js`): 62 degrees
  top to bottom becomes 83 on a phone, so 31 across becomes 44, and the camera
  stands a tenth nearer. A picture wider than it is high is untouched. `cam.fov`
  is what the game asks for; `camera.fov` is what the screen gets.
- **A two-finger swipe leads the view.** Fingers right look right, fingers
  up look up, the same way as a mouse or a drag. Natural scrolling reports
  the opposite sign to the fingers, so the wheel deltas are negated. The
  other way is "Reverse touchpad swipe" in Options (`swipeFlip`).
- **A swimmer's root is at the surface.** `p.y` is `WORLD.seaLevel` while
  swimming; `p.rise` is the sprung offset that carries the picture between
  there and the sea bed. Wade to 1.15 m, swim beyond, stand again at 1.0.
  The swim branch returns early, so it calls `moveWithCollision` itself.
  For a long time it did not, and nobody could move in the water at all.
- **The sea is one tile and one field.** `wavesTexture` holds slopes, foam
  lace and wind patches, with mips, so distance needs no fading by hand.
  `shoreField` holds height, metres out from the waterline and how open the
  water is, in half floats: in bytes a step of depth was over a metre.
- **Surf follows the shore distance**, so waves come in square to any beach.
  The same phase drives lift, foam and the wash up the sand. Ponds have no
  surf because `open` is 0 there.
- **Fresnel is the rough-sea curve, not Schlick.** The mirror's curve goes to
  full sky at the horizon: that was the white glare and the stripes.
- **The sea shader is premultiplied.** Sky and sparkle are added; only the bed
  is dimmed. All its map reads come before any branch.
- **Foam and wave part round a swimmer** (`uBody`, `thin`), or he is lost.
- **Splash size is `pace^2.6`, by what the legs do**, not by speed through the
  water. W is 0.15, a sprint 0.5, a jump 1.25. Spray carries part of his
  velocity, or a sprint outruns it. `plunge` fires once per fall.
- **The sea costs about twice the old one at tier 1 and three times at tier 4**
  in a software renderer, 0-14 % and 8-24 % of a frame facing it. Tiers 0-1
  drop `FINE` and read the maps with less anisotropy.
- **Figures' origins are at their feet.** To seat someone on a bench at
  height h, set their local y to `h − hipY`, not to `h`.
- **Riders are parented to what they ride**, not placed alongside by road
  distance; otherwise they drift off on every bend.
- **Cleared ground stays clear.** Killing a wanderer records its cell in
  `f.cleared`; the spawner skips cells cleared within an in-game day.
- **Settlements are authored, not generated.** `makeTown` takes a plan
  name — `grid` (Tarbean, a port in blocks, and Atur, in blocks behind a wall),
  `terrace` (Severen, a city at the foot of a cliff and another on top, in `severen.js`),
  `ribbon` (Newarre, one road and an inn)
  or `court` (Imre, a street up from the road into a cobbled court). Nothing
  is a ring of houses on a disc, and the levelling pad under a town is a rounded
  rectangle (`townEdge`) rather than a circle.
- **Tarbean has no city wall and no gates.** J: it looked like a castle, and
  Waterside is part of the poorer end of town, not walled off from it. Hillside
  has a garden wall, 2.1 m (J asked for it a bit higher), with gaps for the lanes; Waterside has nothing.
  Atur keeps its walls. `waterside` in `docks.js` walks houses down both sides of
  `LANES`, in the town's plan, after everything else in the town is laid; move a lane and they follow.
  `watersideFloor` paves it as far as the backs of the warehouses, where the docks' own floor begins.
- **Tarbean's docks are a prop of their own at the foot of Waterside**, J's word: the
  hauling song needed somewhere to be sung. The book gives docks and the name
  Dockside and no plan of either, so the plan is ours. `DOCKS` in `world.js` is
  the middle of the quay's edge; `onDocks` turns a place into metres along the
  quay and out to sea, `docksDist` is how far off they are, `fromQuay` puts a
  place on the docks into the town's plan.
- **The quay is laid after the rain** (`layQuay`). One more metre of dry land
  before it and every drop in the world falls somewhere else. The made ground stops
  short of the edge, because the field is too coarse to stand up straight: the last
  11.6 m of the quay and the jetties are built, and `deckAt` says where.
- **The docks are a `span` prop like the bridge**, so a swimmer goes under the
  jetties and a box only stops whoever is level with it. `level` says the
  built part is flat. Ground asked for with no height is the top of what is there.
- **The derrick and its gang keep one clock.** `derrickAt(t)` says where the load is
  and how far through the heave the men are; `workDocks` runs it only while there
  is a gang to pull. `haul` in `motion.js` puts their hands on the rope.
- **Skarpi sits in the Half-Mast as the book has him**, J's word: chapters 26 to 28.
  The tavern takes the house behind the harbour office. No stage: a tall stool at the
  bar, and the floor before him kept clear for twenty children (`tale` in `rooms.js`).
  They come at sixth bell, more or less (`taleHour`), and go home when the day's story
  is told (`runTale`). His cup stands upside down when it is empty. He tells it
  whether or not there is a coin; a coin gets a greystone on the map as well.
- **The Half-Mast is signed on its own walls**, because J walked Dockside and never
  found it, and did not want a mast or a post standing in the street: name and mark on a
  board across the front, and a big sign on a bracket at the street corner, square to the
  quay. Dockers give its bearing.
  `letters` in `town.js` paints words out of boxes; a new letter is a line in `STROKES`.
- **`docks: true` in `TOWNS` keeps people only near you**, as in a wide town, going
  between the haunts of the town and of its docks. `dryAt` keeps everybody out of
  the water.
- **Imre has no wall and stands off the road.** Its court is 67 m north of
  the Great Stone Road, just over the bridge, so the road stays straight and
  the Archives still first show from the crest. `front` is how much of the
  road a town holds level when that is less than `r`. Its greystone is
  between the bridge and the town, and small places keep 14 m from any
  greystone. `LAMPS` gives the court its reddish sympathy lamps, `CROWDS` its
  players. The outside stair at the butcher's is solid, not climbed.
- **Trebon is the week after the wedding, before the draccus.** So the wheel is
  still on the church, the farm is burnt, the harvest fire is stacked and unlit,
  and the shamble-men are still at the doors. Nobody there says what happened.
  Its facts come from chapters 71 to 73 and 80 to 82; the words are ours.
- **Its bowl is made.** `trebonHills` raises a rim round the town, Barrow Hill
  under the farm and a bald knoll under the greystone. `TREBON` in `world.js`
  holds all the places. It runs twice like everything in `levelled`.
- **`TRACKS` are not `ROADS`.** Bare earth one cart wide: no grading, no paving,
  no traffic, and not on the map, because J's map has no road there. The first
  three of `STREETS` in `trebon.js` end where they begin.
- **Trebon's houses are walked into place**: down both sides of each street, a
  house wherever one fits. Move a street and the houses follow. `lots` keeps
  them off the church, the hall, the inn, the shops and each other.
- **`bare` and `flat` in `house`** keep a front clear of windows for something
  hung there, and give it leads and a parapet in place of a roof.
- **The farm is a prop laid by `makeTown`** and kept in `game.towns`, so it is
  built at load. The walls are `burnt` sheets that can be bent, with soot
  worked out from the holes.
- **The Eolian is a round hall, not a mansion.** J pictured it like the
  playhouse. The book gives no outside, only the room: a round stage with
  galleries circling it on three levels. So `musicHall` is twelve sides, the
  third gallery stands up through the roof as a ring of windows, and the
  silver pipes hang on the porch. Brown shingle, straight slopes: flared and
  green, the two roofs read as a pagoda.
- **In the Eolian the stage is at the end of the bar, and the stairs spiral.** J,
  from the book. The bar runs 184 degrees round the wall from across the room to
  the stage, with Stanchion's stool at that end. `H.spiral` stands a stair in the
  room and bridges it to the edge of a gallery, so nothing comes down behind the
  bar. `counter` is where the bar can be asked at; whoever minds it walks to you.
- **An inside is a delve with better manners.** `mode` is 'delve' in there and
  `indoors` is the door he came by. J asked that every inn, tavern and music
  hall open, so a town or an inn lists `userData.venues` and `INNS` in
  `rooms.js` (or `inns.js`) says what is behind each kind: a new tavern is a line in each,
  and one in `HOSTS`. `stepInto` is the way into any room, the Archives too.
- **An open door is a place you can go into, and a shut one is not.** J's word, for
  every building there is but one: the Archives' stone doors are shut until he
  opens them and close behind him, his word again (`entry` in `props.js`).
  `opens` in `town.js` takes the leaf off the house it is given, hangs it out in
  the street and puts a lit passage behind the hole; the two music houses do it
  for themselves. The leaves are solid, and go into `blockers` last (`ajar`), so
  the town is laid out as before.
  A negative `glow` in `Mason` is a fire that burns by day as well.
- **Each inn round the University has its own room**, J's word, Anker's left as it
  was. A row in `inns.js` gives sizes, colours and seats, and `fit` adds what no
  other has: a tree, a gilt pony, a barrel to sit in. The books give only the
  names. `limb` there is a round thing through a list of points: use it for
  animals and horns. The wayside inns share four looks, by where they stand.
  `checks/inns.test.mjs` walks every room.
- **`venueInteraction` stops looking past 130 m from a town's middle.** At 90 two
  of the University's inns had doors that did nothing.
- **`skip` in `Mason.box`: `b` is the back and `d` is the bottom.** Mixed up, the
  Archives had no back wall.
- **`here` is where he is on the map.** Indoors and underground `p.x` and `p.z`
  are places in the room. Coin, towns, bearings and both maps ask `here`.
- **A room says what it is**: `floor(x, z, from, foot)`, `sides` and `high`,
  `bars` and `rounds` with a bottom and a top. Three floors lie over one
  another, so whatever asks for a floor or a wall has to say how high it is.
  `u.hull` is a few hundred triangles given by hand for the camera.
- **Nothing throws a shadow in there.** `makeShade` lays a soft dark place under
  every piece of furniture and everybody, in two draws. Without it all floats.
- **A fire is cards worked out in a shader, among real logs.** `makeFire` in
  `fire.js` serves hearth and camp; the logs cut across the flames, which is
  what makes them sit in the wood. The game moves only `tickFire`'s clock. The
  cards' `position` is all zeros and the corners are in `corner`, or the SSAO
  pass draws a square there. Hide `userData.lit` for a dead fire. Hearth cards
  stand straight (`uLean`), or from above they go through the bricks.
- **Five lamps in every room**, as in a delve, or the shaders are written again.
- **A tavern in a town takes a house that was there** (`tavern` in `town.js`),
  the nearest to where it is wanted whose door is clear, and rolls no dice.
- **What he plays at the Eolian is judged on 54 notes**, three quarters to win,
  and a string goes two thirds through. A talent to try, once a day; after
  that he plays for coin. `f.pipes`. The jot at the door is never a bar.
- **A hand closes on a thing; it is not put near one.** `grip` in
  `instruments.js` takes the point held, the way the shaft runs and the way
  the fingers go, and works the wrist back from the palm. The bow is laid on the
  strings first and the hand follows it. Placed apart, the bow floated.
- **An actor has a mark and stays on it.** He crosses on his own line (`CROSS`).
  When the mark drifted he took a two-centimetre step every other frame and
  spun to face it. What he does with his arms is eased in and out.
- **Stanchion runs the pipes** (`runPipes`), J's word: one act in three he leads
  a player up from the bar, says who it is, leaves the stage, and goes up again
  after. He leads them back to the bar as well; who wins shakes his hand and bows first. `walk`, `beside` and
  `leave` in `rooms.js` are the ways he and they go, kept clear of the tables.
  `hold` carries an instrument by the neck, in the left hand, so the right is free.
- **Marble figures are one lathe each, with round arms rooted in the shoulder.** Put
  together out of parts, heads and arms came away from the body.
- **Everything is solid, for everyone.** `pushOutOfSolids` in `bounds.js`
  is the one answer for walls, posts, trees, boulders and tall shrubs, and
  `settleStep` adds other bodies to it for anybody but the player. Props
  say what they are in `userData.blockers` (boxes) and `userData.rounds`.
  Whatever sticks out of a wall (a sill, an awning post, a cart's shafts)
  has to be inside a box, or shoulders go through it. Stones under 0.34 m
  are trodden on. Bodies move in steps of 0.3 m, or a sprint skips a post.
  It returns false where there is no room, and can then leave `out` where it
  began: ask for the answer, not the distance, or people get placed in the
  crack between two houses.
- **He goes round what he is run into.** `wayRound` in `solids.js` finds the
  least turn that clears what is ahead, and `updatePlayer` turns the way he is
  asked to go by it. Trees, stones and tall shrubs are seen from far off and
  passed however square he meets them; anything built is left until he is
  close and only passed at a slant, or he could not walk up to a counter. He
  goes round brambles when it costs under 35 degrees. The camera follows
  `askYaw` meanwhile, or each tree would bend the path.
- **Touching is not overlapping.** A push that lands exactly on the edge comes
  out a hair inside half the time, so it was pushed again for ever and
  `pushOutOfSolids` said there was no room: he stuck fast to round things.
  That is what `TOUCH` is for.
- **The Archives are a building, in `archives.js`.** J's picture, from the
  book: stone doors under a carved motto, a small porch room, ordinary wooden
  doors, a front room with a desk and a scriv, then STACKS and TOMES. Beyond
  the Stacks (Claude's own) a stair goes down 7.2 m to the old rooms. `ROOMS` is the plan;
  no room lies over another, so `archiveFloor` needs only x and z. The way in
  is the porch on the front of the block, turned to face the bridge;
  `outsideDoors` keeps trees and shrubs off the ride up to it.
- **The Four-Plate Door is in a wall, not in a room of its own.** J, from the
  book: come on by chance among the shelves, in the one stretch of wall with no
  books on it. The wall's own grey, no step or frame standing out, a round hole
  in each plate, the word between them. So the old rooms are a maze of cases:
  the middle aisle runs into one, and the door is not seen from the stair.
- **A room with `userData.own` has its own walls.** `ROOM.half` does not apply;
  the hull and `bars` stop everything. A bar with no `mesh` never moves.
- **`Doors` is a pair of leaves and the boxes that stop you**, turned
  together. They open away from whoever pushes, and one closing on him pushes
  him out of the way. Bars with a mesh are what the lens asks about.
- **The Archives' lamps are baked.** `shine` works out the light at each corner
  from every lamp in that room; `Fine` cuts the stone small enough to hold it.
  They are sympathy lamps, every one, J's word: red cut glass in
  brass from `lampGlass`, no flame, no flicker, red light. Too much red and
  the grey stone reads as pink brick. J wants it dim: pools of light, dark
  between them.
  Five real lights follow him (`lendLamps`) for the people. What is not
  `Mason` work is not baked, so it is given a darker colour by hand.
- **The Underthing is one room as far as the game knows.** `mode` is 'delve',
  `inUnder` says which. `warren.js` holds the plan with no drawing in it, so
  `checks/under.test.mjs` can walk it: every passage meets its walls, nothing
  overlaps, every find can be reached and he can get back up. Change the plan
  there and `under.js` follows, holes and all.
- **The Underthing has its own map**, J's word: it was easy to get lost. Down there
  Tab and the mini map open it, on the same screen as the big map, and `mapGround`
  says what ground the sheet covers. `undermap.js` draws it from `warren.js`, so a
  change to the plan needs nothing here. `f.under.seen` is the rooms and passages he
  has stood in; `recallUnder` works it out for a file from before. A way seen and
  not taken is two broken red lines. The dial always shows the way out,
  as a ladder, and Auri as a star once met: a plain dot was taken for a person. His last
  180 m of steps are drawn and not saved.
- **`f.trail` is the surface only**, and always was: what he walks in any room is
  not on the big map.
- **Nothing in it is hostile, and a fall never kills.** J: "Nothing hostile for
  now." A crack in Vaults costs half a heart, never the last one, and puts him
  back on the edge he left. No weapons, as in the Archives.
- **Nothing in Throughbottom turns, and its canal is dry.** That is the book.
  The wheel lies on its side.
- **`userData.levels`** tells `gatherSolids` that floors lie over one another, as
  `indoors` does. The three stairs are why; `underFloor` is asked with a height.
- **`shell` in `under.js` is what the lens asks about.** Vaulted tunnels are thin
  strips, and the camera ignores a triangle under half a square metre.
- **The University is a town as well as a building.** The Archives (a windowless
  grey block, seen from far off) and the courtyard are the `university` prop in
  `props.js`; the halls, streets, shops and inns are a town with the plan
  `college`, at the same place, in `college.js`. The terrace and the ranges that
  stood there are gone: the book's Archives stand on the ground.
- **Its town is not round the Archives but behind them.** `UNIVERSITY.mid` is the
  middle of the level ground, plan (12, -22), and `townEdge` measures from it.
  The road side has to stay short, or roofs show before the crest of the bridge.
- **The streets of `college.js` are lists.** `STREETS` says what stands down each
  side in order, and each lot goes in wherever it next fits; what finds no room
  passes to the next street and in the end into `userData.over`, which has to be
  empty. `checks/university.test.mjs` lays the whole plan on paper.
- **What the book gives the town**: three apothecaries, four booksellers, two
  binders, two glassblowers, the inns by name, the Bent Penny, the baker beside
  Anker's, the tavern with a sign against sympathy, the pole in the square. Ours:
  the streets, that tavern's name (the Cold Candle), and every word said.
- **Two brothels and Haven, on J's word.** The book counts the houses and gives
  neither a name, so neither has one here: good stone, drawn curtains, a red lamp,
  and somebody fully dressed on the step (`posts`). Kvothe is not grown, so nobody
  lets him in and there is nothing behind the door. Keep it that way.
- **Haven is a town with nobody in it.** An entry in `TOWNS` with `still` (no
  crowd) and `lawn` (the grass comes down 3 m to the gate), at `HAVEN` in
  `world.js`, 295 m north-west of the University at the end of the last of
  `TRACKS`. `havenLawn` keeps the trees out, `universityWood` closes them round
  it. Outside only: the door is locked, because interiors are on hold. The piece
  of paler wall by the balcony on the east wing is the one somebody walked out of.
- **A wide town keeps people only near you.** Over 100 m across, nobody is planted
  beyond 62 m and everybody goes at 78, and they walk between `userData.haunts`,
  because the middle of this town is a solid block of stone. `quiet` keeps
  wanderers out without making it Newarre, which `safe` would.
- **Two pavings meet along the edge of a square.** The layer number is carried by
  the corners, so between flags and cobbles it ran through every surface that
  lies between them and drew a stripe of planks. `floorOf` splits such squares.
- **The pawnbroker pays.** A line of stock with `pays` gives coin. Keep it under the
  cheapest price anybody asks for the thing on market day.
- **A tailor's dye is `f.cloak`**, an index into `CLOAKS` in `actors.js`; do not
  reorder them. `dressPlayer` builds him again, so never hold on to `game.player`.
- **The courtyard in Mains is `COURT` in `world.js`**, set by its bearing from the
  Archives' porch. Plants and grass read it, so move it there and nowhere else.
- **Auri stands by the owl until you have met, then in Mantle.** She moves only when
  he is over 24 m off. `f.under` keeps finds, gifts, the key and the last door.
- **Nobody follows him underground.** `leaveAbove` sets the enemies and
  arrows of the surface aside until `exitDelve`. Left in `game.enemies` they
  were clamped inside the room's walls, undrawn, and killed him unseen.
- **The dial is not flipped.** North is -z and a canvas counts down, so one
  turn by `cam.yaw` is all of it. A flip drew left on the right for a long
  time. `#compassN` lies over the dial and carries N round the rim.
- **`footAt` is where a foot goes, `standAt` is where the body rides.** The
  first is the top of whatever is there. The second is smooth: it goes up a
  stair along the noses of the steps and starts up before the edge of a
  slab. Ask one of these, not `heightAt`, for anything that stands.
  Things you walk on that are not the land say so: `m.tread` in a town,
  `userData.tread` on a prop.
- **The plan turns to face the road.** A town is authored with its gate
  on the plan's +z side; `poi.gateYaw` points that at the road, and
  `makeProp` rotates the blocker boxes to match (they are authored in
  plan space). Without it the traffic walks in through the wall. The
  ground sampler handed to `makeTown` is turned by the same angle: left
  in world axes it seats every piece on the wrong ground, up to 30 m in
  the air at Atur.
- **A town the road runs through has two gates.** The main gate faces
  the road's next leg; `poi.through` is the plan-space bearing of the
  leg behind it, and the `grid` plan opens the wall there and leaves
  out any house standing in the carriageway. No town has one at present:
  Atur stands beside the road and faces it. Its look goes by its name: it went
  by the second gate once, and lost its stone, its Church and its fountain
  when the road moved.
- **Test collision at an angle that is not 0 or 90.** `pushOutOfSolids`
  turned blocker boxes the wrong way for a long time, and it could not
  be seen at Newarre (0) or Tarbean (177). At Atur (41) over half the
  points inside walls and houses were not solid, at Severen (-151)
  three quarters.
- **Nothing in a town floats.** City walls build in short lengths, each
  sampled against the ground; a house is level with the street at its
  door, is dug into a hill behind, and its plinth goes down 3 m past the
  lowest corner; streets are laid on the land's own 2.4 m lattice.
- **A wall segment's yaw is the run direction, with no right angle
  added.** The box is built long in local z and `rotation.y = yaw` maps
  local +z onto `(sin yaw, cos yaw)`. Adding π/2 lays every length
  across the wall line instead of along it, which is what it used to do.
- **Newarre is safe.** `t.safe` keeps wanderers and hostile POIs out
  within 80–90 m. Bast stands in the inn yard and trades the Lackless
  box for what you have seen.
- **Dying takes your name.** `game.alarCap` — not `f.maxAlar` — is the
  real ceiling, 55% of it while `f.nameLost`. Any waystone gives it
  back. Read Alar through the getter, never the raw field.
- **Dying is written down at once, but not where.** `save(true)` keeps
  the last place on file, because `reviveAtLastSafe` returns there.
  Underground, `save` writes the delve's mouth: `p.x` and `p.z` are
  places in the room. `standingGround` finds the nearest dry, clear spot
  for a drowned swimmer and for a file whose land has changed.
- **Waystones are doors.** Waking one is the central act, not a save
  point: it advances a counter that the four-plate door at the
  University reports against, and that drives how often the Chandrian
  signs land (`updateSigns`). No sign is ever attributed in play — the
  fire just burns blue and nobody at it says anything.
- **The land decides everyone's pace.** `gradeSpeed` scales the target
  speed by the rise over the run *in the direction you are travelling* —
  `-(dir . slope_horizontal) / slope.ny`, positive uphill. Downhill is
  quicker with the gain tailing off; uphill falls away hard, so a steep
  face has to be climbed rather than jogged up. Sprinting is judged by
  intent (`p.sprinting`), not by resulting speed: the old `speed > RUN`
  test refilled your Alar while you toiled up a mountain.
- **Alar follows ground covered, not seconds.** A grade already slows
  you, so charging a higher rate per second as well made a hill cost
  twice over — more than five times the Alar per metre on a moderate
  slope. The drain scales with `gradeSpeed` (floored at 0.45 so a slow
  climb is never free) plus a modest surcharge for the climb itself.
  Measured: the rate per second is near-flat on any grade, while the
  cost per metre runs 1.0 flat, 1.8 at grade 0.35, 3.9 at 0.77, and
  0.6 downhill.
- **An empty wheel costs you your legs.** Sprinting to nothing sets
  `p.winded`: 5.4 m/s, under a run, until 0.8 Alar is back (1.9 s, whatever
  the size of the wheel), and the wheel stays orange. `p.ranOut` then keeps
  him at a run until the wheel is full, when a sprint still held resumes by
  itself (J's choice); pressing again need not wait. Testing `alar > 0`
  alone let a trickle of refill buy a sprint every other frame, so he took
  five seconds to fade and never went slower than a run. A sprint drains in
  the air as well, or a string of hops is a free one.
- **Ground snapping.** Running downhill the land drops away roughly ten
  times faster than gravity pulls you into it over one frame, so a
  descent used to be a string of little hops. If the frame began
  grounded, `p.vy <= 0`, and the surface is within `0.3 + speed*dt*2.4`
  below, the player is snapped back onto it. The allowance scales with
  speed so a fast descent holds and stays small enough that a real drop
  (anything past one stride) is still a fall — verified: 0.4 m already
  produces an airborne arc, and jumping is untouched.
- **NPCs run the same rules.** `gradeMul` takes one `slopeAt` for a
  mover, a direction, and a `load` — how much more of the hill that
  thing feels than a walker does (on foot 1.0, horseback 0.85, coach
  1.7, farm cart 2.1). Uphill the grade is multiplied by the load;
  downhill the *gain* is divided by it, because a loaded cart is held
  back on a descent rather than let run. Enemies (chase, strafe and
  wander), townsfolk and road parties all go through it.
- **Vehicles and animals pitch to the road.** `tr.pitch` is the road's
  grade along the party's heading; every non-person part is set with
  `rotation.order = 'YXZ'` and `rotation.x = -pitch`, so a cart noses up
  the rise instead of burying one axle. People stay upright, and riders
  pitch with the animal under them because they are its children. Walking
  enemies carry the same ground snapping, since they hopped downhill
  for exactly the same reason the player did. Flyers and anything in a
  delve skip both.
- **Relief is near-field only.** The triplanar normal perturbation is
  what draws concentric arcs across the middle distance — isolated by
  setting `uBumpAmt` to zero, which removes them and nothing else. It
  now fades over 6-26 m from the camera, which arrives as the explicit
  `uCamPos` uniform pushed by `tickLook`: the built-in fragment-stage
  camera position was not usable here (a fade derived from it did
  nothing while a literal zero in the same place worked). The paving
  colour pattern is separately antialiased by pixel footprint and the
  ground textures run at anisotropy 16.
- **A field is a surface, not a scattering of plants.** Three things
  carry it, and the geometry is the least of them:
  1. **The sward texture** is the field. Blade geometry reaches 20 m;
     everything past that is this map, so it is rasterised as thousands
     of directional strokes combed by a slow-turning angle field rather
     than isotropic blob noise, which only ever gives a mottle.
  2. **Metre-scale swathes.** 5 cm strokes are gone by ten metres — a
     mip level averages them out. What reads at range is the broad
     banding, made by smearing the patchiness along the same comb.
     Keep it gentle: at full strength whole hillsides go to straw.
  3. **Clumps that interlock.** They spread wider than their spacing so
     they close over the ground, with segments per blade traded away to
     pay for blades per clump.
- **Grass placement is combed, not random.** A shared low-frequency
  direction field sets the yaw so neighbours lean together and the lean
  sweeps across the ground; fully random yaw is what reads as scattered
  litter. Height moves in broad swathes too. Width and height scale
  *independently* — multiplying them compounds into blades twice the
  intended size.
- **The texture's contrast has to survive the shader.** The albedo is
  re-normalised by its own luminance and then re-lit; the original
  curve compressed a 2:1 range in the map to 1.3:1, which is how a
  texture that plainly looks like grass on its own arrives as flat
  green on the ground.
- **Forks get a collar.** Two swept tubes meeting end to end always
  show the seam — different radii, frames that do not line up — so
  `grow` wraps each junction in a lump of wood a shade bigger than
  either, which is also what a real branch collar looks like. Paint it
  the same bark as the limb it sits on or it reads as a light band
  wrapped round the trunk: a new seam for an old one.
- **Nothing that grows is a solid.** Crowns, boughs, fronds and bushes are
  cards cut out of one runtime atlas (`leafAtlas` in `textures.js`) with an
  alpha test. The edge of a crown is leaf-sized and the edge of a lobe is
  a metre long, so jittered icosahedra read as cut glass whatever is done
  to their corners. `roundOff` gives every card the normals and shade of
  the whole crown. The far tree is the near tree with twigs left out, from
  the same dice: a slow machine sees full trees only to about 33 m, so the
  far one *is* the wood.
- **The atlas mips keep their coverage.** Each level's alpha is scaled until
  as much passes the test as at full size, and never scaled down, or the
  bark in the solid quarter fails the test and trunks vanish.
- **`IcosahedronGeometry` has no shared corners**, so `computeVertexNormals`
  gives flat facets and per-vertex jitter bursts it open. Use `soften`.
- **Anything drawn from a tile must repeat whole.** Every sine in a map in
  `textures.js` takes a whole number of turns across `size`. The sward's
  did not, and drew a dashed two-metre grid over every field.
- **Leaves are not lit by facing.** `addLeafLight` keeps the normal on the
  back of a card; three flips it, and half of every tuft went black.
- **The air is in `look.js`, not in `scene.fog` alone.** `throughAir` is
  thick low down and takes the sun's colour toward it; land, sea and sky
  dome share the `AIR` uniforms, so a ridge has no edge against the sky.
  Its glow must be zero in a delve. `scene.fog` still sets colour and range.
- **Surface hooks go on after `_decorate`.** `addWind` replaces
  `onBeforeCompile`, so anything chained before it is silently lost.
  Cloud shadow was, on everything that grows. A hook that needs a world
  position must also apply `instanceMatrix`, or every plant stands at
  the origin and the whole wood darkens at once.
- **`buildWorld` makes every Scatter `forget`.** Otherwise a second file
  opened in one sitting has the first one's meadow hanging in the air.
- **Rock is bedded and jointed, not swirled.** Ridged noise over smooth
  noise — what `cliffRock` used to be — makes concentric rings, and a
  mountain covered in them reads as contour lines. It is now built from
  what a cliff actually shows: strata as warped level bands, joints as
  the edges of a cell pattern squashed so blocks are wider than tall,
  at two scales so they group into masses instead of an even honeycomb.
- **Shrubs block or drag, never both.** Holly and gorse carry `block` and
  stop you once they stand as high as you do (1.8 m); J asked for small
  ones to be passable, so under that they cost what a bramble does. The
  rest carry `drag` (bramble 0.62 down to selas 0.12). The worst you are
  standing in reaches the controller as `p.brush`. Trees and rocks are
  always solid.
- **The Eld is its own place.** `eldDepth(x, z)` is 0 outside and 1 at
  its heart; it forces FOREST in `biomeAt` (without that the old wood
  only existed on seeds whose noise happened to put forest there — one
  seed came out desert at its centre), drives tree density toward a
  closed canopy, and sets the
  light under it (sun down 52%, hemisphere down 34%, eased so walking
  in and out is not a switch). `FAE_RING` sits off-centre in it,
  unmarked on any map, and nothing else generates within three radii.
- **The Fae ring raises its own ground.** Anything under 3 m is dropped
  by `buildPOIs`, and the sea had taken the ring on one seed in twelve.
  `carveLandmarks` lifts a low hollow to 5 m there and nowhere else.
- **Seven shrubs, not one bush.** `SHRUBS` in `flora.js` carries holly,
  bramble, raspberry, gorse, heather, sagebrush and selas, each built
  from a different structure (mound, arching canes, spined cushion, low
  mat) so they read apart, each with biome and elevation weights.
  Bramble is boosted in the Eld; selas is tended rather than wild, so
  it is rare everywhere except around Newarre. Grass stands near a
  metre, so a shrub that does not clear it is just a dark patch.
- **Twelve trees, told apart by outline first.** `SPECIES` in `flora.js`:
  oak, birch, beech, maple, poplar, willow, rowan, spruce, larch, hill
  pine, palm, deadwood. A broadleaf is `crown()` filled to a `shape(t)`:
  how wide it is from bottom to top. Crowns start low; one sitting on top
  of a bare trunk is a lollipop whatever its leaves are like. The far tree
  is the same call with `far` set.
- **One set of places for all trees.** `standOf` finds the spots in a cell
  and `like(h, b, eld)` weighs the species against each other for each, so
  a new species changes what a wood is made of and never how thick it is;
  `thickness` does that. `grove` keeps a kind to its own patches. There is
  still a hard treeline past 120 m.
- **Tree rings refill three kinds a frame**, near and far together. The far
  tiles are 156 m because every kind is a draw call a tile.
- **The year is one number, 0 to 1**, from `yearAt` in `season.js`: four
  days to a season, a new file opening on the first of summer. `f.day`
  counts midnights, and a night at an inn is one (`sky.wakeAt`). The
  trees and the weather read it; the green of the ground and the light do not.
- **Leaves are painted in summer colours and the shader turns them.**
  `throughTheYear` works out each leaf's day, colour, fall and bare twig
  from `uYear` in the vertex shader, so a season costs no rebuild. The
  `leaf` attribute is a number per card, or -1 for wood. `year` in
  `SPECIES` is the kind's own calendar. Shadows need the same hook on
  their own material, or a bare tree throws a summer shadow. The same hook
  dissolves leaves within 4.6 m of the eye, where the camera rides.
- **Fruit is cut from the `berry` square, never from leaves.** Rowan berries
  were leaf cards dyed red, and read as a branch turned early on a green
  tree. They still come at the end of summer, before the leaves turn: J's
  choice.
- **Weather is somewhere, not everywhere.** `weather.js` sends systems 2 to
  4 km wide over the sheet from the west at about 10 m/s, two or three at a
  time, and works out where they are from the day and the seed. Nothing is
  rolled as it goes and nothing is saved. A place is under one 15-25% of the
  time, for about three minutes. `sky.rain` is the fall where the camera is.
  One he is not under shows as a dark bank low in the sky (`frontsFrom`).
- **The cold is a height that comes down.** `snowShare` starts snow at 132 m in
  summer and brings that below the sea by winter (`coldOf`), later in a warm
  country. `snowfallAt` is the share of the fall that is snow.
- **Lying snow is one coarse map**, 128 by 88 for the whole sheet (`Lying`),
  stepped 48 times a day and rebuilt from the last seven days when a file
  opens. `addSnow` in `look.js` reads it per vertex and whitens what looks up.
  It goes in at `emissivemap_fragment` because every other hook is done with
  the colour by then. It covers `ground`, `rock` and `foliage`; anything else
  that stands out of doors asks with `outdoors`. `snowOutside(false)`
  underground, or the delves are white: they share the stone.
- **Snow's own colour is a mid grey**, 0.7. The sun and the grade bring it to
  white; painted white it burns out and the ground has no shape.
- **Falling snow is one draw.** Flakes
  keep their place in the world and wrap round the eye in the shader, for
  one draw and no work on the processor.
- **Footprints go down on real footfalls** and lie on `drawnAt`. One draw
  for 180, aged by a clock that runs four times as fast while it snows.
  Only the hero leaves them.
- **A creeper's hop has its own clock, `beat`.** 0.66 s in the air, which is
  what gravity gives a hop that high; only the wait on the ground shortens
  when it chases. Off `phase` as well as the time it hopped 5 to 8 a second.
- **An enemy counts your height.** `off` in `updateEnemies` is distance with
  height in it, for noticing, striking and giving up. `contends` is what the
  music and the camera ask: somebody you are gliding over is not a fight
  until he hurts you or you come down to him.
- **Ask `onAtlas` where a leaf picture is.** The towns cut their ivy from
  the same sheet, and hard-coded corners break when it grows.
- **A swept limb needs a fallback frame at its base.** `limbGeo` takes
  its side vector from the axis, and the axis is exactly vertical at
  t=0 for every limb (the bend grows as t²) — so the frame collapsed
  and the first ring degenerated to a point. Every branch in the world
  was a spike tapering to nothing, which read as trunks and limbs
  floating apart. Keep a fixed frame for when there is no lean to take
  one from.
- **Tree trunks are circles, not meshes, to the camera.** Instanced
  trunks would cost a raycast per instance; `gatherForLens` lists them
  from `trees.near`, and boulders as eggs.
- **A Scatter rebuild is all-or-nothing.** `update` re-buckets every
  item and rewrites every instance matrix whenever the player crosses a
  cell boundary. Two consequences: cell size is a performance setting,
  not a detail one (1.5 m cells meant eight full rebuilds a second at a
  run), and when the generation budget runs out the ring must be left
  alone and retried next frame — skipping uncached cells mid-rebuild
  draws the field with holes in it, which is what "blanks in the middle
  distance while moving" actually was.
- **Trees, shrubs and stones are one set to a kind** (`whole` on a Scatter),
  and `thin` sends for drawing only those the picture holds, one by one, by
  `View`. In tiles, an upright phone drew most of a wood off to one side. What
  is out of sight but shades something in sight goes after the rest and only the
  shadow pass counts that far (`inView`, `drawn`). It picks again when the
  camera has used up `SPARE`: raise what it may turn or go before then, and the
  room in `sees` has to grow with it. Grass is still in tiles, because it is
  thousands of clumps.
- **A body's shadow has its own shorter list of triangles** (`shadowList` in
  `skin.js`), over the same corners, picked by draw range in `onBeforeShadow`.
  It is no good for the eye: at thirty metres faces lost their eyes.
- **`fuse` anything built of many still parts.** The bridge was 193 draws and is four.
  It leaves alone whatever carries `userData` or is in `keep`.
- **Measure while moving, with rAF.** Every grass/tree timing taken
  from a stationary camera is worthless: the cost is in the rebuild,
  which only happens when you move.
- **Scatter bands fade, they do not stop.** A band that simply ends at
  its radius leaves a mown line across the field with bare ground
  beyond. `addWind` takes a `fade: [start, end]` and shrinks each
  instance to nothing over that range, using `windUniforms.uEye`
  (pushed by `updateWind`). Keep it on ONE material shared by all
  bands — giving the outer band its own material to carry a different
  range breaks batching; a fade starting past the inner band's radius
  leaves that band alone anyway.
- **Loot comes off the body, not out of a table.** `dropLoot` branches
  on what the thing was: men carry coin, the blade they were swinging,
  and whatever the Medica sold them; things out of the Fae leave
  stranger salvage; a sympathist leaves a rune. Tier scales it. A blade
  you already beat is scrapped for talents rather than wasted.
- **A breakable is not an object until it is struck.** In a town, wrap what
  stands it up in `frail(kind, fn)`: the vertices and boxes made inside go
  together, and `hideSpans` folds them to a point. In a prop, list it in
  `userData.frails` with its mesh, and in `rounds`. `setBroken` takes it out
  of the picture, the solids and the camera's hull at once; do all three or
  he walks into nothing. Kinds, toughness and odds are `KINDS` in `wreck.js`.
- **What is cut is a number in `felled`**, made from where the plant stood.
  `isFelled` is asked by the drawing, `gatherSolids` and `trees.near`.
- **Mowing cuts all four grass bands**, or the grass stands up again as he
  walks away and the next band takes over.
- **Broken things mend in a day, out of sight** (`mend`). `f.smashed` is keyed
  by place and number, so adding a breakable to a plan can move a few of them
  in old files, for a day. Grass is not on file at all.
- **A felled tree is a set of one** with the wood's own shape and material, so
  tipping it over writes no shader. Hands do not fell trees; steel does.
- **A cart takes the blow for whoever is up on it.** Without that, hitting a
  cart killed its driver. When it breaks he runs off on foot.
- **Changing what a house has outside it must not roll the dice differently**,
  or every house after it changes too. See the jars in `clutter`.
- **Loot floats.** Grass stands near a metre, so a pickup resting on
  the ground is a pickup nobody finds. They hover ~1 m, turn, and bob.
- **A bomb bursts on what it touches**, and what it touches takes all
  18; the rest of the blast falls off with distance, you included. It
  once reached the arrow's hit code with no `dmg`, and health with a NaN
  taken off it is never `<= 0`. Every blow now goes through `soundBlow`,
  which refuses one with no number in it.
- **One key drinks.** `F` takes the tonic while you are hurt and the
  draught of Alar otherwise; fumbling a menu mid-fight is not a
  mechanic. Counts live in `f.tonics` / `f.draughts`.
- **Quality governs itself.** `governQuality` watches frame time and moves
  a tier (0-4) that drives resolution, bloom, AA, shadows, grass reach and
  tree LOD. Tier 0 is the phone floor; a touch device starts at 1 and
  `applyTier()` is called once the world exists rather than waiting 45
  frames to measure.
  All of its clocks are seconds, advanced every frame: the cooldown once
  lost one frame per 45-frame window, so a 20 fps machine took 272 s to
  get from tier 4 to 0 (now 4 s). A vsynced 60 Hz display never reports
  spare capacity, so stepping up is a trial — hold the rate for 25 s, try,
  and give up on a tier after two failures. The tier is remembered in
  `fourcorners.open.tier`. It judges play only, never a menu or the map,
  and the world is not drawn at all while the map is open.
- **Lamps are descriptions; `lendLights` owns the real lights.** Every
  `PointLight` costs every lit pixel, in range or not, and the count is
  compiled into every shader, so approaching a town recompiled the
  world. The scene (`World` in `game.js`) notices a `PointLight` when
  what carries it is added: it is moved to `LAMP_LAYER` and the nearest
  3-8 (by tier) are copied into a fixed pool. So hang the lamp on its
  object *before* adding the object, or pass it to `scene.keepLamps`; a
  lamp nobody noticed is a real light, and recompiles every shader.
- **A town is one material and a few merged meshes.** `Mason` in
  `masonry.js` lays every wall, roof and beam straight into shared buffers;
  each vertex carries the number of its layer in one array texture (15
  surfaces, 256 px). They are cut by grade (`body` casts the shadow, `trim`
  and `fine` are hidden with distance by `lightTowns`) and by 46 m of plan.
  Nothing in a town can be found as its own object. Add a surface as a
  layer, never as another material.
- **Towns are built once, while the world loads**, and kept in `game.towns`.
  One takes about 0.2 s, which on the road was a stumble.
- **Town lamps are lit at dusk.** `userData.full` is a lamp's night power;
  `lightTowns` scales it, and the glow in the windows, by the sky.
- **The Sheer is sixty metres, and really there.** The book says two hundred
  feet, a cliff inside the city that fades outside it. `SHEER` in `world.js` holds its line,
  the two stairs and the two lifts; `tierLift` adds the step to `heightAt`. The
  levelled pad under the town did not change: change it and the rain cuts the
  whole world again. The drawn land cannot turn that sharply, so `landAt`
  (terrain mesh and paving only) sets the step back, the rock is a mesh of its
  own (`userData.sheer`) and paving covers the gap.
- **The rock of the Sheer wears the ground's own material**, or the cliff in the
  town and the hill beside it are two kinds of stone. `kind: 'rock'` repeats
  every metre and is for boulders.
- **The stairs are cut in the rock**, so the outside of each flight is rock
  (`hewn`) with a dressed parapet. `flightEnds(i)` measures the two streets a stair joins,
  and `flightAt` is the slope along its noses: built from a fixed rise, one
  once stood a metre over the street it led to. `besideSheer` keeps the
  edge from being felt as a hill, or everybody crawls along the promenade.
- **Severen's wall stays, with three gates.** The book gives a stone wall and
  three guarded gates below. Above there is only a garden wall. The streets, the houses, where the lifts
  stand and all the talk are ours; the four horses on the walk are the ones of the
  twenty that fit.
- **`aboard` is a ride.** While it is set the lift moves him and `updatePlayer`
  does nothing. A pause, the map or a word with somebody holds it; dying, opening a
  file or being carried 14 m off ends it. A lift's car has `noOutline`, which keeps it out of the hull the
  camera asks. Its fares are the book's as near as our coins go.
- **He can go over the edge.** A town with lifts (`node.sheer`) lets him pass over any box
  whose top is under his feet, so he can jump the rail and glide off over
  the roofs. Landing on one, he slides off it.
- **The Sheer hides half of Severen, always.** `m.shelf` sorts the town into heaps by
  where they stand and `hiddenShelves` leaves out the ones behind the rock.
  People keep to the player's own level the same way (`tiers`).
- **Plans build round what the land put there.** `standingIn` hands a town
  the greystones, inns and runes inside it; ask `fits` or `clear` before
  standing anything new. `offWay` keeps Atur's second road open.
- **The camera asks the triangles.** Each prop's are filed once in a
  `Hull`, which makes it cheap (0.1 to 0.25 ms a frame in a town, in the
  software browser). `clearBoom` stops short of the first thing over half a
  square metre in the way; `lensHits` then makes sure nothing at all is in
  the near plane. With no room behind him (`cam.lift`) it goes up and looks
  down instead. `cam.near` is where the picture starts, and `post.js` has to
  be told.
- **The boom feels its way** (`reachBack` in `bounds.js`). It still comes in at
  once for a wall, because nothing may be in the lens; but it feels to each side
  and along his path for the next 0.7 s, and has mostly arrived by then. Told
  only at the last moment, it lurched 20 cm or more in a frame about once a
  second in an alley. Length and height are springs, `aimCamera` sets it down
  already settled (`cam.fresh`), and a thumb that brings the view down takes
  over the height the wall gave it.
- **The lens needs 13 cm of room, not 40** (`SNUG`). Asked for the wide one all
  along an alley wall, it was hauled in by a wall it was only beside. `nearest`
  opens the near plane again wherever there is room.
- **A delve opens with room behind him.** You come in at `ROOM.start`, not
  at the door: 6.8 m of boom behind a man at the door was behind the wall.
- **The cloak lies on walls and steps.** `roundHisCloak` hands `cloth.js`
  the boxes and posts beside him and the floor at nine points.
- **`Mason.box` must pass `glow` on.** It did not, and every lantern in
  every town cast light from dark glass.
- **No implicit derivatives inside a branch in the ground shader.**
  `triSample` takes explicit gradients and skips projections, turf, cliff
  and relief that contribute nothing. An implicit `texture2D` or `dFdx`
  in there is undefined, and is believed to make Direct3D run both sides
  of the branch, which would cost the whole saving back.
- **Resolution is a pixel budget, not a device-pixel ratio.**
  `tierPixelRatio(t)` picks the ratio that lands the tier's megapixel
  budget on *this* viewport, clamped to `[0.8, devicePixelRatio]`. A
  ratio is the wrong unit because cost follows the pixel count and that
  depends on screen *size*, not density. This was learned the hard way:
  mobile was first shipped at a flat ratio of 0.5-0.7, which on a 375-pt
  phone is a 187x406 drawing buffer — about an eighth of native, and
  the whole of why the phone build looked terrible. A phone at full
  native is 1.2 Mpx, a third of what a desktop window asks for. Phones
  are dense and *small*; do not treat "mobile" as "weak".
- **The phone is not geometry-bound.** Measured on the mobile tier: 232
  draw calls, 790k triangles. The things that actually cost there are
  fullscreen passes, backdrop blurs over the canvas, and the shadow pass.
- **The shadow camera is centred on the player, not the frustum**, so it
  draws what is behind you too. `sky.setShadowExtent(S)` is the lever:
  86 m to 46 m took tier 1 from 517 draw calls to 232 *and* sharpened
  the shadows, because the same map now covers a quarter of the ground.
- **`OutputPass` is a no-op copy here** — this renderer uses
  `NoToneMapping` and `LinearSRGBColorSpace`, so it changes nothing and
  costs a whole fullscreen pass. `setQuality({ output })` skips it below
  tier 3, and refuses to skip it if either of those settings ever change.
- **`backdrop-filter` over a WebGL canvas is not free.** It makes the
  compositor copy the canvas every frame. Six of them in the HUD; all
  are turned off under `body.touch` in favour of opaque panels.
- **Leaving is the only warning a phone gives.** It drops a hidden page when
  it wants the memory, so `save(false, true)` writes quietly on
  `visibilitychange` and `pagehide`. Sound stops then too, and `resume`
  wakes any state but 'running': an iPhone says 'interrupted' after a call.
- **The frame round an artifact answers `confirm()` with no.** ERASE FILE did
  nothing for as long as it asked that way. Ask on the page.
- **Overlays carry the safe area, panels fill what is left.** The Claude app
  draws the page under its top bar, and the map's CLOSE was beneath it.
- **On touch the way out of a panel is sticky**, or RESUME is 2000 px down.
- **The tray has three shapes**: a column on a tall phone, two by two under
  720 px, beside the cluster on its side. As a column it left the screen in
  landscape and lay over MENU.
- **Thirty frames a second may be a phone saving its battery.** If tier 0
  still runs at exactly thirty, `governQuality` goes back to where it fell from.
- **Nothing is drawn for the first time in play.** The first bandit, cart or
  town each stopped the picture while its shader was written, about ten times
  in a lap of the road. `rehearse` draws one of everything at boot; put a new
  kind of thing in its list. `game.cast` is kept because its materials keep
  the programs alive. A change of tier asks for its shaders first
  (`askForTier`) and happens when they are ready. Delves are not covered.
- **What leaves the world goes through `clearAway`.** `scene.remove` alone
  leaves shapes and bones on the graphics card: 183 MB became 401 in three
  kilometres of road, now 75 and 103. Towns are kept, so `clearProp` spares
  them.
- **Bodies are built one to a frame**: `sendFor` for enemies, `arrived` for a
  town's people. A town at once was 24-70 ms, now 4-11.
- **The land built at boot is the last file's**, or a new file's own. It used
  to be a guess, thrown away on BEGIN: the whole wait, twice.

## Working style

- **`node --test checks/*.test.mjs` before pushing** (about 35 s, no
  install). GitHub runs the same on every pull request. It covers syntax,
  imports, the land on the four seeds, greystones, the road, the stair,
  `solids.js` and saves. It
  never opens a browser, so it says nothing about how the game looks or
  plays. New towns, greystones or save fields belong in it.
- Verify in the browser preview before publishing; drive frames manually
  with `g.update(1/60)` when rAF is throttled.
- **You cannot measure frame rate in this preview. At all.** An empty
  rAF loop that renders nothing measures 29 ms here — the pane paces
  itself at about 34 fps, so every ms figure it gives back is the
  harness, not the game. A synchronous `g.update()` loop is worse
  (batches of 15, 191, 237, 244 ms at a fixed viewpoint with nothing
  changing). Resolution changes nothing either, which is the tell.

  Measure **work** instead, which is honest and stable:
  `renderer.info.render.triangles` and `.calls` after an explicit
  `renderer.render()`, instance counts per Scatter, and CPU time with
  `draw` stubbed out. Budget: a busy view wants to stay near 400k
  triangles; the Eld, the worst case in the world, is the one to watch.
- A temporary `window.__g = game;` appended to `main.js` makes the game
  reachable from `preview_eval`. **Always remove it before publishing.**
- Module caching in the preview is sticky, and a query string on the
  *document* does not reach the modules it imports — the browser serves
  them from the HTTP cache and you test yesterday's code. The launch
  config therefore runs a `SimpleHTTPRequestHandler` that sends
  `Cache-Control: no-store`; a plain `python3 -m http.server` will lie to
  you. If a module still looks stale, `fetch(url, {cache: 'reload'})` the
  file list and then reload.
- Publish with the full `files` map so no module goes stale.
- The page can save its own versions. If a publish is refused, read the live
  version and merge onto it rather than forcing.

- **A shop has a counter, not a door.** `shopfront()` projects a counter
  into the street under an awning; the keeper stands behind it and you
  stand in front. This is deliberate — it sidesteps the doorway problem
  entirely, because a blocker box never has to leave a hole in a wall.
- **The town plan owns where its shops are.** `makeTown` returns
  `userData.shops`, those spots rotate with the plan like the blockers,
  and `updateTownsfolk` plants one keeper each. Planted people are run
  through `pushOutOfSolids` at spawn: the plan knows where a counter is
  but not that a shrub seeded itself there, and hand-tuning offsets
  against a procedural world is a losing game.
- **The crowd belongs to one town.** `_folkTown` clears the list when
  you arrive somewhere else — every shopkeeper is `fixed` and never
  walks home, so without it they follow you down the road.
- **The ground texture lends its grain everywhere and its hue only
  where the vertex colour is green.** The triplanar shader used to
  multiply the biome colour by the sward's chromaticity
  unconditionally, so snow came out green and so did sand: the map
  painted a white summit and a pale shore and the world showed
  neither. The gate is computed in the shader from `vColor` —
  green-dominant is vegetation (FIELD, FOREST, MARSH) and takes the
  sward's colour; snow, sand, desert, highland rock, volcano and
  seabed keep their own and take only light and shade.
- **`WORLD.seaLevel` is the only waterline, and it is 0.9, not 0.**
  Four systems used to disagree: the map painted ocean below 0.2, the
  water sheet drew below -0.45, swimming needed -0.75, and the field
  inside the playable radius never goes below 0.00 at all — so the
  sea was unreachable and a third of the map was flat dead ground
  that looked like grass. Anything testing for water reads `WORLD.seaLevel`.
- **The seabed shelves by distance from the shore** (`seabed`), and is put
  back after the rain, or the bays fill and the sea reads as a flooded car park.
- **`steep` is `1 - cos(angle)`, not a gradient.** It is a much
  smaller number than it feels like: 0.22 is a thirty-nine degree
  hillside. Every building placement threshold had been written as if
  it were a gradient, which let slabs onto ground no slab could sit
  on. So had the rock colours, which waited for 65 degrees and reached
  half a percent of the land; soil now gives out between 37 and 47. `GENTLE` (0.045) is about 17 degrees, `EASY` (0.06) about 20.
- **A delve lies on the slope; an inn gets the slope dug flat.** Two
  different things and two different answers. Anything with
  `faceDownhill` in its userData is turned so its mouth looks downhill
  and *pitched to the ground normal* in `buildProp`, clamped to 21
  degrees — a stone arch set into a hill at fifteen degrees reads as
  built into it, the same arch held level reads as dropped on it.
  Those props are deliberately excluded from the dig: a flat pad under
  a pitched slab only fights the pitch.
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
- **Grass grows up against what stands in it.** `footOf` lists the feet,
  `growRound` hands them to `flora.js`, which plants tufts and a low
  shrub there. A new kind of standing thing goes in `footOf`.
- **A grass sector must hold all that is sown in it.** `perSector` was
  1400 against 2080 sown, and the overflow was bare squares of field.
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
- **A bridge has two places to be: on it and under it.** A prop with
  `userData.span` is asked with the height of whoever asks (`from` in
  `standAt`, `footAt`, `slopeUnder`, `pushOutOfSolids`). Leave it out and you
  are on the paving. Without it a swimmer below was lifted onto the deck.
- **Measure a new town site on several seeds** before building it: one seed
  cannot tell a plain from a mountainside. Severen now stands on ground that
  falls 5 to 7 m across it before it is levelled, Atur and Newarre under 2.
- **`PLACES` is names, `TOWNS` is buildings.** A place with a name,
  a position and nothing standing on it lives in `PLACES` and is only
  ever a label; when something gets built there it moves to `TOWNS`
  and loses its `PLACES` entry, or the map letters it twice. Countries
  are drawn whether you have been or not — a map you buy in Imre has
  them on it — and everything else waits until you have seen it.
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
- **A boss says what it will do to you, and is not scaled to you.**
  `warnOfBoss` fires once within 120 m and prints the real arithmetic
  in blows (damage lands as `hearts -= amount / 4`). Scaling boss
  damage to `maxHearts` was rejected: it quietly undoes the reward for
  having earned them.
- **`stats.scale` makes an enemy bigger; `height` and `reach` must
  follow it.** `height` sets the collision radius and the anchor the
  damage numbers float at, `reach` sets how far it can bite. The
  draccus is the book's size, six feet at the shoulder and fifteen long
  (chapter 74). It was three times that for a while, on a misreading.
- **A draccus wants to be left alone.** `shy` is how near you get before it
  minds; once hurt it uses `sight`. It bites within `reach` and breathes blue
  fire to `breath`, turning slowly while it does, so step sideways.
- **Steel does half to a scrael and fire half as much again** (`hard`,
  `burns`). `hurtEnemy` is told `how`. They come in threes.
- **The cutpurse is a person, not a tax.** They carry `stole` and
  `thief`, run for the wall using the movement the crowd already has,
  and `hurtPerson` returns the purse on the *first* hit — before the
  damage lands, so a swing that kills still pays out. `wasThief` keeps
  `strikeDown` from counting it against `folkSlain`: a fix you are
  punished for using is not a fix. Thief 8.3 m/s, player run 7.6,
  sprint 13.4 — running never catches one, sprinting always does, so
  the chase costs Alar rather than reflexes.
- **Shops have no inventory, only prices that remember.** A real stock
  count is a number nobody sees, decremented and refilled by a timer
  nobody sees either. What a finite shop *feels* like is the second one
  costing more, so `priceHeat` counts purchases per town per line, the
  price rises 20% a step to a cap of double, and `tickDayClock` burns
  it off at dusk along with market day. Line ids are shared across
  counters on purpose — arrows are arrows.
- **A load is worth more the further it has come.** `going` in `trade.js` makes a
  price out of the distance between two towns, so there is no table of prices and
  moving a town moves them. Each town makes one thing (`GOODS`), sold and bought at
  its provisioner's. What makes what is Claude's choice. Each load moves the price
  1.5% that day, through `priceHeat`, so a big pack wants more than one kind of thing
  in it. `checks/trade.test.mjs` holds that nothing sells at a gain where it was bought.
- **An inn's work is dealt from the day and its name**, never rolled when he asks, or
  he could ask until it was good. One piece at a time (`f.job`), once a day an inn. A
  late parcel pays half; nothing is ever failed. `jobAt` is the red flag on both maps.
- **A coat takes its share off blows, not falls** (`throughCoat`), and is not seen. The
  draccus warning counts it.
- **`Trade` goes on with `defineProperties`**, because it has getters.
- **Money is two integers, never a float.** `money.js` holds each
  coinage as a whole number of its smallest coin (`drabs`, `bits`) and
  formats on the way out. The moment a talent is 0.1 of something you
  have rounding error in a purse and every comparison becomes a
  conversion bug. `coinageAt(x, z)` decides which coin prices are in where
  you stand; drops are denominated by the ground they fall on.
- **Cealdish coin is good everywhere, Vintish only in Vintas.** Pay with
  `Money.pay` and ask `Money.good`, never `spend` and `amount`, or a man
  with a talent in his pocket is turned away in Severen. The purse field
  `bits` counts shims: it is in people's saves.
- **The player is Kvothe** (J's choice), with the red hair and green eyes.
  So Kote is nowhere in the game, Bast minds the inn at Newarre, and no
  line may treat Kvothe or the innkeeper there as somebody else.
- **Named people have their own bodies** (`makeBast`, `makeTrapis`,
  `makeDeoch`, `makeThrepe`). `plan` in `NAMED` is their place in the town's
  own plan, which turns with it.
- **Saving at an inn is free; the bed is not.** A thin purse must never
  lock a player out of their own progress, so `restAtInn` offers
  "sleep rough — save only" and still writes the file.
- **Ordinary conversation is a bubble, not a panel.** `ui.speech(rec,
  who, text, note)` anchors over the speaker, types out, and never
  touches `game.state` — you can walk away mid-sentence. It clamps
  itself into the viewport and slides its tail back toward the speaker,
  because on a phone someone standing to your right puts the bubble
  half off-screen. The footer is `game.folkNote(rec)`: what that role
  is actually good for, with a bearing and a distance.
- **The panel survives only for real choices** (Bast, the Iron Wheel,
  the Four-Plate Door). It sits at z-index 30, *over* the touch
  controls, so on a phone none of the buttons that dismiss it are
  reachable — `armDialogTap` makes a tap anywhere on it count, and
  ignores taps on a choice button so a choice is never a dismissal.

## Audio notes

- **A phone needs two separate unlocks and neither exists on a desktop.**
  `Score._unlockForPhone` does both, from the BEGIN click — the one
  guaranteed user gesture. (1) iOS silences Web Audio outright when the
  ring/silent switch is on unless the page has declared itself media
  playback: `navigator.audioSession.type = 'playback'` on 16.4+, and a
  looping silent `<audio>` (built by `silentWav`, a data URI so the CSP
  allows it) as the fallback. Do not shorten that clip — a two-sample
  loop retriggers thousands of times a second. (2) The context is
  suspended every time the tab backgrounds, which on a phone is every
  call and every lock; `Score.armWake` resumes it on any pointerdown
  and on `visibilitychange`.
- **`M` mutes, and a phone has no `M`.** The Options pane carries an
  `optMute` checkbox; the key handler writes back to it so the two
  never disagree.


The score is written themes per mood (`THEMES` in `audio.js`), played on a
plucked-string voice (`_pluck`) built from stretched partials with per-note
variation and three body resonances. A −7 dB shelf and a 3.4 kHz lowpass sit
on the music bus. Melody notes are cut at the next note's attack: two notes
of a tune sounding together read as a wrong note, not harmony.

**The Underthing is one tune, arranged by the room.** The mood is `under`,
three in a bar (`three`); `UNDER` in `audio.js` says how each `kind` of room in
`warren.js` plays it, and `setPlace` changes it at the next bar without losing
the place in the tune. A new kind of room needs a row there. It stops one note
short of home everywhere but Mantle (`HOMED`), and Auri hums it when he is by
her. Keep it 2 or 3 dB under the other moods: it is a quiet place.
`checks/audio.test.mjs` plays every mood to a stand-in for Web Audio.

**Every place has a piece for the orchestra, in `pieces.js`**, because J asked for
it; the Underthing stays sparse, J's word. `scores.js` reads the notation;
`orchestra.js` is the players. `TOWN_MUSIC` says which town plays which, and a new
town needs a line there. `streamWorld` picks the mood: a fight, the Mauthen farm,
the nearest town, the University, an inn, the Eld. A piece starts at its first bar,
and after a fight goes back to the start of the section it was in.

**Trebon is a harvest dance, and the grief is at the farm.** The first Trebon was a
slow piece in E minor with a tolling bell, and J heard a funeral dirge. The town is
at work, so it is quick and in G, and the unease is a low E under the oboe and one
bell. The farm plays the town's own tune, far off, and it stops in the seventh bar.
There the burnt house explains the silence; in the town it sounded like a fault.
Haven's cannot settle between major and minor. That is meant.
J liked it once more but found it too sweeping, so it is a village band: no brass
and nothing louder than 0.6, which was Claude's answer. No drum, and a quarter faster
(130 to the minute), are J's own words; the Eld went a quarter faster with it.

**What J has said of the rest**: Haven is the best of them, Severen great, the
Archives, Newarre and the farm right as they are. The Eld was too dramatic: it wants
to be ancient, and a little magical, so it is bare fifths, low voices and chords
that do not belong together going by calmly. No climax there. Atur is chant by
itself, one line in unison and no instruments, not even a bell (`chant` in
`pieces.js`), in a church: `room: 'church'` on a piece picks one of `HALLS` in
`orchestra.js`, and nobody sings again until the echo of the many has gone. Tarbean's is a hauling song, sung on the docks as well: `streamWorld` asks `docksDist`.

**The University's streets are a round**, bright and busy, a town full of students:
Claude's idea, and J liked it. It took the place of a tense piece with drums. The
harmony of the round goes over every two bars, so each player can come in two bars
behind the last; a new phrase for it has to fit all the others.

**It is background music, not a feature performance.** J's words, and all of it
repeats. So `compile` in `scores.js` squeezes every `dyn` to under half its swing
(`under`), and `ORCH` in `audio.js` keeps the orchestra level with the road's music or
below it. Write swells as you like; that is where they are held down. Haven's
winding down, the breaths in Atur's chant and the stop at the farm are meant.

**A note is a sample worked out at runtime**, every third semitone, three
milliseconds at a time (`Score._rehearse`), while the music before goes on: 0.1 to
1.5 s of work and 5 to 47 MB, let go when another score takes over. When parts
change, render the tune and its accompaniment apart (keep only some of a section's
`parts`) and compare them, bass rolled off: the tune wants 2 dB or more over the
rest. Solo winds were once 12 dB under their strings and nothing else showed it.
Look for semitones held together for a beat or more as well; a passing one is
music, and two bars of one is a mistake.

To audition a change without hunting in-game, render offline with an
`OfflineAudioContext` in the preview, mirror the bus filters, and hand the
WAV over — I cannot hear it, so a rendered file is the only honest check.
