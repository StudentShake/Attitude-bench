/**
 * The roadmap. The panel at /admin draws all of it, and /whats-next reads the
 * step ids to know what is finished. Hours are for deciding, directing,
 * reviewing and testing.
 *
 * This repository is public, so names, money and legal notes stay out of here.
 *
 * Ids never change, because saved ticks refer to them. A new step gets a new id.
 */
export const EDITION = "December 28, 2026";

export const PHASES = [
  {
    n: 0, id: "foundation", name: "Foundation", when: "December 26, 2026 to January 1, 2027", span: "Dec 26 to Jan 1", from: "2026-12-26", to: "2027-01-01", hours: 16,
    result: "The site works in every browser and on every phone, and every change is tested automatically.",
    intro: "Every later feature sits on these repairs. The new version went live on December 27, so the work is to review it, test it on real devices and correct what is wrong.",
    out: "New features, a new name and accounts.",
    groups: [
      { when: "Dec 26 to 28", from: "2026-12-26", to: "2026-12-28", steps: [
        { id: "0.1", name: "Compare and decide", hours: 2, text: "Go through the new version on the live site. Mark each change as keep, change or drop." },
        { id: "0.2", name: "Check the safety fixes", hours: 2.5, text: "The flat drawing when 3D is unavailable, the error message page, and page scrolling over figures." },
        { id: "0.3", name: "Check the color and focus corrections", hours: 1.5, text: "Both themes meet the contrast rules, and the keyboard position is always visible." },
      ] },
      { when: "Dec 29 to 30", from: "2026-12-29", to: "2026-12-30", steps: [
        { id: "0.4", name: "Finish the automatic checks", hours: 2, text: "The number checks, the lint check and the build already run on every change to main. Add a browser test, an accessibility scan and a license check." },
        { id: "0.5", name: "Check the new Playground", hours: 3, text: "The laptop and phone layouts, undo, and the rings that turn one axis at a time.", shows: "turn-and-look" },
      ] },
      { when: "Dec 31 to Jan 1", from: "2026-12-31", to: "2027-01-01", steps: [
        { id: "0.6", name: "Test on real devices", hours: 3, text: "Your own phone, one more Android phone, one iPhone or iPad, Safari and Firefox. Record the load time and the response time." },
        { id: "0.7", name: "Start counting page views", hours: 0.5, text: "Vercel Web Analytics, without cookies. The free plan allows 50,000 events a month. Correct the README, which promises no trackers." },
        { id: "0.8", name: "Close the open questions", hours: 1.5, text: "The two open convention questions for the course instructor, the next AE 426 semester, and the domain name." },
      ] },
    ],
    gate: { on: "2027-01-01", when: "January 1", ask: "Is it safe to build on?", checks: [
      ["g0.1", "No page is blank with 3D switched off."],
      ["g0.2", "The page scrolls over every 3D figure, with a mouse and with a finger."],
      ["g0.3", "The accessibility scan reports 0 violations on every page in both themes."],
      ["g0.4", "40,513 number checks run on every change."],
      ["g0.5", "On a real phone, the main content shows within 2.5 s and a tap gets a response within 200 ms."],
    ] },
  },
  {
    n: 1, id: "scenes", name: "Scenes", when: "January 2 to 12, 2027", span: "Jan 2 to 12", from: "2027-01-02", to: "2027-01-12", hours: 32,
    result: "Version 0.1: plan a series of turns, play it, check it against a rate limit and share it.",
    intro: "A scene is one turn, from the previous attitude to the next. A plan is a starting attitude and up to eight scenes on one timeline. This is the first release that a stranger can use for something of their own.",
    out: "Orbits, the Sun, imported models, video and accounts.",
    groups: [
      { when: "Jan 2 to 5", from: "2027-01-02", to: "2027-01-05", steps: [
        { id: "1.1", name: "Review the scene engine", hours: 3, text: "Read the tests first, because they state what a plan must do. Agree version 1 of the scene file." },
        { id: "1.2", name: "Finish the Scenes page", hours: 7, text: "The timeline, editing, undo, keyboard control and dragging to reorder exist. Plan a real sequence with them and correct what gets in the way.", shows: "timeline-playback" },
        { id: "1.3", name: "Rate limit and repair", hours: 2, text: "A turn that is too fast is marked, explained and corrected with one button.", shows: "rate-limit-fix" },
      ] },
      { when: "Jan 6 to 9", from: "2027-01-06", to: "2027-01-09", steps: [
        { id: "1.4", name: "Save, open and share", hours: 3, text: "A plan is a small file or a link. Neither needs an account." },
        { id: "1.5", name: "First visit", hours: 4, text: "One small task replaces a guided tour: point the dish at a star.", shows: "first-visit" },
        { id: "1.6", name: "Test Prep and own numbers", hours: 4, text: "Marks come first, then the likely mistake, then a hint. Students can check their own homework values.", shows: "own-numbers" },
      ] },
      { when: "Jan 10 to 12", from: "2027-01-10", to: "2027-01-12", steps: [
        { id: "1.7", name: "Pilot with two people", hours: 3, text: "Thirty minutes each by video call. Correct the worst problem they meet." },
        { id: "1.8", name: "Screen reader and device check", hours: 3, text: "VoiceOver and NVDA, one full task each." },
        { id: "1.9", name: "Release 0.1", hours: 3, text: "A release note, a 60-second clip, and a message to the course instructor and the first testers." },
      ] },
    ],
    gate: { on: "2027-01-12", when: "January 12", ask: "Is version 0.1 ready for strangers?", checks: [
      ["g1.1", "Both pilot testers build a plan with two turns without help."],
      ["g1.2", "A saved plan opens on a second computer with the same numbers."],
      ["g1.3", "The read-outs match the engine at 1,000 random moments."],
      ["g1.4", "Every task can be finished with the keyboard alone."],
    ] },
  },
  {
    n: 2, id: "learn", name: "Learn and listen", when: "January 18 to April 9, 2027", span: "Jan 18 to Apr 9", from: "2027-01-18", to: "2027-04-09", hours: 47,
    result: "Version 0.2: a chapter on motion, video export and own spacecraft models, with evidence from fifteen people about what to build next.",
    intro: "The semester allows three hours a week, so this phase holds teaching work and conversations. The one heavier build waits for spring break. Nothing is planned from April 12 to May 9, which covers the end of the semester and the finals.",
    out: "The orbit planner, accounts and anything that needs a server.",
    groups: [
      { when: "Jan 18 to 29", from: "2027-01-18", to: "2027-01-29", steps: [
        { id: "2.1", name: "Usability round 1", hours: 6, text: "Five students, thirty minutes each. Correct the three worst problems." },
      ] },
      { when: "Feb 1 to 26", from: "2027-02-01", to: "2027-02-26", steps: [
        { id: "2.2", name: "Chapter: Attitude in motion", hours: 12, text: "Angular velocity, the rate of the quaternion and the rates of the Euler angles, with practice problems.", shows: "spin" },
      ] },
      { when: "Mar 1 to 12", from: "2027-03-01", to: "2027-03-12", steps: [
        { id: "2.3", name: "A question in every section", hours: 6, text: "The reader predicts, then watches. One exercise exists in the Euler chapter as a pattern.", shows: "guess-then-watch" },
      ] },
      { when: "Mar 15 to 19, spring break", from: "2027-03-15", to: "2027-03-19", steps: [
        { id: "2.4", name: "Video export", hours: 6, text: "MP4, GIF or a still picture, made on the user's own computer. The Film page already writes an MP4 in the browser, so this step can reuse it for Scenes and the Playground.", shows: "export" },
        { id: "2.5", name: "Your own spacecraft", hours: 8, text: "Open a GLB model, set its size and axes, and name the parts that point.", shows: "model" },
      ] },
      { when: "Mar 22 to Apr 9", from: "2027-03-22", to: "2027-04-09", steps: [
        { id: "2.6", name: "Interview five CubeSat teams", hours: 5, text: "Ask how they last decided where a spacecraft should point, and what it cost them." },
        { id: "2.7", name: "Usability round 2", hours: 4, text: "Five new students and the same tasks, so that the two rounds can be compared." },
      ] },
    ],
    gate: { on: "2027-04-09", when: "April 9", ask: "Should the orbit planner be built?", checks: [
      ["g2.1", "Four of five students finish the core tasks without help."],
      ["g2.2", "Three of five teams describe a pointing question they answered by hand in the past year."],
      ["g2.3", "Two teams agree to try the planner with their own mission."],
    ], otherwise: "If the answer is no: build steps 3.2 to 3.4 as a teaching chapter on orbits and frames, stop there, and give the remaining hours to the AE 426 chapters." },
  },
  {
    n: 3, id: "orbit", name: "Orbit and pointing", when: "May 10 to October 22, 2027", span: "May 10 to Oct 22", from: "2027-05-10", to: "2027-10-22", hours: 84, needs: "Goes ahead only if Gate 2 is met",
    result: "Version 0.5: the Earth, the Sun, eclipses, ground passes and pointing rules on one timeline.",
    intro: "The scene timeline gains a real orbit. A scene can then follow a moving target, such as the Sun or a ground station, and the plan is checked against rules. The reference cases come first, so that the tests exist before the physics.",
    out: "Other planets, docking, reaction wheels and shared projects.",
    groups: [
      { when: "May 10 to 23", from: "2027-05-10", to: "2027-05-23", steps: [
        { id: "3.1", name: "Telemetry replay", hours: 8, text: "Open a CSV flight log and watch it on the model. Release 0.3." },
      ] },
      { when: "May 24 to Jul 4", from: "2027-05-24", to: "2027-07-04", steps: [
        { id: "3.2", name: "Reference cases first", hours: 6, text: "Orbits, Sun directions, eclipses and passes from GMAT or Skyfield, with the allowed error written down before any code." },
        { id: "3.3", name: "Orbit and time", hours: 18, text: "Orbital elements or a TLE, date and speed controls, and the Earth in the scene." },
      ] },
      { when: "Jul 5 to 28", from: "2027-07-05", to: "2027-07-28", steps: [
        { id: "3.4", name: "Sun, eclipse and orbit frame", hours: 14, text: "Sunlight and shadow on the timeline. The orbit frame joins the inertial and body frames. Release 0.4." },
      ] },
      { when: "Jul 29 to Aug 22", from: "2027-07-29", to: "2027-08-22", steps: [
        { id: "3.5", name: "Pointing modes", hours: 14, text: "Sun, straight down, ground station, target, and along the velocity. One axis points and a second stays as close as it can." },
      ] },
      { when: "Aug 30 to Oct 22", from: "2027-08-30", to: "2027-10-22", steps: [
        { id: "3.6", name: "Mission timeline and rule checks", hours: 16, text: "Modes, turns between them, contacts, and rules such as keeping a star tracker away from the Sun.", shows: "orbit-plan" },
        { id: "3.7", name: "Trial with two teams", hours: 4, text: "Each team plans one real operation. Record where the planner and their own answer differ." },
        { id: "3.8", name: "Release 0.5", hours: 4, text: "A help page that states what the model leaves out." },
      ] },
    ],
    gate: { on: "2027-10-22", when: "October 22", ask: "Can a team rely on it for planning?", checks: [
      ["g3.1", "The Sun direction agrees with the reference within 1 arcminute."],
      ["g3.2", "Eclipse and pass times agree within 5 s for the same force model."],
      ["g3.3", "Two outside teams have each planned one real operation with it."],
      ["g3.4", "Every number on the page states its limits."],
    ] },
  },
];

/** 2028. Nothing here has a date until the event beside it has happened. */
export const TEAMS = {
  n: 4, id: "teams", name: "Teams", span: "2028",
  intro: "Nothing here has a date. Each item waits for the event beside it.",
  items: [
    ["Accounts and a library", "Ten people ask to open their work on a second computer.", 20],
    ["Shared projects and comments", "Two teams already pass plan files between members.", 20],
    ["Professional file exports (CCSDS attitude and orbit messages)", "A team names the program that will read the file.", 12],
    ["Classroom assignments", "An instructor agrees to use one in a course.", 16],
    ["Reaction wheels and inertia", "A team's turn time depends on its wheels.", 30],
  ],
  also: "The tutorial menu marks six chapters as WIP. Attitude in motion has dates (2.2). The other five do not, and none of them depends on a gate. Attitude determination and star trackers need about 16 hours. Frames in a chain needs about 6, because the Sky page already draws it. Inertia and principal axes needs about 12. All four follow the AE 426 lectures of July and August 2026 and suit the next winter break. Rodrigues parameters is short, because the library already does the conversions.",
};

/** Wanted, but without dates. These are left out of the totals, and Next up never shows them. */
export const FUN = {
  id: "fun", name: "For fun", span: "No dates",
  intro: "These are going in because they are enjoyable to build. The first group is further along than the rest: a first version works and is being tested. None of them has a date, so they never delay a dated step, and their hours are not part of the total. The hours are rough. Start any of them when there is time to spare. What each one needs is written down in docs/IDEAS.md.",
  groups: [
    { name: "The sky", shows: "sky", needs: "Nothing has to come first. The Sky page is an early version that only What's next links to, until it is polished and released. It already has a star tracker, a satellite finder and the frames between them. It has only seen drawn photos and other people's, so what remains is mostly testing. How it works is in docs/SKY.md.", steps: [
      { id: "5.29", name: "Star tracker on real photos", hours: 5, text: "Ten photos from two phones, from dark places and from a town. Write down which ones it reads, and correct what fails." },
      { id: "5.30", name: "The finder, checked outside", hours: 3, text: "Load today's orbits, choose five bright satellites and go outside. Note the time and the direction of each one that shows up." },
      { id: "5.31", name: "The frames, checked against the course", hours: 2, text: "Read the Frames part beside the lecture notes. The names, the signs and the order of the turns have to match." },
      { id: "5.32", name: "Measure real satellites", hours: 5, text: "Photos with a known time and place. Compare each streak with its orbit, save the numbers and put them in one table." },
      { id: "5.33", name: "A stack of photos", hours: 6, text: "Many photos of one patch of sky laid over each other, star on star, with each moment in its own color." },
      { id: "5.34", name: "Long lenses and raw files", hours: 6, text: "A deeper star map for views narrower than 10°, and FITS and raw files, so that a telescope's camera works too." },
      { id: "5.35", name: "An arrow to follow", hours: 5, text: "The phone's own sensors say where it points. An arrow on the screen leads to the satellite." },
    ] },
    { name: "Deployment and detumbling", shows: "release", needs: "The chapter on motion (2.2) comes first, because this is all about rates. Step 5.1 is worth building on its own, and docking needs it too.", steps: [
      { id: "5.1", name: "Tumble and detumble", hours: 8, text: "A free spacecraft with its own inertia, and a controller that brings it to rest." },
      { id: "5.13", name: "The push", hours: 5, text: "A spacecraft leaves its deployer. The speed and the spin come from a real deployer's limits, and a button rolls them again." },
      { id: "5.14", name: "Magnet coils", hours: 8, text: "A model of Earth's field, three coils and the rule most CubeSats use to slow down. It takes an hour or two of mission time, so it needs fast playback." },
      { id: "5.15", name: "Find the Sun", hours: 4, text: "Open the panels, turn them to the Sun and keep a simple battery count." },
      { id: "5.16", name: "Take your place", hours: 8, text: "Three neighbors spread out around one orbit with drag alone, by flying edge-on or face-on. This needs Phase 3." },
    ] },
    { name: "Attitude through an orbit change", shows: "transfer", needs: "Phase 3 comes first, because it brings the orbit and the clock (3.3).", steps: [
      { id: "5.17", name: "An engine that pushes where it points", hours: 8, text: "A burn adds speed along a body axis, so the wrong attitude gives the wrong orbit. The path ahead changes while it burns." },
      { id: "5.18", name: "The transfer", hours: 5, text: "Two burns half a lap apart, with the turn between them. A small calculator gives the size of each burn." },
      { id: "5.19", name: "What if it points the wrong way", hours: 4, text: "Skip the turn, or aim a few degrees off, and see both orbits at once." },
      { id: "5.20", name: "A push that is off-center", hours: 5, text: "An engine never pushes exactly through the center of mass, so every burn also turns the spacecraft. Show the error against a limit." },
      { id: "5.21", name: "Retire it", hours: 5, text: "Down into the air from a low orbit, or up and out of the way from a geostationary one. Check the plan against the disposal rule." },
    ] },
    { name: "Docking and inspection", shows: "dock", needs: "Tumble and detumble (5.1) comes first.", steps: [
      { id: "5.2", name: "Two spacecraft in one scene", hours: 5, text: "Each has its own attitude. The read-outs can show one relative to the other." },
      { id: "5.3", name: "Fly around and inspect", hours: 6, text: "A path around the target, with the camera held on it." },
      { id: "5.4", name: "Match its spin", hours: 4, text: "Turn with a tumbling target until it looks still in the camera." },
      { id: "5.5", name: "Close in and dock", hours: 8, text: "Check the speed, the angle and the offset at contact against the International Docking System Standard." },
      { id: "5.6", name: "Orbital drift", hours: 10, text: "Two spacecraft on slightly different orbits drift apart. This needs Phase 3." },
    ] },
    { name: "Tracking a real object", shows: "track", needs: "Nothing has to come first.", steps: [
      { id: "5.7", name: "With printed markers", hours: 8, text: "A paper cube with one marker on each side, found in the camera picture inside the browser. The video never leaves the computer." },
      { id: "5.8", name: "Record it as a scene", hours: 4, text: "Smooth the readings and turn a recording into a plan that Scenes can open." },
      { id: "5.9", name: "Without markers", hours: 10, text: "Match the edges of a known model to the picture. Start with an object printed from that model." },
    ] },
    { name: "Phone as a controller", shows: "phone", needs: "Nothing has to come first. This is the smallest of them all.", steps: [
      { id: "5.10", name: "Tilt on the phone itself", hours: 3, text: "Turn the spacecraft in the Playground by tilting the phone. An iPhone asks for permission first." },
      { id: "5.11", name: "Connect a phone to a computer", hours: 5, text: "Scan a code on the computer's screen. This needs a small relay, because the site has no server." },
      { id: "5.12", name: "Hold to turn", hours: 2, text: "The spacecraft follows only while a button is held, so that small movements can add up to a large turn." },
    ] },
  ],
  parked: "The Moon, Mars and other planets are wanted too. They stay parked until the Earth version is right.",
};

/** Far off, and what the rest leads to. Counted apart too, and never shown under Next up. */
export const GOAL = {
  id: "goal", name: "End goal", span: "No dates",
  intro: "The end goal is to make a film of a whole mission here, of the kind a team shows at a design review: chapters, captions, charts and a camera that flies from the whole orbit to a close-up. A first version works: the Film page plans one lap from a list of jobs, films it and saves an MP4. What is left is filming your own mission plans, so the steps stay open and have no dates.",
  groups: [
    { name: "Mission films", shows: "mission-film", needs: "The Film page is an early version that only What's next links to, until it is polished and released. It already covers parts of all seven, with one invented CubeSat on one orbit. To film a real mission plan it still needs orbit and time (3.3) and the mission timeline (3.6). The rules it keeps are in docs/FILM.md.", steps: [
      { id: "5.22", name: "Shots on a timeline", hours: 8, text: "A film is a list of shots. Each one has a stretch of the plan, a camera and a length." },
      { id: "5.23", name: "Camera moves", hours: 10, text: "Far away, beside it, or behind it with the target below. The camera flies between them on its own, from meters to the whole orbit in one move." },
      { id: "5.24", name: "The path in color", hours: 4, text: "Each stretch of the orbit takes the color of whatever the spacecraft points at there." },
      { id: "5.25", name: "Words on cue", hours: 5, text: "A heading and a few lines for each shot, which come in one at a time." },
      { id: "5.26", name: "Chart cards", hours: 6, text: "Turn rate, battery, height above the horizon. Drawn from the plan, with the limit on them and a dot that moves." },
      { id: "5.27", name: "Beams and places", hours: 5, text: "The camera's view, the antenna's beam, the Sun line and the place on the ground." },
      { id: "5.28", name: "Title, logo and 1080p", hours: 6, text: "A title, a logo, chapter names and the date on every shot, then one MP4 made in the browser." },
    ] },
  ],
};

/** Ticked again for every release, so these stay on your device. */
export const RELEASE = [
  ["r1", "The first load is under 100 kB of compressed script. It is 98 kB now."],
  ["r2", "On a real mid-range phone, the main content shows within 2.5 s and a tap gets a response within 200 ms."],
  ["r3", "The accessibility scan reports 0 violations."],
  ["r4", "Text has a contrast of 4.5:1 or better, and controls 3:1."],
  ["r5", "Every action has a keyboard path and an undo."],
  ["r6", "The previous release can be restored in one step."],
  ["r7", "The release note says what is known to be missing."],
];

export const SESSION = {
  before: "Open the page in a private window on the device the person normally uses. Have the tasks on paper. Ask whether you may record.",
  say: "I am testing the page, not you. Please say what you are thinking as you go. If you get stuck, tell me what you would do if I were not here. You can stop at any time.",
  tasks: [
    "Point the dish at the star.",
    "Your homework gives these three angles: 30°, 20°, 10° in the 3-2-1 order. What is the quaternion?",
    "Here is a matrix from a classmate. Is it right? If not, what went wrong? (Use the transpose of the correct matrix.)",
    "Turn to a target, hold for five seconds and come back. Stay under 3° a second.",
    "On a phone: what does the second angle do?",
  ],
  after: "After each task ask how easy or difficult it was, from 1 to 7. At the end, use the ten questions of the System Usability Scale, then ask what they would change first.",
  record: "For each task, write down whether it was finished without help, the time, the ease from 1 to 7, and the first hesitation. Use P1, P2 and so on, never names.",
  target: "At least four of five people finish tasks 1 to 4 without help, and the usability score is 75 or more.",
};

export const INTERVIEW = [
  "Tell me about the last time you worked out where the spacecraft should point.",
  "Which programs did you open? Show me, if you can.",
  "How long did it take, and who checked it?",
  "What went wrong, or nearly did?",
  "What would you have to stop using to try something else?",
];

export const MEASURES = [
  ["Core tasks finished without help", "Not known", "4 of 5 people"],
  ["System Usability Scale", "Not known", "75 of 100"],
  ["Accessibility scan", "0 violations on 16 pages, and on the phone layout of 9. It was 266 before December 27", "0"],
  ["Main content visible on a real phone", "Not measured", "Within 2.5 s"],
  ["Response to a tap on a real phone", "Not measured", "Within 200 ms"],
  ["Shared links opened each week", "Not counted", "Rising each month"],
  ["Teams that plan a real operation", "0", "2 by October 2027"],
];

export const AREAS = [
  ["Home page", "Scrolls on a phone, works without 3D (0.2)", "\"Two paths, one target\" as the opening turn", "A pass over a ground station"],
  ["Playground", "All four read-outs on one screen, undo, one-axis rings (0.5); a first task (1.5)", "Own spacecraft models (2.5)", "Orbit frame beside the inertial frame (3.4)"],
  ["Scenes", "Timeline, rate limit, files and links (1.1 to 1.4)", "Video export (2.4)", "Pointing modes and rule checks (3.5, 3.6)"],
  ["Tutorial", "Equations that fit a phone (0.5)", "A chapter on motion (2.2), a question in every section (2.3)", "Orbits and frames, even if Gate 2 says no"],
  ["Test Prep", "Hints before answers, own homework numbers (1.6)", "Problems on rates (2.2)", "No change planned"],
  ["Sky", "First version: star tracker, satellite finder and frames", "Real photos and a night outside (5.29 to 5.32), without dates", "Stacks, long lenses and an arrow to follow (5.33 to 5.35), without dates"],
  ["Whole site", "Automatic checks (0.4), contrast and focus (0.3), real devices (0.6, 1.8)", "Fixes from ten students (2.1, 2.7)", "Reference cases for the physics (3.2)"],
];

export const RISKS = [
  ["Schoolwork takes every hour", "High", "The plan uses three hours a week, leaves four weeks empty and moves dates before scope."],
  ["Teams do not need the planner", "Medium", "Five interviews before any orbit work. Gate 2 has a smaller alternative."],
  ["The physics is wrong", "Medium", "Reference cases come before code. Every page says \"planning grade\" and lists what is left out."],
  ["New code breaks something quietly", "Medium", "Small changes, automatic checks, and four library files that change only with a failing test and your approval."],
  ["3D is slow on ordinary phones", "Medium", "A speed limit measured on a real phone at Gate 0. The flat drawing is the way out."],
  ["A library's license blocks a later use", "Low", "An automatic license check. GSAP and Theatre.js Studio are ruled out."],
  ["Unsafe or stolen models", "Medium", "Files stay on the user's computer, are checked before they open, and carry a credit line. No public gallery."],
  ["The undated ideas take time from the dated steps", "Medium", "They have no dates, are counted apart and are never shown under Next up. There are now 35 of them."],
  ["The satellite finder relies on CelesTrak's data", "Low", "The page asks only when someone presses the button and keeps the answer for two hours, which are CelesTrak's rules. Files work without it."],
  ["Estimates are guesses", "High", "Record real hours in Phases 0 and 1, then correct the rest at each gate."],
];

export const PARKED = [
  ["The Moon, Mars and other planets", "Wanted. The Earth version must be right first."],
  ["Embedded player", "Small. Build it when an instructor asks for it."],
  ["Odd Star Out, the daily game", "A separate audience and a daily duty."],
  ["A separate name for the planner", "Decide at Gate 2, if the planner is built."],
];

export const CHANGES = [
  ["Going live", "Merge the prototype in small pieces", "All of it live on December 27, then reviewed", "Decided on December 27. The previous version can be restored in one step."],
  ["Order", "Setup, then the scene engine", "Foundation repairs come first", "The old site could be blank, stopped the page from scrolling, and showed one of its four read-outs on a laptop."],
  ["Version 0.1", "March 7", "January 12", "The break holds the free time, and a working version already exists."],
  ["User research", "One classmate, at the first gate", "A pilot, two rounds of five students, five team interviews and a trial with two teams", "No student or team has been observed so far."],
  ["Orbit planner", "Assumed", "Decided at Gate 2, with a smaller teaching version as the alternative", "Demand from teams is a hypothesis."],
  ["Accounts", "April 2027", "Phase 4, only on request", "Files and links already cover saving and sharing. Accounts add cost and privacy duties."],
  ["Check My Work", "Listed as shipped", "Extended to a student's own numbers, Phase 1", "The old site checked only the problems it generated."],
  ["Scene file", "Each scene stored a start and an end", "One start and a list of targets", "Two scenes can no longer disagree about the attitude between them."],
  ["Turn types", "One list of three profiles", "Path and timing are separate choices", "The old list mixed the route with the speed along it."],
  ["Own model and video", "February", "Spring break, or January if time remains", "First testers need neither to judge the idea."],
  ["Kinematics chapter", "March", "February", "Rates and limits in Scenes depend on it."],
  ["Telemetry replay", "August", "May", "It needs no orbit, and flight teams can use it at once."],
  ["Docking, tracking and phone control", "Parked", "Wanted, without dates, under For fun", "Decided on December 27. They are enjoyable to build, and detumbling leads naturally to docking."],
  ["Deployment and orbit changes", "Not in the plan", "Wanted, without dates, under For fun", "Decided on December 27. Nobody chooses how they leave a deployer, and an engine only pushes where it points, so both are attitude problems."],
  ["The sky", "A star tracker was one of twelve loose ideas", "A page with a star tracker, a satellite finder and the frames between them", "Decided on December 27. It is useful outside the site too, and changing frames is part of the course."],
  ["Chapters", "Three marked as WIP", "Six, in the order of the lectures", "Decided on December 27. Motion, frames, and inertia are all in the AE 426 slides."],
  ["A film of a whole mission", "Not in the plan", "The end goal, without a date", "Decided on December 27. It gives the plan somewhere to lead."],
  ["Later phase and moonshot", "175 hours or more, with dates", "A list with entry conditions", "Dates beyond the evidence were guesses."],
  ["Gates", "Features finished", "Questions with measured answers", "A feature can be finished and still not help."],
  ["Stack", "Vite, React, Three.js", "The same, plus Motion for interface changes. No React Three Fiber, GSAP or Theatre.js", "The site's own engine already does what a timeline needs."],
  ["New work", "Not covered", "Accessibility, speed limits, automatic checks, page-view counts, license checks", "Each one protects the hours already spent."],
];

export const RULES = [
  "A gate is a question with conditions. The next phase waits until they are met.",
  "If weeks slip, the dates move. The order and the gates stay.",
  "The tests and the usability rounds are never cut.",
];
