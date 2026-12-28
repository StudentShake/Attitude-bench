/**
 * stage.js: puts one frame together. Far things, then thin lines, then the spacecraft with its own lights and shadows,
 * then the words. Bright spots bleed a little, the way they do in a lens, and a trace of grain stops the dark sky banding.
 */
import * as THREE from "three";
import { COLS, cellOf, makeSpace, quad } from "./space.js";
import { makeCraft } from "./craft.js";
import { drawOver, drawUnder } from "./hud.js";
import { RE, add, len, scale } from "../../../lib/film/world.js";
import { cross, dot, j2000ToTeme, unit } from "../../../lib/frames.js";

const PASS = (frag, uniforms, defines = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, defines, depthTest: false, depthWrite: false, vertexShader: "out vec2 uv0; void main() { uv0 = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `precision highp float; in vec2 uv0; out vec4 o; ${frag}` });
const TONE = /* glsl */ `vec3 tone(vec3 x) { x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); } vec3 enc(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }`;

/** Sunlight left after crossing the air on its way to a point: red just before it goes, then nothing. The same sums as the shader. */
export function sunlightAt(p, sun) {
  const r = len(p) / RE, u = unit(p), c = dot(u, sun), h = r - 1, H = 11.5 / 6378.137, HM = 1.9 / 6378.137;
  const chap = (X, a, m) => { const k = Math.sqrt(X + a); if (m >= 0) return (k / (k * m + 1)) * Math.exp(-a); const x0 = Math.sqrt(1 - m * m) * (X + a), c0 = Math.sqrt(x0); return 2 * c0 * Math.exp(Math.min(X - x0, 60)) - (k / (1 - k * m)) * Math.exp(-a); };
  const a = H * chap(1 / H, h / H, c), m = HM * chap(1 / HM, h / HM, c), q = 8.5 / 11.5;
  return [37 * q + 3.2, 86.5 * q + 9.4, 211 * q + 0.4].map((b) => Math.exp(-Math.min(60, b * a + 16.5 * m)));
}

export async function makeStage(canvas, { samples = 4, sharp = 24, shadow = 2048 } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" }); gl.autoClear = false; gl.toneMapping = THREE.NoToneMapping; gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.setPixelRatio(1);
  const space = await makeSpace({ sharp }), craft = makeCraft(), half = THREE.HalfFloatType, rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: half, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const far = rt(4, 4), near = rt(4, 4, { depthBuffer: true, samples: Math.min(samples, gl.capabilities.maxSamples) }), mips = Array.from({ length: 6 }, () => [rt(4, 4), rt(4, 4)]);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), full = new THREE.Mesh(quad()); full.frustumCulled = false; const one = new THREE.Scene(); one.add(full);
  const pass = (mat, to) => { full.material = mat; gl.setRenderTarget(to); gl.render(one, flat); };

  /* the spacecraft's own little world: the Sun, a trace of light from behind the camera, and the Earth's glow from below */
  const world = new THREE.Scene(), lens = new THREE.PerspectiveCamera(32, 16 / 9, 0.05, 60), sun = new THREE.DirectionalLight(0xffffff, 3), fill = new THREE.DirectionalLight(0xbfd2ff, 0.2), low = new THREE.HemisphereLight(0x0a1020, 0x9fb6dc, 0.1); lens.matrixAutoUpdate = false;
  sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); Object.assign(sun.shadow.camera, { left: -0.62, right: 0.62, top: 0.62, bottom: -0.62, near: 0.5, far: 4 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.0012; sun.shadow.radius = 2.2; world.add(craft.root, sun, sun.target, fill, fill.target, low); craft.root.matrixAutoUpdate = false;
  { const env = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec3 d; void main(){ vec3 n = normalize(d); float e = -n.y; vec3 c = vec3(.012,.016,.028); float s = sin(radians(22.)); c = mix(c, mix(vec3(.72,.82,1.02), vec3(.20,.27,.38), smoothstep(s, .75, e)), smoothstep(s - .05, s + .02, e)); c += vec3(.6,.75,1.1) * exp(-pow((e - s) * 26., 2.)) * .8; gl_FragColor = vec4(c, 1.); }" })); env.add(ball); const pm = new THREE.PMREMGenerator(gl); world.environment = pm.fromScene(env, 0.02).texture; pm.dispose(); ball.geometry.dispose(); ball.material.dispose(); }

  const src = { value: null }, down = PASS("uniform sampler2D t, t2; uniform vec2 px; uniform float first; vec3 s(vec2 d) { vec3 c = texture(t, uv0 + d * px).rgb; if (first > .5) { vec4 n = texture(t2, uv0 + d * px); float l = max(c.r, max(c.g, c.b)), m = max(n.r, max(n.g, n.b)); c = min(c * smoothstep(1.1, 3.2, l), vec3(24.)) * (1. - n.a) + min(n.rgb * smoothstep(3.2, 9., m), vec3(7.)); } /* only a glint of metal bleeds, never a white panel */ return c; } void main() { vec3 c = s(vec2(0.)) * 4.; c += s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1)); c += (s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, -2)) + s(vec2(0, 2))) * .5; o = vec4(c / 10., 1.); }", { t: src, t2: { value: near.texture }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const upm = PASS("uniform sampler2D t, t2; uniform vec2 px; uniform float k; void main() { vec3 c = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) c += texture(t, uv0 + vec2(i, j) * px).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); o = vec4(texture(t2, uv0).rgb + c / 16. * k, 1.); }", { t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
  const canvasTex = () => { const c = document.createElement("canvas"), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.premultiplyAlpha = true; return { c, t, x: c.getContext("2d") }; };
  const under = canvasTex(), over = canvasTex();
  const mixAll = PASS(`uniform sampler2D far, near, bloom, under, over; uniform vec2 sunAt; uniform float sunK, aspect, seed, bloomK; uniform vec3 sunC; ${TONE}
    float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() { vec3 b = texture(bloom, uv0).rgb * bloomK, f = texture(far, uv0).rgb; vec2 d = (uv0 * 2. - 1. - sunAt) * vec2(aspect, 1.); float r = length(d), a = atan(d.y, d.x);
      vec3 glare = sunC * sunK * (.9 * exp(-r * r * 900.) + .20 * exp(-r * 9.) + .035 / (1. + r * r * 14.) + .10 * exp(-r * 4.2) * pow(abs(cos(a * 3. + .3)), 40.)); vec3 c = enc(tone(f + b + glare));
      vec4 u = texture(under, uv0); c = c * (1. - u.a) + u.rgb; vec4 n = texture(near, uv0); if (n.a > 0.) { vec3 m = enc(tone(n.rgb / max(n.a, 1e-4) + b * .6 + glare * .5)); c = mix(c, m, clamp(n.a, 0., 1.)); }
      vec4 v = texture(over, uv0); c = c * (1. - v.a) + v.rgb; c += (h(gl_FragCoord.xy + seed * 61.7) + h(gl_FragCoord.xy * 1.3 + seed * 17.3 + 9.) - 1.) * (1.6 / 255.); o = vec4(c, 1.); }`,
  { far: { value: far.texture }, near: { value: near.texture }, bloom: { value: mips[0][1].texture }, under: { value: under.t }, over: { value: over.t }, sunAt: { value: new THREE.Vector2(9, 9) }, sunK: { value: 0 }, sunC: { value: new THREE.Vector3(1, 1, 1) }, aspect: { value: 16 / 9 }, seed: { value: 0 }, bloomK: { value: 0.09 } });

  let W = 0, H = 0; const v3 = (p, k = 1) => new THREE.Vector3(p[0] * k, p[1] * k, p[2] * k);
  function size(w, h) { if (w === W && h === H) return; W = w; H = h; gl.setSize(w, h, false); far.setSize(w, h); near.setSize(w, h); let a = w, b = h; for (const [p, q] of mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); p.setSize(a, b); q.setSize(a, b); } for (const u of [under, over]) { u.c.width = w; u.c.height = h; u.t.dispose(); } }

  /** Draw the moment `sec` of a film. `look` holds the fonts and what to leave out. */
  function render(film, sec, look) {
    const f = film.at(sec), cam = f.cam, u = space.u; f.fonts = look.fonts; if (f.title && look.title != null) f.title.text = look.title || " ";
    u.R.value.set(...cam.right); u.T.value.set(...cam.top); u.B.value.set(...cam.back); u.P.value.copy(v3(cam.pos, 1 / RE)); u.S.value.set(...f.sun); u.tanV.value = cam.tan; u.aspect.value = W / H; u.spin.value = film.plan.orbit.spin(f.t);
    const J = j2000ToTeme(f.date); u.J.value.set(J[0][0], J[1][0], J[2][0], J[0][1], J[1][1], J[2][1], J[0][2], J[1][2], J[2][2]); space.su.px.value = H / 1080; space.su.bright.value = look.stars ?? 1;
    gl.setRenderTarget(far); gl.setClearColor(0, 1); gl.clear(); gl.render(space.scene, flat);

    /* the spacecraft */
    const here = film.plan.orbit.pos(f.t), up = film.plan.orbit.up(f.t), light = sunlightAt(here, f.sun), day = Math.max(0, Math.min(1, 0.5 + 1.6 * dot(up, f.sun))), Q = f.Q, hid = f.wide > 0 && !seen(cam.pos, here) ? 0.0 : 1;
    craft.root.matrix.set(Q[0][0], Q[1][0], Q[2][0], 0, Q[0][1], Q[1][1], Q[2][1], 0, Q[0][2], Q[1][2], Q[2][2], 0, 0, 0, 0, 1); craft.root.matrixWorldNeedsUpdate = true;
    const a = [cam.at[0] * cam.tan * cam.aspect, cam.at[1] * cam.tan, -1], n = Math.hypot(...a), dir = add(add(scale(cam.right, a[0] / n), cam.top, a[1] / n), cam.back, a[2] / n), eye = scale(dir, -cam.near);
    lens.projectionMatrix.makePerspective(-0.05 * cam.tan * (W / H), 0.05 * cam.tan * (W / H), 0.05 * cam.tan, -0.05 * cam.tan, 0.05, 60); lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert(); lens.matrixWorld.set(cam.right[0], cam.top[0], cam.back[0], eye[0], cam.right[1], cam.top[1], cam.back[1], eye[1], cam.right[2], cam.top[2], cam.back[2], eye[2], 0, 0, 0, 1); lens.matrix.copy(lens.matrixWorld); lens.matrixWorldInverse.copy(lens.matrixWorld).invert(); lens.matrixWorldAutoUpdate = false;
    sun.position.copy(v3(f.sun, 2)); sun.color.setRGB(...light); sun.intensity = 4.3; const lit = Math.max(...light); sun.visible = lit > 0.004;
    fill.position.copy(v3(add(cam.back, add(cam.top, cam.right, -0.7), 0.55), 2)); fill.intensity = 0.42 + 0.75 * (1 - lit); low.position.copy(v3(up)); low.intensity = 0.05 + 0.32 * day; world.environmentIntensity = 0.10 + 0.72 * day;
    world.environmentRotation.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v3(up)));
    if (look.axes === false) f.show.axes = 0; craft.axes.visible = f.show.axes > 0.01; craft.axisMat.forEach((m) => { m.opacity = f.show.axes; });
    gl.setRenderTarget(near); gl.setClearColor(0, 0); gl.clear(); if (hid) gl.render(world, lens);
    const eyeB = [0, 1, 2].map((i) => dot(Q[i], eye)); // the camera, in body axes
    f.tips = craft.tips.map((t) => { const p = new THREE.Vector3(...t).applyMatrix4(craft.root.matrix).applyMatrix4(lens.matrixWorldInverse); if (p.z > -0.05) return null; p.applyMatrix4(lens.projectionMatrix); return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H, craft.hides(eyeB, t)]; });

    /* light that bleeds */
    down.uniforms.first.value = 1; src.value = far.texture; down.uniforms.px.value.set(1 / W, 1 / H); pass(down, mips[0][0]); down.uniforms.first.value = 0;
    for (let i = 1; i < mips.length; i++) { src.value = mips[i - 1][0].texture; down.uniforms.px.value.set(1 / mips[i - 1][0].width, 1 / mips[i - 1][0].height); pass(down, mips[i][0]); }
    for (let i = mips.length - 2; i >= 0; i--) { const q = i === mips.length - 2 ? mips[i + 1][0] : mips[i + 1][1]; upm.uniforms.t.value = q.texture; upm.uniforms.t2.value = mips[i][0].texture; upm.uniforms.px.value.set(1 / q.width, 1 / q.height); upm.uniforms.k.value = 0.86; pass(upm, mips[i][1]); }

    /* the Sun in the lens: gone behind the Earth, reddened at its edge */
    const sz = -dot(f.sun, cam.back), eyeSun = sunlightAt(cam.pos, f.sun), k = sz > 0.02 ? Math.max(...eyeSun) : 0; mixAll.uniforms.sunK.value = k; mixAll.uniforms.sunC.value.set(...eyeSun).multiplyScalar(k > 0 ? 1 / Math.max(k, 1e-3) : 0).multiply(new THREE.Vector3(1, 0.95, 0.86)); if (k > 0) mixAll.uniforms.sunAt.value.set(dot(f.sun, cam.right) / sz / cam.tan / (W / H), dot(f.sun, cam.top) / sz / cam.tan);
    mixAll.uniforms.aspect.value = W / H; mixAll.uniforms.seed.value = Math.round(sec * 60) % 997;
    drawUnder(under.x, W, H, film, f); drawOver(over.x, W, H, film, f, look); if (look.words === false) over.x.clearRect(0, 0, W, H); under.t.needsUpdate = over.t.needsUpdate = true;
    pass(mixAll, null); return f;
  }
  const seen = (a, b) => { const d = add(b, a, -1), L = len(d), u2 = scale(d, 1 / L), k = -dot(a, u2); return k <= 0 || k >= L || len(cross(a, u2)) > RE; };

  /** Fetch the sharp ground a film flies over, the most looked-at pieces first. */
  function sharpen(film, onStep) { const n = new Map(); for (const [lat, lon] of film.ground) { const [c, r] = cellOf(lat, lon), k = r * COLS + c; n.set(k, (n.get(k) || 0) + 1); } return space.sharpen([...n].sort((a, b) => b[1] - a[1]).map(([k]) => [k % COLS, Math.floor(k / COLS)]), onStep); }
  function dispose() { space.dispose(); craft.dispose(); [far, near, ...mips.flat()].forEach((t) => t.dispose()); [under, over].forEach((q) => q.t.dispose()); world.environment?.dispose(); [down, upm, mixAll].forEach((m) => m.dispose()); full.geometry.dispose(); gl.dispose(); }
  return { gl, size, render, sharpen, dispose, canvas, stars: space.count };
}
