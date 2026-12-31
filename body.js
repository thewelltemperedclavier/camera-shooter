// Shared by the two background programs (watcher.js and surveyor.js): tells the player's own body from everything else in the picture.
// Whoever plays on a couch has their knees or feet in view much of the time. They are no target, no furniture and no wall.
const BODY = (() => {
  const SW = 256, SH = 144, OW = 128, OH = 72, N = OW * OH;      // dots that go into the model, and dots it answers for
  const sight = new Uint8Array(SW * SH * 3), anyone = new Uint8Array(N), mine = new Uint8Array(N), mark = new Uint8Array(N), stack = new Int16Array(N), hue = new Uint8Array(N * 3), rows = new Uint8Array(N); let model = null, loading = null;
  const load = (share = 0) => loading ??= start(0, ['body.tflite.gz', share]).then(([file]) => compile(file)).then(m => { model = m; });
  // px: a copy of the picture, w x h dots, with rows `wide` dots apart. Fills `anyone` and `mine`: how sure each dot is to be part of
  // somebody, and of the player, 0 to 255. Returns how much of the picture is the player. low: how far down the picture, 0 to 1, the line is
  // that lies 8 degrees below the height of the phone.
  async function look(px, w, h, wide = w, low = 2) {
    const sx = w / SW, sy = h / SH;
    for (let y = 0, o = 0; y < SH; y++) { const v = Math.max(0, (y + .5) * sy - .5), b = Math.min(h - 2, Math.floor(v)), g = v - b; for (let x = 0; x < SW; x++) { const u = Math.max(0, (x + .5) * sx - .5), a = Math.min(w - 2, Math.floor(u)), f = u - a, i = (b * wide + a) * 4, j = i + wide * 4, A = (1 - f) * (1 - g), B = f * (1 - g), C = (1 - f) * g, D = f * g; for (let c = 0; c < 3; c++) sight[o++] = px[i + c] * A + px[i + 4 + c] * B + px[j + c] * C + px[j + 4 + c] * D + .5; } }
    const input = new Tensor(sight, [1, SH, SW, 3]), out = await model.run([input]); input.delete(); const z = out[0].toTypedArray(); for (let i = 0; i < N; i++) { anyone[i] = z[i * 2]; mine[i] = z[i * 2 + 1]; } out[0].delete();
    // The player's own body always comes in over the edge of the picture. A piece that doesn't only counts when the model is very sure of it, and none counts that it mostly doubts.
    mark.fill(0); for (let s = 0; s < N; s++) { if (mark[s] || mine[s] < 100) continue; const n = piece(mine, 100, s); if (n < 40 || piece.sum / n < (piece.edge ? 160 : 215)) for (let k = 0; k < n; k++) mine[stack[k]] = 0; }
    // It knows that a sock belongs to somebody, but not always whose it is. What hangs together with enough of the player is the player too,
    // and so is whatever comes in over the lower edge and stays low: nobody else is that close.
    mark.fill(0); for (let s = 0; s < N; s++) { if (mark[s] || anyone[s] < 128) continue; const n = piece(anyone, 128, s); let own = 0; for (let k = 0; k < n; k++) if (mine[stack[k]] >= 100) own++; if (own < n && (own > n * .25 || n > 60 && piece.cut > 4 && piece.top >= low * OH)) for (let k = 0; k < n; k++) { const i = stack[k]; if (anyone[i] > mine[i]) mine[i] = anyone[i]; } }
    let all = 0; for (let i = 0; i < N; i++) if (mine[i] >= 100) all++; return all / N;
  }
  // Everything of at least `least` that hangs together with dot s, in `stack`. Returns how many dots; `edge`: whether they reach the left, right or lower edge, `cut`: how many of them lie on the lower one, `top`: how high up they reach.
  function piece(m, least, s) {
    let top = 0; stack[top++] = s; mark[s] = 1; piece.edge = false; piece.sum = piece.cut = 0; piece.top = OH;
    for (let k = 0; k < top; k++) { const i = stack[k], x = i % OW, y = (i - x) / OW; piece.sum += m[i]; if (y < piece.top) piece.top = y; if (y === OH - 1) piece.cut++; if (x === 0 || x === OW - 1 || y === OH - 1) piece.edge = true; if (x && !mark[i - 1] && m[i - 1] >= least) { mark[i - 1] = 1; stack[top++] = i - 1; } if (x < OW - 1 && !mark[i + 1] && m[i + 1] >= least) { mark[i + 1] = 1; stack[top++] = i + 1; } if (y && !mark[i - OW] && m[i - OW] >= least) { mark[i - OW] = 1; stack[top++] = i - OW; } if (y < OH - 1 && !mark[i + OW] && m[i + OW] >= least) { mark[i + OW] = 1; stack[top++] = i + OW; } }
    return top;
  }
  // How much of a part of the picture [left, top, right, bottom] is somebody, and how much of that is the player.
  function within([l, t, r, b]) { let n = 0, a = 0, m = 0; for (let y = Math.max(0, Math.floor(t * OH)), Y = Math.min(OH, Math.ceil(b * OH)); y < Y; y++) for (let x = Math.max(0, Math.floor(l * OW)), X = Math.min(OW, Math.ceil(r * OW)); x < X; x++) { const i = y * OW + x, q = mine[i] >= 128; n++; if (q || anyone[i] >= 128) a++; if (q) m++; } return { someone: n ? a / n : 0, mine: a ? m / a : 0 }; }
  // The outline at the size of the copy it was found in. Where the model wavers, the colours of the picture say which side a dot is on.
  function sharp(m, px, w, h, wide, out) {
    for (let y = 0, o = 0; y < OH; y++) for (let x = 0; x < OW; x++, o += 3) { const i = (y * 2 * SW + x * 2) * 3, j = i + SW * 3; for (let c = 0; c < 3; c++) hue[o + c] = sight[i + c] + sight[i + 3 + c] + sight[j + c] + sight[j + 3 + c] + 2 >> 2; }
    for (let y = 0, o = 0; y < h; y++) { const v = Math.max(0, Math.min(OH - 1.001, (y + .5) * OH / h - .5)), b = Math.floor(v), g = v - b; for (let x = 0; x < w; x++, o++) {
      const u = Math.max(0, Math.min(OW - 1.001, (x + .5) * OW / w - .5)), a = Math.floor(u), f = u - a, i = b * OW + a, s = (m[i] * (1 - f) + m[i + 1] * f) * (1 - g) + (m[i + OW] * (1 - f) + m[i + OW + 1] * f) * g; if (s < 16 || s > 239) { out[o] = s; continue; }
      const p = (y * wide + x) * 4, R = px[p], G = px[p + 1], B = px[p + 2]; let n = 1e-6, k = 0;
      for (let j = Math.max(0, b - 1), J = Math.min(OH - 1, b + 2); j <= J; j++) for (let e = Math.max(0, a - 1), E = Math.min(OW - 1, a + 2); e <= E; e++) { const q = j * OW + e, dr = hue[q * 3] - R, dg = hue[q * 3 + 1] - G, db = hue[q * 3 + 2] - B, dx = e - u, dy = j - v, t = Math.exp(-(dr * dr + dg * dg + db * db) / 900 - (dx * dx + dy * dy) * .55); n += t; k += t * m[q]; }
      out[o] = (k + s * .02) / (n + .02); } }
    return out;
  }
  // The same dots and all within r of them, in `out`.
  function spread(m, least, r, out) {
    for (let y = 0; y < OH; y++) { let last = -99; const at = y * OW; for (let x = 0; x < OW; x++) { if (m[at + x] >= least) last = x; rows[at + x] = x - last <= r ? 1 : 0; } last = 999; for (let x = OW; x--;) { if (m[at + x] >= least) last = x; if (last - x <= r) rows[at + x] = 1; } }
    for (let x = 0; x < OW; x++) { let last = -99; for (let y = 0; y < OH; y++) { if (rows[y * OW + x]) last = y; out[y * OW + x] = y - last <= r ? 1 : 0; } last = 999; for (let y = OH; y--;) { if (rows[y * OW + x]) last = y; if (last - y <= r) out[y * OW + x] = 1; } } return out;
  }
  return { w: OW, h: OH, anyone, mine, load, look, within, sharp, spread, get ready() { return !!model; } };
})();
