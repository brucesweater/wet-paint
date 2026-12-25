(() => {
'use strict';
const $ = s => document.querySelector(s);
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const sat = x => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const wrapPi = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

// Each painting draws its random numbers from its own seeded stream, so every visitor gets the same pictures
// and hanging a new one never disturbs the others.
function RNG(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function h2(ix, iy) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), u), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), u), v) * 2 - 1;
}
const hex = n => [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Every sky is painted on the same dome: from a little below the horizon to straight overhead.
const SKY = { phi0: -12 * DEG, phi1: 90 * DEG };
SKY.range = SKY.phi1 - SKY.phi0;
const dirOf = (az, el) => { const c = Math.cos(el); return new THREE.Vector3(c * Math.sin(az), Math.sin(el), -c * Math.cos(az)); };
const azOf = d => Math.atan2(d.x, -d.z);
const elOf = d => Math.asin(clamp(d.y, -1, 1));

// A canvas: its size in centimetres, and the one eye it was seen from. Everything in a painting's world
// is placed against that rectangle. ray() turns a point on the canvas (0..1 from the left, 0..1 from the bottom)
// into a sight line; ground() says where that sight line meets a level floor.
function canvasOf(wCm, hCm, fovDeg, pitchDeg, eye) {
  const c = { w: wCm, h: hCm, aspect: wCm / hCm, fov: fovDeg * DEG, pitch: pitchDeg * DEG, eye };
  c.tanV = Math.tan(c.fov / 2); c.tanH = c.tanV * c.aspect;
  c.ray = (px, py) => {
    const x = (px * 2 - 1) * c.tanH, y = (py * 2 - 1) * c.tanV, co = Math.cos(c.pitch), s = Math.sin(c.pitch);
    return new THREE.Vector3(x, y * co + s, y * s - co).normalize();
  };
  c.ground = (px, py, h) => { const d = c.ray(px, py), t = ((h || 0) - eye.y) / d.y; return { x: eye.x + d.x * t, z: eye.z + d.z * t }; };
  return c;
}

const coarse = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = coarse ? { sky: 30000, land: .62, tex: 1024, size: 1.22 } : { sky: 50000, land: 1, tex: 2048, size: 1 };
const ARTS = [];        // the paintings on the wall, in hanging order
