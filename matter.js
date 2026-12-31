// What everything round the player is made of, so that a couch, a wall and a TV are hit differently. The program in the background
// (surveyor.js) tells it for every direction the camera has seen. The one that finds people (watcher.js) also finds TVs, fridges and
// the like, with their exact edges; those are kept here as things with a place, and count for more.
import * as THREE from './vendor/three.module.js';
import { cam } from './view.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion, GW = 512, GH = 256;
const SORTS = ['plain', 'wall', 'ceiling', 'floor', 'wood', 'soft', 'cloth', 'glass', 'screen', 'metal', 'stone', 'leaves', 'alive', 'boards', 'wood'];      // in the order surveyor.js counts them
export const matter = { on: false, looks: 0 };
let codes = null;                                           // for every direction, 512 x 256: which kind, and how sure (0 to 15) times 16. 255: not seen yet
let outdoors = false;                                       // trees, houses and sky are seen through a window, unless they are all round
export const arrived = list => { codes = list; matter.looks++; let seen = 0, panes = 0; for (let i = 0; i < list.length; i += 7) if (list[i] !== 255) { seen++; if ((list[i] & 15) === 7) panes++; } outdoors = seen * 7 > list.length * .12 && panes > seen * .5; };
export const forget = () => { codes = null; things.length = 0; outdoors = false; };
const cell = d => Math.min(GH - 1, Math.max(0, Math.floor((Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI + .5) * GH))) * GW + (Math.floor((Math.atan2(d.x, -d.z) / 2 / Math.PI + .5) * GW) & GW - 1);

// How much of what is in view has not been looked at yet: 0 to 1.
const ray = new V3();
export function fresh() { if (!codes) return 1; let n = 0; for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) { ray.set(i / 3.5 * cam.half, j / 2.5 * cam.half * cam.h / cam.w, -1).applyQuaternion(cam.q).normalize(); if (codes[cell(ray)] === 255) n++; } return n / 35; }

// ---- things with a place: { kind, q, l, t, r, b, sure, whole }. Kept as people are: their edges at 1 m from a camera pointing the way `q` does.
const things = [], back = new Q(), at = new V3();
const seenBy = (q, d) => { at.copy(d).applyQuaternion(back.copy(q).invert()); return at.z < -.1; };      // leaves the direction in `at`, as that camera sees it
export function notice(list, { q, f, fy }) {      // list: { kind, x, y, w, h, sure } in parts of the picture, y down
  for (const n of list) {
    const l = (n.x - .5) / f, r = (n.x + n.w - .5) / f, t = (.5 - n.y) / fy, b = (.5 - n.y - n.h) / fy, whole = n.x > .012 && n.y > .012 && n.x + n.w < .988 && n.y + n.h < .988; let same = null, most = .3;
    for (const o of things) {      // seen before?
      if (o.kind !== n.kind || !seenBy(q, ray.set((o.l + o.r) / 2, (o.t + o.b) / 2, -1).applyQuaternion(o.q))) continue; const x = at.x / -at.z, y = at.y / -at.z, w = (o.r - o.l) / 2, h = (o.t - o.b) / 2, W = Math.min(r, x + w) - Math.max(l, x - w), H = Math.min(t, y + h) - Math.max(b, y - h); if (W <= 0 || H <= 0) continue;
      const both = W * H, k = both / Math.min(w * h * 4, (r - l) * (t - b)); if (k > most) { most = k; same = o; } }
    if (!same) { things.push({ kind: n.kind, q, l, r, t, b, sure: n.sure, whole }); if (things.length > 24) things.splice(things.reduce((a, o, i) => o.sure < things[a].sure ? i : a, 0), 1); continue; }
    same.sure = Math.min(4, same.sure + n.sure); if (whole || !same.whole && (r - l) * (t - b) >= (same.r - same.l) * (same.t - same.b)) Object.assign(same, { q, l, r, t, b, whole });
  }
}

// What is hit in this direction (length 1). `madeOf.lying` tells whether its grain runs from side to side.
export function madeOf(d) {
  for (const o of things) if (o.sure > .75 && seenBy(o.q, d)) { const x = at.x / -at.z, y = at.y / -at.z, w = (o.r - o.l) * .02, h = (o.t - o.b) * .02; if (x > o.l + w && x < o.r - w && y > o.b + h && y < o.t - h) return o.kind; }
  const c = codes ? codes[cell(d)] : 255; madeOf.lying = (c & 15) === 14; return c === 255 || c >> 4 < 6 || outdoors && (c & 15) === 7 ? 'plain' : SORTS[c & 15];
}
export const peek = () => ({ codes, things, SORTS });       // for tests
