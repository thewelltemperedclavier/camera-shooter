// Shared by the two background programs (watcher.js and surveyor.js): fetches packed files, telling the game how far along it is,
// and starts the engine that runs the models.
importScripts('vendor/litert.js');
try { Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => null } }); } catch { /* it only saves a little memory */ }      // the graphics chip is busy drawing the game
const { Tensor } = LiteRT, warn = console.warn; console.warn = (...a) => { if (!/WebGPU/.test(a[0])) warn(...a); };

const NEWER = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11];      // a tiny program that only newer browsers accept; they get the faster files
// share: how much of the whole wait this file is
const unpack = async stream => new Uint8Array(await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const BOX = 'engine-1';      // where the phone keeps these files, so they are fetched once. Raise the number when one of them changes.
async function get(file, share) {
  const at = 'vendor/' + file; let box = null; try { box = await caches.open(BOX); const kept = await box.match(at); if (kept) { const all = await unpack(kept.body); postMessage({ type: 'loading', file, part: share }); return all; } } catch { try { await box?.delete(at); } catch { box = null; } }
  const r = await fetch(at); if (!r.ok) throw new Error(file + ' ' + r.status); if (box) box.put(at, r.clone()).catch(() => {}); const total = +r.headers.get('content-length') || 0; let got = 0;
  return unpack(r.body.pipeThrough(new TransformStream({ transform(c, to) { got += c.length; if (total) postMessage({ type: 'loading', file, part: share * Math.min(1, got / total) }); to.enqueue(c); } })));
}
async function run(share) {
  const name = WebAssembly.validate(new Uint8Array(NEWER)) ? 'litert_fast' : 'litert_plain', program = await get(name + '.wasm.gz', share);
  const at = URL.createObjectURL(new Blob([program], { type: 'application/wasm' })); self.Module = { locateFile: () => at, print() {}, printErr() {} };
  await LiteRT.loadLiteRt('vendor/' + name + '.js'); URL.revokeObjectURL(at);
}
// models: [file, share] each. Gives back their contents once the engine runs. Can be called again for more models.
let running = null;
async function start(engineShare, ...models) {
  if (running) postMessage({ type: 'loading', file: 'engine', part: engineShare }); running ??= run(engineShare).catch(e => { running = null; throw e; }); const [, ...files] = await Promise.all([running, ...models.map(m => get(...m))]); return files;
}
const compile = file => LiteRT.loadAndCompile(file, { accelerator: 'wasm' });
