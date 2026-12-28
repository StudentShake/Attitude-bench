/**
 * hud.js: the thin lines and the words, drawn on two plain canvases. One goes behind the spacecraft (its path, beams,
 * rings on the ground), the other on top of everything (words, chart, date). Drawn at the film's own size, so the
 * lettering is as sharp in a 4K export as it is in the preview. All measures are for a frame 1080 high.
 */
import { onScreen } from "../../../lib/film/camera.js";
import { COLOURS } from "../../../lib/film/film.js";
import { RE, TAU, add, clamp, clear, ease, len, mix, placeAt, scale } from "../../../lib/film/world.js";
import { cross, dot, unit } from "../../../lib/frames.js";
import { RAD } from "../../../lib/attitude.js";
import { PARTS } from "./craft.js";

const INK = "#f3f6fc", DIM = "#aeb9cf";
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

export function drawUnder(c, W, H, film, f) {
  const k = H / 1080, cam = f.cam, { orbit } = film.plan, sc = orbit.pos(f.t);
  c.clearRect(0, 0, W, H); c.lineCap = "round"; c.lineJoin = "round";
  const px = (p) => p && [((p[0] + 1) / 2) * W, ((1 - p[1]) / 2) * H], see = (p) => px(onScreen(cam, add(p, cam.pos, -1)));
  const line = (pts, colour, w, a) => { if (a <= 0.004 || pts.length < 2) return; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.strokeStyle = rgba(colour, a); c.lineWidth = w * k; c.stroke(); };
  /* a curve in space, broken wherever the Earth is in front of it */
  const curve = (points, colour, w, a) => { let run = []; for (const p of points) { const q = clear(cam.pos, p) ? see(p) : null; if (q && Math.abs(q[0] - W / 2) < W * 2 && Math.abs(q[1] - H / 2) < H * 3) run.push(q); else { line(run, colour, w, a); run = []; } } line(run, colour, w, a); };

  /* the lap itself, in the colour of the job done there. Close to the spacecraft it thins out, so it doesn't cut the picture in two */
  if (f.path > 0.01) {
    const P = film.period, t0 = f.t, off = []; for (let e = 0; e <= 1.0001; e += 1 / 90) off.push((P / 2) * e ** 2.4); const ts = [...off.slice(1).reverse().map((d) => t0 - d), ...off.map((d) => t0 + d)], first = film.plan.jobs[0].a - 0.02 * P;
    let run = [], kind = null; const flush = () => { if (run.length > 1) for (let i = 1; i < run.length; i++) { const [p, near] = run[i], [q] = run[i - 1]; line([q, p], kind ? COLOURS[kind] : "#8fa2c8", kind ? mix(2, 3.6, f.wide) : 1.6, f.path * (kind ? 0.95 : 0.42) * near); } run = []; };
    for (const t of ts) { const inLap = first + ((((t - first) % P) + P) % P), kd = film.kindAt(inLap), p = orbit.pos(t), ok = clear(cam.pos, p), q = ok ? see(p) : null, near = mix(clamp((len(add(p, sc, -1)) - 6) / 160), 1, f.wide); if (kd !== kind) { const last = run[run.length - 1]; flush(); kind = kd; if (last) run.push(last); } if (!q || Math.abs(q[0] - W / 2) > W * 2 || Math.abs(q[1] - H / 2) > H * 3) { flush(); continue; } run.push([q, near]); }
    flush();
  }

  const at = [((cam.at[0] + 1) / 2) * W, ((1 - cam.at[1]) / 2) * H], text = (s, x, y, colour, a, size = 22, align = "left") => { c.font = `600 ${size * k}px ${f.fonts.text}`; c.textAlign = align; c.textBaseline = "middle"; c.shadowColor = "rgba(0,0,0,.9)"; c.shadowBlur = 9 * k; c.fillStyle = rgba(colour, a); c.fillText(s, x, y); c.shadowBlur = 0; };
  /* a direction from the spacecraft, drawn as a thin line with a head on it */
  const nearPoint = (v) => { const o = scale(add(add(scale(cam.right, cam.at[0] * cam.tan * cam.aspect), cam.top, cam.at[1] * cam.tan), cam.back, -1), cam.near / Math.hypot(cam.at[0] * cam.tan * cam.aspect, cam.at[1] * cam.tan, 1)); return px(onScreen(cam, add(o, v))); };
  const pointer = (dir, metres, colour, a, name, from = 0) => { if (a <= 0.01) return; const p = nearPoint(scale(dir, metres)), o = nearPoint(scale(dir, from)); if (!p || !o) return; const d = Math.hypot(p[0] - o[0], p[1] - o[1]); if (d < 8 * k) return; const ux = (p[0] - o[0]) / d, uy = (p[1] - o[1]) / d; line([o, p], colour, 2.4, a); line([[p[0] - ux * 15 * k - uy * 6.5 * k, p[1] - uy * 15 * k + ux * 6.5 * k], p, [p[0] - ux * 15 * k + uy * 6.5 * k, p[1] - uy * 15 * k - ux * 6.5 * k]], colour, 2.4, a); text(name, p[0] + ux * 16 * k, p[1] + uy * 20 * k - 2 * k, colour, a, 23, ux < -0.35 ? "right" : ux > 0.35 ? "left" : "center"); };
  if (f.show.sun > 0.01) pointer(f.sun, 0.8, COLOURS.charge, f.show.sun, "to Sun");
  if (f.show.velocity > 0.01) pointer(orbit.ahead(f.t), 0.62, "#ffffff", f.show.velocity, "velocity");

  const body = (v) => [0, 1, 2].map((j) => f.Q[0][j] * v[0] + f.Q[1][j] * v[1] + f.Q[2][j] * v[2]); // body axes to space
  if (f.target && f.show.beam > 0.01) { /* the camera's square of ground */
    const p = f.target, g = placeAt(orbit, p, f.t), up = unit(g), away = unit(add(sc, g, -1)), side = unit(cross(away, up)), fwd = cross(up, side), h = 95, a = f.show.beam, from = nearPoint(body(PARTS.camera)) || at, col = COLOURS.photo;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => scale(unit(add(add(g, side, x * h), fwd, y * h)), RE)), q = corners.map((v) => (clear(cam.pos, v) ? see(v) : null));
    if (q.every(Boolean)) { c.beginPath(); q.forEach((v, i) => (i ? c.lineTo(...v) : c.moveTo(...v))); c.closePath(); c.fillStyle = rgba(col, 0.1 * a); c.fill(); line([...q, q[0]], col, 2.6, a); q.forEach((v) => { const gr = c.createLinearGradient(from[0], from[1], v[0], v[1]); gr.addColorStop(0, rgba(col, 0.75 * a)); gr.addColorStop(1, rgba(col, 0.28 * a)); c.strokeStyle = gr; c.lineWidth = 1.7 * k; c.beginPath(); c.moveTo(...from); c.lineTo(...v); c.stroke(); }); const low = Math.max(...q.map((v) => v[1])), high = Math.min(...q.map((v) => v[1])), mx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4; text(p.name, mx, low + 60 * k < H ? low + 27 * k : high - 25 * k, "#ffffff", a, 23, "center"); }
  }
  if (f.station && f.show.link > 0.01) { /* the station, with rings out to where it stops hearing you */
    const p = f.station, g = placeAt(orbit, p, f.t), up = unit(g), e1 = unit(cross(up, Math.abs(up[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), e2 = cross(up, e1), a = f.show.link, col = COLOURS.send, reach = Math.acos((RE * Math.cos(10 * RAD)) / (RE + 500)) - 10 * RAD;
    const ring = (psi) => { const out = []; for (let i = 0; i <= 120; i++) { const b = (i / 120) * TAU; out.push(scale(add(scale(up, Math.cos(psi)), add(scale(e1, Math.cos(b)), e2, Math.sin(b)), Math.sin(psi)), RE * 1.0005)); } return out; };
    for (const r of [0.2, 0.4, 0.6, 0.8]) curve(ring(reach * r), col, 1.8, a * mix(0.75, 0.4, r)); curve(ring(reach), col, 2.4, a * 0.8); const beat = ((f.s * 0.45) % 1); curve(ring(reach * beat), col, 2.6, a * 0.55 * (1 - beat));
    if (clear(cam.pos, scale(up, RE * 1.0004))) { const q = see(scale(up, RE)), from = nearPoint(body(PARTS.antenna)) || at; if (q) {
      const high = dot(unit(add(sc, g, -1)), up) > Math.sin(10 * RAD); const gr = c.createLinearGradient(...from, ...q); gr.addColorStop(0, rgba(col, 0.95 * a)); gr.addColorStop(1, rgba(col, 0.6 * a)); c.strokeStyle = gr; c.lineWidth = 2.2 * k; if (!high) { c.setLineDash([4 * k, 12 * k]); } c.beginPath(); c.moveTo(...from); c.lineTo(...q); c.stroke(); c.setLineDash([]);
      if (high) for (let i = 0; i < 7; i++) { const x = (i / 7 + f.s * 0.42) % 1; c.beginPath(); c.arc(mix(from[0], q[0], x), mix(from[1], q[1], x), 4.4 * k * (1 - 0.35 * x), 0, 7); c.fillStyle = rgba("#ffffff", a * Math.min(1, x * 6, (1 - x) * 6)); c.fill(); }
      c.beginPath(); c.arc(...q, 6.5 * k, 0, 7); c.fillStyle = rgba(col, a); c.fill(); c.strokeStyle = rgba("#06110a", a); c.lineWidth = 2 * k; c.stroke(); text(p.name, q[0], q[1] + 30 * k, "#ffffff", a, 23, "center"); } }
  }
  if (f.star && f.show.star > 0.01) { const q = px(onScreen(cam, f.star.dir)), a = f.show.star, col = COLOURS.star, from = nearPoint(body(PARTS.camera)) || at; if (q) { const d = Math.hypot(q[0] - from[0], q[1] - from[1]), r = 24 * k, e = [q[0] - ((q[0] - from[0]) / d) * r, q[1] - ((q[1] - from[1]) / d) * r]; line([from, e], col, 1.9, 0.7 * a); c.beginPath(); c.arc(...q, r, 0, 7); c.strokeStyle = rgba(col, a); c.lineWidth = 2.6 * k; c.stroke(); text(f.star.place.name, q[0] + 36 * k, q[1], "#ffffff", a, 24); } }
}

const pad = (n) => String(n).padStart(2, "0"), MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function drawOver(c, W, H, film, f, look) {
  const k = H / 1080, X = 72 * k, { display, text, mono } = f.fonts, cam = f.cam;
  c.clearRect(0, 0, W, H); c.textBaseline = "alphabetic"; c.textAlign = "left"; c.lineJoin = "round";
  const word = (s, x, y, size, colour, a, font = text, weight = 500, align = "left") => { if (a <= 0.004) return 0; c.font = `${weight} ${size * k}px ${font}`; c.textAlign = align; c.fillStyle = rgba(colour, a); c.shadowColor = `rgba(0,0,0,${0.85 * a})`; c.shadowBlur = 12 * k; c.fillText(s, x, y); c.shadowBlur = 0; return c.measureText(s).width; };

  /* a soft shade down the left, never a box: it comes and goes with the words */
  const shade = Math.max(f.words?.scrim || 0, f.turn?.a * 0.6 || 0, (f.title?.a || 0) * 0.55);
  if (shade > 0.01) { const w = W * 0.66, g = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(2,4,10,${0.74 * shade * (1 - ease(i / 10))})`); c.fillStyle = g; c.fillRect(0, 0, w, H); }

  if (look.stamp !== false) { const g = c.createRadialGradient(0, H, 0, 0, H, 620 * k); g.addColorStop(0, "rgba(2,4,10,.62)"); g.addColorStop(0.5, "rgba(2,4,10,.42)"); g.addColorStop(1, "rgba(2,4,10,0)"); c.fillStyle = g; c.fillRect(0, H - 620 * k, 620 * k, 620 * k); } // the date reads over snow too

  /* job names along the top */
  let x = X; const y = 62 * k;
  for (const p of f.chips) { if (p.a <= 0.01) continue; const col = COLOURS[p.kind], label = `${p.n}  ${p.name}`; c.font = `600 ${20 * k}px ${text}`; const w = c.measureText(label).width + 34 * k, h = 38 * k; c.save(); c.globalAlpha = p.a; c.beginPath(); c.roundRect(x, y - h / 2, w, h, h / 2); c.fillStyle = "rgba(6,10,20,.55)"; c.fill(); if (p.fill > 0.003) { c.save(); c.clip(); c.fillStyle = col; c.fillRect(x, y - h / 2, w * p.fill, h); c.restore(); } c.strokeStyle = p.fill > 0.5 ? col : "rgba(174,185,207,.55)"; c.lineWidth = 1.6 * k; c.beginPath(); c.roundRect(x, y - h / 2, w, h, h / 2); c.stroke();
    c.textBaseline = "middle"; c.fillStyle = "#d9e0ee"; c.fillText(label, x + 17 * k, y + 1 * k); if (p.fill > 0.003) { c.save(); c.beginPath(); c.rect(x, y - h, w * p.fill, h * 2); c.clip(); c.fillStyle = "#0a0f1a"; c.fillText(label, x + 17 * k, y + 1 * k); c.restore(); } c.textBaseline = "alphabetic"; c.restore(); x += w + 11 * k; }

  const rise = (a) => (1 - a) * 10 * k;
  if (f.words) { const w = f.words, col = COLOURS[w.kind]; let yy = 172 * k; word(w.head, X - 2 * k, yy + rise(w.headA), 62, col, w.headA, display, 700); yy += 58 * k; for (const l of w.lines) { word(l.text, X, yy + rise(l.a), 29, INK, l.a); yy += 43 * k; }
    if (w.mark) { const m = w.mark; yy += 9 * k; if (m.a > 0.01) { c.fillStyle = rgba(col, m.a); c.fillRect(X, yy - 25 * k, 4 * k, 33 * k); let mx = X + 19 * k; m.parts.forEach((p, i) => { if (p) mx += word(p, mx, yy, 29, i === 1 ? col : INK, m.a, text, i === 1 ? 650 : 500); }); } }
    if (w.chart && w.chart.a > 0.01) drawChart(c, k, X, 640 * k, w.chart, col, f, word); }
  if (f.turn && f.turn.a > 0.01) { word(f.turn.text, X - 2 * k, 172 * k, 54, INK, f.turn.a, display, 700); word(f.turn.sub, X, 222 * k, 27, DIM, f.turn.a); }

  if (f.title) { const T = f.title, size = clamp(1560 / Math.max(12, T.text.length), 58, 104); word(T.text, X - 3 * k, 300 * k + rise(T.a), size, "#ffffff", T.a, display, 750); word(T.sub, X, 364 * k + rise(T.subA), 31, DIM, T.subA); T.list.forEach((l, i) => { const yy = (452 + i * 66) * k; if (l.a <= 0.01) return; c.beginPath(); c.arc(X + 19 * k, yy - 10 * k, 20 * k, 0, 7); c.fillStyle = rgba(COLOURS[l.kind], l.a); c.fill(); c.shadowBlur = 0; c.font = `700 ${23 * k}px ${text}`; c.textAlign = "center"; c.fillStyle = rgba("#0a0f1a", l.a); c.fillText(String(l.n), X + 19 * k, yy - 2 * k); const w = word(l.name, X + 58 * k, yy, 33, COLOURS[l.kind], l.a, text, 650); word(l.when ? `${l.what}, ${l.when === "start" ? "at the start" : l.when}` : l.what, X + 58 * k + w + 18 * k, yy, 25, DIM, l.a); }); }

  /* names on the body axes */
  if (f.show.axes > 0.02 && f.tips) for (let i = 0; i < 3; i++) { const p = f.tips[i]; if (p) word(["+X", "+Y", "+Z"][i], p[0], p[1] + 7 * k, 22, ["#ff7b7b", "#5fe690", "#7fb2ff"][i], f.show.axes * (p[2] ? 0 : 1), text, 650, "center"); }

  /* bottom left: which way space is, the date, and how fast time is running */
  if (look.stamp !== false) { const a = ease(f.s / 1.4) * 0.95, ox = X + 26 * k, oy = H - 132 * k, L = 34 * k; ["X", "Y", "Z"].forEach((n, i) => { const v = [cam.right[i], cam.top[i]], ex = ox + v[0] * L, ey = oy - v[1] * L; c.strokeStyle = `rgba(220,228,244,${0.85 * a})`; c.lineWidth = 1.7 * k; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ex, ey); c.stroke(); if (Math.hypot(...v) > 0.28) word(n, ox + v[0] * L * 1.42, oy - v[1] * L * 1.42 + 5 * k, 15, "#dce4f4", 0.9 * a, text, 500, "center"); });
    const d = new Date(f.date), sp = f.speed; word("Earth inertial axes", X, H - 72 * k, 17, "#dce4f4", a, mono, 400); word(`${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`, X, H - 48 * k, 17, "#dce4f4", a, mono, 400); word(`Time ×${sp < 10 ? sp.toFixed(1) : Math.round(sp)}   Example orbit, 500 km`, X, H - 24 * k, 17, "#aeb9cf", a, mono, 400); }
  if (look.logo) { const s = 118 * k, r = look.logo.width / look.logo.height, w = r > 1 ? s * Math.min(r, 2.4) : s, h = w / r; c.globalAlpha = ease(f.s / 1.2); c.drawImage(look.logo, W - 60 * k - w, 40 * k, w, h); c.globalAlpha = 1; }
}

function drawChart(c, k, x, y, d, col, f, word) {
  const w = 540 * k, h = 262 * k, a = d.a; c.save(); c.globalAlpha = a; c.beginPath(); c.roundRect(x, y, w, h, 12 * k); c.fillStyle = "rgba(7,11,22,.74)"; c.fill(); c.strokeStyle = "rgba(150,168,205,.28)"; c.lineWidth = 1.2 * k; c.stroke(); c.restore();
  word(d.title, x + 24 * k, y + 40 * k, 23, INK, a, f.fonts.text, 650);
  if (d.area) { const s = 300 * k, top = y + 66 * k, thinH = 7 * k, thin = { x: x + 34 * k, y: top + 52 * k }, W2 = 0.42 * s * 1.35, flat = { x: x + 320 * k, y: top }; c.globalAlpha = a; c.fillStyle = "#c4cede"; c.fillRect(thin.x, thin.y - thinH / 2 + 4 * k, W2 * 1.1, thinH * 0.42); c.fillStyle = col; c.fillRect(thin.x + W2 * 0.55 - 17 * k, thin.y - 11 * k, 34 * k, 22 * k); c.fillStyle = "#c4cede"; c.fillRect(flat.x, flat.y + 8 * k, W2 * 1.1, 62 * k * 1.15); c.fillStyle = "#96a4bd"; c.fillRect(flat.x + W2 * 0.55 - 21 * k, flat.y + 5 * k, 42 * k, 62 * k * 1.24); c.globalAlpha = 1;
    word("Edge-on", thin.x, y + 176 * k, 21, DIM, a, f.fonts.text); word(`${d.area.thin.toFixed(3)} m²`, thin.x, y + 208 * k, 27, col, a, f.fonts.text, 650); word("Face-on", flat.x, y + 176 * k, 21, DIM, a, f.fonts.text); word(`${d.area.flat.toFixed(3)} m²`, flat.x, y + 208 * k, 27, INK, a, f.fonts.text, 650); return; }
  const L = x + 64 * k, R = x + w - 24 * k, T = y + 62 * k, B = y + h - 44 * k, x0 = d.xs[0], x1 = d.xs[d.xs.length - 1], X = (v) => mix(L, R, (v - x0) / (x1 - x0)), Y = (v) => mix(B, T, v / d.top);
  c.save(); c.globalAlpha = a; for (const [p, q] of d.shade || []) { c.fillStyle = "rgba(120,140,190,.16)"; c.fillRect(X(p), T, X(q) - X(p), B - T); if (d.shadeName && X(q) - X(p) > 90 * k) word(d.shadeName, (X(p) + X(q)) / 2, T + 24 * k, 17, DIM, a, f.fonts.text, 500, "center"); }
  c.strokeStyle = "rgba(150,168,205,.22)"; c.lineWidth = 1 * k; for (const v of d.ticks) if (v <= d.top) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(R, Y(v)); c.stroke(); word(`${v}${d.unit === "°/s" ? "" : d.unit}`, L - 10 * k, Y(v) + 6 * k, 18, DIM, a, f.fonts.text, 500, "right"); } for (const v of d.xt) if (X(v) < R - 46 * k) word(String(v), X(v), B + 24 * k, 18, DIM, a, f.fonts.text, 500, "center"); word(d.xu, R, B + 24 * k, 17, DIM, a, f.fonts.text, 500, "right");
  if (d.limit) { c.setLineDash([7 * k, 6 * k]); c.strokeStyle = "#ff8b8b"; c.lineWidth = 1.7 * k; c.beginPath(); c.moveTo(L, Y(d.limit.y)); c.lineTo(R, Y(d.limit.y)); c.stroke(); c.setLineDash([]); word(d.limit.name, R - 4 * k, Y(d.limit.y) - 9 * k, 17, "#ffb0b0", a, f.fonts.text, 500, "right"); }
  const n = d.xs.length, m = Math.max(2, Math.round(n * d.draw)); c.beginPath(); for (let i = 0; i < m; i++) { if (i) c.lineTo(X(d.xs[i]), Y(d.ys[i])); else c.moveTo(X(d.xs[i]), Y(d.ys[i])); } c.strokeStyle = col; c.lineWidth = 3 * k; c.lineJoin = "round"; c.stroke(); c.lineTo(X(d.xs[m - 1]), B); c.lineTo(X(x0), B); c.closePath(); c.fillStyle = rgba(col, 0.13); c.fill();
  const v = clamp(d.now, x0, x1); let i = 0; while (i < n - 2 && d.xs[i + 1] < v) i++; const e = (v - d.xs[i]) / (d.xs[i + 1] - d.xs[i] || 1), yy = Y(mix(d.ys[i], d.ys[i + 1], clamp(e))); if (d.draw >= (i + 1) / n) { c.beginPath(); c.arc(X(v), yy, 7 * k, 0, 7); c.fillStyle = "#fff"; c.fill(); c.strokeStyle = col; c.lineWidth = 3 * k; c.stroke(); } c.restore();
}
