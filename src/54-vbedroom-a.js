// ================================================================ The Bedroom
// Vincent van Gogh, Arles, October 1888. Oil on canvas, 72 x 90 cm (first version).
// His own room upstairs in the Yellow House on Place Lamartine. He wanted the colour alone to say rest, or sleep:
// flat tints like a Japanese print, no shadows, the shutters closed. We stand in the doorway, where he set up his easel.
// The room really was crooked, a trapezoid, so it is built crooked here too; everything is placed from his canvas.
const Bedroom = (() => {
  const rnd = RNG(18881016), rr = (a, b) => a + rnd() * (b - a);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const EYE = V3(0, 1.6, 0);
  const PAINT = canvasOf(90, 72, 58, -18, EYE);
  const rgb = (r, g, b) => [r / 255, g / 255, b / 255];
  const pick = a => a[Math.floor(rnd() * a.length) % a.length];
  const jit = (c, k) => [clamp(c[0] * (1 + (rnd() - .5) * k), 0, 1), clamp(c[1] * (1 + (rnd() - .5) * k), 0, 1), clamp(c[2] * (1 + (rnd() - .5) * k), 0, 1)];
  const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.3 + 5, y * 2.3 - 3) * .28 + noise(x * 5.3 - 7, y * 5.3 + 1) * .12;
  const canvasAt = (u, v, d) => EYE.clone().addScaledVector(PAINT.ray(u, 1 - v), d);
  const planeAt = (u, v, h) => { const r = PAINT.ray(u, 1 - v); return EYE.clone().addScaledVector(r, (h - EYE.y) / r.y); };
  const wallZ = (u, v, z) => { const r = PAINT.ray(u, 1 - v); return EYE.clone().addScaledVector(r, (z - EYE.z) / r.z); };

  // ---- the room's plan: the window wall straight across, the side walls running in at odd angles
  const H = 3.05;                                                       // ceiling
  const BL = planeAt(.15, .52, 0);                                      // the far left corner, on the floor
  const ZB = BL.z;                                                      // the window wall
  const BR = (() => { const p = wallZ(.58, .3, ZB); return V3(p.x, 0, ZB); })();
  const NR = planeAt(.925, .745, 0);                                    // the right wall, by the door to the stairs
  const NL = planeAt(.015, .63, 0);                                     // the left wall, by the door to the guest room
  // a side wall as a line on the floor: from its far corner toward us, extended a little past where we stand
  const sideWall = (far, near) => { const d = near.clone().sub(far); d.y = 0; const L = d.length(); d.normalize(); return { far, near, dir: d, len: L + 2.2, n: V3(0, 0, 0) }; };
  const LW = sideWall(BL, NL), RW = sideWall(BR, NR);
  LW.n.set(LW.dir.z, 0, -LW.dir.x).multiplyScalar(-1); if (LW.n.x < 0) LW.n.negate();          // facing into the room
  RW.n.set(RW.dir.z, 0, -RW.dir.x); if (RW.n.x > 0) RW.n.negate();
  const onWall = (W, s, h) => W.far.clone().addScaledVector(W.dir, s).setY(h);
  // where a point of the canvas falls on a side wall
  const sideAt = (W, u, v) => {
    const r = PAINT.ray(u, 1 - v), n = W.n, t = (W.far.clone().sub(EYE)).dot(n) / r.dot(n);
    const p = EYE.clone().addScaledVector(r, t); return { p, s: p.clone().sub(W.far).setY(0).dot(W.dir), h: p.y };
  };
  const ZN = 1.2;                                                       // the wall behind us, with the doorway we stand in
  // the inside of the room, as a test: in front of the window wall, between the side walls, before the wall behind
  const sideOf = (W, p) => (p.x - W.far.x) * W.n.x + (p.z - W.far.z) * W.n.z;
  const inRoom = p => p.z > ZB + .01 && p.z < ZN - .01 && sideOf(LW, p) > .01 && sideOf(RW, p) > .01 && p.y > -.01 && p.y < H;

  // ---- what is on the window wall
  const WIN = (() => { const a = wallZ(.245, .285, ZB), b = wallZ(.39, .285, ZB); return { x0: a.x, x1: b.x, y0: a.y, y1: a.y + 1.42 }; })();
  const MIRROR = wallZ(.195, .16, ZB + .02);
  const LANDSCAPE = wallZ(.49, .14, ZB + .02);
  const PEGS = { a: wallZ(.415, .232, ZB + .03), b: wallZ(.575, .232, ZB + .03) };
  // the right wall: two portraits of his friends, two drawings; the door to the stairs near us
  const PICS = [[.665, .055, .085, .12, 'boch'], [.765, .035, .1, .1, 'milliet'], [.70, .2, .07, .1, 'drawing'], [.8, .2, .11, .08, 'drawing2']]
    .map(([u, v, w, h, kind]) => { const c = sideAt(RW, u, v); const e = sideAt(RW, u + w / 2, v); return { c: c.p, s: c.s, h: c.h, w: Math.abs(e.s - c.s) * 2, ht: h * 3.1, kind }; });
  const DOORR = (() => { const a = sideAt(RW, .935, .4); return { s0: a.s - .45, s1: a.s + .45, h: 2.15 }; })();
  const DOORL = (() => { const a = sideAt(LW, .03, .3); return { s0: a.s - .5, s1: a.s + .42, h: 2.15 }; })();
  const TOWEL = { p: onWall(LW, .32, 2.02) };
  // ---- the furniture
  // furniture stands where its legs meet his floor (his floor tilts up, so heights on the canvas would put it too far away)
  const TABLE = (() => { const f = planeAt(.255, .575, 0), c = f.clone().setY(.74).add(V3(0, 0, -.2)); return { c, w: .8, d: .5, h: .74 }; })();
  const CHAIR_B = planeAt(.405, .555, 0), CHAIR_F = planeAt(.075, .84, 0);
  // the bed: its foot from the canvas, its length along the right wall to the window wall
  const BED = (() => {
    const f1 = planeAt(.6, .815, 0), f2 = planeAt(.915, .77, 0), along = RW.dir.clone().negate();      // from the foot toward the head
    const len = Math.min(2.05, (f2.z - ZB - .08) / -along.z);
    return { f1, f2, along, len, h1: f1.clone().addScaledVector(along, len), h2: f2.clone().addScaledVector(along, len), mat: .6, foot: .98, head: 1.3 };
  })();
  const landH = () => 0;
  // the sun, when the shutters open: low, from beyond the window, falling into the room
  const SUN = V3(-.28, .42, -1).normalize();

