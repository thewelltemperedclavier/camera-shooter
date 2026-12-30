// The one WebGL canvas over the camera picture: shared renderer, reflections, room light and particles.
import * as THREE from './vendor/three.module.js';

export const canvas = document.getElementById('gun');
export const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.autoClear = false;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// A small lit room, blurred into reflections, so metal reads as metal.
export const reflections = (() => {
  const env = new THREE.Scene();
  env.background = new THREE.Color(.09, .095, .11);
  const panel = (x, y, z, w, h, r, g, b) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  };
  panel(-2, 9, -1, 5, 12, 7, 6.8, 6.4);        // ceiling light
  panel(-9, 2, 2, 3, 9, 4.5, 4.8, 5.4);        // window, left
  panel(9, 3, -4, 1.2, 8, 5, 4.2, 3.2);        // warm strip, right
  panel(0, -8, 0, 16, 16, .22, .18, .14);      // floor bounce
  panel(0, 2, -10, 10, 3, .8, .8, .85);
  return new THREE.PMREMGenerator(renderer).fromScene(env, .02).texture;
})();

// ---- room light, read from the camera picture, so the gun is dark in a dark room
const probe = document.createElement('canvas'); probe.width = probe.height = 8;
const probeCtx = probe.getContext('2d', { willReadFrequently: true });
export const room = { level: 1, tint: new THREE.Color(1, 1, 1) };
let probeAt = 0;
const goal = { level: 1, tint: new THREE.Color(1, 1, 1) };
export function readRoom(video, now, dt) {
  if (now - probeAt > 400 && video.readyState >= 2) {
    probeAt = now; probeCtx.drawImage(video, 0, 0, 8, 8);
    const d = probeCtx.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < 256; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const l = (r + g + b) / 3 / 64 / 255, m = Math.max(1, (r + g + b) / 3);
    goal.level = Math.min(1.25, .42 + l * 1.5);
    goal.tint.setRGB(.5 + r / m * .5, .5 + g / m * .5, .5 + b / m * .5);
  }
  const k = 1 - Math.exp(-dt * 3); room.level += (goal.level - room.level) * k; room.tint.lerp(goal.tint, k);
}

// ---- soft sprites for flashes, smoke, sparks and fire
const paint = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const radial = (stops) => paint(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); for (const [o, c] of stops) r.addColorStop(o, c); g.fillStyle = r; g.fillRect(0, 0, s, s); });
export const tex = {
  glow: radial([[0, '#fff'], [.18, '#ffffffd0'], [.45, '#ffffff38'], [1, '#ffffff00']]),
  smoke: paint(128, (g, s) => {
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, d = Math.sqrt(i / 46) * s * .3, x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d, r = s * (.1 + (i * 37 % 11) / 90);
      const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, '#ffffff2e'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, s, s);
    }
  }),
  flash: paint(256, (g, s) => {
    g.translate(s / 2, s / 2); g.globalCompositeOperation = 'lighter'; g.filter = 'none';
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * 6.283 + (i % 3) * .13, len = s * (i % 2 ? .28 : .47), w = s * (i % 2 ? .05 : .035);
      g.save(); g.rotate(a); const q = g.createLinearGradient(0, 0, len, 0); q.addColorStop(0, '#fff3cf'); q.addColorStop(.4, '#ffb94acc'); q.addColorStop(1, '#ff6a0000');
      g.fillStyle = q; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(len * .5, -w * .8, len, 0); g.quadraticCurveTo(len * .5, w * .8, 0, w); g.fill(); g.restore();
    }
    const r = g.createRadialGradient(0, 0, 0, 0, 0, s * .26); r.addColorStop(0, '#fff'); r.addColorStop(.4, '#ffe6a3'); r.addColorStop(1, '#ff8a1e00'); g.fillStyle = r; g.fillRect(-s / 2, -s / 2, s, s);
  }),
};

export class Puffs {
  constructor(scene, count) {
    this.all = Array.from({ length: count }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); s.visible = false; s.v = new THREE.Vector3(); scene.add(s); return s;
    });
    this.at = 0;
  }
  add({ map, pos, vel, size, grow = 0, life, color, alpha = 1, fall = 0, add = false, drag = 0 }) {
    const s = this.all[this.at++ % this.all.length], m = s.material;
    if (m.map !== map) { m.map = map; m.needsUpdate = true; }
    m.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; m.toneMapped = !add; m.color.set(color); m.rotation = Math.random() * 6.28; m.opacity = alpha;
    s.position.copy(pos); s.v.copy(vel); s.scale.setScalar(size); Object.assign(s, { size, grow, life, left: life, alpha, fall, drag }); s.visible = true;
  }
  step(dt) {
    for (const s of this.all) if (s.visible) {
      s.left -= dt; if (s.left <= 0) { s.visible = false; continue; }
      s.v.y -= s.fall * dt; if (s.drag) s.v.multiplyScalar(Math.exp(-s.drag * dt));
      s.position.addScaledVector(s.v, dt); s.size += s.grow * dt; s.scale.setScalar(s.size); s.material.opacity = s.alpha * (s.left / s.life);
    }
  }
  clear() { for (const s of this.all) s.visible = false; }
}
