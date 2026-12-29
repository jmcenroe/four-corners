/* ============================================================
   COVER — what stands between the ground and the sky

   Snow falls straight enough that one picture taken from high above says
   where it can lie: how high the topmost thing is over every hand's breadth
   for sixty metres round. The snow in `look.js` asks it three questions. Is
   there a roof over this? Is this the edge of something with snow on it? Is
   this the foot of a wall, where it banks up? The flakes ask the first.

   It is taken again when he has walked on a little or a building has come or
   gone, and never while there is no snow about.
   ============================================================ */

import { snowCover } from './look.js';

const THREE = window.THREE;

const LAYER = 29;              // what is in the picture; no other camera draws it
const HALF = 64, STEP = 12;    // metres, out to its edge and between one and the next
const UP = 110, DEEP = 260;    // from how far over him, and how far down
const CROWNS = 400;

export class Cover {
  constructor() {
    this.camera = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 0, DEEP);
    this.camera.up.set(0, 0, -1);
    this.camera.layers.set(LAYER);
    this.plain = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, fog: false });
    /* Boughs hold some of it off the ground without being a roof: soft discs
       in the colour, over a picture that is otherwise black. */
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.crowns = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vAt; varying float vThick;
        void main() {
          vAt = position.xz; vThick = instanceMatrix[1].y;
          gl_Position = projectionMatrix * viewMatrix * vec4(position.x * instanceMatrix[0].x + instanceMatrix[3].x, instanceMatrix[3].y, position.z * instanceMatrix[0].x + instanceMatrix[3].z, 1.0);
        }`,
      fragmentShader: `varying vec2 vAt; varying float vThick;
        void main() { gl_FragColor = vec4(vec3(vThick * (1.0 - smoothstep(0.25, 1.0, length(vAt)))), 1.0); }`,
    }), CROWNS);
    this.crowns.frustumCulled = false;
    this.wood = new THREE.Scene();
    this.wood.add(this.crowns);
    this.wood.matrixWorldAutoUpdate = false;
    /* A stage of its own, that borrows what it shows and takes nothing from the
       world. Drawn through the world's, with its lamps left out, it had every
       shadow's program written over again for a world without lights. */
    this.stage = new THREE.Scene();
    this.stage.overrideMaterial = this.plain;
    this.stage.matrixWorldAutoUpdate = false;
    this.marked = new WeakSet();
    this.stale = true;
  }

  _target(size) {
    if (this.target && this.target.width === size) return;
    if (this.target) { this.target.depthTexture.dispose(); this.target.dispose(); }
    const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    depth.magFilter = depth.minFilter = THREE.NearestFilter;
    this.target = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, generateMipmaps: false });
    this.stale = true;
  }

  /** Whatever is solid and drawn is in it; panes, leaves and flames are not. */
  _mark(obj) {
    if (this.marked.has(obj)) return;
    this.marked.add(obj);
    obj.traverse(o => {
      if (!o.isMesh || o.userData.grade === 'floor' || o.userData.grade === 'fine') return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m.transparent && !m.alphaTest && m.depthWrite) o.layers.enable(LAYER);
    });
  }

  /** `props` are the things built, `lands` the chunks of ground, `trees` the
      wood; `size` is how many dots across the picture is. */
  update(renderer, p, props, lands, trees, size) {
    this._target(size);
    if (!this.stale && this.count === props.size && Math.abs(p.x - this.x) < STEP && Math.abs(p.z - this.z) < STEP
      && Math.abs(p.y - this.y) < 40) return;
    const dot = HALF * 2 / size, x = Math.round(p.x / dot) * dot, z = Math.round(p.z / dot) * dot;   // or every edge crawls
    this.x = x; this.y = p.y; this.z = z; this.count = props.size; this.stale = false;

    for (const node of props.values()) this._mark(node.obj);
    for (const m of lands) m.layers.enable(LAYER);
    const at = this.crowns.instanceMatrix.array;
    let n = 0;
    trees.each(x, z, HALF + 4, (it, k, green) => {
      if (n >= CROWNS) return;
      const o = n++ * 16, r = it.scale * (it.crown || (green ? 2.6 : 3.4));
      at[o] = r; at[o + 5] = green ? 0.75 : 0.25;
      at[o + 12] = it.x; at[o + 13] = p.y; at[o + 14] = it.z;
    });
    this.crowns.count = Math.max(1, n);        // drawn once at boot, so that it is ready
    this.crowns.instanceMatrix.needsUpdate = true;

    const { camera } = this, was = renderer.getRenderTarget(), auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    const alpha = renderer.getClearAlpha(), clear = renderer.getClearColor(this._c || (this._c = new THREE.Color())).clone();
    camera.position.set(x, p.y + UP, z);
    camera.lookAt(x, p.y, z);
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 1);
    renderer.autoClear = true;
    renderer.shadowMap.autoUpdate = false;
    this.stage.children = [...lands];           // not `add`, which would take them out of the world
    for (const node of props.values()) this.stage.children.push(node.obj);
    for (const o of this.stage.children) o.updateMatrixWorld();
    renderer.render(this.stage, camera);
    this.stage.children = [];
    renderer.autoClear = false;
    camera.layers.enable(0);
    renderer.render(this.wood, camera);
    camera.layers.set(LAYER);
    renderer.autoClear = auto;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setClearColor(clear, alpha);
    renderer.setRenderTarget(was);
    snowCover(this.target.depthTexture, this.target.texture, x, z, HALF * 2, p.y + UP, DEEP);
  }
}
