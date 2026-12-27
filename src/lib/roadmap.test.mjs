/* The roadmap data, the ticks and the public page. Run with: npm run test:roadmap */
import fs from "node:fs";
import * as plan from "../data/plan.js";
import { STAGES, STATE } from "../data/next.js";
import {
  parseTicks, formatTicks, mergeTicks, unpublished, setDone, setHours, tally, finished, currentPhase, nextStep, schedule, dayFraction, publishUrl, stageState, itemDone, itemWip, stepsOf, isoDay,
} from "./progress.js";

let n = 0, bad = 0;
const ok = (cond, name) => { n++; if (!cond) { bad++; console.error("FAIL", name); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), `${name}: ${JSON.stringify(a)} should be ${JSON.stringify(b)}`);
const { PHASES, FUN, GOAL } = plan;
const steps = PHASES.flatMap(stepsOf), checks = PHASES.flatMap((p) => p.gate.checks), ideas = [...FUN.groups, ...GOAL.groups], extra = ideas.flatMap((g) => g.steps);

/* ---------- the plan holds together ---------- */
const ids = [...steps.map((s) => s.id), ...checks.map((c) => c[0]), ...extra.map((s) => s.id), ...plan.RELEASE.map((r) => r[0])];
eq(new Set(ids).size, ids.length, "every id is used once");
eq([steps.length, checks.length], [32, 16], "32 steps and 16 gate conditions");
eq(steps.reduce((t, s) => t + s.hours, 0), 179, "179 hours in all");
PHASES.forEach((p, i) => {
  eq(stepsOf(p).reduce((t, s) => t + s.hours, 0), p.hours, `${p.name}: hours add up`);
  eq([p.groups[0].from, p.groups.at(-1).to, p.gate.on], [p.from, p.to, p.to], `${p.name}: its groups fill its dates and the gate is on the last day`);
  p.groups.forEach((g, k) => { ok(g.from <= g.to, `${p.name} ${g.when}: starts before it ends`); if (k) ok(g.from > p.groups[k - 1].to, `${p.name} ${g.when}: starts after the one before`); });
  if (i) ok(p.from > PHASES[i - 1].to, `${p.name}: starts after ${PHASES[i - 1].name}`);
  ok(stepsOf(p).every((s) => s.id.startsWith(`${p.n}.`)) && p.gate.checks.every(([id]) => id.startsWith(`g${p.n}.`)), `${p.name}: ids belong to it`);
});

eq([FUN, GOAL].map((u) => [stepsOf(u).length, stepsOf(u).reduce((t, s) => t + s.hours, 0)]), [[21, 125], [7, 44]], "21 undated steps for fun and 7 for the end goal, counted apart from the plan");
ok(extra.every((s) => /^5\.\d+$/.test(s.id) && s.name && s.text && s.hours > 0) && ideas.every((g) => g.needs && g.shows), "each undated step can be ticked, and each idea says what comes first");

/* ---------- nothing private in a public repository, and the site's copy rules ---------- */
for (const f of ["plan.js", "next.js"]) {
  const text = fs.readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8");
  for (const word of [/\bProf\b/i, /\bDr\b/, /\$\d/, /\bprice/i, /\bpaid\b/i, /\u2014/]) ok(!word.test(text), `${f} doesn't contain ${word}`);
}
const copy = JSON.stringify(STAGES);
ok(!/\b(leverage|seamless|unlock|elevate|powerful|exciting)\b/i.test(copy), "no filler on the public page");

/* ---------- the public page points at real things ---------- */
const known = new Set([...steps, ...extra].map((s) => s.id)), undated = STAGES.filter((s) => ["fun", "goal"].includes(s.id));
const behind = undated.flatMap((s) => s.items.flatMap((i) => i.steps || []));
eq(new Set(behind).size, behind.length, "no undated step is behind two items");
eq(extra.map((s) => s.id).filter((id) => !behind.includes(id)), ["5.6"], "and all but the orbital drift are behind one");
const media = new Set(fs.existsSync(new URL("../assets/next/", import.meta.url)) ? fs.readdirSync(new URL("../assets/next/", import.meta.url)) : []);
for (const s of STAGES) {
  ok((s.from ? s.from <= s.to : undated.includes(s)) && s.line && s.name && s.when && s.bar && s.short.length <= 6, `${s.id}: complete`);
  for (const it of s.items) {
    ok((it.steps || []).every((id) => known.has(id)), `${s.id} / ${it.name}: its steps exist`);
    if (s.phases) ok(it.steps?.length > 0, `${s.id} / ${it.name}: has a step, so it can be ticked off`);
    if (it.clip) ok(["dark", "light"].every((t) => media.has(`${it.clip}-${t}.mp4`) && media.has(`${it.clip}-${t}.webp`)), `${it.clip}: a clip and a still in both themes`);
    if (it.shot) ok(["dark", "light"].every((t) => media.has(`${it.shot}-${t}.webp`)), `${it.shot}: a picture in both themes`);
    if (it.clip || it.shot) ok(it.alt?.length > 40, `${it.name}: described for someone who can't see it`);
  }
}
for (const s of [...steps, ...ideas]) if (s.shows) ok(media.has(`${s.shows}-dark.webp`), `${s.id || s.name}: its picture exists`);
eq(STAGES.filter((s) => s.phases).flatMap((s) => s.phases), PHASES.map((p) => p.n), "the public page covers every phase, in order");

/* ---------- reading and writing ticks ---------- */
const sample = "# a comment\n0.1 done 2026-12-27T10:18:21Z 2.5h\r\ng0.1 done 2026-12-27T10:19:02Z\n1.2 open 2026-12-28T09:12:44Z\nnonsense\n0.1 done yesterday\n";
const t0 = parseTicks(sample);
eq(t0, { "0.1": { done: true, at: "2026-12-27T10:18:21Z", hours: 2.5 }, "g0.1": { done: true, at: "2026-12-27T10:19:02Z" }, "1.2": { done: false, at: "2026-12-28T09:12:44Z" } }, "reads its own format and skips the rest");
eq(parseTicks(formatTicks(t0)), t0, "writes what it reads");
eq(formatTicks({ "g0.1": t0["g0.1"], "1.2": t0["1.2"], "0.1": t0["0.1"] }).split("\n").map((l) => l.split(" ")[0]), ["0.1", "g0.1", "1.2"], "in plan order");
eq(parseTicks("0.1 open 2026-12-27T10:00:00Z\n0.1 done 2026-12-27T09:00:00Z"), { "0.1": { done: false, at: "2026-12-27T10:00:00Z" } }, "the newest line wins inside a file");

// a small generator with a fixed seed, so a failure can be repeated
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const some = () => Object.fromEntries(ids.filter((id) => !id.startsWith("r")).filter(() => rnd() < 0.4).map((id) => {
  const done = rnd() < 0.7, t = { done, at: `2027-0${1 + Math.floor(rnd() * 9)}-1${Math.floor(rnd() * 10)}T0${Math.floor(rnd() * 10)}:00:00Z` };
  if (done && !id.startsWith("g") && rnd() < 0.5) t.hours = Math.round(rnd() * 40) / 4;
  return [id, t];
}));
const norm = (t) => formatTicks(t);
for (let i = 0; i < 300; i++) {
  const [a, b, c] = [some(), some(), some()];
  const distinct = Object.keys(a).every((k) => !b[k] || b[k].at !== a[k].at) && Object.keys(a).every((k) => !c[k] || c[k].at !== a[k].at) && Object.keys(b).every((k) => !c[k] || c[k].at !== b[k].at);
  ok(norm(mergeTicks(a, a)) === norm(a), "merging twice changes nothing");
  ok(norm(parseTicks(formatTicks(a))) === norm(a), "any set of ticks survives a file");
  if (distinct) {
    ok(norm(mergeTicks(a, b)) === norm(mergeTicks(b, a)), "the order of the files doesn't matter");
    ok(norm(mergeTicks(mergeTicks(a, b), c)) === norm(mergeTicks(a, mergeTicks(b, c))), "nor does how they're grouped");
  }
  // publishing what's missing leaves nothing to publish, and both devices then agree on what's done
  const change = unpublished(a, b), site = mergeTicks(b, parseTicks(formatTicks(change)));
  eq(unpublished(mergeTicks(a, site), site), {}, "publishing settles it");
}
ok(publishUrl(Object.fromEntries(ids.filter((id) => !id.startsWith("r")).map((id) => [id, { done: true, at: "2027-01-01T00:00:00Z", hours: 12.25 }]))).length < 6000, "a link with every tick in it stays short enough to open");
const link = new URL(publishUrl(t0, new Date("2026-12-27T10:20:00Z")));
eq([link.pathname, link.searchParams.get("filename")], ["/StudentShake/Attitude-bench/new/main", "src/data/progress/2026-12-27-102000.txt"], "opens a new file in the right folder");
eq(parseTicks(link.searchParams.get("value")), t0, "with the ticks in it");

/* ---------- ticking ---------- */
const at = (s) => new Date(`2027-01-02T${s}Z`);
let t = setDone({}, "0.1", true, at("10:00:00"));
eq(t["0.1"], { done: true, at: "2027-01-02T10:00:00Z" }, "tick");
t = setHours(t, "0.1", 3.13, at("10:01:00"));
eq(t["0.1"].hours, 3.25, "real hours, to a quarter");
eq(setHours(t, "0.1", 0, at("10:02:00"))["0.1"].hours, undefined, "zero clears them");
t = setDone(t, "0.1", false, at("10:03:00"));
eq(t["0.1"], { done: false, at: "2027-01-02T10:03:00Z" }, "untick drops the hours");
eq(unpublished(t, {}), {}, "a tick taken back before publishing leaves nothing to publish");
ok(unpublished(t, { "0.1": { done: true, at: "2027-01-01T00:00:00Z" } })["0.1"].done === false, "taking back a published tick is a change");

/* ---------- where things stand ---------- */
const all = (list) => Object.fromEntries(list.map((id) => [id, { done: true, at: "2027-01-01T00:00:00Z" }]));
const phaseIds = (k) => [...stepsOf(PHASES[k]).map((s) => s.id), ...PHASES[k].gate.checks.map((c) => c[0])];
eq(tally(PHASES, {}), { steps: 0, of: 32, hours: 0, ofHours: 179, checks: 0, ofChecks: 16, took: 0, tookPlan: 0 }, "nothing ticked");
eq(tally(PHASES[0], { "0.1": { done: true, at: "x", hours: 3 }, "0.2": { done: true, at: "x" } }), { steps: 2, of: 8, hours: 4.5, ofHours: 16, checks: 0, ofChecks: 5, took: 3, tookPlan: 2 }, "real time is compared with the plan for the same steps");
eq(nextStep(PHASES, {}).id, "0.1", "starts at the beginning");
eq(nextStep(PHASES, all(["0.1", "0.3"])).id, "0.2", "goes back for the one that was skipped");
eq(nextStep(PHASES, all(steps.map((s) => s.id))), null, "and stops at the end");
eq(currentPhase(PHASES, all(stepsOf(PHASES[0]).map((s) => s.id))).n, 0, "steps alone don't finish a phase, its gate has to pass");
ok(finished(PHASES[0], all(phaseIds(0))) && currentPhase(PHASES, all(phaseIds(0))).n === 1, "steps and gate do");
const s1 = schedule(PHASES, all(["0.1"]), "2026-12-29");
eq([s1.late.map((s) => s.id), s1.now.map((s) => s.id), s1.expected], [["0.2", "0.3"], ["0.4", "0.5"], 6], "what's late, what's on now, and the hours the plan expects");
eq(schedule(PHASES, {}, "2026-12-20"), { late: [], now: [], expected: 0 }, "before the start nothing is late");
eq([dayFraction("2027-01-01", "2027-01-31", "2026-12-31"), dayFraction("2027-01-01", "2027-01-31", "2027-02-01")], [null, null], "outside a span");
ok(Math.abs(dayFraction("2027-01-01", "2027-01-31", "2027-01-16") - 0.5) < 1e-9, "the middle of January is half way");
ok(/^\d{4}-\d\d-\d\d$/.test(isoDay()), "today as a date");

/* ---------- what the public sees ---------- */
const states = (ticks) => STAGES.filter((s) => s.from).map((s) => stageState(s, PHASES, ticks));
eq(states({}), ["out", "now", "planned", "maybe", "waiting"], "today");
eq(states(all([...phaseIds(0), ...phaseIds(1)])), ["out", "out", "now", "maybe", "waiting"], "after version 0.1");
eq(states(all([...phaseIds(0), ...phaseIds(1), "g2.1", "g2.2", "g2.3"])), ["out", "out", "now", "planned", "waiting"], "once Gate 2 says yes");
eq(states(all([0, 1, 2].flatMap(phaseIds))), ["out", "out", "out", "now", "waiting"], "during the orbit phase");
eq(states(all([0, 1, 2, 3].flatMap(phaseIds))), ["out", "out", "out", "out", "waiting"], "at the end");
ok(states({}).every((s) => STATE[s]), "every state has words");
const fun = STAGES.find((s) => s.id === "fun"), funState = (list) => stageState(fun, PHASES, all(list));
eq([funState([]), funState(["0.1", "2.4"]), funState(["5.7"]), funState(["5.7", "5.8", "5.9"])], ["waiting", "waiting", "now", "waiting"], "undated ideas are in the works while one is half done");
eq(stageState({ items: [{ steps: ["5.1"] }, { steps: ["5.2"] }] }, PHASES, all(["5.1", "5.2"])), "out", "and on the site once every one is");
eq(funState(extra.map((s) => s.id)), "waiting", "but a parked idea keeps the part open");
const goal = STAGES.find((s) => s.id === "goal"), goalState = (list) => stageState(goal, PHASES, all(list));
eq(STAGES.at(-1), goal, "the end goal comes last");
eq([goalState([]), goalState(["5.22"]), goalState(["5.22", "5.24", "5.27", "5.23", "5.26", "5.25", "5.28"])], ["waiting", "now", "out"], "the end goal waits, starts and finishes like the rest");
ok([...fun.items, ...goal.items].every((i) => i.steps || i.parked) && STAGES.flatMap((s) => s.items).filter((i) => i.parked).every((i) => !i.steps), "what's parked has no steps");
/* everything that isn't on the site says WIP, and nothing else does */
for (const s of STAGES) for (const i of s.items) eq(itemWip(i, s, {}), s.id !== "now", `${i.name}: ${s.id === "now" ? "no label, it's here" : "WIP"}`);
const cube = fun.items.find((i) => i.clip === "track");
ok(!itemWip(cube, fun, all(["5.7", "5.8", "5.9"])) && itemWip(cube, fun, all(["5.7", "5.8"])), "the label goes once the last step is ticked");
eq(formatTicks(all(["5.10", "5.2", "3.8", "g3.1", "5.1"])).split("\n").map((l) => l.split(" ")[0]), ["3.8", "g3.1", "5.1", "5.2", "5.10"], "5.10 comes after 5.2");
eq(nextStep(PHASES, all(steps.map((s) => s.id)))?.id, undefined, "Next up never shows an undated step");
ok(itemDone({ steps: ["1.7", "2.1"] }, all(["1.7", "2.1"])) && !itemDone({ steps: ["1.7", "2.1"] }, all(["1.7"])) && !itemDone({}, {}), "an item needs all of its steps");

/* ---------- what's in the folder can be read ---------- */
const dir = new URL("../data/progress/", import.meta.url);
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".txt"))) {
  const text = fs.readFileSync(new URL(f, dir), "utf8"), ticks = parseTicks(text);
  const lines = text.split("\n").filter((l) => l.trim() && !l.startsWith("#"));
  ok(lines.length > 0 && lines.every((l) => Object.keys(parseTicks(l)).length === 1), `${f}: every line is a tick`);
  ok(Object.keys(ticks).every((id) => ids.includes(id)), `${f}: every tick belongs to the plan`);
}

console.log(`roadmap: ${n - bad} passed, ${bad} failed`);
if (bad) process.exit(1);
