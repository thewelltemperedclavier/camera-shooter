// Adds a second, much coarser list of triangles to the models of the dead, for those further away: the same points, fewer of them used.
// On a phone half of the work for somebody far off is the edges of triangles only a few dots large.
//   npm i meshoptimizer; node art-source/further.mjs <folder with the models> art zombies=.28 warden=.36 …      how much of its triangles the body keeps. Head and hands keep more: KEEP
// Writes art/<name>-2.bin and says how far the surface moved (millimetres).
import fs from 'fs'; import zlib from 'zlib'; import { pathToFileURL } from 'url';
const lib = process.env.MESHOPT ?? 'meshoptimizer', from = name => import(process.env.MESHOPT ? pathToFileURL(`${lib}/${name}.js`).href : `${lib}/${name.replace('meshopt_', '')}`);
const { MeshoptSimplifier: S } = await from('meshopt_simplifier'), { MeshoptEncoder: E } = await from('meshopt_encoder'); await S.ready; await E.ready; const [src, dst, ...names] = process.argv.slice(2), KEEP = [.42, .42], CARE = [[.05, .05, .05, 1, 1], [.03, .03, .03, .5, .5], [.07, .07, .07, .8, .8]];      // CARE: how closely it keeps the way it faces and the picture on it, next to where it is
for (const q of names) {
  const [name, most] = q.split('='), b = zlib.gunzipSync(fs.readFileSync(`${src}/${name}.bin`)), hl = b.readUInt32LE(0), info = JSON.parse(b.subarray(4, 4 + hl)), data = b.subarray(4 + hl), buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.length), chunks = [Buffer.from(data)]; let end = data.length; const said = [];
  const put = a => { const c = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = Buffer.alloc(-end & 3); chunks.push(pad, c); const at = end + pad.length; end = at + c.length; return [at, a.length]; };
  for (const m of info.meshes) {
    if (!m.at.bi) continue; const n = m.nv, T = { p: Uint16Array, n: Int8Array, uv: Uint16Array }, A = Object.fromEntries(Object.keys(T).map(k => [k, new T[k](buf, m.at[k][0], m.at[k][1])])), P = Float32Array.from(A.p, (v, i) => m.lo[i % 3] + v / 65535 * (m.hi[i % 3] - m.lo[i % 3]));
    const full = Uint32Array.from(new (n < 65536 ? Uint16Array : Uint32Array)(buf, m.at.i[0], m.ni ?? m.at.i[1])), at = new Float32Array(n * 5); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) at[i * 5 + c] = A.n[i * 3 + c] / 127; for (let c = 0; c < 2; c++) at[i * 5 + 3 + c] = A.uv[i * 2 + c] / 65535; }
    // The head and the hands are worked on by themselves, or they would be the first to go: everything about them is small. Where two parts meet nothing moves.
    const bi = new Uint8Array(buf, m.at.bi[0], m.at.bi[1]), bw = new Uint8Array(buf, m.at.bw[0], m.at.bw[1]), part = v => { let k = 0; for (let c = 1; c < 4; c++) if (bw[v * 4 + c] > bw[v * 4 + k]) k = c; const b = info.bones[bi[v * 4 + k]]; return /head|jaw|helmet|visor/.test(b) ? 0 : /hand|finger|fore/.test(b) ? 1 : 2; }, lists = [[], [], []]; for (let t = 0; t < full.length; t += 3) lists[Math.min(part(full[t]), part(full[t + 1]), part(full[t + 2]))].push(full[t], full[t + 1], full[t + 2]);
    const few = []; let off = 0; lists.forEach((l, k) => { if (!l.length) return; const [q, e] = S.simplifyWithAttributes(Uint32Array.from(l), P, 3, at, 5, CARE[k], null, Math.round(l.length / 3 * (k < 2 ? KEEP[k] : +most)) * 3, .05, ['LockBorder', 'ErrorAbsolute']); said.push(['head', 'hands', 'rest'][k] + ' ' + l.length / 3 + ' > ' + q.length / 3 + ' (' + (e * 1000).toFixed(1) + ')'); few.push(...q); });
     m.at.f = put(Uint16Array.from(few)); said.push(`${m.name}: ${full.length / 3} and ${few.length / 3};`);
  }
  let head = Buffer.from(JSON.stringify(info)); head = Buffer.concat([head, Buffer.alloc(-head.length & 3, ' ')]); const len = Buffer.alloc(4); len.writeUInt32LE(head.length); const out = zlib.gzipSync(Buffer.concat([len, head, ...chunks]), { level: 9 }); fs.writeFileSync(`${dst}/${name}-2.bin`, out);
  console.log(name, said.join(', '), `; file ${Math.round(fs.statSync(`${src}/${name}.bin`).size / 1000)} KB, now ${Math.round(out.length / 1000)} KB`);
}
