/**
 * What's next, for the people who use the site. The order and the step ids
 * follow plan.js, so ticking a step on the panel and publishing it moves
 * things along here too. Site voice: short, second person, no promises the
 * plan doesn't make.
 *
 * bar, short     its name on the timeline, and on a phone's timeline
 * clip or shot   a file name in src/assets/next. Outside "Just landed" it's a design
 * alt            what the picture shows, for someone who can't see it
 * steps          the steps behind it. Until they're all ticked it says WIP
 * parked         wanted, but nobody is working on it
 */
export const STAGES = [
  {
    id: "now", short: "Now", bar: "Just landed", name: "Just landed", when: "December 2026", tick: "Dec 2026", from: "2026-12-27", to: "2026-12-31", out: true,
    line: "Scenes is new, and the rest of the site got a rebuild.",
    items: [
      {
        clip: "timeline-playback", wide: true, name: "Scenes", to: "/scenes", go: "Open Scenes",
        text: "Line up to eight turns on a timeline. Press play, and the spacecraft, the numbers and the turn rate move together.",
        alt: "The Scenes page. A playhead runs along three blocks named Turn to the target, Photo, and Point the antenna home, while the spacecraft turns and the read-outs change.",
      },
      {
        clip: "rate-limit-fix", name: "Too fast? One button fixes it", to: "/scenes", go: "Set a limit",
        text: "Set how fast your spacecraft can turn. A scene that goes over says so, then stretches until it fits.",
        alt: "A scene is squeezed until its rate curve goes over the limit and turns red. A button makes the scene longer and the curve drops back under the line.",
      },
      {
        clip: "turn-and-look", name: "A Playground that fits one screen", to: "/playground", go: "Open the Playground",
        text: "All four read-outs sit beside the spacecraft. Grab a ring to turn about one axis, and undo anything.",
        alt: "The Playground. Dragging the blue ring turns the spacecraft about its z axis. Then the camera moves to look straight down an axis.",
      },
      {
        clip: "guess-then-watch", name: "Guess first", to: "/tutorial/euler-angles", go: "Open the chapter",
        text: "In the Euler chapter you say where an axis will point, then you watch the turn.",
        alt: "A question asks where y1 will point after a 90 degree turn about Z. A guess is picked, the spacecraft turns, and the right answer is marked.",
      },
      {
        shot: "own-numbers", name: "Check your own homework", to: "/test-prep?mine", go: "Check your numbers",
        text: "Type what the problem gave you and what you got. It marks each number and names the likely slip.",
        alt: "Test Prep with typed homework values. Three of nine matrix entries are marked right, and a note asks whether rows and columns were swapped.",
      },
    ],
  },
  {
    id: "january", short: "Jan", bar: "First minute", name: "A better first minute", when: "January 2027", tick: "January", from: "2027-01-01", to: "2027-01-31", phases: [0, 1],
    line: "Before anything new gets added, what's here has to work for someone who's never seen it.",
    items: [
      {
        clip: "first-visit", wide: true, name: "Point the dish at a star", steps: ["1.5"],
        text: "Your first visit starts with one small job instead of a tour. When the dish lands on the star, the four read-outs appear, and you've made your first attitude.",
        alt: "A design for the first visit. A pointer turns the spacecraft until its dish faces a yellow star. Then the four read-outs fill in one after another.",
      },
      { name: "Tried by real students", steps: ["1.7", "2.1"], text: "Two people first, then five more. The worst problems they hit get fixed before anything else." },
      { name: "Checked on real phones", steps: ["0.6", "1.8"], text: "iPhone, Android, Safari and Firefox, plus a full run with a screen reader." },
    ],
  },
  {
    id: "spring", short: "Spring", bar: "Motion and models", name: "Motion, video and your own spacecraft", when: "February to April 2027", tick: "February to April", from: "2027-02-01", to: "2027-04-30", phases: [2],
    line: "You've got attitudes and turns. Spring adds the rates behind them, and your own spacecraft to try them on.",
    items: [
      {
        shot: "spin", wide: true, name: "A chapter on motion", steps: ["2.2"],
        text: "Spin the spacecraft at a steady rate and see how fast each number has to change. The quaternion stays calm. Near β = 90°, α shoots up.",
        alt: "A design for the chapter Attitude in motion. Three sliders set the spin. One graph shows the quaternion changing smoothly, and another shows the rate of alpha spiking near a beta of 90 degrees.",
      },
      {
        shot: "model", name: "Your own spacecraft", steps: ["2.5"],
        text: "Open a 3D model of your CubeSat, say which way is which, and name the parts that point. The file stays on your computer.",
        alt: "A design showing a tall 3U CubeSat model with its three body axes, and a panel that lists its camera, antenna and star tracker.",
      },
      {
        shot: "export", name: "Video for your report", steps: ["2.4"],
        text: "Save a plan as an MP4, a GIF or a picture, with the axes and the numbers drawn in.",
        alt: "A design for an export window with a preview of the plan, and choices for format, shape, size and what to draw.",
      },
      {
        clip: "two-paths", name: "Two paths, one target", steps: ["2.3"],
        text: "One turn covers 92°. The 3-2-1 sequence covers 190° and ends at the same attitude. More figures like this will ask you to guess first.",
        alt: "Two spacecraft side by side. The left one reaches the target in one turn of 92 degrees. The right one takes three turns that add up to 190 degrees.",
      },
    ],
  },
  {
    id: "orbit", short: "Orbit", bar: "A real orbit", name: "A real orbit", when: "May to October 2027", tick: "May to October", from: "2027-05-01", to: "2027-10-31", phases: [3],
    line: "This part isn't certain. In April, five CubeSat teams get asked how they decide where to point. If a planner would help them, it gets built. If not, you get a tutorial chapter on orbits and frames.",
    items: [
      {
        clip: "orbit-plan", wide: true, name: "A pass over Daytona Beach", steps: ["3.5", "3.6"],
        text: "The antenna follows the ground station from horizon to horizon. A 20° roll keeps the star tracker clear of the Sun.",
        alt: "A design for the orbit planner. A spacecraft crosses above Florida while its antenna follows Daytona Beach. A timeline under the globe shows modes, contact time, the angle to the Sun and the turn rate.",
      },
      { name: "Replay a flight log", steps: ["3.1"], text: "Open a CSV from a flight and watch it on the model." },
      { name: "Earth, Sun and shadow", steps: ["3.3", "3.4"], text: "Enter an orbit and a date. See where you are, and when you're in the dark." },
      { name: "Rules it checks for you", steps: ["3.6"], text: "Say what has to stay out of the Sun. The timeline shows where a plan breaks the rule." },
    ],
  },
  {
    id: "later", short: "Later", bar: "When needed", name: "When someone needs it", when: "2028", tick: "2028", from: "2027-11-01", to: "2028-12-31",
    line: "These wait for a reason, so they don't have dates.",
    items: [
      { name: "Shared projects", text: "For teams that already pass plan files around." },
      { name: "Class assignments", text: "For the first instructor who wants to set one." },
      { name: "Reaction wheels", text: "For teams whose turn time depends on their wheels." },
      { name: "Five more chapters", text: "Attitude determination, star trackers, frames in a chain, inertia and principal axes, and Rodrigues parameters. They only need a winter break." },
    ],
  },
  {
    id: "fun", short: "Fun", bar: "For fun", name: "For the fun of it", when: "Whenever there's a free weekend", tick: "No dates",
    line: "These are here because they're fun to build. The first one has an early version you can try. It needs a lot more polish before it joins the menu.",
    items: [
      {
        clip: "sky", wide: true, name: "Point your phone at the stars", to: "/sky", go: "Try the early version", steps: ["5.29", "5.30", "5.31", "5.32"],
        text: "Take a photo of the night sky and get your phone's attitude back, the way a spacecraft does. Then ask where a satellite is. It tells you which way to face, how far to look up, and what flew through your photo.",
        alt: "A drawn photo of the night sky. Rings mark 386 spots of light. Two of them are guessed to be Mirfak and Kabalfird, and 21 of the next 22 land on stars. Constellations and two satellites appear in place, with right ascension 17.56 degrees, declination 72.63 degrees and roll 191.79 degrees. Then a round map of the sky follows a satellite called SEASAT 1 and says which way to face.",
      },
      {
        clip: "release", name: "Out of the deployer", steps: ["5.1", "5.13", "5.14", "5.15", "5.16"],
        text: "You don't get to choose how fast you're let go, or how much you spin. Stop the tumble against Earth's magnetic field, find the Sun, then work your way to your own place in the orbit. There's no thruster. You do it all by turning.",
        alt: "A design for a CubeSat's first hours. A gold CubeSat leaves a rocket tumbling, and slows down among the lines of Earth's magnetic field. It unfolds and faces the Sun. Over 64 days three CubeSats spread out until they are 120 degrees apart, by turning edge-on or face-on to the thin air.",
      },
      {
        clip: "transfer", name: "Turn, then burn", steps: ["5.17", "5.18", "5.19", "5.20", "5.21"],
        text: "An engine only pushes the way it's pointing. Burn, coast, turn all the way around, burn again. Skip that turn and you hit the Earth. Years later, turn once more and come back down.",
        alt: "A design for changing orbits. A spacecraft lines up its engine and burns. It holds still while it climbs from 500 to 1,400 km, turns around and burns again. A switch shows the path into the ground if it skips the turn. At the end it burns backward and comes down in the South Pacific.",
      },
      {
        clip: "dock", name: "Inspect it, then dock", steps: ["5.2", "5.3", "5.4", "5.5"],
        text: "Stop your own tumble first. Then fly around the other spacecraft and look it over. Match its spin and it looks still in your camera. Now close in.",
        alt: "A design for docking. A gold spacecraft stops tumbling, circles a slowly turning target, matches its spin, and closes in along a green cone until the two are joined. A small picture shows what its camera sees.",
      },
      {
        clip: "track", name: "Hold something up to your camera", steps: ["5.7", "5.8", "5.9"],
        text: "Turn a printed cube and the spacecraft copies it. Markers keep it steady. Without them, it follows the edges of a model you've 3D printed. The video stays on your computer.",
        alt: "A design for tracking a real object. A webcam picture shows a paper cube with square markers, then a 3D printed spacecraft without any. The spacecraft beside it turns the same way.",
      },
      {
        clip: "phone", name: "Steer with your phone", steps: ["5.10", "5.11", "5.12"],
        text: "Scan the code, hold the button and tilt. Your phone already measures Euler angles, in a 3-1-2 order.",
        alt: "A design for steering with a phone. A code is scanned, the phone says it's connected, and the spacecraft turns as the phone tilts.",
      },
      {
        clip: "worlds", parked: true, name: "The Moon, Mars and beyond",
        text: "The same spacecraft and the same rules around another world. This one's parked until the Earth version is right.",
        alt: "Earth, the Moon and Mars at the same scale, each with a spacecraft 500 km up that keeps looking down. One lap takes 1 h 35 min, 2 h 38 min and 2 h 3 min.",
      },
      { name: "A stack of photos", steps: ["5.33"], text: "Many photos of one satellite, laid star on star, with each moment in its own color." },
      { name: "Long lenses and raw files", steps: ["5.34"], text: "More stars on the map, so a telescope's small patch of sky works too." },
      { name: "An arrow to follow", steps: ["5.35"], text: "Hold up your phone and follow the arrow until the satellite's in front of you." },
    ],
  },
  {
    id: "goal", short: "Goal", bar: "End goal", name: "Where it's all heading", when: "No date, but it's started", tick: "No dates",
    line: "Every part above adds something this needs. There's an early version that films one lap. The release comes much later, once it films the mission you planned here.",
    items: [
      {
        clip: "mission-film", wide: true, name: "Make a film of your whole mission", to: "/film", go: "Try the early version", steps: ["5.22", "5.24", "5.27"],
        text: "Pick the jobs and a date. It finds the lap, turns the spacecraft from one job to the next and films it with real stars, then saves an MP4 on your own computer. Next, it learns to film your plans.",
        alt: "Part of a film called One lap, four jobs, made on the site. A silver CubeSat with blue solar cells flies over a photographic Earth under a sky full of stars. It charges in the sunlight, turns to photograph Manicouagan Crater in Canada, sends the picture down to Daytona Beach and flies edge-on through the thin air. The camera follows every turn, and words and charts fade in one at a time.",
      },
      { name: "A camera that knows where to go", steps: ["5.23"], text: "It already picks its own places. Next, you say \"behind it, target below\" and it goes there." },
      { name: "Charts with their limits", steps: ["5.26"], text: "Turn rate, sunlight and height above the horizon work now. Battery comes when a plan has one." },
      { name: "Ready for a design review", steps: ["5.25", "5.28"], text: "Your title, your logo, five letterings and up to 4K. Your own words for each job come next." },
    ],
  },
];

export const STATE = {
  out: "On the site now",
  now: "In the works",
  planned: "Planned",
  maybe: "Depends on CubeSat teams",
  waiting: "No date yet",
};
