import { useEffect, useMemo, useRef, useState } from "react";
import Dome from "./Dome.jsx";
import NumField from "../../components/NumField.jsx";
import Seg from "../../components/Seg.jsx";
import { fmt, deg as f } from "../../lib/format.js";
import { RAD } from "../../lib/attitude.js";
import { raDec, apply } from "../../lib/frames.js";
import { above, nextPass, readOrbits, seen, sightline, sunHeight } from "../../lib/satellites.js";
import { GROUPS, fetchOrbits } from "./celestrak.js";
import { KSC, siteOf } from "./places.js";
import { age, compass, compassShort, hms, howLong, moment, timeOnly } from "./say.js";

const count = (n) => n.toLocaleString("en-GB");

/** Now, ticking, or a time you picked. */
function useClock(live, fixed, every) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return undefined;
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [live, every]);
  return live ? now : fixed;
}

/** Every satellite worked out for one moment, and how many milliseconds that took. */
function everyone(sats, ms, site) {
  const t = performance.now(), up = above(sats, ms, site);
  return { up, took: performance.now() - t };
}

/** The next pass of a satellite, and its path across the sky with a mark at each minute. */
function passOf(sats, id, from, site) {
  const sat = sats.find((s) => s.id === id) || sats[0], pass = sat ? nextPass(sat, from, site, { minEl: 10 * RAD, hours: 48 }) : null, path = [];
  if (!pass) return { pass, path };
  const a = pass.rise - 180000, b = (pass.set ?? pass.rise + 3600000) + 180000, step = Math.max(10000, (b - a) / 90);
  let last = null;
  for (let t = Math.floor(a / 10000) * 10000; t <= b; t += step) {
    const s = seen(sat, sightline(t, site)), m = Math.floor(t / 60000);
    if (!s) { if (path.length) break; continue; }
    path.push({ az: s.az, el: s.el, tick: last !== null && m !== last });
    last = m;
  }
  return { pass, path };
}

export default function Finder({ orbits, setOrbits, place, setPlace, picked, setPicked, when, setWhen, active }) {
  const [ahead, setAhead] = useState(0); // seconds
  const live = when === null, clock = useClock(live && active, when, orbits.sats.length > 3000 ? 3000 : 1000), base = live ? clock : when, ms = base + ahead * 1000;
  const site = useMemo(() => siteOf(place), [place]);
  const { up, took } = useMemo(() => everyone(orbits.sats, ms, site), [orbits, ms, site]);
  const sat = orbits.sats.find((s) => s.id === picked) || orbits.sats[0], line = sightline(ms, site), view = sat ? seen(sat, line, -Math.PI / 2) : null, sun = sunHeight(ms, site);
  const visible = !!view && view.el > 0;

  // look for the next pass from the minute you're in, so it isn't redone every second
  const minute = Math.floor(ms / 60000) * 60000, { pass, path } = useMemo(() => passOf(orbits.sats, picked, minute, site), [orbits, picked, minute, site]);
  const old = Math.abs(ms - (sat?.epoch ?? ms)) / 1000;
  // satellites that go round as fast as the Earth turns, over the equator
  const belt = useMemo(() => up.filter((a) => a.range > 35500 && Math.abs(a.v[2]) < 0.15).length, [up]);

  return (
    <div className="sky-find">
      <div className="sky-left">
        <Dome ms={ms} site={site} up={up} picked={sat?.id} path={path} onPick={setPicked} sun={sun} />
        <div className="sky-scrub">
          <label htmlFor="sky-ahead">{ahead ? `In ${howLong(ahead)}` : live ? "Right now" : "At that time"}</label>
          <span className="num">{timeOnly(ms)}</span>
          <input id="sky-ahead" className="slider" type="range" min="0" max="1800" step="10" value={ahead} onChange={(e) => setAhead(+e.target.value)} aria-valuetext={ahead ? `${howLong(ahead)} from now` : "now"} />
        </div>
        <p className="sky-hush">{sun > -6 * RAD ? "The Sun is up or only just down, so you won't see any of these." : `Filled dots are in sunlight, so you might see them. Hollow ones are in the Earth's shadow.`}{belt > 25 ? " The line of dots is the geostationary belt: they go round as fast as the Earth turns, so they never leave your sky." : ""}</p>
      </div>

      <div className="sky-right">
        {sat && (
          <section aria-labelledby="sky-name">
            <p className="sky-over" id="sky-name">{sat.name}</p>
            {visible ? <Point view={view} /> : <h2 className="sky-head">Not up right now</h2>}
            {visible && (
              <dl className="sky-facts">
                <div><dt>Distance</dt><dd>{fmt(view.range, 0)} km</dd></div>
                <Star u={apply(line.j2000, view.teme)} />
              </dl>
            )}
            <Pass pass={pass} ms={ms} up={visible} go={(t) => { setAhead(0); setWhen(t); }} />
            {old > 3 * 86400 && <p className="sky-warn">This orbit is {age(old)} old. A low satellite can be tens of kilometres from here by now, so get fresh ones below.</p>}
          </section>
        )}
        <section className="sky-up" aria-labelledby="sky-up">
          <h3 id="sky-up">{up.length ? `${count(up.length)} above you` : "None of them is above you"}</h3>
          <ul>{up.slice(0, 8).map((a) => <li key={a.sat.id}><button type="button" className={a.sat.id === sat?.id ? "is-on" : ""} aria-pressed={a.sat.id === sat?.id} onClick={() => setPicked(a.sat.id)}><b>{a.sat.name}</b><span>{compassShort(a.az)} {fmt(a.az / RAD, 0)}°, {fmt(a.el / RAD, 0)}° up{a.lit ? "" : ", in shadow"}</span></button></li>)}</ul>
          <Search sats={orbits.sats} onPick={setPicked} />
        </section>
        <Where place={place} setPlace={setPlace} when={when} setWhen={(t) => { setAhead(0); setWhen(t); }} />
        <Data orbits={orbits} setOrbits={setOrbits} took={took} />
      </div>
    </div>
  );
}

/* ---------- the answer ---------- */

function Point({ view }) {
  const { az, el } = view, r = 34, a = az, x = 34 + r * 0.72 * Math.sin(a), y = 38 - r * 0.72 * Math.cos(a), ex = 10 + 52 * Math.cos(el), ey = 66 - 52 * Math.sin(el);
  return (
    <>
      <h2 className="sky-head">Face <span>{compass(az)},</span> look {el > 80 * RAD ? "almost straight up" : `${fmt(el / RAD, 0)}° up`}</h2>
      <div className="sky-aim">
        <figure>
          <svg viewBox="0 0 68 76" aria-hidden="true"><circle cx="34" cy="38" r={r - 6} /><path d="M34 10v5M34 61v5M6 38h5M57 38h5" /><path className="is-on" d={`M34,38 L${x},${y}`} /><circle className="is-tip" cx={x} cy={y} r="4" /><text x="34" y="7">N</text></svg>
          <figcaption><b>{f(az / RAD, 1)}°</b> azimuth, clockwise from north</figcaption>
        </figure>
        <figure>
          <svg viewBox="0 0 68 76" aria-hidden="true"><path d="M10,66 H64 M62,66 A52,52 0 0 0 10,14" /><path className="is-on" d={`M10,66 L${ex},${ey}`} /><circle className="is-tip" cx={ex} cy={ey} r="4" /></svg>
          <figcaption><b>{fmt(el / RAD, 1)}°</b> elevation, up from the horizon</figcaption>
        </figure>
      </div>
    </>
  );
}

function Star({ u }) {
  const { ra, dec } = raDec(u);
  return <><div><dt>Right ascension</dt><dd>{hms(ra)}</dd></div><div><dt>Declination</dt><dd>{fmt(dec / RAD, 2)}°</dd></div></>;
}

function Pass({ pass, ms, up, go }) {
  if (!pass) return <p className="sky-step">It doesn&apos;t climb 10° above your horizon in the next two days.</p>;
  const { rise, peak, set, atRise, atPeak, atSet, visible, dark } = pass, later = rise > ms + 1000, day = new Date(rise).toDateString() !== new Date(ms).toDateString();
  if (set === null && !later) return <p className="sky-step">It stays up. It goes round as fast as the Earth turns, or nearly.</p>;
  return (
    <div className="sky-pass">
      {!up && later && <p className="sky-step">Next chance in <b>{howLong((rise - ms) / 1000)}</b>{day ? `, on ${moment(rise).split(",")[0]}` : ""}. {visible ? "You could see it: it'll be in sunlight and your sky will be dark." : dark ? "It'll be in the Earth's shadow, so you won't see it." : "Your sky will be too bright to see it."}</p>}
      <ol>
        <li><span>{later ? "Climbs past 10°" : "Went past 10°"}</span><b className="num">{timeOnly(rise)}</b><span>{compassShort(atRise.az)}</span></li>
        <li><span>Highest</span><b className="num">{timeOnly(peak)}</b><span>{compassShort(atPeak.az)}, {fmt(atPeak.el / RAD, 0)}° up</span></li>
        {atSet && <li><span>Drops below 10°</span><b className="num">{timeOnly(set)}</b><span>{compassShort(atSet.az)}</span></li>}
      </ol>
      {later && <button type="button" className="btn sm" onClick={() => go(rise + 1000)}>Go to that moment</button>}
    </div>
  );
}

function Search({ sats, onPick }) {
  const [q, setQ] = useState(""), t = q.trim().toLowerCase();
  const hits = t.length < 2 ? [] : sats.filter((s) => s.name.toLowerCase().includes(t) || String(s.id).startsWith(t)).slice(0, 6);
  return (
    <div className="sky-search">
      <input className="field" type="search" placeholder="Name or number, like ISS or 25544" aria-label="Find a satellite by name or catalogue number" value={q} onChange={(e) => setQ(e.target.value)} />
      {t.length >= 2 && <ul>{hits.map((s) => <li key={s.id}><button type="button" onClick={() => { onPick(s.id); setQ(""); }}><b>{s.name}</b><span>{s.id}</span></button></li>)}{!hits.length && <li className="dim">Nothing here by that name.</li>}</ul>}
    </div>
  );
}

/* ---------- from where, when, and which orbits ---------- */

function Where({ place, setPlace, when, setWhen }) {
  const [say, setSay] = useState("");
  const here = () => {
    if (!navigator.geolocation) { setSay("This browser can't tell where you are. Type it instead."); return; }
    setSay("Asking your device");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => { setPlace({ name: "Your location", lat: Math.round(c.latitude * 1e4) / 1e4, lon: Math.round(c.longitude * 1e4) / 1e4, h: (c.altitude || 0) / 1000 }); setSay(""); },
      () => setSay("Your device didn't say where it is. Type it instead."), { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
  };
  const put = (k) => (v) => setPlace({ ...place, name: "Your place", [k]: v });
  return (
    <section className="sky-where" aria-labelledby="sky-w">
      <h3 id="sky-w">From where, and when</h3>
      <p>{place.name}. {place.name === KSC.name ? "Set your own place, or the angles won't be yours." : "It stays in this browser."}</p>
      <div className="sky-fields">
        <label>Latitude<NumField label="Latitude, north is positive" value={String(place.lat)} onCommit={(v) => put("lat")(Math.max(-90, Math.min(90, v)))} suffix="°" /></label>
        <label>Longitude<NumField label="Longitude, east is positive" value={String(place.lon)} onCommit={(v) => put("lon")(Math.max(-180, Math.min(180, v)))} suffix="°" /></label>
      </div>
      <button type="button" className="btn sm" onClick={here}>Use my location</button>
      {say && <p className="sky-hush" role="status">{say}</p>}
      <div className="sky-time">
        <Seg label="When" value={when === null} onChange={(now) => setWhen(now ? null : Date.now())} options={[[true, "Now"], [false, "Another time"]]} />
        {when !== null && <input className="field" type="datetime-local" step="1" aria-label="Your local time" value={new Date(when - new Date(when).getTimezoneOffset() * 60000).toISOString().slice(0, 19)} onChange={(e) => { const t = new Date(e.target.value).getTime(); if (t) setWhen(t); }} />}
      </div>
    </section>
  );
}

function Data({ orbits, setOrbits, took }) {
  const [group, setGroup] = useState("visual"), [say, setSay] = useState(""), [busy, setBusy] = useState(false), file = useRef(null);
  const load = (text, label, from) => {
    const r = readOrbits(text);
    if (!r.sats.length) { setSay("No orbits in there that this page can read. It takes TLE, 3LE, and OMM as CSV or JSON."); return; }
    setOrbits({ ...r, label, source: from ? "CelesTrak" : label, from: from ?? r.sats.reduce((a, s) => a + s.epoch / r.sats.length, 0), sample: false });
    setSay(r.skipped ? `${count(r.skipped)} lines didn't pass their checksum or were incomplete, so they were left out.` : "");
  };
  const get = async () => {
    setBusy(true); setSay("");
    try { const { text, at } = await fetchOrbits(group); load(text, GROUPS.find((g) => g[0] === group)[1], at); } catch (e) { setSay(e.message); }
    setBusy(false);
  };
  const open = async (picked) => { if (picked) load(await picked.text(), picked.name); };
  return (
    <section className="sky-data" aria-labelledby="sky-d">
      <h3 id="sky-d">Orbits</h3>
      <p><b>{count(orbits.sats.length)} satellites</b>, {orbits.sample ? `a sample from ${moment(orbits.from).split(",")[0]}` : orbits.source === "CelesTrak" ? `from CelesTrak, ${moment(orbits.from, false, false)}` : `from ${orbits.source}, most of them from about ${moment(orbits.from).split(",")[0]}`}. Working out where they all are took {took < 1 ? "under a millisecond" : `${fmt(took, 0)} ms`}.</p>
      <div className="sky-get">
        <select className="field" aria-label="Which satellites" value={group} onChange={(e) => setGroup(e.target.value)}>{GROUPS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <button type="button" className="btn sm" disabled={busy} onClick={get}>{busy ? "Getting them" : "Get today's from CelesTrak"}</button>
      </div>
      <p className="sky-hush">This asks celestrak.org, and it&apos;s the only thing on the site that talks to another server. Or <input ref={file} id="sky-orbits" type="file" className="sr-only" accept=".txt,.tle,.3le,.2le,.csv,.json,text/plain,text/csv,application/json" onChange={(e) => { open(e.target.files[0]); e.target.value = ""; }} /><label htmlFor="sky-orbits" className="link-btn">open a file</label> from CelesTrak or Space-Track.</p>
      {say && <p className="sky-warn" role="status">{say}</p>}
    </section>
  );
}
