// The one WebGL canvas: renderer, the light of the room, model and picture loading, and the painted materials.
import * as THREE from './vendor/three.module.js';

export const canvas = document.getElementById('gun');
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;          // the last pass in film.js turns light into screen colours itself
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false;      // gun.js says when
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.autoClear = false;

// Everything is drawn in one go, in one scene. `lens` is the phone's camera. Things in `near` (gun and hands) are drawn
// through their own steadier lens and always in front.
export const stage = new THREE.Scene(), lens = new THREE.PerspectiveCamera(60, 1, .1, 90), near = new THREE.Group(), gunLens = new THREE.PerspectiveCamera(50, 1, .1, 60);
stage.add(near); stage.matrixWorldAutoUpdate = true;

// ---- a pass: one shader over the whole target
const wide = new THREE.BufferGeometry(); wide.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const flat = new THREE.Camera(), passMesh = new THREE.Mesh(wide); passMesh.frustumCulled = false;
export const wideTriangle = wide;
export const pass = (fragment, uniforms, more = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 vUv;\n' + fragment, ...more });
export function run(material, target) { passMesh.material = material; renderer.setRenderTarget(target); renderer.render(passMesh, flat); }
export const target = (w, h, more = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...more });

// ---- the light of the room. A picture of everything round the player, filled in from the camera as the phone turns,
// so metal reflects the real room. `soft` holds blurred copies of it: overall light, dull shine, duller shine.
const around = target(512, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping });
const SIDE = 40, soft = target(SIDE * 3, SIDE);
// In `soft` a direction is a place on a square: the upper half of everything round the player is its middle, and the lower half is folded in
// from the corners. That is much less work than the two angles. One point more at each edge belongs to the other side of a fold.
export const SOFT_GLSL = `vec2 fold(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); return d.y < 0. ? (1. - abs(d.zx)) * vec2(d.x < 0. ? -1. : 1., d.z < 0. ? -1. : 1.) : d.xz; }
vec3 softAt(vec2 p, float tile) { return texture2D(uSoft, vec2((p.x * ${((SIDE - 2) / SIDE / 2).toFixed(5)} + .5 + tile) / 3., p.y * ${((SIDE - 2) / SIDE / 2).toFixed(5)} + .5)).rgb; }\n`;
const UNFOLD = `vec3 unfold(vec2 p) { if (abs(p.x) > 1.) p = vec2(sign(p.x) * (2. - abs(p.x)), -p.y); if (abs(p.y) > 1.) p = vec2(-p.x, sign(p.y) * (2. - abs(p.y))); vec3 d = vec3(p.x, 1. - abs(p.x) - abs(p.y), p.y); if (d.y < 0.) d.xz = (1. - abs(d.zx)) * vec2(d.x < 0. ? -1. : 1., d.z < 0. ? -1. : 1.); return normalize(d); }\n`;
const SKY = 'vec2 sky(vec3 d) { return vec2(atan(d.x, -d.z) * .15915494 + .5, asin(clamp(d.y, -1., 1.)) * .31830989 + .5); }\n';
const DIR = 'vec3 dirAt(vec2 u) { float a = (u.x - .5) * 6.2831853, e = (u.y - .5) * 3.14159265; return vec3(sin(a) * cos(e), sin(e), -cos(a) * cos(e)); }\n';
export const light = { uRoom: { value: around.texture }, uSoft: { value: soft.texture }, uLook: { value: new THREE.Matrix3() }, uGain: { value: 1 }, uTorchOn: { value: 0 }, uBeam: { value: 1 }, uShot: { value: 0 } };      // uTorchOn: how bright the flashlight is, for things out in the room. uBeam: how narrow its beam is, 1 without upgrades. uShot: the flash of the gun, for what throws light back
const fill = pass('uniform sampler2D t; uniform vec3 g; uniform float turn; void main() { gl_FragColor = vec4(texture2D(t, vUv + vec2(turn, 0.)).rgb * g, 1.); }', { t: { value: null }, g: { value: new THREE.Color(1, 1, 1) }, turn: { value: 0 } });
const paste = pass(DIR + `uniform sampler2D t; uniform mat3 look; uniform mat2 m; uniform vec2 f; uniform float k;
void main() {
  vec3 d = transpose(look) * dirAt(vUv); if (d.z > -.1) discard; vec2 p = .5 + d.xy / -d.z * f, e = smoothstep(vec2(0.), vec2(.14), p) * smoothstep(vec2(0.), vec2(.14), 1. - p); if (e.x * e.y <= 0.) discard;
  vec3 c = vec3(0.); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec3 s = texture2D(t, m * (p - .5 + vec2(i, j) * vec2(.0045)) + .5).rgb; s = pow(s, vec3(2.2)); float l = dot(s, vec3(.2126, .7152, .0722)); c += s * (1. + 7. * smoothstep(.62, 1., l) * smoothstep(.62, 1., l)); }
  gl_FragColor = vec4(c / 9., e.x * e.y * k); }`, { t: { value: null }, look: { value: new THREE.Matrix3() }, m: { value: new THREE.Matrix2() }, f: { value: new THREE.Vector2() }, k: { value: .4 } }, { transparent: true });
const soften = pass(UNFOLD + SKY + `uniform sampler2D t;
void main() {
  float tile = floor(vUv.x * 3.); vec3 n = unfold((vec2(fract(vUv.x * 3.), vUv.y) - .5) * ${(2 * SIDE / (SIDE - 2)).toFixed(5)}), a = normalize(cross(n, abs(n.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(n, a), c = vec3(0.); float w = 0., al = tile < .5 ? 0. : tile < 1.5 ? .16 : .49;
  for (int i = 0; i < 40; i++) {
    float u = (float(i) + .5) / 40., p = float(i) * 2.3999632, z = tile < .5 ? sqrt(1. - u) : sqrt((1. - u) / (1. + (al * al - 1.) * u)), s = sqrt(1. - z * z); vec3 h = a * cos(p) * s + b * sin(p) * s + n * z;
    if (tile > .5) h = reflect(-n, h); float q = tile < .5 ? 1. : max(0., dot(h, n)); c += textureLod(t, sky(h), tile < .5 ? 4.6 : tile < 1.5 ? 3.2 : 4.4).rgb * q; w += q; }
  gl_FragColor = vec4(c / w, 1.); }`, { t: { value: around.texture } });
const ROOM_GLSL = SKY + `uniform sampler2D uRoom, uSoft; uniform mat3 uLook; uniform float uGain, uTorchOn, uBeam;
${SOFT_GLSL}vec3 roomDiffuse(vec3 n) { return softAt(fold(uLook * n), 0.) * uGain; }
vec3 roomShine(vec3 v, vec3 n, float r) {
  vec3 d = uLook * mix(reflect(-v, n), n, r * r * .6); vec2 p = fold(d);
  if (r > .4) return mix(softAt(p, 1.), softAt(p, 2.), smoothstep(.4, .72, r)) * uGain;
  return mix(textureLod(uRoom, sky(normalize(d)), max(0., 7.2 + 1.7 * log2(max(r, .04)))).rgb, softAt(p, 1.), smoothstep(.24, .4, r)) * uGain; }
`;
const rooms = {};
export function setRoom(name, gain = 1, tint, turn = 0) {
  if (!rooms[name]) return; fill.uniforms.t.value = rooms[name]; fill.uniforms.g.value.setRGB(1, 1, 1).multiplyScalar(gain); if (tint) fill.uniforms.g.value.multiply(tint); fill.uniforms.turn.value = turn; run(fill, around); run(soften, soft);
}
// Paints what the camera sees now into the picture of the room. cam: see view.js; turn: how the picture is turned.
let pasteAt = 0; const aimed = new THREE.Matrix4();
export function seeRoom(videoTexture, cam, turn, now) {
  if (now - pasteAt < 130) return; pasteAt = now; const u = paste.uniforms, f = .5 / cam.half; u.t.value = videoTexture; u.m.value.set(...turn); u.look.value.setFromMatrix4(aimed.makeRotationFromQuaternion(cam.q)); u.f.value.set(f, f * cam.w / cam.h); run(paste, around); run(soften, soft);
}

// How bright the camera picture is, and its colour cast. `level` is 1 for a normally lit room.
export const room = { level: 1, tint: new THREE.Color(1, 1, 1), known: false, mean: .2, dim: 1 };      // dim: 1 with the lights on, less when they have gone out
const goal = { level: 1, tint: new THREE.Color(1, 1, 1) };
export function roomLight(r, g, b) {
  const l = r * .2126 + g * .7152 + b * .0722 + 1e-4; room.mean = l; goal.level = Math.min(1.35, .3 + Math.sqrt(l) * 1.75); goal.tint.setRGB(.45 + r / l * .55, .45 + g / l * .55, .45 + b / l * .55);
  if (!room.known) { room.known = true; room.level = goal.level; room.tint.copy(goal.tint); setRoom('plain', room.mean * 1.15, room.tint); }
}
export function stepRoom(dt) { const k = 1 - Math.exp(-dt * 3); room.level += (goal.level - room.level) * k; room.tint.lerp(goal.tint, k); }

// ---- pictures and models
const file = name => new URL('art/' + name, document.baseURI).href;
const unzip = async name => { const r = await fetch(file(name)); if (!r.ok) throw new Error(name + ' ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
const blank = ({ color = false, flip = true, repeat = false } = {}) => { const t = new THREE.Texture(); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = flip; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
async function upload(t, src) { const img = new Image(); img.src = src; await img.decode(); t.image = img; t.needsUpdate = true; renderer.initTexture(t); t.image = { width: img.width, height: img.height }; img.src = 'data:,'; return t; }      // it is on the graphics chip now; the copy here would only fill the phone's memory
export const picture = (name, how) => upload(blank(how), file(name + '.webp'));
// One that isn't always needed: put() brings it to the graphics chip and away() takes it off again. Only its file stays in memory, which is small.
export async function loose(name, how) {
  const t = blank(how), r = await fetch(file(name + '.webp')); if (!r.ok) throw new Error(name + ' ' + r.status); const src = URL.createObjectURL(await r.blob()); let here = null;
  const off = () => { t.dispose(); t.version = 0; };      // at version 0 nobody tries to bring a picture over that isn't here
  t.put = () => here ??= upload(t, src).then(() => { if (!here) off(); }, e => { here = null; throw e; }); t.away = () => { if (here) { here = null; off(); } }; return t;
}
// Pictures only some levels need, a set for each kind of enemy. need() brings the sets of a level over, and the others make room for them.
const sets = {};
export const pictureOf = (set, name, how) => loose(name, how).then(t => { (sets[set] ??= []).push(t); return t; });
export function need(names) { for (const [k, l] of Object.entries(sets)) if (!names.includes(k)) for (const t of l) t.away(); return Promise.all(names.flatMap(k => sets[k] ?? []).map(t => t.put())); }
export async function loadRooms() {
  const b = await unzip('rooms.bin'), n = 256 * 128 * 4; ['studio', 'plain'].forEach((k, i) => { const t = new THREE.DataTexture(new Uint16Array(b, i * n * 2, n), 256, 128, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; rooms[k] = t; });
}
// A packed model: see art-source/export.py and lighter.mjs. Returns { info, parts: { name: geometry } }. Some have a second, much coarser
// list of triangles behind the first one, for shadows: `low` says where it is.
export async function model(name) {
  const b = await unzip(name), hl = new DataView(b).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), base = 4 + hl, parts = {};
  for (const m of info.meshes) {
    const g = new THREE.BufferGeometry(), n = m.nv, arr = (T, k) => new T(b, base + m.at[k][0], m.at[k][1]);
    const place = (k, lo, hi) => { const q = arr(Uint16Array, k), p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = lo[i % 3] + q[i] / 65535 * (hi[i % 3] - lo[i % 3]); return new THREE.BufferAttribute(p, 3); };
    const four = (T, k, w) => { const q = arr(T, k), p = new T(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) p[i * 4 + j] = q[i * w + j]; return new THREE.BufferAttribute(p, 4, true); };
    g.setAttribute('position', place('p', m.lo, m.hi)); g.setAttribute('normal', four(Int8Array, 'n', 3)); g.setAttribute('uv', new THREE.BufferAttribute(arr(Uint16Array, 'uv').slice(), 2, true));
    if (m.at.ao) g.setAttribute('shade', four(Uint8Array, 'ao', 2));
    if (m.at.bi) { g.setAttribute('bones', new THREE.BufferAttribute(arr(Uint8Array, 'bi').slice(), 4)); g.setAttribute('shares', new THREE.BufferAttribute(arr(Uint8Array, 'bw').slice(), 4, true)); }
    if (m.at.mp) { g.setAttribute('position2', place('mp', m.mlo, m.mhi)); g.setAttribute('normal2', four(Int8Array, 'mn', 3)); }
    g.setIndex(new THREE.BufferAttribute(arr(n < 65536 ? Uint16Array : Uint32Array, 'i').slice(), 1)); if (m.ns) { g.setDrawRange(0, m.ni); g.userData.low = [m.ni, m.ns]; } parts[m.name] = g;
    if (m.at.f) { const far = g.userData.far = new THREE.BufferGeometry(); for (const k in g.attributes) far.setAttribute(k, g.attributes[k]); far.setIndex(new THREE.BufferAttribute(arr(Uint16Array, 'f').slice(), 1)); }      // the same points with far fewer triangles, for further away: further.mjs
  }
  return { info, parts, list: (T, [at, n]) => new T(b, base + at, n) };
}

// ---- drawing through the gun's own lens, squeezed into the front of the depth range so the room never cuts into the gun
export const gunView = { uGunLens: { value: gunLens.projectionMatrix } };
export const NEAR_GLSL = 'uniform mat4 uGunLens; vec4 throughGunLens(vec4 p) { vec4 q = uGunLens * p; q.z = q.z * .04 - q.w * .96; return q; }\n';

const NOISE = `float h3(vec3 p) { p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1., 0., 0.)), f.x), mix(h3(i + vec3(0., 1., 0.)), h3(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(h3(i + vec3(0., 0., 1.)), h3(i + vec3(1., 0., 1.)), f.x), mix(h3(i + vec3(0., 1., 1.)), h3(i + 1.), f.x), f.y), f.z); }\n`;

// three works out every light for every point, also those that are off, like the flash of a shot nearly all the time. Here they cost nothing then.
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(/getPointLightInfo\([\s\S]*?RE_Direct\([^;]*;/, x => 'if ( pointLight.color != vec3( 0.0 ) ) { ' + x + ' }').replace(/getDirectionalLightInfo\([\s\S]*?RE_Direct\([^;]*;/, x => 'if ( directionalLight.color != vec3( 0.0 ) ) { ' + x + ' }');

// Painted material: colour, a picture with shade/roughness/metal in its three channels, and bumps, lit by the room.
// `skin`: moves with bones, three rows for each in uBones, and its bump picture holds roughness in its third channel. `nearby`: part of the gun. `shade`: has contact shadows from the hands. `bend`: moves between two hand poses. `cloth`: soft edge light.
// `heat`: burnt, with glowing edges; 'many' when each copy of a mesh has its own, below 0 for not burnt at all. Below -1.5 it is a friend:
// light grey instead of olive, and blue where the others are orange.
export function painted({ base = null, orm = null, normal = null }, { nearby = false, shade = null, bend = null, cloth = 0, heat = null, look = null, skin = null, bumps = 1, ...more } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: base, roughnessMap: orm, metalnessMap: orm, aoMap: orm, normalMap: normal, roughness: 1, metalness: 1, ...more }); m.normalScale.setScalar(bumps);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, light, nearby ? gunView : {}, shade ? { uShade: shade } : {}, bend ? { uBend: bend } : {}, heat && heat !== 'many' ? { uHeat: heat } : {}, skin, look?.uniforms);
    s.vertexShader = (nearby ? '' : 'uniform sampler2D uSoft; uniform mat3 uLook; uniform float uGain; varying vec4 vBehind;\n' + SOFT_GLSL) + (skin ? `attribute vec4 bones, shares; uniform vec4 uBones[${skin.uBones.value.length / 4}];\n` : '') + (look ? 'varying vec3 vWall;\n' + (look.vertex ?? '') : '') + (nearby ? NEAR_GLSL : '') + (shade ? 'attribute vec4 shade; varying vec2 vShade;\n' : '') + (bend ? 'attribute vec3 position2, normal2; uniform float uBend;\n' : '') + (heat ? 'varying vec3 vSpot;\n' : '') + (heat === 'many' ? 'attribute float heat; varying float vHeat;\n' : '') + s.vertexShader
      .replace('#include <beginnormal_vertex>', bend ? 'vec3 objectNormal = normalize(mix(normal, normal2, uBend));' : skin ? 'ivec4 bone = ivec4(bones + .5) * 3; vec4 r0 = uBones[bone.x] * shares.x + uBones[bone.y] * shares.y + uBones[bone.z] * shares.z + uBones[bone.w] * shares.w, r1 = uBones[bone.x + 1] * shares.x + uBones[bone.y + 1] * shares.y + uBones[bone.z + 1] * shares.z + uBones[bone.w + 1] * shares.w, r2 = uBones[bone.x + 2] * shares.x + uBones[bone.y + 2] * shares.y + uBones[bone.z + 2] * shares.z + uBones[bone.w + 2] * shares.w; vec4 rest = vec4(position, 1.); vec3 faces = normal; ' + (look?.form ?? '') + 'vec3 objectNormal = vec3(dot(r0.xyz, faces), dot(r1.xyz, faces), dot(r2.xyz, faces));' : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', (bend ? 'vec3 transformed = mix(position, position2, uBend);' : skin ? 'vec3 transformed = vec3(dot(r0, rest), dot(r1, rest), dot(r2, rest));' : '#include <begin_vertex>') + (shade ? '\nvShade = shade.xy;' : '') + (heat ? '\nvSpot = position;' : '') + (heat === 'many' ? '\nvHeat = heat;' : '') + (look ? '\nvWall = ' + (look.at ?? 'position') + ';' : ''))
      .replace('#include <project_vertex>', nearby ? 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.); gl_Position = throughGunLens(mvPosition);' : '#include <project_vertex>\nvBehind = vec4(softAt(fold(uLook * mvPosition.xyz), 0.) * uGain, .3 * smoothstep(5., 32., length(mvPosition.xyz))); ' + (look?.late ?? ''));
    s.fragmentShader = (nearby ? '' : 'varying vec4 vBehind;\n') + (look ? look.pars + '\n' : '') + (shade ? 'varying vec2 vShade; uniform vec2 uShade;\n' : '') + (heat ? 'varying vec3 vSpot; ' + (heat === 'many' ? 'varying float vHeat;\n#define uHeat vHeat\n' : 'uniform float uHeat;\n') + NOISE : '') + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', skin ? 'float roughnessFactor = texture2D(normalMap, vNormalMapUv).b;' : '#include <roughnessmap_fragment>').replace('#include <normal_fragment_maps>', skin ? 'vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale; normal = normalize(tbn * mapN); { vec3 to = normalize(vViewPosition); normal = normalize(normal + to * max(0., .06 - dot(normal, to))); }      /* what can be seen never faces away, also where a coarse shape says so */' : '#include <normal_fragment_maps>')
      .replace('#include <map_fragment>', '#include <map_fragment>' + (heat === 'many' ? '\nif (vHeat < -1.5) { float l = dot(diffuseColor.rgb, vec3(.3, .5, .2)), hue = diffuseColor.r - diffuseColor.b; diffuseColor.rgb = mix(vec3(min(.62, .05 + l * 3.2)), vec3(.02, .30, .62), smoothstep(.10, .26, hue)); }' : '') + (look ? look.code : '')).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (look?.matter ?? '')).replace('#include <envmap_physical_pars_fragment>', ROOM_GLSL)
      .replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <lights_fragment_maps>', 'iblIrradiance += PI * roomDiffuse(geometryNormal); radiance += roomShine(geometryViewDir, geometryNormal, material.roughness);' + (nearby ? '' : ' if (uTorchOn > 0.) { float m = 1. - (1. + normalize(geometryPosition).z) * uBeam, d = dot(geometryPosition, geometryPosition); vec3 beam = vec3(1., .95, .86) * uTorchOn * (smoothstep(.915, .985, m) * .75 + smoothstep(.975, .998, m) * .7) / (.55 + d * .011); float f = max(0., dot(geometryNormal, geometryViewDir)); irradiance += PI * beam * f; radiance += beam * pow(f, 24.) * 3.; }'))
      .replace('#include <opaque_fragment>', (nearby ? '' : 'outgoingLight = mix(outgoingLight, vBehind.rgb, vBehind.a);      /* further away: less contrast */') + (look?.end ?? '') + '\n#include <opaque_fragment>' + (nearby ? '\ngl_FragColor.a = 0.;' : ''))      // the last pass has to know what is the gun (film.js)

      .replace('#include <aomap_fragment>', `${orm || shade ? `float occ = ${orm ? 'texture2D(aoMap, vAoMapUv).r' : '1.'}; ${shade ? 'float touch = mix(1., vShade.x, uShade.x) * mix(1., vShade.y, uShade.y); occ *= touch;' : ''}
        float nv = saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= saturate(pow(nv + occ, exp2(-16. * material.roughness - 1.)) - 1. + occ) * mix(.55, 1., occ);
        reflectedLight.directDiffuse *= mix(1., occ, .55); reflectedLight.directSpecular *= mix(.25, 1., occ);` : 'float occ = 1., nv = saturate(dot(geometryNormal, geometryViewDir));'}
        ${cloth ? `reflectedLight.indirectDiffuse += roomDiffuse(normalize(geometryNormal + geometryViewDir * .2)) * material.diffuseColor * pow(1. - nv, 2.5) * ${cloth.toFixed(2)} * occ;` : ''}
        ${heat ? `if (uHeat > -.5) { float cr = n3(vSpot * 16.) * .6 + n3(vSpot * 41.) * .4, tear = exp(-pow((length(vSpot.xz) - .27) / .17, 2.)), ember = smoothstep(.62, .2, cr + (1. - uHeat) * .75 - tear * .34) * min(1., uHeat * 1.6); reflectedLight.indirectDiffuse *= mix(1., .16 + .5 * cr, min(1., .35 + uHeat)); reflectedLight.directDiffuse *= mix(1., .2 + .5 * cr, min(1., .35 + uHeat)); totalEmissiveRadiance += vec3(5.5, 1.0, .09) * ember * ember; }` : ''}`);
  };
  m.customProgramCacheKey = () => [!!orm, nearby, !!shade, !!bend, cloth, heat === 'many' ? 2 : !!heat, look ? look.id ?? 1 : 0, skin?.uBones.value.length].join(); return m;
}
// Lit parts of many at once, each in its own colour, which is its instanceColor.
export const HOT = { vertexShader: 'varying vec3 vN, vP, vC; void main() { vC = instanceColor; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 vN, vP, vC; void main() { float f = max(0., dot(normalize(vN), normalize(-vP))); gl_FragColor = vec4(vC * (.35 + .9 * f * f), 1.); }' };
// Shadow shape for the hand that changes pose.
export function bendingShadow(bend) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking }); m.onBeforeCompile = s => { s.uniforms.uBend = bend; s.vertexShader = 'attribute vec3 position2; uniform float uBend;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = mix(position, position2, uBend);'); }; return m;
}
export { ROOM_GLSL };
