// ================================================================ Café Terrace at Night
// Vincent van Gogh, Arles, mid-September 1888. Oil on canvas, 80.7 x 65.3 cm.
// He set his easel at the north-east corner of the Place du Forum and looked south: the café's terrace under
// its big yellow lantern on the left, the dark rue du Palais running away under the stars, a lit shop and a tree
// on the right. "A night painting without black", he told his sister.
// The world is laid out along the street: s is how far along it, r how far to the right of his eye, h how high.
const Terrace = (() => {
  const rnd = RNG(18880916), rr = (a, b) => a + rnd() * (b - a);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const EYE = V3(0, 1.6, 0);
  const PAINT = canvasOf(65.3, 80.7, 56, 2.74, EYE);
  const rgb = (r, g, b) => [r / 255, g / 255, b / 255];
  const pick = a => a[Math.floor(rnd() * a.length) % a.length];
  const jit = (c, k) => [clamp(c[0] * (1 + (rnd() - .5) * k), 0, 1), clamp(c[1] * (1 + (rnd() - .5) * k), 0, 1), clamp(c[2] * (1 + (rnd() - .5) * k), 0, 1)];
  const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.3 + 5, y * 2.3 - 3) * .28 + noise(x * 5.3 - 7, y * 5.3 + 1) * .12;

  // the street runs a few degrees to the right of straight ahead
  const ROT = 3 * DEG, CA = Math.cos(ROT), SA = Math.sin(ROT);
  const W = (s, r, h) => [r * CA + s * SA, h, -s * CA + r * SA];
  const WV = (s, r, h) => V3(r * CA + s * SA, h, -s * CA + r * SA);
  const AHEAD = [SA, 0, -CA], RIGHT = [CA, 0, SA];
  const sOf = (x, z) => x * SA - z * CA, rOf = (x, z) => x * CA + z * SA;

  // ---- the plan
  const FACADE = -2.5;                         // the café's front wall, and the houses after it down the left of the street
  const TER = { s0: 5.6, s1: 33, r0: -2.5, r1: .5, h: .12 };          // the terrace's boards
  const AWN = { s0: 6.2, s1: 31, hWall: 4.5, rOut: .4, hOut: 2.95, drop: .42 };   // the awning: from the wall, out and down
  const LANTERN = { s: 11, r: -1.8, h: 2.45 };
  // the right side of the street: open square near us, then houses from s 18, closing in a little
  const rightAt = s => s < 15 ? 99 : lerp(4.9, 4.5, smooth(15, 60, s));
  const LANT = WV(LANTERN.s, LANTERN.r, LANTERN.h);
  const SHOP = { s0: 15.4, s1: 23.5 };
  const TREE = { s: 13.5, r: 5, h: 8.6, crown: 2.7 };

  // ground: the square and the street are cobbled and flat; the terrace stands a step up
  function onTerrace(s, r) { return s > TER.s0 && s < TER.s1 && r > TER.r0 && r < TER.r1; }
  function landH(x, z) { const s = sOf(x, z), r = rOf(x, z); return onTerrace(s, r) ? TER.h : 0; }

  // how much of the lantern's light falls on a point: it is the one great source, and everything near it is painted in it
  function lanternLight(p) {
    const dx = p[0] - LANT.x, dy = p[1] - LANT.y, dz = p[2] - LANT.z, d = Math.hypot(dx, dy * 1.25, dz);
    // under the awning the light is boxed in and strong; out on the cobbles it spreads thin and turns violet-pink
    const s = sOf(p[0], p[2]), r = rOf(p[0], p[2]), under = s > AWN.s0 - 2 && s < AWN.s1 + 3 && r < AWN.rOut + 1.5 ? 1 : 0;
    return clamp(Math.pow(Math.max(0, 1 - d / (17 + 7 * under)), 1.3) * (1.15 + .35 * under), 0, 1);
  }

  // ---- the terrace's tables, and who sits at them. Each sitter has an hour after which they go home.
  const TABLES = [];
  [[6.4, -1.55], [6.4, -.5], [6.3, 1.25], [8.9, -1.75], [9.0, -.6], [10.2, 1.2], [11.4, -1.25], [11.8, -.4], [14.6, -1.7], [14.9, -.7], [18.3, -1.3], [18.6, -.4],
   [22.2, -1.6], [22.5, -.6], [26.4, -1.3], [26.8, -.45], [30.5, -1.0]].forEach(([s, r], i) => TABLES.push({ i, s, r, h: (onTerrace(s, r) ? TER.h : 0) + .74, rad: .34 + .04 * rnd() }));
  const SITTERS = [];
  TABLES.forEach(t => {
    const n = t.s > 25 ? (rnd() < .5 ? 1 : 2) : t.r > 0 ? (rnd() < .5 ? 0 : 1) : 1 + Math.floor(rnd() * 2.2);
    const used = [];
    for (let k = 0; k < n; k++) {
      let a; do { a = rnd() * TAU; } while (used.some(u => Math.abs(wrapPi(u - a)) < 1.2));
      used.push(a);
      const sR = t.rad + .38;
      SITTERS.push({ table: t.i, s: t.s + Math.cos(a) * sR, r: t.r + Math.sin(a) * sR, face: a + Math.PI, h: t.h - .74, leave: rr(.12, .97), hat: rnd() < .6, woman: rnd() < .35, seed: rnd() });
    }
  });
  // a man standing at the wall, and the waiter in white in the middle of it all
  const STANDER = { s: 9.6, r: -2.25, face: Math.PI / 2 - .3 };
  const WAITER = { s: 14.2, r: -1.25, face: Math.PI };
  // people in the street: they walk up and down it
  const WALKERS = [
    { s0: 14, s1: 34, r: 2.3, speed: .9, phase: .1, woman: true, colour: rgb(200, 96, 70) },
    { s0: 12, s1: 30, r: 3.5, speed: .8, phase: .55, woman: true, colour: rgb(96, 150, 104) },
    { s0: 12, s1: 30, r: 4.0, speed: .8, phase: .57, woman: false, colour: rgb(40, 44, 70) },
    { s0: 10, s1: 26, r: 2.2, speed: .7, phase: .8, woman: false, colour: rgb(214, 186, 70) },
    { s0: 30, s1: 60, r: 3.2, speed: 1.0, phase: .3, woman: false, colour: rgb(54, 56, 84) }
  ];
  const CARRIAGE = { s0: 38, s1: 96, r: .9, speed: 1.6 };

  // ---- the sky he saw. Stars as he placed them on the canvas: [u, v, size in degrees]
  const STARS_UV = [[.36, .003, 1.25], [.388, .04, .75], [.441, .038, .55], [.506, .072, 1.15], [.6, .015, .5], [.654, .012, .4], [.725, .022, 1.15], [.808, .08, .75],
    [.575, .09, .3], [.6, .1, .3], [.569, .128, .7], [.691, .112, 1.05], [.634, .19, 1.05], [.716, .165, .5], [.541, .241, 1.0], [.591, .268, .75], [.689, .225, .45],
    [.595, .32, .8], [.4325, .068, .3], [.756, .162, .35]];
  const skyDir = (u, v) => PAINT.ray(u, 1 - v);

