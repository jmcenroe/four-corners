# What's next

Six things, in the user's words, with what exists today and where each
one lands. Read `CLAUDE.md` first for how the code works, and `LORE.md`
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

## Before touching any of this

- `CLAUDE.md` "Working style" — in particular, **you cannot measure
  frame rate in this preview**; measure triangles and draw calls.
- The triangle budget is tight already: a busy view is ~400k, the Eld
  ~780k. Every item above adds geometry.
- Remove `window.__g` from `main.js` before publishing.
- Commit and push as you go. The remote is private and is the only
  backup.
