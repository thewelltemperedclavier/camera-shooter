// The older way of finding people, on the graphics chip. Only used on phones where watcher.js can't run; it holds up the drawing a little.
import { ObjectDetector, ImageSegmenter } from './vendor/vision_bundle.js';

const W = 320, H = 180, N = 256, url = f => new URL('vendor/' + f, document.baseURI).href;
const unpack = async f => Uint8Array.from(atob((await (await fetch(url(f))).json()).base64), c => c.charCodeAt(0));
let finder = null, tracer = null;
export async function load(onProgress) {
  const files = { wasmLoaderPath: url('vision_wasm_internal.js'), wasmBinaryPath: url('vision_wasm_internal.wasm') }, model = await unpack('people-model.json'); onProgress(60);
  const make = delegate => ObjectDetector.createFromOptions(files, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'IMAGE', scoreThreshold: .4, maxResults: 8, categoryAllowlist: ['person'] });
  try { finder = await make('GPU'); } catch { finder = await make('CPU'); }
  try { tracer = await ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetBuffer: await unpack('outline-model.json'), delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true }); } catch (e) { console.warn('no outlines', e); }
  return !!tracer;
}
const part = (px, wide, x, w, h) => { const d = new ImageData(w, h); for (let y = 0; y < h; y++) { const i = (y * wide + x) * 4; d.data.set(px.subarray(i, i + w * 4), y * w * 4); } return d; };
export function look(pixels, wide, outline, gotOutline, gotPeople) {
  if (outline && tracer) { const r = tracer.segment(part(pixels, wide, W, N, N)), m = r.confidenceMasks[0].getAsFloat32Array(), mask = new Uint8Array(N * N); for (let i = 0; i < mask.length; i++) mask[i] = m[i] * 255; r.close(); gotOutline(mask); }
  gotPeople(finder.detect(part(pixels, wide, 0, W, H)).detections.map(({ boundingBox: b }) => ({ x: b.originX / W, y: b.originY / H, w: b.width / W, h: b.height / H })));
}
