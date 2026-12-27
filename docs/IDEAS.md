# Notes for the undated ideas

These are steps 5.1 to 5.12 in `src/data/plan.js`. The films on `/whats-next#fun` are designs: each one shows a small model running, not a feature you can use. This page says what their numbers rest on and what a first version needs. Facts were looked up on 27 December 2026.

## Docking and inspection (5.1 to 5.6)

The order is detumble, fly around, match the target's spin, close in, docked.

Contact limits from the International Docking System Standard, revision F, table 3.3.1.1-2 [1]:

| At contact | Limit | In the design |
|---|---|---|
| Closing speed | 0.05 to 0.10 m/s | 0.06 m/s |
| Sideways speed | 0.04 m/s | 0 |
| Pitch, yaw and roll angle | 4° | 0° |
| Pitch, yaw and roll rate | 0.20°/s | 0°/s |
| Sideways offset | 0.10 m | 0 |

The design is a perfect approach. A real one needs errors in it, or the checks have nothing to catch.

What the model assumes: both spacecraft have inertias in the ratio 2.0 : 1.0 : 2.6. The target tumbles at 0.88°/s with no torque on it. Yours is released at about 6°/s, and thrusters damp the rate by a factor of e every 40 s. The fly-around is 8 m out. Orbital drift is left out, which is step 5.6.

What a first version needs:

- A rigid body step, `I ω' = −ω × I ω + torque`, with a fixed time step.
- A test that needs no reference data: with no torque, the angular momentum in inertial axes can't change. In the design it stays within 0.05 % for 13 minutes.
- `relativeQ` in `src/lib/scenes.js`, which already gives one attitude relative to another.
- A choice of how the spacecraft stops. Thrusters take minutes. Magnetic coils take orbits: one CubeSat team expects about two orbits from 10°/s [2].

It's a real job. In July 2024 the ADRAS-J spacecraft flew around a dead rocket stage at about 50 m [3].

## Tracking a real object (5.7 to 5.9)

- Ask for the camera only after a button press. The site has to be on HTTPS. Pictures are handled in the browser and never sent.
- For printed markers, try `js-aruco2` 2.0.0 (MIT, plain JavaScript) [4] or `apriltag-js-standalone` (BSD-3-Clause, WebAssembly) [5]. Compare their speed on a phone before choosing.
- Put a marker on every face of a cube, and solve one attitude from every corner in view. A single square seen almost straight on fits two attitudes, so the result can jump between them. Two faces in view settle it.
- Start each picture from the attitude found in the last one.
- Without markers, fit the edges of a known model. Begin with an object printed from the same GLB file. ADRAS-J found its way by comparing camera pictures with a model too [6]. Trained trackers such as FoundationPose need a strong graphics card, so they don't suit a site without a server.

The steadiness in the design is simulated. With 0.35 px of noise on marker corners the attitude shakes by 0.24° (root mean square), and with 1.6 px on plain edges by 0.75°. Measure it with a real camera before printing a number on the site.

## Phone as a controller (5.10 to 5.12)

- A phone reports `alpha`, `beta` and `gamma`: turns about z, then x′, then y″ [7]. In the course's notation that's a 3-1-2 sequence, so `EAToQ(alpha, beta, gamma, [3, 1, 2])` is the phone's [Q].
- It needs HTTPS. An iPhone asks for permission, and only after a tap: `DeviceOrientationEvent.requestPermission()`.
- Take out the screen's own rotation when the phone is on its side.
- Hold to turn: when the button goes down, remember both attitudes. While it's held, give the spacecraft the phone's change since then.
- Turning the spacecraft on the phone's own screen needs no server, so start there. Joining a phone to a computer needs a relay. Vercel Functions can hold a WebSocket open, but each connection is cut after a while, so it has to reconnect quietly [8].

## The Moon, Mars and other planets (parked)

A circular orbit 500 km up, two bodies only, and a shadow shaped like a cylinder:

| | Earth | The Moon | Mars |
|---|---|---|---|
| GM (km³/s²) | 398,600.4418 | 4,902.8 | 42,828.37 |
| Radius (km) | 6,378.137 | 1,737.4 | 3,396.2 |
| One lap | 94.6 min | 158.3 min | 123.1 min |
| Turn rate to keep looking down | 3.80°/min | 2.27°/min | 2.93°/min |
| Longest time in shadow | 35.8 min | 44.8 min | 41.5 min |

Radii and rotation periods match NASA's fact sheets [9] [10].

One thing in Phase 3 makes this cheap later: keep the planet's GM, radius, spin and pole in one object, and pass it in, instead of writing Earth's values into the code.

## Sources

1. [IDSS Interface Definition Document, revision F](https://ntrs.nasa.gov/api/citations/20220011643/downloads/IDSS%20IDD%20Rev%20F%20Final_07262022.pdf)
2. [The attitude control system of the OrCa2 CubeSat, Georgia Tech](https://repository.gatech.edu/entities/publication/e40d18bd-0e73-4e0f-96a2-e306bd9634c7)
3. [Astroscale on the ADRAS-J fly-around](https://www.astroscale.com/news/astroscales-adras-j-continues-to-make-history-successfully-demonstrates-fly-around-observations-of-space-debris)
4. [js-aruco2](https://www.jsdelivr.com/package/npm/js-aruco2)
5. [apriltag-js-standalone](https://github.com/arenaxr/apriltag-js-standalone)
6. [Astroscale on the approach to within 50 m](https://www.astroscale.com/fr/news/historic-approach-to-space-debris-astroscales-adras-j-closes-in-by-50-meters)
7. [W3C Device Orientation and Motion](https://www.w3.org/TR/orientation-event/)
8. [WebSocket support in Vercel Functions](https://vercel.com/changelog/websocket-support-is-now-generally-available)
9. [NASA Moon fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html)
10. [NASA Mars fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html)
