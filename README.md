# Attitude Bench

Spin a spacecraft and watch its attitude written four ways at once: the direction cosine matrix [Q], Euler angles α β γ, the single-axis rotation (û, θ) and the quaternion q. Built for AE 426 (Spacecraft Attitude Dynamics) at Embry-Riddle, in the course's own notation.

- **Tutorial**: six short chapters in course order, each with drawings and something to play with.
- **Playground**: drag the spacecraft or type into any card. Play a 3-2-1 sequence one turn at a time, or the same attitude as a single SAR turn. Tap an axis in the corner triad to look down it.
- **Scenes**: line up to eight slews on a timeline, choose the path and timing of each, drag them into a new order, and see the turn rate against a limit. Save a plan as a `.scene.json` file or share it as a link.
- **Sky** (early version, linked only from What's next): photograph the stars and get your camera's attitude, find where to look for a satellite, and follow every turn between an orbit file and a photo. See `docs/SKY.md`.
- **Film** (early version, linked only from What's next): pick a few jobs and a date, and it films a CubeSat doing them in one lap, then saves an MP4. See `docs/FILM.md`.
- **Test Prep**: generated conversion problems, graded, with the working and a hint when the slip is a common one. It also checks numbers from your own homework.
- **What's next**: the roadmap for visitors, with short clips of what just landed and designs of what comes later. Anything marked WIP isn't finished yet.

## Notation

Follows the AE 426 course notation.

| | |
|---|---|
| DCM | [Q] maps inertial to body, v\|B = [Q] v\|I. Row i is body axis i in inertial coordinates. |
| Euler angles | α, β, γ are the 1st, 2nd, 3rd rotations. 3-2-1 is [Q] = R1(γ) R2(β) R3(α). α, γ in [0°, 360°). |
| SAR | û and θ in [0°, 180°], DCM → SAR keeps the axis signs (γ = +2 sin θ). |
| Quaternion | Scalar last: q = [û sin(θ/2); cos(θ/2)], shown with q4 ≥ 0. |

## Code

- `src/lib/attitude.js`: the conversion engine (radians, scalar-first internally).
- `src/lib/course.js`: the course notation on top of it. The UI only reads through this.
- `src/lib/director.js`: animations as pure functions of time, built on the library.
- `src/lib/practice.js`: Test Prep problem generator, grader and slip detector.
- `src/lib/scenes.js`: a list of slews as pure functions of time, built on the library.
- `src/lib/frames.js`: TEME, J2000, ECEF, the horizon and a camera, as [Q]s. `satellites.js` reads orbit files, `startracker.js` finds the attitude in a photo.
- `src/lib/film/`: plans a lap from a list of jobs and says what every frame of the film holds. `src/pages/film/stage` draws it.
- `src/lib/motion.js`: how the interface around it moves. See `docs/MOTION.md`.

## The roadmap

The whole plan is in `src/data/plan.js`. It feeds two pages:

- `/admin` is the panel: every step, gate and list, with boxes to tick. A tick is saved on the device at once. **Publish** opens GitHub with a small file already filled in, and committing it puts the ticks on every device. The panel isn't in the menu and search engines are told to skip it. It has no password, and this repository is public, so keep names and money out of the plan.
- `/whats-next` is the public version. Its words are in `src/data/next.js`, and it moves along by itself as published steps are ticked.

Wanted ideas without a date (the sky, deployment and detumbling, attitude through an orbit change, docking, tracking a real object, a phone as a controller) are in `FUN`. The end goal, a film of a whole mission, is in `GOAL`; `/film` is its first version. Together they're steps 5.1 to 5.35, counted apart from the 32 dated steps, and `docs/IDEAS.md` says what each one needs. The Moon, Mars and other planets are parked.

Everything that isn't on `main`, or isn't finished, says **WIP** on the site. On What's next the label goes by itself once every step behind an item is ticked and published. Pictures of WIP things are designs, in `src/assets/next`. When a feature is built, replace its picture with the real thing.

`src/lib/progress.js` reads, merges and writes the ticks. The files are in `src/data/progress`.

## Run it

```
npm install
npm run dev      # local site
npm test         # attitude.test.mjs (13,316 checks) + course.test.mjs (course notation, animations, Test Prep)
npm run test:scenes  # scenes.test.mjs (slews, rates, files, links, number reading)
npm run test:sky     # sky.test.mjs (frames and satellites against ERFA and Skyfield, the star tracker, photo metadata)
npm run test:film    # film.test.mjs (80 films: smooth turns, real turn rates, a level camera; about 20 seconds)
npm run test:roadmap # roadmap.test.mjs (the plan, the ticks, the What's next page)
npm run test:styles  # styles.test.mjs (no page's styles leak into another page)
npm run build
```

No accounts, no ads, no trackers. Fonts are bundled, so the site makes no third-party requests by itself. The Sky page asks CelesTrak for orbits, and only when you press the button. Photos stay on the device.

See `docs/REDESIGN.md` for the design notes, `docs/MOTION.md` for how the interface moves, `docs/RELEASE-2026-12-27.md` for the last big change, `docs/IDEAS.md` for the undated ideas, `docs/SKY.md` for the Sky page, `docs/FILM.md` for the film maker and `docs/persona-run.md` for a scripted walkthrough.

## License

Copyright © 2026 Shaik Rayhan Anwar. All rights reserved. See [LICENSE](LICENSE).
