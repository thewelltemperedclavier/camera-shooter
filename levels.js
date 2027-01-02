// The levels, in the order they are played, and the modes of their own beside them. To add one, add an entry at the end: the buttons on the
// start screen, "Next" on the result, the medals and the best scores all follow from this list. battle.js plays them. The coins already paid
// for clearing one are kept by its place in this list, so don't move one or take one out.
//
// side: a mode of its own, which is no step on the way through the levels. It has a tile with a picture, art/mode_<side>.webp.
// name, and note: what the start screen says about it.
// best: under which name the phone keeps the high score. It stays the same for good, even if the level moves to another place in the list.
// was: the name before the level became another one. Whoever cleared it then has cleared it.
// foes: what the result calls those that were stopped. ready: what is said when the room has been scanned. won: what the result says.
// survive: points for getting through it. medals: points for bronze, silver and gold.
//
// A level has a plan, waves or rounds. With a plan:
// length: seconds, after the scan of the room. hp: how much each machine takes.
// plan: what happens when, in seconds. It is given what it can call for:
//   wall(spread, size, then, time): a wall cracks for `time` seconds and bursts, at most about `spread` radians from where the player looks.
//     then(hole) runs when it is open
//   scouts(n, hole), darts(n, hole), crawlers(n, hole): n of them, through that hole, or through any that is open
//   gunship(hole): the level is won when it goes down
//   lightsOut(on)
// quiet: who comes when nobody is left and the next in the plan is still some way off.
//
// With rounds, the dead come until the player goes down, and the best score is what counts.
// rounds(n): who comes in round n, from 1 on. It gives back:
//   come: how many of each: shamble, reach and drag are slow, run is fast, a furnace bursts and takes those near it along, a spitter stops
//   some way off and spits, a warden is slow and wears armor that has to be shot off, and the brute is large and hard to stop. every: seconds between two of them. hp: how much each takes (a rifle bullet takes 25, or 130 in the head). brute: how much a brute takes. apart: seconds
//   between two of their strikes, whoever they come from. most: how many can strike at the same time. pace: how much faster they are than
//   in the first round. force: how much harder they hit. hole: a way in through a wall as well: true always, 'few' only where fewer than
//   two windows were found. word: what is said about it when it begins
// night: after this many rounds the sun comes up. That is a rest: health is back, the windows are boarded up again, and upgrades can be
//   bought. The first time counts as having cleared the level. dawn: points for each sunrise. each: points for a round, times its number.
//   first: what the coins for that first time are for.
//
// With waves and `dark: true`, the power fails, the radar only looks now and then, and after the last wave the lights are back.
// waves: a list of the same as above, and every wave can mix everything there is: the dead, scout, dart, crawler (hp of the level says how
//   much they take), cloaker, which is hardly to be seen until it strikes, splitter, an armoured ball that breaks into three small ones,
//   bulwark, which holds a shield in front of the others, bomber, whose bombs hop over the floor, and alpha, the leader of the cloakers.
// alpha: how much it takes. calls: who it calls for help, the first and the second time. When it is down the lights come back, and that is the win.

// Round n with the dead. All of it grows slowly and without an end: how many, how fast, how hard to stop and how hard they hit. Every fifth
// round brings a brute, two from round 20 on and three from round 30. The third, the eighth and so on are a pack of runners and nobody else.
// Some of the slow ones are something worse. From round 4 on there are spitters, from round 6 on furnaces, from round 7 on wardens: one at
// first, later more, and no more than one of a kind where there is a brute. Past round 20 they get stronger faster (late, more): only those who
// have bought a lot come that far, and their games shouldn't last much longer than ten or twelve minutes.
const mix = (n, fast) => { const run = Math.round(n * fast), slow = n - run, drag = Math.round(slow * .25), reach = Math.round(slow * .22); return { shamble: slow - drag - reach, reach, drag, run }; };
const swap = (come, kind, n, ...from) => { const k = n && from.find(k => come[k] >= n); return k ? { ...come, [k]: come[k] - n, [kind]: n } : come; };      // n of them are of another kind: taken from the first of these that has enough
const furnaces = n => n < 6 ? 0 : n % 5 === 0 ? 1 : Math.min(4, 1 + Math.floor((n - 6) / 4)), spitters = n => n < 4 ? 0 : n % 5 === 0 ? +(n > 9) : Math.min(3, 1 + Math.floor((n - 4) / 5)), wardens = n => n < 7 || n % 5 === 0 ? 0 : n < 14 ? 1 : 2;
const WORDS = { 4: 'Shoot the acid out of the air', 6: 'Shoot the burning one early', 7: 'Break its armor off' };
function round(n) {
  const k = n - 1, late = Math.max(0, n - 20), more = 1.035 ** late, brute = n % 5 === 0, pack = n % 5 === 3, size = Math.min(40, Math.round(4 + k * 1.35 + k * k * .01)), hp = (n < 16 ? 90 + 6 * k : 174 * 1.055 ** (n - 15)) * more, every = Math.max(.55, 1.9 * .955 ** k);
  const all = { every, hp, apart: Math.max(.3, 1.8 * .945 ** k), most: n < 11 ? 2 : n < 21 ? 3 : 4, pace: Math.min(1.45, 1 + .018 * k), force: Math.min(4, 1 + .03 * Math.max(0, n - 8) + .045 * late), hole: n % 5 === 4 || n > 1 && 'few' };
  if (pack) return { ...all, come: { run: Math.round(size * .9) }, hp: hp * .6, every: every * .65, word: 'They run' };
  const fast = n < 4 ? 0 : Math.min(.8, .1 + .04 * (n - 2)), come = swap(swap(swap(mix(Math.round(size * (brute ? .55 : 1)), fast), 'furnace', furnaces(n), 'shamble', 'run'), 'spitter', spitters(n), 'reach', 'shamble', 'run'), 'warden', wardens(n), 'drag', 'shamble', 'run'); if (!brute) return { ...all, come, word: WORDS[n] };
  const big = n < 20 ? 1 : n < 30 ? 2 : 3; return { ...all, apart: all.apart * 1.5, come: { ...come, brute: big }, brute: (450 + 45 * n) * more, word: big > 1 ? `${big === 2 ? 'Two' : 'Three'} brutes` : 'A brute is coming' };
}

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
    name: 'Infestation', note: 'Endless zombies', side: 'zombies', best: 'breach-best-endless', was: 'breach-best-infestation', foes: 'Zombies', ready: 'Room mapped. Night is falling', first: 'your first sunrise',
    medals: [10000, 35000, 90000], night: 5, dawn: 1000, each: 100, rounds: round,
  },
  {
    name: 'Blackout', note: 'Hunt in the dark by flashlight and sound', best: 'breach-best-blackout', foes: 'Enemies', ready: 'Room mapped. The lights are failing', won: 'You brought the lights back', dark: true,
    survive: 1500, medals: [5000, 10000, 16000], hp: { scout: 75, crawler: 60, cloaker: 170, splitter: 110, bulwark: 130, bomber: 110 },
    waves: [
      { come: { scout: 2, crawler: 2 }, every: 1.7, hp: 100 },
      { come: { splitter: 2, shamble: 2 }, every: 2, hp: 110, apart: 1.5 },
      { come: { bulwark: 1, scout: 2, shamble: 1 }, every: 1.6, hp: 110, apart: 1.4 },
      { come: { cloaker: 1, dart: 4, shamble: 1 }, every: 1.3, hp: 110, apart: 1.3, hole: true },
      { come: { bomber: 1, run: 3, scout: 1 }, every: 1.5, hp: 115, apart: 1.2 },
      { come: { bulwark: 1, splitter: 2, run: 2 }, every: 1.5, hp: 120, apart: 1.1 },
      { come: { cloaker: 2, crawler: 3, bomber: 1 }, every: 1.4, hp: 125, apart: 1, hole: true },
      { come: { alpha: 1, splitter: 1, dart: 2 }, every: 2, hp: 130, apart: .9, alpha: 1450, calls: [{ dart: 3, run: 2 }, { cloaker: 1, splitter: 1 }] },
    ],
  },
];
