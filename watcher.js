// Runs in the background, away from the drawing: finds people in small copies of the camera picture, traces the outline of
// one of them, and measures how far the picture moved since the last copy. The game never waits for any of it.
// A copy is 320 x 180 dots of the whole picture. Beside it, when an outline is wanted, 256 x 256 dots round that person.
importScripts('vendor/litert.js');

const W = 320, H = 180, CROP = 256, SCORE = .4;
try { Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => null } }); } catch { /* it only saves a little memory */ }      // the graphics chip is busy drawing the game
let finder = null, tracer = null; const { Tensor } = LiteRT, warn = console.warn; console.warn = (...a) => { if (!/WebGPU/.test(a[0])) warn(...a); };

// ---- loading
const REST = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11];      // a tiny program that only newer browsers accept; they get the faster files
async function get(file, share) {
  const r = await fetch('vendor/' + file); if (!r.ok) throw new Error(file + ' ' + r.status); const total = +r.headers.get('content-length') || 0; let got = 0;
  const counted = r.body.pipeThrough(new TransformStream({ transform(c, to) { got += c.length; if (total) postMessage({ type: 'loading', file, part: share * Math.min(1, got / total) }); to.enqueue(c); } }));
  return new Uint8Array(await new Response(counted.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
async function load() {
  const name = WebAssembly.validate(new Uint8Array(REST)) ? 'litert_fast' : 'litert_plain';
  const [program, a, b] = await Promise.all([get(name + '.wasm.gz', .47), get('people.tflite.gz', .5), get('outline.tflite.gz', .03)]);
  const at = URL.createObjectURL(new Blob([program], { type: 'application/wasm' })); self.Module = { locateFile: () => at, print() {}, printErr() {} };
  await LiteRT.loadLiteRt('vendor/' + name + '.js'); URL.revokeObjectURL(at);
  finder = await LiteRT.loadAndCompile(a, { accelerator: 'wasm' }); await find(new Uint8Array(W * H * 4).fill(90), W);
  try { tracer = await LiteRT.loadAndCompile(b, { accelerator: 'wasm' }); await trace(new Uint8Array((W + CROP) * CROP * 4).fill(90), W + CROP); } catch (e) { tracer = null; postMessage({ type: 'note', text: 'no outlines: ' + e }); }
}

// ---- people. The model answers with 19206 guesses, each a nudge to a box from a fixed list; this is that list.
const N = 19206, box = new Float32Array(N * 4);
{ let n = 0; for (const cells of [40, 20, 10, 5, 3]) for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) for (let o = 0; o < 3; o++) for (const wide of [1, 2, .5]) { const s = 320 / cells * 3 * 2 ** (o / 3), r = Math.sqrt(wide); box.set([(x + .5) * 320 / cells, (y + .5) * 320 / cells, s * r, s / r], n); n += 4; } }
const small = new Uint8Array(320 * 320 * 3).fill(127), PAD = (320 - H) >> 1;
const overlap = (a, b) => { const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return w <= 0 || h <= 0 ? 0 : w * h / (a[2] * a[3] + b[2] * b[3] - w * h); };
async function find(px, wide) {
  for (let y = 0, o = PAD * W * 3; y < H; y++) for (let i = y * wide * 4, end = i + W * 4; i < end; i += 4) { small[o++] = px[i]; small[o++] = px[i + 1]; small[o++] = px[i + 2]; }
  const input = new Tensor(small, [1, 320, 320, 3]), out = await finder.run([input]); input.delete(); const big = out[0].type.layout.dimensions[2] === 90 ? 0 : 1, sure = out[big].toTypedArray(), move = out[1 - big].toTypedArray(); out.forEach(t => t.delete());
  const list = []; for (let i = 0, k = 0; i < N; i++, k += 90) if (sure[k] > SCORE) { const b = i * 4, w = box[b + 2] * Math.exp(move[b + 3]), h = box[b + 3] * Math.exp(move[b + 2]); list.push([box[b] + move[b + 1] * box[b + 2] - w / 2, box[b + 1] + move[b] * box[b + 3] - h / 2 - PAD, w, h, sure[k]]); }
  list.sort((a, b) => b[4] - a[4]); const kept = []; for (const c of list) if (kept.length < 8 && !kept.some(k => overlap(k, c) > .5)) kept.push(c);
  return kept.map(([x, y, w, h, s]) => { const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(W, x + w), y1 = Math.min(H, y + h); return { x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H, sure: s }; }).filter(p => p.w > .01 && p.h > .02);
}

// ---- the outline: how sure each of 256 x 256 dots is to be person, 0 to 255
const crop = new Float32Array(CROP * CROP * 3);
async function trace(px, wide) {
  for (let y = 0, o = 0; y < CROP; y++) for (let i = (y * wide + W) * 4, end = i + CROP * 4; i < end; i += 4) { crop[o++] = px[i] / 255; crop[o++] = px[i + 1] / 255; crop[o++] = px[i + 2] / 255; }
  const input = new Tensor(crop, [1, CROP, CROP, 3]), out = await tracer.run([input]); input.delete(); const m = out[0].toTypedArray(), mask = new Uint8Array(CROP * CROP); for (let i = 0; i < mask.length; i++) mask[i] = m[i] * 255; out[0].delete(); return mask;
}

// ---- how far the picture slid since the last copy, compared at 64 x 36 dots. Tells the game how long the camera takes and how wide it sees.
const GW = 64, GH = 36; const grey = new Float32Array(GW * GH), spare = new Float32Array(GW * GH); let was = null;
function shrink(px, wide) {
  const next = was ? (was === grey ? spare : grey) : grey;
  for (let y = 0, o = 0; y < GH; y++) for (let x = 0; x < GW; x++, o++) { let s = 0; for (let j = 0; j < 5; j++) for (let i = 0, k = ((y * 5 + j) * wide + x * 5) * 4; i < 5; i++, k += 4) s += px[k] * .3 + px[k + 1] * .59 + px[k + 2] * .11; next[o] = s / 25; }
  return next;
}
const RX = 15, RY = 11, costs = new Float32Array((2 * RX + 1) * (2 * RY + 1));
function slide(a, b) {      // from a to b, in parts of the picture's width and height; `sure` is how clearly one answer beat the rest
  let best = 1e9, bx = 0, by = 0, sum = 0; const w = 2 * RX + 1;
  for (let dy = -RY; dy <= RY; dy++) for (let dx = -RX; dx <= RX; dx++) {
    let c = 0, n = 0; const x0 = Math.max(0, dx), x1 = Math.min(GW, GW + dx), y0 = Math.max(0, dy), y1 = Math.min(GH, GH + dy);
    for (let y = y0; y < y1; y++) { const p = y * GW, q = (y - dy) * GW - dx; for (let x = x0; x < x1; x++) { const d = b[p + x] - a[q + x]; c += d < 0 ? -d : d; } n += x1 - x0; } c /= n; costs[(dy + RY) * w + dx + RX] = c; sum += c; if (c < best) { best = c; bx = dx; by = dy; } }
  const at = (x, y) => costs[(y + RY) * w + x + RX], fine = (l, m, r) => { const k = l + r - 2 * m; return k > 1e-6 ? Math.max(-.5, Math.min(.5, (l - r) / 2 / k)) : 0; };
  const edge = Math.abs(bx) === RX || Math.abs(by) === RY; return { x: (bx + (edge ? 0 : fine(at(bx - 1, by), best, at(bx + 1, by)))) / GW, y: (by + (edge ? 0 : fine(at(bx, by - 1), best, at(bx, by + 1)))) / GH, sure: edge ? 0 : 1 - best / (sum / costs.length + .5) };
}

onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'load') { await load(); postMessage({ type: 'ready', outlines: !!tracer }); return; }
    const px = m.pixels, wide = m.wide ?? W, t = performance.now(), next = shrink(px, wide), moved = was && !m.fresh ? slide(was, next) : null; was = next;
    if (m.outline && tracer) { const mask = await trace(px, wide); postMessage({ type: 'outline', id: m.id, mask }, [mask.buffer]); }
    const people = await find(px, wide); postMessage({ type: 'people', id: m.id, people, moved, ms: performance.now() - t, pixels: px }, [px.buffer]);
  } catch (e) { postMessage({ type: 'failed', text: String(e?.stack || e), id: m.id }); }
};
