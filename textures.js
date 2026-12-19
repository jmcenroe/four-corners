/* ============================================================
   TEXTURES — drawn at load, never downloaded.

   Nothing can be fetched here, so every map is generated into a
   canvas at startup: value noise summed over octaves for the height,
   a Sobel pass over that for the normal, and a palette lookup for the
   albedo. Each is tileable, because the noise lattice wraps.

   This is the cheapest realism there is. Surface detail that would
   otherwise have to be geometry — pebbles, soil grain, the bedding in
   a cliff face — becomes a normal map sampled per fragment, which
   costs a texture read instead of a few thousand triangles.
   ============================================================ */

import { ROAD } from './world.js';

const THREE = window.THREE;

/* The road as shader uniforms: padded to a fixed length so the loop can
   be unrolled. */
const ROAD_UNIFORM = (() => {
  const pts = ROAD.slice(0, 8).map(([x, z]) => new THREE.Vector2(x, z));
  while (pts.length < 8) pts.push(pts[pts.length - 1].clone());
  return pts;
})();

/* Tileable value noise: the lattice wraps at `period`, so the texture
   can repeat forever without a visible seam. */
function makeNoise(seed) {
  const P = new Uint8Array(512);
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 256; i++) P[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const t = P[i]; P[i] = P[j]; P[j] = t;
  }
  for (let i = 0; i < 256; i++) P[256 + i] = P[i];

  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const hash = (x, y) => P[(P[x & 255] + y) & 255] / 255;

  return (x, y, period) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % period) + period) % period;
    const y0 = ((yi % period) + period) % period;
    const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    const u = fade(xf), v = fade(yf);
    const a = hash(x0, y0), b = hash(x1, y0), c = hash(x0, y1), d = hash(x1, y1);
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
  };
}

/** Sum octaves of the wrapping noise into a height field. */
function heightField(size, seed, { octaves = 5, base = 4, gain = 0.5, warp = 0 } = {}) {
  const n = makeNoise(seed);
  const n2 = makeNoise(seed ^ 0x9e37);
  const out = new Float32Array(size * size);
  let min = Infinity, max = -Infinity;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let amp = 1, freq = base, sum = 0, norm = 0;
      let sx = x / size, sy = y / size;
      if (warp > 0) {
        // domain warp breaks the grid feel that straight fBm has
        sx += (n2(x / size * base, y / size * base, base) - 0.5) * warp;
        sy += (n2(y / size * base + 7.3, x / size * base - 3.1, base) - 0.5) * warp;
      }
      for (let o = 0; o < octaves; o++) {
        sum += amp * n(sx * freq, sy * freq, freq);
        norm += amp;
        amp *= gain;
        freq *= 2;
      }
      const v = sum / norm;
      out[y * size + x] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const span = Math.max(1e-6, max - min);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - min) / span;
  return out;
}

/** Sobel the height field into a tangent-space normal map. */
function normalFromHeight(h, size, strength) {
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => h[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      // the normal of a height field is (-dx, -dy, 1), normalised
      const len = Math.hypot(dx, dy, 1);
      const k = (y * size + x) * 4;
      data[k] = ((-dx / len) * 0.5 + 0.5) * 255;
      data[k + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      data[k + 3] = 255;
    }
  }
  return data;
}

function dataTexture(bytes, size, srgb) {
  const t = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb && 'colorSpace' in t) t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/* ---- the surfaces themselves ---- */

function soil(size) {
  // two scales of lump: coarse clods, fine grit over the top
  const coarse = heightField(size, 0x51a7, { octaves: 4, base: 5, gain: 0.55, warp: 0.25 });
  const grit = heightField(size, 0x2bf1, { octaves: 3, base: 26, gain: 0.5 });
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = coarse[i] * 0.72 + grit[i] * 0.28;

  const alb = new Uint8Array(size * size * 4);
  for (let i = 0; i < h.length; i++) {
    const v = h[i];
    // dark damp earth in the hollows, dry pale crumb on the high points
    const t = Math.min(1, Math.max(0, (v - 0.25) / 0.6));
    const r = 74 + t * 96, g = 68 + t * 86, b = 54 + t * 62;
    const k = i * 4;
    alb[k] = r; alb[k + 1] = g; alb[k + 2] = b; alb[k + 3] = 255;
  }
  return { albedo: dataTexture(alb, size, true), normal: dataTexture(normalFromHeight(h, size, 2.6), size) };
}

function stone(size) {
  // bedding planes, then fracture across them
  const bed = new Float32Array(size * size);
  const n = makeNoise(0x7c31);
  const rough = heightField(size, 0x3f12, { octaves: 5, base: 7, gain: 0.52, warp: 0.4 });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wob = n(x / size * 3, y / size * 3, 3) * 0.22;
      const band = Math.sin((y / size + wob) * Math.PI * 2 * 7);
      bed[y * size + x] = rough[y * size + x] * 0.7 + (band * 0.5 + 0.5) * 0.3;
    }
  }
  const alb = new Uint8Array(size * size * 4);
  for (let i = 0; i < bed.length; i++) {
    const v = bed[i];
    const t = Math.min(1, Math.max(0, (v - 0.2) / 0.65));
    const g0 = 86 + t * 92;
    const k = i * 4;
    alb[k] = g0 * 1.04; alb[k + 1] = g0; alb[k + 2] = g0 * 0.93; alb[k + 3] = 255;
  }
  return { albedo: dataTexture(alb, size, true), normal: dataTexture(normalFromHeight(bed, size, 3.4), size) };
}

function sward(size) {
  // the ground between the blades: moss, thatch, bare patches
  const clump = heightField(size, 0x9e3b, { octaves: 4, base: 9, gain: 0.5, warp: 0.5 });
  const fine = heightField(size, 0x1d4e, { octaves: 3, base: 34, gain: 0.5 });
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = clump[i] * 0.66 + fine[i] * 0.34;

  const alb = new Uint8Array(size * size * 4);
  for (let i = 0; i < h.length; i++) {
    const v = h[i];
    const dry = Math.min(1, Math.max(0, (v - 0.56) / 0.4));
    const deep = Math.min(1, Math.max(0, (0.4 - v) / 0.34));
    let r = 92, g = 118, b = 58;
    r += dry * 74; g += dry * 54; b += dry * 34;          // straw
    r -= deep * 36; g -= deep * 30; b -= deep * 16;        // shadowed moss
    const k = i * 4;
    alb[k] = r; alb[k + 1] = g; alb[k + 2] = b; alb[k + 3] = 255;
  }
  return { albedo: dataTexture(alb, size, true), normal: dataTexture(normalFromHeight(h, size, 2.0), size) };
}

function cliffRock(size) {
  /* Mountain rock is nothing like a kerbstone: big fracture planes
     metres across, a coarse joint pattern, and lichen in the shade.
     Giving cliffs their own map is what stops every grey surface in
     the world reading as the same material. */
  const mass = heightField(size, 0x5c17, { octaves: 5, base: 3, gain: 0.58, warp: 0.55 });
  const fract = heightField(size, 0x8e22, { octaves: 3, base: 11, gain: 0.46, warp: 0.7 });
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) {
    // ridged fracture: sharp creases rather than rolling bumps
    const r = 1 - Math.abs(fract[i] * 2 - 1);
    h[i] = mass[i] * 0.62 + r * r * 0.38;
  }

  const lich = heightField(size, 0x2a93, { octaves: 3, base: 16, gain: 0.5, warp: 0.4 });
  const alb = new Uint8Array(size * size * 4);
  for (let i = 0; i < h.length; i++) {
    const v = h[i];
    const t0 = Math.min(1, Math.max(0, (v - 0.18) / 0.7));
    let r = 72 + t0 * 96, g = 70 + t0 * 92, b = 68 + t0 * 86;
    // lichen only where the rock is not freshly broken
    const m = Math.max(0, lich[i] - 0.58) * (1 - t0 * 0.6) * 1.9;
    r -= m * 26; g += m * 16; b -= m * 22;
    const k = i * 4;
    alb[k] = r; alb[k + 1] = g; alb[k + 2] = b; alb[k + 3] = 255;
  }
  return { albedo: dataTexture(alb, size, true), normal: dataTexture(normalFromHeight(h, size, 4.2), size) };
}

let CACHE = null;

/** Build every map once. Takes a few hundred milliseconds at 256px. */
export function buildTextures(size = 256) {
  if (CACHE) return CACHE;
  CACHE = { soil: soil(size), stone: stone(size), sward: sward(size), cliff: cliffRock(size) };
  return CACHE;
}

export function textures() { return CACHE; }

/* ============================================================
   Triplanar application

   The terrain has no UVs worth speaking of and a cliff face would
   smear anything projected straight down, so the maps are sampled
   three times — once down each world axis — and blended by the
   surface normal. Flat ground takes the Y projection, a vertical face
   takes X or Z, and the join between them is a smooth crossfade.
   ============================================================ */
export function triplanar(mat, kind) {
  const tex = buildTextures();
  const ground = kind === 'ground';
  // the ground blends turf into cliff rock by slope; a boulder or a
  // built prop is close-grained stone at its own scale
  const near = ground ? tex.sward : tex.stone;
  const cliff = ground ? tex.cliff : tex.stone;
  const soilT = tex.soil;

  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    if (prev) prev(s);
      s.uniforms.uNearAlb = { value: near.albedo };
      s.uniforms.uNearNrm = { value: near.normal };
      s.uniforms.uCliffAlb = { value: cliff.albedo };
      s.uniforms.uCliffNrm = { value: cliff.normal };
      s.uniforms.uSoilAlb = { value: soilT.albedo };
      s.uniforms.uPaveAlb = { value: tex.stone.albedo };
      s.uniforms.uPaveNrm = { value: tex.stone.normal };
      s.uniforms.uScale = { value: ground ? 0.42 : 1.6 };
      s.uniforms.uRoad = { value: ROAD_UNIFORM };
      s.uniforms.uRoadN = { value: ROAD_UNIFORM.length - 1 };
      s.uniforms.uRoadOn = { value: ground ? 1.0 : 0.0 };
      s.uniforms.uTexAmt = { value: ground ? 0.78 : 0.62 };

      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          varying vec3 vTriPos; varying vec3 vTriNrm;`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
          vTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vTriNrm = normalize(mat3(modelMatrix) * objectNormal);`);

      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vTriPos; varying vec3 vTriNrm;
          uniform sampler2D uNearAlb, uNearNrm, uCliffAlb, uCliffNrm, uSoilAlb, uPaveAlb, uPaveNrm;
          uniform float uScale, uTexAmt, uRoadOn;
          uniform vec2 uRoad[8];
          uniform int uRoadN;

          /* Distance to the one built road. Four segments is nothing to
             evaluate per fragment, and it is exact — no mask texture and
             no guessing from the colour, which previously paved every
             grey rock in the world. */
          float roadDistance(vec2 p) {
            float best = 1e9;
            for (int i = 0; i < 7; i++) {
              if (i >= uRoadN) break;
              vec2 a = uRoad[i], b = uRoad[i + 1];
              vec2 ab = b - a;
              float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
              best = min(best, distance(p, a + ab * t));
            }
            return best;
          }

          vec3 triSample(sampler2D t, vec3 p, vec3 w) {
            return texture2D(t, p.yz).rgb * w.x
                 + texture2D(t, p.xz).rgb * w.y
                 + texture2D(t, p.xy).rgb * w.z;
          }

          float phash(vec2 c) {
            return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
          }

          /* Setts: a course of stones, every other course offset, each one
             its own size and shade, with a mortar joint between. Returns
             the stone's tint in rgb and how close this fragment is to a
             joint in a. Without this a road is a flat grey stripe. */
          vec4 paving(vec2 world) {
            vec2 cell = vec2(0.40, 0.28);
            float row = floor(world.y / cell.y);
            float stagger = mod(row, 2.0) * 0.5;
            vec2 id = vec2(floor(world.x / cell.x + stagger), row);
            vec2 f = vec2(fract(world.x / cell.x + stagger), fract(world.y / cell.y));

            // each stone is cut a little differently
            float jx = (phash(id) - 0.5) * 0.16;
            float jy = (phash(id + 7.3) - 0.5) * 0.16;
            vec2 d = abs(f - 0.5 - vec2(jx, jy));
            float edge = max(d.x, d.y * (cell.x / cell.y));
            float joint = smoothstep(0.30, 0.46, edge);

            float shade = 0.80 + phash(id + 3.1) * 0.34;
            vec3 tint = vec3(0.98, 0.97, 0.94) * shade;
            return vec4(tint, joint);
          }`)
        // albedo: ground cover on the flats, bare rock on anything steep
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            vec3 n = normalize(vTriNrm);
            vec3 w = pow(abs(n), vec3(4.0));
            w /= (w.x + w.y + w.z);
            vec3 p = vTriPos * uScale;
            vec3 flat3 = triSample(uNearAlb, p, w);
            vec3 steep = triSample(uCliffAlb, p * 0.7, w);
            vec3 grit = triSample(uSoilAlb, p * 2.6, w);
            float rock = smoothstep(0.78, 0.42, n.y);
            /* A grey vertex colour means something was built here — the
               road — so it takes the stone map rather than the sward,
               otherwise paving reads as bare earth. */
            float paved = uRoadOn * (1.0 - smoothstep(3.0, 5.2, roadDistance(vTriPos.xz)));
            vec3 surf = mix(mix(flat3, grit, 0.22), steep, rock);
            if (paved > 0.01) {
              vec4 pv = paving(vTriPos.xz);
              /* The setts are cut from quarried stone, not from the turf
                 they were laid over — sample the paving map rather than
                 tinting whatever the ground happened to be. */
              vec3 quarried = triSample(uPaveAlb, p * 1.9, w);
              vec3 sett = quarried * pv.rgb;
              sett = mix(sett, quarried * 0.55, pv.a * 0.75);
              surf = mix(surf, sett, paved);
            }
            // the generated maps carry the detail; the vertex colour still
            // carries the biome, so modulate rather than replace
            vec3 lum = vec3(dot(surf, vec3(0.299, 0.587, 0.114)));
            diffuseColor.rgb *= mix(vec3(1.0), surf / max(lum.r, 0.08) * (0.55 + lum.r * 0.9), uTexAmt);
          }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            vec3 gn = normalize(vTriNrm);
            vec3 w = pow(abs(gn), vec3(4.0));
            w /= (w.x + w.y + w.z);
            vec3 p = vTriPos * uScale;
            vec3 nf = triSample(uNearNrm, p, w) * 2.0 - 1.0;
            vec3 nc = triSample(uCliffNrm, p * 0.7, w) * 2.0 - 1.0;
            float rock = smoothstep(0.78, 0.42, gn.y);
            vec3 bump = mix(nf, nc, rock);
            {
              float pav = uRoadOn * (1.0 - smoothstep(3.0, 5.2, roadDistance(vTriPos.xz)));
              if (pav > 0.01) {
                vec4 pv = paving(vTriPos.xz);
                bump = mix(bump, triSample(uPaveNrm, p * 1.9, w) * 2.0 - 1.0, pav * 0.6);
                // tilt each sett slightly, and cut the joint in
                vec2 g2 = vec2(dFdx(pv.a), dFdy(pv.a)) * 9.0;
                bump = mix(bump, vec3(g2.x, g2.y, 1.0), pav * 0.55);
              }
            }
            // whiteout blend: perturb the shading normal, keep it unit length
            normal = normalize(normal + vec3(bump.x, bump.y, 0.0) * 0.85);
          }`);
  };
  // three's default implementation reads `this.onBeforeCompile`, so the
  // previous key has to be called bound to the material, not detached
  const key = mat.customProgramCacheKey;
  mat.customProgramCacheKey = () => 'tri' + kind + (key ? key.call(mat) : '');
  return mat;
}
