// Finds people in the camera picture and follows each one from frame to frame.
import { ObjectDetector, ImageSegmenter } from './vendor/vision_bundle.js';

const url = f => new URL('vendor/' + f, document.baseURI).href;
let detector = null, outliner = null, outline = null, outlineTurn = false, lastTime = -1, lastRun = 0, gap = 50, nextId = 1, onOutline = null;
export const watchOutline = fn => { onOutline = fn; };      // called with every new outline
export const people = [];          // {id, x, y, w, h, hp, seen, downUntil}, in video pixels

async function download(file, tick) {
  const r = await fetch(url(file)); if (!r.ok) throw new Error(file + ' ' + r.status);
  if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); tick(b.length); return b; }
  const parts = []; let n = 0; const rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tick(value.length); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export async function load(onProgress) {
  const total = 24.8e6; let got = 0;
  const tick = n => { got += n; onProgress(Math.min(99, Math.round(got / total * 100))); };
  const [packed, packedOutline, wasm] = await Promise.all([download('people-model.json', tick), download('outline-model.json', tick), download('vision_wasm_internal.wasm', tick)]);
  const unpack = bytes => Uint8Array.from(atob(JSON.parse(new TextDecoder().decode(bytes)).base64), c => c.charCodeAt(0));
  const model = unpack(packed);
  // Hand over the bytes already downloaded; where the page may not read blob: links, load by path.
  let wasmBinaryPath = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
  try { await (await fetch(wasmBinaryPath)).arrayBuffer(); } catch { wasmBinaryPath = url('vision_wasm_internal.wasm'); }
  const files = { wasmLoaderPath: url('vision_wasm_internal.js'), wasmBinaryPath };
  const make = delegate => ObjectDetector.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate },
    runningMode: 'VIDEO', scoreThreshold: .4, maxResults: 8, categoryAllowlist: ['person'],
  });
  try { detector = await make('GPU'); } catch (e) { console.warn('GPU detection unavailable, using CPU', e); detector = await make('CPU'); }
  // Without outlines the game still works, with boxes as targets.
  try {
    outliner = await ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetBuffer: unpack(packedOutline), delegate: 'CPU' },
      runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true,
    });
  } catch (e) { console.warn('Outlines unavailable, using boxes', e); }
}
export const ready = () => !!detector;
export const pace = () => gap;                              // ms between two looks at the picture
export function clear() { people.length = 0; lastTime = -1; outline = null; }

const overlap = (a, b) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return w * h / (a.w * a.h + b.w * b.h - w * h);
};

// Draws the outline of the person under the crosshair: which pixels near them are person and which are background.
const SIZE = 256, crop = document.createElement('canvas'); crop.width = crop.height = SIZE;
const cropCtx = crop.getContext('2d', { willReadFrequently: true });
function trace(video, p, now) {
  const s = Math.max(p.w, p.h) * 1.16, left = p.x + p.w / 2 - s / 2, top = p.y + p.h / 2 - s / 2, k = SIZE / s;
  const x0 = Math.max(0, left), y0 = Math.max(0, top), x1 = Math.min(video.videoWidth, left + s), y1 = Math.min(video.videoHeight, top + s);
  cropCtx.fillStyle = '#000'; cropCtx.fillRect(0, 0, SIZE, SIZE);
  cropCtx.drawImage(video, x0, y0, x1 - x0, y1 - y0, (x0 - left) * k, (y0 - top) * k, (x1 - x0) * k, (y1 - y0) * k);
  const result = outliner.segment(crop), mask = result.confidenceMasks[0];
  outline = { id: p.id, left, top, s, w: mask.width, h: mask.height, data: mask.getAsFloat32Array().slice(), at: now };
  result.close();
  outline.head = findHead(outline, p); onOutline?.(outline, p);
}
// The head is the top of the outline: walk down from there until the part covered is about as tall as a head is for its width.
function findHead(o, p) {
  const col = x => Math.round((x - o.left) / o.s * o.w), row = y => Math.round((y - o.top) / o.s * o.h);
  const x0 = Math.max(0, col(p.x + p.w * .1)), x1 = Math.min(o.w - 1, col(p.x + p.w * .9)), end = Math.min(o.h - 1, row(p.y + p.h));
  const solid = (x, y) => o.data[y * o.w + x] > .5, rows = [];
  let cx = -1;
  for (let y = Math.max(0, row(p.y - p.h * .05)); y <= end; y++) {
    let a = -1, b = -1;                                   // the widest run in this row that touches the part above
    for (let x = x0; x <= x1; x++) {
      if (!solid(x, y)) continue;
      const from = x; while (x < x1 && solid(x + 1, y)) x++;
      if ((cx < 0 || (from <= cx && x >= cx)) && x - from > b - a) { a = from; b = x; }
    }
    if (a < 0 || b - a < 3) { if (rows.length) break; continue; }
    if (!rows.length && b - a > (x1 - x0) * .55) return null;   // cut off by the edge of the picture: no head in view
    if (rows.length < 4) cx = (a + b) >> 1;
    rows.push({ y, a, b });
    const w = rows.map(r => r.b - r.a + 1).sort((m, n) => m - n)[rows.length >> 1];
    if (rows.length > 5 && rows.length >= w * 1.35) {
      const mid = rows[rows.length >> 1], c = (mid.a + mid.b) / 2;
      return { x0: c - w * .65, x1: c + w * .65, y1: y };
    }
  }
  return null;
}
const onHead = (x, y) => {
  const o = outline, h = o.head; if (!h) return false;
  const mx = (x - o.left) / o.s * o.w, my = (y - o.top) / o.s * o.h;
  return my <= h.y1 && mx >= h.x0 && mx <= h.x1;
};
// Is there person at video point (x, y)? One mask pixel of slack all round. null when no fresh outline is known.
function onBody(p, x, y, now) {
  const o = outline;
  if (!o || o.id !== p.id || now - o.at > Math.max(400, gap * 3.5)) return null;
  const mx = Math.floor((x - o.left) / o.s * o.w), my = Math.floor((y - o.top) / o.s * o.h);
  for (let j = my - 1; j <= my + 1; j++) for (let i = mx - 1; i <= mx + 1; i++)
    if (i >= 0 && j >= 0 && i < o.w && j < o.h && o.data[j * o.w + i] > .5) return true;
  return false;
}
const boxAt = (x, y, now) => {
  let best = null;
  for (const p of people) if (visible(p, now) && p.downUntil <= now && x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h && (!best || p.w * p.h < best.w * best.h)) best = p;
  return best;
};

// Is someone who was just taken down at video point (x, y)? Shots pass them by.
export const downAt = (x, y, now) => people.some(p => p.downUntil > now && visible(p, now) && x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h);
export const biggest = now => people.reduce((a, p) => visible(p, now) && (!a || p.w * p.h > a.w * a.h) ? p : a, null);
// `hiding`: something is behind the people in view, so keep an outline of the biggest one up to date.
export function look(video, now, hiding = false) {
  if (!detector || video.readyState < 2 || video.currentTime === lastTime || now - lastRun < 40) return;
  if (lastRun) gap += (Math.min(1000, now - lastRun) - gap) * .3;
  lastTime = video.currentTime; lastRun = now;
  // Finding people and tracing an outline take turns, so no frame has to do both.
  outlineTurn = !outlineTurn;
  const aimed = outliner && outlineTurn && (boxAt(video.videoWidth / 2, video.videoHeight / 2, now) || (hiding && biggest(now)));
  if (aimed) { trace(video, aimed, now); return; }
  const found = detector.detectForVideo(video, now).detections.map(d => ({ x: d.boundingBox.originX, y: d.boundingBox.originY, w: d.boundingBox.width, h: d.boundingBox.height }));
  const pairs = [];
  for (const p of people) for (const f of found) { const o = overlap(p, f); if (o > .15) pairs.push([o, p, f]); }
  pairs.sort((a, b) => b[0] - a[0]);
  const usedP = new Set(), usedF = new Set();
  for (const [, p, f] of pairs) {
    if (usedP.has(p) || usedF.has(f)) continue;
    usedP.add(p); usedF.add(f);
    for (const k of ['x', 'y', 'w', 'h']) p[k] += (f[k] - p[k]) * .75;
    p.seen = now;
  }
  for (const f of found) if (!usedF.has(f)) people.push({ ...f, id: nextId++, hp: 100, seen: now, downUntil: 0 });
  for (let i = people.length; i--;) if (now - people[i].seen > Math.max(1500, gap * 6)) people.splice(i, 1);
}

// A sighting lasts a few looks, so a slow phone does not lose people between them.
export const visible = (p, now) => now - p.seen < Math.max(350, gap * 3.5);

// What a shot at video point (x, y) strikes: {p, head} or null. The smallest box wins when people overlap.
export function strike(x, y, now) {
  const p = boxAt(x, y, now); if (!p) return null;
  const dx = Math.abs(x - (p.x + p.w / 2)) / (p.w / 2), headZone = y - p.y < Math.min(p.h * .4, p.w * .5);
  if (outliner) return onBody(p, x, y, now) ? { p, head: onHead(x, y) } : null;
  return dx > .9 || (headZone && dx > .5) ? null : { p, head: headZone };
}
