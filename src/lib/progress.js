/**
 * Ticks on the roadmap, as plain data.
 *
 * ticks: { "0.1": { done: true, at: "2026-12-27T10:18:21Z", hours: 2.5 }, … }
 *
 * They're kept on the device at once. Publishing writes the ones the site
 * doesn't know yet to a small text file in src/data/progress. Every file there
 * is read, and for each item the newest line wins, so ticks from two devices
 * never overwrite each other and the folder doubles as a log.
 */

/** Line up with the plan: a step (0.1) or a gate condition (g0.1). */
const LINE = /^(g?\d+\.\d+)\s+(done|open)\s+(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ)(?:\s+(\d+(?:\.\d+)?)h)?\s*$/;

export function parseTicks(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = LINE.exec(line.trim());
    if (!m) continue; // comments, blank lines, and anything typed by hand that doesn't fit
    const tick = { done: m[2] === "done", at: m[3] };
    if (m[4] !== undefined) tick.hours = +m[4];
    if (!out[m[1]] || out[m[1]].at <= tick.at) out[m[1]] = tick;
  }
  return out;
}

const byId = (a, b) => {
  const [x, y] = [a, b].map((s) => s.replace("g", "").split(".").map(Number));
  return x[0] - y[0] || Number(a[0] === "g") - Number(b[0] === "g") || x[1] - y[1];
};

export const formatTicks = (ticks) => Object.keys(ticks).sort(byId)
  .map((id) => `${id} ${ticks[id].done ? "done" : "open"} ${ticks[id].at}${ticks[id].hours !== undefined ? ` ${ticks[id].hours}h` : ""}`).join("\n");

/** For each item, the newest entry. */
export function mergeTicks(...sets) {
  const out = {};
  for (const set of sets) for (const [id, t] of Object.entries(set || {})) if (!out[id] || out[id].at <= t.at) out[id] = t;
  return out;
}

const same = (a, b) => !!a && !!b && a.done === b.done && a.hours === b.hours;

/** What's on this device that the site doesn't know yet. Ticking and unticking again leaves nothing to publish. */
export function unpublished(local, published) {
  const out = {};
  for (const [id, t] of Object.entries(local || {})) {
    const p = published[id];
    if (p ? t.at > p.at && !same(t, p) : t.done) out[id] = t;
  }
  return out;
}

const stamp = (date) => `${date.toISOString().slice(0, 19)}Z`;

export const setDone = (ticks, id, done, now = new Date()) => {
  const { hours, ...rest } = ticks[id] || {};
  return { ...ticks, [id]: { ...rest, done, at: stamp(now), ...(done && hours !== undefined ? { hours } : {}) } };
};

/** How long a step really took. Empty or zero clears it. */
export const setHours = (ticks, id, hours, now = new Date()) => {
  const tick = { ...(ticks[id] || { done: true }), at: stamp(now) };
  if (hours > 0) tick.hours = Math.min(999, Math.round(hours * 4) / 4);
  else delete tick.hours;
  return { ...ticks, [id]: tick };
};

/* ---------- reading the plan ---------- */

const isDone = (ticks, id) => !!ticks[id]?.done;
export const stepsOf = (phase) => phase.groups.flatMap((g) => g.steps.map((s) => ({ ...s, group: g })));

/** Counts for one phase or several. `took` only covers steps with a real time, and `tookPlan` is the plan for those same steps. */
export function tally(phases, ticks) {
  const steps = [phases].flat().flatMap(stepsOf);
  const checks = [phases].flat().flatMap((p) => p.gate.checks);
  const done = steps.filter((s) => isDone(ticks, s.id));
  const timed = done.filter((s) => ticks[s.id].hours !== undefined);
  const sum = (list, f) => list.reduce((n, s) => n + f(s), 0);
  return {
    steps: done.length, of: steps.length, hours: sum(done, (s) => s.hours), ofHours: sum(steps, (s) => s.hours),
    checks: checks.filter(([id]) => isDone(ticks, id)).length, ofChecks: checks.length,
    took: sum(timed, (s) => ticks[s.id].hours), tookPlan: sum(timed, (s) => s.hours),
  };
}

/** A phase is finished when its steps and its gate are. */
export const finished = (phase, ticks) => { const t = tally(phase, ticks); return t.steps === t.of && t.checks === t.ofChecks; };

/** The phase being worked on: the first one that isn't finished. */
export const currentPhase = (phases, ticks) => phases.find((p) => !finished(p, ticks)) || null;

/** The first open step, in plan order. */
export function nextStep(phases, ticks) {
  for (const p of phases) for (const s of stepsOf(p)) if (!isDone(ticks, s.id)) return { ...s, phase: p };
  return null;
}

/** Hours the plan expects by the end of a day (ISO date), and the open steps whose days have passed. */
export function schedule(phases, ticks, today) {
  const steps = phases.flatMap(stepsOf);
  const past = steps.filter((s) => s.group.to < today);
  const ongoing = steps.filter((s) => s.group.from <= today && s.group.to >= today);
  return { late: past.filter((s) => !isDone(ticks, s.id)), now: ongoing.filter((s) => !isDone(ticks, s.id)), expected: past.reduce((n, s) => n + s.hours, 0) };
}

/** Local calendar day as an ISO date. */
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Where a day falls in a span of days, from 0 to 1. Null outside it. */
export function dayFraction(from, to, day) {
  const t = (s) => Date.parse(`${s}T12:00:00Z`);
  if (day < from || day > to) return null;
  return (t(day) - t(from) + 43200000) / (t(to) - t(from) + 86400000);
}

/* ---------- publishing ---------- */

const REPO = "https://github.com/StudentShake/Attitude-bench";

/** GitHub's new-file page with the name and the text already filled in. */
export function publishUrl(changes, now = new Date()) {
  const name = `src/data/progress/${stamp(now).slice(0, 19).replace("T", "-").replaceAll(":", "")}.txt`;
  const text = `# Published from the roadmap panel. One line for each change, newest wins.\n${formatTicks(changes)}\n`;
  return `${REPO}/new/main?${new URLSearchParams({ filename: name, value: text })}`;
}

/* ---------- what the public page shows ---------- */

/** On the public page, an item is done when every step behind it is. */
export const itemDone = (item, ticks) => !!item.steps && item.steps.every((id) => isDone(ticks, id));

/** Everything that isn't on the site yet says WIP. */
export const itemWip = (item, stage, ticks) => !stage.out && !itemDone(item, ticks);

/**
 * out      it's on the site
 * now      its phase is being worked on
 * planned  it has dates
 * maybe    it has dates, but the gate before it still has to say yes
 * waiting  it has no dates
 */
export function stageState(stage, phases, ticks) {
  if (!stage.phases) {
    if (stage.out || stage.items.every((i) => itemDone(i, ticks))) return "out";
    return stage.items.some((i) => !itemDone(i, ticks) && i.steps?.some((id) => isDone(ticks, id))) ? "now" : "waiting";
  }
  const mine = phases.filter((p) => stage.phases.includes(p.n));
  if (mine.every((p) => finished(p, ticks))) return "out";
  const now = currentPhase(phases, ticks);
  if (now && stage.phases.includes(now.n)) return "now";
  const before = phases.find((p) => p.n === stage.phases[0] - 1);
  return mine.some((p) => p.needs) && before && !before.gate.checks.every(([id]) => isDone(ticks, id)) ? "maybe" : "planned";
}
