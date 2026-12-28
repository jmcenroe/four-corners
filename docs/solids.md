# Solid things and the camera

Read before changing collision, what is underfoot, or the camera.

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
- **Tree trunks are circles, not meshes, to the camera.** Instanced
  trunks would cost a raycast per instance; `gatherForLens` lists them
  from `trees.near`, and boulders as eggs.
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
  over the height the wall gave it (`cam.mine`) until there is room again. The
  wall once lifted it back as fast as he pulled, and it would not move.
- **He comes in 2.2 m from the door wall** (`STEP_IN` in `masonry.js`). At 1.7 the
  camera had no room to look along the room, so every inn opened on the floor.
- **The lens needs 13 cm of room, not 40** (`SNUG`). Asked for the wide one all
  along an alley wall, it was hauled in by a wall it was only beside. `nearest`
  opens the near plane again wherever there is room.
- **A bridge has two places to be: on it and under it.** A prop with
  `userData.span` is asked with the height of whoever asks (`from` in
  `standAt`, `footAt`, `slopeUnder`, `pushOutOfSolids`). Leave it out and you
  are on the paving. Without it a swimmer below was lifted onto the deck.
