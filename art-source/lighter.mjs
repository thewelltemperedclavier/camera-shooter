// Makes the packed models lighter for the phone: takes away every triangle nobody can see is gone, and adds a second, much coarser list of
// triangles that the gun's shadow is made with. Nothing else about a model changes. Run it on what export.py and the others have written:
//   npm i meshoptimizer; node art-source/lighter.mjs <folder with the full models> art gun shotgun …
// Writes art/<name>-2.bin. SEEN: how far a surface may move, in the model's own units (a gun: 1 is 9 cm;
// machines: the game's metres, or real ones), how closely the way it faces is kept, and how large a dot of its picture is next to all of it. At 60 a bevel here and there goes, at 200 nothing at all can be seen.
import fs from 'fs'; import zlib from 'zlib'; import { pathToFileURL } from 'url';
const lib = process.env.MESHOPT ?? 'meshoptimizer', from = name => import(process.env.MESHOPT ? pathToFileURL(`${lib}/${name}.js`).href : `${lib}/${name.replace('meshopt_', '')}`);
const { MeshoptSimplifier: S } = await from('meshopt_simplifier'), { MeshoptEncoder: E } = await from('meshopt_encoder'); await S.ready; await E.ready;
const SEEN = { gun: [.002, 200], drone: [.002, 60], foes: [.002, 60], machines: [.003, 20, .002] }, SHADOW = .03, [src, dst, ...names] = process.argv.slice(2);

for (const name of names) {
  const b = zlib.gunzipSync(fs.readFileSync(`${src}/${name}.bin`)), hl = b.readUInt32LE(0), info = JSON.parse(b.subarray(4, 4 + hl)), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), base = 4 + hl, isGun = info.sight !== undefined, [e, faces, dot = .0007] = SEEN[name] ?? SEEN.gun, chunks = []; let end = 0, was = 0, now = 0, low = 0;
  const put = a => { const c = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = Buffer.alloc(-c.length & 3), at = end; chunks.push(c, pad); end += c.length + pad.length; return [at, a.length]; };
  for (const m of info.meshes) {
    const n = m.nv, T = { p: Uint16Array, n: Int8Array, uv: Uint16Array, ao: Uint8Array, mp: Uint16Array, mn: Int8Array, bi: Uint8Array, bw: Uint8Array }, A = Object.fromEntries(Object.keys(m.at).filter(k => k !== 'i').map(k => [k, new T[k](buf, base + m.at[k][0], m.at[k][1])])), wide = k => A[k].length / n;
    const real = (q, lo, hi) => Float32Array.from(q, (v, i) => lo[i % 3] + v / 65535 * (hi[i % 3] - lo[i % 3])), P = real(A.p, m.lo, m.hi), size = Math.max(...m.hi.map((h, i) => h - m.lo[i])), full = Uint32Array.from(new (n < 65536 ? Uint16Array : Uint32Array)(buf, base + m.at.i[0], m.at.i[1]));
    // what else has to stay where it is, and how much it counts: the way the surface faces, the picture on it (one dot of it), the contact shadows, and the other pose of a hand
    const more = [[A.n, 3, 1 / 127, faces * e / size], [A.uv, 2, 1 / 65535, e / size / dot]]; if (A.ao) more.push([A.ao, 2, 1 / 255, 4 * e / size]); if (A.mp) more.push([real(A.mp, m.mlo, m.mhi), 3, 1, 1 / size], [A.mn, 3, 1 / 127, faces * e / size]);
    const k = more.reduce((s, q) => s + q[1], 0), at = new Float32Array(n * k), weights = more.flatMap(q => Array(q[1]).fill(q[3])); for (let i = 0; i < n; i++) { let j = 0; for (const [a, w, scale] of more) for (let c = 0; c < w; c++) at[i * k + j++] = a[i * w + c] * scale; }
    let main = full, shadow = new Uint32Array(0); if (full.length > 1800) [main] = S.simplifyWithAttributes(full, P, 3, at, k, weights, null, 0, e, ['ErrorAbsolute']);
    if (isGun && m.tex) { const pose = A.mp ? real(A.mp, m.mlo, m.mhi) : null; [shadow] = pose ? S.simplifyWithAttributes(main, P, 3, pose, 3, [1 / size, 1 / size, 1 / size], null, 0, SHADOW, ['ErrorAbsolute', 'Prune']) : S.simplify(main, P, 3, 0, SHADOW, ['ErrorAbsolute', 'Prune']); E.reorderMesh(shadow.slice(), true, false); }
    // in the order the graphics chip likes, and only the points that are still used
    main = main.slice(); const [order, kept] = E.reorderMesh(main, true, false); shadow = shadow.map(i => order[i]); was += full.length / 3; now += main.length / 3; low += shadow.length / 3;
    for (const key of Object.keys(A)) { const w = wide(key), out = new T[key](kept * w); for (let i = 0; i < n; i++) if (order[i] !== 0xffffffff) for (let c = 0; c < w; c++) out[order[i] * w + c] = A[key][i * w + c]; m.at[key] = put(out); }
    const both = new (kept < 65536 ? Uint16Array : Uint32Array)(main.length + shadow.length); both.set(main); both.set(shadow, main.length); m.at.i = put(both); m.nv = kept; m.ni = main.length; if (shadow.length) m.ns = shadow.length;
  }
  let head = Buffer.from(JSON.stringify(info)); head = Buffer.concat([head, Buffer.alloc(-head.length & 3, ' ')]); const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
  const out = zlib.gzipSync(Buffer.concat([len, head, ...chunks]), { level: 9 }), old = fs.statSync(`${src}/${name}.bin`).size; fs.writeFileSync(`${dst}/${name}-2.bin`, out);
  console.log(name.padEnd(9), `${(was / 1000).toFixed(1)}k triangles, now ${(now / 1000).toFixed(1)}k and ${(low / 1000).toFixed(1)}k for the shadow; file ${Math.round(old / 1000)} KB, now ${Math.round(out.length / 1000)} KB`);
}
