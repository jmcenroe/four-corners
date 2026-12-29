# Plants, seasons and weather

Read before changing grass, trees, shrubs, stones, the Eld, the year, rain or snow.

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
- **Every country has its own plants** (J: "the flora in different areas of
  the world should look different from one another"). `floraAt(x, z)` in
  `world.js` says whose plants grow at a place, mixed for a hundred metres
  either side of a border; `WOODS` and `HEDGES` in `wilds.js` say how much of
  each kind that country has; `GREENS` tints its grass and the ground under it
  together. Countries fill the map: the marches between go to the nearest,
  because left to nobody they were a quarter of the land and all alike. The
  Commonwealth kept the plants it had. Round Newarre is the Commonwealth's too,
  though the map puts it in Vintas. Which tree stands for which country is this
  game's own, not the books'. A country needs a tree for every kind of ground,
  which `checks/flora.test.mjs` asks.
- **The Eld has a roof, and well in there is no sky** (J's words: "Deeper into
  it, I should not see the sky"). Crowns alone always leave a line between two
  trees: 35 to 46% of the view upward was sky. Three things close it. `roofPiece`
  is sheets of leaf, one to nine metres, among the crowns and over the road. Its
  trees keep their dead leaves all winter (`hold: 1`), so there is no season
  without it. And `sky.inWood` turns the dome and the air the green of deep
  shade, so a pinhole, or the gap past the last trunk, is more wood: now under
  half a percent, and none of it blue. All of it is off above the trees and in the ring of
  greystones, the one place with a hole over it.
- **The Eld is its own place.** `eldDepth(x, z)` is 0 outside and 1 at
  its heart; it forces FOREST in `biomeAt` (without that the old wood
  only existed on seeds whose noise happened to put forest there — one
  seed came out desert at its centre), drives tree density toward a
  closed canopy, and sets the
  light under it (sun down 20%, hemisphere down 14% and green, and the roof's
  own shadow, eased so walking in and out is not a switch). Its five trees
  (`big`) grow nowhere else, and keep off anything that was set down there
  first (`footed`): a trunk is two metres through. Turf gives way to moss and
  fern, which is what pays for the trees. `FAE_RING` sits off-centre in it,
  unmarked on any map, and nothing else generates within three radii.
- **A log is a row of circles** (`lies`): `near` hands them over one by one, and
  it is laid along the slope, or not at all where the ground under it bends.
- **Seventeen shrubs, not one bush.** `SHRUBS` in `flora.js` carries holly,
  bramble, raspberry, gorse, heather, sagebrush and selas, each built
  from a different structure (mound, arching canes, spined cushion, low
  mat) so they read apart, each with biome and elevation weights.
  The other ten are from `wilds.js`. Give each its `name`: the
  standalone build shortens the names of functions. Selas is tended rather than wild, so
  it is rare everywhere except around Newarre. Grass stands near a
  metre, so a shrub that does not clear it is just a dark patch.
- **Twenty-nine trees, told apart by outline first.** `SPECIES` in `flora.js`. The shared ones:
  oak, birch, beech, maple, poplar, willow, rowan, spruce, larch, hill
  pine, palm, deadwood. A broadleaf is `crown()` filled to a `shape(t)`:
  how wide it is from bottom to top. Crowns start low; one sitting on top
  of a bare trunk is a lollipop whatever its leaves are like. The far tree
  is the same call with `far` set.
- **One set of places for all trees.** `standOf` finds the spots in a cell
  and `like(h, b)`, times what the country wants of it, weighs the species against each other for each, so
  a new species changes what a wood is made of and never how thick it is;
  `thickness` does that. `grove` keeps a kind to its own patches. There is
  still a hard treeline past 120 m.
- **Tree rings refill three kinds a frame**, near and far together, not counting
  kinds there are none of about. The far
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
  opens. `addSnow` in `look.js` reads it per vertex and whitens what looks up
  and has nothing over it.
  It goes in at `emissivemap_fragment` because every other hook is done with
  the colour by then. It covers `ground`, `rock` and `foliage`; anything else
  that stands out of doors asks with `outdoors`. `snowOutside(false)`
  underground, or the delves are white: they share the stone.
- **Where snow can lie is one picture from above** (`cover.js`): the height of the
  topmost thing for 64 m round, taken again every 12 m he walks and only while
  there is snow. From it a pixel knows whether it has a roof over it, whether
  it is the edge of something (snow hangs over it) and whether it is the foot
  of a wall (snow banks up, deeper out of the wind). The flakes read it too.
  Only what is marked with its layer is in it: buildings, props and the near
  ground, never leaves, glass or people. Boughs are soft discs in its colour.
  It is drawn on a stage of its own: through the world's scene it had every shadow
  program written again. Leaves and grass do not read it. Beyond it everything counts as open.
- **A narrow eave must not shelter the ground**, or a green stripe runs round
  every house. Each place asks at three points most of a metre apart.
- **A pixel's noise must give one number to a corner, whichever square asks.**
  A `sin` hash of large coordinates does not, and drew squares on the streets.
- **Deep snow slows whoever walks in it**, by up to 28% (J's wish), he and the
  enemies alike: `snowDeep` in `world.js`, `snowUnder` in `game.js`. Nothing on a
  road, in a town, on a floor, or for a dusting. The land is not raised for
  it: the body is drawn up to 17 cm lower, which looks the same and moves
  nothing else.
- **Snow's own colour is a mid grey**, 0.7. The sun and the grade bring it to
  white; painted white it burns out and the ground has no shape.
- **Falling snow is one draw.** Flakes
  keep their place in the world and wrap round the eye in the shader, for
  one draw and no work on the processor.
- **Footprints go down on real footfalls** and lie on `drawnAt`. One draw
  for 180, aged by a clock that runs four times as fast while it snows.
  Only the hero leaves them.
- **Ask `onAtlas` where a leaf picture is.** The towns cut their ivy from
  the same sheet, and hard-coded corners break when it grows.
- **A swept limb needs a fallback frame at its base.** `limbGeo` takes
  its side vector from the axis, and the axis is exactly vertical at
  t=0 for every limb (the bend grows as t²) — so the frame collapsed
  and the first ring degenerated to a point. Every branch in the world
  was a spike tapering to nothing, which read as trunks and limbs
  floating apart. Keep a fixed frame for when there is no lean to take
  one from.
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
- **Scatter bands fade, they do not stop.** A band that simply ends at
  its radius leaves a mown line across the field with bare ground
  beyond. `addWind` takes a `fade: [start, end]` and shrinks each
  instance to nothing over that range, using `windUniforms.uEye`
  (pushed by `updateWind`). Keep it on ONE material shared by all
  bands — giving the outer band its own material to carry a different
  range breaks batching; a fade starting past the inner band's radius
  leaves that band alone anyway.
- **Grass grows up against what stands in it.** `footOf` lists the feet,
  `growRound` hands them to `flora.js`, which plants tufts and a low
  shrub there. A new kind of standing thing goes in `footOf`.
- **A grass sector must hold all that is sown in it.** `perSector` was
  1400 against 2080 sown, and the overflow was bare squares of field.
