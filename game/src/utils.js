// Small shared math helpers. Nothing in here knows about the game.

export const TAU = Math.PI * 2;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

// Shortest signed difference from angle a to angle b, in (-PI, PI].
export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function angleLerp(a, b, t) {
  return a + angleDiff(a, b) * t;
}

// A seedable RNG (mulberry32) so staged screenshot scenes and probes are
// reproducible; the live game reseeds it from the clock at boot.
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function randInt(rng, lo, hi) {
  return Math.floor(randRange(rng, lo, hi + 1));
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const r = Math.round(lerp(ca[0], cb[0], t));
  const g = Math.round(lerp(ca[1], cb[1], t));
  const bl = Math.round(lerp(ca[2], cb[2], t));
  return `rgb(${r},${g},${bl})`;
}

// Distance from a point to a filled disk sector (wedge): 0 when inside.
// Used for the fork-poke close-call maths.
export function sectorDistance(px, py, ox, oy, dir, halfAngle, radius) {
  const dx = px - ox;
  const dy = py - oy;
  const dc = Math.sqrt(dx * dx + dy * dy);
  if (dc < 0.0001) return 0;
  const a = Math.atan2(dy, dx);
  const da = Math.abs(angleDiff(dir, a));
  if (da <= halfAngle) {
    return dc <= radius ? 0 : dc - radius;
  }
  // Closest point sits on the nearer edge ray.
  const edgeDir = dir + (angleDiff(dir, a) > 0 ? halfAngle : -halfAngle);
  const proj = clamp(dx * Math.cos(edgeDir) + dy * Math.sin(edgeDir), 0, radius);
  const qx = ox + Math.cos(edgeDir) * proj;
  const qy = oy + Math.sin(edgeDir) * proj;
  return dist(px, py, qx, qy);
}
