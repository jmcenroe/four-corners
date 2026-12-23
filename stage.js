/* ============================================================
   STAGE — getting things ready before they are needed, and
   clearing them away after

   A graphics driver writes a program for a material the first time it is
   drawn, and the picture stands still while it does. The first bandit, the
   first cart and the first lit window each cost a stumble on the road, and
   so did every change of quality tier, because the number of lamps is part
   of the program. So one of everything is drawn once behind the loading
   screen, and a tier's programs are written before the tier is changed to.
   ============================================================ */

const THREE = window.THREE;

/** Give back what an object holds on the graphics card. JavaScript throws
    away its own half when a thing is forgotten and never this one. Anything
    drawn again afterwards is simply sent again. */
export function letGo(obj) {
  obj.traverse(o => {
    if (o.isInstancedMesh) return;
    if (o.geometry) o.geometry.dispose();
    if (!o.isSkinnedMesh) return;
    o.skeleton.dispose();
    // a body has a material of its own, so that it can flash when it is hit
    if (o.material.userData.look) o.material.dispose();
  });
}

/** Draw one of everything, all of it visible and none of it culled. The cast
    is returned and must be kept: while its materials live, so do their
    programs, whoever else comes and goes. */
export function rehearse(scene, objs, draw) {
  const cast = new THREE.Group(), was = [];
  for (const o of objs) cast.add(o);
  cast.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  scene.add(cast);
  draw();
  scene.remove(cast);
  for (const [o, visible, culled] of was) { o.visible = visible; o.frustumCulled = culled; }
  letGoOfShapes(cast);
  return cast;
}

function letGoOfShapes(cast) {
  cast.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.isSkinnedMesh) o.skeleton.dispose();
  });
}

/** Have the programs of `roots` written, as `scene` is lit now. Naming one
    takes a moment of its own, so `ms` is how long to spend at a time.
    Returns a step to call until it says true: all asked for, and all done. */
export function ask(renderer, scene, camera, roots, ms = Infinity) {
  const left = [...roots], waiting = new Set();
  return () => {
    const t = performance.now();
    while (left.length && performance.now() - t < ms) {
      const root = left.pop();
      for (const m of renderer.compile(root, camera, root.userData.alone ? null : scene)) {
        const program = renderer.properties.get(m).currentProgram;
        if (program) waiting.add(program);
      }
    }
    for (const p of waiting) if (p.isReady()) waiting.delete(p);
    return !left.length && waiting.size === 0;
  };
}
