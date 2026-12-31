// The levels, in the order they are played. To add one, add an entry at the end: the buttons on the start screen, "Go to level 2" on the
// result, the medals and the best scores all follow from this list. battle.js plays them.
//
// name, and note: what the start screen says about it.
// best: under which name the phone keeps the best score. It stays the same for good, even if the level moves to another place in the list.
// foes: what the result calls those that were stopped. ready: what is said when the room has been scanned. won: what the result says.
// survive: points for getting through it. medals: points for bronze, silver and gold.
//
// A level has a plan or waves. With a plan:
// length: seconds, after the scan of the room. hp: how much each machine takes.
// plan: what happens when, in seconds. It is given what it can call for:
//   wall(spread, size, then, time): a wall cracks for `time` seconds and bursts, at most about `spread` radians from where the player looks.
//     then(hole) runs when it is open
//   scouts(n, hole), darts(n, hole), crawlers(n, hole): n of them, through that hole, or through any that is open
//   gunship(hole): the level is won when it goes down
//   lightsOut(on)
// quiet: who comes when nobody is left and the next in the plan is still some way off.
//
// With waves, it is a night with the dead. The next wave comes when nobody is left of the last one, and after the last one the sun is up.
// waves: come: how many of each: shamble, reach and drag are slow, run is fast, and the brute is large and hard to stop. every: seconds
//   between two of them. hp: how much each takes (a rifle bullet takes 25, or 130 in the head). brute: how much the brute takes. apart: seconds between two of their
//   strikes, whoever they come from. hole: a way
//   in through a wall as well: true always, 'few' only where fewer than two windows were found.
//
// With waves and `dark: true`, the power fails instead, the radar only looks now and then, and every wave can mix everything there is: the dead as above,
// scout, dart, crawler (hp says how much they take), cloaker, which is hardly to be seen until it strikes, splitter, an armoured ball that breaks into
// three small ones, and alpha, the leader of the cloakers.
// alpha: how much it takes. calls: who it calls for help, the first and the second time. When it is down the lights come back, and that is the win.
export const LEVELS = [
  {
    name: 'First Contact', note: 'Machines break in through your walls', foes: 'Machines', ready: 'Room mapped. They are coming through the walls', won: 'You survived First Contact', best: 'camera-shooter-best-2',      // it was the second level until version 14
    length: 105, survive: 1000, medals: [4000, 8000, 13000], hp: { scout: 75, crawler: 60, gunship: 1700 },
    plan: ({ wall, scouts, darts, crawlers, gunship, lightsOut }) => [
      [1.4, () => wall(.3, 1.4, q => scouts(2, q))],
      [7, () => darts(2)],
      [12, () => scouts(3)],
      [18, () => darts(5)],
      [26, () => wall(.55, 1.5, q => { crawlers(3, q); scouts(1, q); })],
      [34, () => { darts(4); crawlers(2); }],
      [42, () => lightsOut(true)],
      [43.6, () => crawlers(3)],
      [49, () => scouts(3)],
      [56, () => lightsOut(false)],
      [60, () => wall(.25, 2.4, gunship, 1.9)],
      [74, () => darts(3)], [84, () => scouts(1)], [92, () => darts(3)],
    ],
    quiet: ({ scouts, darts }) => Math.random() < .55 ? scouts(2) : darts(3),
  },
  {
    name: 'Infestation', note: 'The dead climb in through your windows', best: 'breach-best-infestation', foes: 'Zombies', ready: 'Room mapped. Night is falling', won: 'You made it to sunrise',
    survive: 1000, medals: [4000, 8000, 13000],
    waves: [
      { come: { shamble: 2, reach: 1 }, every: 1.7, hp: 90, apart: 1.7 },
      { come: { shamble: 3, reach: 1, drag: 1 }, every: 1.6, hp: 100, apart: 1.5, hole: 'few' },
      { come: { shamble: 3, drag: 1, run: 2 }, every: 1.5, hp: 110, apart: 1.3 },
      { come: { shamble: 3, reach: 1, run: 3 }, every: 1.4, hp: 120, apart: 1.1, hole: true },
      { come: { shamble: 2, drag: 2, run: 5 }, every: 1.2, hp: 125, apart: .95 },
      { come: { shamble: 2, run: 4, brute: 1 }, every: 1.4, hp: 130, apart: .9, brute: 1100 },
    ],
  },
  {
    name: 'Blackout', note: 'The power is out. Hunt by flashlight and by sound', best: 'breach-best-blackout', foes: 'Enemies', ready: 'Room mapped. The lights are failing', won: 'You brought the lights back', dark: true,
    survive: 1500, medals: [5000, 10000, 16000], hp: { scout: 75, crawler: 60, cloaker: 170, splitter: 110 },
    waves: [
      { come: { scout: 2, crawler: 2 }, every: 1.7, hp: 100 },
      { come: { splitter: 2, shamble: 2 }, every: 2, hp: 110, apart: 1.5 },
      { come: { cloaker: 1, dart: 4, shamble: 1 }, every: 1.3, hp: 110, apart: 1.3, hole: true },
      { come: { splitter: 2, run: 3, scout: 2 }, every: 1.4, hp: 120, apart: 1.1 },
      { come: { cloaker: 2, crawler: 3, run: 2 }, every: 1.4, hp: 125, apart: 1, hole: true },
      { come: { alpha: 1, splitter: 1, dart: 2 }, every: 2, hp: 130, apart: .9, alpha: 1700, calls: [{ dart: 3, run: 2 }, { cloaker: 1, splitter: 1 }] },
    ],
  },
];
