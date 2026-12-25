// ================================================================ The Great Wave off Kanagawa
// Katsushika Hokusai, about 1831. Not a painting but a woodblock print, so nothing here is a brushstroke.
// Every surface is flat ink from one of a handful of carved cherry-wood blocks, rubbed onto washi paper,
// and held together by the lines of the key block, printed in the new Prussian blue.
const Kanagawa = (() => {
  const rnd = RNG(18310001);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const A3 = v => [v.x, v.y, v.z];
  // the eye: low in a trough off Kanagawa, looking west across the bay to Fuji
  const EYE = V3(0, 2.2, 0);
  const PAINT = canvasOf(37.9, 25.7, 50, 11.6, EYE);
  const at = (u, v, d) => { const r = PAINT.ray(u, v); return EYE.clone().addScaledVector(r, d / -r.z); };

  // ---- the great wave: one cross-section, swept along its crest
  // Each section is drawn in the wave's own frame: X the way it is running (out of the left of the picture,
  // toward the boats and toward us a little), Y up. The sections are stacked along the crest, which comes
  // toward us on the left and falls away quickly behind the curl.
  const BETA = 30 * DEG;
  const O = V3(-6.8, 0, -32);
  const DX = V3(Math.cos(BETA), 0, Math.sin(BETA)), CZ = V3(-Math.sin(BETA), 0, Math.cos(BETA));
  const NP = 20;
  // as he printed it: the back, the crest, the lip running out and over, its underside, the hollow face, the trough
  const CURL = [-19, -1.6, -14, 2.4, -9.6, 7.4, -6, 12.6, -2.8, 17.6, 0, 21.6, 3.8, 21.8, 7.4, 20.2, 10, 17.2, 11.2, 13.6,
    10.1, 11.0, 7.8, 12.0, 5.4, 14.3, 3.4, 15.9, 2.1, 13.6, 1.6, 9.4, 1.9, 5.2, 3.4, 1.6, 7.2, -.8, 14, -1.8];
  // a minute before: a smooth hill of water, the lip only a small hook at the crest
  const SWELL = [-19, -1.6, -14, 1, -9.6, 3.6, -6, 6.8, -2.8, 10, 0, 12];
  for (let i = 6; i <= 13; i++) SWELL.push(CURL[i * 2] * .12, 12 + (CURL[i * 2 + 1] - 21.6) * .12);
  SWELL.push(1.4, 9.8, 3.6, 7.6, 6.6, 5.2, 10.5, 2.8, 15.5, .6, 22, -1.6);
  // a moment after: the lip has come over and is falling into the trough
  const BREAK = [-19, -1.6, -14, 2.2, -9.6, 6.8, -6, 11.6, -2.8, 16, 0, 19.5, 4.6, 19.4, 8.8, 17.2, 12, 13.2, 13.4, 8.4,
    12.6, 3.6, 10.4, 2.0, 8.6, 3.8, 6.6, 7.4, 3.8, 8.6, 2.4, 6.2, 2.3, 3.2, 3.6, .9, 7, -.9, 14, -1.8];
  const U_CREST = 5 / 19, U_TIP = 9.5 / 19, U_THROAT = 13 / 19;

  // along the crest: c > 0 comes toward us on the left, c < 0 runs away behind the curl
  const C_NEAR = 38, C_FAR = -14;
  const hS = c => c > 0 ? Math.pow(1 - Math.min(1, c / C_NEAR), 1.9) : Math.pow(1 - Math.min(1, -c / -C_FAR), 1.35);
  const cfOf = c => { const k = c / (c > 0 ? 6.5 : 4.2); return Math.exp(-k * k); };
  // the near part of the crest swings away to the left, leaving the hollow under the curl open
  const xoOf = c => c > 0 ? -.42 * c : 0;
  const sxOf = h => .45 + .55 * h;
  const cOfS = s => s < .5 ? C_NEAR * Math.pow(1 - 2 * s, 1.5) : C_FAR * Math.pow(2 * s - 1, 1.5);

  // the profile of one section, for a moment w (0 a swell, .5 as printed, 1 falling)
  function morph(w, out) {
    const lo = w < .5, a = lo ? SWELL : CURL, b = lo ? CURL : BREAK, k = lo ? smooth(0, 1, w / .5) : smooth(0, 1, (w - .5) / .5);
    for (let i = 0; i < NP * 2; i++) out[i] = a[i] + (b[i] - a[i]) * k;
    return out;
  }
  // a smooth curve through the profile's points
  function crAt(p, u, out, o) {
    const f = clamp(u, 0, 1) * (NP - 1), i = Math.min(NP - 2, Math.floor(f)), t = f - i, i0 = Math.max(0, i - 1), i3 = Math.min(NP - 1, i + 2);
    const t2 = t * t, t3 = t2 * t;
    for (let k = 0; k < 2; k++) {
      const p0 = p[i0 * 2 + k], p1 = p[i * 2 + k], p2 = p[(i + 1) * 2 + k], p3 = p[i3 * 2 + k];
      out[(o || 0) + k] = .5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
    }
    return out;
  }
  // where a point of the section lands in the world
  const _pr = new Float32Array(NP * 2), _q = [0, 0];
  function section(c, w, out) { const h = hS(c); morph(w * cfOf(c), out); return h; }
  function toWorld(c, h, X, Y, out) {
    const sx = sxOf(h), x = X * sx + xoOf(c), y = Y * h - 2.2 * (1 - h);
    return out.set(O.x + DX.x * x + CZ.x * c, y, O.z + DX.z * x + CZ.z * c);
  }
  function wavePoint(c, u, w, out) { const h = section(c, w, _pr); crAt(_pr, u, _q); return toWorld(c, h, _q[0], _q[1], out || new THREE.Vector3()); }
  // in the wave's own frame: how far along the crest, and where across it
  function toLocal(p) { const dx = p.x - O.x, dz = p.z - O.z; return { c: dx * CZ.x + dz * CZ.z, x: dx * DX.x + dz * DX.z }; }

  // is this point inside the water of the great wave?
  const _poly = new Float32Array(84 * 2);
  function inWave(p, w) {
    const L = toLocal(p);
    if (L.c > C_NEAR - 1 || L.c < C_FAR + 1) return false;
    const h = section(L.c, w, _pr), sx = sxOf(h), xo = xoOf(L.c), n = 80;
    for (let i = 0; i <= n; i++) { crAt(_pr, i / n, _poly, i * 2); _poly[i * 2] = _poly[i * 2] * sx + xo; _poly[i * 2 + 1] = _poly[i * 2 + 1] * h - 2.2 * (1 - h); }
    _poly[(n + 1) * 2] = _poly[n * 2]; _poly[(n + 1) * 2 + 1] = -30; _poly[(n + 2) * 2] = _poly[0]; _poly[(n + 2) * 2 + 1] = -30;
    let inside = false;
    for (let i = 0, j = n + 2; i <= n + 2; j = i++) {
      const xi = _poly[i * 2], yi = _poly[i * 2 + 1], xj = _poly[j * 2], yj = _poly[j * 2 + 1];
      if ((yi > p.y) !== (yj > p.y) && L.x < (xj - xi) * (p.y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  // ---- the rest of the sea: a running chop, and three more waves, each a ridge with a sharp crest
  // (the right-hand wave the far boat is climbing, the one rolling under us on the left, and the little one
  // that stands up in front of the curl with foam on top, the same shape as Fuji)
  const RIDGES = [
    { A: [24, -75], B: [19, -14], h0: 2.5, h1: 12, wF: 18, wB: 16, pw: 1.5 },
    { A: [-15, -6], B: [1, -12], h0: 2.4, h1: 1.5, wF: 4.5, wB: 7, pw: 2 }
  ];
  RIDGES.forEach(r => { const ab = [r.B[0] - r.A[0], r.B[1] - r.A[1]], L = Math.hypot(ab[0], ab[1]); r.ab = ab; r.L2 = L * L; r.n = [ab[1] / L, -ab[0] / L]; });
  const LITTLE = { x: -2.4, z: -21, h: 4.4, R: 6.2 };
  function ridgeAt(r, x, z, t, out) {
    const px = x - r.A[0], pz = z - r.A[1], a = clamp((px * r.ab[0] + pz * r.ab[1]) / r.L2, 0, 1);
    const d = (px - r.ab[0] * a) * r.n[0] + (pz - r.ab[1] * a) * r.n[1], w = d < 0 ? r.wF : r.wB, k = Math.max(0, 1 - Math.abs(d) / w);
    const h = lerp(r.h0, r.h1, a) * Math.pow(k, r.pw) * smooth(0, .2, a) * (1 - smooth(.8, 1, a)) * (1 + .05 * Math.sin(t * .45 + a * 3));
    if (out) { out.a = a; out.d = d / w; }
    return h;
  }
  function chop(x, z, t) {
    const far = 1 - smooth(80, 260, Math.hypot(x, z));
    return far * (.32 * Math.sin(.23 * x + .11 * z + t * .8) + .22 * Math.sin(-.15 * x + .29 * z + t * 1.1) + .1 * Math.sin(.47 * x - .31 * z + t * 1.7));
  }
  function littleAt(x, z, t) { const r = Math.hypot(x - LITTLE.x, z - LITTLE.z) / LITTLE.R; return r >= 1 ? 0 : LITTLE.h * Math.pow(1 - r, 1.8) * (1 + .06 * Math.sin(t * .7)); }
  function seaH(x, z, t) { return -.7 + chop(x, z, t) + ridgeAt(RIDGES[0], x, z, t) + ridgeAt(RIDGES[1], x, z, t) + littleAt(x, z, t); }

  // ---- Fuji, far off across the bay, placed where he put it: small, in the trough, under the claws
  const FUJI = (() => { const b = at(.636, .28, 5000); return { x: b.x, z: b.z, H: 380, R: 370 }; })();

  // ---- the three oshiokuri-bune: fast boats taking fish to Edo, eight rowers each and two more at the bow
  // base pose: where it sits, which way its bow points (heading, pitch, roll)
  const BOATS = [
    { p: V3(-11.8, 4.05, -25), yaw: -104 * DEG, pitch: 13 * DEG, roll: -10 * DEG, len: 11.5, ph: 0 },
    { p: V3(2.9, -1.1, -16.9), yaw: -141 * DEG, pitch: 10 * DEG, roll: 6 * DEG, len: 12, ph: 2.1 },
    { p: V3(9.1, 2.5, -27.2), yaw: 9 * DEG, pitch: 20 * DEG, roll: -5 * DEG, len: 15, ph: 4.2, seats: .32 }
  ];
