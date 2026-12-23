# What's next

Seven things, in the user's words, with what exists today and where
each one lands. Read `CLAUDE.md` first for how the code works, and `LORE.md`
for the setting and the Doors of Stone reading the game is built on.

Items 3 and 6 are not started; item 4 was attempted and backed out. Item 7 has had a first pass; what is
left is listed there. Everything else described as "today" is in
`47524c7`.

---

## 1. A real economy — done

Two coinages, each stored as a whole number of its smallest coin in
`money.js`. Cealdish is drabs, jots (12) and talents (120) — the ratios
the world already stated. Vintish is bits, pennies (8) and nobles (80),
which the books do not pin down, so those are this project's own and are
deliberately not aligned with the Cealdish ones so a changer's
arithmetic is visible. A drab is worth 1, a bit 1.4.

- `f.purse` is `{ drabs, bits }`. `save.js` `migrate()` turns an old flat
  `talents` integer into drabs 1:1 and drops the key.
- `coinageAt(x, z)` reads the nation mask in `world.js`: Vintish inside
  Vintas, Cealdish everywhere else. Drops are denominated by the ground
  they fall on, so a bandit killed outside Severen leaves Vintish
  coin you cannot spend in Tarbean.
- The HUD slot names the coin you can actually spend where you stand and
  shows the two largest denominations; the pause panel shows both purses
  in full.

**Three sinks, because a purse with nothing to spend it on is a score:**

- **A bed at an inn costs money** — dearer in a city, dearer after dark.
  Saving stays free: sleep rough and the file still writes, you just do
  not get the morning or the mending. A thin purse must never lock you
  out of your own progress.
- **Tinkers trade** — arrows, bombs, tonics, a draught of Alar, priced in
  local coin and marked up in a village. This also makes the "WILL
  TRADE" tag on their speech bubble true, which it was not before.
- **A money-changer** in towns turns the coin you cannot spend into the
  coin you can, and keeps 8-18% for it depending on the town's size.

Item 5's shops added two more: a smith sells weapons, and the Iron Wheel
takes one measure of Alar and a large sum in place of four measures.

**Still open:** nothing sells armour, because there is no armour.

---

## 2. The world map as the books draw it — done

**The compression, decided once:** the real Four Corners is
continental and this is a 4.2 km square with an 1850 m playable
radius, so **one kilometre of map stands for roughly two hundred of
world**. Everything is placed to keep the *relationships* true — what
is near what, what is on which side of what, what you must cross to
get there — and nothing is placed to keep a distance true, because at
this scale no distance can be.

North is -z, east is +x, the handedness the compass already used.

- **The Commonwealth** runs north to south down the west-centre:
  Trebon at the top, the University and Imre in the middle, Tarbean on
  the coast at the bottom. The University sits across the Omethi from
  Imre and is deliberately *not* on the road — the only way over is
  the bridge, which is item 4.
- **The Aturan Empire** holds the middle, between the Commonwealth
  and the Eld, with Atur on the road through it.
- **Vintas** is south-east: the Eld above it, Severen, Renere, and
  Newarre off in its far corner.
- **Ademre is the Stormwal**, not a country behind it — the books
  have the Adem living high in those mountains, with Haert up among
  them.
- **Ceald, Modeg, the Small Kingdoms and Yll** exist as regions that
  bend the climate, each with a name or two on the map and nothing
  built in them yet.

### The correction: the world was mirrored

This was all written down as done and then checked against the map in
the front of the books, and the eastern half of it was back to front.

- **The Stormwal ran down the WEST.** It is the eastern edge of the
  Four Corners — the wall everything stops at — and the west is open
  water. Ademre and Haert went with it, which put the Adem on the
  wrong side of the world from Vintas.
- **Modeg was north-west.** It belongs north and east, over the top
  of the Eld, with Cershaen in it.
- **The Aturan Empire did not exist at all**, which left the Great
  Stone Road crossing four hundred miles of nobody's country between
  Imre and the Eld. It is the single largest thing on the eastern
  page of the map.
- **The Small Kingdoms did not exist either** — the broken-up country
  south of the Eld.
- **Ten places had names in the books and nothing here**: Atur,
  Anilin, Tinue, Renere, Cershaen, Ralien, Hallowfell, Junpui, and
  the Centhe Sea as a label rather than just a direction.

What moved: `STORMWAL` to x +1420, the Ademre and Haert masks and the
Haert greystone with it, Modeg to x +860, Severen south off the road,
and the road extended east through Anilin and Atur. Atur is a built
town; Tinue was one for a day and is not (see below); the rest are
entries in `PLACES`, which is names and positions with nothing
standing on them yet. The greystone list was **not** reordered — a
waystone's `region` is its index — so the two that
were on the wrong side of the world kept their places in the list and
only changed coordinates.

**Nations are a mask, not a hope.** `NATIONS` in `world.js` holds
elliptical regions — the Commonwealth is long north-south, so a disc
wide enough to hold both Trebon and Tarbean would have swallowed half
the map. Each one pulls temperature and moisture toward what it ought
to be, strongly at its heart and not at all past its edge, and noise
decides everything inside that. Before this, the Commonwealth came out
desert on some seeds. `nationAt()` is also what `money.js`
`coinageAt()` now reads, replacing the `x > 300` guess that stood in
for a map.

**The Stormwal is real terrain.** It is built in `rawHeight` rather
than `carveLandmarks` so the rain cuts valleys into it — a range that
has never been eroded reads as a wall of clay. Spine 130-234 m,
snow-capped, and it is the reason Ademre is a different country rather
than a different county.

**Also fixed:** the University stood at 196 m, which tripped the snow
line, so it had always been a snowbound campus. Its own hill is now
exempt from that rule the way the Eld is.

**The map screen is drawn, not shaded.** It is built from the same
height field as the world and inked rather than coloured: paper
grain, hillshade as shading, hachures on anything steep, contours
every 22 m, ruled hatching for the sea and an ink line along every
coast. Unsurveyed country goes back to **bare paper** rather than
black — a cartographer leaves what he never saw empty, and the few
marks that are there read louder for the space around them.

Lettering is placed in one pass at the end, strongest first, and
anything that would land on a name already down is dropped: built
places, then greystones, then countries — which hunt up and down
their own length for clear paper rather than being dropped, because a
region can be lettered off-centre without lying. Sideways they stay
put; sliding one far enough to find room wrote ADEMRE across the Eld.

### Tinue, and why the east holds no fifth town

Tinue was built at the Stormwal's foot and taken out again. Measured
across four seeds, its footprint fell 120 m on one and 94 m on
another, with 4 m² of pad and the centre 22-30 m below its own
terrace: a terrace plan on a mountainside.

That is this layout's doing. Putting the Stormwal where the books put
it filled the country east of the Eld with mountain. Every site in the
eastern half that clears the 6 m pad floor on all four seeds was
searched; the flattest still fell 52 m across a footprint, against
Severen's 6. So Tinue is a name in `PLACES` and the road ends at
Severen again.

**A road must stop at a town's gate, not in its middle.** `gradeRoad`
runs after the town flatten and cuts the carriageway through whatever
it crosses, so a polyline ending at a town centre trenches that town's
own floor. Ending it at Severen's centre cost Severen its pad on two
seeds of four — 0x6 and 2x4 m of flat, 38 and 24 m of fall, and steps
of 11.6 and 10.2 m between street and floor. Ending it 140 m short,
outside the flattened region, gives steps of -0.4, -0.1, -0.7 and
-2.5 m and the pad back on three seeds of four.

Tarbean had the same trench, being a terminus too: the floor stood
2.8, -2.0, -4.3 and 8.6 m off the street on seeds 20261204, 12345, 777
and 20260101. **Fixed** by grading the road to meet the pad
(`meetsRoad` in `world.js`): 0.2 m or less on all four. Ending the road
at the gate was tried first and only moved the step outside it.

**Severen still has a slope outside its gate.** On the straight road the
last stretch between the road's end and the town reaches 1.6 in 1 at
worst (seed 20260101); on the default seed it fell from 1.9 to 0.8. It
cannot be graded to meet the road without breaking Atur, so it needs its
own answer.

**`WORLD.maxHeight` is gone.** Nothing read it — its only occurrence
in the repository was its own definition — and it claimed 260 m where
the baked field reaches 303.5, 321.4, 330.8 and 348.8 m on the four
seeds measured. A figure that moves fifty metres with the dice cannot
be a constant.

**Still open:** nothing is *built* in Ceald, Modeg, the Small
Kingdoms or Yll — they are climate, a mask and a label. Atur stands
on the 6 m pad floor on three seeds of four; its floor is level on all
of them since the road was straightened and graded to meet it. Tarbean's
coast follows wherever the seed's ocean lands, so on an unlucky seed
the port could end up short of the water.

---

## 3. An interconnected Underthing

**Today:** `POI.DELVE` scatters standalone rooms. Entering one swaps to
`delveScene` with a single `makeDelveRoom`; `UNDERTHING` in `game.js` is
a table of five names used only for the entry title. There is no
topology — every delve is the same room with a different caption.

**Wanted:** one network under the University that you can move through:
Downings, Belows, Throughbottom, the Mantle, Candlebear, and the rest,
connected, with the way between them meaning something.

**Where it lands:** a new module is probably right — `under.js` — with
`game.js` keeping the mode switch. `props.js` `makeDelveRoom` becomes a
room builder taking a shape and exits.

**Worth knowing:**
- The delve scene is a separate `THREE.Scene` with its own lighting and
  a hard ±11.6 m movement clamp in `moveWithCollision`. A connected
  network breaks that assumption — decide early whether rooms stream
  into one scene or swap.
- Auri belongs down here, and she is the one character who should know
  the shape of it.

---

## 4. Stonebridge — attempted, backed out, and what was learned

**Status:** built once, reverted. The machinery worked; the course
did not, and a broken river is worse than none.

**What worked and is worth rebuilding:**

- Carving a channel into the baked field, cut *before* `gradeRoad` as
  this file warned. Water surface from a station profile with a
  one-way sweep so it never climbs — `gradeRoad`'s trick with the
  constraint changed from "no steep grade" to "no uphill".
- A river water surface that is **not** the sea plane. The sea is one
  plane at one height and a river is not; it wants a ribbon along the
  centreline, each vertex carrying its own surface height and depth,
  shaded by the sea's own shader compiled with a `RIVER_DEPTH` define
  so depth comes off the vertex instead of the heightmap.
- `gradeRoad` must skip its earthworks across the span, or it fills
  the channel straight back in at the one place the road crosses it.
  That is what the bridge is for.
- The crossing point found from the two polylines rather than written
  down, so moving either moves the bridge.

**Three things that went wrong, in order:**

1. **The road was routed over the University's hill.** It was a
   plateau 240 m across and 196 m high — wider than the gap between
   it and Imre — so the road had nowhere to run that was not on top
   of it, and the grade limiter cut a hundred-metre trench through
   the campus. The hill wants to be a hill: about 145 m across and
   130 high, with the road passing its foot.
2. **The channel was drawn by hand** and ran across ridges. Forcing a
   never-climbing surface over ground that climbs gives a slot
   seventy metres deep with vertical sides. This file already said
   to use `FLOW`; I did not, and that was the mistake.
3. **Tracing downhill is right but not sufficient.** A steepest-
   descent walk from a source does follow real valleys and gives a
   2-6 m bank, but it stops in the first closed basin — 282 m from
   the source and still 59 m above the sea. Reaching the coast needs
   the depressions filled or breached first (priority-flood over the
   field, then descend the filled surface). **Start there.**

**Also worth knowing:** `traceRiver` needs a turn cost *added* to make
it run straight, and a hard "must descend or stop" test. Without the
latter it takes the least-uphill step forever and wanders a plateau
for eight kilometres.

---

## 5. Towns worth stopping in — first pass done

**Shops.** `shopfront()` in `props.js` builds a trade as a house with its
shutter down: a counter projecting into the street under an awning,
goods on the sill, and a sign on a bracket carrying the trade's mark in
cut boxes, because a silhouette reads at forty metres and a word does
not. The keeper stands behind the counter and you stand in front, which
is how a medieval shop worked and also sidesteps the doorway problem
entirely — there is no door to stand in, so the blocker boxes never
have to leave a hole in a wall.

Four trades: a smith (the only place a weapon can be bought, which is
the sink the purse was missing), an apothecary, a provisioner, and the
money-changer, who now has premises instead of wandering. Tarbean and
Severen get all four; Newarre gets a smith and a provisioner, and no
changer — which is why carrying the wrong coin out there is a real
problem rather than an errand.

The plan is the authority on where a shopfront is: `makeTown` returns
`shops: [{kind, x, z, yaw}]` in `userData`, those positions turn with
the plan the way the blockers do, and `updateTownsfolk` plants one
keeper per entry. In Newarre the shops *replace* two of the row's own
buildings rather than being added beside them, because that row is
placed with a seeded jitter and its gaps are not knowable from outside.

**Named people.** `NAMED` in `game.js`: Kote in Newarre, Trapis in
Tarbean, Bredon and Deoch in Severen. A named figure is a role with a
fixed short script instead of a shuffled deck, and its own footer —
they say the same thing twice because they are the same person twice.

**Events.** `updateTownEvents` is a slow clock that fires every 26-60
seconds while you are inside a town, and every outcome does something
real rather than printing a line: a cutpurse takes a percentage of
whichever purse is local, a stranger pays for news of the road, word of
a waystone rubs the fog off the map around it, market day takes 22% off
every counter until dusk, and the rest are barks that make the square
sound inhabited.

**Still open:**

- Nothing sells armour, because there is no armour.
- ~~The Iron Wheel still deals only in Alar.~~ Done: it takes one
  measure plus a large sum as well as four measures, and the coin price
  climbs 60% each time it is used, so money gets you out of a hole
  without replacing the work. This also breaks a lock — damage is
  `hearts -= amount / 4` and a draccus hits for 14, three and a half
  hearts, so a traveller who has not bought a container yet is killed
  outright by the one thing that drops the Alar to buy one.
- ~~Events are town-wide; none of them are attached to a particular
  person or place.~~ The cutpurse has a body now: a specific townsfolk
  takes the coin, runs for the wall, shows red on the minimap, and
  drops the purse on the first hit. Reaching the wall takes about 12
  seconds. Measured speeds: the thief makes 8.3 m/s, the player runs
  7.6 and sprints 13.4 — so running never catches one and sprinting
  always does, which puts the price of the chase in Alar rather than
  in reflexes. Tune those three numbers together or not at all.
  The other events are still ambient.
- ~~No shop has stock that runs out.~~ Done, and deliberately not as
  inventory: every purchase heats that line in that town, the heat
  raises the price 20% a step to a cap of double, and it burns off at
  dusk on the same clock market day runs on. The line id is shared
  across counters, so arrows bought from a smith are dearer at the
  provisioner too. Keepers say so when you come back.
- ~~`draccus` at 14 damage is tuned against a player with six hearts
  and nothing stops you meeting one with three.~~ It announces itself
  within 120 m with the true arithmetic — "ONE BLOW AND YOU ARE DEAD"
  at three hearts, "THREE BLOWS IN YOU" at ten — and points a
  short-handed traveller at the Iron Wheel. Its damage is *not* scaled
  to `maxHearts`, deliberately: that would quietly undo the reward for
  having earned them.
  It is also the size the books say it is now — 4.6 m tall and 15.5 m
  long, near three times a man's height. `scale` on the stats drives
  the model; `height` and `reach` follow it, or you stand inside its
  chest to be bitten and the damage numbers float at its knee.

---

## 6. Seasons

**Today:** a year in `season.js`, four days to a season, and trees that
follow it: blossom, turning, bare twigs, fruit on the rowan. Shrubs, grass,
ground, light and weather do not know about it yet.

**Wanted:** real seasons as game time passes, and the world changing
with them.

**Where it lands:** `sky.js` (the season clock and the light), `world.js`
(`BIOME_COLOR`, `GRASS_TINT`), `flora.js` (foliage colour, what is in
flower, whether there is fruit on the bramble), `textures.js` (the sward
is rebuilt once at boot — seasonal variants need either a rebuild or a
shader tint).

**Worth knowing:**
- The textures are baked once in `buildTextures` and cached. Rebuilding
  them per season costs a few hundred ms; tinting in the shader is
  cheaper and probably right.
- `GRASS_TINT` and the shrub colours are per-species constants today.
  They want to become functions of season.
- Snow should mean something at the treeline, where `SPECIES` weights
  already thin everything out.
- Selas flowers, bramble fruit and gorse bloom are all already modelled
  as separate geometry — the hooks for "what time of year is it" exist.

---

## 7. Playable on a phone — first pass done

**Done:**

- A `width=device-width` viewport meta. Without it a phone laid the page
  out at 980 px and scaled it down, which was most of why the HUD looked
  like a desktop HUD seen from across a room. `viewport-fit=cover` plus
  `env(safe-area-inset-*)` on the controls keeps them clear of the notch
  and the home indicator.
- `Input.touch`, set once from `maxTouchPoints` + `(pointer: coarse)`.
  It forces the trackpad scheme whatever a stored preference says,
  because there is no pointer lock to take.
- A virtual thumbstick feeding `input.stick`, summed into `moveDir()`
  alongside the keyboard and the gamepad. Dead zone 0.18, renormalised
  so the usable travel is the full range. Sprint is a double-tap of the
  stick, held — running hard in a straight line is the most ordinary
  thing you do with a thumbstick, so full deflection drained Alar
  whenever you were simply going somewhere; and a sprint *button* is
  worse, because sprint is sustained and a held button on the right
  pins the thumb HIT and the camera need.
- A nine-cell button grid bottom right: LOCK, DRINK, BOMB, USE, BOW,
  JUMP, HIT; MENU top right, and the mini map opens the map. Held buttons (HIT, BOW) set
  `input.buttons`; the rest call `press()`. Every button keeps its grid
  cell so hiding one you cannot use never shuffles the others. DRINK,
  BOW and BOMB hide when the count is zero.
- JUMP now also lets go of a wall, because there is no C key.
- The HUD moves off both bottom corners on touch: hearts and a shrunk
  gear strip top left, region and clock centre, minimap top right.
  Prompts name the button (USE, DRINK) instead of a key.
- Both control sheets take a `touch` column and show the on-screen
  button name rather than a key chip that means nothing.
- The quality governor gained tier 0 — half resolution, no shadow map,
  grass reach 16 m, full-detail trees 28 m. Tiers now run 0-4. A touch
  device *starts* at 1 rather than the desktop 4 and `applyTier()` is
  called once the world exists, so the first frame is already cheap
  instead of waiting 45 frames to measure.

**Second pass — the graphics:** the first pass set a flat pixel ratio of
0.5-0.7 on touch, which on a 375-pt phone is a 187x406 drawing buffer.
That, not the frame rate, was why it looked terrible. Measuring found 130
draw calls and 445k triangles — nowhere near geometry-bound.

- Resolution is now a megapixel budget per tier resolved against the
  actual viewport (`tierPixelRatio`), so a phone renders at or near
  native and a desktop lands where it always did.
- The shadow camera's extent is tier-driven. 86 m to 46 m cut tier 1
  from 517 draw calls to 232 and made the shadows sharper.
- `OutputPass` is skipped below tier 3 — under this renderer's settings
  it is a fullscreen copy that changes nothing.
- The composer's fx ratio was captured once at boot and never followed
  the governor. Fixed.
- `backdrop-filter` is off under `body.touch`; six blurs over a WebGL
  canvas make the compositor copy it every frame.
- Anisotropy drops 16x to 4x on touch, depth range is 0.25-1800 instead
  of 0.1-4000 (fog is opaque by 1600 anyway, and a 40,000:1 range
  z-fights on a 16-bit depth buffer), and the MSAA context flag is off
  on touch, where it is paid for and never used.
- Buttons: haptics on press, hit areas 7 px wider than the circles, no
  iOS callout or tap highlight, and the whole cluster fades back after
  four seconds of no input.
- Only HIT, JUMP and a tray toggle stay on screen. LOCK, BOW, BOMB and
  DRINK open upward out of the tray and it shuts again on release,
  except while one of them is held — the bow is drawn for as long as
  you like. USE shows itself whenever a prompt is up, which is the only
  time it means anything, so it costs nothing when it is not.

**Still open:**

- **Nobody has run this on a real phone.** Everything above was verified
  under device emulation, which proves the layout and the input wiring
  and says nothing about whether it holds a frame rate. Tier 0's numbers
  are a guess; measure them on hardware and move them.
- No way to sheathe (X), and no spin-attack hint. The spin does work —
  hold HIT — but nothing says so in play. (Mute is done: Options has a
  Sound checkbox, and the M key writes back to it.)
- Two-finger tap for lock-on is listed for trackpads and does not reach
  a touchscreen; the LOCK button covers it.
- Upright, a phone sees only about 31 degrees from side to side, because the
  camera's 62 is top to bottom. Sideways is the better way to play. Widening
  it upright is a choice about how the game looks, so it is not made.
- An iPhone SE of the first kind on its side (568x232 in Safari) is still
  crowded: the clock lies under the stick.

**Third pass — nineteen sizes, simulated:** iPhone SE to iPad Pro 13, both
ways up, in Chromium with real multi-touch and in WebKitGTK. Fixed: the tray
off the top in landscape, menus under the notch, RESUME out of reach, no save
on leaving, sound after a call, a look that died after six seconds of holding,
pinch in the world, ERASE FILE, the double load. On an 11 Pro Max at tier 1:
about 340 draw calls, 650k triangles, 85-115 MB of graphics memory.

---

## Before touching any of this

- `CLAUDE.md` "Working style" — in particular, **you cannot measure
  frame rate in this preview**; measure triangles and draw calls.
- The triangle budget is tight already: a busy view is ~400k, the Eld
  ~780k. Every item above adds geometry.
- Remove `window.__g` from `main.js` before publishing.
- Commit and push as you go. The remote is private and is the only
  backup.
