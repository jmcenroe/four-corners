# Bodies and movement

Read before changing a figure, a gait, a stroke, the cloak, swimming, sprinting or slopes.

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
- **The face is sculpted, not drawn on.** All of it is in `face.js`. `SKULL` and
  `onSkull` give the head, `carver` cuts the face out of it, and `onFace` says
  where his skin is for anything laid on it. A hat goes by `onSkull`, so nothing
  about a face may move the skull above the brow by much.
- **An eye is small and a mouth is low.** The eyes were half as big again as real
  ones, over a button nose and a high mouth, and everybody was a doll. J: "They all look the same and none
  fit the theme." The proportions are at the top of `face.js`.
- **A crowd starts from faces that are nothing alike** (`MEN`, `WOMEN`) and is moved
  about from there. A little of everything off one face is one family.
  `looks(seed, kin)` gives a face, hair, beard, skin and age, the same every time;
  `KIN` says who comes from where. People with names have `face: {...}` of their
  own, which is added to an ordinary man, `woman` or `child`.
- **A crowd is asked for by a number up to 60, not 5.** Coats repeat every five; faces should not.
- **An edge runs along the net, not across it**: hairline, beard, hood. Cut across
  the squares it is a flight of steps.
- **`BODY_SKY` sets how much sky fills the shadow side of a figure**, warmed
  a little so skin does not go green. Turn it down if the world fill goes
  up. Bodies take no `grain`: it is fixed in the world and crawls over
  anything that moves.
- **Things are held at the palm.** The `hand` bone is the wrist; put what a
  hand holds at `palmOf(armR, side)`, which grows with the hand.
  `inHand(u, 'L' or 'R', thing, off)` is the only way to put something there.
  Timothy's book was hung at the other hand's palm and lay on the back of his,
  and every mug in every inn lay on its side.
- **`checks/bodies.test.mjs` looks at everybody from all round** and fails if
  something is inside out, a leg or hair comes through what is over it, a held
  thing is out of the palm, in the ground or across the face, or a sole is not
  on the ground. New `make…` functions in `actors.js` are in it by themselves.
  Say what a new part is with `is` (`skin.js`), or it is only half looked at.
  It does not know a face that is ugly or a pose that is odd: look at those.
- **A sheet has one side.** Cloth that can be seen from behind needs an inside
  too: `lined` for an apron, `inside: true` for a tube. A lathe's outline runs
  from the bottom up, or it is inside out, as the guards' hats were.
- **Things on a head go by `onSkull`, further out than the hair.** `bound` in a
  figure's description lays the hair flat for them.
- **Under a long skirt the leg is thinner and the colour of the cloth**, because
  the cloth never follows a leg quite far enough.
- **A staff is stood upright from the ground up, not from the arm**, in `walk`.
- **Hands indoors go where the table is.** A `spot` in a room says `table: [how
  high the top is, how far in front of him the edge is]`, and `poseGuest` puts
  the hands and the mug on it, also when he has turned on his stool. Fixed
  angles left every forearm in the wood. Past 0.38 the short ones cannot reach.
  A bar wants `k.tall`, not `k.stool`.
- **`drop` in `motion.js` leaves the sole under the ankle.** Without it everyone
  stood four centimetres into the floor.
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
- **A swimmer's root is at the surface.** `p.y` is `WORLD.seaLevel` while
  swimming; `p.rise` is the sprung offset that carries the picture between
  there and the sea bed. Wade to 1.15 m, swim beyond, stand again at 1.0.
  The swim branch returns early, so it calls `moveWithCollision` itself.
  For a long time it did not, and nobody could move in the water at all.
- **Splash size is `pace^2.6`, by what the legs do**, not by speed through the
  water. W is 0.15, a sprint 0.5, a jump 1.25. Spray carries part of his
  velocity, or a sprint outruns it. `plunge` fires once per fall.
- **Figures' origins are at their feet.** To seat someone on a bench at
  height h, set their local y to `h − hipY`, not to `h`.
- **Riders are parented to what they ride**, not placed alongside by road
  distance; otherwise they drift off on every bend.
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
  `p.winded`: 5.4 m/s (4.2 for anybody but J), under a run, until 0.8 Alar is back (1.9 s, whatever
  the size of the wheel), and the wheel stays orange. `p.ranOut` then keeps
  him at a run until the wheel is full, when a sprint still held resumes by
  itself (J's choice); pressing again need not wait. Testing `alar > 0`
  alone let a trickle of refill buy a sprint every other frame, so he took
  five seconds to fade and never went slower than a run. A sprint drains in
  the air as well, or a string of hops is a free one.
- **A climb goes over the land, like a walk.** Forward moves him in and up the
  face and `p.y` is `standAt` where he has got to. It used to raise `p.y` alone:
  he never moved in, so the land under him stayed steep and he went on up
  through the air, 32 m over a bank at worst, until his Alar was gone. It
  only showed when he met the face in the air; begun on foot, the climb
  ended the frame after it started, which looked like toiling. He catches a face
  out of the air only if `faceAbove` finds land ahead higher than his feet, and
  not on the way up. Climbing till the wheel is empty winds him, as a sprint does.
  The figure is drawn 0.42 m out from the face, or his knees are in the rock.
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
  thing feels than a walker does (on foot, cart and coach 1.0, horseback
  0.85; they were 1.7 and 2.1, and a man outran them on every rise). Uphill the grade is multiplied by the load;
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
- **A wolf runs on the horse's beats from a back that bends** (`lope`). Its legs
  hang from the body, so they are moved with it: `l.hang` and `l.sits` keep where
  each began. The coat (`pelt`) is sleeves with ragged hems, one over the next; loose
  cones for fur look like spikes. A lock is two columns, one on its point and one in
  the notch, so keep `cols` at twice `locks`. Wound the wrong way they show only
  their insides, and the head runs the other way from the coat.
- **A crossbow is spanned, raised and loosed inside the wind-up** (`shoulder`), and
  goes off at 0.62 because the game does. It is held across the fingers (`fist`),
  not along them as a spear is: held like a spear its stock went through his
  shoulder and out of his back. The numbers in `CARRY` were searched for by trying
  thousands and counting what ended up inside him; `checks/enemies.test.mjs` counts again.
- **`stern` is a cold look and `angry` a snarl.** Lowering the lids further only
  looks sleepy; anger is the brow down on an open eye, and teeth.
- **The cloak lies on walls and steps.** `roundHisCloak` hands `cloth.js`
  the boxes and posts beside him and the floor at nine points.
  A box he is inside of is left out: it pushed the cloth out of its far side,
  metres away. On a lift (`aboard`) there is the car's floor and no walls, and
  the cloth is carried up and down with him.
- **Clothes over a body lie on `onTrunk` and `onSkirt`** (actors.js), which do
  the body's own sums and use its own bones, flat side by flat side. A strip
  laid on the smooth round instead sinks into the cloth between two corners,
  and one hung off the hips alone lets the knees through. `worn` makes the
  sheet; the masters' robes and Kilvin's apron are made of it.
- **A foot is measured down from the ankle.** `sole` in `buildHumanoid` had its
  sign the wrong way, and every boot in the game was a flat blade with a spike
  for a heel. Look at feet from the side.
- **Bandits are dressed by `ROUGH`, five outfits of layers over a dirty shirt**, because J
  wants them told from villagers and shepherds at a glance: a villager has a coat of one
  cloth and nothing on it. Edges are `torn`, `tatters` hang from the belt, and `grime` puts
  mud and smoke on the finished colours, below the neck only. Keep the shirt under them
  short and narrow (`skirt`, `flare`), or it shows through the tears.
- **The Adem are lean by `build` and `spare` in `KIN`**: only the lean kinds of face, with
  little allowed past a limit. Limits alone make them all one man, and `checks/faces.test.mjs` says so.
- **Hair is drawn by the shader, not modelled.** `strands` in humanoid.js cuts every net and
  lock into hairs from three numbers at each corner (`fibre`): which hair, how far along, how
  thick. A new cut has to say which way it is combed in `fibreAt`, with no jump in the first
  number, or the hair looks like the grain of a plank. Thin hair shows scalp, so a hairline
  or the edge of a beard needs no cut-out and no see-through material.
  Past 1, thick is how curly it is (`curlOf`: by complexion, then by person; `curl` in a cfg
  says otherwise). J: a beard as straight as a stick looks wrong, so none has less than 0.35
  unless it is combed to a point.
- **A bandit's club is split timber**, square, ironed and nailed. A smooth one with a round
  head looked like something else, J says.
