// Runs in the background: works out from a small copy of the camera picture how far away everything in it is, and puts that
// together, look by look, into one map of the whole room round the player. Distances here are in metres.
// It also tells what things are made of, so that a couch and a wall are hit differently.
importScripts('engine.js?v=22', 'body.js?v=22');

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
  sure.fill(0); close.fill(0); kind.fill(0); seen.fill(0); main = -1; second = 0; fixed = whole = false; steady = 0; last = [-1, 0]; count.fill(0); times.fill(0); ruled.lines = 0; for (let y = 0, i = 0; y < MH; y++) for (let x = 0; x < MW; x++, i++) {
    const X = lonS[x] * latC[y], Y = latS[y], Z = -lonC[x] * latC[y], a = Math.abs(X) / 3.5, b = Math.abs(Z) / 3.5, c = Y < 0 ? -Y / 1.4 : Y / 1.3, m = Math.max(a, b, c); near[i] = m;
    face[i * 3] = m === a ? -Math.sign(X) * 32767 : 0; face[i * 3 + 1] = m === c && m !== a ? -Math.sign(Y) * 32767 : 0; face[i * 3 + 2] = m === b && m !== a && m !== c ? -Math.sign(Z) * 32767 : 0; }
}

// ---- one look
const input = new Float32Array(W * H * 3), tone = new Float32Array(CW * CH * 3);
// What the model says is a little rough. Every dot is replaced by the flat surface that fits the dots of about the same distance round
// it, which also tells which way the surface faces. One over the depth is a straight slope across the picture on any flat surface.
const depth = new Float32Array(CW * CH), flat = new Float32Array(CW * CH), nx = new Float32Array(CW * CH), ny = new Float32Array(CW * CH), nz = new Float32Array(CW * CH);
function smooth(sx, sy, ox, oy) {      // sx, sy: how far to the side and up one dot reaches at 1 m; ox, oy: where the middle of the copy is at 1 m
  for (let y = 0, i = 0; y < CH; y++) for (let x = 0; x < CW; x++, i++) {
    const v = depth[i], cut = 1 / (v * .055 + .005); let w0 = 0, wx = 0, wy = 0, wv = 0, xx = 0, xy = 0, yy = 0, xv = 0, yv = 0;
    for (let j = -6; j <= 6; j += 2) { const yy_ = y + j; if (yy_ < 1 || yy_ > CH - 2) continue; for (let k = -6; k <= 6; k += 2) {
      const xx_ = x + k; if (xx_ < 1 || xx_ > CW - 2) continue; const u = depth[yy_ * CW + xx_], e = (u - v) * cut, w = 1 / (1 + e * e * e * e) / (1 + (j * j + k * k) * .02); w0 += w; wx += w * k; wy += w * j; wv += w * u; xx += w * k * k; xy += w * k * j; yy += w * j * j; xv += w * k * u; yv += w * j * u; } }
    const mx = wx / w0, my = wy / w0, mv = wv / w0, a = xx / w0 - mx * mx + .4, b = xy / w0 - mx * my, c = yy / w0 - my * my + .4, d = xv / w0 - mx * mv, e = yv / w0 - my * mv, q = a * c - b * b, gx = (d * c - e * b) / q, gy = (e * a - d * b) / q;
    const f = Math.max(v * .9, Math.min(v * 1.11, mv - gx * mx - gy * my)); flat[i] = f; const X = (x + .5 - CW / 2) * sx + ox, Y = (CH / 2 - y - .5) * sy + oy, A = gx / sx, B = -gy / sy, C = f - A * X - B * Y, l = 1 / Math.hypot(A, B, C); nx[i] = -A * l; ny[i] = -B * l; nz[i] = C * l;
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

// ---- what in a look isn't part of the room: people, and the player's own legs. Every dot of the copy is 0 for room, 1 for close to somebody,
// 2 for somebody. The room behind them is what was seen there before, or else what lies round them, continued.
const held = new Uint8Array(W * H), rim = new Uint8Array(BODY.w * BODY.h), rimAll = new Uint8Array(BODY.w * BODY.h);
async function holding(px, people, mine, low) {      // people: boxes [left, top, right, bottom] in parts of the copy that hold somebody; mine: the player's own body may be in it; low: see body.js
  held.fill(0); if (!people.length && !mine) return; if (!BODY.ready) try { await BODY.load(); } catch { /* then the boxes have to do */ }
  if (BODY.ready) { await BODY.look(px, W, H, W, low); BODY.spread(BODY.mine, 90, 3, rim); if (people.length) BODY.spread(BODY.anyone, 90, 3, rimAll); if (mine) for (let y = 0, i = 0; y < H; y++) { const r = Math.floor((y + .5) * BODY.h / H) * BODY.w; for (let x = 0; x < W; x++, i++) { const o = r + Math.floor((x + .5) * BODY.w / W); if (rim[o]) held[i] = BODY.mine[o] >= 128 ? 2 : 1; } } }
  for (const p of people) { const exact = BODY.ready && BODY.within(p).someone > .12; for (let y = Math.max(0, Math.floor(p[1] * H)), Y = Math.min(H, Math.ceil(p[3] * H)); y < Y; y++) { const r = Math.floor((y + .5) * BODY.h / H) * BODY.w; for (let x = Math.max(0, Math.floor(p[0] * W)), X = Math.min(W, Math.ceil(p[2] * W)); x < X; x++) { const o = r + Math.floor((x + .5) * BODY.w / W), i = y * W + x; if (!exact) held[i] = 1; else if (rimAll[o]) held[i] = Math.max(held[i], BODY.anyone[o] >= 128 ? 2 : 1); } } }
}
const heldAt = (u, v) => held[Math.floor(v) * W + Math.floor(u)];

// ---- adding a look to the map. m: 3 x 3 numbers that turn directions seen by the camera into directions in the room; half: how far
// to the side it sees at 1 m; tall: the same upwards; ox, oy: where its middle is at 1 m, for a closer look at a part of the picture.
// A closer look (a part of the picture, enlarged) shows single shelves and the edges of a table, but the model takes everything in it to
// be nearer and deeper than it is. What is already known says how the two go together: known = look * scale + shift.
function align(n) {
  trust.fill(1, 0, n); let s = 1, t = 0; for (let k = 0; k < 8; k++) {
    let a = 0, b = 0, c = 0, d = 0, e = 0; for (let i = 0; i < n; i++) { const u = known1[i], g = trust[i]; a += g; b += g * u; c += g * u * u; d += g * known2[i]; e += g * u * known2[i]; } c += a * .0004; e += a * .00024;
    s = Math.max(.25, Math.min(1.1, (a * e - b * d) / (a * c - b * b))); t = (d - s * b) / a; for (let i = 0; i < n; i++) miss[i] = ratios[i] = Math.abs(s * known1[i] + t - known2[i]); const M = ratios.subarray(0, n).sort()[n >> 1] * 2 + 1e-5; for (let i = 0; i < n; i++) trust[i] = 1 / (1 + (miss[i] / M) ** 2); }
  return [s, t];
}
const ratios = new Float32Array(4096), known1 = new Float32Array(4096), known2 = new Float32Array(4096), trust = new Float32Array(4096), miss = new Float32Array(4096), close = new Uint8Array(MW * MH);      // close: places that had a closer look
function covered(m, half, tall, ox, oy, MW, MH) {      // the part of a map that a look shows: [left, top, how wide, bottom]
  const D = [0, 0, 0], ray = (X, Y) => { for (let i = 0; i < 3; i++) D[i] = m[i * 3] * X + m[i * 3 + 1] * Y - m[i * 3 + 2]; return D; }, mid = Math.atan2(-m[2], m[8]); let lo = 9, hi = -9, bottom = 9, top = -9;
  for (let i = 0; i <= 24; i++) for (const [X, Y] of [[i / 12 - 1, 1], [i / 12 - 1, -1], [1, i / 12 - 1], [-1, i / 12 - 1], [i / 12 - 1, 0]]) { ray(X * half + ox, Y * tall + oy); let a = Math.atan2(D[0], -D[2]) - mid; a = Math.atan2(Math.sin(a), Math.cos(a)); const e = Math.atan2(D[1], Math.hypot(D[0], D[2])); lo = Math.min(lo, a); hi = Math.max(hi, a); bottom = Math.min(bottom, e); top = Math.max(top, e); }
  for (const s of [1, -1]) { const z = m[5] * s, X = m[3] * s / -z, Y = m[4] * s / -z; if (z < 0 && Math.abs(X - ox) < half && Math.abs(Y - oy) < tall) { lo = -Math.PI; hi = Math.PI; if (s > 0) top = Math.PI / 2; else bottom = -Math.PI / 2; } }      // straight up or down is in view
  if (hi - lo > 5.5) { lo = -Math.PI; hi = Math.PI; } const y0 = Math.max(0, Math.floor((bottom / Math.PI + .5) * MH) - 1), y1 = Math.min(MH, Math.ceil((top / Math.PI + .5) * MH) + 1), wide = hi - lo > 6 ? MW : Math.min(MW, Math.ceil((hi - lo) / 2 / Math.PI * MW) + 3), x0 = ((Math.floor(((mid + lo) / 2 / Math.PI + .5) * MW) - 1) % MW + MW) % MW; return [x0, y0, wide, y1];
}
// `sure` says how well a place is known: 0 never seen, up to 40 only ever seen with somebody before it, and from 60 on measured.
const HID = 40;
function add(m, half, tall, closer = false, ox = 0, oy = 0) {
  const [x0, y0, wide, y1] = covered(m, half, tall, ox, oy, MW, MH), fx = W / 2 / half, fy = H / 2 / tall;
  // The model may judge the whole room a little larger or smaller from one look to the next. The part already known sets that right.
  let n = 0; const every = closer ? 5 : 7; for (let y = y0 + 3; y < y1 && n < 4096; y += every) for (let k = 3; k < wide && n < 4096; k += every) {
    const x = (x0 + k) % MW, i = y * MW + x; if (sure[i] < 90) continue; const X = lonS[x] * latC[y], Y = latS[y], Z = -lonC[x] * latC[y], cz = m[2] * X + m[5] * Y + m[8] * Z; if (cz > -.2) continue; const u = ((m[0] * X + m[3] * Y + m[6] * Z) / -cz - ox) * fx + W / 2, v = H / 2 - ((m[1] * X + m[4] * Y + m[7] * Z) / -cz - oy) * fy;
    if (u < 8 || v < 8 || u > W - 8 || v > H - 8 || heldAt(u, v)) continue; known1[n] = fine[Math.floor(v) * W + Math.floor(u)]; known2[n] = near[i] / -cz; ratios[n] = known2[n] / known1[n]; n++; }
  let scale = 1, shift = 0; if (closer) { if (n < 150) return null; [scale, shift] = align(n); } else if (n > 60) { const s = ratios.subarray(0, n).sort(); scale = Math.max(.6, Math.min(1.6, s[n >> 1])) ** .9; }
  for (let y = y0; y < y1; y++) for (let k = 0; k < wide; k++) {
    const x = (x0 + k) % MW, i = y * MW + x, X = lonS[x] * latC[y], Y = latS[y], Z = -lonC[x] * latC[y], cz = m[2] * X + m[5] * Y + m[8] * Z; if (cz > -.1) continue;
    const u = ((m[0] * X + m[3] * Y + m[6] * Z) / -cz - ox) * fx + W / 2, v = H / 2 - ((m[1] * X + m[4] * Y + m[7] * Z) / -cz - oy) * fy, e = Math.min(u, v, W - u, H - v) - 5; if (e <= 0) continue; const who = heldAt(u, v); if (who && sure[i] <= HID) { sure[i] = HID; continue; } if (who === 1) continue;
    const a = Math.max(0, Math.min(W - 2, Math.floor(u - .5))), b = Math.max(0, Math.min(H - 2, Math.floor(v - .5))), f = u - .5 - a, g = v - .5 - b, q = b * W + a, now = (((fine[q] * (1 - f) + fine[q + 1] * f) * (1 - g) + (fine[q + W] * (1 - f) + fine[q + W + 1] * f) * g) * scale + shift) * -cz, old = near[i];
    const off = Math.abs(now - old) / Math.max(now, old); if (who) { if (off < .12) sure[i] = HID; continue; }      // what is stored here may be that leg itself, from a look that took it for furniture
    const t = Math.min(1, Math.max(0, (off - .07) / .1)), known = sure[i] > HID ? sure[i] : 0, w = known ? Math.min(1, e / 26) * (closer ? .8 : close[i] ? (off > .16 ? 1 : .12) : .42 + .58 * t) : 1, c = from[Math.floor(v) * W + Math.floor(u)], j = i * 3; near[i] = old + (now - old) * w;
    const A = nx[c], B = ny[c], C = nz[c], P = m[0] * A + m[1] * B + m[2] * C, Q = m[3] * A + m[4] * B + m[5] * C, R = m[6] * A + m[7] * B + m[8] * C; const g1 = face[j] * P + face[j + 1] * Q + face[j + 2] * R > 27000 ? w : w > .4 ? 1 : 0; let p = face[j] * (1 - g1) + P * 32767 * g1, r = face[j + 1] * (1 - g1) + Q * 32767 * g1, s = face[j + 2] * (1 - g1) + R * 32767 * g1; const l = 32767 / (Math.sqrt(p * p + r * r + s * s) || 1);
    face[j] = p * l; face[j + 1] = r * l; face[j + 2] = s * l; sure[i] = Math.min(255, Math.max(known, e < 12 ? 70 : 120) + 25); if (closer && e > 6) close[i] = 1; else if (!closer && w === 1) close[i] = 0;
  }
  return { x: x0, y: y0, w: wide, h: y1 - y0, scale, shared: n };
}

// ---- handing it over: the changed part for the graphics chip, as half-size numbers
const F = new Float32Array(1), I = new Uint32Array(F.buffer), halfOf = v => { F[0] = v; const x = I[0], e = (x >>> 23 & 255) - 112, s = x >>> 16 & 0x8000; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | e << 10 | x >>> 13 & 1023; };
function pack({ x, y, w, h }) {
  const out = new Uint16Array(w * h); for (let j = 0, o = 0; j < h; j++) { const Yc = latC[y + j], Ys = latS[y + j], v = Math.min(GH - 1, y + j >> 2), v2 = Math.max(0, Math.min(GH - 1, v + ((y + j & 3) < 2 ? -1 : 1))) * GW, v1 = v * GW; for (let k = 0; k < w; k++, o++) {
    const X = (x + k) % MW, raw = near[(y + j) * MW + X], u = X >> 2, u2 = u + ((X & 3) < 2 ? -1 : 1) & GW - 1, dx = lonS[X] * Yc, dz = -lonC[X] * Yc, a = v1 + u; let best = .07 * raw, d = raw;
    // the flat surface of the nearest place in the small map, or of one next to it when that fits what was measured here much better
    for (let c = 0; c < 4; c++) { const b = c === 0 ? a : c === 1 ? v1 + u2 : c === 2 ? v2 + u : v2 + u2; if (c && kind[b] === kind[a] && Math.abs(off[b] - off[a]) < off[a] * .02) continue; const K = kind[b] * 3; if (!K) continue; const p = -(WAYS[K] * dx + WAYS[K + 1] * Ys + WAYS[K + 2] * dz) / off[b], e = Math.abs(p - raw) + (c ? raw * .012 : 0); if (e < best) { best = e; d = p; } }
    out[o] = halfOf(d); } } return out;
}
// The way surfaces face, for light: from the small map, a little rounded where two of them meet. As colours, 0 to 255.
function soft({ x, y, w, h }) {
  const out = new Uint8Array(w * h * 4); for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) { const g = (y + j) * GW + (x + i) % GW, v = grid[g * 4], most = v * .1; let X = 0, Y = 0, Z = 0;
    for (let b = Math.max(0, y + j - 2), B = Math.min(GH - 1, y + j + 2); b <= B; b++) for (let a = -2; a <= 2; a++) { const q = (b * GW + (x + i + a + GW & GW - 1)) * 4, d = grid[q] - v; if (d > most || d < -most) continue; X += grid[q + 1]; Y += grid[q + 2]; Z += grid[q + 3]; }
    const l = 127 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1); out[o] = 128 + X * l; out[o + 1] = 128 + Y * l; out[o + 2] = 128 + Z * l; out[o + 3] = 255; } return out;
}

// ---- which way the walls stand. Every level straight line (a ceiling edge, the top of a door, a shelf) lies in a plane with the phone, and
// that plane says which way the line runs. In a room nearly all of them run one of two ways, square to each other, so a count of all lines
// seen so far has one sharp peak. It is right to about half a degree, where the measured surfaces alone are off by five and more.
const grey = new Float32Array(W * H), steep = new Float32Array(W * H), way = new Float32Array(W * H), taken = new Uint8Array(W * H), stack = new Int32Array(W * H), seeds = new Int32Array(W * H), TURNS = 720, count = new Float32Array(TURNS), evened = new Float32Array(TURNS), one = new Float32Array(TURNS), times = new Float32Array(TURNS);
const AROUND = [1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1]; const ruled = { lines: 0 };      // ruled: how much was counted in all
function straight(px, m, half, tall, ox, oy, nx_ = nx, ny_ = ny, nz_ = nz) {
  for (let i = 0, o = 0; i < grey.length; i++, o += 4) grey[i] = px[o] * .3 + px[o + 1] * .59 + px[o + 2] * .11; taken.fill(1); let n = 0; const tiers = [[], [], [], []];
  for (let y = 2; y < H - 2; y++) for (let x = 2, i = y * W + 2; x < W - 2; x++, i++) {
    const a = grey[i - W - 1], b = grey[i - W], c = grey[i - W + 1], d = grey[i - 1], e = grey[i + 1], f = grey[i + W - 1], g = grey[i + W], h = grey[i + W + 1], gx = (c - a + h - f) * 3 + (e - d) * 10, gy = (f - a + h - c) * 3 + (g - b) * 10, s = gx * gx + gy * gy; if (s < 9216) continue;      // less than about 6 steps of grey between neighbours is no edge
    steep[i] = Math.sqrt(s); way[i] = Math.atan2(gx, -gy); taken[i] = 0; tiers[s > 230400 ? 0 : s > 82944 ? 1 : s > 25600 ? 2 : 3].push(i); }
  const fx = 2 * half / W, fy = 2 * tall / H, found = [];
  for (const tier of tiers) for (const seed of tier) {
    if (taken[seed]) continue; let top = 0, S = Math.sin(way[seed]), C = Math.cos(way[seed]), w0 = 0, wx = 0, wy = 0, xx = 0, xy = 0, yy = 0; stack[top++] = seed; taken[seed] = 1;
    for (let k = 0; k < top; k++) { const i = stack[k], x = i % W, y = (i - x) / W, w = steep[i]; w0 += w; wx += w * x; wy += w * y; xx += w * x * x; xy += w * x * y; yy += w * y * y; const l = Math.hypot(S, C), s = S / l, c = C / l; for (const j of AROUND) { const q = i + j; if (taken[q]) continue; const a = Math.sin(way[q]), b = Math.cos(way[q]); if (a * s + b * c < .924) continue; taken[q] = 1; stack[top++] = q; S += a; C += b; } }
    if (top < 16) continue; const mx = wx / w0, my = wy / w0, a = xx / w0 - mx * mx, b = xy / w0 - mx * my, c = yy / w0 - my * my, r = Math.sqrt((a - c) * (a - c) / 4 + b * b), long = Math.sqrt(12 * ((a + c) / 2 + r)), wide = Math.sqrt(12 * Math.max(.05, (a + c) / 2 - r)); if (long < 17 || wide > 2.6 + long * .03) continue;
    if (heldAt(mx + .5, my + .5)) continue; const t = .5 * Math.atan2(2 * b, a - c), ux = Math.cos(t), uy = Math.sin(t);
    const X = (mx + .5) * fx - half + ox, Y = tall - (my + .5) * fy + oy, U = ux * fx, V_ = -uy * fy, px_ = m[0] * X + m[1] * Y - m[2], py_ = m[3] * X + m[4] * Y - m[5], pz_ = m[6] * X + m[7] * Y - m[8], dx = m[0] * U + m[1] * V_, dy = m[3] * U + m[4] * V_, dz = m[6] * U + m[7] * V_;
    let nx = py_ * dz - pz_ * dy, ny = pz_ * dx - px_ * dz, nz = px_ * dy - py_ * dx; const l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l; const flat = Math.hypot(nx, nz); if (Math.abs(ny) < .12 || flat < .15) continue;      // an upright line, or one at the height of the phone, says nothing
    // What it lies on tells whether it is level: a pattern on the wallpaper runs up the wall, and boards or rugs may lie at any angle to the walls.
    let worth = 0; for (const k of [4, -4]) { const u = Math.round((mx - uy * k + .5) * CW / W - .5), v = Math.round((my + ux * k + .5) * CH / H - .5), c = Math.max(0, Math.min(CH - 1, v)) * CW + Math.max(0, Math.min(CW - 1, u)), A = m[0] * nx_[c] + m[1] * ny_[c] + m[2] * nz_[c], B = m[3] * nx_[c] + m[4] * ny_[c] + m[5] * nz_[c], C = m[6] * nx_[c] + m[7] * ny_[c] + m[8] * nz_[c];
      if (Math.abs(B) > .6) { worth = Math.max(worth, B > 0 ? .1 : .4); continue; } const p = B * nz - C * ny, q = C * nx - A * nz, r = A * ny - B * nx, up = Math.abs(q) / (Math.hypot(p, q, r) || 1); if (up < .27) worth = Math.max(worth, 1 - up * 2); }
    if (worth) found.push([Math.atan2(nz, nx), long * flat * worth]); }
  return found;
}
function facing(found) {      // adds the lines of one look to the count. Many of one kind in one look, like the slats of a blind or their shadows, count for less
  one.fill(0); for (const [a, w] of found) { const v = ((-a / Math.PI * 180) % 90 + 90) % 90 * TURNS / 90, i = Math.floor(v), f = v - i; one[i % TURNS] += w * (1 - f); one[(i + 1) % TURNS] += w * f; }
  let near = 0; for (let j = -12; j < 12; j++) near += one[(j + TURNS) % TURNS]; for (let i = 0; i < TURNS; i++) { near += one[(i + 12) % TURNS]; times[i] += Math.min(1, near / 14); const w = one[i] / Math.sqrt(1 + near / 60); count[i] = count[i] * .985 + w; ruled.lines += w; near -= one[(i - 12 + TURNS) % TURNS]; }
  for (let i = 0; i < TURNS; i++) { let s = 0; for (let j = -10; j <= 10; j++) s += count[(i + j + TURNS) % TURNS] * Math.exp(-j * j / 32); evened[i] = s; }
}

// ---- from what was measured to clean surfaces, in the small map. Rooms and furniture are mostly made of level tops and upright fronts
// that stand square to each other, and the phone knows which way is up. Every place takes the flat surface that most places round it
// agree on and that fits its own distance. So tops, fronts and walls come out flat, with a straight edge where they meet.
const G = GW * GH, gx = new Float32Array(G), gy = new Float32Array(G), gz = new Float32Array(G), raw = new Float32Array(G), rawFace = new Float32Array(G * 3), kind = new Uint8Array(G), off = new Float32Array(G), kind2 = new Uint8Array(G), off2 = new Float32Array(G), STEP = MW / GW;
for (let y = 0, i = 0; y < GH; y++) for (let x = 0; x < GW; x++, i++) { const a = ((x + .5) / GW - .5) * 2 * Math.PI, e = ((y + .5) / GH - .5) * Math.PI; gx[i] = Math.sin(a) * Math.cos(e); gy[i] = Math.sin(e); gz[i] = -Math.cos(a) * Math.cos(e); }
// kind: 0 nothing flat, 1 faces up, 2 faces down, 3 to 38 upright, in steps of 10 degrees from the way most of the room faces. WAYS: that way.
// off: how far the surface, made endless, passes the phone.
const KINDS = 39, WAYS = new Float32Array(KINDS * 3), votes = new Float32Array(KINDS), sums = new Float32Array(KINDS), met = new Uint8Array(KINDS), turns = new Float32Array(45), spread = new Float32Array(45); let main = -1;
const NEXT = []; for (const r of [1, 2]) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + (r - 1) * .39; NEXT.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]); }
const lies = (k, o) => -(WAYS[k * 3] * gx[o] + WAYS[k * 3 + 1] * gy[o] + WAYS[k * 3 + 2] * gz[o]);      // times one over `off`: one over how far away that surface is here
// A room is square, but part of it can stand askew: a bay, a couch across a corner. So there is one main way and sometimes a second one.
// Stripes on a rug or a pattern on the wallpaper make lines too, but no surface faces that way: only what both agree on counts.
let second = 0, slot = 0, steady = 0, fixed = false, last = [-1, 0];      // the second way: degrees from the first, 0 for none; which of the 10 degree steps it takes the place of. steady: for how many looks in a row it stayed the same. fixed: the scan is over, and the walls stay as they are unless they were clearly wrong
function square() {
  const was = main, was2 = second, wasSlot = slot;
  turns.fill(0); for (let y = 76; y < 184; y += 2) for (let x = 0; x < GW; x += 2) { const o = y * GW + x; if (seen[o] < 60 || Math.abs(rawFace[o * 3 + 1]) > .35) continue; const h = Math.atan2(rawFace[o * 3], rawFace[o * 3 + 2]) / Math.PI * 90; turns[Math.floor((h % 45 + 45) % 45)]++; }
  let top = 0, to = 0; for (let k = 0; k < 45; k++) { let s = 0, m = 0; for (let j = -4; j <= 4; j++) { const v = turns[(k + j + 45) % 45] * (5 - Math.abs(j)); s += v; m += v * j; } spread[k] = s; if (s > top) { top = s; to = k + .5 + m / s; } }
  const agreed = i => { const k = i / 16 - .5, a = Math.floor(k), f = k - a; return evened[i] * (.05 + (spread[(a + 45) % 45] * (1 - f) + spread[(a + 1) % 45] * f) / (top || 1)); }, peak = (from, gap) => { let most = 0, at = 0; for (let i = 0; i < TURNS; i++) { const d = Math.abs((i - from + TURNS * 1.5) % TURNS - TURNS / 2); if (d < gap) continue; const v = agreed(i); if (v > most) { most = v; at = i; } } let a = 0, b = 0; for (let j = -8; j <= 8; j++) { const v = evened[(at + j + TURNS) % TURNS]; a += v; b += v * j; } return [most, ((at + b / (a || 1)) / 16 + 45) % 45, at]; };
  let sum = 0, other_ = 0; for (let i = 0; i < TURNS; i++) sum += agreed(i); sum /= TURNS; second = 0; const [most, at, i] = ruled.lines > 90 ? peak(0, -1) : [0, 0, 0];
  if (most > sum * 4) { main = at; const [less, other, j] = peak(i, 160); other_ = j; if (times[j] > 1.7 && less / most * spread[Math.floor(other) % 45] / top * Math.min(1, times[j] / times[i]) > .11) { second = ((other - at) * 2 % 90 + 90) % 90; slot = Math.max(1, Math.min(8, Math.round(second / 10))); } }      // the straight lines of the room know best
  else if (main < 0) main = to; else { let d = (to - main) % 45; if (d > 22.5) d -= 45; if (d < -22.5) d += 45; main = (main + d * (Math.abs(d) > 8 ? .5 : .25) + 45) % 45; }
  const d = Math.abs((main - was) * 2 % 90), off_ = was < 0 ? 45 : Math.min(d, 90 - d); steady = ruled.lines > 200 && most > sum * 4 && off_ < 1.2 && !!second === !!was2 ? steady + 1 : 0;
  if (fixed && was >= 0 && (ruled.lines < 200 || off_ < 2.5 && !(second && !was2 && times[other_] > 3.7))) { main = was; second = was2; slot = wasSlot; }
  WAYS[4] = 1; WAYS[7] = -1; for (let k = 0; k < 36; k++) { const a = (main * 2 + (second && k % 9 === slot ? k - slot + second / 10 : k) * 10) / 180 * Math.PI; WAYS[9 + k * 3] = Math.sin(a); WAYS[11 + k * 3] = Math.cos(a); }
}
// Which of the 36 upright ways this one is: the room's own ways reach out 27 degrees, the rest go to the nearest step
function upright(X, Z) {
  let u = Math.atan2(X, Z) / Math.PI * 180 - main * 2; u = (u % 360 + 360) % 360; const q = Math.min(3, Math.floor(u / 90)); u -= q * 90; const a = u, b = 90 - u, c = second ? Math.abs(u - second) : 99;
  return 3 + (c < a && c < b && c < 27 ? q * 9 + slot : a <= b && a < 27 ? q * 9 : b < 27 ? (q * 9 + 9) % 36 : q * 9 + Math.max(1, Math.min(8, Math.round(u / 10))));
}
// The walls: surfaces so large that all of the map together shows them, even where a look got one of their corners wrong. Every upright
// place says for each of the room's own ways how far off a wall through it would be; where many agree there is one.
const FAR = 200, tally = new Float32Array(FAR), planes = [];
function walls() {
  planes.length = 0; for (let d = 0; d < (second ? 8 : 4); d++) {
    const k = 3 + (d & 3) * 9 + (d > 3 ? slot : 0), A = WAYS[k * 3], C = WAYS[k * 3 + 2]; tally.fill(0);
    for (let y = 58; y < 198; y += 2) for (let x = 0; x < GW; x += 2) { const o = y * GW + x; if (seen[o] < 60) continue; const c = rawFace[o * 3] * A + rawFace[o * 3 + 2] * C; if (c < .77) continue; const at = -(A * gx[o] + C * gz[o]); if (at < .14) continue; const b = Math.log(at / raw[o] * 4) * 41, i = Math.floor(b); if (i < 0 || i > FAR - 2) continue; const w = c * c * Math.hypot(gx[o], gz[o]); tally[i] += w * (i + 1 - b); tally[i + 1] += w * (b - i); }
    for (let n = 0; n < 5; n++) { let most = 0, at = 0; for (let i = 2; i < FAR - 2; i++) { const v = tally[i - 2] * .4 + tally[i - 1] * .8 + tally[i] + tally[i + 1] * .8 + tally[i + 2] * .4; if (v > most) { most = v; at = i; } } if (most < 110) break; let a = 0, b = 0; for (let j = -2; j <= 2; j++) { const v = tally[at + j]; a += v; b += v * j; } planes.push({ k, off: Math.exp((at + b / a) / 41) / 4, size: most }); tally.fill(0, Math.max(0, at - 3), at + 4); }
  }
}
function wallAt(o) {      // the wall this place is part of, if any
  const v = raw[o]; let best = .5, found = null; for (const p of planes) { const K = p.k * 3, c = rawFace[o * 3] * WAYS[K] + rawFace[o * 3 + 2] * WAYS[K + 2]; if (c < .6) continue; const at = lies(p.k, o); if (at < .07) continue; const e = Math.abs(at / p.off - v) / v; if (e > .06) continue; const g = c * (1 - e * 7) * (.6 + .4 * p.size / (p.size + 300)); if (g > best) { best = g; found = p; } }
  return found;
}
function clean(x0, w, y0, y1) {
  for (let y = y0; y < y1; y++) for (let k = 0; k < w; k++) { const x = (x0 + k) % GW, o = y * GW + x, i = (y * STEP + STEP / 2) * MW + x * STEP + STEP / 2; raw[o] = near[i]; rawFace[o * 3] = face[i * 3] / 32767; rawFace[o * 3 + 1] = face[i * 3 + 1] / 32767; rawFace[o * 3 + 2] = face[i * 3 + 2] / 32767; seen[o] = sure[i]; }
  square(); walls();
  for (let y = y0; y < y1; y++) for (let j = 0; j < w; j++) {
    const o = y * GW + (x0 + j) % GW, X = rawFace[o * 3], Y = rawFace[o * 3 + 1], Z = rawFace[o * 3 + 2]; let k = 0; if (Y > .72) k = 1; else if (Y < -.72) k = 2; else if (Math.abs(Y) < .5) k = upright(X, Z);
    if (k) { const at = lies(k, o); if (at < .07) k = 0; else off[o] = at / raw[o]; } if (Math.abs(Y) < .6) { const p = wallAt(o); if (p) { k = p.k; off[o] = p.off; } } kind[o] = k; }
  for (const s of [1, 2, 1]) {      // which surface: the one most places round here agree on
    for (let y = y0; y < y1; y++) for (let j = 0; j < w; j++) {
      const x = (x0 + j) % GW, o = y * GW + x, v = raw[o], cut = 1 / (v * .035), a = gx[o], b = gy[o], c = gz[o]; let n = 0;
      for (let i = -1; i < 16; i++) { let q = o; if (i >= 0) { const Y = y + NEXT[i][1] * s; if (Y < 0 || Y >= GH) continue; q = Y * GW + (x + NEXT[i][0] * s + GW & GW - 1); } const k = kind[q]; if (!k) continue; const K = k * 3, e = 1 - Math.abs(-(WAYS[K] * a + WAYS[K + 1] * b + WAYS[K + 2] * c) / off[q] - v) * cut; if (e <= 0) continue; if (!votes[k]) met[n++] = k; votes[k] += e; sums[k] += e * off[q]; }
      let best = 0, at = 0; for (let i = 0; i < n; i++) { const k = met[i], K = k * 3, g = votes[k] * (.55 + .45 * Math.max(0, WAYS[K] * rawFace[o * 3] + WAYS[K + 1] * rawFace[o * 3 + 1] + WAYS[K + 2] * rawFace[o * 3 + 2])) * (k < 3 || (k - 3) % 9 === 0 || second && (k - 3) % 9 === slot ? 1 : .66); if (g > best) { best = g; at = k; } }
      if (best > 1.1) { kind2[o] = at; off2[o] = sums[at] / votes[at]; } else { kind2[o] = kind[o]; off2[o] = off[o]; } for (let i = 0; i < n; i++) votes[met[i]] = sums[met[i]] = 0;
    } adopt(x0, w, y0, y1); }
  for (const s of [2, 5, 10, 5, 2]) {      // and exactly where: places on the same surface agree
    for (let y = y0; y < y1; y++) for (let j = 0; j < w; j++) { const x = (x0 + j) % GW, o = y * GW + x, k = kind[o], f = off[o]; kind2[o] = k; if (!k) continue; let n = 1, t = f; const most = f * .04; for (let i = 0; i < 16; i++) { const Y = y + NEXT[i][1] * s; if (Y < 0 || Y >= GH) continue; const q = Y * GW + (x + NEXT[i][0] * s + GW & GW - 1), d = off[q] - f; if (kind[q] === k && d < most && d > -most) { t += off[q]; n++; } } off2[o] = t / n; } adopt(x0, w, y0, y1); }
  for (let y = y0; y < y1; y++) for (let j = 0; j < w; j++) { const o = y * GW + (x0 + j) % GW, K = kind[o] * 3, v = raw[o], p = K ? lies(kind[o], o) / off[o] : 0, g = o * 4; if (K && Math.abs(p - v) < v * .07) { grid[g] = p; grid[g + 1] = WAYS[K]; grid[g + 2] = WAYS[K + 1]; grid[g + 3] = WAYS[K + 2]; } else { kind[o] = 0; grid[g] = v; grid[g + 1] = rawFace[o * 3]; grid[g + 2] = rawFace[o * 3 + 1]; grid[g + 3] = rawFace[o * 3 + 2]; } }
}
function adopt(x0, w, y0, y1) { for (let y = y0; y < y1; y++) { const r = y * GW, a = Math.min(w, GW - x0); kind.set(kind2.subarray(r + x0, r + x0 + a), r + x0); off.set(off2.subarray(r + x0, r + x0 + a), r + x0); if (a < w) { kind.set(kind2.subarray(r, r + w - a), r); off.set(off2.subarray(r, r + w - a), r); } } }
// Where nothing has been seen, the room goes on: its walls, floor and ceiling reach as far as they need to. That is a guess, but one that
// stands the way the real room does.
function goOn() {
  const four = []; for (let q = 0; q < 4; q++) { let most = 0; for (const p of planes) if (p.k === 3 + q * 9) most = Math.max(most, p.size); let far = 0; for (const p of planes) if (p.k === 3 + q * 9 && p.size > most * .4) far = Math.max(far, p.off); four.push([WAYS[9 + q * 27], WAYS[11 + q * 27], far || 3.5]); }
  const level = k => { let n = 0; for (let y = k === 1 ? 50 : 140; y < (k === 1 ? 122 : 206); y += 2) for (let x = 0; x < GW && n < 2048; x += 4) { const o = y * GW + x; if (seen[o] >= 60 && kind[o] === k) heights[n++] = off[o]; } return n > 40 ? heights.subarray(0, n).sort()[Math.floor(n * .85)] : k === 1 ? 1.4 : 1.3; }, down = level(1), up = level(2);
  for (let y = 0, i = 0; y < MH; y++) { const Y = latS[y], c = latC[y], v = Y < 0 ? -Y / down : Y / up; for (let x = 0; x < MW; x++, i++) { if (sure[i] > HID) continue; const X = lonS[x] * c, Z = -lonC[x] * c; let m = v, q = -1; for (let k = 0; k < 4; k++) { const W = four[k], g = -(W[0] * X + W[1] * Z) / W[2]; if (g > m) { m = g; q = k; } } near[i] = m; const j = i * 3; if (q < 0) { face[j] = face[j + 2] = 0; face[j + 1] = Y < 0 ? 32767 : -32767; } else { face[j] = four[q][0] * 32767; face[j + 1] = 0; face[j + 2] = four[q][1] * 32767; } } }
}
// What lies behind somebody, or behind the player's own legs, where the room itself was never seen: each place goes with the flat surfaces it
// would meet to all sides, the near ones first. So the floor, or the couch the legs lie on, simply goes on below them.
const RAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 1], [-2, 1], [2, -1], [-2, -1]], metK = new Uint8Array(12), metO = new Float32Array(12), metW = new Float32Array(12);
function behind({ x: x0, y: y0, w, h }) {
  for (let y = y0; y < y0 + h; y++) for (let j = 0; j < w; j++) {
    const x = (x0 + j) % GW, o = y * GW + x; if (!seen[o] || seen[o] > HID) continue; let n = 0;
    for (const [dx, dy] of RAYS) for (let t = 1; t < 70; t++) {
      const Y = y + dy * t; if (Y < 0 || Y >= GH) break; const q = Y * GW + (x + dx * t + GW * 8 & GW - 1); if (seen[q] < 60) continue; const k = kind[q]; if (!k) { if (t > 40) break; continue; } if (lies(k, o) < .06) break; const l = 1 / (t * Math.hypot(dx, dy) + 3); let i = 0; while (i < n && !(metK[i] === k && Math.abs(metO[i] - off[q]) < off[q] * .06)) i++; if (i === n) { metK[n] = k; metO[n] = off[q]; metW[n++] = 0; } metW[i] += l; break; }
    let best = -1, most = 0; for (let i = 0; i < n; i++) if (metW[i] > most) { most = metW[i]; best = i; } if (best < 0) continue;
    const k = metK[best], K = k * 3, f = metO[best]; kind[o] = k; off[o] = f; raw[o] = grid[o * 4] = lies(k, o) / f; for (let c = 0; c < 3; c++) { grid[o * 4 + 1 + c] = rawFace[o * 3 + c] = WAYS[K + c]; }
    for (let b = y * STEP; b < (y + 1) * STEP; b++) for (let a = x * STEP; a < (x + 1) * STEP; a++) { const i = b * MW + a; if (sure[i] > HID) continue; near[i] = Math.max(.02, -(WAYS[K] * lonS[a] * latC[b] + WAYS[K + 1] * latS[b] - WAYS[K + 2] * lonC[a] * latC[b]) / f); for (let c = 0; c < 3; c++) face[i * 3 + c] = WAYS[K + c] * 32767; }
  }
}
// The same part of the small map as a part of the large one
const smaller = ({ x, y, w, h }) => { const y0 = y >> 2; return { x: x >> 2, y: y0, w: Math.min(GW, (w >> 2) + 2), h: Math.min(GH, (y + h >> 2) + 1) - y0 }; };
// When the room turns out to stand differently than thought, and once when the scan is over, all of it is gone over again.
let whole = false;
function finish(part) {
  const p = smaller(part); clean(p.x, p.w, p.y, p.y + p.h); behind(p); const turned = Math.abs((main - last[0]) * 2 % 90); if (last[0] < 0) last = [main, second];
  if (Math.min(turned, 90 - turned) > 1 || Math.abs(second - last[1]) > 2 || fixed && !whole) { whole = fixed; part = { x: 0, y: 0, w: MW, h: MH }; clean(0, GW, 0, GH); goOn(); clean(0, GW, 0, GH); behind({ x: 0, y: 0, w: GW, h: GH }); last = [main, second]; return { ...part, data: pack(part), faces: soft(smaller(part)), small: { x: 0, y: 0, w: GW, h: GH } }; }
  return { data: pack(part), faces: soft(p), small: p };
}

// ---- what things are made of: another look at the same small copy. For each of 88 x 49 dots the model answers how likely each of 13
// kinds of surface is. Looks add up in the small map. Then every place goes with the places round it that have its colour (and, once the
// room is measured, its distance), which puts the edges where they are in the picture.
let teller = null; const SORTS = 13, KW = 88, KH = 49, likely = new Float32Array(G * SORTS), tint = new Uint8Array(G * 3), told = new Uint8Array(G), codes = new Uint8Array(G).fill(255);
const FAMILY = [0, 1, 1, 3, 4, 5, 5, 7, 7, 9, 10, 11, 12], sum = new Float32Array(SORTS), all = new Float32Array(SORTS);      // kinds that are easily mixed up count together first: wall and ceiling, couch and curtain, window and TV
const ROUND = []; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y < 12) ROUND.push([x, y, 1 / (1 + (x * x + y * y) * .12)]);
const forget = () => { told.fill(0); codes.fill(255); };
// Does the grain of this wood run from side to side? Then the picture changes more from top to bottom than from left to right.
function grained(o) { let a = 0, b = 0; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const q = o + y * GW + x; if (q < 0 || q + GW >= G || !told[q] || !told[q + 1] || !told[q + GW]) continue; a += Math.abs(tint[q * 3 + 1] - tint[q * 3 + 4]); b += Math.abs(tint[q * 3 + 1] - tint[(q + GW) * 3 + 1]); } return b > a * 1.12; }
// Finds what stands free in the measured room: something further away can be seen right above it. And how far below the phone the floor is.
const free = new Uint8Array(G), kind_ = kind, heights = new Float32Array(2048); let floorAt = 1.4;
function stands(x0, wide) {
  let n = 0; for (let y = 60; y < 124; y += 3) for (let x = 0; x < GW && n < 2048; x += 5) { const o = y * GW + x; if (seen[o] >= 60 && kind[o] === 1) heights[n++] = off[o]; } if (n > 40) floorAt = heights.subarray(0, n).sort()[Math.floor(n * .9)];
  for (let k = 0; k < wide; k++) { const x = (x0 + k) % GW; let most = 0; for (let y = 176; y >= 70; y--) { const o = y * GW + x; free[o] = 0; if (seen[o] < 60) continue; const level = Math.hypot(gx[o], gz[o]) / grid[o * 4]; free[o] = level < most * .885 ? 1 : 0; if (kind[o] !== 1 && kind[o] !== 2 && level > most) most = level; } }
}
async function tell({ m, half, tall }) {
  const t = performance.now(), tensor = new Tensor(input, [1, H, W, 3]), out = await teller.run([tensor]); tensor.delete(); const z = out[0].toTypedArray(); out[0].delete(); const [x0, y0, wide, y1] = covered(m, half, tall, 0, 0, GW, GH), fx = W / 2 / half, fy = H / 2 / tall; let light = 0; for (let i = 0; i < input.length; i += 303) light += input[i + 1]; light /= input.length / 303;
  for (let y = y0; y < y1; y++) for (let k = 0; k < wide; k++) {
    const x = (x0 + k) % GW, o = y * GW + x, cz = m[2] * gx[o] + m[5] * gy[o] + m[8] * gz[o]; if (cz > -.1) continue; const u = (m[0] * gx[o] + m[3] * gy[o] + m[6] * gz[o]) / -cz * fx + W / 2, v = H / 2 - (m[1] * gx[o] + m[4] * gy[o] + m[7] * gz[o]) / -cz * fy, e = Math.min(u, v, W - u, H - v) - 3; if (e <= 0) continue;
    if (heldAt(u, v)) continue;
    const a = Math.max(0, Math.min(KW - 1.001, u * KW / W - .5)), b = Math.max(0, Math.min(KH - 1.001, v * KH / H - .5)), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, q = (j * KW + i) * SORTS, r = q + KW * SORTS, c1 = (1 - f) * (1 - g), c2 = f * (1 - g), c3 = (1 - f) * g, c4 = f * g; if (z[q + 12] > .5) continue;      // someone
    const n = told[o], w = n ? Math.min(1, e / 24) * (n > 2 ? .3 : .45) : 1, to = o * SORTS; for (let s = 0; s < SORTS; s++) likely[to + s] += (z[q + s] * c1 + z[q + SORTS + s] * c2 + z[r + s] * c3 + z[r + SORTS + s] * c4 - likely[to + s]) * w;
    const p = (Math.floor(v) * W + Math.floor(u)) * 3; for (let s = 0; s < 3; s++) tint[o * 3 + s] = input[p + s]; if (n < 9) told[o]++;
  }
  if (model) stands(x0, wide);
  for (let y = y0; y < y1; y++) for (let k = 0; k < wide; k++) {
    const x = (x0 + k) % GW, o = y * GW + x; if (!told[o]) continue; const r = tint[o * 3], g = tint[o * 3 + 1], b = tint[o * 3 + 2], far = seen[o] ? grid[o * 4] : 0; let n = 0, R = 0, B = 0; sum.fill(0); all.fill(0);
    for (const [dx, dy, near_] of ROUND) { const Y = y + dy; if (Y < 0 || Y >= GH) continue; const q = Y * GW + (x + dx + GW & GW - 1); if (!told[q]) continue; const i = q * 3, dr = tint[i] - r, dg = tint[i + 1] - g, db = tint[i + 2] - b, e = (dr * dr + dg * dg + db * db) / 900; let w = near_ / (1 + e * e); if (far && Math.abs(grid[q * 4] - far) > far * .07) w *= .08; n += w; R += w * tint[i]; B += w * tint[i + 2]; for (let s = 0, p = q * SORTS; s < SORTS; s++) sum[s] += w * likely[p + s]; }
    if (far) {      // the room is measured: what stands in front of a wall is no wall, and what is higher than the floor no floor
      const K = kind_[o]; if (K === 1) { sum[1] *= .3; sum[2] *= .3; const low = off[o] / floorAt; sum[3] *= low > .85 ? 1.6 : low < .74 ? .3 : 1; } else if (K === 2) { sum[2] *= 1.4; sum[3] *= .3; } else sum[3] *= K ? .2 : .6; if (free[o]) { sum[1] *= .3; sum[2] *= .2; } }
    const dim = Math.max(r, g, b) / light; if (light > 45 && dim < .75) { const w = Math.max(.3, (dim - .3) / .45); sum[1] *= w; sum[2] *= w; }      // walls are seldom much darker than the rest; TVs, doors and furniture are
    let top = 0, kind = 0, most = -1, total = 1e-6; for (let s = 0; s < SORTS; s++) { const F = FAMILY[s]; all[F] += sum[s]; total += sum[s]; if (all[F] > all[top]) top = F; } for (let s = 0; s < SORTS; s++) if (FAMILY[s] === top && sum[s] > most) { most = sum[s]; kind = s; }
    if (kind === 3 && R > 36 * n && (R - B) / R > .3) kind = 13;      // a floor of a warm colour: boards
    if (kind === 4 && grained(o)) kind = 14;
    codes[o] = kind | Math.min(15, Math.floor(all[top] / total * 16)) << 4;
  }
  return performance.now() - t;
}

const fill = px => { for (let i = 0, o = 0; o < input.length; i += 4) { input[o++] = px[i]; input[o++] = px[i + 1]; input[o++] = px[i + 2]; } };
async function look({ pixels: px, m, half, tall, closer, ox, oy, early }) {
  fixed = !early;
  const t = performance.now(), tensor = new Tensor(input, [1, H, W, 3]), out = await model.run([tensor]); tensor.delete(); const z = out[0].toTypedArray(); for (let i = 0; i < depth.length; i++) depth[i] = 1 / Math.max(.15, Math.min(20, z[i])); out[0].delete();
  for (let x = 0; x < CW; x++) { depth[x] = depth[CW + x]; depth[(CH - 1) * CW + x] = depth[(CH - 2) * CW + x]; } for (let y = 0; y < CH; y++) { depth[y * CW] = depth[y * CW + 1]; depth[y * CW + CW - 1] = depth[y * CW + CW - 2]; }      // the outermost dots are never right
  const t1 = performance.now(); smooth(2 * half / CW, 2 * tall / CH, ox, oy); sharpen(px); facing(straight(px, m, half, tall, ox, oy)); const part = add(m, half, tall, closer, ox, oy); if (!part) return null; const done = finish(part); return { ...part, ...done, ms: [t1 - t, performance.now() - t1] };
}
onmessage = async ({ data: m }) => {
  const give = (what, ...with_) => { if (m.pixels && what.last) { what.pixels = m.pixels; with_.push(m.pixels.buffer); } postMessage(what, with_); };
  try {
    if (m.type === 'load' && m.what === 'kinds') { const [file] = await start(0, ['surfaces.tflite.gz', 0]); teller = await compile(file); postMessage({ type: 'telling' }); }
    else if (m.type === 'load') { const [file] = await start(.12, ['room.tflite.gz', .88]); model = await compile(file); blank(); postMessage({ type: 'ready' }); }
    if (m.type === 'blank') { forget(); if (!model) return; blank(); const part = { x: 0, y: 0, w: MW, h: MH }, done = finish(part), g = grid.slice(), s = seen.slice(); give({ type: 'room', ...part, ...done, grid: g, seen: s, fresh: true }, g.buffer, s.buffer, done.data.buffer, done.faces.buffer); }
    if (m.type === 'look') {
      fill(m.pixels); await holding(m.pixels, m.people, m.mine, m.low); const kinds = m.kinds && teller; if (m.room) { const r = await look(m); if (!r) { give({ type: 'nothing', id: m.id, last: !kinds }); } else { const g = grid.slice(), s = seen.slice(); give({ type: 'room', ...r, grid: g, seen: s, id: m.id, stands: [main * 2, second, steady, ruled.lines], last: !kinds }, g.buffer, s.buffer, r.data.buffer, r.faces.buffer); } }
      if (kinds) { const ms = await tell(m), c = codes.slice(); give({ type: 'kinds', codes: c, ms, id: m.id, last: true }, c.buffer); } }
  } catch (e) { postMessage({ type: 'failed', what: m.what ?? m.type, text: String(e?.stack || e) }); }
};
