// Finds people in the camera picture and follows each one from frame to frame.
import { ObjectDetector } from './vendor/vision_bundle.js';

const url = f => new URL('vendor/' + f, document.baseURI).href;
let detector = null, lastTime = -1, lastRun = 0, nextId = 1;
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
  const total = 24.4e6; let got = 0;
  const tick = n => { got += n; onProgress(Math.min(99, Math.round(got / total * 100))); };
  const [packed, wasm] = await Promise.all([download('people-model.json', tick), download('vision_wasm_internal.wasm', tick)]);
  const model = Uint8Array.from(atob(JSON.parse(new TextDecoder().decode(packed)).base64), c => c.charCodeAt(0));
  // Hand over the bytes already downloaded; where the page may not read blob: links, load by path.
  let wasmBinaryPath = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
  try { await (await fetch(wasmBinaryPath)).arrayBuffer(); } catch { wasmBinaryPath = url('vision_wasm_internal.wasm'); }
  const files = { wasmLoaderPath: url('vision_wasm_internal.js'), wasmBinaryPath };
  const make = delegate => ObjectDetector.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate },
    runningMode: 'VIDEO', scoreThreshold: .4, maxResults: 8, categoryAllowlist: ['person'],
  });
  try { detector = await make('GPU'); } catch (e) { console.warn('GPU detection unavailable, using CPU', e); detector = await make('CPU'); }
}
export const ready = () => !!detector;
export function clear() { people.length = 0; lastTime = -1; }

const overlap = (a, b) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return w * h / (a.w * a.h + b.w * b.h - w * h);
};

export function look(video, now) {
  if (!detector || video.readyState < 2 || video.currentTime === lastTime || now - lastRun < 60) return;
  lastTime = video.currentTime; lastRun = now;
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
  for (let i = people.length; i--;) if (now - people[i].seen > 1500) people.splice(i, 1);
}

export const visible = (p, now) => now - p.seen < 350;

// What a shot at video point (x, y) strikes: {p, head} or null. The smallest box wins when people overlap.
export function strike(x, y, now) {
  let best = null;
  for (const p of people) {
    if (!visible(p, now) || p.downUntil > now) continue;
    const dx = Math.abs(x - (p.x + p.w / 2)) / (p.w / 2), dy = y - p.y;
    if (dx > .9 || dy < 0 || dy > p.h) continue;
    const headH = Math.min(p.h * .4, p.w * .5);
    const head = dy < headH;
    if (head && dx > .5) continue;               // the empty corners beside the head
    if (!best || p.w * p.h < best.p.w * best.p.h) best = { p, head };
  }
  return best;
}
