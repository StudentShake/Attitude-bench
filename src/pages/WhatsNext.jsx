import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { Page } from "../components/SiteChrome.jsx";
import PlanStrip from "../components/PlanStrip.jsx";
import StateMark from "../components/StateMark.jsx";
import Clip, { Shot } from "../components/Clip.jsx";
import { STAGES, STATE } from "../data/next.js";
import { PHASES } from "../data/plan.js";
import { PUBLISHED } from "../data/published.js";
import { itemDone, stageState, tally } from "../lib/progress.js";
import { useTitle } from "../lib/hooks.js";
import "./next.css";

const GROW = { now: 0.8, january: 0.9, spring: 1.5, orbit: 1.7, later: 0.9 };

/**
 * The roadmap for the people who use the site. It reads as a timeline: scroll
 * to move the playhead through the year.
 */
export default function WhatsNext() {
  useTitle("What's next");
  const { hash } = useLocation();
  const list = useRef(null), row = useRef(null), bar = useRef(null);
  const [at, setAt] = useState(STAGES[0].id);
  const still = useReducedMotion();
  const place = useMotionValue(0);
  const smooth = useSpring(place, { stiffness: 420, damping: 42 });

  const blocks = useMemo(() => STAGES.map((s) => {
    const state = stageState(s, PHASES, PUBLISHED);
    const t = s.phases ? tally(PHASES.filter((p) => s.phases.includes(p.n)), PUBLISHED) : null;
    return { ...s, state, says: STATE[state], grow: GROW[s.id], done: t ? t.steps / t.of : 0 };
  }), []);

  // the playhead: how far down the page you are, as a place on the strip
  const track = useCallback(() => {
    const parts = [...list.current.children], cells = row.current.children;
    const top = bar.current.getBoundingClientRect().bottom, max = document.documentElement.scrollHeight - window.innerHeight;
    // the line that counts as "here" starts under the strip and reaches the bottom of the window as the page ends
    const line = top + (max > 0 ? Math.min(1, window.scrollY / max) : 0) * (window.innerHeight - top);
    let i = 0;
    parts.forEach((el, k) => { if (el.getBoundingClientRect().top <= line + 1) i = k; });
    const r = parts[i].getBoundingClientRect(), cell = cells[i];
    const f = Math.max(0, Math.min(1, (line - r.top) / r.height));
    place.set(cell.offsetLeft + f * cell.offsetWidth);
    setAt(STAGES[i].id);
  }, [place]);
  useEffect(() => {
    track();
    smooth.jump(place.get());
    window.addEventListener("scroll", track, { passive: true });
    const watch = new ResizeObserver(track);
    watch.observe(list.current);
    watch.observe(row.current);
    return () => { window.removeEventListener("scroll", track); watch.disconnect(); };
  }, [track, smooth, place]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" }); }, [hash]);

  return (
    <Page>
      <div className="wrap next-top">
        <h1>What&apos;s next</h1>
        <p className="lede">What just landed, what&apos;s being worked on now, and what only gets built if people need it.</p>
      </div>
      <div className="next-bar" ref={bar}>
        <div className="wrap"><PlanStrip label="Jump to a part of the plan" blocks={blocks.map((b) => ({ ...b, name: b.bar }))} at={at} head={still ? place : smooth} rowRef={row} /></div>
      </div>
      <div className="wrap" ref={list}>
        {blocks.map((s) => <Stage key={s.id} stage={s} />)}
      </div>
      <p className="wrap next-end">Dates can move. The order won&apos;t. Pictures marked Design are drawn with the site&apos;s own engine, so their numbers are real, but nothing in them is built yet.</p>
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
        {pictured.length > 0 && <div className={`next-pics n${pictured.length}`}>{pictured.map((i) => <Item key={i.name} item={i} />)}</div>}
        {plain.length > 0 && <div className={`next-plain n${plain.length}`}>{plain.map((i) => <Item key={i.name} item={i} />)}</div>}
      </div>
    </section>
  );
}

function Item({ item: i }) {
  const done = itemDone(i, PUBLISHED);
  return (
    <article className={i.wide ? "wide" : undefined}>
      {i.clip && <Clip name={i.clip} title={i.name} alt={i.alt} />}
      {i.shot && <Shot name={i.shot} alt={i.alt} />}
      <div className="next-text">
        <div className="next-name"><h3>{i.name}</h3>{i.design && !done && <span className="next-tag">Design</span>}</div>
        {done && <p className="next-done"><StateMark state="out" /> {STATE.out}</p>}
        <p>{i.text}</p>
        {i.to && <p><Link className="link" to={i.to}>{i.go}</Link></p>}
      </div>
    </article>
  );
}
