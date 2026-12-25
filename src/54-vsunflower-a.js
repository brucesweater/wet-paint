// ================================================================ Sunflowers
// Arles, August 1888: fifteen sunflowers in a vase, painted to hang in the Yellow House before Gauguin came.
// Yellow on yellow on yellow. Here the yellow table runs out to the horizon and the yellow wall is the whole sky,
// and the flowers, which are at every stage of their lives, turn to look at whatever you point at.
const Sunflowers = (() => {
  const rnd = RNG(18880822);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const A3 = v => [v.x, v.y, v.z];
  const rr = (a, b) => a + rnd() * (b - a);
  // the vase stands at the origin on the table; the eye is placed so that its foot, its middle and the table's edge
  // land where he put them on the canvas
  const D0 = 1.1, PITCH = 14.5;
  const PAINT = (() => {
    const tmp = canvasOf(73, 92.1, 45, PITCH, V3(0, 0, 0)), r = tmp.ray(.525, .036), k = D0 / -r.z;
    return canvasOf(73, 92.1, 45, PITCH, V3(-r.x * k, -r.y * k, D0));
  })();
  const EYE = PAINT.eye;
  // a point on the canvas at a depth (metres along the view) from the eye
  const at = (u, v, d) => { const r = PAINT.ray(u, v); return EYE.clone().addScaledVector(r, d / -r.z); };
  const PX = .73 / 800;                         // one pixel of his canvas, at the vase, in metres

  // ---- the vase: earthenware, ochre above, pale below, a blue line round its belly
  const VASE = [[.082, 0], [.104, .025], [.121, .07], [.127, .11], [.122, .16], [.104, .205], [.084, .238], [.081, .252], [.086, .262]];
  const VASE_H = .262, BELT = .108;
  const vaseR = y => { for (let i = 1; i < VASE.length; i++) if (y <= VASE[i][1]) { const a = VASE[i - 1], b = VASE[i], t = (y - a[1]) / (b[1] - a[1]); return lerp(a[0], b[0], t); } return VASE[VASE.length - 1][0]; };
  const MOUTH = V3(0, VASE_H - .01, 0);

  // ---- the fifteen: where each head is on his canvas (u, v), its size there in pixels, how far behind the vase,
  // which way it faces (yaw right, pitch up, relative to facing you), its stage of life (0 bud, .5 full flower, 1 seeds),
  // and how many petals (always a Fibonacci number)
  const SPEC = [
    { u: .578, v: .896, r: 88, dz: .12, yaw: 8, pitch: 22, s: .86, n: 34 },
    { u: .35, v: .822, r: 86, dz: .05, yaw: -12, pitch: 14, s: .86, n: 34 },
    { u: .43, v: .723, r: 78, dz: .1, yaw: 4, pitch: 6, s: .88, n: 34 },
    { u: .144, v: .723, r: 44, dz: -.02, yaw: -18, pitch: 4, s: .42, n: 21 },
    { u: .575, v: .649, r: 44, dz: -.05, yaw: 6, pitch: -6, s: .5, n: 21 },
    { u: .735, v: .74, r: 55, dz: .04, yaw: 72, pitch: -42, s: .72, n: 21 },
    { u: .9, v: .703, r: 66, dz: .08, yaw: 18, pitch: 4, s: .85, n: 34 },
    { u: .8, v: .535, r: 55, dz: 0, yaw: -48, pitch: 14, s: .55, n: 21 },
    { u: .265, v: .515, r: 46, dz: .02, yaw: -62, pitch: -22, s: .76, n: 21 },
    { u: .375, v: .56, r: 42, dz: .04, yaw: 44, pitch: -28, s: .76, n: 21 },
    { u: .5, v: .425, r: 92, dz: -.09, yaw: -4, pitch: 2, s: .82, n: 34 },
    { u: .62, v: .475, r: 84, dz: -.06, yaw: 10, pitch: 6, s: .82, n: 34 },
    { u: .475, v: .35, r: 84, dz: -.07, yaw: -2, pitch: -4, s: .8, n: 34 },
    { u: .205, v: .29, r: 40, dz: .02, yaw: -150, pitch: -55, s: .93, n: 21 },
    { u: .74, v: .29, r: 45, dz: -.04, yaw: 140, pitch: -50, s: .94, n: 21 }
  ];
  const NF = SPEC.length;
  const FLOWERS = SPEC.map((f, i) => {
    const d = D0 + f.dz, C = at(f.u, f.v, d), R = f.r * PX * d / D0;
    // facing you, then turned
    const toEye = EYE.clone().sub(C).normalize(), yaw = f.yaw * DEG, pitch = f.pitch * DEG;
    const F = toEye.clone().applyAxisAngle(V3(0, 1, 0), yaw);
    const side = V3(0, 1, 0).cross(F).normalize(); F.applyAxisAngle(side, -pitch).normalize();
    return Object.assign({ i, C, R, F, d }, f);
  });
  // a frame on a head: F out of its face, X and Y across it
  const headFrame = F => { const X = V3(0, 1, 0).cross(F); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); const Y = F.clone().cross(X).normalize(); return [X, Y]; };
  const landH = () => 0;
