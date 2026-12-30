// The rifle: a 3D model drawn on a transparent canvas over the camera picture.
import * as THREE from './vendor/three.module.js';

const canvas = document.getElementById('gun');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);

// Soft studio reflections, so the metal reads as metal.
{
  const env = new THREE.Scene();
  const panel = (x, y, z, w, h, b) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(b, b, b), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  };
  env.background = new THREE.Color(0.13, 0.13, 0.14);
  panel(0, 9, 0, 9, 14, 5); panel(-9, 3, 2, 3, 10, 4); panel(9, 2, -3, 2, 8, 2);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.03).texture;
}
const sun = new THREE.DirectionalLight(0xfff4e0, 2.2); sun.position.set(-4, 8, 5); scene.add(sun);

const steel = new THREE.MeshStandardMaterial({ color: 0x55595e, metalness: 0.8, roughness: 0.42 });
const dark = new THREE.MeshStandardMaterial({ color: 0x26282b, metalness: 0.45, roughness: 0.55 });
const tan = new THREE.MeshStandardMaterial({ color: 0x8a7350, metalness: 0.05, roughness: 0.7 });
const brass = new THREE.MeshStandardMaterial({ color: 0xc99a45, metalness: 1, roughness: 0.3 });

const rifle = new THREE.Group();      // points along -z, barrel axis at y = 0
const add = (geo, mat, x = 0, y = 0, z = 0, parent = rifle) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
};
// A side profile given as [forward, up] points, cut to a width.
const profile = (pts, width, mat, parent) => {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const b = Math.min(0.05, width / 5);
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2 });
  g.rotateY(Math.PI / 2); g.translate(-width / 2 + b, 0, 0);
  return add(g, mat, 0, 0, 0, parent);
};
const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
const tube = (r1, r2, len, mat, y, z, seg = 24) => {
  const g = new THREE.CylinderGeometry(r1, r2, len, seg); g.rotateX(-Math.PI / 2); return add(g, mat, 0, y, z);
};

profile([[-1.5, .3], [1.5, .3], [1.5, -.25], [1.1, -.42], [-1.2, -.42], [-1.5, -.2]], .56, steel);           // upper receiver
profile([[-1.5, -.4], [1.05, -.4], [1.05, -.85], [.15, -.85], [.05, -.68], [-1.35, -.68]], .5, dark);        // lower receiver
profile([[1.5, .27], [4.3, .24], [4.3, -.28], [1.5, -.36]], .6, tan);                                       // handguard
for (let i = 0; i < 5; i++) for (const s of [-1, 1]) box(.03, .14, .34, dark, s * .3, -.03, -(1.95 + i * .49)); // vents
for (let i = 0; i < 27; i++) box(.3, .09, .11, dark, 0, .36, 1.35 - i * .21);                                // top rail teeth
box(.2, .08, 5.7, dark, 0, .31, -1.35);
tube(.1, .1, 1.5, steel, 0, -4.9);                                                                           // barrel
tube(.17, .17, .62, dark, 0, -5.75, 12);                                                                     // muzzle brake
for (let i = 0; i < 3; i++) box(.38, .1, .07, steel, 0, 0, -(5.58 + i * .16));
profile([[4.0, .32], [4.25, .32], [4.18, .78], [4.07, .78]], .1, dark);                                      // front sight
profile([[-1.0, -.6], [-.5, -.6], [-.85, -1.7], [-1.4, -1.62]], .4, tan);                                    // grip
profile([[-.45, -.68], [.15, -.8], [.15, -1.1], [-.45, -1.1], [-.45, -1.04], [.08, -1.04], [.08, -.86], [-.45, -.74]], .12, dark); // trigger guard
tube(.17, .17, 1.3, dark, -.1, 2.1);                                                                         // buffer tube
profile([[-2.0, .12], [-3.7, .16], [-3.75, -1.15], [-3.45, -1.15], [-2.9, -.5], [-2.0, -.36]], .42, tan);    // stock
box(.03, .2, .75, dark, .285, -.03, -.35);                                                                   // ejection port
box(.34, .1, .2, dark, 0, .2, 1.55);                                                                         // charging handle
box(.06, .1, .22, steel, -.29, -.52, .75);                                                                   // selector

const mag = new THREE.Group(); rifle.add(mag);
profile([[.2, -.7], [.95, -.7], [1.05, -1.3], [1.3, -1.95], [.62, -2.12], [.35, -1.4]], .36, dark, mag);

// Red dot sight
const sight = new THREE.Group(); sight.position.set(0, .4, -.1); rifle.add(sight);
profile([[-.42, 0], [.42, 0], [.42, .16], [-.42, .16]], .4, dark, sight);
const ring = new THREE.Shape(); ring.moveTo(-.29, 0); ring.lineTo(.29, 0); ring.lineTo(.29, .5); ring.lineTo(.2, .62); ring.lineTo(-.2, .62); ring.lineTo(-.29, .5);
const hole = new THREE.Path(); hole.moveTo(-.22, .07); hole.lineTo(-.22, .47); hole.lineTo(-.16, .55); hole.lineTo(.16, .55); hole.lineTo(.22, .47); hole.lineTo(.22, .07); ring.holes.push(hole);
add(new THREE.ExtrudeGeometry(ring, { depth: .5, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 }), dark, 0, .14, -.25, sight);
add(new THREE.PlaneGeometry(.44, .48), new THREE.MeshBasicMaterial({ color: 0x9fc4d8, transparent: true, opacity: .16, depthWrite: false }), 0, .45, -.1, sight);

// Muzzle flash
const flashTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64);
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 62); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#ffe9a8'); r.addColorStop(.6, '#ff9a2e99'); r.addColorStop(1, '#ff6a0000');
  g.fillStyle = r; g.beginPath();
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, d = i % 2 ? 24 : 46 + (i * 7 % 17); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  g.fill(); return new THREE.CanvasTexture(c);
})();
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
flash.position.set(0, 0, -6.2); flash.visible = false; rifle.add(flash);
const flashLight = new THREE.PointLight(0xffb050, 0, 12); flashLight.position.set(0, .8, -5); rifle.add(flashLight);

// Spent casings
const shells = Array.from({ length: 8 }, () => { const m = add(new THREE.CylinderGeometry(.05, .05, .26, 10), brass, 0, 0, 0, scene); m.visible = false; m.v = new THREE.Vector3(); return m; });
let shellAt = 0;

const hold = new THREE.Group(); hold.add(rifle); scene.add(hold);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let kick = 0, flashFor = 0, playing = false, W = 0, H = 0;

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (w === W && h === H) return;
  W = w; H = h;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix();
}

export function setPlaying(on) { playing = on; for (const s of shells) s.visible = false; }

export function shoot() {
  kick = Math.min(1.4, kick + 1); flashFor = .045;
  flash.material.rotation = Math.random() * 6.28; flash.scale.setScalar(1.7 + Math.random() * .9);
  const s = shells[shellAt++ % shells.length];
  rifle.updateWorldMatrix(true, false);
  s.position.copy(rifle.localToWorld(new THREE.Vector3(.35, 0, .3))); s.visible = true;
  s.v.set(3 + Math.random(), 2.6 + Math.random(), .6); s.rotation.set(0, 0, 1.3);
}

const aim = new THREE.Vector3();
// reload: 0 when not reloading, otherwise progress from 0 to 1
export function draw(t, dt, reload) {
  resize();
  const tall = H > W;
  if (!playing) {
    // Menu: the rifle side on, slowly swaying
    cam.position.set(0, 0, 0);
    const a = calm ? 0 : Math.sin(t * .6) * .22;
    const dist = Math.max(8.5, 5.6 / (Math.tan(.436) * cam.aspect));
    hold.position.set(tall ? 0 : dist * Math.tan(.436) * cam.aspect * .36, tall ? .3 : 1.1, -dist * (tall ? 1 : 1.15));
    hold.rotation.set(.12, -Math.PI / 2 + a, 0, 'XYZ'); rifle.position.set(0, .3, 1.1); rifle.rotation.set(0, 0, 0);
    mag.position.y = 0; mag.visible = true; flash.visible = false; flashLight.intensity = 0;
    renderer.render(scene, cam); return;
  }
  kick *= Math.exp(-dt * 13); flashFor -= dt;
  flash.visible = flashFor > 0; flashLight.intensity = flashFor > 0 ? 30 : 0;

  const far = tall ? 5.4 : 3.4, half = far * Math.tan(.436);
  hold.position.set(Math.min(half * cam.aspect * (tall ? .72 : .36), 1), -half * (tall ? .6 : .74), -far);
  aim.set(-hold.position.x * .6, 3.2, -40); hold.rotation.set(0, 0, 0); 
  hold.rotation.y = Math.atan2(hold.position.x - aim.x, hold.position.z - aim.z);
  hold.rotation.x = Math.atan2(aim.y - hold.position.y, 40);

  const dip = reload ? Math.sin(Math.min(1, reload * 1.0) * Math.PI) ** .6 : 0;
  const sway = calm ? 0 : 1;
  rifle.position.set(Math.sin(t * 1.3) * .012 * sway, Math.sin(t * 2.1) * .012 * sway - dip * .35, kick * .22);
  rifle.rotation.set(kick * .035 + dip * .3, kick * .008, dip * -.45);
  const out = reload > .15 && reload < .7 ? Math.min(1, (reload - .15) / .15, (.7 - reload) / .15) : 0;
  mag.position.y = -out * 3.2; mag.visible = out < .98;

  for (const s of shells) if (s.visible) {
    s.v.y -= 12 * dt; s.position.addScaledVector(s.v, dt); s.rotation.x += dt * 14; s.rotation.z += dt * 9;
    if (s.position.y < -5) s.visible = false;
  }
  renderer.render(scene, cam);
}
