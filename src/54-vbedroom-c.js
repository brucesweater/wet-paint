  // ================================================================ the room, in paint
  class Strokes {
    constructor(cap) {
      this.cap = cap; this.n = 0;
      this.pos = new Float32Array(cap * 3); this.tan = new Float32Array(cap * 3); this.nor = new Float32Array(cap * 3);
      this.col = new Float32Array(cap * 4); this.size = new Float32Array(cap * 4); this.fx = new Float32Array(cap * 4);
    }
    add(p, t, n, c, len, wid, lie, kind, part) {
      if (this.n >= this.cap) return -1;
      const i = this.n++, tl = Math.hypot(t[0], t[1], t[2]) || 1, nl = Math.hypot(n[0], n[1], n[2]) || 1;
      this.pos.set([p[0], p[1], p[2]], i * 3); this.tan.set([t[0] / tl, t[1] / tl, t[2] / tl], i * 3); this.nor.set([n[0] / nl, n[1] / nl, n[2] / nl], i * 3);
      this.col.set([c[0], c[1], c[2], rnd()], i * 4); this.size.set([len, wid, lie, 0], i * 4); this.fx.set([kind || 0, 0, part || 0, 0], i * 4);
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
    tri(a, b, c, col, part) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2], part || 0); }
    }
    quad(a, b, c, d, col, part) { this.tri(a, b, c, col, part); this.tri(a, c, d, col, part); }
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4)); return g; }
  }
  const A3 = v => [v.x, v.y, v.z];
  const add3 = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k), a[2] + b[2] * (k === undefined ? 1 : k)];
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const eyeDist = p => Math.hypot(p[0] - EYE.x, p[1] - EYE.y, p[2] - EYE.z);
  const UP = [0, 1, 0];

  // ---- his tubes (as the painting looks today; the shader puts the faded red back on demand)
  const C = {
    wall: [rgb(176, 196, 216), rgb(168, 190, 212), rgb(184, 202, 220), rgb(172, 194, 210), rgb(180, 196, 218)],
    door: [rgb(150, 172, 198), rgb(138, 162, 192), rgb(162, 182, 204)],
    floor: [rgb(182, 132, 98), rgb(166, 120, 92), rgb(196, 146, 108), rgb(172, 128, 104), rgb(158, 124, 96)],
    joint: [rgb(112, 146, 84), rgb(96, 132, 80), rgb(130, 158, 92)],
    bed: [rgb(232, 182, 58), rgb(220, 166, 48), rgb(240, 196, 76), rgb(214, 160, 52)],
    sheet: [rgb(224, 222, 118), rgb(210, 214, 104), rgb(236, 232, 140)],
    blanket: [rgb(196, 54, 36), rgb(176, 44, 32), rgb(208, 72, 44)],
    chair: [rgb(228, 196, 84), rgb(214, 182, 70), rgb(236, 206, 100)],
    rush: [rgb(196, 200, 96), rgb(176, 186, 84), rgb(210, 208, 110), rgb(160, 176, 82)],
    table: [rgb(214, 128, 52), rgb(198, 112, 44), rgb(226, 144, 64)],
    green: [rgb(56, 112, 70), rgb(44, 96, 60), rgb(70, 128, 80)],
    pane: [rgb(196, 206, 104), rgb(176, 194, 92), rgb(210, 214, 120)],
    line: rgb(70, 100, 150), lineDark: rgb(110, 54, 30), lineGreen: rgb(60, 90, 50),
    lawn: [rgb(96, 150, 70), rgb(120, 168, 80), rgb(80, 132, 62)], leaf: [rgb(60, 120, 60), rgb(90, 150, 70), rgb(46, 100, 54)], sand: [rgb(220, 200, 150), rgb(204, 186, 140)]
  };

  // paint a flat patch from where he stood; p0 a corner, eu ev its sides, n its face, k the spacing as an angle
  function cover(S, p0, eu, ev, n, k, layers, colour, dir, o) {
    o = o || {};
    const lu = Math.hypot(...eu), lv = Math.hypot(...ev), nu = Math.max(1, Math.ceil(lu / 1.2)), nv = Math.max(1, Math.ceil(lv / 1.2)), mn = o.min || .02, lk = o.lk || 2.6, wk = o.wk || 1;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const c0 = add3(add3(p0, eu, (i + .5) / nu), ev, (j + .5) / nv), cell = Math.max(mn, k * Math.max(.6, eyeDist(c0)));
      const cnt = Math.round((lu / nu) * (lv / nv) / (cell * cell) * layers * Q.land + rnd());
      for (let m = 0; m < cnt; m++) {
        const a = (i + rnd()) / nu, b = (j + rnd()) / nv;
        if (o.skip && o.skip(a, b)) continue;
        const p = add3(add3(p0, eu, a), ev, b), c2 = Math.max(mn, k * Math.max(.6, eyeDist(p)));
        S.add(p, dir(a, b, p), n, jit(colour(a, b, p), .12), c2 * lk * (.7 + .6 * rnd()), c2 * wk * (.75 + .5 * rnd()), o.lie === undefined ? 1 : o.lie, o.kind || 0, o.part || 0);
      }
    }
  }
  // a painted line: the dark contour he drew round everything
  function line(S, a, b, col, wid, part, kind) {
    const L = Math.hypot(...sub3(b, a)), n = Math.max(2, Math.ceil(L / .045)), d = sub3(b, a);
    for (let i = 0; i < n; i++) { const f = (i + rnd() * .6) / n, p = add3(a, d, f); S.add(p, d, [0, 0, 1], jit(col, .12), Math.max(.05, L / n * 1.7), wid * (.8 + .4 * rnd()), 0, kind || 0, part || 0); }
  }
  function ell(S, c, r, colour, n, part, kind) {
    for (let i = 0; i < n; i++) {
      const u = rnd() * TAU, v = Math.acos(rr(-1, 1)), nn = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
      const sz = Math.max(.012, Math.min(...r) * .3);
      S.add([c[0] + nn[0] * r[0], c[1] + nn[1] * r[1], c[2] + nn[2] * r[2]], [-nn[2], .3, nn[0]], nn, jit(colour(nn), .1), sz * 2.2, sz, 0, kind || 0, part || 0);
    }
  }
  // a quad on a side wall, from (s0,h0) to (s1,h1)
  const wq = (W, s0, h0, s1, h1, off) => { const o = off || 0, a = A3(onWall(W, s0, h0).addScaledVector(W.n, o)), b = A3(onWall(W, s1, h0).addScaledVector(W.n, o)), c = A3(onWall(W, s1, h1).addScaledVector(W.n, o)), d = A3(onWall(W, s0, h1).addScaledVector(W.n, o)); return [a, b, c, d]; };

  // ---- the room: floor of red tiles, pale walls, the window wall, the two doors
  const endS = W => (ZN - W.far.z) / W.dir.z;
  const LEND = endS(LW), REND = endS(RW);
  function room(S, base) {
    const k = .011;
    const L0 = A3(BL), R0 = A3(BR), L1 = A3(onWall(LW, LEND, 0)), R1 = A3(onWall(RW, REND, 0));
    // the floor: two triangles of the trapezoid, painted in long strokes raking toward the window, green lines for the joints
    base.quad(L1, R1, R0, L0, rgb(150, 108, 84));
    const flo = (a, b, p) => pick(C.floor);
    const N = Math.round(46000 * Q.land);
    for (let i = 0; i < N; i++) {
      const a = rnd(), b = Math.pow(rnd(), .8), near = [lerp(L1[0], R1[0], a), 0, lerp(L1[2], R1[2], a)], far = [lerp(L0[0], R0[0], a), 0, lerp(L0[2], R0[2], a)];
      const p = [lerp(near[0], far[0], b), .004, lerp(near[2], far[2], b)], d = eyeDist(p), sz = Math.max(.03, .011 * d);
      S.add(p, [far[0] - near[0] + .4, 0, far[2] - near[2]], UP, jit(flo(), .12), sz * 3.2, sz, 1, 3, 0);
    }
    const broken = (a, b, w) => { const n = 7; for (let i = 0; i < n; i++) { if (rnd() < .3) continue; const f0 = i / n, f1 = (i + rr(.5, 1)) / n; line(S, add3(a, sub3(b, a), f0), add3(a, sub3(b, a), f1), pick(C.joint), w * rr(.6, 1.1), 0, 0); } };
    for (let g = 1; g < 7; g++) { const a = g / 7 + rr(-.03, .03), a2 = a + rr(-.04, .04); broken([lerp(L1[0], R1[0], a), .008, lerp(L1[2], R1[2], a)], [lerp(L0[0], R0[0], a2), .008, lerp(L0[2], R0[2], a2)], .016); }
    for (let g = 1; g < 8; g++) { const b = Math.pow(g / 8, .85) + rr(-.02, .02); broken([lerp(L1[0], L0[0], b), .008, lerp(L1[2], L0[2], b)], [lerp(R1[0], R0[0], b), .008, lerp(R1[2], R0[2], b)], .015); }
    // the window wall, with the window cut out of it
    const winSkip = (x, y) => x > WIN.x0 && x < WIN.x1 && y > WIN.y0 && y < WIN.y1;
    for (const [x0, x1, y0, y1] of [[L0[0], WIN.x0, 0, H], [WIN.x1, R0[0], 0, H], [WIN.x0, WIN.x1, 0, WIN.y0], [WIN.x0, WIN.x1, WIN.y1, H]]) {
      base.quad([x0, y0, ZB], [x1, y0, ZB], [x1, y1, ZB], [x0, y1, ZB], rgb(150, 168, 190));
      cover(S, [x0, y0, ZB + .005], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, 1], k, 1.3, () => pick(C.wall), () => [rr(-.4, .4), 1, 0], { kind: 1 });
    }
    // the side walls, each with its door cut out
    for (const [W, D, part] of [[LW, DOORL, 3], [RW, DOORR, 4]]) {
      const n = A3(W.n), e = W === LW ? LEND : REND;
      for (const [s0, s1, h0, h1] of [[0, D.s0, 0, H], [D.s1, e, 0, H], [D.s0, D.s1, D.h, H]]) {
        const [a, b, c, d] = wq(W, s0, h0, s1, h1); base.quad(a, b, c, d, rgb(150, 168, 190));
        cover(S, add3(a, n, .005), sub3(b, a), sub3(d, a), n, k, 1.3, () => pick(C.wall), () => [rr(-.3, .3), 1, rr(-.3, .3)], { kind: 1 });
      }
      // the door itself, on its hinges: panelled, outlined, a little open or shut
      const hinge = W === LW ? D.s0 : D.s1, [a, b, c, d] = wq(W, D.s0, 0, D.s1, D.h, .02);
      base.quad(a, b, c, d, rgb(130, 150, 176), part);
      cover(S, add3(a, n, .01), sub3(b, a), sub3(d, a), n, k * .8, 1.6, () => pick(C.door), () => UP, { kind: 2, part });
      const P = (s, h) => A3(onWall(W, s, h).addScaledVector(W.n, .035));
      const w = D.s1 - D.s0, pan = (s0, s1, h0, h1) => { line(S, P(s0, h0), P(s1, h0), C.line, .022, part, 2); line(S, P(s1, h0), P(s1, h1), C.line, .022, part, 2); line(S, P(s1, h1), P(s0, h1), C.line, .022, part, 2); line(S, P(s0, h1), P(s0, h0), C.line, .022, part, 2); };
      pan(D.s0 + .03, D.s1 - .03, .03, D.h - .03);
      for (const [h0, h1] of [[.2, .8], [1.0, 1.4], [1.55, 2.0]]) { pan(D.s0 + .12, D.s0 + w / 2 - .05, h0, h1); pan(D.s0 + w / 2 + .05, D.s1 - .12, h0, h1); }
      ell(S, P(W === LW ? D.s1 - .1 : D.s0 + .1, 1.0), [.025, .025, .025], () => rgb(60, 60, 70), 30, part, 0);
      DOORS[part] = { W, hinge, s0: D.s0, s1: D.s1, h: D.h };
    }
    // the wall behind us
    { const L = A3(onWall(LW, LEND, 0)), R = A3(onWall(RW, REND, 0)); base.quad(L, R, [R[0], H, R[2]], [L[0], H, L[2]], rgb(150, 168, 190)); cover(S, [L[0], 0, ZN - .005], [R[0] - L[0], 0, 0], [0, H, 0], [0, 0, -1], k, 1.1, () => pick(C.wall), () => UP, { kind: 1, min: .03 }); }
    // the ceiling: pale, plain
    base.quad([L1[0], H, L1[2]], [R1[0], H, R1[2]], [R0[0], H, R0[2]], [L0[0], H, L0[2]], rgb(196, 204, 210));
    for (let i = 0; i < Math.round(9000 * Q.land); i++) { const a = rnd(), b = rnd(), near = [lerp(L1[0], R1[0], a), H - .004, lerp(L1[2], R1[2], a)], far = [lerp(L0[0], R0[0], a), H - .004, lerp(L0[2], R0[2], a)], p = add3(near, sub3(far, near), b), sz = Math.max(.04, .012 * eyeDist(p)); S.add(p, [1, 0, rr(-.2, .2)], [0, -1, 0], jit(pick([rgb(204, 214, 222), rgb(196, 206, 218), rgb(212, 218, 222)]), .08), sz * 2.6, sz, 1, 1, 0); }
    // corners and skirting, drawn in his blue line
    line(S, [L0[0], 0, ZB + .01], [L0[0], H, ZB + .01], C.line, .03, 0, 1);
    line(S, [R0[0], 0, ZB + .01], [R0[0], H, ZB + .01], C.line, .03, 0, 1);
    line(S, [L0[0], .01, ZB + .01], [R0[0], .01, ZB + .01], C.line, .03, 0, 1);
    for (const W of [LW, RW]) line(S, A3(onWall(W, 0, .01).addScaledVector(W.n, .01)), A3(onWall(W, W === LW ? LEND : REND, .01).addScaledVector(W.n, .01)), C.line, .03, 0, 1);
    windowAndShutters(S, base);
  }
  const DOORS = {};

  // ---- the window: a frame of green, two shutter leaves of green and pale yellow-green panes, closed
  const SHUT = { l: [WIN.x0, (WIN.x0 + WIN.x1) / 2], r: [(WIN.x0 + WIN.x1) / 2, WIN.x1] };
  function windowAndShutters(S, base) {
    const z = ZB + .03, f = .06;
    for (const [a, b] of [[[WIN.x0 - f, WIN.y0 - f, z], [WIN.x1 + f, WIN.y0 - f, z]], [[WIN.x0 - f, WIN.y1 + f, z], [WIN.x1 + f, WIN.y1 + f, z]], [[WIN.x0 - f, WIN.y0 - f, z], [WIN.x0 - f, WIN.y1 + f, z]], [[WIN.x1 + f, WIN.y0 - f, z], [WIN.x1 + f, WIN.y1 + f, z]]]) line(S, a, b, pick(C.green), .09, 0, 0);
    // each leaf: three panes high, a bar down the middle; part 1 hinges at the left, part 2 at the right
    for (const [x0, x1, part] of [[SHUT.l[0], SHUT.l[1], 1], [SHUT.r[0], SHUT.r[1], 2]]) {
      base.quad([x0, WIN.y0, z], [x1, WIN.y0, z], [x1, WIN.y1, z], [x0, WIN.y1, z], rgb(150, 160, 80), part);
      cover(S, [x0, WIN.y0, z + .006], [x1 - x0, 0, 0], [0, WIN.y1 - WIN.y0, 0], [0, 0, 1], .006, 2, (a, b) => { const bar = a < .1 || a > .9 || (b * 3) % 1 < .09; return bar ? pick(C.green) : pick(C.pane); }, () => UP, { part, min: .016 });
      for (let r = 0; r <= 3; r++) line(S, [x0, lerp(WIN.y0, WIN.y1, r / 3), z + .012], [x1, lerp(WIN.y0, WIN.y1, r / 3), z + .012], C.lineGreen, .03, part, 0);
      line(S, [x0 + .01, WIN.y0, z + .012], [x0 + .01, WIN.y1, z + .012], C.lineGreen, .03, part, 0); line(S, [x1 - .01, WIN.y0, z + .012], [x1 - .01, WIN.y1, z + .012], C.lineGreen, .03, part, 0);
    }
    // the mirror beside it; the little landscape above the bed; the row of pegs with his clothes and his straw hat
    const m = A3(MIRROR);
    for (let i = 0; i < 700; i++) { const a = rr(-.13, .13), b = rr(-.17, .17), edge = Math.abs(a) > .1 || Math.abs(b) > .14; S.add([m[0] + a, m[1] + b, m[2] + .01], UP, [0, 0, 1], jit(edge ? rgb(40, 40, 50) : rgb(176, 206, 200), .1), .04, .02, 1, 0, 0); }
    line(S, [m[0] - .1, m[1] + .17, m[2]], [m[0], m[1] + .32, m[2]], rgb(40, 40, 50), .012, 0, 0); line(S, [m[0] + .1, m[1] + .17, m[2]], [m[0], m[1] + .32, m[2]], rgb(40, 40, 50), .012, 0, 0);
    const ls = A3(LANDSCAPE);
    for (let i = 0; i < 420; i++) { const a = rr(-.27, .27), b = rr(-.17, .17), edge = Math.abs(a) > .23 || Math.abs(b) > .13; S.add([ls[0] + a, ls[1] + b, ls[2] + .01], [1, 0, 0], [0, 0, 1], jit(edge ? rgb(214, 170, 60) : b > .02 ? rgb(214, 226, 214) : b > -.04 && Math.abs(a + .05) < .1 ? rgb(70, 130, 70) : rgb(140, 170, 90), .12), .04, .02, 1, 0, 0); }
    line(S, [ls[0] - .2, ls[1] + .17, ls[2]], [ls[0], ls[1] + .32, ls[2]], rgb(40, 40, 50), .012, 0, 0); line(S, [ls[0] + .2, ls[1] + .17, ls[2]], [ls[0], ls[1] + .32, ls[2]], rgb(40, 40, 50), .012, 0, 0);
    const pa = A3(PEGS.a), pb = A3(PEGS.b);
    line(S, pa, pb, rgb(150, 100, 50), .03, 0, 0);
    for (let i = 0; i <= 4; i++) ell(S, add3(add3(pa, sub3(pb, pa), i / 4), [0, 0, .04]), [.015, .015, .04], () => rgb(140, 90, 40), 20, 0, 0);
    // his blue smock on the first peg; his straw hat on the last one (part 8 spins it)
    const sm = add3(pa, sub3(pb, pa), .12);
    for (let i = 0; i < 700; i++) { const f = rnd(), w = .1 + f * .16, a = rr(-1, 1); S.add([sm[0] + a * w, sm[1] - f * .75, sm[2] + .04 + (1 - Math.abs(a)) * .05], UP, [0, 0, 1], jit(pick([rgb(70, 110, 170), rgb(90, 130, 190), rgb(60, 96, 150)]), .12), .05, .022, 0, 0, 0); }
    const hat = add3(pb, [-.02, -.06, .06]); HAT.set(hat[0], hat[1], hat[2]);
    for (let i = 0; i < 260; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * .19, crown = r < .08; S.add([hat[0] + Math.cos(a) * r, hat[1] + (crown ? .05 : 0) + Math.sin(a) * r * .25, hat[2] + .03], [Math.cos(a + 1.6), Math.sin(a + 1.6), 0], [0, 0, 1], jit(crown ? rgb(212, 176, 80) : rgb(230, 200, 100), .12), .04, .018, 0, 0, 8); }
  }
  const HAT = V3(0, 0, 0);

  // ---- the pictures on the right wall: his friends Eugène Boch, the poet, under stars; Paul-Eugène Milliet, the lover, in his Zouave cap
  function pictures(S) {
    const n = A3(RW.n), t = A3(RW.dir);
    for (const P of PICS) {
      const c = A3(P.c.clone().addScaledVector(RW.n, .02)), w = P.w, h = P.ht;
      const at = (a, b) => add3(add3(c, t, a * w / 2), [0, 1, 0], b * h / 2);
      const N = Math.round(w * h * 16000) + 200;
      for (let i = 0; i < N; i++) {
        const a = rr(-1, 1), b = rr(-1, 1), edge = Math.abs(a) > .82 || Math.abs(b) > .86;
        let col;
        if (P.kind === 'boch') col = edge ? rgb(222, 150, 50) : Math.hypot(a * .9, b + .05) < .42 ? (b > .25 ? rgb(170, 120, 60) : rgb(214, 170, 110)) : b < -.55 ? rgb(60, 80, 70) : rnd() < .08 ? rgb(250, 230, 120) : rgb(30, 50, 110);
        else if (P.kind === 'milliet') col = edge ? rgb(206, 120, 46) : Math.hypot(a * .9, b + .1) < .38 ? (b > .3 ? rgb(196, 40, 30) : rgb(200, 150, 100)) : b < -.5 ? rgb(40, 60, 60) : rgb(70, 120, 70);
        else col = edge ? rgb(200, 200, 150) : rnd() < .15 ? rgb(60, 80, 60) : rgb(222, 226, 150);
        S.add(at(a, b), t, n, jit(col, .1), Math.max(.022, w * .05), Math.max(.012, w * .028), 1, 0, 0);
      }
      line(S, at(-.9, .95), add3(at(0, 1), [0, h * .25, 0]), rgb(40, 40, 50), .01, 0, 0);
    }
  }

  // ---- the furniture: his bed, two rush chairs, the dressing table with its jug and basin, the towel
  function bed(S, base) {
    const { f1, f2, along, len, h1, h2 } = BED, F1 = A3(f1), F2 = A3(f2), Hd1 = A3(h1), Hd2 = A3(h2), across = sub3(F2, F1), al = A3(along);
    const P = (a, s, y) => [F1[0] + across[0] * a + al[0] * s, y, F1[2] + across[2] * a + al[2] * s];
    const cols = () => pick(C.bed);
    // the footboard: planks under a curved top rail, posts at the ends
    const foot = a => BED.foot + .07 * Math.sin(Math.PI * a);
    const nF = [-al[0], 0, -al[2]];
    for (let i = 0; i < Math.round(5200 * Q.land); i++) { const a = rnd(), y = .08 + rnd() * (foot(a) - .08); S.add(add3(P(a, 0, y), nF, .01), rnd() < .8 ? UP : across, nF, jit(cols(), .1), .07, .028, 1, 0, 7); }
    for (let i = 1; i < 8; i++) line(S, add3(P(i / 8, 0, .1), nF, .02), add3(P(i / 8, 0, foot(i / 8) - .1), nF, .02), rgb(190, 120, 40), .016, 7, 0);
    for (let i = 0; i < 40; i++) { const a = i / 40, b = (i + 1) / 40; line(S, add3(P(a, 0, foot(a)), nF, .02), add3(P(b, 0, foot(b)), nF, .02), C.lineDark, .026, 7, 0); line(S, add3(P(a, 0, foot(a) - .1), nF, .02), add3(P(b, 0, foot(b) - .1), nF, .02), C.lineDark, .02, 7, 0); }
    for (const a of [0, 1]) { for (let i = 0; i < 260; i++) { const th = rnd() * TAU, y = rnd() * 1.06; S.add(add3(P(a, 0, y), [Math.cos(th) * .05, 0, Math.sin(th) * .05]), UP, [Math.cos(th), 0, Math.sin(th)], jit(cols(), .1), .07, .03, 0, 0, 7); } line(S, add3(P(a, 0, 0), nF, .055), add3(P(a, 0, 1.06), nF, .055), C.lineDark, .02, 7, 0); }
    base.quad(P(0, 0, .08), P(1, 0, .08), P(1, 0, foot(1)), P(0, 0, foot(0)), rgb(200, 150, 50), 7);
    base.quad(P(0, 0, foot(0)), P(.5, 0, foot(.5)), P(1, 0, foot(1)), P(1, 0, foot(1)), rgb(200, 150, 50), 7);
    // the headboard, taller, against the window wall
    const head = a => BED.head + .1 * Math.sin(Math.PI * a);
    for (let i = 0; i < Math.round(3000 * Q.land); i++) { const a = rnd(), y = .1 + rnd() * (head(a) - .1); S.add(add3(P(a, len, y), al, -.01), UP, nF, jit(cols(), .1), .07, .028, 1, 0, 7); }
    for (let i = 0; i < 40; i++) { const a = i / 40, b = (i + 1) / 40; line(S, add3(P(a, len, head(a)), al, -.02), add3(P(b, len, head(b)), al, -.02), C.lineDark, .024, 7, 0); }
    base.quad(P(0, len, .1), P(1, len, .1), P(1, len, head(1)), P(0, len, head(0)), rgb(200, 150, 50), 7);
    // the side rail toward us, its dark outline
    const nS = [-across[0], 0, -across[2]].map(v => v / Math.hypot(...across));
    for (let i = 0; i < Math.round(2400 * Q.land); i++) { const s = rnd() * len, y = .3 + rnd() * .28; S.add(add3(P(0, s, y), nS, .01), al, nS, jit(cols(), .1), .09, .028, 1, 0, 7); }
    line(S, add3(P(0, 0, .58), nS, .02), add3(P(0, len, .58), nS, .02), C.lineDark, .022, 7, 0); line(S, add3(P(0, 0, .3), nS, .02), add3(P(0, len, .3), nS, .02), C.lineDark, .022, 7, 0);
    base.quad(P(0, 0, .3), P(0, len, .3), P(0, len, .58), P(0, 0, .58), rgb(200, 150, 50), 7);
    // the bedding: lemon-green sheet, two pillows at the head, the scarlet blanket over the foot end
    const top = (a, s) => BED.mat + .06 * Math.sin(Math.PI * a) + (s > len - .55 ? .02 : 0);
    for (let i = 0; i < Math.round(9000 * Q.land); i++) {
      const a = rr(-.04, 1.0), s = rnd() * len, blanket = s < len * .62 && a > .04, pillow = s > len - .55;
      const y = top(a, s) + (blanket ? .03 : 0), p = P(a, s, y);
      S.add(p, blanket ? across : al, UP, jit(blanket ? pick(C.blanket) : pick(C.sheet), .1), .06, .028, 1, blanket ? 4 : 0, 7);
    }
    for (const a of [.27, .72]) ell(S, P(a, len - .28, BED.mat + .13), [.26, .1, .19], () => pick(C.sheet), 900, 7, 0);
    // the blanket falls over the side toward us
    for (let i = 0; i < Math.round(1600 * Q.land); i++) { const s = rnd() * len * .62, y = .3 + rnd() * .34; S.add(add3(P(-.03, s, y), nS, .03), UP, nS, jit(pick(C.blanket), .1), .06, .03, 1, 4, 7); }
    base.quad(P(0, 0, BED.mat), P(1, 0, BED.mat), P(1, len, BED.mat), P(0, len, BED.mat), rgb(200, 190, 100), 7);
  }
  function chair(S, base, pos, face, part) {
    const f = [Math.sin(face), 0, Math.cos(face)], r = [Math.cos(face), 0, -Math.sin(face)], c = A3(pos), seat = .46;
    const P = (a, b, y) => [c[0] + r[0] * a + f[0] * b, y, c[2] + r[2] * a + f[2] * b];
    // the rush seat, woven from the corners
    for (let i = 0; i < 900; i++) { const a = rr(-.21, .21), b = rr(-.2, .2), diag = Math.abs(a) > Math.abs(b) ? r : f; S.add(P(a, b, seat + .01), diag, UP, jit(pick(C.rush), .12), .05, .022, 1, 0, part); }
    line(S, P(-.21, -.2, seat + .015), P(.21, .2, seat + .015), rgb(150, 160, 70), .012, part, 0); line(S, P(.21, -.2, seat + .015), P(-.21, .2, seat + .015), rgb(150, 160, 70), .012, part, 0);
    base.quad(P(-.21, -.2, seat), P(.21, -.2, seat), P(.21, .2, seat), P(-.21, .2, seat), rgb(170, 170, 80), part);
    // legs, rungs, the ladder back; everything outlined
    for (const [a, b, h] of [[-.2, .19, seat], [.2, .19, seat], [-.2, -.19, .98], [.2, -.19, .98]]) { for (let i = 0; i < 70; i++) { const th = rnd() * TAU; S.add(add3(P(a, b, rnd() * h), [Math.cos(th) * .018, 0, Math.sin(th) * .018]), UP, [Math.cos(th), 0, Math.sin(th)], jit(pick(C.chair), .1), .05, .022, 0, 0, part); } line(S, P(a - .02, b, 0), P(a - .02, b, h), rgb(150, 110, 40), .012, part, 0); }
    for (const y of [.12, .26]) { line(S, P(-.2, .19, y), P(.2, .19, y), pick(C.chair), .03, part, 0); line(S, P(-.2, -.19, y), P(-.2, .19, y), pick(C.chair), .03, part, 0); line(S, P(.2, -.19, y), P(.2, .19, y), pick(C.chair), .03, part, 0); }
    for (const y of [.62, .76, .9]) { line(S, P(-.2, -.19, y), P(.2, -.19, y), pick(C.chair), .05, part, 0); line(S, P(-.2, -.19, y + .03), P(.2, -.19, y + .03), rgb(150, 110, 40), .01, part, 0); }
  }
  function table(S, base) {
    const c = A3(TABLE.c), w = TABLE.w / 2, d = TABLE.d / 2, h = TABLE.h, t = [1, 0, 0], f = [0, 0, 1];
    const P = (a, b, y) => [c[0] + a, y, c[2] + b];
    base.quad(P(-w, -d, h), P(w, -d, h), P(w, d, h), P(-w, d, h), rgb(190, 110, 50));
    cover(S, P(-w, -d, h + .005), [2 * w, 0, 0], [0, 0, 2 * d], UP, .005, 2, () => pick(C.table), () => t, { min: .016 });
    cover(S, P(-w, d + .005, h - .16), [2 * w, 0, 0], [0, .16, 0], f, .005, 2, (a) => Math.abs(a - .5) < .3 ? mix3(pick(C.table), rgb(160, 80, 30), .3) : pick(C.table), () => t, { min: .014 });
    for (const [a, b, c2] of [[[-w, d + .01, h], [w, d + .01, h]], [[-w, d + .01, h - .16], [w, d + .01, h - .16]], [[-w * .6, d + .012, h - .14], [w * .6, d + .012, h - .14]], [[-w * .6, d + .012, h - .03], [w * .6, d + .012, h - .03]]]) line(S, P(...a), P(...b), C.lineDark, .016, 0, 0);
    ell(S, P(0, d + .02, h - .085), [.02, .02, .02], () => rgb(120, 60, 30), 20, 0, 0);
    for (const [a, b] of [[-w + .04, d - .04], [w - .04, d - .04], [-w + .04, -d + .04], [w - .04, -d + .04]]) { for (let i = 0; i < 90; i++) { const th = rnd() * TAU; S.add(add3(P(a, b, rnd() * (h - .16)), [Math.cos(th) * .025, 0, Math.sin(th) * .025]), UP, [Math.cos(th), 0, Math.sin(th)], jit(pick(C.table), .1), .05, .022, 0, 0, 0); } line(S, P(a - .03, b + .01, 0), P(a - .03, b + .01, h - .16), C.lineDark, .012, 0, 0); }
    // on it: the blue basin with the jug standing in it, two bottles, a brush, a little dish
    const bs = P(-.12, -.02, h + .04);
    for (let i = 0; i < 500; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * .2; S.add([bs[0] + Math.cos(a) * r, bs[1] + r * r * .12, bs[2] + Math.sin(a) * r * .7], [-Math.sin(a), 0, Math.cos(a)], UP, jit(r > .17 ? rgb(70, 110, 170) : rgb(110, 150, 200), .1), .03, .015, 1, 0, 0); }
    for (let i = 0; i < 500; i++) { const a = rnd() * TAU, y = rnd() * .24, r = .07 + .03 * Math.sin(y / .24 * Math.PI) - (y > .2 ? .03 : 0); S.add([bs[0] + Math.cos(a) * r, bs[1] + y, bs[2] + Math.sin(a) * r], UP, [Math.cos(a), 0, Math.sin(a)], jit(y > .2 ? rgb(240, 240, 230) : rgb(90, 130, 190), .1), .03, .015, 0, 0, 0); }
    for (const [x, col] of [[.18, rgb(120, 170, 120)], [.26, rgb(200, 220, 210)]]) { const bt = P(x, -.1, h); for (let i = 0; i < 160; i++) { const a = rnd() * TAU, y = rnd() * .3, r = y > .2 ? .015 : .035; S.add([bt[0] + Math.cos(a) * r, bt[1] + y, bt[2] + Math.sin(a) * r], UP, [Math.cos(a), 0, Math.sin(a)], jit(col, .1), .03, .014, 0, 0, 0); } }
    for (let i = 0; i < 40; i++) S.add(P(.12 + rr(-.08, .08), .1 + rr(-.03, .03), h + .02), [1, 0, 0], UP, jit(rgb(200, 150, 90), .1), .04, .02, 0, 0, 0);
  }
  // the towel on its nail by the window, which swings when touched (part 5)
  function towel(S) {
    const t0 = A3(TOWEL.p.clone().addScaledVector(LW.n, .03)), dir = A3(LW.dir);
    for (let i = 0; i < 900; i++) {
      const a = rr(-1, 1), b = rnd(), w = .14 + .03 * b, p = add3(add3(t0, dir, a * w), [0, -b * .95, 0]);
      const stripe = Math.abs(a) > .55 && Math.abs(a) < .7 || b > .82 && b < .87;
      S.add(p, UP, A3(LW.n), jit(stripe ? rgb(200, 90, 60) : b > .5 && a > .2 ? rgb(170, 200, 140) : rgb(228, 226, 186), .1), .06, .028, 1, 0, 5);
    }
    line(S, add3(t0, dir, -.16), add3(t0, dir, .16), rgb(120, 120, 100), .012, 5, 0);
  }

  // ---- beyond the doors: the guest room he got ready for Gauguin, and the landing at the top of the stairs
  function beyond(S, base) {
    // the guest room, through the left door: white walls, his sunflowers hung for his friend, Gauguin's armchair
    const D = DOORL, mid = (D.s0 + D.s1) / 2, door = A3(onWall(LW, mid, 0)), out = A3(LW.n.clone().negate()), along = A3(LW.dir);
    const G = (o, s, y) => add3(add3(add3(door, out, o), along, s), [0, y, 0]);
    base.quad(G(0, -2, 0), G(3, -2, 0), G(3, 2, 0), G(0, 2, 0), rgb(160, 110, 80));
    cover(S, G(.02, -2, .005), sub3(G(3, -2, 0), G(0, -2, 0)), sub3(G(0, 2, 0), G(0, -2, 0)), UP, .012, 1, () => pick(C.floor), () => along, { kind: 3, min: .04 });
    for (const [a, b, n] of [[G(3, -2, 0), G(3, 2, 0), out.map(v => -v)], [G(0, -2, 0), G(3, -2, 0), along], [G(0, 2, 0), G(3, 2, 0), along.map(v => -v)]]) {
      base.quad(a, b, add3(b, [0, H, 0]), add3(a, [0, H, 0]), rgb(220, 214, 196));
      cover(S, add3(a, n, .01), sub3(b, a), [0, H, 0], n, .013, 1, () => pick([rgb(232, 226, 204), rgb(220, 214, 196), rgb(240, 234, 212)]), () => UP, { min: .04 });
    }
    // two sunflower pictures on the far wall
    for (const s of [-.75, .75]) {
      const c = G(2.98, s, 1.65), n = out.map(v => -v);
      for (let i = 0; i < 900; i++) {
        const a = rr(-1, 1), b = rr(-1, 1), edge = Math.abs(a) > .88 || Math.abs(b) > .9, vase = b < -.3 && Math.abs(a) < .35, flower = (Math.abs(a) < .75 && b > -.35 && b < .8) && fbm(a * 4 + s, b * 4) > .05;
        const col = edge ? rgb(240, 200, 90) : vase ? rgb(220, 180, 80) : flower ? (rnd() < .3 ? rgb(150, 90, 30) : rgb(246, 190, 40)) : b < -.55 ? rgb(230, 170, 50) : rgb(240, 222, 110);
        S.add(add3(add3(c, along, a * .36), [0, b * .46, 0]), along, n, jit(col, .1), .04, .022, 1, 0, 0);
      }
    }
    // Gauguin's chair: an armchair, a candle burning on its seat and two novels
    const ch = G(1.9, 1.1, 0), fc = [-out[0], 0, -out[2]];
    for (let i = 0; i < 1500; i++) { const part = rnd(), a = rr(-.28, .28), b = rr(-.25, .25); let p, col; if (part < .35) { p = add3(add3(ch, along, a), [b * .2, .44, b]); col = rgb(70, 130, 80); } else if (part < .7) { p = add3(add3(add3(ch, along, a), [0, .44 + rnd() * .5, 0]), fc, -.25); col = rgb(140, 60, 40); } else { p = add3(add3(ch, along, Math.sign(a) * .28), [0, rnd() * .7, b]); col = rgb(150, 70, 40); } S.add(p, UP, fc, jit(col, .12), .05, .024, 0, 0, 0); }
    for (let i = 0; i < 30; i++) S.add(add3(ch, [0, .5 + i * .006, 0]), UP, fc, rgb(240, 236, 210), .02, .02, 0, 9, 0);
    ell(S, add3(ch, [0, .72, 0]), [.012, .03, .012], () => rgb(255, 220, 120), 30, 0, 9);
    // the landing, through the right door: dark, and the first steps going down
    const R = DOORR, rm = (R.s0 + R.s1) / 2, rd = A3(onWall(RW, rm, 0)), ro = A3(RW.n.clone().negate()), ra = A3(RW.dir);
    const L = (o, s, y) => add3(add3(add3(rd, ro, o), ra, s), [0, y, 0]);
    base.quad(L(0, -1, 0), L(1.6, -1, 0), L(1.6, 1, 0), L(0, 1, 0), rgb(120, 70, 50));
    for (const [a, b] of [[L(1.6, -1, 0), L(1.6, 1, 0)], [L(0, -1, 0), L(1.6, -1, 0)], [L(0, 1, 0), L(1.6, 1, 0)]]) base.quad(a, b, add3(b, [0, H, 0]), add3(a, [0, H, 0]), rgb(110, 116, 130));
    for (let s = 0; s < 6; s++) for (let i = 0; i < 120; i++) S.add(L(.9 + s * .12, rr(-.8, .8), -s * .17 + .002), ra, UP, jit(rgb(130, 80, 56), .15), .08, .03, 1, 0, 0);
  }

  // ---- outside the window: the public garden on Place Lamartine, on an October morning
  function garden(S, base) {
    const z0 = ZB - .35, G0 = -3.6;
    base.quad([-60, G0, z0], [60, G0, z0], [60, G0, -140], [-60, G0, -140], rgb(80, 120, 60));
    // the outside of the Yellow House: its yellow front, from the street up past our window, green shutters folded back
    const x0 = BL.x - 1.5, x1 = BR.x + 1.5, zf = ZB - .02;
    for (const [a0, a1, b0, b1] of [[x0, WIN.x0, G0, H + .6], [WIN.x1, x1, G0, H + .6], [WIN.x0, WIN.x1, G0, WIN.y0], [WIN.x0, WIN.x1, WIN.y1, H + .6]]) {
      base.quad([a0, b0, zf], [a1, b0, zf], [a1, b1, zf], [a0, b1, zf], rgb(220, 180, 70));
      cover(S, [a0, b0, zf - .005], [a1 - a0, 0, 0], [0, b1 - b0, 0], [0, 0, -1], .012, 1, () => pick([rgb(236, 196, 80), rgb(224, 182, 64), rgb(244, 210, 100)]), () => [1, rr(-.2, .2), 0], { kind: 9, min: .05 });
    }
    for (const s of [-1, 1]) { const xs = s < 0 ? WIN.x0 - .32 : WIN.x1 + .02; cover(S, [xs, WIN.y0, zf - .03], [.3, 0, 0], [0, WIN.y1 - WIN.y0, 0], [0, 0, -1], .01, 2, () => pick(C.green), () => UP, { kind: 9, min: .03 }); }
    // seen from up here, the street below, the lawns and paths, the trees, the houses on the far side of the square
    for (let i = 0; i < Math.round(9000 * Q.land); i++) {
      const x = rr(-40, 40), z = z0 - Math.pow(rnd(), 1.4) * 100, road = z > z0 - 8, path = Math.abs(x + 4 - (z - z0) * .2) < 1.2;
      const d = Math.hypot(x, z - ZB), sz = Math.max(.3, d * .018);
      S.add([x, G0 + .05, z], [1, 0, rr(-.3, .3)], UP, jit(road ? rgb(190, 170, 130) : path ? pick(C.sand) : pick(C.lawn), .15), sz * 2.4, sz, 1, 9, 0);
    }
    const wx = (WIN.x0 + WIN.x1) / 2;
    for (let t = 0; t < 26; t++) {
      let x = rr(-30, 30); const z = z0 - rr(10, 60), h = rr(7, 12), r = rr(2.5, 4);
      if (Math.abs(x - wx) < r + 3.5) x = wx + Math.sign(x - wx || 1) * (r + 3.5 + rnd() * 6);          // keep the view from the window, and the way out of it, clear
      for (let i = 0; i < 70; i++) S.add([x + rr(-.15, .15), G0 + rnd() * h * .5, z], UP, [0, 0, 1], jit(rgb(90, 70, 50), .2), .4, .14, 0, 9, 0);
      for (let i = 0; i < 520 * Q.land; i++) { const u = rnd() * TAU, v = Math.acos(rr(-.6, 1)), rad = r * Math.cbrt(rr(.4, 1)), n = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)]; S.add([x + n[0] * rad, G0 + h * .62 + n[1] * rad * .85, z + n[2] * rad], [Math.cos(u + 1), rr(-.5, .5), Math.sin(u + 1)], n, jit(pick(C.leaf), .2), .5, .2, 0, 9, 0); }
    }
    for (let i = 0; i < 3000 * Q.land; i++) { const x = rr(-50, 50), y = G0 + rnd() * rr(8, 14), z = z0 - 72 + rr(-2, 2), win = (Math.floor(x / 2.2) + Math.floor(y / 2.6)) % 3 === 0 && (x % 2.2) < .9 && (y % 2.6) < 1.3; S.add([x, y, z], UP, [0, 0, 1], jit(win ? rgb(90, 100, 110) : pick([rgb(230, 210, 170), rgb(220, 196, 150), rgb(236, 220, 186)]), .1), .7, .32, 0, 9, 0); }
  }

