import { RAD } from "../../lib/attitude.js";

/** Where the page looks from until you say otherwise. Degrees, and kilometers above the ellipsoid. */
export const KSC = { name: "Kennedy Space Center", lat: 28.5728, lon: -80.649, h: 0.003 };

/** The same place in the units frames.js wants. */
export const siteOf = (p) => ({ lat: p.lat * RAD, lon: p.lon * RAD, h: p.h || 0 });
