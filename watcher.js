// Runs in the background, away from the drawing: finds people in small copies of the camera picture, traces the outline of
// one of them and of the player's own body, and measures how far the picture moved since the last copy. The game never waits for any of it.
// A copy is 320 x 180 dots of the whole picture. Beside it, when an outline is wanted, 256 x 256 dots round that person.
importScripts('engine.js?v=32', 'body.js?v=32');

const W = 320, H = 180, CROP = 256, SCORE = .4; let finder = null, tracer = null;
async function load() {
  const files = start(.45, ['people.tflite.gz', .46], ['outline.tflite.gz', .03]), self_ = BODY.load(.06).catch(e => e), [a, b] = await files;
  finder = await compile(a); const grey = new Uint8Array(W * H * 4).fill(90); await find(grey, W); { const e = await self_; if (e) postMessage({ type: 'note', text: 'own body not known: ' + e }); else await BODY.look(grey, W, H); }
  try { tracer = await compile(b); await trace(new Uint8Array((W + CROP) * CROP * 4).fill(90), W + CROP); } catch (e) { tracer = null; postMessage({ type: 'note', text: 'no outlines: ' + e }); }
}

// ---- people. The model answers with 19206 guesses, each a nudge to a box from a fixed list; this is that list.
const N = 19206, box = new Float32Array(N * 4);
{ let n = 0; for (const cells of [40, 20, 10, 5, 3]) for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) for (let o = 0; o < 3; o++) for (const wide of [1, 2, .5]) { const s = 320 / cells * 3 * 2 ** (o / 3), r = Math.sqrt(wide); box.set([(x + .5) * 320 / cells, (y + .5) * 320 / cells, s * r, s / r], n); n += 4; } }
const small = new Uint8Array(320 * 320 * 3).fill(127), PAD = (320 - H) >> 1;
const overlap = (a, b) => { const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return w <= 0 || h <= 0 ? 0 : w * h / (a[2] * a[3] + b[2] * b[3] - w * h); };
async function find(px, wide) {
  for (let y = 0, o = PAD * W * 3; y < H; y++) for (let i = y * wide * 4, end = i + W * 4; i < end; i += 4) { small[o++] = px[i]; small[o++] = px[i + 1]; small[o++] = px[i + 2]; }
  const input = new Tensor(small, [1, 320, 320, 3]), out = await finder.run([input]); input.delete(); const big = out[0].type.layout.dimensions[2] === 90 ? 0 : 1, sure = out[big].toTypedArray(), move = out[1 - big].toTypedArray(); out.forEach(t => t.delete());
  const list = []; glimpse = 0; for (let i = 0, k = 0; i < N; i++, k += 90) { if (sure[k] > glimpse) glimpse = sure[k]; if (sure[k] > SCORE) list.push([...where(i, move), sure[k]]); }
  list.sort((a, b) => b[4] - a[4]); const kept = []; for (const c of list) if (kept.length < 8 && !kept.some(k => overlap(k, c) > .5)) kept.push(c);
  things.length = 0; if (turn++ % 3 === 0) for (const [at, kind] of OTHERS) { let best = -1, most = kind === 'screen' ? .3 : .42; for (let i = 0, k = at; i < N; i++, k += 90) if (sure[k] > most) { most = sure[k]; best = i; } if (best >= 0) things.push({ kind, ...part([...where(best, move), most]) }); }
  return kept.map(part).filter(p => p.w > .01 && p.h > .02);
}
let glimpse = 0;      // how sure the likeliest person in the last copy was
const where = (i, move) => { const b = i * 4, w = box[b + 2] * Math.exp(move[b + 3]), h = box[b + 3] * Math.exp(move[b + 2]); return [box[b] + move[b + 1] * box[b + 2] - w / 2, box[b + 1] + move[b] * box[b + 3] - h / 2 - PAD, w, h]; };
const part = ([x, y, w, h, s]) => { const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(W, x + w), y1 = Math.min(H, y + h); return { x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H, sure: s }; };
// Other things the same model knows, by their number in its list, and what they are made of: TV, laptop, microwave, oven, clock, fridge,
// toaster, toilet, vase, plant, teddy bear, and cats and dogs, which are left alone. One of each per look is plenty.
const OTHERS = [[71, 'screen'], [72, 'screen'], [77, 'screen'], [78, 'screen'], [84, 'glass'], [81, 'metal'], [79, 'metal'], [69, 'stone'], [85, 'stone'], [63, 'leaves'], [87, 'soft'], [16, 'alive'], [17, 'alive']], things = []; let turn = 0;

// ---- the outline: how sure each of 256 x 256 dots is to be person, 0 to 255
const crop = new Float32Array(CROP * CROP * 3);
async function trace(px, wide) {
  for (let y = 0, o = 0; y < CROP; y++) for (let i = (y * wide + W) * 4, end = i + CROP * 4; i < end; i += 4) { crop[o++] = px[i] / 255; crop[o++] = px[i + 1] / 255; crop[o++] = px[i + 2] / 255; }
  const input = new Tensor(crop, [1, CROP, CROP, 3]), out = await tracer.run([input]); input.delete(); const m = out[0].toTypedArray(), mask = new Uint8Array(CROP * CROP); for (let i = 0; i < mask.length; i++) mask[i] = m[i] * 255; out[0].delete(); return mask;
}

// ---- how far the picture slid since the last copy. Tells the game how long the camera takes and how wide it sees.
// First everything at 64 x 36 dots, then the middle part again at 160 x 90 to get it exact.
const GW = 64, GH = 36, FW = 160, FH = 90; const views = [0, 1].map(() => ({ rough: new Float32Array(GW * GH), fine: new Float32Array(FW * FH) })); let was = null;
function shrink(px, wide) {
  const next = was === views[0] ? views[1] : views[0], { rough, fine } = next, grey = i => px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11;
  for (let y = 0, o = 0; y < GH; y++) for (let x = 0; x < GW; x++, o++) { let s = 0; for (let j = 0; j < 5; j++) for (let i = 0, k = ((y * 5 + j) * wide + x * 5) * 4; i < 5; i++, k += 4) s += grey(k); rough[o] = s / 25; }
  for (let y = 0, o = 0; y < FH; y++) for (let x = 0, k = y * 2 * wide * 4; x < FW; x++, o++, k += 8) fine[o] = (grey(k) + grey(k + 4) + grey(k + wide * 4) + grey(k + wide * 4 + 4)) / 4;
  return next;
}
const RX = 15, RY = 11, costs = new Float32Array((2 * RX + 1) * (2 * RY + 1)), near = new Float32Array(49), between = (l, m, r) => { const k = l + r - 2 * m; return k > 1e-6 ? Math.max(-.5, Math.min(.5, (l - r) / 2 / k)) : 0; };
function slide(a, b) {      // from a to b, in parts of the picture's width and height; `sure` is how clearly one answer beat the rest
  let best = 1e9, bx = 0, by = 0, sum = 0; const w = 2 * RX + 1, A = a.rough, B = b.rough;
  for (let dy = -RY; dy <= RY; dy++) for (let dx = -RX; dx <= RX; dx++) {
    let c = 0, n = 0; const x0 = Math.max(0, dx), x1 = Math.min(GW, GW + dx), y0 = Math.max(0, dy), y1 = Math.min(GH, GH + dy);
    for (let y = y0; y < y1; y++) { const p = y * GW, q = (y - dy) * GW - dx; for (let x = x0; x < x1; x++) { const d = B[p + x] - A[q + x]; c += d < 0 ? -d : d; } n += x1 - x0; } c /= n; costs[(dy + RY) * w + dx + RX] = c; sum += c; if (c < best) { best = c; bx = dx; by = dy; } }
  if (Math.abs(bx) === RX || Math.abs(by) === RY) return { x: 0, y: 0, sure: 0 }; const sure = 1 - best / (sum / costs.length + .5), at = (x, y) => costs[(y + RY) * w + x + RX];
  const mx = Math.round((bx + between(at(bx - 1, by), best, at(bx + 1, by))) * 2.5), my = Math.round((by + between(at(bx, by - 1), best, at(bx, by + 1))) * 2.5); best = 1e9;      // the same place among the finer dots
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const dx = mx + i, dy = my + j, x0 = Math.max(0, 40 + (dx >> 1)), x1 = Math.min(FW, 120 + (dx >> 1)), y0 = Math.max(0, 22 + (dy >> 1)), y1 = Math.min(FH, 68 + (dy >> 1)); let c = 0, n = 0;      // the middle, half way between the two pictures
    for (let y = y0; y < y1; y++) { if (y - dy < 0 || y - dy >= FH) continue; const p = y * FW, q = (y - dy) * FW - dx; for (let x = Math.max(x0, dx); x < Math.min(x1, FW + dx); x++) { const d = b.fine[p + x] - a.fine[q + x]; c += d < 0 ? -d : d; n++; } }
    c /= Math.max(1, n); near[(j + 3) * 7 + i + 3] = c; if (c < best) { best = c; bx = i; by = j; } }
  const c = (x, y) => near[(y + 3) * 7 + x + 3], fx = Math.abs(bx) < 3 ? between(c(bx - 1, by), best, c(bx + 1, by)) : 0, fy = Math.abs(by) < 3 ? between(c(bx, by - 1), best, c(bx, by + 1)) : 0;
  return { x: (mx + bx + fx) / FW, y: (my + by + fy) / FH, sure };
}

// ---- the player's own body. Looked for when the model above takes something for a person, for a while after it was last seen, and
// now and then in any case.
let mineUntil = 0, since = 0;
async function own(px, wide, people, t, low) {
  if (!BODY.ready || !(glimpse > .22 || t < mineUntil || ++since > 5)) return null; since = 0; const part = await BODY.look(px, W, H, wide, low); for (let i = people.length; i--;) { const p = people[i], q = BODY.within([p.x, p.y, p.x + p.w, p.y + p.h]); if (q.someone > .05) p.mine = q.mine; else if (part >= .004 && p.w * p.h > .02 && p.sure < .7) people.splice(i, 1); }      // with the player's legs in view, a pile of pillows is easily taken for somebody: then both programs have to see them
  if (part < .004) return null; mineUntil = t + 1500; return BODY.sharp(BODY.mine, px, W, H, wide, new Uint8Array(W * H));
}

onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'load') { await load(); postMessage({ type: 'ready', outlines: !!tracer }); return; }
    const px = m.pixels, wide = m.wide ?? W, t = performance.now(), next = shrink(px, wide), moved = was && !m.fresh ? slide(was, next) : null; was = next;
    if (m.outline && tracer) { const mask = await trace(px, wide); postMessage({ type: 'outline', id: m.id, mask }, [mask.buffer]); }
    const people = await find(px, wide), mine = await own(px, wide, people, t, m.low); postMessage({ type: 'people', id: m.id, people, mine, things: things.slice(), moved, ms: performance.now() - t, pixels: px }, mine ? [px.buffer, mine.buffer] : [px.buffer]);
  } catch (e) { postMessage({ type: 'failed', text: String(e?.stack || e), id: m.id }); }
};
