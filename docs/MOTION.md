# Interface motion

Two kinds of movement live on this site, and they never share code.

- **The spacecraft.** Every turn is a pure function of time in `src/lib/director.js` and `src/lib/scenes.js`, built on the verified library. No animation library touches it, so the picture and the numbers cannot drift apart.
- **The interface.** Highlights, panels, blocks and ticks. These use [Motion](https://motion.dev) 15 (MIT license), through the few helpers in `src/lib/motion.js`.

## Why Motion

Compared on December 27, 2026. Sizes are compressed (gzip). Those of the first five were measured with the same bundler settings.

| Option | Size | License | Fit for this site |
|---|---|---|---|
| **Motion 15.0.3** | 6.6 kB with the page, 41 kB after it is idle | MIT | Everything needed in one place: dragging blocks into a new order while the others make room, things that animate as they leave, highlights that slide, one switch for reduced motion |
| GSAP 3.15.1 | 27 kB | Own license, free of charge | Strong for long choreographed timelines, which the site's own engine already does. The license excludes tools that compete with its owner, Webflow |
| anime.js 5.1.0 | 17.5 kB | MIT | Works outside React, so every use needs an effect and a clean-up |
| React Spring 10.1.2 | 16.9 kB | MIT | Good springs. No layout animation and no reordering |
| AutoAnimate 0.11 | 4.1 kB | MIT | Small and simple for lists. No dragging and little control |
| React `<ViewTransition>` | 0 kB | MIT | Built into React 19.3. Good for whole-page changes, with no dragging. Worth another look when React is updated |
| CSS scroll-driven animation | 0 kB | None | In every major browser since October 2026. Nothing here needs it yet |
| Magic UI, Animate UI and similar kits | Varies | Mostly free | Ready-made looks built on Tailwind, which this site does not use. They would replace its own style |
| Theatre.js, Rive, Lottie | 35 to 100 kB | Mixed | For animation drawn by hand in an editor. Everything here is computed |

## Where it is used

| Place | What moves | Why |
|---|---|---|
| Header | The mark slides to the section you opened | Shows where you went |
| Every segmented control | The highlight slides to your choice | Shows what changed |
| Scenes timeline | A block follows the pointer, and the others make room | Shows where it will land. The rate graph redraws as you drag |
| Test Prep | Marks, hints and working open in place | The page below slides instead of jumping |
| View menu | Opens from its button | Shows where it came from |
| What's next | The playhead follows your scrolling | Shows where in the year you are |
| Roadmap panel | Ticks, progress and folding sections | Confirms the action |

## Rules

1. Something moves only to answer an action or to show what changed. Nothing moves to decorate.
2. Use the three lengths in `motion.js`: `QUICK` 0.16 s, `SLIDE` 0.26 s, `OPEN` 0.32 s. Nothing in the interface takes longer than half a second.
3. With "reduce motion" on, every change is instant. `App.jsx` sets this once for the whole site. Clips do not start by themselves.
4. Import `m` from `motion/react-m`, never `motion` from `motion/react`. The build stays small, and `LazyMotion strict` fails loudly if you forget.
5. Check `motionReady()` before starting from an invisible state. Until the animation code has arrived, things must simply appear.
6. Every drag has a button and a keyboard path, and one undo.
7. Clips play one at a time, without sound, with a pause button.
