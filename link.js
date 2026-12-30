// Connects two phones directly to each other. There is no server: each phone shows the other a QR code
// holding what it needs to connect, so both must be on the same Wi-Fi or one phone's hotspot.
const VERSION = 'd1', CANDIDATES = 4;
const HEX = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/i, ICE = /^[A-Za-z0-9+/]{4,256}$/, ADDRESS = /^[0-9A-Za-z.:-]{3,80}$/;
const pack = hex => btoa(String.fromCharCode(...hex.split(':').map(h => parseInt(h, 16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = s => Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':');

// Code: version . o(ffer) or a(nswer) . match id . ufrag . password . fingerprint . address_port,address_port
function encode(kind, match, sdp) {
  const get = re => (sdp.match(re) || [])[1];
  const all = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gim)].map(m => [m[1], m[2]]);
  // Plain addresses first; .local names and IPv6 after, if there is room.
  const rank = a => /^\d+\./.test(a) ? 0 : a.endsWith('.local') ? 1 : 2;
  const list = all.filter(([a]) => !/^(127\.|::1$|fe80)/i.test(a)).sort((a, b) => rank(a[0]) - rank(b[0])).slice(0, CANDIDATES);
  if (!list.length) throw Object.assign(new Error('no network address'), { name: 'NoNetwork' });
  return [VERSION, kind, match, get(/^a=ice-ufrag:(\S+)/m), get(/^a=ice-pwd:(\S+)/m), pack(get(/^a=fingerprint:sha-256 (\S+)/im)), list.map(c => c.join('_')).join(',')].join('.');
}
// Codes come from a camera, so every part is checked before it is used. Returns null for anything else.
export function decode(text) {
  try {
    const code = text.includes('#') ? text.slice(text.indexOf('#') + 1) : text;
    const [version, kind, match, ufrag, pwd, print, ...rest] = code.split('.'), fingerprint = unpack(print);
    const list = rest.join('.').split(',').map(c => c.split('_'));
    if (version !== VERSION || !/^[oa]$/.test(kind) || !/^[a-z0-9]{6}$/.test(match) || !ICE.test(ufrag) || !ICE.test(pwd) || !HEX.test(fingerprint)) return null;
    if (!list.length || list.length > CANDIDATES || !list.every(([a, p, x]) => x === undefined && ADDRESS.test(a) && /^\d{1,5}$/.test(p) && +p < 65536)) return null;
    const sdp = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
      ...list.map(([a, p], i) => `a=candidate:${i + 1} 1 udp ${2122260223 - i * 256} ${a} ${p} typ host`),
      `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${fingerprint}`, `a=setup:${kind === 'o' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:65536', ''].join('\r\n');
    return { kind, match, sdp };
  } catch { return null; }
}

const gathered = pc => new Promise(done => {
  if (pc.iceGatheringState === 'complete') { done(); return; }
  const t = setTimeout(done, 3000);
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
});

const SILENT = 3500, GONE = 20000;     // ms without a word before the friend counts as quiet, and as lost
// events: { open(), message(data), quiet(isQuiet), lost() }
export class Link {
  constructor(events) {
    this.events = events; this.delay = 0; this.isOpen = false; this.closed = false; this.heard = 0; this.beatAt = 0; this.quiet = false;
    this.pc = new RTCPeerConnection({ iceServers: [] });
    this.channel = this.pc.createDataChannel('match', { negotiated: true, id: 1 });      // ordered and reliable
    this.channel.onopen = () => { if (this.closed) return; this.isOpen = true; this.heard = this.beatAt = performance.now(); this.timer = setInterval(() => this.beat(), 1000); this.beat(); events.open(); };
    this.channel.onclose = () => this.lose();
    this.channel.onmessage = e => this.receive(e.data);
  }
  // The first phone: returns the code to show.
  async offer() {
    this.match = Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'abcdefghijklmnopqrstuvwxyz012345'[n & 31]).join('');
    await this.pc.setLocalDescription(await this.pc.createOffer()); await gathered(this.pc);
    return encode('o', this.match, this.pc.localDescription.sdp);
  }
  // The second phone: takes the first phone's code and returns the reply to show.
  async answer(code) {
    this.match = code.match;
    await this.pc.setRemoteDescription({ type: 'offer', sdp: code.sdp });
    await this.pc.setLocalDescription(await this.pc.createAnswer()); await gathered(this.pc);
    return encode('a', this.match, this.pc.localDescription.sdp);
  }
  // The first phone again, once it has read the reply.
  accept(code) { return this.pc.setRemoteDescription({ type: 'answer', sdp: code.sdp }); }
  send(message) { if (this.isOpen && this.channel.readyState === 'open') this.channel.send(JSON.stringify(message)); }
  beat() {
    // After this phone has been asleep, give the friend a moment to be heard again.
    const now = performance.now(); if (now - this.beatAt > 3000) this.heard = Math.max(this.heard, now - SILENT); this.beatAt = now;
    const silence = now - this.heard, quiet = silence > SILENT;
    if (silence > GONE) { this.lose(); return; }
    if (quiet !== this.quiet) { this.quiet = quiet; this.events.quiet(quiet); }
    this.send({ k: 'ping', t: performance.now() });
  }
  receive(raw) {
    if (this.closed) return;
    this.heard = performance.now(); if (this.quiet) { this.quiet = false; this.events.quiet(false); }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.k === 'ping') this.send({ k: 'pong', t: m.t });
    else if (m.k === 'pong') { const d = performance.now() - m.t; if (d >= 0) this.delay = this.delay ? this.delay * .7 + d * .3 : d; }
    else this.events.message(m);
  }
  lose() { if (this.closed) return; const was = this.isOpen; this.close(); if (was) this.events.lost(); }
  close() { this.closed = true; this.isOpen = false; clearInterval(this.timer); try { this.channel.close(); this.pc.close(); } catch { /* already closed */ } }
}
