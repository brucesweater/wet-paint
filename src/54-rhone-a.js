// ================================================================ Starry Night Over the Rhône
// Vincent van Gogh, Arles, September 1888. Oil on canvas, 72.5 x 92 cm.
// He stood on the wharf on the east bank, a minute or two from the Yellow House, and looked across the river
// toward Trinquetaille. The gas lamps along the quays were new; their light comes across the water to us in columns.
// Here the world is laid out so that, from his eye, it falls where he put it: the town of Arles curving away on the left,
// the iron bridge on the horizon, the far bank on the right, two boats moored at the strand, two lovers walking on it.
const Rhone = (() => {
  const rnd = RNG(18880928), rr = (a, b) => a + rnd() * (b - a);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const EYE = V3(0, 6, 0);
  const PAINT = canvasOf(92, 72.5, 50, -2.67, EYE);
  const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.3 + 5, y * 2.3 - 3) * .28 + noise(x * 5.3 - 7, y * 5.3 + 1) * .12;
  const rgb = (r, g, b) => [r / 255, g / 255, b / 255];
  const pick = a => a[Math.floor(rnd() * a.length) % a.length];
  const jit = (c, k) => [clamp(c[0] * (1 + (rnd() - .5) * k), 0, 1), clamp(c[1] * (1 + (rnd() - .5) * k), 0, 1), clamp(c[2] * (1 + (rnd() - .5) * k), 0, 1)];

  // ---- the banks. Our bank's edge at the water, from far upstream on the right, along the strand in front of us,
  // then round the knee of the river on the left where the quay of Arles curves away toward the bridge.
  const EAST = [[900, -60], [420, -34], [200, -22], [60, -19], [16, -19.2], [8, -19.6], [4, -20.6], [0, -20.9], [-2.5, -19.6], [-4, -15], [-5.2, -9.5], [-6.5, -4.6], [-8, -3.2],
    [-11, -5], [-16, -12], [-23, -25], [-31, -42], [-37, -62], [-48, -100], [-60, -140], [-72, -180], [-82, -230], [-90, -300], [-95, -390], [-102, -480], [-110, -650], [-118, -1000], [-125, -2500]];
  const KNEE = 12;                               // EAST[KNEE] is where the strand ends and the quay wall begins
  const EASTP = EAST.concat([[-3000, -2500], [-3000, 3000], [3000, 3000], [3000, -60]]);
  // the far bank, Trinquetaille: from the west end of the bridge, round to the right
  const WEST = [[35, -375], [60, -360], [110, -328], [175, -300], [300, -285], [500, -268], [900, -262], [3000, -270]];
  const WESTP = WEST.concat([[3000, -2500], [-20, -2500], [-5, -1000], [10, -650], [25, -470]]);
  const BRIDGE = { a: V3(-95, 0, -390), b: V3(35, 0, -375), deck: 7.2 };
  const QUAY = -1.5, QUAY_H = 4.4, STRAND_H = 1.7;

  function inPoly(P, x, z) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; }
    return c;
  }
  // a line of points as a curve: where along it (s, in metres) is nearest to (x, z), and how far off it
  function line(P, from, to) {
    const pts = P.slice(from, to === undefined ? P.length : to + 1), cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = { pts, cum, len: cum[cum.length - 1] };
    L.at = (s, o) => {
      o = o || { x: 0, z: 0, tx: 1, tz: 0 };
      s = clamp(s, 0, L.len); let i = 1; while (i < pts.length - 1 && cum[i] < s) i++;
      const a = pts[i - 1], b = pts[i], f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), l = cum[i] - cum[i - 1] || 1;
      o.x = lerp(a[0], b[0], f); o.z = lerp(a[1], b[1], f); o.tx = (b[0] - a[0]) / l; o.tz = (b[1] - a[1]) / l;
      return o;
    };
    L.near = (x, z) => {
      let best = 1e9, bs = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
        const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz);
        if (d < best) { best = d; bs = cum[i - 1] + t * Math.sqrt(l2); }
      }
      return { d: best, s: bs };
    };
    return L;
  }
  const STRAND = line(EAST, 0, KNEE), ARC = line(EAST, KNEE), FAR = line(WEST, 0);
  // the waterline of the strand, as a function of x
  function waterZ(x) {
    const p = STRAND.pts;
    if (x >= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) if (x >= p[i][0]) { const f = (x - p[i][0]) / (p[i - 1][0] - p[i][0]); return lerp(p[i][1], p[i - 1][1], f); }
    return p[p.length - 1][1];
  }
  // the top of the quay wall round the knee: as high as our wharf at first, then low, a little above the water
  const wallTop = s => lerp(QUAY_H, 1.55, smooth(0, 70, s));
  // the rock Arles is built on rises behind its quay
  const townRise = s => 1.6 + 5.5 * smooth(30, 160, s) * (1 - .4 * smooth(380, 520, s));

  const gd = { k: 0, h: 0 };
  // kinds: 0 water, 1 the strand, 2 our wharf and the square behind it, 3 Arles round the knee, 4 Trinquetaille
  function ground(x, z, o) {
    o = o || gd;
    if (inPoly(EASTP, x, z)) {
      if (z >= QUAY) { o.k = 2; o.h = QUAY_H; return o; }
      if (x >= -8.5 && z < QUAY) {
        const zw = waterZ(x), t = sat((z - zw) / (QUAY - zw));
        o.k = 1; o.h = STRAND_H * Math.pow(t, 1.3) + .1 * fbm(x * .4, z * .4) * t * (1 - t) * 4; return o;
      }
      const n = ARC.near(x, z), inland = smooth(0, 45, n.d);
      o.k = 3; o.h = lerp(wallTop(n.s), Math.max(wallTop(n.s), townRise(n.s)), inland); return o;
    }
    if (inPoly(WESTP, x, z)) { const n = FAR.near(x, z); o.k = 4; o.h = 2.6 + 1.2 * smooth(10, 90, n.d); return o; }
    o.k = 0; o.h = 0; return o;
  }
  const landH = (x, z) => ground(x, z).h;
  // the point of the world under a point of the canvas (u from the left, v from the top), on the water or the land
  function canvasPoint(u, v) {
    const d = PAINT.ray(u, 1 - v);
    if (d.y > -1e-4) return null;
    let t = -EYE.y / d.y, h = 0;
    for (let i = 0; i < 5; i++) { const x = EYE.x + d.x * t, z = EYE.z + d.z * t; h = landH(x, z); t = (h - EYE.y) / d.y; }
    return V3(EYE.x + d.x * t, h, EYE.z + d.z * t);
  }

  // ---- the gas lamps: where each burns, how tall it stands, how much of the river it lights
  const LAMPS = [];
  function lamp(x, z, h, size, column, side) { const y = landH(x, z) + h; const L = { i: LAMPS.length, p: V3(x, y, z), foot: V3(x, landH(x, z), z), size, column, side, level: 1, target: 1 }; LAMPS.push(L); return L; }
  {
    // round the knee: on the parapet of the low quay of Arles
    const o = {};
    [[34, .9, .55], [52, .9, .7], [70, 1, .85], [90, 1, 1], [110, .9, .7], [131, 1.05, 1], [152, .9, .65], [175, 1.15, 1], [199, .9, .6], [224, 1, .8], [250, .85, .55], [278, 1.05, .9], [308, .8, .5], [338, .9, .7], [372, 1, .9]]
      .forEach(([s, size, col]) => { ARC.at(s, o); lamp(o.x + o.tz * 1.2, o.z - o.tx * 1.2, 3.6, size, col, 'arc'); });
    // along the bridge
    for (let i = 0; i < 7; i++) { const f = (i + .5) / 7; lamp(lerp(BRIDGE.a.x, BRIDGE.b.x, f), lerp(BRIDGE.a.z, BRIDGE.b.z, f) + 2.5, 0, .8, i % 2 ? .55 : .9, 'bridge').p.y = BRIDGE.deck + 3; }
    // the quay of Trinquetaille
    const w = {};
    for (let s = 14, k = 0; s < 640; s += 24 + 8 * Math.sin(k * 1.7), k++) { FAR.at(s, w); lamp(w.x + w.tz * 2.2, w.z - w.tx * 2.2, 3.6, s < 260 ? 1 : .85, s < 260 ? (k % 3 === 1 ? .5 : .95) : .6, 'west'); }
    // our own wharf, to the right of where he stood, and the square behind
    for (let x = 14; x < 170; x += 21) lamp(x, -.9, 3.6, 1, .9, 'quay');
    [[-20, 40], [26, 62], [-42, 96]].forEach(([x, z]) => lamp(x, z, 3.6, 1, 0, 'square'));
  }
  // he painted only a dozen columns strongly; most lamps throw a faint one. These are the strong ones, by where they stand from his eye.
  {
    const strong = [-23.9, -21.3, -15.5, -8.4, -3.1, 4.4, 9.7, 12, 24.4, 27.6, 30.1].map(a => a * DEG), used = new Set();
    for (const L of LAMPS) L.column *= L.side === 'quay' || L.side === 'square' ? .9 : .38;
    for (const a of strong) {
      let best = null, bd = 1e9;
      for (const L of LAMPS) { if (used.has(L) || L.side === 'quay' || L.side === 'square') continue; const d = Math.abs(Math.atan2(L.p.x - EYE.x, -(L.p.z - EYE.z)) - a); if (d < bd) { bd = d; best = L; } }
      if (best && bd < 2.5 * DEG) { used.add(best); best.column = 1.05; best.size = Math.max(best.size, 1.1); }
    }
  }
  // the lamp whose column the ride follows: on the far quay, just right of the boats as he saw them
  const RIDE_LAMP = LAMPS.filter(l => l.side === 'west').reduce((b, l) => Math.abs(Math.atan2(l.p.x, -l.p.z) - 7.5 * DEG) < Math.abs(Math.atan2(b.p.x, -b.p.z) - 7.5 * DEG) ? l : b);
  // the town's own lights, the windows, are kept apart: they never throw columns onto the river

  // ---- the stars, where he put them. Seven for the Plough; the rest scattered as he saw them.
  // [u, v, flower radius (deg), tint, petals]
  const PLOUGH_UV = [[.261, .162, 1.45], [.383, .119, 1.6], [.476, .141, 1.45], [.549, .168, 1.55], [.619, .229, 1.5], [.685, .204, 1.55], [.677, .122, 1.35]];
  const OTHERS_UV = [[.05, .183, 1.15], [.19, .11, .6], [.337, .226, .55], [.391, .258, .75], [.408, .34, .7], [.659, .338, .8], [.752, .341, .55], [.856, .296, 1.05], [.911, .192, 1.2],
    [.976, .223, 1.15], [.94, .349, .6], [.83, .15, .55], [.93, .035, .6], [.37, .015, .9], [.537, .012, .8], [.681, .014, .7], [.15, .06, .5], [.885, .07, .55], [.555, .29, .45], [.25, .33, .4]];
  const skyDir = (u, v) => PAINT.ray(u, 1 - v);

  // ---- what stands between the river and its reflection: walls of a given height along the banks.
  // A point of water seen from anywhere shows the bank, not the sky, if its mirror ray hits one of these first.
  const OCC = [];
  {
    const o = {};
    for (let s = 0; s < ARC.len - 10 && s < 900; s += s < 120 ? 20 : 45) { ARC.at(s, o); const a = [o.x, o.z]; ARC.at(Math.min(s + (s < 120 ? 20 : 45), ARC.len), o); OCC.push([a[0], a[1], o.x, o.z, Math.max(wallTop(s) + 1, s > 25 ? (s < 420 ? 15 : 8) : wallTop(s))]); }
    OCC.push([BRIDGE.a.x, BRIDGE.a.z, BRIDGE.b.x, BRIDGE.b.z, BRIDGE.deck + 1.5]);
    for (let i = 1; i < WEST.length; i++) OCC.push([WEST[i - 1][0], WEST[i - 1][1], WEST[i][0], WEST[i][1], i < 4 ? 11 : 8]);
    for (let i = 1; i <= 4; i++) OCC.push([STRAND.pts[i - 1][0], STRAND.pts[i - 1][1], STRAND.pts[i][0], STRAND.pts[i][1], QUAY_H + 3]);
  }
  const NOCC = OCC.length;

  // the river's surface: shared by every stroke laid on it and every reflection in it
  const G_RIVER = `
uniform float uChop, uFlow; uniform vec4 uRip[4];
// rings spreading from wherever the visitor touched the water: how high, and how hard the surface is broken there
vec2 ripples(vec2 p, float t){
  float h = 0., b = 0.;
  for (int i = 0; i < 4; i++) {
    vec4 r = uRip[i]; float age = t - r.z;
    if (r.w <= 0. || age < 0. || age > 9.) continue;
    float d = distance(p, r.xy), front = age*2.4, w = .45 + age*.24, a = (d - front)/w;
    float e = exp(-a*a*.6)*exp(-age*.38)*r.w*smoothstep(0., .3, age);
    h += e*cos(a*3.1); b += e*(.55 + .45*cos(a*5.))*1.9;
  }
  return vec2(h, b);
}
`;

