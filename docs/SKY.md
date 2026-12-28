# The Sky page

This is an early version. Until it's released, only What's next links to it, it isn't in the menu, and search engines are told to skip it.

`/sky` has three parts that share one chain of frames:

- **Star tracker**: a photo of the night sky in, the camera's attitude out.
- **Find a satellite**: public orbits, a place and a time in; which way to face and how far to look up out.
- **Frames**: every turn between an orbit file and a photo, and what each shortcut costs.

It says WIP because no real phone photo has been through it yet.

## The chain

An orbit file gives mean elements. SGP4 turns them into a position in **TEME** (true equator, mean equinox). Star maps are in **J2000**. A camera has its own axes: x right, y down, z out through the lens.

| Step | Turns | Where |
|---|---|---|
| You, from latitude and longitude, to ECEF | none, an ellipsoid | `siteEcef` |
| ECEF to TEME | one about the pole, by Greenwich mean sidereal time (1982) | `ecefToTeme` |
| Satellite minus you | subtract, both in TEME | `lookAt`, `seen` |
| TEME to J2000 | seven: mean to true equinox, nutation (IAU 1980, 106 terms), precession (IAU 1976) | `temeToJ2000` |
| J2000 to camera | [Q] from the star tracker | `solveAttitude` |
| Camera to pixel | focal length, and one term for how the lens bows | `project` |

Azimuth and elevation need only the first three. J2000 comes in when you compare with stars.

**Subtract in one frame.** TEME and J2000 are 0.378° apart in December 2026. If you take your own position in J2000 and the satellite's in TEME, the subtraction moves you 39 km at Kennedy Space Center. For 56 bright satellites over one day, everything above 20°, that pointed 1.4° off in the middle case and 4.7° at worst.

| Shortcut (same satellites, same day, 223 sightings) | Middle case | Worst |
|---|---|---|
| Your place in J2000, the satellite in TEME | 1.41° | 4.71° |
| Calling the final direction J2000 when it is TEME | 0.32° | 0.38° |
| Clock one second out | 0.26° | 0.81° |
| Orbit 1 km out along its track | 0.036° | 0.11° |
| Standing 100 m from where you said | 0.004° | 0.011° |
| Leaving out the equinox term | 0.003° | 0.003° |
| Taking UT1 as UTC (0.09 s) | 0.001° | 0.004° |

## How it's checked

`npm run test:sky` runs 1,931 checks. The reference numbers in `src/lib/sky.reference.json` come from other people's software.

- Frames against ERFA at eight dates from 2000 to 2045: the matrices agree to the last digit a computer keeps.
- Vallado's worked example of April 6, 2004: TEME within 2 cm, J2000 within 10 cm.
- Satellites, directions and distances against Skyfield: positions within half a meter, directions within a tenth of an arcsecond.
- Rise, highest and set times against Skyfield: within 0.6 s, 1.5 s and 0.6 s.
- The star tracker on drawn skies: when it answers, it's right. Random dots get no answer.
- The whole chain on a drawn photo: the attitude within a few arcseconds, and both satellites within two pixels of their streaks.

By hand, not in the repository: 22 published star photos that another solver (Tetra3) reads, with the lens known to 3%. This one read 17 of them and agreed within 50 arcseconds. For the other five it gave no answer. Two of those have too few stars that the map knows, two are crowded Milky Way or telescope pictures, and one was just short of the certainty it asks for.

## The star tracker

1. `findStars` measures the sky's own brightness and noise in tiles, keeps what stands out six times over, and takes the center of light of each spot. Long thin spots are kept, because a trail's center is still where the star was halfway through.
2. `solveAttitude` takes pairs of bright spots and pairs of catalog stars the same distance apart. Two directions fix an attitude, so it checks whether the other bright spots land on stars. A lens written in the photo is trusted to 12%. Without one it tries everything from an ultra-wide to about 7° across.
3. The best guesses are fitted by least squares over all matched stars: three small turns, the focal length and the bow.
4. An answer needs odds of a hundred million to one against luck, after giving away three stars.

The catalog is moved to the photo's date (stars drift) and shifted for the Earth's own speed (up to 20.5 arcseconds). Satellites aren't shifted, because they move with us.

## How far off was it?

For each satellite that crossed the picture, `measure` looks for a leftover streak with the right slope and length, and splits the miss in two:

- **To the side**, as an angle. Orbits rarely miss much this way.
- **Along the track**, as a time. A clock that is out and a satellite that is early look the same in one streak. With two satellites they don't: a clock moves both by the same time, an old orbit moves only its own. The page says which it is.

A streak that runs off the picture has no known middle, so it only gets the angle. **Save the numbers** writes one CSV row per satellite: the photo's time, place, attitude and lens, the orbit's epoch, where the satellite should be, where its streak is, the streak's right ascension and declination, and both parts of the miss.

Checked on drawn photos: a clock set 1.7 s and 0.9 s wrong comes back within 0.05 s. A phone may write the time the shutter opened or closed, or something in between, so expect a steady offset for each phone.

## Limits

- 5,044 stars, to magnitude 6. A picture narrower than about 10° may hold too few.
- JPEG, PNG and WebP. No raw or FITS files yet.
- Air bends light near the horizon. The fit takes up most of it, and nothing corrects the rest.
- SGP4 with a fresh orbit is about 1 km out, and worse every day.
- Phones write the time to the second at best, and a second is a quarter of a degree.
- Which satellites are bright enough to see isn't worked out. Only sunlight and a dark sky are.

## Speed

Measured on one core of a slow server (2.1 GHz): 30,000 made-up orbits at one moment take about 0.04 s in plain JavaScript, and at 100 moments 1.8 s. `inPicture` checks everything once, then follows only what is near the picture.

## Other servers

The page asks celestrak.org for orbits when you press the button, and at no other time. It follows CelesTrak's rules: CSV, and one download every two hours, so the answer is kept in the browser. A photo never leaves the device.

Credits and licenses are in `public/assets/third-party.txt`.
