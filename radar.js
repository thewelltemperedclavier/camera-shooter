// The radar: the player in the middle, always facing up. The rim turns with the phone, like a compass.
const REACH = 9;                                            // metres from the middle to the rim
export function drawRadar(canvas, { yaw, drones, shots, people, cone }) {
  const c = canvas.getContext('2d'), S = canvas.width, m = S / 2, R = m - 14; c.clearRect(0, 0, S, S); c.save(); c.translate(m, m);
  c.fillStyle = '#0b100f80'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
  const w = c.createRadialGradient(0, 0, 0, 0, 0, R); w.addColorStop(0, '#a9dcd666'); w.addColorStop(1, '#a9dcd614'); c.fillStyle = w; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, -Math.PI / 2 - cone / 2, -Math.PI / 2 + cone / 2); c.fill();      // what the camera sees
  c.strokeStyle = '#a9dcd640'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R / 2, 0, 7); c.stroke();
  c.strokeStyle = '#a9dcd6d0'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
  for (let i = 0; i < 24; i++) { const a = yaw + i * Math.PI / 12, big = i % 6 === 0; c.save(); c.rotate(a); c.fillStyle = big ? '#e9fffb' : '#a9dcd690'; c.fillRect(-1.5, -R - (big ? 9 : 0), 3, big ? 18 : 9); c.restore(); }
  const at = (a, d) => { const r = Math.min(1, d / REACH) * (R - 12); return [Math.sin(a) * r, -Math.cos(a) * r]; };
  c.fillStyle = '#fff'; for (const p of people) { const [x, y] = at(p.angle, p.dist); c.globalAlpha = p.down ? .35 : 1; c.fillRect(x - 6, y - 6, 12, 12); } c.globalAlpha = 1;
  for (const d of drones) { const [x, y] = at(d.angle, d.dist); c.save(); c.translate(x, y); if (d.hot) { c.strokeStyle = '#ff4530'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.stroke(); } c.rotate(Math.PI / 4); c.fillStyle = d.hot ? '#ff4530' : '#ef6a26'; c.strokeStyle = '#1a0b02'; c.lineWidth = 2; c.fillRect(-9, -9, 18, 18); c.strokeRect(-9, -9, 18, 18); c.restore(); }
  c.fillStyle = '#ff8a6a'; for (const s of shots) { const [x, y] = at(s.angle, s.dist); c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -13); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.fill(); c.restore();
}
