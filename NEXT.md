# What's next

Seven things, in the user's words, with what exists today and where
each one lands. Read `CLAUDE.md` first for how the code works, and `LORE.md`
for the setting and the Doors of Stone reading the game is built on.

Nothing here is started. Everything described as "today" is in
`47524c7`.

---

## 1. A real economy — jots, drabs, and money that changes at the border

**Today:** one number, `f.talents`. Chests and bodies add to it; the
Iron Wheel spends it. `ui.js` prints it raw. A line of flavour text
already claims "ten jots to a talent, twelve drabs to a jot", which is
the only place denominations exist.

**Wanted:** Cealdish coin proper — iron drabs, copper jots, silver
talents — and a second currency that is not accepted everywhere, so
crossing into Vintas means finding a money-changer and paying for the
privilege.

**Where it lands:** `save.js` (the purse becomes a record, not an int),
`game.js` `collect()` and `pray()`, `ui.js` HUD and the pause panel.
Drops in `dropLoot` should be denominated — a bandit carries drabs and
jots, not "2.0 talents".

**Worth knowing:**
- `makeTalent(kind)` in `props.js` already takes a tier 0-5 and the
  drop code picks kind by weighted roll. That is the natural hook for
  denomination: kind *is* the coin.
- Keep one canonical integer internally (drabs) and format for display,
  or every comparison in the codebase becomes a conversion bug.
- A changer's cut is the only reason multi-currency is interesting.
  Without a cost, it is just two counters.

---

## 2. The world map as the books draw it

**Today:** ten waystone sites at arbitrary coordinates in
`WAYSTONE_SITES`, a five-point `ROAD` polyline, two road-end towns plus
Newarre. Relative position is roughly right for the handful of places
that exist; the shape of the world is not.

**Wanted:** the Four Corners as drawn — the Commonwealth west with the
University and Imre, Tarbean on its coast, Vintas east with Severen,
Ceald between, Ademre and the Stormwal out past the edge, Modeg and Yll
where they belong.

**Where it lands:** `world.js` — `WAYSTONE_SITES`, `TOWNS`, `ROAD`, and
`climateAt` (biome placement should follow the map, not noise alone).

**Worth knowing:**
- The world is a 4.2 km square with a 1850 m playable radius. The real
  Four Corners is continental; everything is already compressed by a
  factor of hundreds. Decide the compression deliberately rather than
  per-place.
- `ELD` and `FAE_RING` are fixed points that other systems key off.
  Moving them is fine; leaving dangling references is not.
- Biomes are noise-driven except where forced (the Eld). Nations will
  need the same treatment — a region mask, not a hope.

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

## 4. Stonebridge

**Today:** no river, no bridge. `ROAD` runs from Tarbean through a
point near Imre to the University with nothing in the way. `resolveWater`
makes oceans and lakes but no rivers; `FLOW` (the flow map from erosion)
exists and is sampled by `flowAt` but only tints the ground.

**Wanted:** the Omethi between the University and Imre, and the great
stone bridge over it — the one that has stood for longer than anyone
can account for.

**Where it lands:** `world.js` (carve the river channel into the baked
field after erosion, the way `gradeRoad` carves the road), `props.js`
(the bridge), `terrain.js` if the water needs its own surface.

**Worth knowing:**
- `gradeRoad` is the working example of cutting a feature into the
  eroded field and is documented in `CLAUDE.md`. A river is the same
  problem with the sign flipped.
- `FLOW` already knows where water wants to run. Use it to pick the
  channel rather than inventing one.
- The road must meet the bridge, so the river has to be carved before
  `gradeRoad` runs, or the road will be graded through open water.

---

## 5. Towns worth stopping in — shops, people, events

**Today:** three plans (`grid`, `terrace`, `ribbon`), townsfolk who
wander and speak from a shuffled deck, Bast in Newarre who trades the
Lackless box. No shops. No reason to enter a town except the inn.

**Wanted:** shops you can buy from, named people worth finding, and
things that happen without you causing them.

**Where it lands:** `props.js` (shopfronts in the town plans),
`game.js` (`updateTownsfolk`, `folkInteraction`, `speakTo`), and the
economy from item 1 — a shop with one currency is not a shop.

**Worth knowing:**
- `folkInteraction` and `pickLine` already give every person a role and
  a private deck of lines. A named NPC is a role with a fixed script
  rather than a new system.
- Town plans carry `userData.blockers`; a shop needs a door you can
  stand in, which the blocker boxes will currently refuse.
- Random events want a clock. `f.playtime` and `sky.dayLength` exist.

---

## 6. Seasons

**Today:** a day cycle in `sky.js` driven by `f.playtime`, rain as a
weather value, and that is all. Grass, foliage and ground colour are
fixed per biome.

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

## 7. Playable on a phone

**Today:** it runs on a phone and is unplayable on one. The pointer
path is already unified — `pointerdown`/`move`/`up` on the canvas, with
a trackpad scheme that never takes pointer lock — so touch *looks*
after the camera and a tap swings. Everything else assumes a keyboard:
**22 distinct `KeyX` actions**, including move (WASD), sprint (Shift),
jump (Space), interact (E), bombs (G), bow (R), drink (F), sheathe (X),
map (Tab) and pause (Escape). There is no on-screen control of any
kind. A `@media (max-width: 760px)` block shrinks the HUD and that is
the whole of the mobile support.

**Wanted:** actually playable on a phone.

**Where it lands:** `game.js` (the `Input` class and `moveDir`),
`index.html` + `ui.js` (on-screen controls), and the quality governor.

**Worth knowing:**

- **Controls.** A left thumbstick for `moveDir` and right-side drag for
  the camera is the shape. `moveDir()` is the single place movement is
  read, so a virtual stick only has to feed that one function — do not
  synthesise fake key events. Actions need a small button cluster;
  there are too many to show at once, so decide which are first-class
  (swing, jump, interact, drink) and which hide behind a pull-out.
- **Pointer lock does not exist on iOS Safari.** The `trackpad` scheme
  already handles a no-lock world and is the right model to extend —
  do not add a third path.
- **Performance is the real question, and this preview cannot answer
  it.** A busy view is ~400k triangles and the Eld ~780k; a phone GPU
  will not hold that. The quality governor already moves grass reach,
  tree LOD radius, pixel ratio, bloom and AA — it needs a mobile tier
  below its current floor, and it needs to detect the device rather
  than wait to measure, because by the time it has measured the first
  impression is spent.
- **Test on a real phone.** Everything in this file can be verified in
  the preview except this. Chrome device emulation will tell you the
  layout works and nothing at all about whether it is playable.
- **The HUD is sized for a mouse.** Prompts say "E" and "F"; the gear
  slots are 62 px of non-interactive text. On a phone those should be
  the buttons, not labels for keys that do not exist.
- **Holding a phone covers the corners.** The minimap is bottom-left
  and the gear row bottom-right, which is exactly where thumbs go.

---

## Before touching any of this

- `CLAUDE.md` "Working style" — in particular, **you cannot measure
  frame rate in this preview**; measure triangles and draw calls.
- The triangle budget is tight already: a busy view is ~400k, the Eld
  ~780k. Every item above adds geometry.
- Remove `window.__g` from `main.js` before publishing.
- Commit and push as you go. The remote is private and is the only
  backup.
