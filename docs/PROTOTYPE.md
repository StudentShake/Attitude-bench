# Prototype: bench and scenes

Branch `prototype/bench-and-scenes`, built on `a72b6bf`. It is for side-by-side comparison with the live site. It is not merged and does not touch production.

## What to compare

| Page | Live site | This branch |
|---|---|---|
| Playground at 1280 × 720 | One full read-out and part of a second fit on the screen | All four read-outs, the spacecraft and the replay bar fit |
| Playground on a phone | The spacecraft scrolls away before the quaternion appears | The spacecraft stays pinned while the numbers scroll |
| Turning the spacecraft | Free drag only | Free drag, one ring per body axis with the angle shown, or X, Y, Z and the arrow keys |
| Mistakes | No undo | Undo and redo everywhere (Ctrl+Z, Ctrl+Shift+Z) |
| Scenes | Not present | `/scenes`: up to eight slews on a timeline, rate graph with a limit, save, open, link |
| Test Prep | One wrong check reveals every answer | Marks first, then the likely slip, a hint, and the working on request |
| Homework numbers | Not supported | `/test-prep?mine`: type the given values and your own answer |
| Browser without WebGL | Blank page | A flat drawing, and every number still works |
| Scrolling over a 3D figure | The page stops | The page scrolls. Ctrl + scroll or a pinch zooms |

## What did not change

`attitude.js`, `course.js`, `director.js`, `practice.js` and their two test files are byte for byte the same as on `main`.

```
npm test             # 13,316 + 18,363 checks
npm run test:scenes  # 8,834 checks: scene engine, number reading, own-number problems
npm run lint
npm run build
```

## New files

- `src/lib/scenes.js`: a plan as a pure function of time. `stateAt(prepare(plan), t)` gives the attitude, the body rate and the turn under way.
- `src/lib/readNumber.js`: reads `1/2`, `sqrt(3)/2`, `cos(30)`. Refuses what it cannot read instead of guessing.
- `src/lib/ownProblem.js`: turns typed homework values into the problem shape `practice.js` already grades.
- `src/lib/quatOps.js`, `hooks.js`, `format.js`, `describe.js`, `examples.js`: small helpers.
- `src/components/Stage.jsx`: the 3D view with a name, a description, keyboard control and a fallback.
- `src/components/FlatView.jsx`: the same view drawn as SVG.
- `src/components/SceneEditor.jsx`, `Timeline.jsx`: the Scenes page.
- `src/components/Instrument.jsx`, `ViewMenu.jsx`, `ProblemCard.jsx`, `Working.jsx`, `Mat.jsx`, `ErrorBoundary.jsx`.
- `src/pages/tutorial/Predict.jsx`: a guess-then-watch exercise in the Euler chapter.
- `.github/workflows/ci.yml`: lint, tests and build on every pull request.

## Known gaps

- No video export, no imported spacecraft models, no orbit or Sun. Those are later roadmap steps.
- Scenes can be reordered with buttons or Alt + arrow keys, not yet by dragging.
- Each scene starts and ends at rest. Slews do not blend into one another.
- Checked in Chrome only, with a software renderer. It still needs Safari on an iPhone or iPad, Firefox, a screen reader and a mid-range Android phone.
- No student has used it yet.
