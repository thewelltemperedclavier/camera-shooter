// All sounds are made in code, so there is nothing to download.
let ac, noise, out;
export function unlock() {
  if (!ac) {
    try { navigator.audioSession.type = 'playback'; } catch { /* only Safari has it */ }      // be heard with the iPhone's silent switch on, as games with sound are
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  ac.resume();
}
function burst(at, len, freq, type, vol) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len);
  s.connect(f).connect(g).connect(out); s.start(at, Math.random() * .5, len);
}
function tone(at, len, from, to, vol, type = 'sine') {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len);
  o.connect(g).connect(out); o.start(at); o.stop(at + len);
}
const at = (f) => { if (ac && ac.state === 'running') f(ac.currentTime); };
export const shot = () => at(t => { burst(t, .05, 2500, 'highpass', .7); burst(t, .22, 900, 'lowpass', 1); tone(t, .14, 170, 45, .9); });
export const hit = () => at(t => tone(t + .02, .05, 1900, 1500, .35, 'square'));
export const kill = () => at(t => { tone(t + .02, .07, 1500, 1200, .4, 'square'); tone(t + .1, .16, 900, 600, .4, 'square'); });
export const reload = len => at(t => { for (const k of [.15, .62, .86]) { burst(t + len * k, .05, 1800, 'bandpass', 1); tone(t + len * k, .04, 420, 180, .3, 'square'); } });
export const boom = (wait = 0) => at(t => { t += wait; burst(t, .9, 420, 'lowpass', 1.6); burst(t, .12, 1800, 'highpass', .5); tone(t, .5, 110, 28, 1.2); });
export const charge = () => at(t => tone(t, .8, 320, 1300, .1, 'sawtooth'));
export const zap = () => at(t => { tone(t, .22, 1500, 240, .3, 'sawtooth'); burst(t, .1, 3000, 'highpass', .2); });
export const hurt = () => at(t => { tone(t, .2, 160, 60, 1, 'triangle'); burst(t, .15, 700, 'lowpass', .9); });
export const tick = () => at(t => tone(t, .08, 1000, 990, .25, 'square'));
export const ready = () => at(t => { tone(t, .1, 700, 700, .25, 'square'); tone(t + .12, .2, 1050, 1050, .25, 'square'); });
export const win = () => at(t => [523, 659, 784, 1047].forEach((f, i) => tone(t + i * .12, .35, f, f, .35, 'triangle')));
export const lose = () => at(t => [392, 330, 262].forEach((f, i) => tone(t + i * .2, .45, f, f * .97, .4, 'triangle')));
