# Towns

Read before changing a town, its houses, walls, shops, docks, lifts or crowds.

- **Settlements are authored, not generated.** `makeTown` takes a plan
  name — `grid` (Tarbean, a port in blocks, and Atur, in blocks behind a wall),
  `terrace` (Severen, a city at the foot of a cliff and another on top, in `severen.js`),
  `ribbon` (Newarre, one road and an inn), `lane` (Levinshir, in `levinshir.js`),
  `haert` (Haert, in `haert.js`)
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
  players. The outside stair at the butcher's is climbed (`m.tread`). It has no
  blocker under its treads: one there stops him at the first step, because a tread rides up before a block
  lets go. The rail keeps people from walking in underneath. Its door has `step`, so he comes out on the landing.
- **Trebon is the week after the wedding, before the draccus.** So the wheel is
  still on the church, the farm is burnt, the harvest fire is stacked and unlit,
  and the shamble-men are still at the doors. Nobody there says what happened.
  Its facts come from chapters 71 to 73 and 80 to 82; the words are ours.
- **Its bowl is made.** `trebonHills` raises a rim round the town, Barrow Hill
  under the farm and a bald knoll under the greystone. `TREBON` in `world.js`
  holds all the places. It runs twice like everything in `levelled`.
- **Trebon's houses are walked into place**: down both sides of each street, a
  house wherever one fits. Move a street and the houses follow. `lots` keeps
  them off the church, the hall, the inn, the shops and each other.
- **`bare` and `flat` in `house`** keep a front clear of windows for something
  hung there, and give it leads and a parapet in place of a roof.
- **Haert is not a street.** The book has its houses far apart, low, and dug into the
  hill, with only the school standing together. Where each one stands is `HAERT.homes`
  in `world.js`, because the land is shaped to them; `haert.js` builds on it. `spread` on
  a town makes `townDist` the distance to the nearest thing in it, so grass grows
  between the houses. No chimneys but the smith's: they burn wood in iron stoves.
- **Haert has no inn, so it is not in `MARKETS`** (`trade.js`). A parcel is handed in
  at an inn, and one for Haert could never be delivered.
- **The sword tree is only looked at.** Its leaves do not cut anybody yet.
- **Levinshir's porches are part of the house, their posts are not**: `posted` blocks
  each post, and leaves the way to the door open. Nobody there mentions what happens
  to the town in the book.
- **A square of `floorOf` with a corner left out is not laid.** Return `edge: 0` for a
  few metres past where a path ends, and null only beyond that, or it ends in a straight cut.
- **The farm is a prop laid by `makeTown`** and kept in `game.towns`, so it is
  built at load. The walls are `burnt` sheets that can be bent, with soot
  worked out from the holes.
- **The hole behind the farm rolls no dice** and comes last in `farmPlan`. `DUG` in `world.js`
  is where it is, for the plan, the search and the grass. The wood round Haven reaches
  as far as the farm, so `treeDensity` keeps the yard clear by itself.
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
- **No weapons on the University's own ground, and no musicians out of doors.** J's
  words: art is Imre's, across the bridge, though an inn or a tavern on this side may
  have music, as Anker's does. So no `musician` or `trouper` in the crowd. `CAMPUS` in
  `world.js` is the edge of the halls, the Archives and the square; `unarmed` in
  `game.js` puts his sword, bow and bombs away inside it, unless something has chased
  him in. The town round it is an ordinary town: arms are sold and may be carried.
  A townsman's walking staff is put by the same way (`u.staff`) while he is on campus.
- **Haven is a town with nobody in it.** An entry in `TOWNS` with `still` (no
  crowd) and `lawn` (the grass comes down 3 m to the gate), at `HAVEN` in
  `world.js`, 295 m north-west of the University at the end of the last of
  `TRACKS`. `havenLawn` keeps the trees out, `universityWood` closes them round
  it. Its front door stands open, and `asylum.js` is behind it (see interiors.md).
  The paler wall by the balcony is on the west wing: the book puts Whin on the east
  side of the second floor and the copper room in another wing.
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
- **A tavern in a town takes a house that was there** (`tavern` in `town.js`),
  the nearest to where it is wanted whose door is clear, and rolls no dice.
- **A place that keeps hours has a door that shuts.** J: "if Mains is closed, so too should the door". Give
  `opens` its last argument (`shuts`) when the place has `hours` in `HOUSES`; a check fails if only one is there.
  The leaf is then its own object in `userData.hinged` (`userData.doors` is the Archives'), and `runDoors` in
  `gates.js` swings it, with its box, by `isShut` in `indoors.js`. The prompt asks the same `isShut`.
- **`gate` on a `house` is a hole wide enough for a cart**, with two leaves
  standing open and a view of what is inside. It lists the venue by itself. The
  leaves' collision is the pair of `block`s in the plan beside it. It takes no
  dice, so no house after it changes. The Fishery has the only one.
- **An open door is a place you can go into, and a shut one is not.** J's word, for
  every building there is but one: the Archives' stone doors are shut until he
  opens them and close behind him, his word again (`entry` in `props.js`).
  `opens` in `town.js` takes the leaf off the house it is given, hangs it out in
  the street and puts a lit passage behind the hole; the two music houses do it
  for themselves. The leaves are solid, and go into `blockers` last (`ajar`), so
  the town is laid out as before.
  A negative `glow` in `Mason` is a fire that burns by day as well.
- **`skip` in `Mason.box`: `b` is the back and `d` is the bottom.** Mixed up, the
  Archives had no back wall.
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
- **Nothing in a town floats.** City walls build in short lengths, each
  sampled against the ground; a house is level with the street at its
  door, is dug into a hill behind, and its plinth goes down 3 m past the
  lowest corner; streets are laid on the land's own 2.4 m lattice.
- **A wall segment's yaw is the run direction, with no right angle
  added.** The box is built long in local z and `rotation.y = yaw` maps
  local +z onto `(sin yaw, cos yaw)`. Adding π/2 lays every length
  across the wall line instead of along it, which is what it used to do.
- **Newarre is safe.** `t.safe` keeps wanderers and hostile POIs out
  within 80–90 m. Bast trades the Lackless box for what you have seen,
  at the lightning tree from 8:00 to 18:30 and in the inn yard after; ask
  `game.bastAt()`, never the town. He changes place only when nobody is near
  enough to see it. Three children (`plays`) are by the stone on dry days, and
  a blow does nothing to them.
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
- **Severen's gates shut at sundown** (18:00) and open at sunrise (6:00), as the
  second book has it. `gates.js` swings them. Out is free, in is a penny or a wait until
  morning, so a shut gate never ends an evening: keep a way through for a man with no
  money. A leaf waits for anybody in its way, except that one opening moves him back,
  since it opens on whoever asked from inside. `gate` lays its two boxes as it always did
  and `hangLeaves` borrows them, so the streets are not dealt again. The guards stand
  further in than a leaf is wide. No road or traffic comes to Severen, so none waits.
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
- **`Mason.box` must pass `glow` on.** It did not, and every lantern in
  every town cast light from dark glass.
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
