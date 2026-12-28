import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Page } from "../../components/SiteChrome.jsx";
import Seg from "../../components/Seg.jsx";
import Early from "../../components/Early.jsx";
import Wip from "../../components/Wip.jsx";
import { useTitle } from "../../lib/hooks.js";
import { COLORS, makeFilm } from "../../lib/film/film.js";
import { JOBS } from "../../lib/film/jobs.js";
import { LETTERS, loadLetters } from "./letters.js";
import { MOST, TITLE, newJob, placesFor, readSpec, sameDay, writeSpec } from "./spec.js";
import { SIZES, saveFilm, whichVideo } from "./save.js";
import madeEarlier from "../../assets/next/mission-film-dark.mp4?url";
import itsStill from "../../assets/next/mission-film-dark.webp?url";
import "./film.css";

const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const ADD = Object.keys(JOBS), HOLD = [["short", "Short"], ["normal", "Normal"], ["long", "Long"]];
const POSTER = 23.8; // a good moment to wait on, before anyone presses play
const can3D = () => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } };

export default function Film() {
  useTitle("Make a film of your mission");
  const [params, setParams] = useSearchParams(), [spec, setSpec] = useState(() => readSpec(params));
  const [letters, setLetters] = useState(LETTERS[0].id), [axes, setAxes] = useState(true), [stamp, setStamp] = useState(true), [logo, setLogo] = useState(null);
  const jobsKey = JSON.stringify([spec.jobs, spec.date]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the title is drawn on top, so typing it doesn't plan the lap again
  const fresh = useMemo(() => makeFilm(spec), [jobsKey]);
  const [film, setFilm] = useState(fresh); if (fresh && fresh !== film) setFilm(fresh); // when nothing fits, keep showing the last film that did
  const change = useCallback((patch) => setSpec((s) => ({ ...s, ...patch })), []);
  useEffect(() => { const id = setTimeout(() => setParams(writeSpec(spec), { replace: true, preventScrollReset: true }), 500); return () => clearTimeout(id); }, [spec, setParams]);

  const box = useRef(null), canvas = useRef(null), kit = useRef({ stage: null, fonts: null, time: POSTER, playing: false, cap: 1280, drawn: 0 }), slider = useRef(null), clock = useRef(null);
  const [state, setState] = useState("loading"), [playing, setPlaying] = useState(false), [started, setStarted] = useState(false), [now, setNow] = useState(0), [saving, setSaving] = useState(null);
  const latest = useRef({}); useEffect(() => { latest.current = { film, title: spec.title, axes, stamp, logo, saving }; });

  const draw = useCallback(() => {
    const k = kit.current, { film: f, title, stamp: st, logo: lg, saving: busy } = latest.current; if (!k.stage || !k.fonts || !f || busy) return;
    const w = Math.max(320, Math.min(k.cap, Math.round((box.current?.clientWidth || 640) * Math.min(2, window.devicePixelRatio || 1)))) & ~1; k.stage.size(w, Math.round((w * 9) / 16) & ~1);
    k.stage.render(f, Math.min(k.time, f.length), { fonts: k.fonts, title, stamp: st, logo: lg, axes: latest.current.axes });
  }, []);
  const tell = useCallback((t) => { const f = latest.current.film; if (!f) return; if (slider.current) { slider.current.value = t; slider.current.style.setProperty("--at", `${(t / f.length) * 100}%`); slider.current.setAttribute("aria-valuetext", `${clockText(t)}, ${where(f, t)}`); } if (clock.current) clock.current.textContent = `${clockText(t)} / ${clockText(f.length)}`; setNow((n) => { const s = f.clock.segs.findIndex((g) => t < g.s1); return s < 0 ? f.clock.segs.length - 1 : s === n ? n : s; }); }, []);

  /* the renderer: one for the life of the page. "flat" means no 3D here, "lost" means a file didn't arrive */
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let gone = false; const k = kit.current;
    (async () => { if (!can3D()) { setState("flat"); return; } try { const [{ makeStage }, L] = await Promise.all([import("./stage/stage.js"), loadLetters(LETTERS[0].id)]); if (gone) return; const small = window.innerWidth < 720; const stage = await makeStage(canvas.current, { sharp: small ? 10 : 24, shadow: small ? 1024 : 2048 }); if (gone) return stage.dispose(); k.stage = stage; k.fonts = L; setState("ready"); } catch (e) { console.error(e); if (!gone) setState("lost"); } })();
    return () => { gone = true; k.stage?.dispose(); k.stage = null; };
  }, [tries]);
  useEffect(() => { if (state !== "ready" || !film) return undefined; let on = true; kit.current.time = Math.min(kit.current.time, film.length - 0.1); draw(); tell(kit.current.playing || started ? kit.current.time : 0); kit.current.stage.sharpen(film).then(() => on && draw()).catch(() => {}); return () => { on = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps -- a new film, not a new moment
  }, [state, film, draw, tell]);
  useEffect(() => { if (state === "ready") draw(); }, [state, spec.title, axes, stamp, logo, saving, draw]);
  useEffect(() => { let on = true; if (state === "ready") loadLetters(letters).then((L) => { if (on) { kit.current.fonts = L; draw(); } }); return () => { on = false; }; }, [letters, state, draw]);
  useEffect(() => { const o = new ResizeObserver(() => draw()); if (box.current) o.observe(box.current); return () => o.disconnect(); }, [draw]);

  /* playing. If the machine can't keep up it draws a smaller picture, so the film keeps its pace */
  useEffect(() => {
    if (!playing) return undefined; const k = kit.current; k.playing = true; let id, last = performance.now(), slow = 0;
    const step = (t) => { const dt = Math.min(0.1, (t - last) / 1000); last = t; k.time += dt; const f = latest.current.film; if (k.time >= f.length) { k.time = f.length; draw(); tell(k.time); setPlaying(false); return; } draw(); tell(k.time); slow = dt > 0.045 ? slow + 1 : Math.max(0, slow - 1); if (slow > 14 && k.cap > 640) { k.cap = k.cap > 960 ? 960 : 640; slow = 0; } id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => { cancelAnimationFrame(id); k.playing = false; };
  }, [playing, draw, tell]);
  const toggle = useCallback(() => { const k = kit.current, f = latest.current.film; if (!f || !k.stage || latest.current.saving) return; if (!playing && (!started || k.time >= f.length - 0.05)) k.time = 0; setStarted(true); setPlaying((p) => !p); }, [playing, started]);
  const jump = useCallback((t) => { const k = kit.current; k.time = Math.max(0, Math.min(latest.current.film.length, t)); setStarted(true); draw(); tell(k.time); }, [draw, tell]);

  const set = (i, patch) => change({ jobs: spec.jobs.map((j, k) => (k === i ? { ...j, ...patch } : j)) }), move = (i, by) => { const jobs = [...spec.jobs], [j] = jobs.splice(i, 1); jobs.splice(i + by, 0, j); change({ jobs }); };
  const pickLogo = async (e) => { const file = e.target.files?.[0]; if (!file) return; try { setLogo(await createImageBitmap(file)); } catch { setLogo(null); } };
  const times = film ? Object.fromEntries(film.list.map((l) => [l.n - 1, l.when])) : {}, full = typeof document !== "undefined" && document.fullscreenEnabled;

  return (
    <Page>
      <div className="wrap fm-wrap">
        <header className="fm-top"><Early part="goal" /><h1>Make a film of your mission <Wip /></h1><p className="lede">Pick the jobs. It finds a real lap where they all fit, turns the spacecraft smoothly from one to the next, and flies the camera for you.</p></header>
        <section className="fm-player" aria-label="The film">
          <div className="fm-screen" ref={box}>
            <canvas key={tries} ref={canvas} hidden={state === "flat"} aria-label={film ? `A film called ${spec.title}. ${film.list.map((l) => `${l.name}, ${l.what}`).join(". ")}.` : "No film yet"} role="img" onClick={toggle} />
            {state === "loading" && <p className="fm-note" role="status">Loading the Earth and 101,156 stars</p>}
            {state === "flat" && <video src={madeEarlier} poster={itsStill} controls muted loop playsInline preload="metadata" aria-label="Part of a film made earlier: a CubeSat charges, takes a photo and sends it home" />}
            {state === "lost" && <div className="fm-note" role="alert"><p>The Earth didn&apos;t load. Check your connection.</p><button type="button" className="btn" onClick={() => { setState("loading"); setTries((n) => n + 1); }}>Try again</button></div>}
            {state === "ready" && !started && !saving && <button type="button" className="fm-start" onClick={toggle}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>Play</button>}
          </div>
          {state === "flat" && <p className="fm-flat" role="status">This browser can&apos;t draw 3D, so here&apos;s part of a film made earlier. You can still plan yours. The address holds your jobs, so open it on another device to watch it.</p>}
          {film && state !== "flat" && <Transport film={film} playing={playing} toggle={toggle} jump={jump} now={now} slider={slider} clock={clock} full={full ? () => box.current.requestFullscreen() : null} busy={!!saving || state !== "ready"} />}
          {!fresh && <p className="fm-bad" role="alert">Those jobs don&apos;t fit on any lap that day. Try another place, or take one out. You&apos;re still seeing the last film that worked.</p>}
        </section>
        <div className="fm-side">
          <section className="fm-card" aria-labelledby="fm-jobs"><h2 id="fm-jobs">Jobs</h2>
            <ol className="fm-jobs">{spec.jobs.map((j, i) => { const places = placesFor(j.kind), name = JOBS[j.kind].name; return (
              <li key={i} style={{ "--c": COLORS[j.kind] }}>
                <div className="fm-job"><span className="fm-n" aria-hidden="true">{i + 1}</span><strong>{name}</strong><span className="fm-when">{times[i]}</span>
                  <span className="fm-act"><button type="button" onClick={() => move(i, -1)} disabled={!i} aria-label={`Move ${name} earlier`}><Arrow /></button><button type="button" onClick={() => move(i, 1)} disabled={i === spec.jobs.length - 1} aria-label={`Move ${name} later`}><Arrow down /></button><button type="button" onClick={() => change({ jobs: spec.jobs.filter((_, k) => k !== i) })} disabled={spec.jobs.length < 2} aria-label={`Take out ${name}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button></span></div>
                <div className="fm-pick">{places && <select value={j.place} onChange={(e) => set(i, { place: e.target.value })} aria-label={`${name}: where`}>{places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}{!places && <span className="fm-what">{JOBS[j.kind].says}</span>}
                  <select value={j.hold} onChange={(e) => set(i, { hold: e.target.value })} aria-label={`${name}: how long it's on screen`}>{HOLD.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
              </li>); })}</ol>
            {spec.jobs.length < MOST ? <div className="fm-add" role="group" aria-label="Add a job"><span>Add</span>{ADD.map((k) => <button key={k} type="button" onClick={() => change({ jobs: [...spec.jobs, newJob(k)] })} style={{ "--c": COLORS[k] }}>{JOBS[k].name}</button>)}</div> : <p className="dim small">Six jobs is the most a film can hold.</p>}
          </section>
          <section className="fm-card" aria-labelledby="fm-look"><h2 id="fm-look">Look</h2>
            <label className="fm-field"><span>Title</span><input type="text" value={spec.title} maxLength={TITLE} onChange={(e) => change({ title: e.target.value })} /></label>
            <label className="fm-field"><span>Date</span><input type="date" value={spec.date} min="2020-01-01" max="2099-12-31" onChange={(e) => sameDay(e.target.value) && change({ date: e.target.value })} /></label>
            <fieldset className="fm-letters"><legend>Lettering</legend>{LETTERS.map((l) => <label key={l.id}><input type="radio" name="letters" checked={letters === l.id} onChange={() => setLetters(l.id)} /><span><strong>{l.name}</strong><small>{l.from}</small></span></label>)}</fieldset>
            <div className="fm-ticks"><label><input type="checkbox" checked={axes} onChange={(e) => setAxes(e.target.checked)} />Body axes</label><label><input type="checkbox" checked={stamp} onChange={(e) => setStamp(e.target.checked)} />Date and speed</label></div>
            <label className="fm-field"><span>Your logo</span><input type="file" accept="image/png,image/svg+xml,image/webp,image/jpeg" onChange={pickLogo} /></label><p className="dim small">It goes in the top right corner. It stays on this device.</p>
          </section>
          <Save kit={kit} film={film} title={spec.title} stamp={stamp} axes={axes} logo={logo} saving={saving} setSaving={(v) => { if (v) setPlaying(false); setSaving(v); }} ready={state === "ready"} />
        </div>
        <p className="fm-credits">Earth and city lights: NASA Blue Marble and Black Marble. Milky Way: NASA/Goddard Scientific Visualization Studio, from Gaia data (ESA). Stars: Hipparcos, through <a href="https://github.com/ofrohn/d3-celestial">d3-celestial</a>. The spacecraft and its orbit are made up. The Sun, the stars, the places and the turns are worked out. <a href="/assets/third-party.txt">Licenses</a>. Want to line up turns by hand? <Link to="/scenes">Open Scenes</Link>.</p>
      </div>
    </Page>
  );
}

const Arrow = ({ down }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={down ? "M12 5v14M6 13l6 6 6-6" : "M12 19V5M6 11l6-6 6 6"} /></svg>;
const nameOf = (film, g) => (g.kind === "intro" ? "Opening" : g.kind === "outro" ? "Closing" : g.kind === "turn" ? `${Math.round(film.plan.turns[g.turn].angle)}°` : film.plan.jobs[g.job].quiet ? "Waiting" : JOBS[film.plan.jobs[g.job].kind].name);
const numberOf = (film, g) => (g.job != null && !film.plan.jobs[g.job].quiet ? 1 + film.plan.jobs.slice(0, g.job).filter((j) => !j.quiet).length : "");
const where = (film, t) => { const g = film.clock.segs.find((q) => t < q.s1) || film.outro, n = nameOf(film, g); return g.kind === "turn" ? `turning ${n}` : n; };

function Transport({ film, playing, toggle, jump, now, slider, clock, full, busy }) {
  return (
    <div className="fm-bar">
      <div className="fm-parts">{film.clock.segs.map((g, i) => <button key={i} type="button" className={`fm-part fm-${g.kind}`} aria-current={i === now ? "true" : undefined} aria-label={g.kind === "turn" ? `Go to the turn of ${nameOf(film, g)}` : numberOf(film, g) ? `Go to job ${numberOf(film, g)}, ${nameOf(film, g)}` : `Go to ${nameOf(film, g)}`} style={{ flexGrow: g.S, "--c": g.job != null ? COLORS[film.plan.jobs[g.job].kind] : undefined }} disabled={busy} onClick={() => jump(g.s0 + (g.kind === "hold" ? 0.02 : 0))}><span className="fm-all">{nameOf(film, g)}</span><span className="fm-few" aria-hidden="true">{numberOf(film, g)}</span></button>)}</div>
      <input ref={slider} className="fm-slide" type="range" min="0" max={film.length} step="0.05" defaultValue="0" aria-label="Moment in the film" disabled={busy} onChange={(e) => jump(+e.target.value)} />
      <div className="fm-keys"><button type="button" className="fm-play" onClick={toggle} disabled={busy}>{playing ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>}{playing ? "Pause" : "Play"}</button><span className="fm-time num" ref={clock}>0:00 / {clockText(film.length)}</span>{full && <button type="button" className="fm-full" onClick={full}>Full screen</button>}</div>
    </div>
  );
}

function Save({ kit, film, title, stamp, axes, logo, saving, setSaving, ready }) {
  const [size, setSize] = useState("1080p"), [done, setDone] = useState(null), [note, setNote] = useState(""), stop = useRef(false), link = useRef(null);
  useEffect(() => () => { stop.current = true; }, []);
  useEffect(() => () => { if (done) URL.revokeObjectURL(done.url); }, [done]);
  const go = async () => {
    setNote(""); setDone(null); stop.current = false; setSaving({ part: 0 }); let lock = null;
    try {
      const codec = await whichVideo(size, 30); if (!codec) { setNote("This browser can't make video. Chrome, Edge and Safari can."); return; }
      lock = await navigator.wakeLock?.request("screen").catch(() => null);
      const k = kit.current, file = await saveFilm({ stage: k.stage, film: { ...film, title }, look: { fonts: k.fonts, title, stamp, axes, logo }, size, fps: 30, codec, onStep: (part, left) => setSaving({ part, left }), stopped: () => stop.current });
      if (!file) { setNote("Stopped. Nothing was saved."); return; }
      const url = URL.createObjectURL(file); setDone({ url, file, share: !!navigator.canShare?.({ files: [file] }) }); if (codec !== "avc") setNote(`Made with ${codec.toUpperCase()}, because this browser can't make H.264. PowerPoint may not open it.`); setTimeout(() => link.current?.click(), 50);
    } catch (e) { console.error(e); setNote("Something went wrong while saving. A smaller size often works."); } finally { lock?.release?.(); setSaving(null); }
  };
  const left = saving?.left ? (saving.left > 90 ? `about ${Math.round(saving.left / 60)} minutes left` : `about ${Math.max(1, Math.round(saving.left / 5) * 5)} seconds left`) : "";
  return (
    <section className="fm-card fm-save" aria-labelledby="fm-save"><h2 id="fm-save">Save</h2>
      <Seg label="Size" value={size} onChange={setSize} options={Object.keys(SIZES).map((s) => [s, s])} />
      {saving ? <><progress max="1" value={saving.part} aria-label="Saving the film" /><p className="fm-left" role="status">{Math.round(saving.part * 100)}%{left && `, ${left}`}</p><button type="button" className="btn" onClick={() => { stop.current = true; }}>Stop</button></> : <button type="button" className="btn primary" onClick={go} disabled={!ready || !film}>Save as MP4</button>}
      {done && <p className="fm-done" role="status">Saved. {(done.file.size / 1e6).toFixed(0)} MB. <a ref={link} href={done.url} download={done.file.name}>Save it again</a>{done.share && <> or <button type="button" className="fm-link" onClick={() => navigator.share({ files: [done.file] }).catch(() => {})}>share it</button></>}</p>}
      {note && <p className="fm-left" role="status">{note}</p>}
      <p className="dim small">It&apos;s made on this device and nothing is uploaded. Keep this tab open while it works.</p>
    </section>
  );
}
