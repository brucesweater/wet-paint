// ================================================================ Wheatfield with Crows
// Auvers-sur-Oise, July 1890. A double-square canvas: a field of wheat under a storm, three paths, and the crows.
// You stand where the three paths meet. The field rises in front of you to a crest, and over the crest there is
// nothing but the sky.
const Wheatfield = (() => {
  const rnd = RNG(18900710);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const A3 = v => [v.x, v.y, v.z];
  const rr = (a, b) => a + rnd() * (b - a);
  const EYE = V3(0, 1.6, 0);
  const PAINT = canvasOf(103, 50.5, 40, -2.9, EYE);
  // a direction in the sky, from a point on his canvas
  const skyDir = (u, v) => PAINT.ray(u, v);

  // ---- the three paths, as centre lines on the ground, with their widths
  // the middle one runs out ahead, swings right, turns back on itself and stops in the wheat;
  // the other two bend away out of the picture to the left and right
  const PATHS = [
    { name: 'middle', w0: 1.55, w1: .85, pts: [[0, 2.5], [.15, -3], [.7, -7], [1.4, -11], [2.1, -15], [2.2, -18.5], [1.4, -21.5], [.3, -23.2], [-.4, -23.8]] },
    { name: 'left', w0: 1.35, w1: 1.3, pts: [[-.3, 2], [-.9, -2], [-2.2, -4.6], [-4, -7], [-7, -9.4], [-12, -11], [-20, -12], [-34, -12.4], [-60, -11.5], [-90, -10]] },
    { name: 'right', w0: 1, w1: 1.2, pts: [[.4, 2], [.6, -2], [1.3, -4.6], [3, -5.6], [6, -6.2], [11, -6.8], [20, -7.2], [40, -7], [64, -6.2], [95, -5]] }
  ];
  // a smooth line through each path's points, sampled every half metre, with the distance walked so far
  PATHS.forEach(P => {
    const pts = P.pts, out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / .5));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(c => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
      }
    }
    out.push(pts[pts.length - 1].slice());
    let s = 0; P.line = out.map((p, i) => { if (i) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); return { x: p[0], z: p[1], s }; });
    P.len = s;
  });
  // How far a point is from the nearest path, which path, how far along it, how wide it is there, and which way it runs.
  // Worked out once onto a quarter-metre grid round the paths, so the field can ask it a few hundred thousand times.
  const GX0 = -100, GZ0 = -32, GS = .25, GW = 800, GH = 152, REACH = 3.2;
  const gD = new Float32Array(GW * GH).fill(99), gP = new Int8Array(GW * GH).fill(-1), gS = new Float32Array(GW * GH), gT = new Float32Array(GW * GH * 2);
  PATHS.forEach((P, pi) => {
    const L = P.line;
    for (let i = 0; i < L.length - 1; i++) {
      const a = L[i], b = L[i + 1], ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1, el = Math.sqrt(l2);
      const c0 = Math.floor((Math.min(a.x, b.x) - REACH - GX0) / GS), c1 = Math.ceil((Math.max(a.x, b.x) + REACH - GX0) / GS);
      const r0 = Math.floor((Math.min(a.z, b.z) - REACH - GZ0) / GS), r1 = Math.ceil((Math.max(a.z, b.z) + REACH - GZ0) / GS);
      for (let r = Math.max(0, r0); r <= Math.min(GH - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(GW - 1, c1); c++) {
        const x = GX0 + c * GS, z = GZ0 + r * GS, t = clamp(((x - a.x) * ex + (z - a.z) * ez) / l2, 0, 1);
        const d = Math.hypot(x - a.x - ex * t, z - a.z - ez * t), k = r * GW + c;
        if (d < gD[k]) { gD[k] = d; gP[k] = pi; gS[k] = a.s + (b.s - a.s) * t; gT[k * 2] = ex / el; gT[k * 2 + 1] = ez / el; }
      }
    }
  });
  const NONE = { d: 99, P: null, s: 0, w: 1, tx: 1, tz: 0 };
  function nearPath(x, z) {
    const c = Math.round((x - GX0) / GS), r = Math.round((z - GZ0) / GS);
    if (c < 0 || r < 0 || c >= GW || r >= GH) return NONE;
    const k = r * GW + c, pi = gP[k];
    if (pi < 0) return NONE;
    const P = PATHS[pi];
    return { d: gD[k], P, s: gS[k], w: lerp(P.w0, P.w1, gS[k] / P.len), tx: gT[k * 2], tz: gT[k * 2 + 1] };
  }
  // the end of the middle path, where it gives up
  const MID = PATHS[0], PATH_END = V3(MID.line[MID.line.length - 1].x, 0, MID.line[MID.line.length - 1].z);

  // ---- the ground: rising gently to a crest about a hundred metres off, then falling away out of sight;
  // the paths are worn a hand's depth into it
  function field(x, z) {
    const ahead = -z;
    let h = 3.2 * smooth(6, 112, ahead) - 7 * smooth(128, 200, ahead);
    h += (1.2 * Math.sin(x * .043 + 1.3) + .7 * Math.sin(x * .11 - .7) + .5 * Math.sin(x * .23 + 2.1)) * smooth(25, 90, ahead) * (1 - smooth(120, 170, ahead));
    h += .35 * noise(x * .025, z * .025) + .12 * noise(x * .09 + 3, z * .09);
    h -= .25 * smooth(4, 60, z);                                  // behind you the land drops a little toward the village
    return h;
  }
  const _lane = { d: 0 };
  function landH(x, z) {
    const h = field(x, z);
    const n = nearPath(x, z), half = n.w * .5;
    return h - .14 * (1 - smooth(half, half + .45, n.d));
  }
  // the wheat stands about a metre high, a little more in the dips
  const wheatH = (x, z) => 1.02 + .14 * noise(x * .07 + 9, z * .07) + .06 * Math.sin(x * .9 + z * .7);

  // ---- the clouds: two pale masses in the storm, where he put them
  const CLOUDS = [{ dir: skyDir(.26, .735), R: 3.9 }, { dir: skyDir(.59, .775), R: 5.4 }];
  CLOUDS.forEach(c => { c.az = azOf(c.dir); c.el = elOf(c.dir); });
