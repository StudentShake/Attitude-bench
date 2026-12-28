# The film maker

`/film` makes a short film of one spacecraft, one lap and a few jobs. You pick the jobs. It finds when each one can happen, turns the spacecraft from one to the next, flies the camera, writes the words and saves an MP4. Everything runs in the browser, and nothing is uploaded.

This is an early version. Until it's released, only What's next links to it, it isn't in the menu, and search engines are told to skip it.

It says WIP because it only flies its own invented CubeSat on one orbit. It can't open your Scenes plan yet, and it hasn't been tried on many phones.

## The standard

A film from here should look like it came out of mission software. These are the rules. Anything new has to keep them.

**What you see**

1. **The sky is full.** 101,156 real stars and a real Milky Way, all where they belong on the film's date.
2. **The Earth is a photograph.** NASA's map at 21,600 pixels around the middle, with the sharp pieces loaded first where the film flies over. City lights come on at night.
3. **One Sun.** It lights the Earth and the spacecraft from the same place, turns red at the edge and goes out in the shadow.
4. **The spacecraft survives a close-up.** Cells, bolts, hinges, lens and antenna are all built as parts, so 4K shows more, not blur.

**How it moves**

5. **Nothing jumps.** Not the attitude, not the turn rate, not the camera.
6. **Turns are real turns.** The spacecraft speeds up, turns and slows down again. It never passes 1.5°/s, and the date in the corner says how fast time is running.
7. **You see every turn.** Each one gets at least 3.6 seconds, bigger ones get more, and the camera stays with the spacecraft.
8. **No cuts.** A long wait is sped up instead.
9. **The camera stays level** and never swings faster than 40°/s. It follows the spacecraft the whole way around.

**What it says**

10. **One line at a time.** Words fade in on their own, with a soft shade behind them. No boxes waiting to be filled.
11. **The opening is slow** enough to read the title and the list of jobs.
12. **Name what's pointing where.** The camera's view, the antenna's link, the Sun line and the place on the ground all have labels.
13. **Show both frames.** The Earth's inertial axes sit in the corner, and the body axes sit on the spacecraft.
14. **Charts show their limit,** with a dot that keeps up with the film.
15. **If a number's an estimate, say so.**
16. **Look at stills first.** Check the busiest moments before a full render.

## How it works

| File in `src/lib/film` | What it does |
|---|---|
| `world.js` | The orbit (500 km, 97.4°, circular), the Sun, places on the ground, and how high the spacecraft is in their sky |
| `jobs.js` | Which way each job points, and a turn between two of them that starts and ends moving with the job |
| `plan.js` | Tries a lap every 5°, fits the jobs in order, picks the roll of each one and keeps the turns under the limit |
| `clock.js` | How fast time runs at each moment |
| `camera.js` | A few places for the camera on each job, scored, and a level path between them |
| `film.js` | `makeFilm(spec).at(seconds)`: everything one frame needs. No frame depends on the one before. |

The picture is in `src/pages/film/stage`: `space.js` draws the Earth, air, Sun and stars, `craft.js` builds the spacecraft, and `hud.js` draws the lines and words. `save.js` steps through the film frame by frame and writes the MP4 with the browser's own video encoder, so a slow computer takes longer but drops nothing.

A film fits in a link: `/film?title=One+lap,+four+jobs&date=2027-06-21&jobs=charge,photo.manicouagan,send.daytona,edge`.

### Why the turns look smooth

A turn from one job to the next can't aim at a fixed attitude, because both ends are moving: the target slides past, and so does the station. So each turn is blended in the frame of the job it's leaving and the job it's joining. At the start it moves exactly with the old job, at the end exactly with the new one, and in between it eases from one to the other. That's why there's no kick when it arrives.

The other half is choosing well. A CubeSat can point its camera at the ground with any roll. The planner picks the roll that makes the turns on both sides small, keeps the wings level and leaves the cells some sunlight.

## How it's checked

`npm run test:film` makes 80 films and runs 1,492,898 checks on them: every target with every station, the stars, jobs in odd orders and two photos in one lap.

| Check | Limit | Worst case found |
|---|---|---|
| Jump in attitude where a job meets a turn | 0.001° | 0.0003° |
| Jump in turn rate there | 0.01°/s | 0.003°/s |
| Real turn rate | 1.52°/s | 1.46°/s |
| Shortest turn on screen | 3.6 s | 3.6 s |
| Turning on screen | 75° each second | 48° each second |
| Change in that between two frames | 7°/s | 3.8°/s |
| Camera swing | 40° each second | 39.6° each second |
| Lowest the camera goes | 290 km | 500 km |

`SHOW=1 npm run test:film` prints the worst cases.

## Where it stops

- One orbit, one invented 6U CubeSat, 9 targets, 8 stations and 4 stars.
- The Earth is a sphere here, and the air has no weather. The clouds are missing on purpose: old clouds over a dated film would be wrong.
- The spacecraft has no wheels, magnets or battery. The turns are smooth and slow enough to be real, but nothing here proves a given CubeSat could do them.
- Without 3D graphics the page shows a film made earlier. If a picture doesn't arrive, it says so and offers to try again.
- Saving needs a browser with a video encoder. Chrome was tested on a computer without a graphics card: 22 seconds at 720p took about four minutes. Phones, Safari and Firefox still need a try.

## Where the pictures come from

- Earth by day: NASA Blue Marble, June 2004, with relief and sea floor. City lights: NASA Black Marble 2016. Milky Way: NASA Deep Star Maps 2020. NASA doesn't endorse this site.
- Stars: the Hipparcos catalog, through d3-celestial 0.7.35.
- MP4 writing: Mediabunny 1.66.8.
- Lettering: B612, DINish, Jost, Michroma, Titillium Web, Share Tech Mono and STIX Two, all under the SIL Open Font License.

Every license is in `public/assets/third-party.txt`.
