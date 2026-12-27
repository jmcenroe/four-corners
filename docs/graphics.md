# Drawing it, and drawing it fast

Read before changing a shader, material, light, the sea, quality tiers, or anything that costs frame time.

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
- **The sea costs about twice the old one at tier 1 and three times at tier 4**
  in a software renderer, 0-14 % and 8-24 % of a frame facing it. Tiers 0-1
  drop `FINE` and read the maps with less anisotropy.
- **Relief is near-field only.** The triplanar normal perturbation is
  what draws concentric arcs across the middle distance — isolated by
  setting `uBumpAmt` to zero, which removes them and nothing else. It
  now fades over 6-26 m from the camera, which arrives as the explicit
  `uCamPos` uniform pushed by `tickLook`: the built-in fragment-stage
  camera position was not usable here (a fade derived from it did
  nothing while a literal zero in the same place worked). The paving
  colour pattern is separately antialiased by pixel footprint and the
  ground textures run at anisotropy 16.
- **The air is in `look.js`, not in `scene.fog` alone.** `throughAir` is
  thick low down and takes the sun's colour toward it; land, sea and sky
  dome share the `AIR` uniforms, so a ridge has no edge against the sky.
  Its glow must be zero in a delve. `scene.fog` still sets colour and range.
- **A body's shadow has its own shorter list of triangles** (`shadowList` in
  `skin.js`), over the same corners, picked by draw range in `onBeforeShadow`.
  It is no good for the eye: at thirty metres faces lost their eyes.
- **`fuse` anything built of many still parts.** The bridge was 193 draws and is four.
  It leaves alone whatever carries `userData` or is in `keep`.
- **Measure while moving, with rAF.** Every grass/tree timing taken
  from a stationary camera is worthless: the cost is in the rebuild,
  which only happens when you move.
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
- **No implicit derivatives inside a branch in the ground shader.**
  `triSample` takes explicit gradients and skips projections, turf, cliff
  and relief that contribute nothing. An implicit `texture2D` or `dFdx`
  in there is undefined, and is believed to make Direct3D run both sides
  of the branch, which would cost the whole saving back.
- **Late frames are counted, not only the median** (`pace.js`). A 60 Hz screen
  shows a frame on time or a whole beat late, so the median reads a perfect 60
  until half of them are late. A phone dropping two frames in five was left
  there, and even moved up. Over a fifth late, twice running, now steps down,
  though never to tier 0, which has no shadows. `checks/pace.test.mjs` plays it out.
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
- **Thirty frames a second may be a phone saving its battery.** If tier 0
  still runs at exactly thirty, `governQuality` goes back to where it fell from.
- **Bodies are built one to a frame**: `sendFor` for enemies, `arrived` for a
  town's people. A town at once was 24-70 ms, now 4-11.
- **The land built at boot is the last file's**, or a new file's own. It used
  to be a guess, thrown away on BEGIN: the whole wait, twice.
- **The ground texture lends its grain everywhere and its hue only
  where the vertex colour is green.** The triplanar shader used to
  multiply the biome colour by the sward's chromaticity
  unconditionally, so snow came out green and so did sand: the map
  painted a white summit and a pale shore and the world showed
  neither. The gate is computed in the shader from `vColor` —
  green-dominant is vegetation (FIELD, FOREST, MARSH) and takes the
  sward's colour; snow, sand, desert, highland rock, volcano and
  seabed keep their own and take only light and shade.
