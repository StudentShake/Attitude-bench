/**
 * craft.js: the example spacecraft, a 6U CubeSat built from its parts. Metres, body axes: x along the long side, y along
 * the wings, z out of the solar cells. Sizes follow the usual parts: 8.5 mm rails, 80 by 40 mm cells, 1.6 mm boards.
 * It's an invented design. It isn't anyone's mission.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const SIZE = { x: 0.3405, y: 0.2263, z: 0.1 }, WING = { panels: 2, w: 0.2, l: 0.326, gap: 0.0075, t: 0.0018 };
/** Where the pointing parts are, in body axes. */
export const PARTS = { camera: [0.072, 0, -SIZE.z / 2 - 0.02], antenna: [SIZE.x / 2, 0, 0], cells: [0, 0, SIZE.z / 2] };
/** Area seen from the thin end and from straight above, in square metres. */
export const AREA = { thin: SIZE.y * SIZE.z + 2 * WING.panels * WING.w * WING.t, flat: SIZE.x * SIZE.y + 2 * WING.panels * WING.w * WING.l };

const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** One solar cell: deep blue, with the fine silver fingers and two bus bars a real one has. */
const cellArt = () => canvas(1024, 512, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#101f5c"); g.addColorStop(0.45, "#182c78"); g.addColorStop(1, "#0b174a"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${90 + rnd() * 60},${120 + rnd() * 60},255,${rnd() * 0.035})`; const s = 30 + rnd() * 150; c.fillRect(rnd() * w - s / 2, rnd() * h - s / 2, s, s * (0.3 + rnd())); }
  c.fillStyle = "rgba(196,208,235,.085)"; for (let x = 9; x < w; x += 17) c.fillRect(x, 0, 2.2, h);
  for (const y of [h * 0.26, h * 0.74]) { c.fillStyle = "rgba(20,28,60,.6)"; c.fillRect(0, y - 6, w, 12); c.fillStyle = "#c9d0dc"; c.fillRect(0, y - 4, w, 8); }
  c.strokeStyle = "rgba(210,220,240,.5)"; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6);
});
/** The white board the cells sit on: a few traces and pads, so it isn't blank between the cells. */
const boardArt = () => canvas(1024, 640, (c, w, h) => {
  c.fillStyle = "#e9ebee"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(150,156,168,.55)"; c.lineWidth = 2;
  for (let i = 0; i < 26; i++) { const y = rnd() * h; c.beginPath(); c.moveTo(0, y); c.lineTo(w * 0.3, y); c.lineTo(w * 0.34, y + 14); c.lineTo(w, y + 14); c.stroke(); }
  for (let i = 0; i < 90; i++) { c.fillStyle = "rgba(176,160,110,.8)"; c.beginPath(); c.arc(rnd() * w, rnd() * h, 2.6, 0, 7); c.fill(); }
});
/** The back of a wing: dark woven carbon, a harness, and strips of gold tape. */
const backArt = () => canvas(1024, 640, (c, w, h) => {
  c.fillStyle = "#17191e"; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 10) for (let x = 0; x < w; x += 10) { c.fillStyle = (x / 10 + y / 10) % 4 < 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.18)"; c.fillRect(x, y, 10, 10); }
  c.strokeStyle = "#8c6a2c"; c.lineWidth = 5; for (const k of [0.44, 0.47, 0.5, 0.53]) { c.beginPath(); c.moveTo(0, h * k); c.lineTo(w, h * k); c.stroke(); }
  c.fillStyle = "rgba(196,142,48,.95)"; for (const x of [0.12, 0.38, 0.64, 0.88]) c.fillRect(w * x, h * 0.41, 34, h * 0.15);
  c.strokeStyle = "rgba(200,205,214,.45)"; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
});
/** Gold patches on a dark board: the antenna on the +x end. */
const patchArt = (n) => canvas(512, 512, (c, w) => {
  c.fillStyle = "#1d2a24"; c.fillRect(0, 0, w, w); c.strokeStyle = "#b98a3a"; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, w - 20);
  const s = (w - 60) / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = 30 + s * (i + 0.16), y = 30 + s * (j + 0.16), d = s * 0.68, g = c.createLinearGradient(x, y, x + d, y + d); g.addColorStop(0, "#f1cf84"); g.addColorStop(1, "#b9822e"); c.fillStyle = g; c.fillRect(x, y, d, d); c.fillStyle = "#1d2a24"; c.fillRect(x, y + d - s * 0.14, s * 0.14, s * 0.14); c.fillStyle = "#cf9f4b"; c.fillRect(x + d / 2 - 2, y + d, 4, s * 0.32); }
});
/** Fine scratches along the metal, for the way it catches the Sun. */
const brushed = () => { const t = canvas(256, 256, (c, w, h) => { c.fillStyle = "#8c8c8c"; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = 110 + rnd() * 90; c.fillStyle = `rgba(${v},${v},${v},.35)`; c.fillRect(rnd() * w - 40, rnd() * h, 60 + rnd() * 160, 1); } }); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

export function makeCraft() {
  const root = new THREE.Group(), art = { cell: cellArt(), board: boardArt(), back: backArt(), x: patchArt(4), s: patchArt(1), brush: brushed() }, M = {
    metal: new THREE.MeshStandardMaterial({ color: 0xd3d7dd, metalness: 0.92, roughness: 0.42, roughnessMap: art.brush }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1b1d22, metalness: 0.45, roughness: 0.56 }),
    black: new THREE.MeshStandardMaterial({ color: 0x08090b, metalness: 0.1, roughness: 0.9 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe8eaee, metalness: 0, roughness: 0.62 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd59a36, metalness: 0.95, roughness: 0.3 }),
    board: new THREE.MeshStandardMaterial({ map: art.board, metalness: 0, roughness: 0.58 }),
    back: new THREE.MeshStandardMaterial({ map: art.back, metalness: 0.25, roughness: 0.6 }),
    cell: new THREE.MeshPhysicalMaterial({ map: art.cell, metalness: 0.5, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x120a26, metalness: 0.2, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }),
    xband: new THREE.MeshStandardMaterial({ map: art.x, metalness: 0.45, roughness: 0.4 }), sband: new THREE.MeshStandardMaterial({ map: art.s, metalness: 0.45, roughness: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc8b98c, metalness: 0.9, roughness: 0.34, side: THREE.DoubleSide }),
  };
  /* parts are gathered by material and joined, so the whole spacecraft is a dozen draws */
  const pile = {}, put = (mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), k = g.index ? g.toNonIndexed() : g.clone(); k.applyMatrix4(m); for (const n of Object.keys(k.attributes)) if (!["position", "normal", "uv"].includes(n)) k.deleteAttribute(n); (pile[mat] ||= []).push(k); };
  const box = (w, h, d, r = 0.0008) => (Math.min(w, h, d) < r * 2.2 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, r)), tube = (r1, r2, l, n = 40, open = false) => new THREE.CylinderGeometry(r1, r2, l, n, 1, open);
  const { x: X, y: Y, z: Z } = SIZE, r = 0.0085, hx = X / 2, hy = Y / 2, hz = Z / 2;

  put("dark", box(X - 0.012, Y - 0.006, Z - 0.006, 0.001));
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) { put("metal", box(X, r, r, 0.0012), 0, sy * (hy - r / 2), sz * (hz - r / 2)); for (const sx of [-1, 1]) put("metal", tube(0.0026, 0.0026, 0.005, 20), sx * (hx + 0.002), sy * (hy - r / 2), sz * (hz - r / 2), 0, 0, Math.PI / 2); }
  for (const sx of [-1, 1]) { for (const sz of [-1, 1]) put("metal", box(0.007, Y - 2 * r, 0.0065), sx * (hx - 0.0045), 0, sz * (hz - 0.0033)); for (const sy of [-1, 1]) put("metal", box(0.007, 0.0065, Z - 2 * r), sx * (hx - 0.0045), sy * (hy - 0.0033), 0); }
  for (const x of [-X / 6, X / 6]) for (const sy of [-1, 1]) put("metal", box(0.0075, 0.0022, Z - 2 * r, 0.0005), x, sy * (hy - 0.0012), 0);
  /* screws along the rails */
  const screw = tube(0.0019, 0.0019, 0.0011, 14); for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 9; i++) { const x = -hx + 0.012 + (i * (X - 0.024)) / 8; put("dark", screw, x, sy * (hy + 0.0002), sz * (hz - r / 2)); put("dark", screw, x, sy * (hy - r / 2), sz * (hz + 0.0002), Math.PI / 2); }

  /* side walls: radiator, access panel, gold tape, sun sensors */
  for (const sy of [-1, 1]) {
    put("white", box(0.094, 0.0016, 0.07, 0.0006), -X / 3 + 0.006, sy * (hy - 0.0022), 0); put("dark", box(0.094, 0.0016, 0.07, 0.0006), 0, sy * (hy - 0.0022), 0); put("gold", box(0.094, 0.0014, 0.07, 0.0006), X / 3 - 0.006, sy * (hy - 0.0024), 0);
    put("metal", box(0.03, 0.002, 0.018, 0.0006), 0.012, sy * (hy - 0.0008), 0.008); put("black", box(0.022, 0.0022, 0.004, 0.0004), 0.012, sy * (hy - 0.0004), 0.008);
    for (const x of [-0.034, 0.036]) { put("white", box(0.009, 0.0026, 0.009, 0.0005), x, sy * hy, -0.018); put("black", tube(0.0022, 0.0022, 0.0008, 18), x, sy * (hy + 0.0015), -0.018); }
  }
  /* the +x end: antenna. The -x end: connectors, and four tape antennas */
  put("xband", box(0.004, 0.082, 0.082, 0.0008), hx - 0.001, 0, 0); put("white", box(0.0016, 0.05, 0.07, 0.0005), hx - 0.002, 0.072, 0); put("white", box(0.0016, 0.05, 0.07, 0.0005), hx - 0.002, -0.072, 0);
  put("white", box(0.0016, Y - 0.024, Z - 0.022, 0.0005), -hx + 0.0025, 0, 0); put("dark", box(0.0052, 0.05, 0.05, 0.0012), -hx + 0.0004, 0, 0); for (const [y, z] of [[-0.065, 0.014], [-0.065, -0.014], [0.065, 0]]) { put("gold", tube(0.0048, 0.0048, 0.006, 20), -hx - 0.001, y, z, 0, 0, Math.PI / 2); put("black", tube(0.003, 0.003, 0.0065, 16), -hx - 0.0014, y, z, 0, 0, Math.PI / 2); }
  for (const [ay, az] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { /* a steel tape measure is what most teams really use */
    const n = 20, w = 0.0058, L = 0.168, v = [], uv = [], ix = [], dy = ay * 0.86, dz = az * 0.51; for (let i = 0; i <= n; i++) { const t = (i / n) * L, sag = 0.014 * (i / n) ** 2; for (const k of [-1, 1]) { v.push(-hx - 0.004 - sag, ay * 0.02 + dy * t - (k * w * dz) / 2, az * 0.02 + dz * t + (k * w * dy) / 2); uv.push((k + 1) / 2, i / n); } if (i < n) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); put("steel", g);
  }

  /* -z face: the camera, an antenna, a star tracker and a radiator */
  const [cx] = PARTS.camera; put("white", box(X - 0.02, Y - 0.02, 0.0016, 0.0005), 0, 0, -hz + 0.002); put("dark", box(0.118, 0.118, 0.007, 0.002), cx, 0, -hz - 0.0015);
  put("metal", tube(0.0505, 0.0505, 0.006, 72), cx, 0, -hz - 0.007, Math.PI / 2); put("black", tube(0.047, 0.047, 0.018, 72, true), cx, 0, -hz - 0.0135, Math.PI / 2); put("metal", new THREE.TorusGeometry(0.0472, 0.0014, 12, 72), cx, 0, -hz - 0.0222);
  put("black", tube(0.0462, 0.043, 0.02, 72, true).scale(-1, 1, 1), cx, 0, -hz - 0.012, Math.PI / 2); put("glass", new THREE.SphereGeometry(0.075, 64, 24, 0, 2 * Math.PI, 0, 0.6).rotateX(-Math.PI / 2), cx, 0, -hz + 0.0575); put("black", tube(0.0135, 0.0135, 0.002, 40), cx, 0, -hz - 0.0185, Math.PI / 2);
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; put("dark", tube(0.0014, 0.0014, 0.001, 10), cx + 0.0488 * Math.cos(a), 0.0488 * Math.sin(a), -hz - 0.0103, Math.PI / 2); }
  put("sband", box(0.07, 0.07, 0.004, 0.0008).rotateX(Math.PI), -0.076, -0.052, -hz - 0.001); put("dark", box(0.052, 0.052, 0.01, 0.002), -0.078, 0.055, -hz - 0.003); put("black", tube(0.0225, 0.0145, 0.03, 48, true), -0.078, 0.055, -hz - 0.022, Math.PI / 2); put("black", tube(0.0145, 0.0225, 0.0298, 48, true).scale(-1, 1, 1), -0.078, 0.055, -hz - 0.022, -Math.PI / 2); put("glass", new THREE.SphereGeometry(0.0132, 32, 16), -0.078, 0.055, -hz - 0.009);

  /* cells: on the top of the body, and on two folding panels each side */
  const cellW = 0.0782, cellH = 0.0386, cut = 0.0085, gx = 0.0796, gy = 0.0399, shape = new THREE.Shape(); shape.moveTo(-cellW / 2 + cut, -cellH / 2); shape.lineTo(cellW / 2 - cut, -cellH / 2); shape.lineTo(cellW / 2, -cellH / 2 + cut); shape.lineTo(cellW / 2, cellH / 2); shape.lineTo(-cellW / 2, cellH / 2); shape.lineTo(-cellW / 2, -cellH / 2 + cut); shape.closePath();
  const cellG = new THREE.ShapeGeometry(shape); { const p = cellG.attributes.position, t = cellG.attributes.uv; for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i) / cellW + 0.5, p.getY(i) / cellH + 0.5); }
  const spots = [], grid = (y0, z) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) spots.push([(i - 1.5) * gx, y0 + (j - 2) * gy, z, j % 2]); };
  put("board", box(X - 0.012, Y - 0.014, 0.0018, 0.0004), 0, 0, hz + 0.0004); grid(0, hz + 0.00155);
  const { w: ww, l: wl, gap, t: wt } = WING, zw = hz - 0.004;
  for (const s of [-1, 1]) for (let k = 0; k < WING.panels; k++) {
    const y = s * (hy + gap + ww / 2 + k * (ww + gap)); put("board", box(wl, ww, wt / 2, 0.0002), 0, y, zw + wt / 4); put("back", box(wl, ww, wt / 2, 0.0002).rotateX(Math.PI), 0, y, zw - wt / 4); grid(y, zw + wt / 2 + 0.0004);
    for (const e of [-1, 1]) put("metal", box(0.0022, ww, 0.0034, 0.0005), e * (wl / 2 + 0.0008), y, zw); if (k === WING.panels - 1) put("metal", box(wl, 0.0022, 0.0034, 0.0005), 0, y + s * (ww / 2 + 0.0008), zw);
    for (const x of [-0.105, 0.105]) { const yh = s * (hy + gap / 2 + k * (ww + gap)); put("metal", tube(0.0028, 0.0028, 0.034, 20), x, yh, zw - 0.0015, 0, 0, Math.PI / 2); for (const e of [-1, 1]) put("metal", box(0.026, 0.013, 0.0024, 0.0006), x, yh + e * 0.0085, zw - 0.0024); for (const e of [-1, 1]) for (const d of [-0.008, 0.008]) put("dark", tube(0.0013, 0.0013, 0.0006, 10), x + d, yh + e * 0.0105, zw - 0.0038, Math.PI / 2); }
  }
  const cells = new THREE.InstancedMesh(cellG, M.cell, spots.length), m4 = new THREE.Matrix4(), tint = new THREE.Color(); spots.forEach(([x, y, z, flip], i) => { m4.makeRotationZ(flip ? Math.PI : 0).setPosition(x, y, z); cells.setMatrixAt(i, m4); const v = 0.86 + rnd() * 0.24; cells.setColorAt(i, tint.setRGB(v, v, 0.94 + rnd() * 0.1)); });
  cells.castShadow = false; cells.receiveShadow = true; root.add(cells);

  for (const [k, list] of Object.entries(pile)) { const mesh = new THREE.Mesh(mergeGeometries(list), M[k]); mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh); list.forEach((g) => g.dispose()); }

  /* body axes: thin lines that the spacecraft can hide */
  const axes = new THREE.Group(), axisMat = ["#ff5c5c", "#46e07f", "#5b9dff"].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true })), reach = [0.36, 0.3, 0.3];
  axisMat.forEach((mat, i) => { const L = reach[i], a = new THREE.Mesh(tube(0.00155, 0.00155, L, 10), mat), h = new THREE.Mesh(new THREE.ConeGeometry(0.0085, 0.03, 20), mat), g = new THREE.Group(); a.position.y = L / 2; h.position.y = L; g.add(a, h); if (i === 0) g.rotation.z = -Math.PI / 2; if (i === 2) g.rotation.x = Math.PI / 2; axes.add(g); });
  root.add(axes);
  /* is a point hidden behind the body or the wings, seen from `eye`? All in body axes */
  const slabs = [[hx, hy, hz, 0], [WING.l / 2, hy + 2 * (WING.w + WING.gap), 0.003, zw]], hides = (eye, p) => slabs.some(([a, b, d, z]) => { let t0 = 0, t1 = 0.999; const lo = [-a, -b, z - d], hi = [a, b, z + d]; for (let i = 0; i < 3; i++) { const dir = p[i] - eye[i]; if (Math.abs(dir) < 1e-9) { if (eye[i] < lo[i] || eye[i] > hi[i]) return false; continue; } let q = (lo[i] - eye[i]) / dir, r2 = (hi[i] - eye[i]) / dir; if (q > r2) [q, r2] = [r2, q]; t0 = Math.max(t0, q); t1 = Math.min(t1, r2); if (t0 > t1) return false; } return true; });
  return { root, axes, axisMat, hides, tips: [[reach[0] + 0.034, 0, 0], [0, reach[1] + 0.034, 0], [0, 0, reach[2] + 0.034]], dispose() { root.traverse((o) => o.geometry?.dispose()); Object.values(M).forEach((m) => m.dispose()); axisMat.forEach((m) => m.dispose()); Object.values(art).forEach((t) => t.dispose()); } };
}
