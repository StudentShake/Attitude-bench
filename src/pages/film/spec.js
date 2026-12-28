/** A film as an address, so a link opens the same film: ?title=...&date=2027-06-21&jobs=charge,photo.manicouagan,send.daytona.long,edge */
import { DEFAULT } from "../../lib/film/film.js";
import { JOBS } from "../../lib/film/jobs.js";
import { LOOK_AT, STATIONS, TARGETS } from "../../lib/film/world.js";

export const MOST = 6, TITLE = 44;
export const LISTS = { targets: TARGETS, stations: STATIONS, stars: LOOK_AT };
export const placesFor = (kind) => LISTS[JOBS[kind].at] || null;
export const newJob = (kind) => ({ kind, place: placesFor(kind)?.[0].id, hold: "normal" });
const HOLDS = ["short", "normal", "long"], isDay = (d) => /^20[2-9]\d-\d\d-\d\d$/.test(d || "") && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().startsWith(d);

export function readSpec(params) {
  const jobs = (params.get("jobs") || "").split(",").slice(0, MOST).map((j) => { const [kind, ...rest] = j.split("."); if (!Object.hasOwn(JOBS, kind)) return null; const list = placesFor(kind), place = list ? (rest.find((r) => list.some((p) => p.id === r)) || list[0].id) : undefined; return { kind, place, hold: rest.find((r) => HOLDS.includes(r)) || "normal" }; }).filter(Boolean);
  return { title: (params.get("title") ?? DEFAULT.title).slice(0, TITLE), date: isDay(params.get("date")) ? params.get("date") : DEFAULT.date, jobs: jobs.length ? jobs : DEFAULT.jobs.map((j) => ({ hold: "normal", ...j })) };
}
export const writeSpec = (s) => ({ title: s.title, date: s.date, jobs: s.jobs.map((j) => [j.kind, j.place, j.hold !== "normal" && j.hold].filter(Boolean).join(".")).join(",") });
export const sameDay = isDay;
