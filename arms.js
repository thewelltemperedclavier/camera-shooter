// The four guns, and what each one does. Easy to change.
// mag: shots before a reload. low: when the display starts to warn. gap: ms between two shots. reload: ms.
// body, head: damage of one shot (one pellet of the shotgun). zoom: how much nearer things look while aiming.
// open: how far one shot spreads the crosshair, from the hip and while aiming. shake: how much the view jumps.
export const ARMS = [
  { id: 'rifle', name: 'Rifle', note: '30 rounds, quick and steady', mag: 30, low: 8, gap: 105, reload: 1900, body: 25, head: 100, zoom: 1.7, open: [6, 2], shake: .42 },
  // cone: how far the pellets spread (at 1 m). near: all of the damage up to here, in metres, and less beyond.
  { id: 'shotgun', name: 'Shotgun', note: 'Nine pellets, best up close', mag: 6, low: 2, gap: 750, reload: 2300, body: 14, head: 28, zoom: 1.35, open: [9, 6], shake: 1.5, pellets: 9, cone: [.075, .05], near: 3.5 },
  // It goes through everything in line, furniture included.
  { id: 'railgun', name: 'Rail gun', note: 'Goes through everything in line', mag: 5, low: 1, gap: 1150, reload: 2400, body: 160, head: 160, zoom: 2.4, open: [9, 3], shake: 1.3, pierces: true },
  // speed: of the grenade, in metres a second. fuse: seconds. wide: how far the blast reaches.
  { id: 'launcher', name: 'Launcher', note: 'Grenades that bounce off your walls', mag: 6, low: 2, gap: 950, reload: 3100, body: 150, head: 150, zoom: 1.5, open: [8, 4], shake: 1, speed: 16, fuse: 1.5, wide: 1.65 },
];
export const RIFLE = 0, SHOTGUN = 1, RAILGUN = 2, LAUNCHER = 3;
