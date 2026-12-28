# Notes for the undated ideas

These are steps 5.1 to 5.35 in `src/data/plan.js`. The films on `/whats-next#fun` and `/whats-next#goal` are designs: each one shows a small model running, not a feature you can use. The one exception is the sky, which has a working page. This page says what their numbers rest on and what a first version needs. Facts were looked up on 27 December 2026.

## The sky (5.29 to 5.35)

A first version is on `/sky`, and `docs/SKY.md` says how it works, how it was checked and where it stops. The film runs the page's own code on a drawn photo: 386 spots, 382 of them matched to stars, and an attitude 1.9″ from the real one. The two satellites are real orbits of 27 December 2026.

What's left:

- **Real photos (5.29, 5.32).** Everything so far is drawn photos, and star pictures that other projects publish. Phones process night photos heavily: they stack frames, sharpen, and smooth noise into blotches. Only real ones will show whether that matters. A phone's main camera sees about 70° along its long side, and one term may not be enough for how the corners bend on every model.
- **Outside, with your eyes (5.30).** The finder agrees with other software to a tenth of an arcsecond. That says nothing about whether you can see the satellite, because brightness isn't worked out.
- **Stacks (5.33).** With the attitude of every photo known, each one can be turned onto the first and coloured by its time. Stars stay put and satellites draw rainbow lines.
- **Long lenses (5.34).** Under about 10° the 5,044 stars run out. The next step down is magnitude 8 or 9, which means 40,000 to 120,000 stars. That's too many to load with the page, so it would come in tiles.
- **An arrow (5.35).** The weak part is the phone's compass, which can be well off, above all near metal. One photo of the stars would correct it for that spot.

## Deployment and detumbling (5.1, 5.13 to 5.16)

"Deployment" or "separation" is what the industry calls it. The spin a spacecraft leaves with is its tip-off rate, and the whole stretch from release to normal work is the launch and early orbit phase.

What a deployer promises. One interface document asks a CubeSat to cope with 0.5 to 2.0 m/s and up to 5°/s about each axis, and aims for less than 2°/s [11]. The CubeSat Design Specification says nothing may unfold for the first 30 minutes, and no radio for 45 [12].

| In the design | Value |
|---|---|
| Push | 1.3 m/s |
| Spin | 5.2°/s in all: 2.2, 3.6 and −3.1°/s about x, y and z |
| Spacecraft | 3U, 4.6 kg, moments of inertia 0.0077, 0.048 and 0.048 kg m² |
| Coils | 0.2 A m² on each axis, on from minute 30 |
| Below 0.5°/s | minute 117, after 87 minutes of coils |
| Orbit | 500 km, 97.4°, circular |

What the model does:

- Earth's field is a dipole tilted by 9.7° that turns with the Earth. The coils follow the B-dot rule: once a second, measure how the field changed in body axes and push against the change. Torque is `m × B`, so there is never any along the field line. The line's direction changes round the orbit, which is what lets three coils stop all three axes.
- It never reaches zero. B-dot ends up following the field, which turns about twice per lap, so roughly 0.12°/s is left over. Stopping it fully takes a second controller.
- A push forwards leaves you behind. After one lap the CubeSat is 22 km behind the rocket, because the push also raises its orbit. The Clohessy-Wiltshire equations give this directly, and it makes a good question for a student.

Taking a place in the orbit with drag alone is how Planet spreads its Dove satellites, which have no thrusters [13]. Face-on to the air you sink, a lower orbit is faster, and you pull ahead. Edge-on you stay up and drop behind. In the design all three CubeSats take the same total drag in a different order, so they end at the same height.

| In the design | Edge-on | Face-on |
|---|---|---|
| Area facing the air | 0.012 m² | 0.162 m² |
| Sinks by | 16 m a day | 210 m a day |

With one fixed air density of 6 × 10⁻¹³ kg/m³, 120° apart takes 64 days. That's the best case. Planet's satellites have a 10 to 1 area ratio on paper and showed about 3 to 1 in orbit. The paper puts that down to time spent on other work, pointing errors and skin friction [14]. At 3 to 1 the same job takes about 76 days. Real air density also changes many times over with the Sun's activity.

What a first version needs: the rigid body step below, a field model (start with the dipole, then compare it with a published IGRF value), and playback that can run at 1,000 times real speed without the spin flickering. The design draws the spin at 15 times real speed and says so.

## Attitude through an orbit change (5.17 to 5.21)

Two burns take the spacecraft from 500 to 1,400 km, and one brings it down years later. The path is integrated with the engine pushing along the attitude the spacecraft really has. Nothing tells it where the orbit should go.

| In the design | Value |
|---|---|
| Spacecraft | 320 kg, one 400 N engine along +x |
| Burn 1, burn 2, burn 3 | 230, 223 and 350 m/s |
| Orbit after burn 2 | 1,399 by 1,401 km |
| Turn between burns 1 and 2 | 170° |
| Pointing error while burning | 0.8° at worst, with the engine 3 mm off the centre of mass |

- **Why the turn matters.** At the far side of a transfer you travel in the opposite direction in space. If you hold the attitude from burn 1, burn 2 slows you down. Here the low point drops to 273 km under the ground, and you get there 36 minutes later.
- **Small aiming errors matter less than people expect.** At 5° off you lose 0.4 % of the push, 20 m/s goes sideways, and the orbit tops out at 1,397 km instead of 1,400. At 20° off it's 1,350 km. The turn is what you can't skip.
- **Coming down.** In the United States, the FCC wants the satellites it licenses out of orbit within five years, if they finish their work below 2,000 km [15]. The design aims for Point Nemo, 2,688 km from the nearest land, where old spacecraft are sent [16].
- **Going up instead.** A geostationary satellite retires upwards. Its lowest point has to be at least 235 km + 1,000 × Cr × A/m above the geostationary height [17]. With Cr = 1.5 and 0.02 m² per kilogram, that's 265 km.

What a first version needs: orbit and time from Phase 3, a two-body step that includes thrust, and three checks that need no reference data. Energy can't change while the engine is off, the two burns have to match the formula for a Hohmann transfer when they're made very short, and a very short burn has to be undone by the same burn with the attitude reversed.

## Mission films (5.22 to 5.28)

The end goal. The film in the design runs for 26 seconds and shows one lap of an invented CubeSat on 14 September 2027. It was built to answer one question: what does the site need before it can make a film like the ones teams show at a design review?

| A film like that has | Step | What it needs |
|---|---|---|
| Shots with their own stretch of time | 5.22 | The mission timeline (3.6) |
| A camera that goes from the whole orbit to a close-up | 5.23 | Two scenes drawn on top of each other: the Earth in thousands of kilometres, and the spacecraft in its own units. One scene can't hold both sizes. |
| The orbit in the colour of each pointing mode | 5.24 | Pointing modes (3.5) |
| Captions and chapter names on cue | 5.25, 5.28 | Text drawn into the picture, with the site's own fonts |
| Charts with a limit and a moving dot | 5.26 | The rule checks (3.6), drawn as cards |
| Beams, a Sun line and places on the ground | 5.27 | Orbit and time (3.3) |
| 1080p, title and logo | 5.28 | Video export (2.4). The logo stays on the user's computer. |

Everything in the design's plan is computed: the pass over Daytona Beach (6 min 17 s above 10°), the turn rates (at most 1.1°/s, against a limit of 1.2), and the battery (80 % at its lowest, with 40 W from the cells and 14 W used). Those power numbers are invented.

The Earth in these films is made from NASA pictures (Blue Marble and Black Marble), which are free to use as long as NASA gets the credit [18]. The clouds are from Tom Patterson's Natural Earth III [19], and the coastlines are from Natural Earth. The credit is at the foot of `/whats-next`. The site can use the same pictures later. They weigh about 3 MB, so load them only on pages that show an orbit.

## Rigid bodies, for 5.1

`I ω' = −ω × I ω + torque`, with a fixed time step. There is a test that needs no reference data: with no torque, the angular momentum in inertial axes can't change.

## Docking and inspection (5.2 to 5.6)

The order is detumble (5.1), fly around, match the target's spin, close in, docked.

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

- The rigid body step above. In the design, the momentum stays within 0.05 % for 13 minutes.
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
11. [NanoRacks CubeSat Deployer interface document, section 4.1.6](https://s3vi.ndc.nasa.gov/ssri-kb/static/resources/Nanoracks-CubeSat-Deployer-NRCSD-IDD.pdf)
12. [CubeSat Design Specification, revision 14.1](https://www.nasa.gov/wp-content/uploads/2018/01/cubesatdesignspecificationrev14_12022-02-09.pdf)
13. [Orbit determination and differential-drag control of Planet Labs CubeSat constellations](https://arxiv.org/abs/1509.03270)
14. [Differential drag control scheme for a large constellation of Planet satellites, and on-orbit results](https://arxiv.org/abs/1806.01218)
15. [FCC: mitigation of orbital debris, the five-year rule](https://www.federalregister.gov/documents/2024/08/09/2024-17093/space-innovation-mitigation-of-orbital-debris-in-the-new-space-age)
16. [Sky at Night Magazine: Point Nemo](https://www.skyatnightmagazine.com/earth-from-space/point-nemo)
17. [Recommendation ITU-R S.1003-2: protecting the geostationary orbit](https://www.unoosa.org/documents/pdf/spacelaw/sd/R-REC-S1003-2-201012-IPDF-E.pdf)
18. [NASA: images and media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/)
19. [Natural Earth III clouds, Tom Patterson](https://www.shadedrelief.com/natural3/pages/clouds.html)
