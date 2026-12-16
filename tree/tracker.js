'use strict';
// All image processing takes place inside this worker. Reference coordinates
// are in a portrait 144 x 256 plane, independent of the size of the print or screen.
if (typeof importScripts === 'function') {
  self.window = self;
  importScripts('jsfeat.min.js');
}
const cv = typeof module === 'object' ? require('./jsfeat.min.js') : self.jsfeat;
const gray = (w, h) => new cv.matrix_t(w, h, cv.U8C1_t);
const mat = () => new cv.matrix_t(3, 3, cv.F64_t | cv.C1_t);
const W = 144, H = 256, kernel = new cv.motion_model.homography2d();
const frameCorners = [[0, 0], [W, 0], [W, H], [0, H]];

function project(m, x, y) {
  const a = m.data, d = a[6] * x + a[7] * y + a[8];
  return { x: (a[0] * x + a[1] * y + a[2]) / d, y: (a[3] * x + a[4] * y + a[5]) / d };
}
function contour(m) {
  return frameCorners.map(([x, y]) => project(m, x, y));
}
function plausible(m, w, h) {
  const p = contour(m);
  if (!p.every(t => Number.isFinite(t.x + t.y) && t.x >= -w * 0.36 && t.x <= w * 1.36 && t.y >= -h * 0.36 && t.y <= h * 1.36)) return false;
  const edges = p.map((v, i) => ({ x: p[(i + 1) % 4].x - v.x, y: p[(i + 1) % 4].y - v.y }));
  const lengths = edges.map((v, i) => Math.hypot(v.x, v.y) * (i % 2 ? W / H : 1));
  const min = Math.min(...lengths);
  if (min < 68 || Math.max(...lengths) > min * 1.94) return false;
  return edges.every((a, i) => {
    const b = edges[(i + 1) % 4];
    return a.x * b.y - a.y * b.x > 0.36 * lengths[i] * lengths[(i + 1) % 4];
  });
}
function fit(from, to, tolerance, need, iterations) {
  if (from.length < need) return null;
  const m = mat(), mask = gray(from.length, 1);
  const params = new cv.ransac_params_t(4, tolerance, 0.5, 0.995);
  if (!cv.motion_estimator.ransac(params, kernel, from, to, from.length, m, mask, iterations)) return null;
  const input = [], output = [];
  for (let i = 0; i < from.length; i++) if (mask.data[i]) {
    input.push(from[i]); output.push(to[i]);
  }
  if (input.length < need || !kernel.run(input, output, m, input.length)) return null;
  return m;
}
function scale(src, w) {
  const dst = gray(w, Math.round(w * H / W));
  cv.imgproc.resample(src, dst, dst.cols, dst.rows);
  return dst;
}
const pool = [];
function features(src, limit, angle) {
  const w = src.cols, h = src.rows;
  while (pool.length < Math.ceil(w * h / 4)) pool.push(new cv.keypoint_t());
  const blurred = gray(w, h);
  cv.imgproc.gaussian_blur(src, blurred, 3, 0);
  cv.fast_corners.set_threshold(12);
  const n = cv.fast_corners.detect(blurred, pool, 17);
  const sorted = pool.slice(0, n).sort((a, b) => b.score - a.score);
  const bins = new Uint8Array(120), points = [];
  for (const p of sorted) {
    const b = Math.floor(p.x * 10 / w) + 10 * Math.floor(p.y * 12 / h);
    if (bins[b] >= 6) continue;
    bins[b]++; p.angle = angle; points.push(p);
    if (points.length === limit) break;
  }
  const desc = gray(32, Math.max(1, points.length));
  if (points.length) {
    cv.imgproc.gaussian_blur(src, blurred, 5, 1.6);
    cv.orb.describe(blurred, points, points.length, desc);
  }
  return { points: points.map(({ x, y }) => ({ x: x + 0.5, y: y + 0.5 })), bits: desc.buffer.i32 };
}
function pop(v) {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
function match(train, scan) {
  const a = train.bits, b = scan.bits, hits = [];
  for (let i = 0; i < scan.points.length; i++) {
    let best = 78, second = 90, idx = -1;
    const off = i * 8;
    for (let j = 0; j < a.length; j += 8) {
      let cost = pop(a[j] ^ b[off]) + pop(a[j + 1] ^ b[off + 1]) + pop(a[j + 2] ^ b[off + 2]) + pop(a[j + 3] ^ b[off + 3]);
      if (cost >= second) continue;
      cost += pop(a[j + 4] ^ b[off + 4]) + pop(a[j + 5] ^ b[off + 5]) + pop(a[j + 6] ^ b[off + 6]) + pop(a[j + 7] ^ b[off + 7]);
      if (cost < best) { second = best; best = cost; idx = j / 8; }
      else if (cost < second) second = cost;
    }
    if (idx >= 0 && (best < 43 || best < second * 0.865)) hits.push({ p: train.points[idx], q: scan.points[i], best });
  }
  hits.sort((a, b) => a.best - b.best);
  const good = hits.slice(0, 70);
  return fit(good.map(v => v.p), good.map(v => v.q), 3.8, 8, 500);
}
const shifts = [];
for (let y = -4; y <= 4; y += 2) for (let x = -4; x <= 4; x += 2) shifts.push(y * W + x);
function patches(src) {
  const samples = [];
  for (let y = 11; y < H - 10; y += 15) for (let x = 11; x < W - 10; x += 14) {
    const i = y * W + x;
    const a = shifts.map(k => src.data[i + k]), mean = a.reduce((v, t) => v + t, 0) / a.length;
    const norm = Math.hypot(...a.map(t => t - mean));
    if (norm < 58) continue;
    samples.push({ i, x, y, weights: a.map(t => (t - mean) / norm) });
  }
  return samples;
}
function corr(data, k, weights) {
  let a = 0, b = 0, c = 0;
  for (let j = 0; j < 25; j++) {
    const v = data[k + shifts[j]];
    a += v; b += v * v; c += v * weights[j];
  }
  return c / Math.sqrt(Math.max(240, b - a * a / 25));
}
const fine = (a, b, c) => Math.max(-0.5, Math.min(0.5, 0.5 * (c - a) / Math.max(0.001, 2 * b - a - c)));
function refine(src, m, ref, radius) {
  const map = mat(); map.data.set(m.data);
  const d = map.data;
  for (let i = 0; i < 9; i += 3) d[i + 2] += 0.5 * (d[i] + d[i + 1]);
  for (let i = 0; i < 6; i++) d[i] -= 0.5 * d[6 + i % 3];
  const flat = gray(W, H);
  cv.imgproc.warp_perspective(src, flat, map, 0);
  const a = flat.data, from = [], to = [];
  for (const p of ref) {
    let ox = 0, oy = 0, peak = -1;
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
      const c = corr(a, p.i + x + y * W, p.weights);
      if (c > peak) { peak = c; ox = x; oy = y; }
    }
    if (peak < 0.77) continue;
    const j = p.i + ox + oy * W;
    ox += fine(corr(a, j - 1, p.weights), peak, corr(a, j + 1, p.weights));
    oy += fine(corr(a, j - W, p.weights), peak, corr(a, j + W, p.weights));
    const x = p.x + 0.5, y = p.y + 0.5;
    from.push({ x, y }); to.push(project(m, x + ox, y + oy));
  }
  if (from.length < ref.length * 0.31) return null;
  return fit(from, to, Math.max(1.55, src.cols * 0.0038), Math.max(18, Math.ceil(from.length * 0.56)), 50);
}
function pyramid(w, h) {
  const p = new cv.pyramid_t(3); p.allocate(w, h, cv.U8C1_t); return p;
}
function flow(prev, curr, m, ref) {
  const a = new Float32Array(ref.length * 2), b = new Float32Array(a.length), status = new Uint8Array(ref.length);
  for (let i = 0; i < ref.length; i++) {
    const t = project(m, ref[i].x + 0.5, ref[i].y + 0.5);
    a[2 * i] = t.x - 0.5; a[2 * i + 1] = t.y - 0.5;
  }
  cv.optical_flow_lk.track(prev, curr, a, b, ref.length, 15, 12, status, 0.025, 0.0001);
  const from = [], to = [];
  for (let i = 0; i < ref.length; i++) if (status[i]) {
    from.push({ x: ref[i].x + 0.5, y: ref[i].y + 0.5 }); to.push({ x: b[2 * i] + 0.5, y: b[2 * i + 1] + 0.5 });
  }
  return fit(from, to, 2.5, 16, 50);
}
function makeTracker(art) {
  const ref = patches(scale(art, W)), points = [], descriptors = [];
  for (const w of [84, 102, 124, 150, 182, 222, 270, 328, 398, 484]) {
    const s = scale(art, w), d = features(s, 185, 0);
    for (const p of d.points) points.push({ x: p.x * W / s.cols, y: p.y * H / s.rows });
    descriptors.push(...d.bits.subarray(0, d.points.length * 8));
  }
  const train = { points, bits: Int32Array.from(descriptors) };
  let prev, curr, last = null, attempt = 0;
  return function track(src) {
    const w = src.cols, h = src.rows;
    if (!prev || prev.data[0].cols !== w || prev.data[0].rows !== h) {
      prev = pyramid(w, h); curr = pyramid(w, h); last = null;
    }
    curr.build(src, false);
    let m;
    if (last) {
      m = flow(prev, curr, last, ref);
      if (m && plausible(m, w, h)) m = refine(src, m, ref, 2);
      else m = null;
    }
    if (!m) {
      const angle = [0, -0.28, 0, 0.28][attempt++ % 4];
      m = match(train, features(src, 340, angle));
      if (m && plausible(m, w, h)) {
        m = refine(src, m, ref, 5);
        if (m && plausible(m, w, h)) m = refine(src, m, ref, 2);
      } else m = null;
    }
    if (!m || !plausible(m, w, h)) { last = null; return null; }
    last = m; attempt = 0; [prev, curr] = [curr, prev];
    return contour(m).map(p => [p.x / w, p.y / h]);
  };
}
if (typeof module === 'object') module.exports = { makeTracker, gray };
else {
  let track;
  self.onmessage = ({ data }) => {
    const { width, height, buffer, type, id } = data;
    const src = gray(width, height);
    cv.imgproc.grayscale(new Uint8Array(buffer), width, height, src);
    if (type === 'init') { track = makeTracker(src); self.postMessage({ ready: true }); }
    else self.postMessage({ id, quad: track(src) });
  };
}
