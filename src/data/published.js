import { mergeTicks, parseTicks } from "../lib/progress.js";

/* Every file in ./progress, merged. Each one was committed from the panel's Publish button. */
const files = import.meta.glob("./progress/*.txt", { query: "?raw", import: "default", eager: true });

export const PUBLISHED = mergeTicks(...Object.keys(files).sort().map((name) => parseTicks(files[name])));

/** When the newest tick was published, or null. */
export const LAST_TICK = Object.values(PUBLISHED).reduce((d, t) => (!d || t.at > d ? t.at : d), null);
