// The rifle and the hands holding it.
import * as THREE from './vendor/three.module.js';
import { canvas, renderer, reflections, room, tex, Puffs, calm } from './scene.js';

const scene = new THREE.Scene(); scene.environment = reflections;
const cam = new THREE.PerspectiveCamera(50, 1, .08, 60);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(-5, 9, 4); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 26 });
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight(0xa9c4ff, .7); rim.position.set(6, 3, -6); scene.add(rim);

// ---- materials, with surface grain painted in code
const rnd = (seed => () => (seed = seed * 16807 % 2147483647) / 2147483647)(77);
function grain(size, draw, repeat) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, size, size); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4; return t;
}
const speckle = (g, s, n, r, a) => { for (let i = 0; i < n; i++) { const v = rnd() > .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${a * rnd()})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, r * rnd() + .4, 0, 7); g.fill(); } };
const scratch = (g, s, n) => { for (let i = 0; i < n; i++) { g.strokeStyle = `rgba(30,30,30,${.15 + rnd() * .4})`; g.lineWidth = .4 + rnd(); const x = rnd() * s, y = rnd() * s, a = rnd() * .7 - .35, l = 8 + rnd() * 50; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } };
const metalGrain = grain(512, (g, s) => { speckle(g, s, 5000, 1.2, .25); scratch(g, s, 60); }, .55);
const polyGrain = grain(256, (g, s) => speckle(g, s, 9000, 1.5, .6), 1.6);
const weave = grain(128, (g, s) => { for (let y = 0; y < s; y += 8) for (let x = 0; x < s; x += 8) { const v = ((x + y) / 8) % 2 ? 175 : 85; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 1, y + 1, 6, 6); } }, 5);
const M = (color, metalness, roughness, map, bumpScale, more) => new THREE.MeshStandardMaterial({ color, metalness, roughness, bumpMap: map, roughnessMap: metalness > .3 ? map : null, bumpScale, ...more });
const receiver = M(0x34373b, .78, .78, metalGrain, .35);
const black = M(0x1c1d1f, .55, .9, metalGrain, .35);
const steel = M(0x8d9095, 1, .55, metalGrain, .2);
const poly = M(0x202123, .02, .72, polyGrain, 1.1);
const tan = M(0x9a8058, .04, .66, polyGrain, .7);
const glove = M(0x33352f, 0, .92, weave, 1.6);
const pad = M(0x17181a, 0, .6, polyGrain, 1.2);
const sleeve = M(0x59583f, 0, 1, weave, 2);
const brass = new THREE.MeshStandardMaterial({ color: 0xd6a24c, metalness: 1, roughness: .26 });

const rifle = new THREE.Group();        // points along -z, barrel axis at y = 0
const add = (geo, mat, x = 0, y = 0, z = 0, parent = rifle) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const shapeOf = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
// Side profile, [forward, up] points, cut to a width.
function side(pts, width, mat, parent, bevel = .045, holes = []) {
  const s = shapeOf(pts), b = Math.min(bevel, width / 4); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * b, bevelEnabled: true, bevelSize: b * .8, bevelOffset: -b * .8, bevelThickness: b, bevelSegments: 3 });
  g.rotateY(Math.PI / 2); g.translate(-width / 2 + b, 0, 0); return add(g, mat, 0, 0, 0, parent);
}
// Cross-section, [x, y] points, run from z = from (rear) to z = to (front).
function run(pts, from, to, mat, parent, b = .025, holes = []) {
  const s = shapeOf(pts); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(s, { depth: from - to - 2 * b, bevelEnabled: true, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 2 }); g.translate(0, 0, to + b); return add(g, mat, 0, 0, 0, parent);
}
const box = (w, h, d, mat, x, y, z, parent, r = .02) => {
  const s = shapeOf([[-w / 2 + r, -h / 2], [w / 2 - r, -h / 2], [w / 2, -h / 2 + r], [w / 2, h / 2 - r], [w / 2 - r, h / 2], [-w / 2 + r, h / 2], [-w / 2, h / 2 - r], [-w / 2, -h / 2 + r]]);
  const e = Math.min(r, d / 4), g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * e, bevelEnabled: true, bevelSize: e * .7, bevelOffset: -e * .7, bevelThickness: e, bevelSegments: 2 }); g.translate(0, 0, -d / 2 + e); return add(g, mat, x, y, z, parent);
};
const tube = (r1, r2, len, mat, x, y, z, seg = 28, parent) => { const g = new THREE.CylinderGeometry(r1, r2, len, seg); g.rotateX(-Math.PI / 2); return add(g, mat, x, y, z, parent); };
const pin = (r, w, y, z, mat = steel) => { const g = new THREE.CylinderGeometry(r, r, w, 16); g.rotateZ(Math.PI / 2); return add(g, mat, 0, y, z); };

// Upper receiver, with an ejection port, forward assist and dust cover
run([[-.23, -.36], [.23, -.36], [.29, -.22], [.29, .08], [.2, .25], [-.2, .25], [-.29, .08], [-.29, -.22]], 1.5, -1.5, receiver, rifle, .04);
box(.05, .21, .82, black, .285, -.02, -.38); const bolt = box(.05, .15, .5, steel, .3, -.02, -.42);
box(.04, .06, .84, receiver, .32, -.17, -.38);
{ const g = new THREE.CylinderGeometry(.075, .075, .24, 16); g.rotateX(1.1); add(g, receiver, .34, -.02, .72); }
side([[.0, .1], [.34, .1], [.2, -.12], [.0, -.12]].map(p => [p[0] - .25 - .0, p[1]]), .68, receiver, rifle, .03);
const handle = box(.36, .08, .3, black, 0, .19, 1.55); box(.5, .07, .11, black, 0, .19, 1.63);
// Lower receiver
side([[-1.45, -.3], [1.08, -.3], [1.12, -.86], [.2, -.92], [.08, -.7], [-1.0, -.7], [-1.45, -.5]], .46, receiver, rifle, .05);
side([[1.02, -.62], [1.16, -.62], [1.16, -.94], [.16, -.99], [.16, -.84], [1.02, -.8]], .54, receiver, rifle, .04);
pin(.045, .5, -.42, 1.2); pin(.045, .5, -.42, -.95); pin(.03, .49, -.55, .32); pin(.03, .49, -.55, .55);
{ const g = new THREE.CylinderGeometry(.07, .07, .05, 18); g.rotateZ(Math.PI / 2); add(g, black, -.25, -.48, .68); box(.05, .07, .25, black, -.28, -.46, .6); }
{ const g = new THREE.CylinderGeometry(.07, .07, .05, 18); g.rotateZ(Math.PI / 2); add(g, black, .25, -.55, -.1); }
side([[-.52, -.68], [.14, -.68], [.16, -1.06], [-.4, -1.1]], .13, black, rifle, .03, [[[-.42, -.74], [-.33, -1.02], [.08, -.99], [.07, -.74]]]);
side([[-.12, -.68], [-.03, -.68], [.02, -.94], [-.04, -.95]], .08, steel, rifle, .02);
// Grip
{ const g = side([[-.98, -.6], [-.5, -.62], [-.62, -.95], [-.74, -1.25], [-.85, -1.72], [-1.38, -1.62], [-1.2, -1.0]], .4, poly, rifle, .1); for (let i = 0; i < 6; i++) box(.43, .03, .3, black, 0, -1.02 - i * .095, .98 + i * .035); }
// Handguard: eight-sided, with real slots, over a dark core
{
  const oct = [[-.14, -.36], [.14, -.36], [.31, -.19], [.31, .1], [.2, .25], [-.2, .25], [-.31, .1], [-.31, -.19]];
  run(oct, -1.52, -4.55, tan, rifle, .035, [[[-.12, -.27], [-.23, -.15], [-.23, .07], [-.14, .18], [.14, .18], [.23, .07], [.23, -.15], [.12, -.27]]]);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    box(.03, .115, .31, black, s * .309, -.04, -(1.86 + i * .47), rifle, .05); const d = box(.03, .1, .31, black, s * .232, -.283, -(1.86 + i * .47), rifle, .045); d.rotation.z = s * .785;
  }
  for (const z of [-1.62, -4.45]) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.035, .035, .03, 12); g.rotateZ(Math.PI / 2); add(g, steel, s * .315, .05, z); }
}
// Top rail: a true rail section, cut into teeth
run([[-.1, .24], [.1, .24], [.1, .3], [-.1, .3]], 1.46, -4.5, black, rifle, .01);
{
  const t = shapeOf([[-.11, .29], [.11, .29], [.165, .345], [.13, .385], [-.13, .385], [-.165, .345]]);
  const g = new THREE.ExtrudeGeometry(t, { depth: .1, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 1 });
  const teeth = new THREE.InstancedMesh(g, black, 32), m4 = new THREE.Matrix4(); teeth.castShadow = teeth.receiveShadow = true;
  for (let i = 0; i < 32; i++) teeth.setMatrixAt(i, m4.makeTranslation(0, 0, 1.36 - i * .188)); rifle.add(teeth);
}
// Barrel, gas block, muzzle brake
tube(.095, .11, 1.1, black, 0, 0, -5.05); box(.26, .3, .3, black, 0, .06, -4.72);
tube(.145, .145, .16, black, 0, 0, -5.55); tube(.165, .15, .7, receiver, 0, 0, -5.95);
for (let i = 0; i < 3; i++) for (const s of [-1, 1]) box(.05, .12, .1, black, s * .15, 0, -(5.78 + i * .17), rifle, .02);
{ const g = new THREE.CircleGeometry(.09, 20); g.rotateY(Math.PI); add(g, new THREE.MeshBasicMaterial({ color: 0x050505 }), 0, 0, -6.305); }
// Folded front sight, laser unit
side([[4.0, .37], [4.45, .37], [4.4, .47], [4.05, .47]], .2, black, rifle, .03);
box(.2, .24, .66, black, -.42, -.03, -3.85, rifle, .05); tube(.06, .06, .05, steel, -.42, 0, -4.2, 16);
// Buffer tube and stock
tube(.165, .165, 1.7, black, 0, -.1, 2.3); tube(.2, .2, .09, receiver, 0, -.1, 1.56, 12);
side([[-2.15, .12], [-3.75, .16], [-3.85, -.1], [-3.8, -1.1], [-3.5, -1.12], [-3.05, -.58], [-2.15, -.4]], .4, tan, rifle, .09, [[[-2.9, -.38], [-3.45, -.4], [-3.45, -.82]]]);
side([[-3.76, .15], [-3.9, .13], [-3.93, -1.08], [-3.8, -1.12]], .42, pad, rifle, .04);

// Magazine: curved, ribbed, with a round showing at the top
const mag = new THREE.Group(); rifle.add(mag);
side([[.27, -.72], [.95, -.72], [1.0, -1.2], [1.1, -1.65], [1.27, -2.12], [.62, -2.3], [.42, -1.72], [.32, -1.2]], .33, poly, mag, .06);
for (let i = 0; i < 5; i++) { const r = box(.35, .045, .56, black, 0, -1.25 - i * .19, -(.7 + i * i * .015 + i * .03), mag); r.rotation.x = -.12 - i * .05; }
{ const r = box(.4, .1, .76, black, 0, -2.22, -.95, mag, .04); r.rotation.x = -.28; }
{ const g = new THREE.CylinderGeometry(.05, .05, .5, 14); g.rotateX(Math.PI / 2); add(g, brass, 0, -.7, -.6, mag); }

// ---- red dot sight. Its glass sits level with SIGHT_Y, which the aim view lines up with the crosshair.
const SIGHT_Y = .84;
const sight = new THREE.Group(); sight.position.set(0, .38, -.15); rifle.add(sight);
side([[-.42, .0], [.42, .0], [.42, .13], [-.36, .16], [-.42, .1]], .36, black, sight, .03);
{
  const round = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, 0); s.lineTo(w - r, 0); s.quadraticCurveTo(w, 0, w, r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, r); s.quadraticCurveTo(-w, 0, -w + r, 0); return s; };
  const s = round(.3, .66, .13), hole = new THREE.Path(); hole.setFromPoints(round(.235, .53, .1).getPoints(8).map(p => new THREE.Vector2(p.x, p.y + .065))); s.holes.push(hole);
  add(new THREE.ExtrudeGeometry(s, { depth: .62, bevelEnabled: true, bevelSize: .022, bevelThickness: .025, bevelSegments: 3, curveSegments: 10 }), black, 0, .13, -.32, sight);
  const lens = new THREE.MeshPhysicalMaterial({ color: 0x86b7c9, metalness: 0, roughness: .04, transparent: true, opacity: .13, depthWrite: false, envMapIntensity: 1.6 });
  const l = add(new THREE.PlaneGeometry(.47, .53), lens, 0, .46, -.2, sight); l.castShadow = l.receiveShadow = false;
  const dial = new THREE.CylinderGeometry(.085, .085, .07, 20); dial.rotateZ(Math.PI / 2); add(dial, receiver, .335, .4, 0, sight);
}

// ---- hands
const capsule = (a, b, r, mat, parent, r2 = r) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B), g = new THREE.CapsuleGeometry(1, len / ((r + r2) / 2), 6, 14), p = g.attributes.position, mean = (r + r2) / 2;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) * mean, k = THREE.MathUtils.lerp(r, r2, THREE.MathUtils.clamp(y / len + .5, 0, 1)); p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k); }
  g.computeVertexNormals();
  const m = add(g, mat, 0, 0, 0, parent); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return m;
};
const left = new THREE.Group(); rifle.add(left);
{
  // palm under the handguard, four fingers up the right side, thumb up the left
  capsule([-.2, -.52, -2.45], [.08, -.55, -3.15], .24, glove, left, .22); capsule([-.3, -.44, -2.5], [-.24, -.42, -3.1], .17, glove, left);
  for (let i = 0; i < 4; i++) {
    const z = -2.5 - i * .215, r = .108 - (i === 3 ? .012 : 0);
    capsule([.06, -.58, z], [.38, -.4, z - .03], r, glove, left); capsule([.38, -.4, z - .03], [.43, -.12, z - .05], r * .95, glove, left); capsule([.43, -.12, z - .05], [.34, .08, z - .05], r * .88, glove, left, r * .75);
    capsule([.3, -.52, z - .02], [.4, -.44, z - .03], .085, pad, left);
  }
  capsule([-.36, -.4, -2.55], [-.43, -.12, -2.85], .125, glove, left, .11); capsule([-.43, -.12, -2.85], [-.37, .1, -3.12], .11, glove, left, .09);
  capsule([-.3, -.58, -2.32], [-.75, -1.05, -1.55], .25, glove, left, .29); capsule([-.68, -.98, -1.68], [-.86, -1.16, -1.38], .335, pad, left);
  capsule([-.85, -1.15, -1.4], [-2.5, -2.9, 1.6], .36, sleeve, left, .62);
}
{
  const right = new THREE.Group(); rifle.add(right);
  capsule([.0, -.78, 1.02], [.02, -1.25, 1.2], .3, glove, right); 
  for (let i = 0; i < 3; i++) { const y = -.94 - i * .2, z = .68 + i * .07; capsule([.26, y, z + .32], [.24, y - .02, z], .11, glove, right); capsule([.24, y - .02, z], [-.12, y - .02, z - .08], .105, glove, right); }
  capsule([.27, -.72, .95], [.24, -.66, .35], .1, glove, right, .085);
  capsule([-.2, -.72, 1.12], [-.29, -.6, .72], .11, glove, right, .09);
  capsule([.05, -1.0, 1.35], [.35, -1.45, 2.0], .28, glove, right, .32); capsule([.3, -1.4, 1.9], [.42, -1.58, 2.15], .37, pad, right);
  capsule([.42, -1.55, 2.15], [1.4, -3.0, 5], .4, sleeve, right, .62);
}

// ---- muzzle flash, tracer, smoke, casings
const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -6.45); rifle.add(muzzle);
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.flash, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); flash.visible = false; muzzle.add(flash);
const flashLight = new THREE.PointLight(0xffa84a, 0, 14, 1.6); flashLight.position.set(-.4, 1, -5.2); rifle.add(flashLight);
const tracer = new THREE.Mesh(new THREE.CylinderGeometry(.012, .03, 1, 6, 1, true).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); tracer.visible = false; scene.add(tracer);
const puffs = new Puffs(scene, 26);
const shells = Array.from({ length: 10 }, () => { const g = new THREE.Group(); add(new THREE.CylinderGeometry(.045, .05, .26, 12), brass, 0, 0, 0, g); add(new THREE.CylinderGeometry(.032, .045, .06, 12), brass, 0, .16, 0, g); g.visible = false; g.v = new THREE.Vector3(); g.spin = new THREE.Vector3(); scene.add(g); return g; });
let shellAt = 0;

const hold = new THREE.Group(); hold.add(rifle); scene.add(hold);
let kick = 0, twist = 0, flashFor = 0, playing = false, W = 0, H = 0, lagX = 0, lagY = 0, aimK = 0, hot = 0;

// If the phone can't keep up for a couple of seconds, draw fewer pixels and drop shadows.
let slow = 0, lite = false;
export function pace(ms) {
  if (lite || document.hidden || ms > 250) return; slow = ms > 30 ? slow + ms : Math.max(0, slow - ms * 2);
  if (slow > 2500) { lite = true; sun.castShadow = false; W = 0; }
}
export function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (w === W && h === H) return false;
  W = w; H = h; renderer.setPixelRatio(Math.min(devicePixelRatio, lite ? 1.25 : 2)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); return true;
}
export function setPlaying(on) { playing = on; for (const s of shells) s.visible = false; puffs.clear(); tracer.visible = false; aimK = kick = 0; }

const tmp = new THREE.Vector3(), far = new THREE.Vector3();
export function shoot() {
  kick = Math.min(1.5, kick + 1); twist = (Math.random() - .5) * 2; flashFor = .05; hot = Math.min(1, hot + .12);
  flash.material.rotation = Math.random() * 6.28; flash.scale.setScalar(1.7 + Math.random() * 1.1);
  scene.updateMatrixWorld(true);
  muzzle.getWorldPosition(tmp); far.set(0, 0, -46);
  tracer.position.copy(tmp).lerp(far, .5); tracer.lookAt(far); tracer.scale.z = tmp.distanceTo(far);
  for (let i = 0; i < 2; i++) puffs.add({ map: tex.smoke, pos: tmp, vel: new THREE.Vector3((Math.random() - .5) * .8, .5 + Math.random() * .5, -1.5 * i), size: .5, grow: 2.2, life: .5 + Math.random() * .35, color: 0xb9b6b0, alpha: .3, drag: 2 });
  const s = shells[shellAt++ % shells.length]; s.position.copy(rifle.localToWorld(new THREE.Vector3(.38, .02, -.35))); s.visible = true;
  s.v.set(2.6 + Math.random() * 1.2, 2.4 + Math.random(), 1.2); s.spin.set(8 + Math.random() * 10, Math.random() * 6, 12); s.rotation.set(1.4, 0, Math.random());
}

const smooth = x => x * x * (3 - 2 * x);
const from = new THREE.Vector3(), to = new THREE.Vector3(), target = new THREE.Vector3();
// reload: 0, or progress from 0 to 1. turn: how fast the view is turning {x, y}. aiming: 0 to 1.
export function draw(t, dt, { reload = 0, turn = { x: 0, y: 0 }, aiming = 0 } = {}) {
  const tall = H > W;
  scene.environmentIntensity = playing ? room.level * .9 : 1.7; sun.intensity = (playing ? room.level : 1.6) * 2.6;
  if (playing) sun.color.set(0xfff1dc).multiply(room.tint); else sun.color.set(0xfff1dc);
  if (!playing) {
    const a = calm ? 0 : Math.sin(t * .6) * .25, dist = Math.max(8.5, 6 / (Math.tan(.436) * cam.aspect));
    if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
    hold.position.set(tall ? 0 : dist * Math.tan(.436) * cam.aspect * .36, tall ? .5 : 1.1, -dist * (tall ? 1 : 1.15)); hold.rotation.set(.14, -Math.PI / 2 + a, 0, 'XYZ');
    rifle.position.set(0, .3, 1.15); rifle.rotation.set(0, 0, 0); mag.position.set(0, 0, 0); mag.visible = true; flash.visible = tracer.visible = false; flashLight.intensity = 0; rifle.children.forEach(c => { if (c.isGroup && c !== mag && c !== sight) c.visible = false; });
    renderer.render(scene, cam); return;
  }
  rifle.children.forEach(c => { if (c.isGroup) c.visible = true; });
  kick *= Math.exp(-dt * 12); flashFor -= dt; hot = Math.max(0, hot - dt * .5);
  flash.visible = flashFor > 0; flashLight.intensity = flashFor > 0 ? 26 : 0; tracer.visible = flashFor > .02; bolt.position.z = -.42 + Math.min(1, kick) * .3;
  if (!calm && hot > .5 && Math.random() < dt * 14) { muzzle.getWorldPosition(tmp); puffs.add({ map: tex.smoke, pos: tmp, vel: new THREE.Vector3(.05, .8, 0), size: .15, grow: .7, life: .9, color: 0xc8c5bf, alpha: .16 }); }

  // from the hip: lower right, pointing at the crosshair. Aiming: the sight glass sits on the crosshair.
  aimK += (aiming - aimK) * (1 - Math.exp(-dt * 14)); const k = smooth(Math.min(1, Math.max(0, aimK)));
  const far0 = tall ? 5.2 : 3.6, half = far0 * Math.tan(.436);
  from.set(Math.min(half * cam.aspect * (tall ? .66 : .36), 1.05), -half * (tall ? .6 : .72), -far0);
  to.set(0, -SIGHT_Y, tall ? -2.9 : -2.1);
  hold.position.lerpVectors(from, to, k);
  target.set(-from.x * .6, 3.2, -40).lerp(tmp.set(0, -SIGHT_Y, -40), k);
  hold.rotation.set(Math.atan2(target.y - hold.position.y, 40), Math.atan2(hold.position.x - target.x, hold.position.z - target.z), 0, 'YXZ');

  const ease = 1 - Math.exp(-dt * 9), lim = v => Math.max(-.12, Math.min(.12, v)); lagX += (lim(turn.x * .05) - lagX) * ease; lagY += (lim(turn.y * .05) - lagY) * ease;
  const r = reload, dip = r ? smooth(Math.min(1, r / .18, (1 - r) / .16)) : 0, live = calm ? 0 : 1 - k * .8, kk = kick * (1 - k * .45);
  rifle.position.set(Math.sin(t * 1.3) * .014 * live + lagX * (1 - k * .7), Math.sin(t * 2.1) * .014 * live - dip * .25 + lagY * (1 - k * .7) - kk * .012, kk * .24);
  rifle.rotation.set(kk * .032 + dip * .2, lagX * .6 * (1 - k) + twist * kk * .006, dip * -.55 + twist * kk * .012);
  // reload: the left hand takes the old magazine down, brings a new one up, then slaps the bolt
  const pull = r > .16 && r < .74 ? smooth(Math.min(1, (r - .16) / .2, (.74 - r) / .2)) : 0, toMag = r ? smooth(Math.min(1, Math.max(0, r / .14), Math.max(0, (1 - r) / .18))) : 0;
  mag.position.set(pull * -.7, -pull * 3.4, pull * .9); mag.rotation.z = pull * .3; mag.visible = pull < .97;
  left.position.set(toMag * -.05 - pull * .7, toMag * -1.15 - pull * 3.4, toMag * 2.0 + pull * .9);
  handle.position.z = 1.55 + (r > .8 && r < .92 ? Math.sin((r - .8) / .12 * Math.PI) * .3 : 0);

  for (const s of shells) if (s.visible) { s.v.y -= 13 * dt; s.position.addScaledVector(s.v, dt); s.rotation.x += s.spin.x * dt; s.rotation.y += s.spin.y * dt; s.rotation.z += s.spin.z * dt; if (s.position.y < -6) s.visible = false; }
  puffs.step(dt);
  renderer.clearDepth(); renderer.render(scene, cam);
}
