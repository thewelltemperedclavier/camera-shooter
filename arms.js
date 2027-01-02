// The nine guns, and what each one does. Easy to change. The player carries six of them (see kit.js). A gun is known by its place in this list, so new
// ones go at the end.
// mag: shots before a reload. low: when the display starts to warn. gap: ms between two shots. reload: ms.
// body, head: damage of one shot (one pellet of the shotgun). zoom: how much nearer things look while aiming.
// ink: the colour of its light: on its own screen and on its buttons.
// open: how far one shot spreads the crosshair, from the hip and while aiming. shake: how much the view jumps.
// special: what can be bought for it once (upgrades.js), and what is different with that. through: how many more a shot goes on to, each time with
// `keeps` of its damage. burns: seconds (fire.js). banks: how much of its damage is left after the wall. breaks: into how many. chains: see crumble() in
// world.js. heats: seconds until the barrels glow, and until they are cold again, hotter: how much more it does then. reach, crush: see hole.js.
export const ARMS = [
  { id: 'rifle', name: 'Rifle', ink: '#ffc27a', note: 'Quick and steady at any range', mag: 30, low: 8, gap: 105, reload: 1900, body: 25, head: 100, zoom: 1.7, open: [6, 2], shake: .42,
    special: { name: 'Piercing rounds', says: 'Shots go on to whoever is behind', with: { through: 2, keeps: .7 } } },
  // cone: how far the pellets spread (at 1 m). near: all of the damage up to here, in metres, and less beyond.
  { id: 'shotgun', name: 'Shotgun', ink: '#ff9d66', note: 'Nine pellets, best up close', mag: 6, low: 2, gap: 750, reload: 2300, body: 14, head: 28, zoom: 1.35, open: [9, 6], shake: 1.5, pellets: 9, cone: [.075, .05], near: 3.5,
    special: { name: 'Fire shells', says: 'Sets them on fire, and fire spreads', with: { burns: 4 } } },
  // It goes through everything in line, furniture included.
  { id: 'railgun', name: 'Rail gun', ink: '#8ff2e4', note: 'Goes through everything in line', mag: 5, low: 1, gap: 1150, reload: 2400, body: 160, head: 160, zoom: 2.4, open: [9, 3], shake: 1.3, pierces: true,
    special: { name: 'Ricochet', says: 'Bounces off the wall to the next one', with: { banks: .8 } } },
  // speed: of the grenade, in metres a second. fuse: seconds. wide: how far the blast reaches.
  { id: 'launcher', name: 'Launcher', ink: '#ffd257', note: 'Grenades that bounce off your walls', mag: 6, low: 2, gap: 950, reload: 3100, body: 150, head: 150, zoom: 1.5, open: [8, 4], shake: 1, speed: 16, fuse: 1.5, wide: 1.65,
    special: { name: 'Cluster grenades', says: 'Each one breaks into three more', with: { breaks: 3 } } },
  // Lightning. near: how far off the crosshair it still finds something, in radians. jumps: how many more it goes on to, leap: how far apart
  // they may be, in metres, fades: how much of the damage is left after each jump, forks: from any of them to the next, and not only from the last.
  { id: 'arcgun', name: 'Arc gun', ink: '#bdb6ff', note: 'Lightning that jumps between enemies', mag: 14, low: 3, gap: 340, reload: 2300, body: 46, head: 60, zoom: 1.4, open: [5, 3], shake: .5, near: .15, jumps: 4, leap: 3.4, fades: .72,
    special: { name: 'Storm coil', says: 'Jumps to twice as many, and farther', with: { jumps: 8, leap: 4.4, fades: .84, forks: true } } },
  // cold: how much one shot freezes something with 140 health; at 1 it is solid. What cold does is in cold.js: large ones don't freeze, but they get slow and break more easily.
  { id: 'freezer', name: 'Freeze gun', ink: '#a5ecff', note: 'Freeze them solid, then shatter them', mag: 24, low: 6, gap: 150, reload: 2200, body: 9, head: 14, zoom: 1.6, open: [5, 2], shake: .22, cold: .36,
    special: { name: 'Chain frost', says: 'What shatters freezes everyone near it', with: { chains: true } } },
  // spins: seconds until its barrels are fast enough to fire, and until they stand still again. loose: how far its shots stray (at 1 m), from the hip and
  // while aiming. The gap between two shots is shorter than that between some pictures, so game.js makes up for it.
  { id: 'minigun', name: 'Minigun', ink: '#ff8f7a', note: 'Slow to start, then it doesn’t stop', mag: 120, low: 30, gap: 55, reload: 3100, body: 17, head: 46, zoom: 1.25, open: [1.6, .9], shake: .26, spins: [.45, 1.1], loose: [.022, .012],
    special: { name: 'Red-hot barrels', says: 'Starts at once, and hits harder as it heats up', with: { spins: [.12, 1.1], heats: [2.2, .9], hotter: .7 } } },
  // A black hole. How long it pulls and how far it reaches is in hole.js; `body` is what the end of it does.
  { id: 'gravgun', name: 'Gravity gun', ink: '#ff9be8', note: 'A black hole that pulls them all in', mag: 2, low: 0, gap: 1400, reload: 3600, body: 95, head: 95, zoom: 1.4, open: [9, 5], shake: 1.1, hole: true,
    special: { name: 'Heavy core', says: 'Pulls from farther away and crushes harder', with: { reach: 3.1, crush: 1.6 } } },
  // Saw blades. How often they bounce and how they find the next one is in blades.js.
  { id: 'bladegun', name: 'Blade gun', ink: '#c6f27a', note: 'Saw blades that bounce off your walls', mag: 8, low: 2, gap: 480, reload: 2400, body: 48, head: 100, zoom: 1.4, open: [7, 4], shake: .8, blade: true,
    special: { name: 'Twin blades', says: 'Every blade splits in two as it bounces', with: { splits: true } } },
];
export const RIFLE = 0, SHOTGUN = 1, RAILGUN = 2, LAUNCHER = 3, ARCGUN = 4, FREEZER = 5, MINIGUN = 6, GRAVGUN = 7, BLADEGUN = 8;
