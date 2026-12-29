# What's next

Seven things, in the user's words, with what exists today and where
each one lands. Read `CLAUDE.md` first for how the code works, and `LORE.md`
for the setting and the Doors of Stone reading the game is built on.

Items 1 to 4 are done. Items 5 and 7 have had a first pass. Item 6 is part
done: the trees and the weather follow the year, the ground and the light do
not. What is left is listed under each.

---

## 1. A real economy — done

Two coinages, each stored as a whole number of its smallest coin in
`money.js`. Cealdish is drabs, jots (10) and talents (100), the book's
own ratios, and good in every country. Vintish is shims, pennies (4),
bits (20) and nobles (80): the order is the book's, the ratios are this
project's own. A drab is worth 1, a shim 1.4.

- `f.purse` is `{ drabs, bits }`. `save.js` `migrate()` turns an old flat
  `talents` integer into drabs 1:1 and drops the key.
- `coinageAt(x, z)` reads the nation mask in `world.js`: prices are Vintish
  inside Vintas, Cealdish everywhere else. Drops are denominated by the ground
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
- **A money-changer** in towns turns Vintish coin into Cealdish, which
  spends anywhere, and keeps 8-18% for it depending on the town's size.

Item 5's shops added two more: a smith sells weapons, and the Iron Wheel
takes one measure of Alar and a large sum in place of four measures.

**Reasons to earn** (`trade.js`): goods bought where they are made and sold far
off, work at every inn (a parcel, or a camp to clear), and three things to save
for: bigger packs, a coat under the cloak from the smith, a keen edge for a day.

**Still open:**

- **Prices were set once by sums and once after J played** and found money very easy to
  come by. What is found, goods, parcels and camps all pay about half or less of what
  they did. `checks/balance.test.mjs` holds them against a term's tuition. Shop prices did not move.
- **The coat and the pack are not seen on him.**
- University tuition, and Devi to borrow it from, are in `student.js`. After the first
  term there is a rank of E'lir and dearer terms, and nothing beyond: no sponsor for
  Re'lar, no Ambrose, no Mews, and Hollows, Mains and the Crucible have no insides.

---

## 2. The world map as the books draw it — done

The world is the map in the front of the books, plotted from J's photo of
it into `atlas.js`: 8.4 km by 5.7, the same shape in every file. Before
this it was a round island with the places in roughly the right relation.

**Still open:**

- **Nothing is built in Ceald, Modeg, the Small Kingdoms, Ademre or Yll.**
  They are land, a climate, a label, and whatever delves, camps and inns
  the dice put there. Yll and the islands can only be swum to.
- **Severen and Newarre are 1.7 and 1.9 km from the road**, and no road goes
  to them. The map draws none.
- **Building the land takes three and a half times as long as it did**: 8.1 s
  against 2.3 in Node on seed 777. Not timed on a phone.
- **Where countries end is a guess.** The map draws no borders; `NATIONS` are
  ellipses round the names.

---

## 3. An interconnected Underthing — done

One connected place under the University, entered by a grate in a courtyard
in Mains and by a small door in the oldest of the Stacks. `warren.js` is the
plan, `under.js` builds it and has Auri in it. See `docs/interiors.md`.

**Still open:**

- **Nothing hostile lives there.** J: "Nothing hostile for now."
- **Auri's lines are Claude's**, and J has not passed them yet.
- **The delves in the hills are still one room each**, with plain names now.
- **Rooms the book names and the game does not have:** Tenners, Delving, Belows
  as a place apart from Billows, Candlebear.
- **Not checked:** the sound, a real phone, a real graphics card.

---

## 4. The Great Stone Bridge — done

It stands where the Great Stone Road meets the Omethi: one arch over a canyon, and you
can walk over it and swim under it. The river lies at sea level from its lake
to the Reft. A river that falls, with its own surface, was tried once and
taken out: a channel has to follow the drainage (fill the hollows first, then
descend), or it is a slot seventy metres deep across a ridge.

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

**Named people.** `NAMED` in `words.js`: Trapis in
Tarbean, Bredon in Severen, Deoch at the door of the Eolian in Imre, Count Threpe in the court, and eight people at the University. A named figure is a role with a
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

**Done since:** every inn, tavern and music hall can be gone into, wayside
inns included (`rooms.js`, `indoors.js`).

**Still open indoors:**

- The rooms upstairs are a stair with a door at the top. Nobody sees a bed.
- He plays one tune. It is judged on when, not on what.
- Deoch and Threpe stay outside in the court, whatever is on.

---

**The University and its town are built** (`college.js`). Still open: the insides
of Mains, Hollows and the other halls (the Fishery is built, `fishery.js`, and the Medica, `medica.js`),
admissions, classes, and any work to be had at the Fishery. At the Medica he can only work off what he owes, and only the ground floor is built.

## 6. Seasons

**Today:** a year in `season.js`, four days to a season, and trees that
follow it: blossom, turning, bare twigs, fruit on the rowan. Weather follows
it too: snow falls and lies anywhere in winter. Shrubs, grass, ground and
light do not know about it yet, so bare winter fields are still green.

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
- Upright, a phone sees 44 degrees from side to side (it was 31, before
  `lensFor`). Sideways, at 105, is still the better way to play.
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

## The adventure path, still to fill out

Built: three outlaws with bounties, the camp under the oak, the other side of the ring, the cloak.

- Somebody to hear of them from: a notice on the inn wall, or talk on the road.
- More men with a price on them, with places of their own rather than a camp.
- The six tents and the stream at the oak, and what the tax men lost.
- More of the Fae, and a reason to go back.
- How hard the four are has been worked out, not played.
