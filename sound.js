// All sounds are made in code, so there is nothing to download.
let ac, noise, out;
export function unlock() {
  if (!ac) {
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
