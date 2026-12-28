/**
 * space.js: everything that is far away, drawn in one go: the Milky Way, the Sun, the air and the ground.
 * Each pixel is a ray from the camera, so the Earth's edge is exact from any height and there's no mesh to show.
 *
 * Pictures: NASA Blue Marble (June, with relief and sea floor), NASA Black Marble 2016, and the glow of the
 * Milky Way from NASA's Deep Star Maps 2020. Stars to magnitude 9.6 from the Hipparcos catalogue, through d3-celestial.
 */
import * as THREE from "three";

const HEAD = /* glsl */ `
precision highp float; precision highp sampler2DArray;
uniform vec3 R, T, B, P, S; uniform float tanV, aspect, spin, cityGlow; uniform mat3 J;
uniform sampler2D day, lights, milky, index; uniform sampler2DArray tiles, nights;
in vec2 ndc; out vec4 o;
const float PI = 3.14159265, H = 11.5 / 6378.137, HM = 1.9 / 6378.137, TOP = 1. + 118. / 6378.137, I0 = 15.;
const vec3 BR = vec3(37., 86.5, 211.) * 8.5 / 11.5, BO = vec3(3.2, 9.4, .4); const float BM = 15.;
/* how much air a ray of sunlight has crossed to reach a height h, at an angle to straight up (Schuler's fit to Chapman's function) */
float chap(float X, float h, float c) { float k = sqrt(X + h);
  if (c >= 0.) return k / (k * c + 1.) * exp(-h);
  float x0 = sqrt(max(1. - c * c, 0.)) * (X + h), c0 = sqrt(x0); return 2. * c0 * exp(min(X - x0, 60.)) - k / (1. - k * c) * exp(-h); }
vec3 sunThrough(vec3 p) { float r = length(p), c = dot(p, S) / r, h = (r - 1.);
  float a = H * chap(1. / H, h / H, c), m = HM * chap(1. / HM, h / HM, c); return exp(-min((BR + BO) * a + vec3(BM * 1.1) * m, vec3(60.))); }
/* light picked up between a and b along a ray, and how much gets through from behind */
vec3 air(vec3 ro, vec3 rd, float a, float b, int n, out vec3 through) {
  float dt = (b - a) / float(n), oR = 0., oM = 0., mu = dot(rd, S); vec3 sR = vec3(0.), sM = vec3(0.);
  for (int i = 0; i < n; i++) { vec3 p = ro + rd * (a + (float(i) + .5) * dt); float h = max(length(p) - 1., 0.), dR = exp(-h / H) * dt, dM = exp(-h / HM) * dt; oR += dR; oM += dM;
    vec3 tr = exp(-((BR + BO) * (oR - .5 * dR) + BM * 1.1 * (oM - .5 * dM))) * sunThrough(p); sR += tr * dR; sM += tr * dM; }
  through = exp(-((BR + BO) * oR + BM * 1.1 * oM));
  float pR = 3. / (16. * PI) * (1. + mu * mu), g = .76, pM = 3. / (8. * PI) * ((1. - g * g) * (1. + mu * mu)) / ((2. + g * g) * pow(1. + g * g - 2. * g * mu, 1.5));
  return I0 * (sR * BR * pR + sM * BM * min(pM, 3.)); }
float hash(vec2 p) { uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777215.; }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
`;
const MAIN = /* glsl */ `
void main() {
  vec3 rd = normalize(R * ndc.x * tanV * aspect + T * ndc.y * tanV - B);
  float b = dot(P, rd), r2 = dot(P, P), near = sqrt(max(r2 - b * b, 0.)), px = max(fwidth(near), 1e-7);
  float hit = b < 0. ? clamp((1. - near) / px + .5, 0., 1.) : 0.;
  vec3 col = vec3(0.), through = vec3(1.), add = vec3(0.);
  if (hit < 1.) { /* sky */
    vec3 j = J * rd; vec2 uv = vec2(fract(.5 - atan(j.y, j.x) / (2. * PI)), asin(clamp(j.z, -1., 1.)) / PI + .5);
    vec3 m = textureLod(milky, uv, 0.).rgb; m *= m; m = mix(vec3(dot(m, vec3(.33))), m, .45); col = m * vec3(.105, .115, .135) + vec3(.0009, .0011, .0016);
    float a = acos(clamp(dot(rd, S), -1., 1.)); col += vec3(1., .97, .91) * 120. * smoothstep(.0052, .0044, a);
  }
  float ta = -1., tb = -1., d2 = TOP * TOP - near * near;
  if (d2 > 0.) { float q = sqrt(d2); ta = max(-b - q, 0.); tb = -b + q; }
  if (hit > 0.) {
    float t = -b - sqrt(max(1. - near * near, 0.)); vec3 p = P + rd * t, N = normalize(p); float mu = dot(N, S), face = max(-dot(N, rd), 0.);
    float cs = cos(spin), sn = sin(spin); vec3 g = vec3(cs * N.x + sn * N.y, cs * N.y - sn * N.x, N.z); /* turned with the Earth */
    vec2 uv = vec2(fract(atan(g.y, g.x) / (2. * PI) + .5), asin(clamp(g.z, -1., 1.)) / PI + .5);
    vec3 gx = dFdx(g), gy = dFdy(g); float rr = max(g.x * g.x + g.y * g.y, 1e-6), cl = sqrt(rr); vec2 k = vec2(1. / (2. * PI), 1. / PI);
    vec2 dx = vec2((g.x * gx.y - g.y * gx.x) / rr, gx.z / cl) * k, dy = vec2((g.x * gy.y - g.y * gy.x) / rr, gy.z / cl) * k;
    vec3 c = textureGrad(day, uv, dx, dy).rgb; float city = textureGrad(lights, uv, dx, dy).r;
    vec2 cell = vec2(uv.x, 1. - uv.y) * vec2(20., 10.); vec4 id = texelFetch(index, ivec2(min(cell, vec2(19.99, 9.99))), 0); vec2 f = fract(cell);
    if (id.r > 0.) { vec2 q = (f * 1080. + 4.) / 1088.; vec2 sc = vec2(20., -10.) * 1080. / 1088.; c = textureGrad(tiles, vec3(q, floor(id.r * 255. + .5) - 1.), dx * sc, dy * sc).rgb; }
    if (id.g > 0.) { vec2 q = (f * 540. + 4.) / 548.; vec2 sc = vec2(20., -10.) * 540. / 548.; city = textureGrad(nights, vec3(q, floor(id.g * 255. + .5) - 1.), dx * sc, dy * sc).r; }
    float w = smoothstep(1.25, 1.75, (c.b + .0004) / (max(c.r, c.g) + .0004)); /* only the sea is this much bluer than it is green */
    float lum = dot(c, vec3(.3, .55, .15)); c = mix(mix(vec3(lum), c, 1.12), mix(vec3(lum * .9), c, .82) * vec3(.34, .47, .56), w); /* a little more colour on land, a darker sea */
    float fine = noise(uv * vec2(43200., 21600.) * .5) * .6 + noise(uv * vec2(43200., 21600.) * 1.3) * .4; c *= 1. + (fine - .5) * mix(.30, .05, w) * smoothstep(.0016, .0002, length(dx) * 2.); /* grain below what the picture can show */
    vec3 sun = sunThrough(p * 1.00002); float day1 = max(mu, 0.);
    vec3 light = 5.6 * sun * day1 / PI * 1.35 + vec3(.10, .15, .26) * smoothstep(-.12, .35, mu) * .55; c = c / (1. + .55 * dot(c, vec3(.33))); /* snow stays readable */
    vec3 gnd = c * light;
    vec3 hv = normalize(S - rd); float nh = max(dot(N, hv), 0.), fr = .02 + .98 * pow(1. - max(dot(hv, -rd), 0.), 5.); gnd += w * sun * 15. * fr * (pow(nh, 900.) * .16 + pow(nh, 90.) * .035) * step(0., mu);
    float dark = smoothstep(.06, -.14, mu); gnd += c * vec3(.10, .135, .22) * .32 * dark; /* enough to tell land from sea at night */
    gnd += vec3(1., .70, .36) * pow(city, 1.6) * 2.4 * cityGlow * dark;
    vec3 thr; vec3 sc2 = air(P, rd, ta, t, 9, thr); float haze = mix(.13, 1., pow(1. - face, 3.2)); gnd = gnd * mix(vec3(1.), thr, haze) + sc2 * haze; /* clear air looking down, all of it at the edge */
    if (hit < 1.) { vec3 t2; vec3 s2 = air(P, rd, ta, tb, 14, t2); col = col * t2 + s2; }
    col = mix(col, gnd, hit);
  } else if (tb > 0.) { vec3 t2; vec3 s2 = air(P, rd, ta, tb, 14, t2); col = col * t2 + s2; }
  o = vec4(max(col, 0.), 1.);
}`;

const QUAD = /* glsl */ `out vec2 ndc; void main() { ndc = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;
export const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); return g; };

const LIT = "00010111110011111000111111111111111111111011111111111111111001011110111111111100000011111111111111110100111111111111111111010111001111001111000001100000000001110000001011001111111100001100100000000001"; // which pieces have any city lights
const COLS = 20, ROWS = 10, SIZE = 1088, NSIZE = 548;
const base = (import.meta.env?.BASE_URL || "/") + "earth/";

function picture(url, srgb, repeat) {
  return new THREE.TextureLoader().loadAsync(url).then((t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t; });
}

export async function makeSpace({ sharp = 24 } = {}) {
  const [day, lights, milky, raw] = await Promise.all([picture(base + "day.webp", true, true), picture(base + "lights.webp", false, true), picture(base + "milky.webp", true, true), fetch(base + "stars.bin").then((r) => { if (!r.ok) throw new Error("stars"); return r.arrayBuffer(); })]);
  const none = (n) => { const t = new THREE.DataArrayTexture(new Uint8Array(4 * n), 1, 1, n); t.needsUpdate = true; return t; };
  const idx = new Uint8Array(COLS * ROWS * 4), index = new THREE.DataTexture(idx, COLS, ROWS); index.needsUpdate = true;
  const u = { R: { value: new THREE.Vector3() }, T: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3() }, P: { value: new THREE.Vector3() }, S: { value: new THREE.Vector3(1, 0, 0) }, tanV: { value: 1 }, aspect: { value: 1 }, spin: { value: 0 }, cityGlow: { value: 1 }, J: { value: new THREE.Matrix3() }, day: { value: day }, lights: { value: lights }, milky: { value: milky }, index: { value: index }, tiles: { value: none(1) }, nights: { value: none(1) } };
  const mesh = new THREE.Mesh(quad(), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: QUAD, fragmentShader: HEAD + MAIN, depthTest: false, depthWrite: false })); mesh.frustumCulled = false; mesh.renderOrder = 0;

  /* stars, as points a couple of pixels wide so they stay steady when the camera moves */
  const v = new Uint8Array(raw), n = v.length / 6, dir = new Float32Array(n * 3), look = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const k = i * 6, ra = ((v[k] | (v[k + 1] << 8)) / 65535) * 2 * Math.PI, de = ((v[k + 2] | (v[k + 3] << 8)) / 65535) * Math.PI - Math.PI / 2, mag = v[k + 4] / 21 - 2, bv = v[k + 5] / 100 - 0.5;
    dir.set([Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)], i * 3);
    const warm = Math.max(0, Math.min(1, (bv + 0.2) / 1.7)), c = warm < 0.35 ? [0.72 + warm * 0.8, 0.82 + warm * 0.51, 1] : [1, 1 - (warm - 0.35) * 0.42, 1 - (warm - 0.35) * 0.95]; look.set([...c, mag], i * 4);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(dir, 3)); sg.setAttribute("look", new THREE.BufferAttribute(look, 4));
  const su = { R: u.R, T: u.T, B: u.B, P: u.P, tanV: u.tanV, aspect: u.aspect, J: u.J, px: { value: 1 }, bright: { value: 1 } };
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: su, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `in vec4 look; uniform vec3 R, T, B, P; uniform mat3 J; uniform float tanV, aspect, px, bright; out vec3 c; out float s;
      void main() { vec3 d = transpose(J) * position; float z = -dot(d, B), b = dot(P, d), h = sqrt(max(dot(P, P) - b * b, 0.)); float m = look.w;
        float up = b < 0. ? smoothstep(1.002, 1.013, h) : 1.; float f = pow(10., -.4 * (m - 4.6)); s = (1.5 + 2.9 * clamp((3.6 - m) / 5., 0., 1.) + .55 * clamp((6.2 - m) / 3., 0., 1.)) * px;
        c = look.rgb * clamp(pow(f, .40) * .66, .085, 5.) * bright * up; gl_PointSize = s * 2.6;
        gl_Position = z > 1e-4 && up > 0. ? vec4(dot(d, R) / tanV / aspect, dot(d, T) / tanV, 0., z) : vec4(9., 9., 9., 1.); }`,
    fragmentShader: /* glsl */ `precision highp float; in vec3 c; in float s; out vec4 o; void main() { vec2 q = (gl_PointCoord - .5) * 2.6; o = vec4(c * exp(-dot(q, q) * 3.1), 1.); }` }));
  stars.frustumCulled = false; stars.renderOrder = 1;

  const scene = new THREE.Scene(); scene.add(mesh, stars);

  /** Load the sharp pieces of ground for a list of [col, row]. Any that fail keep the soft picture. */
  async function sharpen(cells, onStep) {
    const list = cells.slice(0, sharp); if (!list.length) return 0;
    const load = async (dirName, size, one) => {
      const got = [], cv = document.createElement("canvas"); cv.width = cv.height = size; const cx = cv.getContext("2d", { willReadFrequently: true });
      await Promise.all(list.filter(([c, r]) => !one || LIT[r * COLS + c] === "1").map(async ([c, r]) => { try { const res = await fetch(`${base}${dirName}/${c}-${r}.webp`); if (!res.ok || !(res.headers.get("content-type") || "").includes("image")) return; got.push({ c, r, img: await createImageBitmap(await res.blob()) }); onStep?.(); } catch { /* the soft picture stays */ } }));
      if (!got.length) return null;
      const each = one ? size * size : size * size * 4, data = new Uint8Array(each * got.length);
      got.forEach((g, k) => { cx.drawImage(g.img, 0, 0); g.img.close?.(); const d = cx.getImageData(0, 0, size, size).data; if (one) for (let i = 0, j = k * each; i < d.length; i += 4) data[j++] = d[i]; else data.set(d, k * each); });
      const t = new THREE.DataArrayTexture(data, size, size, got.length); if (one) t.format = THREE.RedFormat; else t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.unpackAlignment = 1; t.needsUpdate = true; return { t, got };
    };
    const [d, n2] = await Promise.all([load("day", SIZE, false), load("night", NSIZE, true)]);
    idx.fill(0);
    d?.got.forEach((g, k) => { idx[(g.r * COLS + g.c) * 4] = k + 1; }); n2?.got.forEach((g, k) => { idx[(g.r * COLS + g.c) * 4 + 1] = k + 1; });
    if (d) { u.tiles.value.dispose(); u.tiles.value = d.t; } if (n2) { u.nights.value.dispose(); u.nights.value = n2.t; } index.needsUpdate = true;
    return d ? d.got.length : 0;
  }
  const dispose = () => { [day, lights, milky, index, u.tiles.value, u.nights.value].forEach((t) => t.dispose()); mesh.geometry.dispose(); mesh.material.dispose(); sg.dispose(); stars.material.dispose(); };
  return { scene, u, su, sharpen, dispose, count: n };
}
/** Which piece of ground a place is in. */
export const cellOf = (lat, lon) => [Math.max(0, Math.min(COLS - 1, Math.floor((((lon + 540) % 360) / 360) * COLS))), Math.max(0, Math.min(ROWS - 1, Math.floor(((90 - lat) / 180) * ROWS)))];
export { COLS, ROWS };
