/**
 * startracker.js: a photo of stars in, the camera's attitude out.
 *
 *   1. findStars    what stands out from the sky around it, and exactly where
 *   2. guess        say two dots are these two catalogue stars. Two directions fix
 *                   an attitude, so check it: do the other dots land on stars too?
 *   3. fit          least squares over every matched star: the attitude, the focal
 *                   length, and how much the lens bows straight lines
 *
 * The answer is a [Q] from J2000 to the camera (x right, y down, z out of the
 * lens), the same kind of matrix as every other attitude on the site.
 */
import { aberrate, cross, dot, earthVelocity, rayOf, unit } from "./frames.js";
import { orthonormalize } from "./attitude.js";

const RAD = Math.PI / 180;

/* ---------- 1. find the stars ---------- */

/**
 * Spots of light in a grey picture (numbers from 0 to 255, row by row).
 * The sky's own brightness and noise are measured in small tiles, so a street
 * light's glow or a dark tree doesn't fool it. A spot's place is its centre of
 * light, which is finer than one pixel.
 */
export function findStars(grey, w, h, { sigma = 6, max = 400 } = {}) {
  // smooth a little: a star covers a few pixels, noise only one
  const s = new Float32Array(w * h), t = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) t[o + x] = (grey[o + (x ? x - 1 : 0)] + 2 * grey[o + x] + grey[o + (x < w - 1 ? x + 1 : x)]) / 4;
  }
  for (let y = 0; y < h; y++) {
    const o = y * w, up = (y ? y - 1 : 0) * w, dn = (y < h - 1 ? y + 1 : y) * w;
    for (let x = 0; x < w; x++) s[o + x] = (t[up + x] + 2 * t[o + x] + t[dn + x]) / 4;
  }

  // the sky in tiles: the middle brightness, and how much it jitters
  const tile = Math.max(12, Math.round(Math.max(w, h) / 48)), tw = Math.ceil(w / tile), th = Math.ceil(h / tile);
  const sky = new Float32Array(tw * th), jitter = new Float32Array(tw * th), buf = new Float32Array(400);
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    const x0 = i * tile, y0 = j * tile, x1 = Math.min(w, x0 + tile), y1 = Math.min(h, y0 + tile);
    const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 380)));
    let k = 0;
    for (let y = y0; y < y1; y += step) for (let x = x0; x < x1 && k < 400; x += step) buf[k++] = s[y * w + x];
    const part = buf.subarray(0, k).sort(), mid = part[k >> 1];
    // the darker half only: stars brighten the other one
    sky[j * tw + i] = mid; jitter[j * tw + i] = Math.max(0, (mid - part[Math.floor(k * 0.16)]));
  }
  const noise = Float32Array.from(jitter).sort()[jitter.length >> 1];
  const floor = Math.max(0.4, noise * 0.6);
  const skyAt = (x, y) => { // between tile centres, blend
    const fx = Math.min(tw - 1, Math.max(0, x / tile - 0.5)), fy = Math.min(th - 1, Math.max(0, y / tile - 0.5));
    const i = Math.min(tw - 1, fx | 0), j = Math.min(th - 1, fy | 0), i1 = Math.min(tw - 1, i + 1), j1 = Math.min(th - 1, j + 1), a = fx - i, b = fy - j;
    const mix = (m) => (m[j * tw + i] * (1 - a) + m[j * tw + i1] * a) * (1 - b) + (m[j1 * tw + i] * (1 - a) + m[j1 * tw + i1] * a) * b;
    return [mix(sky), Math.max(floor, mix(jitter))];
  };

  // every pixel above the threshold, joined to its neighbours
  const over = new Float32Array(w * h);
  for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 4) {
    const [b, n] = skyAt(i + 2, j + 2), cut = b + sigma * n;
    for (let y = j; y < Math.min(h, j + 4); y++) for (let x = i; x < Math.min(w, i + 4); x++) { const v = s[y * w + x]; if (v > cut) over[y * w + x] = v - b; }
  }
  const found = [], stack = new Int32Array(w * h), biggest = w * h * 0.004;
  for (let p0 = 0; p0 < w * h; p0++) {
    if (!(over[p0] > 0)) continue;
    let n = 0, top = 0, f = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, peak = 0, edge = false;
    const ox = p0 % w, oy = (p0 / w) | 0;
    stack[top++] = p0;
    let val = over[p0]; over[p0] = -val; // negative means already counted
    while (top) {
      const p = stack[--top], x = p % w, y = (p / w) | 0, v = -over[p], dx = x - ox, dy = y - oy;
      n++; f += v; sx += v * dx; sy += v * dy; sxx += v * dx * dx; syy += v * dy * dy; sxy += v * dx * dy;
      if (v > peak) peak = v;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) {
        const q = yy * w + xx; val = over[q];
        if (val > 0) { over[q] = -val; stack[top++] = q; }
      }
    }
    if (n < 3 || n > biggest) continue;
    const mx = sx / f, my = sy / f, a = sxx / f - mx * mx, d = syy / f - my * my, c = sxy / f - mx * my;
    const m = (a + d) / 2, r = Math.hypot((a - d) / 2, c), long = Math.sqrt(m + r), wide = Math.sqrt(Math.max(0.02, m - r));
    // a real spot fills its own ellipse; leaves, roofs and clouds don't
    if (n < 2.2 * Math.PI * long * wide) continue;
    found.push({ x: ox + mx + 0.5, y: oy + my + 0.5, flux: f, peak, area: n, long, wide, tilt: Math.atan2(2 * c, a - d) / 2, edge });
  }
  // brightest first, but anything far bigger than the usual spot (a lamp, the Moon) goes to the back
  found.sort((p, q) => q.flux - p.flux);
  const usual = median(found.slice(0, 40).map((p) => p.area)) * 9 + 30;
  const big = found.filter((p) => p.area > usual).slice(0, 30), rest = found.filter((p) => p.area <= usual);
  return { spots: [...rest.slice(0, max), ...big], count: found.length, sky: Float32Array.from(sky).sort()[sky.length >> 1], noise };
}

/**
 * The catalogue as a moving camera sees it on that date. The Earth's own speed
 * shifts every star by up to 20.5 arcseconds, towards where we're heading.
 */
export function asSeen(stars, ms) {
  const wind = earthVelocity(ms), v = new Float64Array(stars.v.length);
  for (let i = 0; i < stars.n; i++) v.set(aberrate([stars.v[3 * i], stars.v[3 * i + 1], stars.v[3 * i + 2]], wind), 3 * i);
  return { ...stars, v };
}

/* ---------- a quick "is there a star here?" ---------- */

/** Stars sorted into tiles on the six faces of a cube. One tile holds every star within `tol` of it. */
function sphereMap(v, n, tol) {
  const m = Math.max(4, Math.min(220, Math.floor(1.2 / tol))), cells = 6 * m * m;
  const count = new Int32Array(cells + 1), each = (visit) => {
    for (let i = 0; i < n; i++) for (let face = 0; face < 6; face++) {
      const a = face >> 1, sgn = face & 1 ? -1 : 1, z = sgn * v[3 * i + a];
      if (z < 0.4) continue;
      const x = v[3 * i + ((a + 1) % 3)] / z, y = v[3 * i + ((a + 2) % 3)] / z, r = tol * (1 + x * x + y * y) * 1.02;
      if (Math.abs(x) > 1 + r || Math.abs(y) > 1 + r) continue;
      const c = (u) => Math.max(0, Math.min(m - 1, Math.floor(((u + 1) / 2) * m)));
      for (let q = c(y - r); q <= c(y + r); q++) for (let p = c(x - r); p <= c(x + r); p++) visit(face * m * m + q * m + p, i);
    }
  };
  each((cell) => { count[cell + 1]++; });
  for (let i = 0; i < cells; i++) count[i + 1] += count[i];
  const items = new Int32Array(count[cells]), at = count.slice();
  each((cell, i) => { items[at[cell]++] = i; });
  const limit = Math.cos(tol);
  return (x, y, z) => {
    const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    let face, u, w;
    if (ax >= ay && ax >= az) { face = x > 0 ? 0 : 1; u = y / ax; w = z / ax; }
    else if (ay >= az) { face = y > 0 ? 2 : 3; u = z / ay; w = x / ay; }
    else { face = z > 0 ? 4 : 5; u = x / az; w = y / az; }
    const cell = face * m * m + Math.min(m - 1, ((w + 1) / 2 * m) | 0) * m + Math.min(m - 1, ((u + 1) / 2 * m) | 0);
    let best = -1, most = limit;
    for (let k = count[cell]; k < count[cell + 1]; k++) { const i = items[k], c = x * v[3 * i] + y * v[3 * i + 1] + z * v[3 * i + 2]; if (c > most) { most = c; best = i; } }
    return best;
  };
}

/* ---------- 2. guess two, check the rest ---------- */

/** Pairs of catalogue stars up to `far` apart, sorted by how far apart they are. */
function pairsOf(v, n, far) {
  const cosFar = Math.cos(far), a = [], b = [], s = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const c = v[3 * i] * v[3 * j] + v[3 * i + 1] * v[3 * j + 1] + v[3 * i + 2] * v[3 * j + 2];
    if (c > cosFar && c < 0.99999) { a.push(i); b.push(j); s.push(Math.acos(c)); }
  }
  const order = Uint32Array.from(s.keys()).sort((p, q) => s[p] - s[q]);
  return { far, a: Int32Array.from(order, (k) => a[k]), b: Int32Array.from(order, (k) => b[k]), s: Float64Array.from(order, (k) => s[k]) };
}
const firstAt = (s, x) => { let lo = 0, hi = s.length; while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < x) lo = m + 1; else hi = m; } return lo; };

/** The three directions two stars define: halfway between them, square to both, and square to those. */
function triad(a, b) {
  const m = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), n = unit(cross(a, b));
  return [m, n, cross(n, m)];
}

/**
 * Try one focal length. Returns the most convincing guesses: attitudes that put
 * many of the picture's brightest spots on catalogue stars.
 */
function guessAt(f, spots, w, h, cat, keep, [from, to]) {
  const cx = w / 2, cy = h / 2, half = Math.atan(Math.hypot(cx, cy) / f), field = (4 * Math.atan(w / (2 * f)) * Math.atan(h / (2 * f))) / (4 * Math.PI) * 1.15;
  // how deep to look: about 26 catalogue stars per picture to guess with, twice that to check with.
  // In steps of a quarter, so that neighbouring lenses share one list of pairs
  const nPair = Math.min(cat.n, Math.round(60 * 1.25 ** Math.max(0, Math.round(Math.log(26 / field / 60) / Math.log(1.25))))), nCheck = Math.min(cat.n, nPair * 2);
  const tol = Math.max(0.018 * half, 4 / f), far = Math.min(1.9, 2 * half * 1.03);
  let pairs = cat.pairs.get(nPair);
  if (!pairs || pairs.far < far) cat.pairs.set(nPair, pairs = pairsOf(cat.v, nPair, Math.min(1.9, far * 1.1)));
  const check = sphereMap(cat.v, nCheck, tol);
  const many = Math.min(24, spots.length), rays = spots.slice(0, many).map((p) => unit([p.x - cx, p.y - cy, f]));
  const chance = Math.min(0.5, (nCheck * (1 - Math.cos(tol))) / 2);
  let tried = 0;
  for (let j = from; j < Math.min(to, many); j++) for (let i = 0; i < j; i++) { // pairs of the brightest spots
    const sep = Math.acos(Math.min(1, dot(rays[i], rays[j])));
    if (sep < half * 0.22) continue;
    const slack = sep * 0.013 + 3 / f, end = firstAt(pairs.s, sep + slack);
    const [cm, cn, cp] = triad(rays[i], rays[j]);
    const others = []; // the other spots, measured along the pair's own three directions
    for (let k = 0; k < many; k++) if (k !== i && k !== j) others.push([dot(rays[k], cm), dot(rays[k], cn), dot(rays[k], cp)]);
    for (let q = firstAt(pairs.s, sep - slack); q < end; q++) for (let flip = 0; flip < 2; flip++) {
      const A = 3 * (flip ? pairs.b[q] : pairs.a[q]), B = 3 * (flip ? pairs.a[q] : pairs.b[q]), v = cat.v;
      let mx = v[A] + v[B], my = v[A + 1] + v[B + 1], mz = v[A + 2] + v[B + 2]; const ml = 1 / Math.sqrt(mx * mx + my * my + mz * mz); mx *= ml; my *= ml; mz *= ml;
      let nx = v[A + 1] * v[B + 2] - v[A + 2] * v[B + 1], ny = v[A + 2] * v[B] - v[A] * v[B + 2], nz = v[A] * v[B + 1] - v[A + 1] * v[B]; const nl = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= nl; ny *= nl; nz *= nl;
      const px = ny * mz - nz * my, py = nz * mx - nx * mz, pz = nx * my - ny * mx;
      tried++;
      let hits = 0;
      for (let k = 0; k < others.length; k++) {
        const o = others[k];
        if (check(o[0] * mx + o[1] * nx + o[2] * px, o[0] * my + o[1] * ny + o[2] * py, o[0] * mz + o[1] * nz + o[2] * pz) >= 0) hits++;
        if (k === 6 && hits < 2) break; // a right guess would have scored by now
      }
      const score = hits - chance * others.length * 1.5;
      if (hits < 3 || (keep.length >= 24 && score <= keep[keep.length - 1].score)) continue;
      const R = [[mx, my, mz], [nx, ny, nz], [px, py, pz]], C = [cm, cn, cp]; // rows: the pair's directions, in J2000 and in the camera
      const Q = [0, 1, 2].map((r) => [0, 1, 2].map((c) => C[0][r] * R[0][c] + C[1][r] * R[1][c] + C[2][r] * R[2][c]));
      keep.push({ Q, f, score, hits, tol });
      keep.sort((a, b) => b.score - a.score);
      if (keep.length > 24) keep.length = 24;
    }
  }
  return tried;
}

/* ---------- 3. fit every matched star ---------- */

/** Solve A x = b for a small symmetric A, and give A's inverse for the error bars. */
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, ...b.map((_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    if (Math.abs(M[p][i]) < 1e-14) return null;
    [M[i], M[p]] = [M[p], M[i]];
    const d = M[i][i];
    for (let c = 0; c < 2 * n; c++) M[i][c] /= d;
    for (let r = 0; r < n; r++) if (r !== i) { const k = M[r][i]; if (k) for (let c = 0; c < 2 * n; c++) M[r][c] -= k * M[i][c]; }
  }
  const inv = M.map((r) => r.slice(n));
  return { x: inv.map((r) => r.reduce((s, v, j) => s + v * b[j], 0)), inv };
}

/** Catalogue stars that fall in the picture for this attitude and lens, brightest first. */
function catalogueIn(Q, lens, w, h, cat, limit) {
  const out = [], { f, k1, cx, cy } = lens, rr = Math.hypot(w, h) / 2 / f;
  const back = Math.cos(Math.min(1.5, Math.atan(rr) * 1.12)), v = cat.v;
  for (let i = 0; i < cat.n && out.length < limit; i++) {
    const x = v[3 * i], y = v[3 * i + 1], z = v[3 * i + 2], Z = Q[2][0] * x + Q[2][1] * y + Q[2][2] * z;
    if (Z < back) continue;
    const X = (Q[0][0] * x + Q[0][1] * y + Q[0][2] * z) / Z, Y = (Q[1][0] * x + Q[1][1] * y + Q[1][2] * z) / Z, bow = 1 + k1 * (X * X + Y * Y);
    const px = cx + f * X * bow, py = cy + f * Y * bow;
    if (px >= 0 && py >= 0 && px < w && py < h) out.push({ i, X, Y, px, py });
  }
  return out;
}

/** Pair up catalogue stars and spots that are each other's nearest, within `tol` pixels. */
function pairUp(stars, spots, tol) {
  const near = new Int32Array(spots.length).fill(-1), dist = new Float64Array(spots.length).fill(Infinity), out = [];
  const mine = stars.map((s, a) => {
    let best = -1, d = tol * tol;
    for (let b = 0; b < spots.length; b++) { const e = (spots[b].x - s.px) ** 2 + (spots[b].y - s.py) ** 2; if (e < d) { d = e; best = b; } }
    if (best >= 0 && d < dist[best]) { dist[best] = d; near[best] = a; }
    return best;
  });
  mine.forEach((b, a) => { if (b >= 0 && near[b] === a) out.push({ star: stars[a], spot: spots[b], d: Math.sqrt(dist[b]) }); });
  return out;
}

/** One least-squares step: turn by a little, change f a little, bow a little. */
function step(Q, lens, pairs, free) {
  const n = 3 + (free.f ? 1 : 0) + (free.k ? 1 : 0), A = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0);
  const { f, k1, cx, cy } = lens;
  let sum = 0, weight = 0;
  const scale = Math.max(0.3, median(pairs.map((p) => p.d))) * 2.5;
  for (const { star: s, spot, d } of pairs) {
    const { X, Y } = s, r2 = X * X + Y * Y, bow = 1 + k1 * r2, w = 1 / (1 + (d / scale) ** 2); // far-off pairs count for less
    const ux = f * (bow + 2 * k1 * X * X), uy = f * 2 * k1 * X * Y, vy = f * (bow + 2 * k1 * Y * Y);
    // turning the camera by a small d changes X and Y like this
    const tX = [X * Y, -(1 + X * X), Y], tY = [1 + Y * Y, -X * Y, -X];
    const jx = [0, 1, 2].map((i) => ux * tX[i] + uy * tY[i]), jy = [0, 1, 2].map((i) => uy * tX[i] + vy * tY[i]);
    if (free.f) { jx.push(X * bow); jy.push(Y * bow); }
    if (free.k) { jx.push(f * X * r2); jy.push(f * Y * r2); }
    const ex = spot.x - (cx + f * X * bow), ey = spot.y - (cy + f * Y * bow);
    for (let i = 0; i < n; i++) { b[i] += w * (jx[i] * ex + jy[i] * ey); for (let j = 0; j < n; j++) A[i][j] += w * (jx[i] * jx[j] + jy[i] * jy[j]); }
    sum += w * (ex * ex + ey * ey); weight += w;
  }
  const got = solve(A, b);
  if (!got) return null;
  const [dx, dy, dz] = got.x, turn = [[1, dz, -dy], [-dz, 1, dx], [dy, -dx, 1]];
  const Q2 = orthonormalize([0, 1, 2].map((r) => [0, 1, 2].map((c) => turn[r][0] * Q[0][c] + turn[r][1] * Q[1][c] + turn[r][2] * Q[2][c])));
  const lens2 = { ...lens, f: free.f ? f + got.x[3] : f, k1: free.k ? k1 + got.x[free.f ? 4 : 3] : k1 };
  return { Q: Q2, lens: lens2, rms: Math.sqrt(sum / weight), inv: got.inv, size: Math.hypot(dx, dy, dz) };
}

const median = (a) => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };

/** log10 of the chance of m or more hits in n tries of probability p. */
function luck(n, m, p) {
  if (m <= 0) return 0;
  const lg = (k) => { let s = 0; for (let i = 2; i <= k; i++) s += Math.log10(i); return s; };
  let best = -Infinity;
  for (let k = m; k <= n; k++) best = Math.max(best, lg(n) - lg(k) - lg(n - k) + k * Math.log10(p) + (n - k) * Math.log10(1 - p));
  return best + 0.3;
}

/** From a rough guess to the best fit. Null when the guess doesn't hold up. */
function refine(guess, spots, w, h, cat) {
  const corner = (w * w + h * h) / (4 * guess.f * guess.f);
  let Q = guess.Q, lens = { f: guess.f, k1: 0, cx: w / 2, cy: h / 2 }, tol = Math.max(guess.tol * guess.f * 1.1, 8), last = null, pairs = [];
  const some = spots.slice(0, 40);
  for (let round = 0; round < 14; round++) {
    const wide = round < 4, list = wide ? some : spots;
    const stars = catalogueIn(Q, lens, w, h, cat, wide ? 60 : Math.round(spots.length * 1.4) + 20);
    pairs = pairUp(stars, list, tol);
    if (pairs.length < 4) return null;
    const free = { f: pairs.length >= 5, k: round > 2 && pairs.length >= 10 };
    const s = step(Q, lens, pairs, free);
    if (!s || !(s.lens.f > 0) || Math.abs(s.lens.f / guess.f - 1) > 0.12 || Math.abs(s.lens.k1) * corner > 0.08) return null; // no lens bows its corners by more than that
    ({ Q, lens } = s); last = { ...s, free, stars };
    const aim = Math.max(2.5, median(pairs.map((p) => p.d)) * 4);
    tol = round < 2 ? Math.max(aim, tol * 0.7) : Math.max(aim, tol * 0.45);
  }
  // how likely is this many matches by luck? Judge on the stars that should be easiest to see
  const stars = catalogueIn(Q, lens, w, h, cat, Math.min(40, spots.length)), hit = pairUp(stars, spots, tol).length;
  const p = Math.min(0.9, (spots.length * Math.PI * tol * tol) / (w * h));
  return { Q, lens, pairs, tol, rms: last.rms, inv: last.inv, free: last.free, luck: luck(stars.length, Math.max(0, hit - 3), p), looked: stars.length, hit };
}

/**
 * The guess, played back for people to look at. With the lens known, which two
 * bright stars would have settled it best? Returns the pair, and which of the
 * other bright spots the pair alone puts on a star.
 */
function replay(fit, spots, cat) {
  const { lens, pairs } = fit, half = Math.atan(Math.hypot(lens.cx, lens.cy) / lens.f), tol = 0.018 * half, many = Math.min(24, spots.length), starOf = new Map(pairs.map((p) => [p.spot, p.star.i]));
  const rays = spots.slice(0, many).map((p) => rayOf(lens, p.x, p.y)), deep = Math.max(...pairs.map((p) => p.star.i)) + 1, u = (i) => [cat.v[3 * i], cat.v[3 * i + 1], cat.v[3 * i + 2]];
  let best = null;
  for (let j = 1; j < Math.min(14, many); j++) for (let i = 0; i < j; i++) {
    const a = starOf.get(spots[i]), b = starOf.get(spots[j]), sep = Math.acos(Math.min(1, dot(rays[i], rays[j])));
    if (a === undefined || b === undefined || sep < half * 0.5) continue;
    const C = triad(rays[i], rays[j]), S = triad(u(a), u(b)), on = [];
    for (let k = 0; k < many; k++) {
      if (k === i || k === j) continue;
      const w = C.map((c) => dot(rays[k], c)), v = [0, 1, 2].map((r) => w[0] * S[0][r] + w[1] * S[1][r] + w[2] * S[2][r]);
      let near = 0;
      for (let q = 0; q < deep; q++) near = Math.max(near, v[0] * cat.v[3 * q] + v[1] * cat.v[3 * q + 1] + v[2] * cat.v[3 * q + 2]);
      if (near > Math.cos(tol)) on.push(k);
    }
    if (!best || on.length > best.on.length || (on.length === best.on.length && sep > best.sep)) best = { sep, on, stars: [{ star: a, spot: i }, { star: b, spot: j }] };
  }
  if (!best) return null;
  const at = (k) => ({ x: spots[k].x, y: spots[k].y });
  return { stars: best.stars.map((p) => ({ star: p.star, ...at(p.spot) })), hits: best.on.length, of: many - 2, rest: rays.map((_, k) => k).filter((k) => !best.stars.some((p) => p.spot === k)).map((k) => ({ ...at(k), hit: best.on.includes(k) })) };
}

/**
 * Work out a camera's attitude from its spots.
 *
 * `cat` is a star table ({ n, v, mag }), brightest first. `f` is the focal length
 * in pixels if the photo says what it is, good to a few percent; without it every
 * lens from very wide to a long one is tried, which takes longer.
 */
export function solveAttitude(spots, w, h, cat, { f = null, onTry } = {}) {
  // faint blotches from a photo's compression aren't stars: ask for a few that are plainly there
  if (spots.filter((p) => !(p.peak < 6)).length < 6) return { ok: false, why: "few", tried: 0 };
  const c = { ...cat, pairs: new Map() }, side = Math.max(w, h), list = [];
  if (f) for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) list.push(f * 1.024 ** k);
  else { // start at a phone's main camera and work outwards both ways
    const mid = side * 0.74;
    for (let k = 0; k < 100; k++) for (const g of k ? [mid * 1.028 ** k, mid / 1.028 ** k] : [mid]) if (g > side * 0.34 && g < side * 7) list.push(g);
  }
  let tried = 0, best = null;
  const judge = (keep) => {
    for (const g of keep.slice(0, 8)) {
      const r = refine(g, spots, w, h, c);
      if (r && (!best || r.luck < best.luck)) best = r;
      if (best && best.luck < -12) return true;
    }
    return false;
  };
  // first with the 11 brightest spots. If those are mostly street lights, and the lens is known, with a few more
  const rounds = f ? [[1, 11], [11, 17]] : [[1, 11]], total = rounds.length * list.length;
  let done = false;
  rounds.forEach((lead, r) => {
    for (let k = 0; k < list.length && !done; k++) {
      const keep = [];
      tried += guessAt(list[k], spots, w, h, c, keep, lead);
      if (onTry) onTry((r * list.length + k + 1) / total);
      done = judge(keep);
    }
  });
  if (!best || best.luck > -8) return { ok: false, why: "none", tried, best: best && best.luck };
  // error bars: how far each direction could be out, given how well the stars fit
  const s = best.rms / Math.SQRT2, sd = [0, 1, 2].map((i) => Math.sqrt(Math.max(0, best.inv[i][i])) * s);
  const used = new Set(best.pairs.map((p) => p.spot));
  return {
    guess: replay(best, spots, c),
    ok: true, Q: best.Q, lens: best.lens, rms: best.rms, tried, luck: best.luck, hit: best.hit, looked: best.looked,
    matches: best.pairs.map((p) => ({ star: p.star.i, x: p.spot.x, y: p.spot.y, px: p.star.px, py: p.star.py })),
    others: spots.filter((p) => !used.has(p)),
    sigma: { across: Math.hypot(sd[0], sd[1]) / Math.SQRT2, roll: sd[2] },
    field: { w: 2 * Math.atan(w / 2 / best.lens.f) / RAD, h: 2 * Math.atan(h / 2 / best.lens.f) / RAD },
  };
}
