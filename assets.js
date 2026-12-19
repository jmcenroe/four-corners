/* ============================================================
   ASSETS — optional external models.

   The published artifact cannot fetch anything: its CSP blocks
   every request that is not a script from an allowlisted CDN. So
   this layer is written to fail. It tries once, at boot, to read
   assets/manifest.json; if that request is blocked or the file is
   absent, every lookup returns null for the rest of the session
   and the procedural builders run exactly as they do today.

   Run the same build from a local server with GLB files in
   assets/ and the models take over, one slot at a time. Nothing
   is all-or-nothing: a slot with no model keeps its procedural
   version, so a half-finished asset set still runs.
   ============================================================ */

const THREE = window.THREE;

let MODELS = null;          // slot -> THREE.Object3D prototype
let state = 'cold';         // cold | loading | ready | unavailable

/** True once we know whether external assets exist. */
export function assetsReady() { return state === 'ready' || state === 'unavailable'; }

/**
 * Try to bring in an external asset set. Safe to call anywhere:
 * it resolves either way and never throws.
 *
 * manifest.json is a flat map of slot -> file, e.g.
 *   { "player": "traveller.glb", "waystone": "waystone.glb" }
 */
export async function loadAssets(base = 'assets/') {
  if (state !== 'cold') return state === 'ready';
  state = 'loading';
  MODELS = new Map();

  let manifest;
  try {
    const res = await fetch(base + 'manifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('no manifest');
    manifest = await res.json();
  } catch (e) {
    // the expected path inside the artifact
    state = 'unavailable';
    return false;
  }

  let GLTFLoader;
  try {
    ({ GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'));
  } catch (e) {
    state = 'unavailable';
    return false;
  }

  const loader = new GLTFLoader();
  const jobs = Object.entries(manifest).map(([slot, file]) =>
    new Promise(resolve => {
      loader.load(base + file,
        gltf => { MODELS.set(slot, gltf.scene); resolve(); },
        undefined,
        () => { console.warn('asset missing:', file); resolve(); });
    }));

  await Promise.all(jobs);
  state = MODELS.size ? 'ready' : 'unavailable';
  return state === 'ready';
}

/**
 * A fresh instance of the model in `slot`, or null when there is
 * none. Callers treat null as "build it procedurally".
 */
export function modelFor(slot) {
  if (state !== 'ready' || !MODELS.has(slot)) return null;
  const src = MODELS.get(slot);
  const clone = src.clone(true);
  clone.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  clone.userData.external = true;
  return clone;
}

/** Which slots an asset set actually supplied — for the options readout. */
export function assetSlots() {
  return state === 'ready' ? [...MODELS.keys()] : [];
}
