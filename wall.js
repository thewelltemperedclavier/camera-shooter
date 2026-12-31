// What hangs behind the gun while the player picks one: a painted wall that takes its real shadow.
import * as THREE from './vendor/three.module.js';
import { near, painted, picture } from './scene.js';

const uniforms = { uWall: { value: null }, uFade: { value: new THREE.Vector4(0, 0, 1, 1) } };
export let wall = null;
export async function load() {
  uniforms.uWall.value = await picture('wall', { repeat: true });
  wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), painted({}, { nearby: true, roughness: .93, metalness: 0, look: { uniforms, pars: `uniform sampler2D uWall; uniform vec4 uFade; varying vec3 vWall;
float part(vec2 u, float n) { vec2 d = fwidth(u); u = fract(u); return textureGrad(uWall, vec2((clamp(u.x, .002, .998) + n) / 3., u.y), vec2(d.x / 3., 0.), vec2(0., d.y)).g; }`, code: `
  vec2 wp = vWall.xy, wu = wp / 10.; float relief = part(wu, 0.), tone = part(wu * .73 + .3, 1.), chips = part(wu, 2.) * smoothstep(.46, .56, part(wu * .37 + .61, 1.));
  vec3 wc = mix(vec3(.093, .107, .080), vec3(.150, .166, .124), tone) * (.55 + relief * .9);
  wc = mix(wc, vec3(.44, .43, .39) * (.4 + relief), chips); wc *= mix(.34, 1., smoothstep(uFade.x, uFade.y, wp.y)) * (1. - .42 * smoothstep(uFade.z, uFade.w, length(wp * vec2(1.2, .7)))); diffuseColor.rgb = wc;` } }));
  wall.receiveShadow = true; wall.frustumCulled = false; wall.visible = false; near.add(wall);
}
// w, h: how much wall is in view
export function setWall(z, w, h) { if (!wall) return; wall.position.set(0, 0, z); uniforms.uFade.value.set(-h * .56, -h * .12, Math.max(w, h) * .25, Math.max(w, h) * .62); }
