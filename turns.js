// Turning things with quaternions that are kept in lists: x, y, z, w, from the place `i` on. Used for the bones of the dead, where there are
// far too many of them for an object each.
export function mul(a, i, b, j, o, k) { const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; o[k] = aw * bx + ax * bw + ay * bz - az * by; o[k + 1] = aw * by - ax * bz + ay * bw + az * bx; o[k + 2] = aw * bz + ax * by - ay * bx + az * bw; o[k + 3] = aw * bw - ax * bx - ay * by - az * bz; }
// A direction, turned. The result is in R.
export const R = [0, 0, 0];
export function turned(q, i, x, y, z) { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), t = 2 * (a * y - b * x); R[0] = x + w * u + b * t - c * v; R[1] = y + w * v + c * u - a * t; R[2] = z + w * t + a * v - b * u; return R; }
// Turns about x, y and z, one after the other. The result is in Q.
export const Q = new Float32Array(4);
export function euler(x, y, z) { const a = Math.sin(x / 2), b = Math.cos(x / 2), c = Math.sin(y / 2), d = Math.cos(y / 2), e = Math.sin(z / 2), f = Math.cos(z / 2); Q[0] = a * d * f - b * c * e; Q[1] = b * c * f + a * d * e; Q[2] = b * d * e - a * c * f; Q[3] = b * d * f + a * c * e; return Q; }
const put = (o, k, x, y, z, w) => { const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1); o[k] = x * l; o[k + 1] = y * l; o[k + 2] = z * l; o[k + 3] = w * l; };
// The shortest turn that takes the direction a to the direction b.
export function arc(ax, ay, az, bx, by, bz, o, k) {
  const l = Math.sqrt((ax * ax + ay * ay + az * az) * (bx * bx + by * by + bz * bz)), w = l + ax * bx + ay * by + az * bz; if (!(l > 1e-9)) { put(o, k, 0, 0, 0, 1); return; }
  if (w < 1e-4 * l) { if (Math.abs(ax) > Math.abs(az)) put(o, k, -ay, ax, 0, 0); else put(o, k, 0, -az, ay, 0); return; } put(o, k, ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx, w); }
// A turn by an angle about a direction of length 1.
export function about(x, y, z, angle, o, k) { const s = Math.sin(angle / 2); put(o, k, x * s, y * s, z * s, Math.cos(angle / 2)); }
// How something is turned whose x points along a, and its y as nearly as it can along b.
export function stood(ax, ay, az, bx, by, bz, o, k) {
  let l = 1 / (Math.hypot(ax, ay, az) || 1); ax *= l; ay *= l; az *= l; const on = ax * bx + ay * by + az * bz; bx -= ax * on; by -= ay * on; bz -= az * on; l = 1 / (Math.hypot(bx, by, bz) || 1); bx *= l; by *= l; bz *= l; const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, sum = ax + by + cz;
  if (sum > 0) put(o, k, bz - cy, cx - az, ay - bx, 1 + sum); else if (ax > by && ax > cz) put(o, k, 1 + ax - by - cz, bx + ay, cx + az, bz - cy); else if (by > cz) put(o, k, bx + ay, 1 + by - ax - cz, cy + bz, cx - az); else put(o, k, cx + az, cy + bz, 1 + cz - ax - by, ay - bx);
}
// The turn that is left from a to b: b times a back.
export function change(a, i, b, j, o, k) { const ax = -a[i], ay = -a[i + 1], az = -a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; o[k] = bw * ax + bx * aw + by * az - bz * ay; o[k + 1] = bw * ay - bx * az + by * aw + bz * ax; o[k + 2] = bw * az + bx * ay - by * ax + bz * aw; o[k + 3] = bw * aw - bx * ax - by * ay - bz * az; }
// Part of the way from a to b.
export function between(a, i, b, j, t, o, k) { const s = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3] < 0 ? -t : t, g = 1 - t; put(o, k, a[i] * g + b[j] * s, a[i + 1] * g + b[j + 1] * s, a[i + 2] * g + b[j + 2] * s, a[i + 3] * g + b[j + 3] * s); }
