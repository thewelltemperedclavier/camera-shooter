// Runs in the background: works out from a small copy of the camera picture how far away everything in it is, and puts that
// together, look by look, into one map of the whole room round the player. Distances here are in metres.
importScripts('engine.js?v=10');

const W = 350, H = 196, CW = 200, CH = 112;                 // dots of the copy, and the coarser dots the model answers with
const MW = 2048, MH = 1024, GW = 512, GH = 256;             // the map: once round and from straight down to straight up. The game's own rules use the smaller one
let model = null;

// ---- the map. Kept as one over the distance, with the way each surface faces.
const near = new Float32Array(MW * MH), face = new Int16Array(MW * MH * 3), sure = new Uint8Array(MW * MH), grid = new Float32Array(GW * GH * 4), seen = new Uint8Array(GW * GH);
const lonS = new Float32Array(MW), lonC = new Float32Array(MW), latS = new Float32Array(MH), latC = new Float32Array(MH);
for (let x = 0; x < MW; x++) { const a = ((x + .5) / MW - .5) * 2 * Math.PI; lonS[x] = Math.sin(a); lonC[x] = Math.cos(a); }
for (let y = 0; y < MH; y++) { const e = ((y + .5) / MH - .5) * Math.PI; latS[y] = Math.sin(e); latC[y] = Math.cos(e); }
// Where nothing has been seen yet: a plain room, 7 by 7 metres, with the phone 1.4 m above the floor.
function blank() {
  sure.fill(0); for (let y = 0, i = 0; y < MH; y++) for (let x = 0; x < MW; x++, i++) {
    const X = lonS[x] * latC[y], Y = latS[y], Z = -lonC[x] * latC[y], a = Math.abs(X) / 3.5, b = Math.abs(Z) / 3.5, c = Y < 0 ? -Y / 1.4 : Y / 1.3, m = Math.max(a, b, c); near[i] = m;
    face[i * 3] = m === a ? -Math.sign(X) * 32767 : 0; face[i * 3 + 1] = m === c && m !== a ? -Math.sign(Y) * 32767 : 0; face[i * 3 + 2] = m === b && m !== a && m !== c ? -Math.sign(Z) * 32767 : 0; }
}

// ---- one look
const input = new Float32Array(W * H * 3), tone = new Float32Array(CW * CH * 3);
// What the model says is a little rough. Every dot is replaced by the flat surface that fits the dots of about the same distance round
// it, which also tells which way the surface faces. One over the depth is a straight slope across the picture on any flat surface.
const depth = new Float32Array(CW * CH), flat = new Float32Array(CW * CH), nx = new Float32Array(CW * CH), ny = new Float32Array(CW * CH), nz = new Float32Array(CW * CH);
function smooth(sx, sy) {      // sx, sy: how far to the side and up one dot reaches at 1 m
  for (let y = 0, i = 0; y < CH; y++) for (let x = 0; x < CW; x++, i++) {
    const v = depth[i], cut = 1 / (v * .07 + .006); let w0 = 0, wx = 0, wy = 0, wv = 0, xx = 0, xy = 0, yy = 0, xv = 0, yv = 0;
    for (let j = -8; j <= 8; j += 2) { const yy_ = y + j; if (yy_ < 1 || yy_ > CH - 2) continue; for (let k = -8; k <= 8; k += 2) {
      const xx_ = x + k; if (xx_ < 1 || xx_ > CW - 2) continue; const u = depth[yy_ * CW + xx_], e = (u - v) * cut, w = 1 / (1 + e * e * e * e) / (1 + (j * j + k * k) * .02); w0 += w; wx += w * k; wy += w * j; wv += w * u; xx += w * k * k; xy += w * k * j; yy += w * j * j; xv += w * k * u; yv += w * j * u; } }
    const mx = wx / w0, my = wy / w0, mv = wv / w0, a = xx / w0 - mx * mx + .4, b = xy / w0 - mx * my, c = yy / w0 - my * my + .4, d = xv / w0 - mx * mv, e = yv / w0 - my * mv, q = a * c - b * b, gx = (d * c - e * b) / q, gy = (e * a - d * b) / q;
    const f = Math.max(v * .8, Math.min(v * 1.25, mv - gx * mx - gy * my)); flat[i] = f; const X = (x + .5 - CW / 2) * sx, Y = (CH / 2 - y - .5) * sy, A = gx / sx, B = -gy / sy, C = f - A * X - B * Y, l = 1 / Math.hypot(A, B, C); nx[i] = -A * l; ny[i] = -B * l; nz[i] = C * l;
  }
}
// The same at the size of the picture. Where something near stands before something far, the colours of the picture say which dot
// belongs to which, so edges are as sharp as the picture.
const fine = new Float32Array(W * H), from = new Int32Array(W * H);      // from: the coarse dot whose surface each dot belongs to
function sharpen(px) {
  for (let y = 0, o = 0; y < CH; y++) for (let x = 0; x < CW; x++, o += 3) { const i = (Math.floor((y + .5) * H / CH) * W + Math.floor((x + .5) * W / CW)) * 4, l = i - 4, u = i - W * 4; for (let c = 0; c < 3; c++) tone[o + c] = (px[i + c] * 2 + (l >= 0 ? px[l + c] : px[i + c]) + (u >= 0 ? px[u + c] : px[i + c])) / 4; }
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const cx = (x + .5) * CW / W - .5, cy = (y + .5) * CH / H - .5, x0 = Math.max(0, Math.min(CW - 2, Math.floor(cx))), y0 = Math.max(0, Math.min(CH - 2, Math.floor(cy))), at = y0 * CW + x0; let lo = 1e9, hi = 0;
    const X0 = Math.max(0, x0 - 1), X1 = Math.min(CW - 1, x0 + 2), Y0 = Math.max(0, y0 - 1), Y1 = Math.min(CH - 1, y0 + 2); for (let j = Y0; j <= Y1; j++) for (let k = X0, q = j * CW + X0; k <= X1; k++, q++) { const v = flat[q]; if (v < lo) lo = v; if (v > hi) hi = v; }
    if (hi < lo * 1.16) { const fx = Math.max(0, Math.min(1, cx - x0)), fy = Math.max(0, Math.min(1, cy - y0)); fine[i] = (flat[at] * (1 - fx) + flat[at + 1] * fx) * (1 - fy) + (flat[at + CW] * (1 - fx) + flat[at + CW + 1] * fx) * fy; from[i] = at + (fx > .5 ? 1 : 0) + (fy > .5 ? CW : 0); continue; }
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2], mid = Math.sqrt(lo * hi); let wn = 1e-9, wf = 1e-9, sn = 0, sf = 0, bn = 0, bf = 0, qn = at, qf = at;
    for (let j = Math.max(0, y0 - 2), J = Math.min(CH - 1, y0 + 3); j <= J; j++) for (let k = Math.max(0, x0 - 2), K = Math.min(CW - 1, x0 + 3); k <= K; k++) {
      const q = j * CW + k, dr = tone[q * 3] - r, dg = tone[q * 3 + 1] - g, db = tone[q * 3 + 2] - b, e = (dr * dr + dg * dg + db * db) / 700, dx = k - cx, dy = j - cy, w = Math.exp(-e - (dx * dx + dy * dy) * .42) + 1e-7, v = flat[q];
      if (v > mid) { wn += w; sn += w * v; if (w > bn) { bn = w; qn = q; } } else { wf += w; sf += w * v; if (w > bf) { bf = w; qf = q; } } }
    if (wn > wf) { fine[i] = sn / wn; from[i] = qn; } else { fine[i] = sf / wf; from[i] = qf; }
  }
}

// ---- adding a look to the map. m: 3 x 3 numbers that turn directions seen by the camera into directions in the room; half: how far
// to the side it sees at 1 m; tall: the same upwards; people: boxes [left, top, right, bottom] in parts of the picture that hold
// someone. People move, so what was behind them is kept.
const ratios = new Float32Array(4096);
function add(m, half, tall, people) {
  const D = [0, 0, 0], ray = (X, Y) => { for (let i = 0; i < 3; i++) D[i] = m[i * 3] * X + m[i * 3 + 1] * Y - m[i * 3 + 2]; return D; }, mid = Math.atan2(-m[2], m[8]); let lo = 9, hi = -9, bottom = 9, top = -9;
  for (let i = 0; i <= 24; i++) for (const [X, Y] of [[i / 12 - 1, 1], [i / 12 - 1, -1], [1, i / 12 - 1], [-1, i / 12 - 1], [i / 12 - 1, 0]]) { ray(X * half, Y * tall); let a = Math.atan2(D[0], -D[2]) - mid; a = Math.atan2(Math.sin(a), Math.cos(a)); const e = Math.atan2(D[1], Math.hypot(D[0], D[2])); lo = Math.min(lo, a); hi = Math.max(hi, a); bottom = Math.min(bottom, e); top = Math.max(top, e); }
  for (const s of [1, -1]) { const z = m[5] * s, X = m[3] * s / -z, Y = m[4] * s / -z; if (z < 0 && Math.abs(X) < half && Math.abs(Y) < tall) { lo = -Math.PI; hi = Math.PI; if (s > 0) top = Math.PI / 2; else bottom = -Math.PI / 2; } }      // straight up or down is in view
  if (hi - lo > 5.5) { lo = -Math.PI; hi = Math.PI; } const y0 = Math.max(0, Math.floor((bottom / Math.PI + .5) * MH) - 1), y1 = Math.min(MH, Math.ceil((top / Math.PI + .5) * MH) + 1), wide = hi - lo > 6 ? MW : Math.min(MW, Math.ceil((hi - lo) / 2 / Math.PI * MW) + 3), x0 = ((Math.floor(((mid + lo) / 2 / Math.PI + .5) * MW) - 1) % MW + MW) % MW;
  const fx = W / 2 / half, fy = H / 2 / tall, skip = (px, py) => { for (const p of people) if (px > p[0] * W && px < p[2] * W && py > p[1] * H && py < p[3] * H) return true; return false; };
  // The model may judge the whole room a little larger or smaller from one look to the next. The part already known sets that right.
  let n = 0; for (let y = y0 + 3; y < y1 && n < 4096; y += 7) for (let k = 3; k < wide && n < 4096; k += 7) {
    const x = (x0 + k) % MW, i = y * MW + x; if (sure[i] < 90) continue; const X = lonS[x] * latC[y], Y = latS[y], Z = -lonC[x] * latC[y], cz = m[2] * X + m[5] * Y + m[8] * Z; if (cz > -.2) continue; const u = (m[0] * X + m[3] * Y + m[6] * Z) / -cz * fx + W / 2, v = H / 2 - (m[1] * X + m[4] * Y + m[7] * Z) / -cz * fy;
    if (u < 8 || v < 8 || u > W - 8 || v > H - 8 || people.length && skip(u, v)) continue; ratios[n++] = near[i] / (fine[Math.floor(v) * W + Math.floor(u)] * -cz); }
  let scale = 1; if (n > 60) { const s = ratios.subarray(0, n).sort(); scale = Math.max(.6, Math.min(1.6, s[n >> 1])) ** .9; }
  for (let y = y0; y < y1; y++) for (let k = 0; k < wide; k++) {
    const x = (x0 + k) % MW, i = y * MW + x, X = lonS[x] * latC[y], Y = latS[y], Z = -lonC[x] * latC[y], cz = m[2] * X + m[5] * Y + m[8] * Z; if (cz > -.1) continue;
    const u = (m[0] * X + m[3] * Y + m[6] * Z) / -cz * fx + W / 2, v = H / 2 - (m[1] * X + m[4] * Y + m[7] * Z) / -cz * fy, e = Math.min(u, v, W - u, H - v) - 5; if (e <= 0) continue; const held = people.length > 0 && skip(u, v); if (held && sure[i] > 60) continue;
    const a = Math.max(0, Math.min(W - 2, Math.floor(u - .5))), b = Math.max(0, Math.min(H - 2, Math.floor(v - .5))), f = u - .5 - a, g = v - .5 - b, q = b * W + a, now = ((fine[q] * (1 - f) + fine[q + 1] * f) * (1 - g) + (fine[q + W] * (1 - f) + fine[q + W + 1] * f) * g) * -cz * scale, old = near[i];
    const off = Math.abs(now - old) / Math.max(now, old), t = Math.min(1, Math.max(0, (off - .07) / .1)), known = sure[i], w = known ? Math.min(1, e / 26) * (.42 + .58 * t) : 1, c = from[Math.floor(v) * W + Math.floor(u)], j = i * 3; near[i] = old + (now - old) * w;
    const A = nx[c], B = ny[c], C = nz[c], P = m[0] * A + m[1] * B + m[2] * C, Q = m[3] * A + m[4] * B + m[5] * C, R = m[6] * A + m[7] * B + m[8] * C; let p = face[j] * (1 - w) + P * 32767 * w, r = face[j + 1] * (1 - w) + Q * 32767 * w, s = face[j + 2] * (1 - w) + R * 32767 * w; const l = 32767 / (Math.sqrt(p * p + r * r + s * s) || 1);
    face[j] = p * l; face[j + 1] = r * l; face[j + 2] = s * l; sure[i] = held ? 40 : Math.min(255, Math.max(known, e < 12 ? 70 : 120) + 25);
  }
  return { x: x0, y: y0, w: wide, h: y1 - y0, scale, shared: n };
}

// ---- handing it over: the changed part for the graphics chip, as half-size numbers, and the small map for the rules
const F = new Float32Array(1), I = new Uint32Array(F.buffer), halfOf = v => { F[0] = v; const x = I[0], e = (x >>> 23 & 255) - 112, s = x >>> 16 & 0x8000; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | e << 10 | x >>> 13 & 1023; };
const FACE = new Uint16Array(65536); for (let i = -32768; i < 32768; i++) FACE[i + 32768] = halfOf(i / 32767);
function pack({ x, y, w, h }) {
  const out = new Uint16Array(w * h * 4); for (let j = 0, o = 0; j < h; j++) for (let k = 0; k < w; k++, o += 4) { const i = (y + j) * MW + (x + k) % MW, f = i * 3; out[o] = halfOf(near[i]); out[o + 1] = FACE[face[f] + 32768]; out[o + 2] = FACE[face[f + 1] + 32768]; out[o + 3] = FACE[face[f + 2] + 32768]; } return out;
}
const STEP = MW / GW;
function small() {
  for (let y = 0, o = 0; y < GH; y++) for (let x = 0; x < GW; x++, o++) { const i = (y * STEP + STEP / 2) * MW + x * STEP + STEP / 2, f = i * 3; grid[o * 4] = near[i]; grid[o * 4 + 1] = face[f] / 32767; grid[o * 4 + 2] = face[f + 1] / 32767; grid[o * 4 + 3] = face[f + 2] / 32767; seen[o] = sure[i]; }
}

async function look({ pixels: px, m, half, tall, people }) {
  for (let i = 0, o = 0; o < input.length; i += 4) { input[o++] = px[i]; input[o++] = px[i + 1]; input[o++] = px[i + 2]; }
  const t = performance.now(), tensor = new Tensor(input, [1, H, W, 3]), out = await model.run([tensor]); tensor.delete(); const z = out[0].toTypedArray(); for (let i = 0; i < depth.length; i++) depth[i] = 1 / Math.max(.15, Math.min(20, z[i])); out[0].delete();
  for (let x = 0; x < CW; x++) { depth[x] = depth[CW + x]; depth[(CH - 1) * CW + x] = depth[(CH - 2) * CW + x]; } for (let y = 0; y < CH; y++) { depth[y * CW] = depth[y * CW + 1]; depth[y * CW + CW - 1] = depth[y * CW + CW - 2]; }      // the outermost dots are never right
  const t1 = performance.now(); smooth(2 * half / CW, 2 * tall / CH); sharpen(px); const part = add(m, half, tall, people), data = pack(part); small(); return { ...part, data, ms: [t1 - t, performance.now() - t1] };
}
onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'load') { const [file] = await start(.12, ['room.tflite.gz', .88]); model = await compile(file); blank(); postMessage({ type: 'ready' }); }
    if (m.type === 'blank') { blank(); small(); const g = grid.slice(), s = seen.slice(), part = { x: 0, y: 0, w: MW, h: MH }, data = pack(part); postMessage({ type: 'room', ...part, data, grid: g, seen: s, fresh: true }, [g.buffer, s.buffer, data.buffer]); }
    if (m.type === 'look') { const r = await look(m), g = grid.slice(), s = seen.slice(); postMessage({ type: 'room', ...r, grid: g, seen: s, pixels: m.pixels, id: m.id }, [g.buffer, s.buffer, r.data.buffer, m.pixels.buffer]); }
  } catch (e) { postMessage({ type: 'failed', text: String(e?.stack || e) }); }
};
