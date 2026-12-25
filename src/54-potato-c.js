  // ================================================================ the room, in paint
  class Strokes {
    constructor(cap) {
      this.cap = cap; this.n = 0;
      this.pos = new Float32Array(cap * 3); this.tan = new Float32Array(cap * 3); this.nor = new Float32Array(cap * 3);
      this.col = new Float32Array(cap * 4); this.size = new Float32Array(cap * 4); this.fx = new Float32Array(cap * 4);
    }
    add(p, t, n, c, len, wid, lie, w, fx) {
      if (this.n >= this.cap) return -1;
      const i = this.n++, tl = Math.hypot(t[0], t[1], t[2]) || 1, nl = Math.hypot(n[0], n[1], n[2]) || 1;
      this.pos.set([p[0], p[1], p[2]], i * 3); this.tan.set([t[0] / tl, t[1] / tl, t[2] / tl], i * 3); this.nor.set([n[0] / nl, n[1] / nl, n[2] / nl], i * 3);
      this.col.set([c[0], c[1], c[2], rnd()], i * 4); this.size.set([len, wid, lie, w || 0], i * 4); this.fx.set(fx || [-1, 1, 0, 0], i * 4);
      return i;
    }
    geo() {
      const g = quadGeo(), n = this.n;
      g.setAttribute('aPos', inst(this.pos.slice(0, n * 3), 3)); g.setAttribute('aTan', inst(this.tan.slice(0, n * 3), 3)); g.setAttribute('aNor', inst(this.nor.slice(0, n * 3), 3));
      g.setAttribute('aCol', inst(this.col.slice(0, n * 4), 4)); g.setAttribute('aSize', inst(this.size.slice(0, n * 4), 4)); g.setAttribute('aFx', inst(this.fx.slice(0, n * 4), 4));
      g.instanceCount = n;
      return g;
    }
  }
  class Base {
    constructor() { this.p = []; this.n = []; this.c = []; }
    tri(a, b, c, col) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.n.push(nx, ny, nz); this.c.push(...col); }
    }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
  }
  const A3 = v => [v.x, v.y, v.z];
  const add3 = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k), a[2] + b[2] * (k === undefined ? 1 : k)];
  const eyeDist = p => Math.hypot(p[0] - EYE.x, p[1] - EYE.y, p[2] - EYE.z);

  // ---- his tubes: greens and browns gone almost black, and the colour of a dusty potato where the lamp falls
  const C = {
    wall: [rgb(52, 66, 48), rgb(42, 56, 44), rgb(64, 76, 54), rgb(38, 48, 42), rgb(58, 62, 46)],
    beam: [rgb(40, 42, 38), rgb(54, 52, 44), rgb(34, 36, 34)],
    floor: [rgb(40, 38, 30), rgb(48, 46, 36), rgb(34, 36, 30), rgb(44, 48, 38)],
    table: [rgb(116, 128, 92), rgb(140, 148, 106), rgb(96, 110, 80), rgb(150, 150, 110)],
    skin: [rgb(160, 140, 84), rgb(140, 124, 74), rgb(118, 116, 72), rgb(108, 120, 80), rgb(170, 150, 94)],
    linen: [rgb(206, 210, 172), rgb(176, 192, 156), rgb(224, 218, 184), rgb(150, 172, 140)],
    potato: [rgb(232, 214, 152), rgb(212, 192, 132), rgb(244, 232, 184), rgb(196, 180, 120)],
    wood: [rgb(92, 76, 52), rgb(74, 62, 44), rgb(110, 92, 60)],
    post: [rgb(206, 188, 124), rgb(182, 168, 108), rgb(224, 204, 140)],
    brick: [rgb(96, 60, 48), rgb(78, 52, 44), rgb(112, 74, 56), rgb(64, 46, 42)],
    thatch: [rgb(120, 104, 70), rgb(96, 86, 60), rgb(140, 120, 80), rgb(80, 72, 52)],
    field: [rgb(70, 86, 56), rgb(92, 100, 66), rgb(60, 70, 52), rgb(110, 104, 76), rgb(80, 76, 60)],
    sand: [rgb(150, 140, 110), rgb(130, 122, 96), rgb(170, 158, 120)],
    leaf: [rgb(40, 56, 40), rgb(54, 70, 48), rgb(30, 42, 34)],
    win: [rgb(255, 210, 120), rgb(250, 190, 100)]
  };

  // Paint a flat patch, as many strokes as it takes from his eye. p0 a corner, eu ev its sides, n its face; k the spacing as an angle.
  function cover(S, p0, eu, ev, n, k, layers, colour, dir, o) {
    o = o || {};
    const lu = Math.hypot(...eu), lv = Math.hypot(...ev), nu = Math.max(1, Math.ceil(lu / 1.5)), nv = Math.max(1, Math.ceil(lv / 1.5)), mn = o.min || .022, lk = o.lk || 2.4, wk = o.wk || 1;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const c0 = add3(add3(p0, eu, (i + .5) / nu), ev, (j + .5) / nv), cell = Math.max(mn, k * Math.max(.5, eyeDist(c0)));
      const cnt = Math.round((lu / nu) * (lv / nv) / (cell * cell) * layers * Q.land + rnd());
      for (let m = 0; m < cnt; m++) {
        const a = (i + rnd()) / nu, b = (j + rnd()) / nv, p = add3(add3(p0, eu, a), ev, b), c2 = Math.max(mn, k * Math.max(.5, eyeDist(p)));
        if (o.skip && o.skip(p)) continue;
        S.add(p, dir(a, b, p), n, jit(colour(a, b, p), .16), c2 * lk * (.7 + .6 * rnd()), c2 * wk * (.75 + .5 * rnd()), o.lie === undefined ? 1 : o.lie, 0, o.fx || [-1, o.where === undefined ? 1 : o.where, 0, 0]);
      }
    }
  }
  const UP = [0, 1, 0], DOWN = [0, -1, 0];
  // a stroke direction that wanders round the vertical, the way he dragged a loaded brush down a wall
  const vert = () => [rr(-.35, .35), 1, rr(-.35, .35)];

  // ---- walls, floor, ceiling, beams
  const R = ROOM;
  function room(S, base) {
    const H = R.h, k = .0135, L = 1.25;
    const wallCol = (a, b, p) => { const g = .78 + .44 * fbm(p[0] * .9 + p[2] * .7, p[1] * 1.6); return pick(C.wall).map(v => v * g); };
    // the back wall, with the window and the bed in its alcove; the left and right walls; the wall behind us with the door
    const holes = (x, y) => (x > WIN.x0 && x < WIN.x1 && y > WIN.y0 && y < WIN.y1);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) {
      const x0 = lerp(R.x0, R.x1, i / 9), x1 = lerp(R.x0, R.x1, (i + 1) / 9), y0 = H * j / 6, y1 = H * (j + 1) / 6, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      if (holes(cx, cy) && holes(x0 + .01, y0 + .01) && holes(x1 - .01, y1 - .01)) continue;
      base.quad([x0, y0, R.z0], [x1, y0, R.z0], [x1, y1, R.z0], [x0, y1, R.z0], rgb(30, 38, 30));
    }
    // the window's surround, painted round the opening rather than over it
    const backPatch = (x0, x1, y0, y1) => cover(S, [x0, y0, R.z0 + .005], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, 1], k, L, wallCol, vert);
    backPatch(R.x0, WIN.x0, 0, H); backPatch(WIN.x1, R.x1, 0, H); backPatch(WIN.x0, WIN.x1, 0, WIN.y0); backPatch(WIN.x0, WIN.x1, WIN.y1, H);
    // fill the window hole in the base with exact edges
    base.quad([WIN.x0, 0, R.z0], [WIN.x1, 0, R.z0], [WIN.x1, WIN.y0, R.z0], [WIN.x0, WIN.y0, R.z0], rgb(30, 38, 30));
    base.quad([WIN.x0, WIN.y1, R.z0], [WIN.x1, WIN.y1, R.z0], [WIN.x1, H, R.z0], [WIN.x0, H, R.z0], rgb(30, 38, 30));
    for (const [x, nx] of [[R.x0, 1], [R.x1, -1]]) {
      base.quad([x, 0, R.z0], [x, 0, R.z1], [x, H, R.z1], [x, H, R.z0], rgb(28, 34, 28));
      cover(S, [x + nx * .005, 0, R.z0], [0, 0, R.z1 - R.z0], [0, H, 0], [nx, 0, 0], k, L, wallCol, vert);
    }
    // the wall behind us, round the open door
    base.quad([R.x0, 0, R.z1], [DOOR.x0, 0, R.z1], [DOOR.x0, H, R.z1], [R.x0, H, R.z1], rgb(28, 34, 28));
    base.quad([DOOR.x1, 0, R.z1], [R.x1, 0, R.z1], [R.x1, H, R.z1], [DOOR.x1, H, R.z1], rgb(28, 34, 28));
    base.quad([DOOR.x0, DOOR.h, R.z1], [DOOR.x1, DOOR.h, R.z1], [DOOR.x1, H, R.z1], [DOOR.x0, H, R.z1], rgb(28, 34, 28));
    for (const [x0, x1, y0, y1] of [[R.x0, DOOR.x0, 0, H], [DOOR.x1, R.x1, 0, H], [DOOR.x0, DOOR.x1, DOOR.h, H]]) cover(S, [x0, y0, R.z1 - .005], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, -1], k, L, wallCol, vert, { min: .03 });
    // floor of beaten earth and worn bricks
    base.quad([R.x0, 0, R.z0], [R.x1, 0, R.z0], [R.x1, 0, R.z1], [R.x0, 0, R.z1], rgb(30, 30, 26));
    cover(S, [R.x0, .004, R.z0], [R.x1 - R.x0, 0, 0], [0, 0, R.z1 - R.z0], UP, k * 1.1, 1.2, () => pick(C.floor), () => [rr(-1, 1), 0, rr(-.4, .4)]);
    // ceiling boards and the beams under them
    base.quad([R.x0, H, R.z0], [R.x1, H, R.z0], [R.x1, H, R.z1], [R.x0, H, R.z1], rgb(22, 24, 22));
    cover(S, [R.x0, H - .004, R.z0], [R.x1 - R.x0, 0, 0], [0, 0, R.z1 - R.z0], DOWN, k * 1.2, 1.1, () => pick(C.beam), () => [0, 0, 1]);
    for (let z = R.z0 + .45; z < R.z1; z += .72) {
      const y0 = H - .16, w = .07;
      for (const [p0, eu, ev, n] of [[[R.x0, y0, z + w], [R.x1 - R.x0, 0, 0], [0, .16, 0], [0, 0, 1]], [[R.x0, y0, z - w], [R.x1 - R.x0, 0, 0], [0, .16, 0], [0, 0, -1]], [[R.x0, y0, z - w], [R.x1 - R.x0, 0, 0], [0, 0, 2 * w], DOWN]]) {
        cover(S, p0, eu, ev, n, k * .9, 1.6, () => pick(C.beam), () => [1, 0, 0]);
        base.quad(p0, add3(p0, eu), add3(add3(p0, eu), ev), add3(p0, ev), rgb(20, 20, 18));
      }
    }
    // the post by the window, catching the lamp all down one side
    const Pz = POST.z, Px = POST.x, w = POST.w / 2;
    for (const [p0, eu, n] of [[[Px - w, 0, Pz + w], [2 * w, 0, 0], [0, 0, 1]], [[Px - w, 0, Pz - w], [0, 0, 2 * w], [-1, 0, 0]], [[Px + w, 0, Pz - w], [0, 0, 2 * w], [1, 0, 0]]]) {
      cover(S, p0, eu, [0, H, 0], n, k * .7, 2, () => pick(C.post), () => [rr(-.1, .1), 1, 0], { min: .018 });
      base.quad(p0, add3(p0, eu), add3(add3(p0, eu), [0, H, 0]), add3(p0, [0, H, 0]), rgb(60, 54, 36));
    }
    // the window: a dark frame of small panes, and the night through it
    const bars = [];
    for (let i = 0; i <= 3; i++) bars.push([[lerp(WIN.x0, WIN.x1, i / 3), WIN.y0, R.z0 + .02], [0, WIN.y1 - WIN.y0, 0]]);
    for (let j = 0; j <= 4; j++) bars.push([[WIN.x0, lerp(WIN.y0, WIN.y1, j / 4), R.z0 + .02], [WIN.x1 - WIN.x0, 0, 0]]);
    for (const [a, d] of bars) { const n = 40; for (let i = 0; i < n; i++) S.add(add3(a, d, (i + rnd()) / n), d, [0, 0, 1], jit(pick(C.beam), .2), .05, .022, 0, 0, [-1, 1, 0, 0]); }
    // the bed in its alcove: two dark doors in the wall, half open
    cover(S, [BED.x0, BED.y0, R.z0 + .01], [BED.x1 - BED.x0, 0, 0], [0, BED.y1 - BED.y0, 0], [0, 0, 1], k * .8, 1.6, (a) => a > .48 && a < .55 ? rgb(16, 18, 16) : pick(C.wood).map(v => v * .6), () => UP);
    // on the walls: the clock, the little print, the rack of spoons
    clock(S); print(S); rack(S);
  }
  function clock(S) {
    const c = A3(CLOCK), z = c[2] + .03;
    for (let i = 0; i < 220; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * .11; S.add([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, z], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1], jit(r > .085 ? pick(C.wood) : pick(C.linen), .1), .03, .014, 0, 0, [-1, 1, 0, 0]); }
    for (let h = 0; h < 12; h++) { const a = h / 12 * TAU; S.add([c[0] + Math.cos(a) * .075, c[1] + Math.sin(a) * .075, z + .005], [Math.cos(a), Math.sin(a), 0], [0, 0, 1], rgb(30, 30, 26), .014, .008, 0, 0, [-1, 1, 0, 0]); }
    S.add([c[0] + .02, c[1] + .015, z + .008], [.8, .5, 0], [0, 0, 1], rgb(24, 22, 20), .05, .01, 0, 0, [-1, 1, 0, 0]);
    S.add([c[0] - .005, c[1] + .03, z + .008], [-.15, 1, 0], [0, 0, 1], rgb(24, 22, 20), .07, .01, 0, 0, [-1, 1, 0, 0]);
    for (let i = 0; i < 70; i++) { const a = rr(-1.2, 1.2), r = rr(.11, .15); S.add([c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r, z - .005], [Math.cos(a), -Math.sin(a), 0], [0, 0, 1], jit(pick(C.wood), .2), .04, .02, 0, 0, [-1, 1, 0, 0]); }
    // its pendulum, swinging under it
    const piv = [c[0], c[1] - .12, z + .01]; U.uPivot.value.set(piv[0], piv[1], piv[2]);
    for (let i = 0; i < 26; i++) S.add([piv[0], piv[1] - i / 26 * .34, piv[2]], DOWN, [0, 0, 1], rgb(130, 112, 70), .03, .007, 0, 0, [-1, 1, 6, 0]);
    for (let i = 0; i < 40; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * .035; S.add([piv[0] + Math.cos(a) * r, piv[1] - .36 + Math.sin(a) * r, piv[2]], [1, 0, 0], [0, 0, 1], jit(rgb(190, 160, 90), .15), .02, .012, 0, 0, [-1, 1, 6, 0]); }
  }
  function print(S) {
    const c = A3(PRINT);
    for (let i = 0; i < 160; i++) { const a = rr(-.07, .07), b = rr(-.09, .09), edge = Math.abs(a) > .055 || Math.abs(b) > .075; S.add([c[0] + a, c[1] + b, c[2] + .02], UP, [0, 0, 1], jit(edge ? pick(C.wood) : Math.abs(a) < .008 || Math.abs(b - .02) < .008 ? rgb(60, 40, 30) : pick(C.linen).map(v => v * .7), .12), .025, .012, 0, 0, [-1, 1, 0, 0]); }
  }
  function rack(S) {
    const c = A3(RACK);
    for (let i = 0; i < 90; i++) S.add([c[0] + rr(-.18, .18), c[1] + rr(-.04, .04), c[2] + .02], [1, 0, 0], [0, 0, 1], jit(pick(C.wood), .2), .05, .02, 0, 0, [-1, 1, 0, 0]);
    for (let s = -2; s <= 2; s++) for (let i = 0; i < 18; i++) { const f = i / 18, x = c[0] + s * .075; S.add([x + rr(-.008, .008), c[1] + .03 + (f < .7 ? f * .2 : .14 + (f - .7) * .15), c[2] + .03], UP, [0, 0, 1], jit(f > .7 ? rgb(170, 160, 120) : pick(C.wood), .15), .035, f > .7 ? .03 : .012, 0, 0, [-1, 1, 0, 0]); }
  }

  // ---- the table, the chairs, the dish and the cups
  const T = TABLE;
  function table(S, base) {
    const top = T.h;
    base.quad([T.x0, top, T.z0], [T.x1, top, T.z0], [T.x1, top, T.z1], [T.x0, top, T.z1], rgb(60, 66, 46));
    cover(S, [T.x0, top + .004, T.z0], [T.x1 - T.x0, 0, 0], [0, 0, T.z1 - T.z0], UP, .006, 1.8, (a, b, p) => { const l = Math.exp(-Math.hypot(p[0] - DISH.x, p[2] - DISH.z) * 1.4); return mix3(pick(C.table), rgb(200, 204, 160), l * .35); }, () => [1, 0, rr(-.1, .1)], { min: .016 });
    for (const [p0, eu, n] of [[[T.x0, top - .05, T.z1], [T.x1 - T.x0, 0, 0], [0, 0, 1]], [[T.x0, top - .05, T.z0], [0, 0, T.z1 - T.z0], [-1, 0, 0]], [[T.x1, top - .05, T.z0], [0, 0, T.z1 - T.z0], [1, 0, 0]]]) {
      cover(S, p0, eu, [0, .05, 0], n, .006, 2, () => pick(C.wood), () => eu, { min: .014 });
      base.quad(p0, add3(p0, eu), add3(add3(p0, eu), [0, .05, 0]), add3(p0, [0, .05, 0]), rgb(40, 36, 26));
    }
    for (const [x, z] of [[T.x0 + .05, T.z1 - .05], [T.x1 - .05, T.z1 - .05], [T.x0 + .05, T.z0 + .05], [T.x1 - .05, T.z0 + .05]]) for (let i = 0; i < 26; i++) S.add([x + rr(-.02, .02), i / 26 * top, z + rr(-.02, .02)], UP, [0, 0, 1], jit(pick(C.wood), .2), .06, .03, 0, 0, [-1, 1, 0, 0]);
    // the dish, heaped with potatoes; each one is eaten in its turn as the meal goes on
    const d = A3(DISH);
    for (let i = 0; i < 380; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()); S.add([d[0] + Math.cos(a) * r * .2, d[1] - .005 + r * r * .02, d[2] + Math.sin(a) * r * .15], [-Math.sin(a), 0, Math.cos(a)], UP, jit(r > .85 ? rgb(110, 120, 100) : rgb(160, 170, 140), .1), .03, .014, 1, 0, [-1, 1, 0, 0]); }
    const NP = 16, spots = [];
    for (let i = 0; i < NP; i++) { let q; do { const a = rnd() * TAU, r = Math.sqrt(rnd()) * .13; q = [d[0] + Math.cos(a) * r, d[1] + .03 + (i > 10 ? .04 : 0), d[2] + Math.sin(a) * r * .75]; } while (spots.some(s => Math.hypot(s[0] - q[0], s[2] - q[2]) < .045 && Math.abs(s[1] - q[1]) < .03)); spots.push(q); }
    spots.sort((a, b) => b[1] - a[1]);                           // the top of the heap goes first
    spots.forEach((q, i) => {
      const rx = rr(.03, .042), ry = rr(.022, .03), rz = rr(.025, .034), when = (i + .5) / NP * .92;
      for (let k = 0; k < 46; k++) { const u = rnd() * TAU, v = Math.acos(rr(-1, 1)), n = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)]; S.add([q[0] + n[0] * rx, q[1] + n[1] * ry, q[2] + n[2] * rz], [-n[2], .3, n[0]], n, jit(pick(C.potato), .12), .022, .013, 0, when, [-1, 1, 5, 0]); }
    });
    // cups and saucers, with coffee in them
    for (const cp of CUPS) {
      const c = A3(cp);
      for (let i = 0; i < 60; i++) { const a = rnd() * TAU, r = rr(.02, .055); S.add([c[0] + Math.cos(a) * r, c[1] + .003, c[2] + Math.sin(a) * r * .8], [-Math.sin(a), 0, Math.cos(a)], UP, jit(pick(C.linen).map(v => v * .85), .1), .018, .01, 1, 0, [-1, 1, 0, 0]); }
      for (let i = 0; i < 50; i++) { const a = rnd() * TAU, h = rnd() * .045; S.add([c[0] + Math.cos(a) * .03, c[1] + .005 + h, c[2] + Math.sin(a) * .03], UP, [Math.cos(a), 0, Math.sin(a)], jit(pick(C.linen).map(v => v * .9), .1), .018, .012, 0, 0, [-1, 1, 0, 0]); }
      for (let i = 0; i < 12; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * .026; S.add([c[0] + Math.cos(a) * r, c[1] + .046, c[2] + Math.sin(a) * r], [1, 0, 0], UP, jit(rgb(50, 34, 22), .1), .016, .01, 1, 0, [-1, 1, 0, 0]); }
    }
  }
  function chair(S, x, z, face, h, low) {
    const f = [Math.sin(face), 0, Math.cos(face)], r = [Math.cos(face), 0, -Math.sin(face)], seat = low ? .36 : .45;
    const P = (a, b, y) => [x + r[0] * a + f[0] * b, y, z + r[2] * a + f[2] * b];
    for (let i = 0; i < 90; i++) S.add(P(rr(-.2, .2), rr(-.2, .2), seat), r, UP, jit(rgb(110, 100, 64), .15), .04, .02, 1, 0, [-1, 1, 0, 0]);
    for (const [a, b] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) for (let i = 0; i < 10; i++) S.add(P(a, b, i / 10 * seat), UP, f, jit(pick(C.wood).map(v => v * .6), .2), .06, .025, 0, 0, [-1, 1, 0, 0]);
    if (!low) for (const a of [-.19, .19]) for (let i = 0; i < 10; i++) S.add(P(a, -.2, seat + i / 10 * .45), UP, f, jit(pick(C.wood), .2), .06, .03, 0, 0, [-1, 1, 0, 0]);
  }

  // ---- people: bony, weathered, lit from the one lamp. Built from a few rounded parts, each covered in small strokes.
  const BODY = 0, HEADP = 1, ARM = 2, ARM2 = 3;
  function ell(S, c, r, frame, colour, n, who, part, w, extra) {
    const [Rr, Up, Fw] = frame;
    for (let i = 0; i < n; i++) {
      const u = rnd() * TAU, v = Math.acos(rr(-1, 1)), lx = Math.sin(v) * Math.cos(u), ly = Math.cos(v), lz = Math.sin(v) * Math.sin(u);
      let ox = lx * r[0], oy = ly * r[1], oz = lz * r[2], col = colour(lx, ly, lz);
      if (extra) { const e = extra(lx, ly, lz); oz += e; }
      const p = [c[0] + Rr[0] * ox + Up[0] * oy + Fw[0] * oz, c[1] + Rr[1] * ox + Up[1] * oy + Fw[1] * oz, c[2] + Rr[2] * ox + Up[2] * oy + Fw[2] * oz];
      const nn = [Rr[0] * lx + Up[0] * ly + Fw[0] * lz, Rr[1] * lx + Up[1] * ly + Fw[1] * lz, Rr[2] * lx + Up[2] * ly + Fw[2] * lz];
      const t = [Up[0] * .6 - nn[0] * .2 + Rr[0] * lz, Up[1] * .6 + Rr[1] * lz, Up[2] * .6 - nn[2] * .2 + Rr[2] * lz];
      const sz = Math.max(.006, Math.min(r[0], r[1], r[2]) * .14);
      S.add(p, t, nn, jit(col, .1), sz * 2 * (.7 + .6 * rnd()), sz * .9 * (.75 + .5 * rnd()), 0, 0, [who, 1, part, w]);
    }
  }
  // a limb or a body: a tube along a curve from a to b (through m), radius ra to rb
  function tube(S, a, m, b, ra, rb, colour, n, who, part) {
    for (let i = 0; i < n; i++) {
      const f = rnd(), g = 1 - f, c = [g * g * a[0] + 2 * g * f * m[0] + f * f * b[0], g * g * a[1] + 2 * g * f * m[1] + f * f * b[1], g * g * a[2] + 2 * g * f * m[2] + f * f * b[2]];
      const d = [2 * g * (m[0] - a[0]) + 2 * f * (b[0] - m[0]), 2 * g * (m[1] - a[1]) + 2 * f * (b[1] - m[1]), 2 * g * (m[2] - a[2]) + 2 * f * (b[2] - m[2])], dl = Math.hypot(...d) || 1;
      const t = [d[0] / dl, d[1] / dl, d[2] / dl], h = Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      let u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]]; const ul = Math.hypot(...u); u = u.map(x => x / ul);
      const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const th = rnd() * TAU, r = lerp(ra, rb, f), nn = [u[0] * Math.cos(th) + w[0] * Math.sin(th), u[1] * Math.cos(th) + w[1] * Math.sin(th), u[2] * Math.cos(th) + w[2] * Math.sin(th)];
      S.add([c[0] + nn[0] * r, c[1] + nn[1] * r, c[2] + nn[2] * r], t, nn, jit(colour(f), .12), Math.max(.02, r * .55) * (.7 + .6 * rnd()), Math.max(.009, r * .24) * (.75 + .5 * rnd()), 0, 0, [who, 1, part, f]);
    }
  }
  // a face: eye sockets in shadow, the nose and the cheekbones and the brow catching the light; big hands
  function faceCol(lx, ly, lz, p) {
    let c = pick(C.skin);
    if (lz < .15) return p.kind === 'girl' ? rgb(30, 26, 22) : rgb(60, 52, 36);              // the back of the head: hair, under a cap or bonnet
    const eye = Math.min(Math.hypot(lx - .36, ly - .12), Math.hypot(lx + .36, ly - .12));
    if (eye < .2 && lz > .55) c = c.map(v => v * (eye < .09 ? .22 : .42));
    if (ly > .22 && ly < .36 && lz > .65 && Math.abs(lx) < .6) c = mix3(c, rgb(214, 190, 120), .35);
    if (Math.abs(lx) < .12 && ly > -.32 && ly < .18 && lz > .82) c = mix3(c, rgb(236, 210, 140), .55);
    if (Math.abs(lx) < .2 && Math.abs(ly + .3) < .06 && lz > .8) c = c.map(v => v * .5);
    if (Math.min(Math.hypot(lx - .5, ly + .05), Math.hypot(lx + .5, ly + .05)) < .17 && lz > .5) c = mix3(c, rgb(210, 176, 106), .35);
    if (Math.min(Math.hypot(lx - .55, ly + .35), Math.hypot(lx + .55, ly + .35)) < .2 && lz > .4) c = c.map(v => v * .62);
    if (Math.abs(ly + .48) < .06 && Math.abs(lx) < .3 && lz > .7) c = c.map(v => v * .45);
    if (ly < -.5) c = mix3(c, rgb(120, 130, 90), .25);
    return c;
  }
  // the features, laid on over the skin in a few deliberate strokes, the way he built a head out of planes of light and dark
  function features(S, p, H, Rr, Up, Fh, hr) {
    const who = p.i, girl = p.kind === 'girl';
    if (girl) return;
    const at = (lx, ly, out) => { const lz = Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly)); return [H[0] + Rr[0] * lx * hr[0] + Up[0] * ly * hr[1] + Fh[0] * (lz * hr[2] + out), H[1] + Rr[1] * lx * hr[0] + Up[1] * ly * hr[1] + Fh[1] * (lz * hr[2] + out), H[2] + Rr[2] * lx * hr[0] + Up[2] * ly * hr[1] + Fh[2] * (lz * hr[2] + out)]; };
    const nrm = (lx, ly) => { const lz = Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly)); return add3(add3(Rr.map(v => v * lx), Up, ly), Fh, lz); };
    const dab = (lx, ly, out, dir, col, len, wid, n) => { for (let i = 0; i < (n || 3); i++) { const jx = lx + rr(-.04, .04), jy = ly + rr(-.03, .03); S.add(at(jx, jy, out), add3(Rr.map(v => v * dir[0]), Up, dir[1]), nrm(jx, jy), jit(col, .08), len * (.8 + .4 * rnd()), wid * (.8 + .4 * rnd()), 0, 0, [who, 1, HEADP, 0]); } };
    const dark = rgb(40, 44, 30), deep = rgb(26, 28, 20), lit = rgb(232, 206, 140), mid = rgb(170, 150, 96);
    for (const s of [-1, 1]) {
      dab(s * .36, .27, .006, [1, -.1 * s], lit, .03, .011, 4);                   // brow
      dab(s * .36, .1, -.004, [1, 0], deep, .024, .014, 5);                      // the socket in shadow
      dab(s * .38, .1, .002, [1, 0], rgb(150, 150, 120), .008, .006, 1);         // a glint of eye
      dab(s * .52, -.08, .004, [.3, 1], mid, .03, .013, 4);                     // cheekbone
      dab(s * .5, -.42, .002, [.4 * s, 1], dark, .035, .012, 3);                // hollow under it, down to the jaw
    }
    dab(0, -.05, .03, [0, 1], lit, .05, .012, 4);                                 // the ridge of the nose, catching the lamp
    dab(-.12, -.08, .02, [0, 1], dark, .04, .01, 3);                             // its shadow side
    dab(0, -.3, .012, [1, 0], deep, .03, .01, 2);                                // under the nose
    dab(0, -.47, .004, [1, .05], deep, .045, .009, 3);                           // the mouth
    dab(0, -.6, .004, [1, 0], mid, .035, .012, 2);                               // the lower lip and chin in the light
    if (p.name === 'old') { dab(0, .42, .004, [1, 0], dark, .05, .008, 3); dab(.2, -.75, .01, [1, .5], rgb(120, 120, 100), .04, .015, 4); }
  }
  const noseOut = (lx, ly, lz) => (lz > .78 && Math.abs(lx) < .16 && ly > -.34 && ly < .2 ? .04 * (1 - Math.abs(lx) / .16) * (1 - Math.abs(ly + .07) / .27) : 0) + (ly > .2 && ly < .36 && lz > .6 ? .008 : 0) - (Math.min(Math.hypot(lx - .36, ly - .12), Math.hypot(lx + .36, ly - .12)) < .16 && lz > .6 ? .012 : 0);
  function person(S, p) {
    const H = A3(p.head), F = A3(p.fwd), Rr = A3(p.right), Up = [0, 1, 0], who = p.i, girl = p.kind === 'girl';
    const tilt = p.tilt * DEG, Fh = [F[0] * Math.cos(tilt), Math.sin(tilt), F[2] * Math.cos(tilt)];
    const sc = girl ? .8 : 1, hr = [.082 * sc, .122 * sc, .098 * sc];
    // the head
    ell(S, H, hr, [Rr, Up, Fh], (lx, ly, lz) => faceCol(lx, ly, lz, p), girl ? 900 : 1900, who, HEADP, 0, noseOut);
    features(S, p, H, Rr, Up, Fh, hr);
    // its covering
    if (p.hat === 'cap') {
      ell(S, add3(H, [0, .075 * sc, -.015]), [.095, .05, .105], [Rr, Up, Fh], () => mix3(p.coat, rgb(60, 70, 66), .5), 700, who, HEADP, 0);
      for (let i = 0; i < 90; i++) { const a = rr(-1, 1), b = rnd(); S.add(add3(add3(add3(H, [0, .045, 0]), Fh, .1 + b * .06), Rr, a * .085), Rr, [0, 1, 0], jit(rgb(30, 34, 32), .2), .03, .016, 0, 0, [who, 1, HEADP, 0]); }
    } else if (p.hat === 'bonnet' || p.hat === 'bonnetR') {
      const lin = () => pick(C.linen);
      // a white cap over the crown and the back, a frill round the face, and its flaps down to the shoulders
      for (let i = 0; i < 1500; i++) {
        const u = rnd() * TAU, v = Math.acos(rr(-1, 1)), lx = Math.sin(v) * Math.cos(u), ly = Math.cos(v), lz = Math.sin(v) * Math.sin(u);
        if (lz > .45 && ly < .45) continue;
        const r = [.112, .135, .115], o = add3(add3(add3(H, [0, .025, -.02]), Rr, lx * r[0]), Up, ly * r[1]); const q = add3(o, Fh, lz * r[2]);
        const nn = add3(add3(Rr.map(v2 => v2 * lx), Up, ly), Fh, lz);
        S.add(q, add3(Up, Rr, lz), nn, jit(lin(), .1), .024, .012, 0, 0, [who, 1, HEADP, 0]);
      }
      for (let i = 0; i < 260; i++) { const a = rr(-1.4, 1.4), q = add3(add3(add3(H, Fh, .08 * Math.cos(a) + .03), Rr, Math.sin(a) * .1), Up, .02 + Math.cos(a) * .1); S.add(q, add3(Rr.map(v => v * Math.cos(a)), Up, -Math.sin(a)), Fh, jit(lin(), .1), .03, .02, 0, 0, [who, 1, HEADP, 0]); }
      for (const s of [-1, 1]) for (let i = 0; i < 160; i++) { const f = rnd(), q = add3(add3(add3(H, Rr, s * (.1 + f * .03)), Up, -.02 - f * .2), Fh, rr(-.08, .02)); S.add(q, Up, Rr.map(v => v * s), jit(lin(), .1), .035, .02, 0, 0, [who, 1, HEADP, 0]); }
    } else {
      // the girl: dark hair in a knot, which is all we see of her head
      ell(S, add3(H, [0, .02, -.02]), [.074, .09, .08], [Rr, Up, Fh], () => rgb(26, 24, 20), 700, who, HEADP, 0);
      ell(S, add3(add3(H, [0, .02, 0]), Fh, -.09), [.035, .035, .035], [Rr, Up, Fh], () => rgb(20, 18, 16), 60, who, HEADP, 0);
    }
    // the body, seated: shoulders under the head, hips behind and below
    const shoulder = add3(add3(H, [0, -.24 * sc, 0]), F, -.05), hip = add3(add3(H, [0, -.66 * sc, 0]), F, -.16);
    const coat = f => mix3(p.coat, [0, 0, 0], rnd() * .25);
    tube(S, hip, add3(add3(shoulder, hip, 1).map(v => v / 2), F, .02), shoulder, .17 * sc, .19 * sc, coat, girl ? 1300 : 2100, who, BODY);
    tube(S, add3(shoulder, [0, .04, 0]), add3(shoulder, [0, .09, 0]), add3(p.neck.toArray(), [0, 0, 0]), .14 * sc, .05, f => f > .6 ? pick(C.skin) : p.coat, 200, who, BODY);
    if (p.name === 'mother') for (let i = 0; i < 300; i++) { const a = rr(-1.3, 1.3), q = add3(add3(add3(shoulder, [0, .05 + rr(-.04, .04), 0]), F, Math.cos(a) * .13), Rr, Math.sin(a) * .16); S.add(q, Rr, F, jit(pick(C.linen), .1), .035, .02, 0, 0, [who, 1, BODY, 0]); }
    // arms: from the shoulder nearer each hand, bent at the elbow, the hand big and lit
    for (const [hand, part] of [[A3(p.hand), ARM], [A3(p.hand2), ARM2]]) {
      const sideK = Math.sign((hand[0] - shoulder[0]) * Rr[0] + (hand[2] - shoulder[2]) * Rr[2]) || 1, sh = add3(shoulder, Rr, sideK * .18 * sc);
      const elbow = add3(add3(sh, hand, 1).map(v => v / 2), [0, -.16, 0]);
      tube(S, sh, elbow, hand, .052 * sc, .038 * sc, f => f > .86 ? pick(C.skin) : p.coat, 1100, who, part);
      ell(S, hand, [.045, .03, .055], [Rr, Up, F], (lx, ly, lz) => ly > .3 ? pick(C.skin).map(v => v * 1.15) : pick(C.skin).map(v => v * .75), 320, who, part, 1);
      // and what the hand holds
      if (p.name === 'man' && part === ARM || p.name === 'wife' && part === ARM) for (let i = 0; i < 14; i++) S.add(add3(hand, [-.01 * i, -.006 * i, .005 * i]), [1, .5, -.4], UP, rgb(40, 38, 34), .02, .006, 0, 0, [who, 1, part, 1]);
      if (p.name === 'old' && part === ARM) cupIn(S, hand, who, part);
      if (p.name === 'mother' && part === ARM) kettle(S, hand, who, part);
    }
    // legs under the table, and a skirt for the women
    const knee = add3(add3(hip, F, .42), [0, -.06, 0]);
    if (p.kind === 'woman') tube(S, hip, add3(knee, [0, -.1, 0]), [hip[0] + F[0] * .32, .02, hip[2] + F[2] * .32], .2, .3, () => mix3(p.coat, rgb(30, 40, 50), .4), 1300, who, BODY);
    else for (const s of [-1, 1]) { const h2 = add3(hip, Rr, s * .1), k2 = add3(knee, Rr, s * .12); tube(S, h2, add3(add3(h2, k2, 1).map(v => v / 2), [0, .02, 0]), k2, .08, .07, () => mix3(p.coat, rgb(20, 20, 20), .3), 380, who, BODY); tube(S, k2, add3(k2, [0, -.2, 0]), [k2[0], .04, k2[2]], .06, .06, () => mix3(p.coat, rgb(20, 20, 20), .4), 260, who, BODY); }
    chair(S, hip[0] - F[0] * .05, hip[2] - F[2] * .05, p.fy, hip[1] - .15, girl);
  }
  function cupIn(S, hand, who, part) {
    const c = add3(hand, [.02, .05, .02]);
    for (let i = 0; i < 70; i++) { const a = rnd() * TAU, h = rnd() * .06; S.add([c[0] + Math.cos(a) * .033, c[1] + h - .02, c[2] + Math.sin(a) * .033], UP, [Math.cos(a), 0, Math.sin(a)], jit(pick(C.linen), .1), .02, .013, 0, 0, [who, 1, part, 1]); }
  }
  // the coffee pot in her hand, its spout over the cups; the coffee runs while she pours
  function kettle(S, hand, who, part) {
    const c = add3(hand, [-.02, -.11, .04]);
    for (let i = 0; i < 900; i++) { const u = rnd() * TAU, v = Math.acos(rr(-1, 1)), n = [Math.sin(v) * Math.cos(u), Math.cos(v) * .9, Math.sin(v) * Math.sin(u)]; S.add([c[0] + n[0] * .09, c[1] + n[1] * .1, c[2] + n[2] * .09], [-n[2], .4, n[0]], n, jit(i % 6 === 0 ? rgb(230, 210, 140) : rgb(110, 110, 70), .15), .022, .012, 0, 0, [who, 1, part, 1]); }
    for (let i = 0; i < 120; i++) { const a = rnd() * TAU; S.add([c[0] + Math.cos(a) * .05, c[1] + .1 + rnd() * .03, c[2] + Math.sin(a) * .05], [Math.cos(a + 1.5), 0, Math.sin(a + 1.5)], UP, jit(rgb(70, 70, 50), .15), .02, .012, 0, 0, [who, 1, part, 1]); }
    const sp0 = add3(c, [-.08, .02, .01]), sp1 = add3(c, [-.16, .06, .02]);
    for (let i = 0; i < 40; i++) { const f = rnd(); S.add([lerp(sp0[0], sp1[0], f), lerp(sp0[1], sp1[1], f), lerp(sp0[2], sp1[2], f)], [-1, .4, 0], UP, rgb(80, 70, 48), .025, .014, 0, 0, [who, 1, part, 1]); }
    const cup = A3(CUPS[2]);
    for (let i = 0; i < 40; i++) { const f = (i + rnd()) / 40; S.add([lerp(sp1[0], cup[0], f), lerp(sp1[1], cup[1] + .05, f) + Math.sin(f * Math.PI) * .02, lerp(sp1[2], cup[2], f)], [cup[0] - sp1[0], cup[1] - sp1[1], cup[2] - sp1[2]], UP, rgb(70, 46, 26), .03, .007, 0, 0, [who, 1, 7, 1]); }
    KETTLE_SPOUT.set(sp1[0], sp1[1], sp1[2]);
  }
  const KETTLE_SPOUT = V3(0, 0, 0);

  // ---- the lamp: a shade like a flat hat, its underside blazing; a glass globe under it with the flame inside
  function lamp(S) {
    const g = A3(LAMP0);
    for (let i = 0; i < 900 * (.6 + .4 * Q.land); i++) {
      const a = rnd() * TAU, f = Math.sqrt(rnd()), r = .03 + f * .22, y = g[1] + .2 - f * .075, under = rnd() < .55;
      const n = under ? [Math.cos(a) * .3, -1, Math.sin(a) * .3] : [Math.cos(a) * .4, 1, Math.sin(a) * .4];
      S.add([g[0] + Math.cos(a) * r, y + (under ? -.006 : .006), g[2] + Math.sin(a) * r], [Math.cos(a), -.3, Math.sin(a)], n, under ? jit(mix3(rgb(250, 236, 160), rgb(230, 200, 120), f), .08) : jit(rgb(40, 44, 36), .2), .035, .018, 0, 0, [-1, under ? 2 : 1, 4, 0]);
    }
    for (let i = 0; i < 520; i++) {
      const u = rnd() * TAU, v = Math.acos(rr(-.8, 1)), n = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)], hi = Math.abs(u - .9) < .25 && n[1] < .6;
      S.add([g[0] + n[0] * .095, g[1] + n[1] * .1, g[2] + n[2] * .095], [-n[2], .5, n[0]], n, hi ? rgb(230, 220, 170) : jit(rgb(70, 76, 52), .2), .03, .014, 0, 0, [-1, hi ? 2 : 1, 4, 0]);
    }
    for (let i = 0; i < 80; i++) { const a = rnd() * TAU, r = rnd() * .02; S.add([g[0] + Math.cos(a) * r, g[1] - .005 + rnd() * .05, g[2] + Math.sin(a) * r], UP, [0, 0, 1], jit(rnd() < .5 ? rgb(255, 240, 180) : rgb(255, 200, 90), .05), .025, .012, 0, 0, [-1, 2, 4, 0]); }
    for (let i = 0; i < 60; i++) { const y = lerp(g[1] + .2, HOOK.y, i / 60); S.add([g[0], y, g[2]], UP, [0, 0, 1], rgb(30, 30, 28), .03, .006, 0, 0, [-1, 1, 4, 0]); }
  }
  function lampGlow() {
    const g = quadGeo(), list = [];
    list.push([LAMP0.x, LAMP0.y + .01, LAMP0.z, .13, .7, 1], [LAMP0.x, LAMP0.y + .03, LAMP0.z, .5, .14, 1]);
    // steam: off the dish, off the cups
    for (let i = 0; i < 70; i++) list.push([DISH.x + rr(-.12, .12), DISH.y + .06, DISH.z + rr(-.08, .08), 0, 0, 0]);
    for (const cp of CUPS) for (let i = 0; i < 10; i++) list.push([cp.x + rr(-.015, .015), cp.y + .06, cp.z + rr(-.015, .015), 0, 0, .1]);
    const n = list.length, P = new Float32Array(n * 3), Rn = new Float32Array(n * 4), K = new Float32Array(n * 4);
    list.forEach((l, i) => {
      P.set(l.slice(0, 3), i * 3);
      if (l[5] === 1) { Rn.set([l[3], l[4], 0, 0], i * 4); K.set([1, 0, 0, 0], i * 4); }
      else { Rn.set([rnd(), rnd(), rnd(), rnd()], i * 4); K.set([0, l[5] > 0 ? 1 : 0, 0, 0], i * 4); }
    });
    g.setAttribute('aPos', inst(P, 3)); g.setAttribute('aRnd', inst(Rn, 4)); g.setAttribute('aKind', inst(K, 4)); g.instanceCount = n;
    return g;
  }

  // ---- outside: the cottage from without, the fields of Nuenen under the moon, the old tower
  function outside(S, base) {
    const Hx = HOUSE, E = Hx.eave;
    // walls of dark brick, the door's light spilling out, the back window glowing
    const faces = [[[Hx.x0, 0, Hx.z1], [Hx.x1 - Hx.x0, 0, 0], [0, 0, 1]], [[Hx.x1, 0, Hx.z0], [Hx.x0 - Hx.x1, 0, 0], [0, 0, -1]], [[Hx.x0, 0, Hx.z0], [0, 0, Hx.z1 - Hx.z0], [-1, 0, 0]], [[Hx.x1, 0, Hx.z1], [0, 0, Hx.z0 - Hx.z1], [1, 0, 0]]];
    // each wall in panels, leaving the door and the window open; the wall's thickness round them
    const openAt = (n, x, y) => (n[2] > .5 && x > DOOR.x0 && x < DOOR.x1 && y < DOOR.h) || (n[2] < -.5 && x > WIN.x0 && x < WIN.x1 && y > WIN.y0 && y < WIN.y1);
    for (const [p0, eu, n] of faces) {
      const L = Math.hypot(...eu), steps = Math.ceil(L / .2), u = eu.map(v => v / L);
      const xs = [], ys = [0, WIN.y0, WIN.y1, DOOR.h, E].sort((a, b) => a - b);
      for (let i = 0; i <= steps; i++) xs.push(i / steps * L);
      for (const e of [DOOR.x0, DOOR.x1, WIN.x0, WIN.x1]) { const t = (e - p0[0]) / (u[0] || 1e-9); if (Math.abs(u[0]) > .5 && t > 0 && t < L) xs.push(t); }
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) {
        if (xs[i] - xs[i - 1] < 1e-4 || ys[j] - ys[j - 1] < 1e-4) continue;
        const a = add3(p0, u, xs[i - 1]), b = add3(p0, u, xs[i]), mx = (a[0] + b[0]) / 2, my = (ys[j - 1] + ys[j]) / 2;
        if (openAt(n, mx, my)) continue;
        base.quad([a[0], ys[j - 1], a[2]], [b[0], ys[j - 1], b[2]], [b[0], ys[j], b[2]], [a[0], ys[j], a[2]], rgb(40, 30, 26));
      }
      cover(S, add3(p0, n, .01), eu, [0, E, 0], n, .012, 1.2, () => pick(C.brick), () => [1, rr(-.1, .1), 0], { where: 0, min: .075, fx: null, skip: p => openAt(n, p[0], p[1]) });
    }
    // the reveals: the thickness of the wall round the door and the window
    for (const [x, nx] of [[DOOR.x0, 1], [DOOR.x1, -1]]) { base.quad([x, 0, R.z1], [x, 0, Hx.z1], [x, DOOR.h, Hx.z1], [x, DOOR.h, R.z1], rgb(40, 34, 28)); cover(S, [x + nx * .005, 0, R.z1], [0, 0, Hx.z1 - R.z1], [0, DOOR.h, 0], [nx, 0, 0], .01, 1.4, () => pick(C.wall), () => UP, { min: .03 }); }
    base.quad([DOOR.x0, DOOR.h, R.z1], [DOOR.x1, DOOR.h, R.z1], [DOOR.x1, DOOR.h, Hx.z1], [DOOR.x0, DOOR.h, Hx.z1], rgb(40, 34, 28));
    for (const x of [WIN.x0, WIN.x1]) base.quad([x, WIN.y0, Hx.z0], [x, WIN.y0, R.z0], [x, WIN.y1, R.z0], [x, WIN.y1, Hx.z0], rgb(30, 30, 26));
    for (const y of [WIN.y0, WIN.y1]) base.quad([WIN.x0, y, Hx.z0], [WIN.x1, y, Hx.z0], [WIN.x1, y, R.z0], [WIN.x0, y, R.z0], rgb(30, 30, 26));
    // the thatch: two steep slopes, each straw stroke running down the fall of the roof
    const mid = (Hx.x0 + Hx.x1) / 2;
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? Hx.x0 - .5 : Hx.x1 + .5, p0 = [x0, E - .35, Hx.z0 - .5], up = [mid - x0, Hx.ridge - (E - .35), 0], along = [0, 0, Hx.z1 - Hx.z0 + 1], n = [s * (Hx.ridge - E) / 3, 1, 0];
      base.quad(p0, add3(p0, along), add3(add3(p0, along), up), add3(p0, up), rgb(40, 34, 24));
      cover(S, p0, along, up, n, .016, 1.2, () => pick(C.thatch), () => up.map(v => -v), { where: 0, min: .1, lk: 3, wk: .7 });
    }
    for (const [z, nz] of [[Hx.z0 - .5, -1], [Hx.z1 + .5, 1]]) {
      base.tri([Hx.x0 - .5, E - .35, z], [Hx.x1 + .5, E - .35, z], [mid, Hx.ridge, z], rgb(40, 34, 24));
      // the gable ends, thatched over too
      const w = Hx.x1 - Hx.x0 + 1, h = Hx.ridge - E + .35;
      for (let i = 0; i < 2600 * Q.land; i++) { const f = Math.sqrt(rnd()), x = mid + (rnd() - .5) * w * f, y = Hx.ridge - h * f; S.add([x, y, z + nz * .02], [mid - x, Hx.ridge - y, 0], [0, .3, nz], jit(pick(C.thatch), .2), .2, .07, 0, 0, [-1, 0, 0, 0]); }
    }
    // the chimney on the ridge
    for (let i = 0; i < 400; i++) { const f = rnd(), a = Math.floor(rnd() * 4); const o = [[rr(-.2, .2), .2], [rr(-.2, .2), -.2], [.2, rr(-.2, .2)], [-.2, rr(-.2, .2)]][a]; S.add([mid + o[0], Hx.ridge - .4 + f * 1.1, -1.2 + o[1]], UP, [o[0], 0, o[1]], jit(pick(C.brick), .2), .1, .05, 0, 0, [-1, 0, 0, 0]); }
    // the door, standing open against the wall outside
    for (let i = 0; i < 500; i++) { const a = rnd(), b = rnd(); S.add([DOOR.x0 - .04, b * DOOR.h, R.z1 + .1 + a * (DOOR.x1 - DOOR.x0)], UP, [-1, 0, 0], jit(pick(C.wood), .15), .07, .035, 1, 0, [-1, 0, 0, 0]); }
    // the ground: fields all round, rows of potatoes behind the house, a sandy road away from the door
    const N = Math.round(34000 * Q.land);
    for (let i = 0; i < N; i++) {
      const d = 4 + Math.pow(rnd(), 2.2) * 420, a = rnd() * TAU, x = Math.cos(a) * d, z = Math.sin(a) * d - 1;
      if (x > Hx.x0 - .3 && x < Hx.x1 + .3 && z > Hx.z0 - .3 && z < Hx.z1 + .3) continue;
      const road = Math.abs(x - 1 - Math.sin(z * .02) * 6) < 1.6 && z > 0;
      const rows = z < -6 && z > -60 && x > -30 && x < 30, ridge = rows && (((x + 300) % 1.1) < .5);
      const c = road ? pick(C.sand) : rows ? (ridge ? rgb(104, 100, 70) : rgb(52, 54, 42)) : pick(C.field), sz = Math.max(.2, d * .016);
      S.add([x, .01, z], rows ? [0, 0, 1] : [Math.cos(a + 1.3), 0, Math.sin(a + 1.3)], UP, jit(c, .15), sz * 2.6, sz * 1.25, 1, 0, [-1, 0, 0, 0]);
    }
    base.quad([-500, 0, -500], [500, 0, -500], [500, 0, 500], [-500, 0, 500], rgb(46, 54, 42));
    // poplars along the road
    for (let z = 8; z < 220; z += rr(9, 13)) for (const s of [-1, 1]) {
      const x = 1 + Math.sin(z * .02) * 6 + s * 3, h = rr(13, 18);
      for (let i = 0; i < 120 * Q.land; i++) { const f = rnd(), w = .3 + 1.2 * Math.sin(Math.PI * Math.min(1, f * 1.15)) * (f > .2 ? 1 : .3), a = rnd() * TAU; S.add([x + Math.cos(a) * w * rnd(), f * h, z + Math.sin(a) * w * rnd()], [0, 1, 0], [Math.cos(a), 0, Math.sin(a)], jit(f < .2 ? rgb(40, 36, 30) : pick(C.leaf), .2), .5, .14, 0, 0, [-1, 0, 0, 0]); }
    }
    // neighbouring cottages, each with one lit window
    for (const [x, z, rot] of NEIGH) {
      const c = Math.cos(rot), s2 = Math.sin(rot), P = (a, b, y) => [x + a * c - b * s2, y, z + a * s2 + b * c];
      for (let i = 0; i < 1200 * Q.land; i++) {
        const side = Math.floor(rnd() * 4), f = rnd(), y = rnd() * 2.6;
        const ab = [[f * 8 - 4, 3], [f * 8 - 4, -3], [4, f * 6 - 3], [-4, f * 6 - 3]][side];
        const win = side === 0 && Math.abs(ab[0] - 1) < .5 && y > .9 && y < 1.6;
        S.add(P(ab[0], ab[1], y), UP, [0, 0, 1], jit(win ? pick(C.win) : pick(C.brick), .2), .3, .15, 0, 0, [-1, win ? 3 : 0, 0, 0]);
      }
      for (let i = 0; i < 1400 * Q.land; i++) { const a = rr(-4.5, 4.5), side = rnd() < .5 ? -1 : 1, f = rnd(); S.add(P(a, side * 3.5 * (1 - f), 2.4 + f * 3.6), UP, [0, 1, side], jit(pick(C.thatch), .2), .45, .16, 0, 0, [-1, 0, 0, 0]); }
    }
    // the old church tower, alone in the fields with the peasants' graves round its foot
    const t = A3(TOWER);
    for (let i = 0; i < 4500 * Q.land; i++) {
      const y = rnd() * 30, w = y < 21 ? 3 : 3 * (30 - y) / 9, side = Math.floor(rnd() * 4), f = rnd() * 2 - 1;
      const o = [[f * w, w], [f * w, -w], [w, f * w], [-w, f * w]][side], dark = y > 15 && y < 17 && Math.abs(f) < .3;
      S.add([t[0] + o[0], y, t[2] + o[1]], UP, [Math.sign(o[0]) * (side > 1 ? 1 : 0), 0, Math.sign(o[1]) * (side < 2 ? 1 : 0)], jit(dark ? rgb(14, 14, 14) : y > 21 ? rgb(110, 118, 120) : mix3(pick(C.brick), rgb(150, 140, 120), .45), .2), .55, .26, 0, 0, [-1, 0, 0, 0]);
    }
    for (let g = 0; g < 40; g++) { const a = rnd() * TAU, d = rr(5, 16), x = t[0] + Math.cos(a) * d, z = t[2] + Math.sin(a) * d; for (let i = 0; i < 8; i++) S.add([x, i / 8 * 1.1, z], UP, [0, 0, 1], rgb(50, 46, 40), .2, .07, 0, 0, [-1, 0, 0, 0]); S.add([x, .8, z], [1, 0, 0], [0, 0, 1], rgb(50, 46, 40), .5, .07, 0, 0, [-1, 0, 0, 0]); }
  }

