import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { Page } from "../components/SiteChrome.jsx";
import PlanStrip from "../components/PlanStrip.jsx";
import StateMark from "../components/StateMark.jsx";
import Clip, { Shot } from "../components/Clip.jsx";
import Wip from "../components/Wip.jsx";
import { STAGES, STATE } from "../data/next.js";
import { PHASES } from "../data/plan.js";
import { PUBLISHED } from "../data/published.js";
import { itemDone, itemWip, stageState, tally } from "../lib/progress.js";
import { useTitle } from "../lib/hooks.js";
import "./next.css";

const GROW = { now: 1, january: 1, spring: 1.45, orbit: 1.3, later: 1.05, fun: 0.8, goal: 0.85 };

/** How much of a part is finished, from 0 to 1. */
function share(stage) {
  if (stage.phases) { const t = tally(PHASES.filter((p) => stage.phases.includes(p.n)), PUBLISHED); return t.steps / t.of; }
  const ids = stage.items.flatMap((i) => i.steps || []);
  return ids.length ? ids.filter((id) => PUBLISHED[id]?.done).length / ids.length : 0;
}

/**
 * The roadmap for the people who use the site. It reads as a timeline: scroll
 * to move the playhead through the year.
 */
export default function WhatsNext() {
  useTitle("What's next");
  const { hash } = useLocation();
  const list = useRef(null), row = useRef(null), bar = useRef(null);
  const [at, setAt] = useState(() => STAGES.find((s) => `#${s.id}` === hash)?.id || STAGES[0].id);
  const still = useReducedMotion();
  const place = useMotionValue(0);
  const smooth = useSpring(place, { stiffness: 420, damping: 42 });

  const blocks = useMemo(() => STAGES.map((s) => {
    const state = stageState(s, PHASES, PUBLISHED);
    return { ...s, state, says: STATE[state], grow: GROW[s.id], done: share(s) };
  }), []);

  // the playhead: how far down the page you are, as a place on the strip
  const track = useCallback(() => {
    const cells = row.current.children, spots = [...list.current.children].map((el) => el.getBoundingClientRect());
    const land = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0; // where a jump puts the top of a part
    const top = Math.max(land + 1, bar.current.getBoundingClientRect().bottom), end = spots.at(-1).bottom;
    const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    // "here" is a line just under the strip. The page runs out before its last part gets past that line,
    // so from the top of the last part that can reach it, the line speeds up to arrive at the end in time
    const last = spots.findLast((r) => r.top - top <= left + 1) || spots[0], past = top - last.top;
    const line = past > 0 ? last.top + (past / (past + left)) * (end - last.top) : top;
    const i = Math.max(0, spots.findLastIndex((r) => r.top <= line + 1)), cell = cells[i];
    const f = Math.max(0, Math.min(1, (line - spots[i].top) / spots[i].height));
    place.set(cell.offsetLeft + f * cell.offsetWidth);
    setAt(STAGES[i].id);
  }, [place]);
  // a link to one part opens there, with the playhead already in place
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" }); }, [hash]);
  useEffect(() => {
    track();
    smooth.jump(place.get());
    window.addEventListener("scroll", track, { passive: true });
    const watch = new ResizeObserver(track);
    watch.observe(list.current);
    watch.observe(row.current);
    return () => { window.removeEventListener("scroll", track); watch.disconnect(); };
  }, [track, smooth, place]);

  return (
    <Page>
      <div className="wrap next-top">
        <h1>What&apos;s next</h1>
        <p className="lede">What just landed, what&apos;s being worked on now, and where it&apos;s all heading.</p>
        <p className="next-key"><span className="wip">WIP</span> means it isn&apos;t finished yet. Where there&apos;s a link, you can already try it.</p>
      </div>
      <div className="next-bar" ref={bar}>
        <div className="wrap"><PlanStrip label="Jump to a part of the plan" blocks={blocks.map((b) => ({ ...b, name: b.bar }))} at={at} head={still ? place : smooth} rowRef={row} /></div>
      </div>
      <div className="wrap" ref={list}>
        {blocks.map((s) => <Stage key={s.id} stage={s} />)}
      </div>
      <p className="wrap next-end">Dates can move. The order won&apos;t. Most WIP pictures are designs, and the math in them works. Earth pictures: NASA. Clouds: Tom Patterson.</p>
    </Page>
  );
}

function Stage({ stage }) {
  const pictured = stage.items.filter((i) => i.clip || i.shot), plain = stage.items.filter((i) => !i.clip && !i.shot);
  return (
    <section className="next-part" id={stage.id} aria-labelledby={`${stage.id}-t`}>
      <header className="next-side">
        <h2 id={`${stage.id}-t`}>{stage.name}</h2>
        <p className="next-when"><StateMark state={stage.state} size={17} /><span><b>{stage.says}</b><br />{stage.when}</span></p>
        <p className="next-line">{stage.line}</p>
      </header>
      <div className="next-body">
        {pictured.length > 0 && <div className={`next-pics n${pictured.length}`}>{pictured.map((i) => <Item key={i.name} item={i} stage={stage} />)}</div>}
        {plain.length > 0 && <div className={`next-plain n${plain.length}`}>{plain.map((i) => <Item key={i.name} item={i} stage={stage} />)}</div>}
      </div>
    </section>
  );
}

function Item({ item: i, stage }) {
  const done = itemDone(i, PUBLISHED);
  return (
    <article className={i.wide ? "wide" : undefined}>
      {i.clip && <Clip name={i.clip} title={i.name} alt={i.alt} />}
      {i.shot && <Shot name={i.shot} alt={i.alt} />}
      <div className="next-text">
        <div className="next-name"><h3>{i.name}</h3>{itemWip(i, stage, PUBLISHED) && <Wip parked={i.parked} />}</div>
        {done && <p className="next-done"><StateMark state="out" /> {STATE.out}</p>}
        <p>{i.text}</p>
        {i.to && <p><Link className="link" to={i.to}>{i.go}</Link></p>}
      </div>
    </article>
  );
}
