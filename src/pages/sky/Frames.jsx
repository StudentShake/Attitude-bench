import { useMemo } from "react";
import { Mat } from "../../components/Mat.jsx";
import { useTheme } from "../../lib/theme.js";
import { fmt, deg as f } from "../../lib/format.js";
import { mul, transpose, RAD } from "../../lib/attitude.js";
import { apply, aberrate, azEl, between, earthVelocity, ecefToEnu, ecefToTeme, gmst, dut1At, j2000ToTeme, project, siteEcef, temeSteps, temeToEcef, unit } from "../../lib/frames.js";
import { seen, sightline, stateAt } from "../../lib/satellites.js";
import { QToSAR } from "../../lib/course.js";
import { compass, moment, smallAngle } from "./say.js";
import { KSC, siteOf } from "./places.js";

const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const km = (v) => v.map((x) => fmt(x, 1));

/** What each shortcut costs, for this satellite at this moment. */
function slips(sat, ms, site) {
  const at = (t, o) => { const s = stateAt(sat, t), me = apply(ecefToTeme(t, o), siteEcef(site)); return { r: s.r, v: s.v, me, u: unit(less(s.r, me)) }; };
  const now = at(ms), toStars = transpose(j2000ToTeme(ms)), truth = apply(toStars, now.u);
  const speed = Math.hypot(...now.v), along = now.v.map((x) => x / speed), east = { ...site, lon: site.lon + 0.1 / (6378 * Math.cos(site.lat)) };
  return [
    { what: "Put yourself in J2000 and the satellite in TEME, then subtract", size: between(unit(less(now.r, apply(toStars, now.me))), truth), worst: true },
    { what: "Be one second late", size: between(at(ms + 1000).u, now.u) },
    { what: "Call the answer J2000 when it's still in TEME", size: between(now.u, truth) },
    { what: "Use an orbit that's 1 km out, like most fresh ones", size: between(unit(less(now.r.map((x, i) => x + along[i]), now.me)), now.u) },
    { what: "Forget that the Earth moves, when you measure stars", size: between(aberrate(truth, earthVelocity(ms)), truth) },
    { what: "Stand 100 m from where you said", size: between(unit(less(now.r, apply(ecefToTeme(ms), siteEcef(east)))), now.u) },
    { what: "Trust the clock on the wall for how far the Earth has turned", size: between(at(ms, { dut1: 0 }).u, now.u) },
  ].sort((a, b) => b.size - a.size);
}

// what each turn is for, counted from J2000's end of the chain
const WHY = { nutation: Object.assign(["and back onto the ecliptic", "the nod", "tilt off the ecliptic"], { from: 3 }), equinox: Object.assign(["mean equinox to true"], { from: 6 }) };
const LOW = Math.log10(1 / 3600), HIGH = 1; // one arcsecond to ten degrees
const placeOf = (rad) => Math.max(0, Math.min(1, (Math.log10(Math.max(1e-9, rad / RAD)) - LOW) / (HIGH - LOW)));
const MARKS = [["1″", 1 / 3600], ["10″", 10 / 3600], ["1′", 1 / 60], ["10′", 1 / 6], ["1°", 1], ["10°", 10]];

export default function Frames({ orbits, place, picked, when, camera, example }) {
  const T = useTheme();
  // use the satellite from the finder if it's up at the time you picked there; otherwise the one in the practice photo
  const now = useMemo(() => {
    const sat = orbits.sats.find((s) => s.id === picked), t = when ?? example.ms, site = siteOf(place);
    const s = sat && when !== null ? seen(sat, sightline(t, site), 5 * RAD) : null;
    return s ? { sat, ms: t, site, place, mine: true } : { sat: example.sat, ms: example.ms, site: siteOf(KSC), place: KSC, mine: false };
  }, [orbits, place, picked, when, example]);
  const { sat, ms, site } = now, s = stateAt(sat, ms), toEcef = temeToEcef(ms), me = apply(transpose(toEcef), siteEcef(site)), line = less(s.r, me), u = unit(line);
  const enu = azEl(apply(mul(ecefToEnu(site), toEcef), u)), steps = temeSteps(ms), Qj = j2000ToTeme(ms), all = QToSAR(Qj), star = apply(transpose(Qj), u);
  const cam = camera && !now.mine && camera.practice ? apply(camera.Q, star) : null, px = cam ? project(camera.lens, cam) : null;
  const list = slips(sat, ms, site), moved = Math.hypot(...less(apply(transpose(Qj), me), me)), range = Math.hypot(...line);
  const tint = (r) => `color-mix(in srgb, ${T.axis[r]} 72%, var(--text))`;

  return (
    <div className="sky-frames">
      <p className="sky-eg">{now.mine ? "Your satellite" : "The satellite in the practice photo"}: <b>{sat.name}</b>, from {now.place.name}, {moment(ms, true)}.</p>

      <div className="sky-chain">
        <Stop n="1" name="TEME" sub="True equator, mean equinox" top>
          <p>SGP4 turns the orbit file into a place in this frame. The Earth is at the centre, and the axes don&apos;t turn with it.</p>
          <Row label="Satellite" v={km(s.r)} unit="km" />
        </Stop>

        <div className="sky-fork">
          <section aria-labelledby="sky-a">
            <h2 id="sky-a">To point at it</h2>
            <Stop n="2" name="One turn about the pole" sub={<>R<sub>3</sub>({f(gmst(ms, dut1At(ms)) / RAD)}°)</>}>
              <p>The Earth has turned this far. Undo it and your latitude and longitude land in TEME too. Now you can subtract.</p>
              <Row label="You" v={km(me)} unit="km" /><Row label="From you to it" v={km(line)} unit="km" />
            </Stop>
            <Stop n="3" name="Your horizon" sub="East, north, up">
              <p>Two more turns, by your longitude and latitude, and you know where to look. J2000 never came into it.</p>
              <p className="sky-out">Face {compass(enu.az)}, <b>{f(enu.az / RAD, 1)}°</b>. Look up <b>{fmt(enu.el / RAD, 1)}°</b>.</p>
            </Stop>
          </section>
          <section aria-labelledby="sky-b">
            <h2 id="sky-b">To find it in a photo</h2>
            <Stop n="2" name="Seven turns" sub={`TEME to J2000. Put together, ${fmt(all.theta, 3)}°`}>
              <p>Star maps are frozen at the year 2000. The Earth&apos;s axis has swung since then, and it nods a little on the way.</p>
              <ol className="sky-turns">
                {[...steps].reverse().map((t, i) => <li key={i}><span>R<sub>{t.axis}</sub>({fmt((-t.angle / RAD) * (t.axis === 1 ? 1 : 3600), t.axis === 1 ? 4 : 1)}{t.axis === 1 ? "°" : "″"})</span><span>{WHY[t.why]?.[steps.length - 1 - i - WHY[t.why].from] ?? "the slow swing"}</span></li>)}
              </ol>
              <Mat rows={transpose(Qj)} digits={6} color={tint} size={13} />
            </Stop>
            <Stop n="3" name="Your camera" sub="[Q] from the star tracker">
              <p>The stars in the photo gave you this matrix. Use it on the satellite&apos;s direction, then the lens does the rest.</p>
              {px ? <p className="sky-out">Look at pixel <b>{fmt(px[0], 0)}</b> across, <b>{fmt(px[1], 0)}</b> down. That&apos;s where the streak is.</p> : <p className="sky-out">{now.mine ? "Take a photo of this one and the star tracker will put it on a pixel." : "Find the stars in the practice photo first, and the pixel shows up here."}</p>}
            </Stop>
          </section>
        </div>
      </div>

      <section aria-labelledby="sky-slip">
        <h2 id="sky-slip">How far off would you be?</h2>
        <p className="sky-lead">Take one shortcut at a time and see how far from {sat.name} you&apos;d point. The full Moon is half a degree wide. A pixel of a phone photo is about one arcminute.</p>
        <ul className="sky-slips">
          <li className="sky-scale" aria-hidden="true"><span /><span className="sky-axis">{MARKS.map(([t, d]) => <i key={t} style={{ left: `${placeOf(d * RAD) * 100}%` }}>{t}</i>)}</span><span /></li>
          {list.map((l) => (
            <li key={l.what} className={l.worst ? "is-worst" : undefined}>
              <span>{l.what}</span>
              <span className="sky-axis" aria-hidden="true">{MARKS.map(([t, d]) => <u key={t} style={{ left: `${placeOf(d * RAD) * 100}%` }} />)}<b style={{ width: `${placeOf(l.size) * 100}%` }} /></span>
              <strong>{smallAngle(l.size)}</strong>
            </li>
          ))}
        </ul>
        <p className="sky-lead">The top one looks harmless, because the two frames are only {fmt(all.theta, 2)}° apart. But you&apos;re standing {Math.round(Math.hypot(...me)).toLocaleString("en-GB")} km from the centre, so that small turn moves you {fmt(moved, 0)} km. From {fmt(range, 0)} km away, that&apos;s a lot. Do the subtraction in one frame, then change frames.</p>
      </section>
    </div>
  );
}

function Stop({ n, name, sub, top, children }) {
  const H = top ? "h2" : "h3";
  return <div className="sky-stop"><span className="sky-n" aria-hidden="true">{n}</span><H className="sky-stop-t">{name}</H><p className="sky-sub">{sub}</p>{children}</div>;
}
const Row = ({ label, v, unit: us }) => <p className="sky-row"><span>{label}</span><span className="num">{v.join(", ")} {us}</span></p>;
