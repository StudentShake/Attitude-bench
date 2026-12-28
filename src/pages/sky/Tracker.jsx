import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import PhotoView from "./PhotoView.jsx";
import Seg from "../../components/Seg.jsx";
import NumField from "../../components/NumField.jsx";
import { Instrument, Cell } from "../../components/Instrument.jsx";
import { Mat } from "../../components/Mat.jsx";
import { Arrow, Check } from "../../components/Icons.jsx";
import { useTheme } from "../../lib/theme.js";
import { reduceMotion } from "../../lib/hooks.js";
import { fmt, deg as f } from "../../lib/format.js";
import { dcmToQuat, RAD } from "../../lib/attitude.js";
import { QToEA, QToSAR, toCourseQuat } from "../../lib/course.js";
import { apply, azEl, between, j2000ToEnu, pointingOf } from "../../lib/frames.js";
import { inPicture, measure } from "../../lib/satellites.js";
import { toCsv } from "../../lib/skyreport.js";
import { focalPixels } from "../../lib/exif.js";
import { constellation, figures, starName, starTable } from "../../data/stars.js";
import { SAMPLE } from "../../data/orbits.js";
import { openPicture } from "./picture.js";
import { compass, degs, moment, smallAngle } from "./say.js";
import { KSC, siteOf } from "./places.js";

/* The practice photo: a real place, a real minute, real orbits. Only the grain is made up. */
const PRACTICE = { w: 1200, h: 1600, f: 1109, k1: -0.012, look: { az: 2 * RAD, el: 45 * RAD, lean: -4 * RAD }, open: Date.UTC(2026, 11, 27, 23, 30, 18), seconds: 5, glow: 9, limit: 6 };
const TIPS = [
  ["Go somewhere dark", "Eight or so stars are enough, so a back garden can work. Away from the city is better."],
  ["Use night mode and hold still", "Lean the phone on something. Three seconds or more is good."],
  ["Fill the picture with sky", "Don't zoom. Keep trees, windows and street lights out if you can."],
  ["Use the original photo", "A screenshot, or a copy from a chat app, has lost the time, the place and the lens."],
];

/** The constellation nearest to where the lens points. */
function nearest(u) {
  let best = 9, id = "";
  for (const fig of figures()) for (const l of fig.lines) for (const p of l) { const a = between(p, u); if (a < best) { best = a; id = fig.id; } }
  return constellation(id);
}

/** What crossed the picture, and how far each streak is from its prediction. Satellites with a streak come first. */
function crossed(all, { Q, lens, others }, { w, h, open, seconds }, site) {
  const list = inPicture(all, { Q, lens, w, h }, open, seconds, site), off = measure(list, others, { Q, lens }, open, seconds, site);
  const rank = (s) => (s.off ? 0 : s.mid.lit ? 1 : 2);
  return list.map((s, i) => { const p = s.path.filter(Boolean), a = p[0], b = p[p.length - 1]; return { ...s, off: off[i], still: Math.hypot(b[0] - a[0], b[1] - a[1]) < 6 }; }).sort((a, b) => rank(a) - rank(b));
}
const MOST = 8;

function why(r) {
  if (r.why === "stopped") return ["Something went wrong while it was looking.", "Try the photo again."];
  if (r.sky > 95) return ["This doesn't look like a night sky.", "It's too bright to see stars in."];
  if (r.why === "few") { const n = r.spots.filter((p) => p.peak >= 6).length; return [n ? `Only ${n} ${n === 1 ? "spot stands" : "spots stand"} out clearly.` : "Nothing stands out from the background.", "It needs about eight stars. Try a longer exposure, or somewhere darker."]; }
  return [`${r.count} spots found, but no attitude puts them on known stars.`, "Leaves, windows and street lights look like stars to a tracker. So does a photo that's been cropped or straightened. Fill the picture with sky and try again."];
}

export default function Tracker({ worker, orbits, place, onNumbers, openFinder }) {
  const [photo, setPhoto] = useState(null);
  const [run, setRun] = useState({ state: "drawing", tried: 0 });
  const [stage, setStage] = useState(0);
  const [show, setShow] = useState({ names: true, figures: true, sats: true, axes: false });
  const [drag, setDrag] = useState(false);
  const file = useRef(null), timers = useRef([]), { send, stop } = worker;
  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms));
  const calm = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => calm, []);

  const draw = useCallback(() => {
    const site = siteOf(KSC);
    send({ job: "photo", photo: { ...PRACTICE, site }, stars: starTable(PRACTICE.open), orbits: SAMPLE }).then((p) => {
      setPhoto({ ...p, practice: true, open: PRACTICE.open, seconds: PRACTICE.seconds, place: KSC, f: PRACTICE.f * 1.03 });
      setRun({ state: "ready", tried: 0 });
    }, () => {});
  }, [send]);
  useEffect(() => { draw(); }, [draw]);
  const practice = () => { calm(); setStage(0); setRun({ state: "drawing", tried: 0 }); draw(); };

  const solve = useCallback((p) => {
    calm(); setStage(1); setRun({ state: "working", tried: 0, spots: [] });
    send({ job: "solve", w: p.w, h: p.h, data: p.data, f: p.f, ms: p.open || Date.now(), stars: starTable(p.open || Date.now()) }, { note: (n) => setRun((r) => ({ ...r, ...(n.spots ? { spots: n.spots, count: n.count } : { tried: n.tried }) })) })
      .then((r) => {
        setRun({ state: r.ok ? "solved" : "failed", tried: 1, spots: r.spots, count: r.count, answer: r });
        if (!r.ok) return;
        if (reduceMotion()) { setStage(3); return; }
        if (r.guess) later(900, () => setStage(2));
        later(r.guess ? 3100 : 900, () => setStage(3));
      }, () => setRun((r) => (r.state === "working" ? { ...r, state: "failed", answer: { why: "stopped", count: 0 } } : r)));
  }, [send]);

  const take = async (picked) => {
    if (!picked) return;
    calm(); stop(); setStage(0); setRun({ state: "opening", tried: 0 });
    try {
      const p = await openPicture(picked), x = p.exif;
      const open = x.taken === null || x.taken === undefined ? null : x.utc ? x.taken : x.taken + new Date(x.taken).getTimezoneOffset() * 60000;
      const mine = { ...p, name: picked.name, open, guessedZone: open !== null && !x.utc, seconds: x.exposure || 1, f: focalPixels(x, p.w, p.h), place: Number.isFinite(x.lat) && Number.isFinite(x.lon) ? { name: "from the photo", lat: x.lat, lon: x.lon, h: (x.alt || 0) / 1000 } : null };
      setPhoto(mine); solve(mine);
    } catch { setRun({ state: "unreadable", tried: 0 }); }
  };

  const { answer, spots = [] } = run, solved = run.state === "solved";
  const where = photo?.place || null, open = photo?.open ?? null;
  const sats = useMemo(() => (solved && where && open ? crossed(orbits.sats, answer, photo, siteOf(where)) : []), [solved, where, open, orbits, answer, photo]);
  useEffect(() => { if (solved) onNumbers({ Q: answer.Q, lens: answer.lens, w: photo.w, h: photo.h, practice: !!photo.practice }); }, [solved, answer, photo, onNumbers]);

  return (
    <div className="sky-track">
      <div className="sky-left">
        <div className={`sky-frame${drag ? " is-over" : ""}`} style={{ "--shape": photo ? photo.w / photo.h : 0.75 }} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}>
          {photo ? (
            <PhotoView photo={photo} stage={stage} spots={spots} answer={answer} sats={sats.slice(0, MOST)} show={show}
              label={photo.practice ? "A practice photo of the night sky with a few hundred stars and two short bright streaks" : "Your photo of the sky"}>
              {run.state === "ready" && <button type="button" className="btn primary sky-go" onClick={() => solve(photo)}>Find the stars</button>}
              {run.state === "working" && <Progress tried={run.tried} count={run.count} />}
            </PhotoView>
          ) : <div className="sky-photo sky-wait" role="status">{run.state === "unreadable" ? "" : "Taking a practice photo"}</div>}
        </div>
        {solved && <Seg className="sky-stages" label="How it got there" value={stage} onChange={(v) => { calm(); setStage(v); }} options={answer.guess ? [[1, "Spots"], [2, "Guess"], [3, "Fit"]] : [[1, "Spots"], [3, "Fit"]]} />}
        <div className="sky-bar">
          <input ref={file} id="sky-file" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { take(e.target.files[0]); e.target.value = ""; }} />
          <label htmlFor="sky-file" className={`btn${run.state === "ready" ? "" : " primary"}`}>Use my photo</label>
          {!photo?.practice && run.state !== "drawing" && <button type="button" className="btn" onClick={practice}>Practice photo</button>}
          {solved && photo.practice && <button type="button" className="btn" onClick={practice}>Start again</button>}
        </div>
        <p className="sky-hush">Your photo stays on this device. Nothing gets uploaded.</p>
      </div>

      <div className="sky-right" aria-live="polite">
        {run.state === "unreadable" && <Trouble lines={["That file didn't open.", "Use a JPEG or a PNG. On an iPhone, picking it from your photo library converts it for you."]} />}
        {run.state === "failed" && <Trouble lines={why(answer)} />}
        {solved ? (
          <Answer answer={answer} photo={photo} stage={stage} run={run} sats={sats} show={show} setShow={setShow} orbits={orbits} place={place} setPhoto={setPhoto} openFinder={openFinder} />
        ) : run.state !== "working" && <Start practice={photo?.practice} />}
      </div>
    </div>
  );
}

function Progress({ tried, count }) {
  return (
    <div className="sky-busy" role="status">
      <span>{count === undefined ? "Finding spots of light" : `${count} spots. Trying pairs of stars`}</span>
      <i style={{ transform: `scaleX(${Math.max(0.04, tried)})` }} />
    </div>
  );
}

const Trouble = ({ lines }) => <div className="sky-trouble" role="alert"><b>{lines[0]}</b> {lines[1]}</div>;

function Start({ practice }) {
  return (
    <>
      {practice && <p className="sky-about">This practice photo is drawn, not taken. The stars, the place and the two satellites are real: Kennedy Space Center, 27 December 2026, half past six in the evening. Only the grain is made up, so you can check the answer.</p>}
      <h2>Taking your own</h2>
      <ol className="sky-tips">{TIPS.map(([a, b]) => <li key={a}><b>{a}.</b> {b}</li>)}</ol>
    </>
  );
}

/* ---------- the answer ---------- */

function Answer({ answer, photo, stage, run, sats, show, setShow, orbits, place, setPhoto, openFinder }) {
  const T = useTheme(), { Q } = answer, p = pointingOf(Q), q = toCourseQuat(dcmToQuat(Q)), ea = QToEA(Q, [3, 2, 3]), sar = QToSAR(Q);
  const at = useMemo(() => nearest(Q[2]), [Q]), g = answer.guess, missed = g ? g.of - g.hits : 0;
  const toggle = (key, text) => <button type="button" className="toggle" aria-pressed={show[key]} onClick={() => setShow((s) => ({ ...s, [key]: !s[key] }))}><span className="sw" />{text}</button>;
  return (
    <>
      <h2 className="sky-head">You were pointing at {at}</h2>
      {stage === 1 && <p className="sky-step"><b>{run.count} spots</b> stand out from the sky around them. It doesn&apos;t know which are stars yet. For each one it finds the centre of the light, to a fraction of a pixel.</p>}
      {stage === 2 && g && <p className="sky-step">Say these two are <b>{starName(g.stars[0].star)}</b> and <b>{starName(g.stars[1].star)}</b>. Two directions fix an attitude, so now every other star has a place it must be. <b>{missed ? `${g.hits} of the next ${g.of}` : `All ${g.of} of the next`}</b> brightest spots are on one.{photo.practice && missed === 2 ? " The other two are the satellites." : ""} It got here by trying {answer.tried.toLocaleString("en-GB")} pairs.</p>}
      {stage === 3 && <p className="sky-step">All <b>{answer.matches.length} matched stars</b> together pin it down. They land {fmt(answer.rms, 2)} of a pixel from where they should be.</p>}
      {stage === 3 && <div className="sky-shows" role="group" aria-label="Draw on the photo">{toggle("names", "Names")}{toggle("figures", "Constellations")}{sats.length > 0 && toggle("sats", "Satellites")}{toggle("axes", "Camera axes")}</div>}

      <dl className="sky-facts">
        <div><dt>Right ascension</dt><dd>{f(p.ra / RAD)}°</dd></div>
        <div><dt>Declination</dt><dd>{fmt(p.dec / RAD, 2)}°</dd></div>
        <div><dt>Roll</dt><dd>{f(p.roll / RAD)}°</dd></div>
      </dl>
      <p className="sky-hush">Roll goes from celestial north to the top of the picture, towards east.</p>
      <p className="sky-sure">Sure to <b>{smallAngle(answer.sigma.across)}</b> across the picture and <b>{smallAngle(answer.sigma.roll)}</b> in roll. {answer.sigma.roll > 1.6 * answer.sigma.across ? "Roll is the weak one, so spacecraft often carry two trackers pointing different ways." : ""}</p>
      {photo.practice && <Truth Q={Q} truth={photo.truth.Q} />}
      <Compass photo={photo} Q={Q} place={place} />

      <div className="sky-reps">
        <Instrument rep="dcm" symbol="[Q]" name="J2000 to camera" help={<p>Each row is one of the camera&apos;s axes, written in the star map&apos;s frame. The last row is where the lens points.</p>}>
          <Mat rows={Q} digits={4} color={(r) => `color-mix(in srgb, ${T.axis[r]} 72%, var(--text))`} />
        </Instrument>
        <Instrument rep="euler" symbol="α β γ" name="3-2-3 angles" help={<p>α is the right ascension, β is 90° minus the declination, and γ is 270° minus the roll. Star trackers often report those three instead.</p>}>
          <div className="cells three">{[["α", f(ea.alpha)], ["β", f(ea.beta)], ["γ", f(ea.gamma)]].map(([l, v]) => <Cell key={l} label={<span className="m">{l}</span>}><span className="num">{v}°</span></Cell>)}</div>
        </Instrument>
        <Instrument rep="sar" symbol="û, θ" name="One turn" help={<p>The single turn that takes the star map&apos;s axes to the camera&apos;s.</p>}>
          <div className="cells four">{sar.u && sar.u.map((v, i) => <Cell key={i} label={<span className="m">u<sub>{"xyz"[i]}</sub></span>}><span className="num">{fmt(v, 4)}</span></Cell>)}<Cell label={<span className="m">θ</span>}><span className="num">{fmt(sar.theta, 2)}°</span></Cell></div>
        </Instrument>
        <Instrument rep="quat" symbol="q" name="Quaternion" help={<p>Scalar last, like the rest of the site.</p>}>
          <div className="cells four">{q.map((v, i) => <Cell key={i} label={<span className="m">q<sub>{i + 1}</sub></span>}><span className="num">{fmt(v, 4)}</span></Cell>)}</div>
        </Instrument>
      </div>
      <Link className="btn sm" to={`/playground?q=${q.map((v) => fmt(v, 6)).join(",")}&seq=323`}>Open it in the Playground <Arrow size={16} /></Link>

      <InPicture photo={photo} sats={sats} answer={answer} orbits={orbits} place={place} setPhoto={setPhoto} openFinder={openFinder} />
      <Lens answer={answer} photo={photo} />
    </>
  );
}

/** Only the practice photo has a known right answer. */
function Truth({ Q, truth }) {
  const off = between(Q[2], truth[2]), twist = Math.max(between(Q[0], truth[0]), between(Q[1], truth[1]));
  return <p className="sky-check"><Check size={18} /><span>This photo was drawn, so the real attitude is known. The lens direction is off by <b>{smallAngle(off)}</b> and the roll by <b>{smallAngle(twist)}</b>.</span></p>;
}

/** The photo says which way the phone thought it faced. The stars know better. */
function Compass({ photo, Q, place }) {
  const x = photo.exif;
  if (!x || x.compass === null || x.compass === undefined || !photo.open) return null;
  const site = siteOf(photo.place || place), { az, el } = azEl(apply(j2000ToEnu(photo.open + photo.seconds * 500, site), Q[2]));
  if (el > 75 * RAD) return null; // almost straight up, a heading means little
  let d = az / RAD - x.compass; d -= 360 * Math.round(d / 360);
  return <p className="sky-check"><span className="sky-needle" style={{ transform: `rotate(${x.compass}deg)` }} aria-hidden="true" /><span>Your phone&apos;s compass said {fmt(x.compass, 0)}°. The stars say you faced <b>{f(az / RAD, 1)}°</b>, {compass(az)}. The compass was {Math.abs(d) < 1 ? "within a degree" : <>off by <b>{fmt(Math.abs(d), 1)}°</b></>}{x.magnetic ? ", and it was reading magnetic north" : ""}.</span></p>;
}

function InPicture({ photo, sats, answer, orbits, place, setPhoto, openFinder }) {
  const ready = photo.place && photo.open, late = photo.open ? Math.abs(photo.open - orbits.from) / 86400000 : 0;
  const mine = new Set(sats.map((s) => s.off?.spot)), streaks = answer.others.filter((o) => o.long / o.wide > 2.2 && o.long > 4 && !mine.has(o)).length;
  const verdict = blame(sats.filter((s) => s.off && s.off.time !== null).map((s) => s.off.time));
  const save = () => {
    const name = photo.practice ? "practice photo" : photo.name, a = document.createElement("a"), url = URL.createObjectURL(new Blob([toCsv({ ...photo, name }, answer, sats)], { type: "text/csv" }));
    a.href = url; a.download = `${name.replace(/\.[^.]*$/, "").replace(/[^\w-]+/g, "-")}-sky.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  return (
    <section className="sky-sats" aria-labelledby="sky-in">
      <h3 id="sky-in">Satellites in the picture</h3>
      {ready ? (
        <>
          {sats.length ? (
            <ul>{sats.slice(0, MOST).map((s) => <li key={s.sat.id}><b>{s.sat.name}</b><span>{fmt(s.mid.range, 0)} km away</span><em>{missed(s)}</em></li>)}</ul>
          ) : <p>None of the {orbits.sats.length.toLocaleString("en-GB")} satellites loaded crosses it.</p>}
          {sats.length > MOST && <p className="sky-hush">And {sats.length - MOST} more, all in the numbers you can save.</p>}
          {sats.length > 0 && photo.practice && <p>The brackets come from the orbits and the attitude you just found, not from the picture. The streaks sit inside them.</p>}
          {verdict && <p>{verdict}</p>}
          {!photo.practice && streaks > 0 && <p>{streaks === 1 ? "One long mark matches" : `${streaks} long marks match`} nothing here. It could be a plane, a meteor, or a satellite you haven&apos;t loaded.</p>}
          {late > 5 && <p className="sky-warn">These orbits are {Math.round(late)} days from your photo, so a satellite can be far from its bracket. Load orbits from the same week under <button type="button" className="link-btn" onClick={openFinder}>Find a satellite</button>.</p>}
        </>
      ) : <WhenWhere photo={photo} place={place} setPhoto={setPhoto} />}
      <button type="button" className="btn sm" onClick={save}>Save the numbers (CSV)</button>
    </section>
  );
}

/** A clock that's out moves every satellite by the same time. An old orbit moves only its own. */
function blame(times) {
  if (!times.some((t) => Math.abs(t) > 0.2)) return "";
  if (times.length < 2) return "That's either the camera's clock or the orbit. A second satellite in the picture would tell you which.";
  const mean = times.reduce((a, t) => a + t, 0) / times.length;
  if (Math.max(...times) - Math.min(...times) > 0.2) return "Each one is out by a different time, so it's the orbits more than the camera's clock.";
  return `${times.length === 2 ? "Both" : `All ${times.length}`} are ${mean > 0 ? "ahead" : "behind"} by the same time, so it isn't the orbits. The camera's clock was ${fmt(Math.abs(mean), 2)} s ${mean > 0 ? "slow" : "fast"}.`;
}

/** How far one satellite's streak is from its bracket, in words. */
function missed({ off, still, mid }) {
  if (off) return `Its streak is ${smallAngle(off.side)} to the side${off.time === null ? ", and runs off the picture" : Math.abs(off.time) < 0.005 ? " and on time" : ` and ${fmt(Math.abs(off.time), 2)} s ${off.time > 0 ? "ahead" : "behind"}`}.`;
  if (!mid.lit) return "It was in the Earth's shadow, so it can't be seen.";
  return still ? "It hardly moves, so it would look like a star." : "No streak near it. It may be too faint.";
}

/** Chat apps and Android's photo picker strip the place, so ask. */
function WhenWhere({ photo, place, setPhoto }) {
  const [lat, setLat] = useState(place.lat), [lon, setLon] = useState(place.lon), [when, setWhen] = useState(() => (photo.open ? local(photo.open) : ""));
  const ok = when && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  return (
    <form className="sky-form" onSubmit={(e) => { e.preventDefault(); if (ok) setPhoto((p) => ({ ...p, open: new Date(when).getTime(), place: { name: "typed", lat, lon, h: 0 } })); }}>
      <p>The photo doesn&apos;t say {photo.place ? "when" : photo.open ? "where" : "when or where"} it was taken. To know what flew past, it needs both.</p>
      <div className="sky-fields">
        <label>Latitude<NumField label="Latitude, north is positive" value={String(lat)} onCommit={setLat} suffix="°" /></label>
        <label>Longitude<NumField label="Longitude, east is positive" value={String(lon)} onCommit={setLon} suffix="°" /></label>
        <label className="sky-when">Your local time<input className="field" type="datetime-local" step="1" value={when} onChange={(e) => setWhen(e.target.value)} /></label>
      </div>
      <button type="submit" className="btn sm" disabled={!ok}>Look for satellites</button>
    </form>
  );
}
const local = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 19);

function Lens({ answer, photo }) {
  const { lens, field } = answer, eq = (lens.f / Math.hypot(photo.w, photo.h)) * 43.27, corner = lens.k1 * ((photo.w ** 2 + photo.h ** 2) / (4 * lens.f ** 2)), x = photo.exif;
  return (
    <details className="sky-more">
      <summary>What it learned about the camera</summary>
      <dl>
        <div><dt>View</dt><dd>{fmt(field.w, 1)}° by {fmt(field.h, 1)}°</dd></div>
        <div><dt>Focal length</dt><dd>{fmt(lens.f, 0)} px, like a {fmt(eq, 0)} mm lens on 35 mm film</dd></div>
        <div><dt>Bend at the corners</dt><dd>{fmt(corner * 100, 1)}%{Math.abs(corner) < 0.001 ? "" : corner < 0 ? ", inwards" : ", outwards"}</dd></div>
        {x?.camera && <div><dt>Camera</dt><dd>{x.camera}</dd></div>}
        {photo.open && <div><dt>Taken</dt><dd>{moment(photo.open)}{photo.guessedZone ? ", if the camera was on your time zone" : ""}, open for {fmt(photo.seconds, photo.seconds < 1 ? 2 : 0)} s</dd></div>}
        {photo.place && <div><dt>Place</dt><dd>{degs(photo.place.lat * RAD, 3)}, {degs(photo.place.lon * RAD, 3)}</dd></div>}
      </dl>
    </details>
  );
}
