/** The example spacecraft's sizes in metres, kept apart from its 3D parts so the maths doesn't have to load them. */
export const SIZE = { x: 0.3405, y: 0.2263, z: 0.1 }, WING = { panels: 2, w: 0.2, l: 0.326, gap: 0.0075, t: 0.0018 };
/** Area seen from the thin end and from straight above, in square metres. */
export const AREA = { thin: SIZE.y * SIZE.z + 2 * WING.panels * WING.w * WING.t, flat: SIZE.x * SIZE.y + 2 * WING.panels * WING.w * WING.l };
