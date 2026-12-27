import { useEffect, useId, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Page } from "../components/SiteChrome.jsx";
import PlanStrip from "../components/PlanStrip.jsx";
import StateMark from "../components/StateMark.jsx";
import Reveal from "../components/Reveal.jsx";
import { Shot } from "../components/Clip.jsx";
import Wip from "../components/Wip.jsx";
import { STAGES } from "../data/next.js";
import { AREAS, CHANGES, EDITION, FUN, GOAL, INTERVIEW, MEASURES, PARKED, PHASES, RELEASE, RISKS, RULES, SESSION, TEAMS } from "../data/plan.js";
import { LAST_TICK } from "../data/published.js";
import { currentPhase, dayFraction, finished, formatTicks, isoDay, nextStep, publishUrl, schedule, stepsOf, tally } from "../lib/progress.js";
import { useTicks } from "../lib/useTicks.js";
import { rememberPanelHere } from "../lib/panelHere.js";
import { usePref, useTitle } from "../lib/hooks.js";
import { motionReady, OPEN, QUICK, SLIDE } from "../lib/motion.js";
import "./admin.css";

/** Pictures of things that aren't built yet. */
const DESIGNS = new Set(STAGES.filter((s) => !s.out).flatMap((s) => s.items.map((i) => i.clip || i.shot)));
const SAYS = { out: "Finished", now: "Working on it", planned: "Planned", maybe: "Waits for Gate 2", waiting: "No date" };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const num = (h) => String(Math.round(h * 100) / 100);

/**
 * The whole roadmap, with boxes to tick. It isn't in the menu, and search
 * engines are told to leave it out, but the repository is public, so nothing
 * on it is secret.
 */
export default function Admin() {
  useTitle("Roadmap panel");
  useEffect(() => {
    rememberPanelHere();
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.append(meta);
    return () => meta.remove();
  }, []);
  const { ticks, changes, kept, tick, time } = useTicks();
  const [today] = useState(() => isoDay());
  const { hash } = useLocation();
  const now = currentPhase(PHASES, ticks);
  const [open, setOpen] = useState(() => ({ [(now || PHASES[0]).id]: true, ...(hash ? { [hash.slice(1)]: true } : {}) }));
  const all = tally(PHASES, ticks);
  const when = schedule(PHASES, ticks, today);

  const phases = PHASES.map((p) => {
    const before = PHASES[p.n - 1];
    const state = finished(p, ticks) ? "out" : now === p ? "now" : p.needs && !before.gate.checks.every(([id]) => ticks[id]?.done) ? "maybe" : "planned";
    return { ...p, state, says: SAYS[state], count: tally(p, ticks) };
  });
  const [fun, goal] = [FUN, GOAL].map((u) => { const list = stepsOf(u), done = list.filter((s) => ticks[s.id]?.done).length; return { done, of: list.length, state: done === list.length ? "out" : done ? "now" : "waiting" }; });
  const blocks = useMemo(() => {
    const list = [...phases.map((p) => ({ id: p.id, name: p.name, short: p.n, tick: p.span, grow: [1.1, 1, 1.5, 1.8][p.n], state: p.state, says: p.says, done: p.count.steps / p.count.of, today: dayFraction(p.from, p.to, today) })),
      { id: TEAMS.id, name: TEAMS.name, short: TEAMS.n, tick: TEAMS.span, grow: 0.8, state: "waiting", says: SAYS.waiting, done: 0, today: null },
      ...[[FUN, "Fun", fun], [GOAL, "Goal", goal]].map(([u, short, c]) => ({ id: u.id, name: u.name, short, tick: u.span, grow: 0.8, state: c.state, says: SAYS[c.state], done: c.done / c.of, today: null }))];
    // between two phases, today sits at the start of the next one
    if (!list.some((b) => b.today !== null)) { const i = PHASES.findIndex((p) => p.from > today); list[i < 0 ? PHASES.length : i].today = 0; }
    return list;
  }, [phases, today, fun, goal]);
  const jump = (e, id) => {
    e.preventDefault();
    setOpen((o) => ({ ...o, [id]: true }));
    window.history.replaceState(null, "", `#${id}`);
    const el = document.getElementById(id);
    el.scrollIntoView({ block: "start" });
    el.querySelector("button")?.focus({ preventScroll: true });
  };
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" }); }, [hash]);

  return (
    <Page>
      <div className="wrap rm">
        <header className="rm-top">
          <h1>Roadmap</h1>
          <p className="lede">{all.steps} of {plural(all.of, "step")} done, {num(all.hours)} of {all.ofHours} hours. {when.expected > 0 && `The plan expects ${num(when.expected)} by today.`}</p>
        </header>
        <PlanStrip label="Jump to a phase" blocks={blocks} onPick={jump} />

        <div className="rm-grid">
          <aside className="rm-side" aria-label="Where things stand">
            <Publish changes={changes} kept={kept} none={all.steps + all.checks === 0} />
            <Standing when={when} all={all} />
          </aside>
          <div className="rm-main">
            <NextUp ticks={ticks} tick={tick} time={time} when={when} />
            <div className="rm-rest">
              <div className="rm-phases">
                {phases.map((p) => <Phase key={p.id} phase={p} open={!!open[p.id]} onOpen={(yes) => setOpen((o) => ({ ...o, [p.id]: yes }))} ticks={ticks} tick={tick} time={time} />)}
                <Fold as="h2" className="rm-phase" id={TEAMS.id} title={`Phase ${TEAMS.n}: ${TEAMS.name}`} mark="waiting" aside="2028" open={!!open[TEAMS.id]} onOpen={(yes) => setOpen((o) => ({ ...o, [TEAMS.id]: yes }))}>
                  <p>{TEAMS.intro}</p>
                  <Rows head={["Item", "Starts when", "Hours"]} rows={TEAMS.items.map(([a, b, h]) => [a, b, `${h} h`])} />
                  <p>{TEAMS.also}</p>
                </Fold>
                {[[FUN, fun], [GOAL, goal]].map(([u, c]) => (
                  <Fold key={u.id} as="h2" className="rm-phase" id={u.id} title={u.name} mark={c.state} aside={<><span className="sr-only">{SAYS[c.state]}. </span>{c.done} of {plural(c.of, "step")}<span className="rm-wide">, {u.span.toLowerCase()}</span></>} open={!!open[u.id]} onOpen={(yes) => setOpen((o) => ({ ...o, [u.id]: yes }))}>
                    <p>{u.intro}</p>
                    {u.groups.map((g) => (
                      <div key={g.name} className="rm-group">
                        <div className="rm-idea">
                          <div><h3>{g.name}</h3><p>{g.needs}</p></div>
                          <Pic name={g.shows} wip={!g.steps.every((s) => ticks[s.id]?.done)} />
                        </div>
                        <Steps steps={g.steps} ticks={ticks} tick={tick} time={time} />
                      </div>
                    ))}
                    {u.parked && <p className="rm-out">{u.parked}</p>}
                  </Fold>
                ))}
              </div>

              <h2 className="rm-h">Lists to work from</h2>
              <Release />
              <Fold title="A 30-minute session with a student">
                <p><b>Before.</b> {SESSION.before}</p>
                <p><b>Say first.</b> &ldquo;{SESSION.say}&rdquo;</p>
                <p><b>Tasks.</b> Read each one aloud, then stay quiet.</p>
                <ol>{SESSION.tasks.map((t) => <li key={t}>{t}</li>)}</ol>
                <p><b>After.</b> {SESSION.after}</p>
                <p><b>Write down.</b> {SESSION.record}</p>
                <p><b>Target.</b> {SESSION.target}</p>
              </Fold>
              <Fold title="A 30-minute interview with a CubeSat team">
                <p>Ask about what happened, not about what the team would like. Mention the planner only at the end.</p>
                <ol>{INTERVIEW.map((t) => <li key={t}>{t}</li>)}</ol>
                <p><b>Gate 2 counts two things:</b> teams that describe a pointing question they answered by hand in the past year, and teams that agree to try the planner with their own mission.</p>
              </Fold>

              <h2 className="rm-h">Behind the plan</h2>
              <Fold title="How the plan works"><ul>{RULES.map((r) => <li key={r}>{r}</li>)}</ul></Fold>
              <Fold title="The same plan by area"><Rows head={["Area", "Foundation and Scenes", "Learn and listen", "Orbit and pointing"]} rows={AREAS} /></Fold>
              <Fold title="Measures"><Rows head={["Measure", "Today", "Target"]} rows={MEASURES} /></Fold>
              <Fold title="Risks"><Rows head={["Risk", "Likelihood", "Response"]} rows={RISKS} /></Fold>
              <Fold title="Parked ideas"><Rows head={["Idea", "Why it waits"]} rows={PARKED} /></Fold>
              <Fold title="What changed since 15 December"><Rows head={["Subject", "Before", "Now", "Reason"]} rows={CHANGES} /></Fold>
              <p className="rm-edition">Edition of {EDITION}. The plan lives in <code>src/data/plan.js</code>.{LAST_TICK && ` Last tick published ${LAST_TICK.slice(0, 10)}.`}</p>
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}

/* ---------- a box to tick ---------- */

function Tick({ checked, onChange, children, className = "" }) {
  return (
    <label className={`rm-tick${checked ? " on" : ""} ${className}`}>
      <span className="rm-box">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <m.path key={motionReady() ? "m" : checked} d="M4.6 10.6l3.7 3.7 7.3-8.5" initial={false} animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }} transition={QUICK} />
        </svg>
      </span>
      <span className="rm-said">{children}</span>
    </label>
  );
}

/** How long it really took. The plan wants this for Phases 0 and 1, to correct the later estimates. */
function Took({ step, value, onChange }) {
  const [text, setText] = useState(value === undefined ? "" : num(value));
  const commit = () => { const v = parseFloat(text.replace(",", ".")); onChange(v > 0 ? v : 0); if (!(v > 0)) setText(""); };
  return (
    <label className="rm-took">Took <input className="field" inputMode="decimal" value={text} placeholder={num(step.hours)} aria-label={`Hours ${step.id} really took`} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} /> h</label>
  );
}

/* ---------- the next step ---------- */

function NextUp({ ticks, tick, time, when }) {
  const step = nextStep(PHASES, ticks);
  const [last, setLast] = useState(null); // the step just ticked here
  const shownLast = last && ticks[last.id]?.done ? last : null;
  const late = step && when.late.some((s) => s.id === step.id);
  return (
    <section className="rm-next" aria-labelledby="next-t">
      <h2 id="next-t">Next up</h2>
      <div className="rm-next-box">
        <AnimatePresence mode="popLayout" initial={false}>
          {step ? (
            <m.div key={step.id} className={`rm-next-in${step.shows ? " pic" : ""}`} initial={motionReady() ? { opacity: 0, x: 40 } : false} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={SLIDE}>
              <div>
                <h3><span className="num">{step.id}</span> {step.name}</h3>
                <p className="rm-meta">{plural(step.hours, "hour")}, {step.group.when}{late ? ". Its dates have passed" : ""}</p>
                <p>{step.text}</p>
                <button type="button" className="btn primary" onClick={() => { tick(step.id, true); setLast(step); }}>Mark {step.id} as done</button>
              </div>
              {step.shows && <Pic name={step.shows} wip />}
            </m.div>
          ) : (
            <m.div key="end" className="rm-next-in" initial={false} animate={{ opacity: 1, x: 0 }}><div><h3>Every step is ticked</h3><p>What&apos;s left is in the gates, in Phase 4, and under For fun and End goal.</p></div></m.div>
          )}
        </AnimatePresence>
      </div>
      <div role="status">
        <Reveal show={!!shownLast}>
          {shownLast && (
            <p className="rm-last">
              <span><b>{shownLast.id} is done.</b></span>
              <Took key={shownLast.id} step={shownLast} value={ticks[shownLast.id].hours} onChange={(h) => { if (h !== (ticks[shownLast.id].hours || 0)) time(shownLast.id, h); }} />
              <button type="button" className="link-btn" onClick={() => tick(shownLast.id, false)}>Undo</button>
            </p>
          )}
        </Reveal>
      </div>
    </section>
  );
}

/** A picture of the thing a step builds. */
function Pic({ name, wip }) {
  return <div className="rm-pic"><Shot name={name} alt="" />{wip && DESIGNS.has(name) && <Wip />}</div>;
}

/* ---------- phases ---------- */

function Fold({ id, title, mark, aside, open, onOpen, children, className = "", as: Heading = "h3" }) {
  const [mine, setMine] = useState(false);
  const on = open ?? mine, set = onOpen || setMine, body = useId();
  return (
    <section className={`rm-fold ${className}`} id={id}>
      <Heading className="rm-fold-h">
        <button type="button" aria-expanded={on} aria-controls={on ? body : undefined} onClick={() => set(!on)}>
          {mark && <StateMark state={mark} size={18} />}
          <span className="rm-fold-t">{title}</span>
          {aside && <span className="rm-fold-a">{aside}</span>}
          <m.svg key={motionReady() ? "m" : on} className="rm-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" initial={false} animate={{ rotate: on ? 180 : 0 }} transition={OPEN}><path d="M6 9l6 6 6-6" /></m.svg>
        </button>
      </Heading>
      <Reveal show={on} id={body}><div className="rm-fold-b">{children}</div></Reveal>
    </section>
  );
}

function Steps({ steps, ticks, tick, time }) {
  return (
    <ul>
      {steps.map((s) => (
        <li key={s.id}>
          <Tick checked={!!ticks[s.id]?.done} onChange={(yes) => tick(s.id, yes)}><b><span className="num">{s.id}</span> {s.name}</b><span>{s.text}</span></Tick>
          <span className="rm-hours">{num(s.hours)} h</span>
          {ticks[s.id]?.done && <Took key={String(ticks[s.id].hours)} step={s} value={ticks[s.id].hours} onChange={(h) => { if (h !== (ticks[s.id].hours || 0)) time(s.id, h); }} />}
        </li>
      ))}
    </ul>
  );
}

function Phase({ phase: p, open, onOpen, ticks, tick, time }) {
  const c = p.count;
  return (
    <Fold as="h2" id={p.id} className="rm-phase" title={`Phase ${p.n}: ${p.name}`} mark={p.state} open={open} onOpen={onOpen}
      aside={<><span className="sr-only">{p.says}. </span>{c.steps} of {c.of} steps<span className="rm-wide">, {p.span}</span></>}>
      <p className="rm-result"><b>At the end:</b> {p.result}</p>
      <p>{p.intro}</p>
      {p.needs && <p><b>{p.needs}.</b></p>}
      {p.groups.map((g) => (
        <div key={g.when} className="rm-group">
          <h3>{g.when}</h3>
          <Steps steps={g.steps} ticks={ticks} tick={tick} time={time} />
        </div>
      ))}
      <div className="rm-gate">
        <h3>Gate {p.n}, {p.gate.when}: {p.gate.ask}</h3>
        <ul>{p.gate.checks.map(([id, text]) => <li key={id}><Tick checked={!!ticks[id]?.done} onChange={(yes) => tick(id, yes)}>{text}</Tick></li>)}</ul>
        <p className="rm-verdict" role="status">{c.checks === c.ofChecks ? <><StateMark state="out" /> Gate {p.n} is passed.</> : `${c.checks} of ${c.ofChecks} conditions met.`}</p>
        {p.gate.otherwise && <p>{p.gate.otherwise}</p>}
      </div>
      <p className="rm-out"><b>Left out on purpose:</b> {p.out.charAt(0).toLowerCase() + p.out.slice(1)}</p>
    </Fold>
  );
}

/** Ticked again for every release, so it stays on this device. */
function Release() {
  const [done, setDone] = usePref("release-list", {});
  const n = RELEASE.filter(([id]) => done[id]).length;
  return (
    <Fold title="Before every release" aside={n ? `${n} of ${RELEASE.length}` : null}>
      <ul>{RELEASE.map(([id, text]) => <li key={id}><Tick checked={!!done[id]} onChange={(yes) => setDone((d) => ({ ...d, [id]: yes }))}>{text}</Tick></li>)}</ul>
      <p className="rm-reset"><span>This list isn&apos;t published. It starts over with each release.</span> {n > 0 && <button type="button" className="link-btn" onClick={() => setDone({})}>Clear it</button>}</p>
    </Fold>
  );
}

/* ---------- where things stand ---------- */

function Standing({ when, all }) {
  const list = (steps) => steps.map((s) => s.id).join(", ");
  return (
    <dl className="rm-stand">
      <div><dt>On now</dt><dd>{when.now.length ? list(when.now) : "Nothing is planned for today"}</dd></div>
      {when.late.length > 0 && <div><dt>Past their dates</dt><dd>{list(when.late)}</dd></div>}
      <div><dt>Gates</dt><dd>{all.checks} of {all.ofChecks} conditions met</dd></div>
      {all.took > 0 && <div><dt>Your real time</dt><dd>{num(all.took)} h for steps planned at {num(all.tookPlan)} h</dd></div>}
    </dl>
  );
}

function Publish({ changes, kept, none }) {
  const n = Object.keys(changes).length;
  const [sent, setSent] = useState(null); // the ticks that were in the last file
  const [copied, setCopied] = useState(false);
  const text = formatTicks(changes);
  const waiting = sent === text;
  const aim = (e) => { e.currentTarget.href = publishUrl(changes); }; // before the click, so "open in a new tab" works too
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { window.prompt("Copy these lines:", text); } };
  return (
    <section className={`rm-pub${n ? " some" : ""}`} aria-label="Publishing">
      {!kept && <p className="rm-warn"><b>This browser isn&apos;t saving.</b> Publish before you close the page.</p>}
      {n === 0 ? <p>{none ? "Tick a step and it's saved on this device. Publish to put it on the site." : "Everything you've ticked is on the site."}</p> : (
        <>
          <p>{waiting ? <>In GitHub, press <b>Commit changes</b>. About a minute later, <button type="button" className="link-btn" onClick={() => window.location.reload()}>reload this page</button>.</> : <><b>{plural(n, "change")}</b> only on this device.</>}</p>
          <div className="rm-pub-acts">
            <a className={`btn sm${waiting ? "" : " primary"}`} href="https://github.com/StudentShake/Attitude-bench" target="_blank" rel="noreferrer" onPointerDown={aim} onFocus={aim} onClick={(e) => { aim(e); setSent(text); setCopied(false); }}>
              {waiting ? "Open GitHub again" : "Publish"}
            </a>
            <button type="button" className="link-btn" onClick={copy}>{copied ? "Copied" : "Copy as text"}</button>
          </div>
        </>
      )}
      <p className="rm-how">Publishing shows your ticks on every device and moves <Link className="link" to="/whats-next">What&apos;s next</Link> along. Anyone with this address can read the plan. Only you can publish.</p>
    </section>
  );
}

/* ---------- tables that fold into lists on a phone ---------- */

function Rows({ head, rows }) {
  return (
    <table className={`rm-rows c${head.length}`}>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((v, i) => (i ? <td key={head[i]} data-head={head[i]}>{v}</td> : <th key={head[i]} scope="row">{v}</th>))}</tr>)}</tbody>
    </table>
  );
}
