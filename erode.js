/* ============================================================
   ERODE — water and gravity, run over the raw noise field.

   Noise alone makes hills. It never makes landforms, because the
   shapes it produces have no history: no water has run down them,
   nothing has fallen off them. Every valley is round, every ridge
   is a smooth arc, and that is why procedural terrain reads as
   procedural however it is shaded.

   This drops a few hundred thousand droplets on the field and lets
   them behave: pick up sediment where they run fast over steep
   ground, drop it where they slow down or pool. The result cuts
   real channels, branches them into dendritic networks, fans
   sediment where the channels flatten out, and sharpens the ridges
   between. A field is N cells across and as many down as its length
   makes it. A thermal pass then topples anything steeper than rock
   will stand at, which is where scree slopes come from.
   ============================================================ */

/* Bilinear sample plus the gradient at the same point. Erosion needs
   both at sub-cell precision or the channels follow the grid. */
function sampleGrad(h, N, H, px, pz) {
  const x = Math.min(N - 2, Math.max(0, px));
  const z = Math.min(H - 2, Math.max(0, pz));
  const i = x | 0, j = z | 0;
  const fx = x - i, fz = z - j;
  const k = j * N + i;
  const h00 = h[k], h10 = h[k + 1], h01 = h[k + N], h11 = h[k + N + 1];
  return {
    height: h00 * (1 - fx) * (1 - fz) + h10 * fx * (1 - fz) + h01 * (1 - fx) * fz + h11 * fx * fz,
    gx: (h10 - h00) * (1 - fz) + (h11 - h01) * fz,
    gz: (h01 - h00) * (1 - fx) + (h11 - h10) * fx,
    i, j, fx, fz,
  };
}

/** Spread a sediment change over the four cells a droplet sits between. */
function deposit(h, N, s, amount) {
  const k = s.j * N + s.i;
  h[k] += amount * (1 - s.fx) * (1 - s.fz);
  h[k + 1] += amount * s.fx * (1 - s.fz);
  h[k + N] += amount * (1 - s.fx) * s.fz;
  h[k + N + 1] += amount * s.fx * s.fz;
}

/* The brush spreads erosion over a small disc rather than a single
   cell. Without it every droplet digs a one-texel slot and the field
   turns to noise instead of to channels. */
function makeBrush(radius) {
  const offs = [], wts = [];
  let total = 0;
  const r = Math.ceil(radius);
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dz);
      if (d > radius) continue;
      const w = 1 - d / radius;
      offs.push(dx, dz);
      wts.push(w);
      total += w;
    }
  }
  for (let i = 0; i < wts.length; i++) wts[i] /= total;
  return { offs, wts, n: wts.length };
}

export function hydraulic(h, N, opts = {}) {
  const {
    droplets = 160000,
    lifetime = 44,
    inertia = 0.055,
    capacityFactor = 3.4,
    minSlope = 0.012,
    erodeRate = 0.32,
    depositRate = 0.26,
    evaporation = 0.022,
    gravity = 5.0,
    radius = 3.2,
    rand = Math.random,
    sea = -Infinity,          // rain that falls in the sea does no work, so it falls again
  } = opts;

  const brush = makeBrush(radius), H = h.length / N;

  for (let d = 0; d < droplets; d++) {
    let px, pz, tries = 0;
    do {
      px = rand() * (N - 3) + 1; pz = rand() * (H - 3) + 1;
    } while (h[(pz | 0) * N + (px | 0)] < sea && ++tries < 40);
    let dx = 0, dz = 0;
    let speed = 1, water = 1, sediment = 0;

    for (let life = 0; life < lifetime; life++) {
      const s = sampleGrad(h, N, H, px, pz);
      // steer: keep some of the old heading, take the rest from the slope
      dx = dx * inertia - s.gx * (1 - inertia);
      dz = dz * inertia - s.gz * (1 - inertia);
      const len = Math.hypot(dx, dz);
      if (len < 1e-6) break;
      dx /= len; dz /= len;
      const nx = px + dx, nz = pz + dz;
      if (nx < 1 || nx >= N - 2 || nz < 1 || nz >= H - 2) break;

      const ns = sampleGrad(h, N, H, nx, nz);
      const dh = ns.height - s.height;

      // how much this droplet can hold at its current speed and volume
      const capacity = Math.max(-dh, minSlope) * speed * water * capacityFactor;

      if (dh > 0 || sediment > capacity) {
        // uphill, or overloaded: drop sediment here. Running uphill means
        // the droplet is filling a pit, so it drops only enough to level it
        const drop = dh > 0 ? Math.min(dh, sediment) : (sediment - capacity) * depositRate;
        sediment -= drop;
        deposit(h, N, s, drop);
      } else {
        // cutting: never take more than the step down, or the channel
        // outruns the water and leaves a trench
        const take = Math.min((capacity - sediment) * erodeRate, -dh);
        let got = 0;
        const base = s.j * N + s.i;
        for (let b = 0; b < brush.n; b++) {
          const ox = brush.offs[b * 2], oz = brush.offs[b * 2 + 1];
          const ii = s.i + ox, jj = s.j + oz;
          if (ii < 0 || jj < 0 || ii >= N || jj >= H) continue;
          const k = base + oz * N + ox;
          const w = take * brush.wts[b];
          const amt = Math.min(h[k], w);
          h[k] -= amt;
          got += amt;
        }
        sediment += got;
      }

      speed = Math.sqrt(Math.max(0, speed * speed + -dh * gravity));
      water *= (1 - evaporation);
      if (water < 0.01) break;
      px = nx; pz = nz;
    }
  }
}

/* Gravity on its own. Anything steeper than rock will hold slides down
   and piles at the bottom, which is what puts scree under a cliff and
   gives mountains their straight-edged flanks. */
export function thermal(h, N, { iterations = 22, talus = 0.62, rate = 0.42, cell = 1 } = {}) {
  const maxDrop = talus * cell, H = h.length / N;
  const next = new Float32Array(h.length);
  for (let it = 0; it < iterations; it++) {
    next.set(h);
    for (let j = 1; j < H - 1; j++) {
      for (let i = 1; i < N - 1; i++) {
        const k = j * N + i;
        const c = h[k];
        let total = 0;
        let d0 = 0, d1 = 0, d2 = 0, d3 = 0;
        const n0 = c - h[k - 1], n1 = c - h[k + 1], n2 = c - h[k - N], n3 = c - h[k + N];
        if (n0 > maxDrop) { d0 = n0 - maxDrop; total += d0; }
        if (n1 > maxDrop) { d1 = n1 - maxDrop; total += d1; }
        if (n2 > maxDrop) { d2 = n2 - maxDrop; total += d2; }
        if (n3 > maxDrop) { d3 = n3 - maxDrop; total += d3; }
        if (total <= 0) continue;
        const move = total * 0.5 * rate;
        next[k] -= move;
        if (d0 > 0) next[k - 1] += move * (d0 / total);
        if (d1 > 0) next[k + 1] += move * (d1 / total);
        if (d2 > 0) next[k - N] += move * (d2 / total);
        if (d3 > 0) next[k + N] += move * (d3 / total);
      }
    }
    h.set(next);
  }
}

/* How much water passes through each cell, accumulated downhill. The
   terrain shader uses it to darken and green the valley floors, which
   is what makes a river bed read as a river bed. */
export function flowMap(h, N) {
  // Flow only needs to be accurate enough to colour a valley floor, so it
  // runs on a half-resolution copy: sorting a million cells by height costs
  // more than the whole erosion pass does.
  const H = h.length / N, M = N >> 1, L = H >> 1;
  const coarse = new Float32Array(M * L);
  for (let j = 0; j < L; j++) {
    for (let i = 0; i < M; i++) {
      const k = (j * 2) * N + i * 2;
      coarse[j * M + i] = (h[k] + h[k + 1] + h[k + N] + h[k + N + 1]) * 0.25;
    }
  }

  const flow = new Float32Array(M * L).fill(1);
  const idx = new Int32Array(M * L);
  for (let i = 0; i < idx.length; i++) idx[i] = i;
  // bucket by height instead of comparing: 2048 buckets is plenty to get
  // the downhill ordering right, and it is a single linear pass
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < coarse.length; i++) {
    if (coarse[i] < lo) lo = coarse[i];
    if (coarse[i] > hi) hi = coarse[i];
  }
  const B = 2048, span = Math.max(1e-6, hi - lo);
  const counts = new Int32Array(B + 1);
  const bucket = new Int32Array(coarse.length);
  for (let i = 0; i < coarse.length; i++) {
    // highest first
    const b = Math.min(B - 1, ((hi - coarse[i]) / span * (B - 1)) | 0);
    bucket[i] = b;
    counts[b]++;
  }
  let run = 0;
  for (let b = 0; b < B; b++) { const c = counts[b]; counts[b] = run; run += c; }
  for (let i = 0; i < coarse.length; i++) idx[counts[bucket[i]]++] = i;

  /* Each cell shares its water among all the lower neighbours, the steeper
     the more. Handing all of it to one of four could only ever draw lines
     along the grid, and ruled dark stripes straight down every hill. */
  const near = [-1, 1, -M, M, -M - 1, -M + 1, M - 1, M + 1], share = new Float64Array(8);
  for (let n = 0; n < idx.length; n++) {
    const k = idx[n];
    const j = (k / M) | 0, i = k - j * M;
    if (i < 1 || j < 1 || i >= M - 1 || j >= L - 1) continue;
    let all = 0;
    for (let q = 0; q < 8; q++) {
      const d = (coarse[k] - coarse[k + near[q]]) * (q < 4 ? 1 : Math.SQRT1_2);
      all += share[q] = d > 0 ? d * d * d : 0;
    }
    if (all > 0) for (let q = 0; q < 8; q++) flow[k + near[q]] += flow[k] * share[q] / all;
  }

  // back up to the full grid so callers can sample it like the height field
  // smoothly, or a stream comes back as a flight of eight-metre steps
  const out = new Float32Array(N * H);
  for (let j = 0; j < H; j++) {
    const y = Math.max(0, Math.min(L - 1.001, j / 2 - 0.25)), sj = y | 0, fy = y - sj;
    for (let i = 0; i < N; i++) {
      const x = Math.max(0, Math.min(M - 1.001, i / 2 - 0.25)), si = x | 0, fx = x - si, k = sj * M + si;
      out[j * N + i] = (flow[k] * (1 - fx) + flow[k + 1] * fx) * (1 - fy)
        + (flow[k + M] * (1 - fx) + flow[k + M + 1] * fx) * fy;
    }
  }
  return out;
}

