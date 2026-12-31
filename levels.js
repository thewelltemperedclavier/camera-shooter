// The levels, in the order they are played. To add one, add an entry at the end: the buttons on the start screen, "Go to level 2" on the
// result, the medals and the best scores all follow from this list. battle.js plays them.
//
// name, and note: what the start screen says about it.
// best: under which name the phone keeps the best score. It stays the same for good, even if the level moves to another place in the list.
// length: seconds, after the scan of the room. survive: points for getting through it. medals: points for bronze, silver and gold.
// hp: how much each machine takes.
// plan: what happens when, in seconds. It is given what it can call for:
//   wall(spread, size, then, time): a wall cracks for `time` seconds and bursts, at most about `spread` radians from where the player looks.
//     then(hole) runs when it is open
//   scouts(n, hole), darts(n, hole), crawlers(n, hole): n of them, through that hole, or through any that is open
//   gunship(hole): the level is won when it goes down
//   lightsOut(on)
// quiet: who comes when nobody is left and the next in the plan is still some way off.
export const LEVELS = [
  {
    name: 'First Contact', note: 'Machines break in through your walls', best: 'camera-shooter-best-2',      // it was the second level until version 14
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
];
