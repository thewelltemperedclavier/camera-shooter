// The start screen's set: a painted wall with the game's name on it, behind the rifle, taking its real shadow.
import * as THREE from './vendor/three.module.js';
import { near, painted, picture } from './scene.js';

const sign = document.createElement('canvas'); sign.width = 1024; sign.height = 1024; const signTex = new THREE.CanvasTexture(sign); signTex.anisotropy = 4;
const uniforms = { uWall: { value: null }, uSign: { value: signTex }, uSignBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uFade: { value: new THREE.Vector4(0, 0, 1, 1) } };
export let wall = null;
// Big painted letters, a little worn, drawn once the font is there.
function letter() {
  const c = sign.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; let size = 420; const font = () => { c.font = `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`; }; font(); size *= 1000 / Math.max(c.measureText('Camera').width, c.measureText('shooter').width); font();
  const y = size * .74; c.fillText('Camera', 6, y); c.fillText('shooter', 6, y + size * .80); signTex.needsUpdate = true; return (y + size * .80 + size * .03) / 1024;
}
export async function load() {
  uniforms.uWall.value = await picture('wall', { repeat: true }); await document.fonts.load('700 40px "Barlow Condensed"').catch(() => {}); wallHeight = letter();
  wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), painted({}, { nearby: true, roughness: .93, metalness: 0, look: { uniforms, pars: `uniform sampler2D uWall, uSign; uniform vec4 uSignBox, uFade; varying vec3 vWall;
float part(vec2 u, float n) { vec2 d = fwidth(u); u = fract(u); return textureGrad(uWall, vec2((clamp(u.x, .002, .998) + n) / 3., u.y), vec2(d.x / 3., 0.), vec2(0., d.y)).g; }`, code: `
  vec2 wp = vWall.xy, wu = wp / 10.; float relief = part(wu, 0.), tone = part(wu * .73 + .3, 1.), chips = part(wu, 2.) * smoothstep(.46, .56, part(wu * .37 + .61, 1.));
  vec3 wc = mix(vec3(.093, .107, .080), vec3(.150, .166, .124), tone) * (.55 + relief * .9); vec2 q = (wp - uSignBox.xy) / uSignBox.zw; float s = 0.;
  if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { s = texture2D(uSign, vec2(q.x, 1. - (1. - q.y) * ${'${H}'})).r; float e = fwidth(s) * .75 + .02; s = smoothstep(.5 - e, .5 + e, s) * smoothstep(.20, .40, tone + relief * .30 - .06) * (.90 + .1 * relief); }
  wc = mix(wc, vec3(.72, .70, .60) * (.62 + relief * .7), s * .93); wc = mix(wc, vec3(.44, .43, .39) * (.4 + relief), chips); wc *= mix(.34, 1., smoothstep(uFade.x, uFade.y, wp.y)) * (1. - .42 * smoothstep(uFade.z, uFade.w, length(wp * vec2(1.2, .7)))); diffuseColor.rgb = wc;`.replace('${H}', wallHeight.toFixed(4)) } }));
  wall.receiveShadow = true; wall.frustumCulled = false; wall.visible = false; near.add(wall);
}
let wallHeight = 1, free = 170; const words = document.querySelector('#start .go');
// Fits the name into the top left, on the same margins as the words and the button. w, h: how much wall is in view, px: how much of it one CSS pixel covers.
export function setWall(z, w, h, px) {
  if (!wall) return; wall.position.set(0, 0, z); free = words.offsetTop ? Math.max(60, words.offsetTop - 14 - 16) : free; const width = Math.min(290 * px, h * .72, free * px / wallHeight), top = 14 * px, height = width * wallHeight;
  uniforms.uSignBox.value.set(-w / 2 + 20 * px, h / 2 - top - height, width, height); uniforms.uFade.value.set(-h * .56, -h * .12, Math.max(w, h) * .25, Math.max(w, h) * .62);
}
