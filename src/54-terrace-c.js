  // ================================================================ the place, in paint
  class Strokes {
    constructor(cap) {
      this.cap = cap; this.n = 0;
      this.pos = new Float32Array(cap * 3); this.tan = new Float32Array(cap * 3); this.nor = new Float32Array(cap * 3);
      this.col = new Float32Array(cap * 4); this.size = new Float32Array(cap * 4); this.fx = new Float32Array(cap * 4);
    }
    add(p, t, n, c, len, wid, lie, w, fx) {
      if (this.n >= this.cap) return -1;
      const i = this.n++, tl = Math.hypot(t[0], t[1], t[2]) || 1, nl = Math.hypot(n[0], n[1], n[2]) || 1;
      this.pos.set(p, i * 3); this.tan.set([t[0] / tl, t[1] / tl, t[2] / tl], i * 3); this.nor.set([n[0] / nl, n[1] / nl, n[2] / nl], i * 3);
      this.col.set([c[0], c[1], c[2], rnd()], i * 4); this.size.set([len, wid, lie, w || 0], i * 4); this.fx.set(fx || [-1, 0, 0, 0], i * 4);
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
    constructor() { this.p = []; this.c = []; }
    tri(a, b, c, col) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(...col); }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
  }
  // a quad in street coordinates: four [s, r, h] corners
  const bq = (B, a, b, c, d, col) => B.quad(W(...a), W(...b), W(...c), W(...d), col);

  // ---- his tubes for this night: "nothing but beautiful blue and violet and green", and round the lantern sulphur and lemon
  const C = {
    cobble: [rgb(96, 88, 128), rgb(122, 96, 118), rgb(76, 92, 140), rgb(92, 118, 100), rgb(140, 128, 90), rgb(146, 140, 128), rgb(108, 100, 146), rgb(70, 78, 120)],
    cobbleLit: [rgb(206, 180, 96), rgb(196, 150, 96), rgb(184, 150, 160), rgb(214, 196, 126), rgb(178, 176, 104), rgb(190, 136, 124), rgb(160, 168, 96)],
    boards: [rgb(196, 104, 44), rgb(172, 86, 38), rgb(212, 128, 52), rgb(150, 76, 40), rgb(226, 150, 70)],
    wallLit: [rgb(206, 182, 70), rgb(186, 196, 74), rgb(220, 196, 92), rgb(160, 176, 64), rgb(214, 160, 60)],
    awning: [rgb(232, 210, 84), rgb(222, 196, 70), rgb(242, 226, 120), rgb(210, 184, 64), rgb(236, 214, 96)],
    awningShade: [rgb(196, 140, 52), rgb(176, 120, 48), rgb(214, 162, 60)],
    doors: [rgb(222, 132, 48), rgb(204, 112, 40), rgb(236, 160, 70)],
    upper: [rgb(108, 114, 138), rgb(90, 96, 128), rgb(126, 128, 150), rgb(100, 92, 120)],
    dark: [rgb(34, 36, 70), rgb(44, 40, 82), rgb(26, 30, 58), rgb(52, 50, 96), rgb(30, 44, 80)],
    shop: [rgb(232, 140, 58), rgb(150, 190, 70), rgb(240, 214, 96), rgb(90, 150, 90)],
    leaf: [rgb(60, 110, 60), rgb(84, 132, 66), rgb(44, 86, 56), rgb(112, 150, 84), rgb(36, 70, 52)],
    marble: [rgb(232, 226, 210), rgb(212, 204, 196), rgb(196, 190, 210), rgb(240, 236, 220)],
    straw: [rgb(222, 176, 70), rgb(204, 150, 60), rgb(232, 196, 96)],
    wood: [rgb(170, 92, 40), rgb(140, 70, 34), rgb(110, 58, 32)],
    iron: [rgb(30, 30, 44), rgb(46, 40, 50), rgb(60, 52, 58)],
    win: [rgb(250, 200, 90), rgb(244, 176, 70), rgb(255, 222, 130)]
  };
  const eyeDist = p => Math.hypot(p[0] - EYE.x, p[1] - EYE.y, p[2] - EYE.z);
  const LIT = p => lanternLight(p);
  // a colour under the lantern: the tube, warmed by as much of the light as reaches it
  const under = (c, p, warm) => { const L = LIT(p); return { c: L > .02 ? mix3(c, pick(warm || C.cobbleLit), L * .55) : c, L }; };

  // Paint a flat patch from his eye: p0 a corner [s, r, h], eu and ev its sides (in the same terms), n its outward normal (world).
  function cover(S, p0, eu, ev, nrm, k, layers, colour, dir, o) {
    o = o || {};
    const lu = Math.hypot(...eu), lv = Math.hypot(...ev), nu = Math.max(1, Math.ceil(lu / 4)), nv = Math.max(1, Math.ceil(lv / 4)), lk = o.lk || 2.6, wk = o.wk || 1;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a0 = (i + .5) / nu, b0 = (j + .5) / nv, c0 = W(p0[0] + eu[0] * a0 + ev[0] * b0, p0[1] + eu[1] * a0 + ev[1] * b0, p0[2] + eu[2] * a0 + ev[2] * b0);
      const r = Math.max(1, eyeDist(c0)), cell = Math.max(o.min || .02, k * r), n = Math.round((lu / nu) * (lv / nv) / (cell * cell) * layers * Q.land + rnd());
      for (let m = 0; m < n; m++) {
        const a = (i + rnd()) / nu, b = (j + rnd()) / nv, sr = [p0[0] + eu[0] * a + ev[0] * b, p0[1] + eu[1] * a + ev[1] * b, p0[2] + eu[2] * a + ev[2] * b], p = W(...sr);
        const c2 = Math.max(o.min || .02, k * Math.max(1, eyeDist(p))), L = o.dark ? 0 : LIT(p), base = colour(a, b, sr);
        const c = L > .02 && !o.noWarm ? mix3(base, pick(o.warm || C.wallLit), L * (o.warmK || .5)) : base;
        S.add(p, dir(a, b), nrm, jit(c, .14), c2 * lk * (.7 + .6 * rnd()), c2 * wk * (.75 + .5 * rnd()), o.lie === undefined ? 1 : o.lie, o.w || 0, o.fx ? o.fx(L) : [-1, L, 0, 0]);
      }
    }
  }
  const wv = (s, r, h) => W(s, r, h);          // a direction in street terms, as a world vector
  // up-and-down strokes, each leaning a little, the way he laid in a wall
  const vert = () => { const k = rr(-.32, .32); return [SA * k, 1, -CA * k]; };

  // ---- the street and the square, stone by stone
  function cobbles(S, base) {
    const N = Math.round(90000 * Q.land), s0 = Math.sin(1.2 * DEG), s1 = Math.sin(80 * DEG);
    for (let i = 0; i < N; i++) {
      const d = rnd() < .62 ? PAINT.ray(rnd() * 1.06 - .03, 1 - lerp(.52, 1.04, rnd())) : dirOf(rr(-180, 180) * DEG, -Math.asin(lerp(s0, s1, Math.pow(rnd(), 1.2))));
      if (d.y > -1e-4) continue;
      const t = -EYE.y / d.y, x = EYE.x + d.x * t, z = EYE.z + d.z * t, s = sOf(x, z), r = rOf(x, z);
      if (t > 170 || onTerrace(s, r) || r < FACADE - .05 || r > 24 || s < -28 || (s > 18 && r > rightAt(s) + .05) || s > 130) continue;
      const p = [x, .01, z], L = LIT(p), sz = Math.max(.17, .0125 * t) * (.8 + .45 * rnd());
      let c = pick(C.cobble);
      if (rnd() < L * 1.5) c = mix3(c, pick(C.cobbleLit), .5 + .5 * L);
      const ang = rnd() * TAU, tx = Math.cos(ang), tz = Math.sin(ang);
      S.add(p, [tx, 0, tz], [0, 1, 0], jit(c, .16), sz * (.75 + .3 * rnd()), sz * (.55 + .2 * rnd()), L, 0, [-1, L, 0, 0]);
    }
    base.quad(W(-60, -40, 0), W(-60, 40, 0), W(160, 40, 0), W(160, -40, 0), rgb(26, 24, 46));
  }

  // ---- the terrace: orange boards and the step up to them
  function terrace(S, base) {
    const h = TER.h;
    cover(S, [TER.s0, TER.r0, h + .005], [TER.s1 - TER.s0, 0, 0], [0, TER.r1 - TER.r0, 0], [0, 1, 0], .0101, 2.2, () => pick(C.boards), () => wv(1, rr(-.08, .08), 0), { warm: C.doors, warmK: .3, lk: 3, wk: .9 });
    cover(S, [TER.s0, TER.r1 + .005, 0], [TER.s1 - TER.s0, 0, 0], [0, 0, h], RIGHT, .0096, 2, () => pick(C.wood), () => wv(1, 0, 0), { noWarm: true });
    cover(S, [TER.s0 - .005, TER.r0, 0], [0, TER.r1 - TER.r0, 0], [0, 0, h], AHEAD.map(v => -v), .0096, 2, () => pick(C.wood), () => wv(0, 1, 0), { noWarm: true });
    bq(base, [TER.s0, TER.r0, h], [TER.s0, TER.r1, h], [TER.s1, TER.r1, h], [TER.s1, TER.r0, h], rgb(110, 54, 26));
    bq(base, [TER.s0, TER.r1, 0], [TER.s1, TER.r1, 0], [TER.s1, TER.r1, h], [TER.s0, TER.r1, h], rgb(70, 36, 22));
    bq(base, [TER.s0, TER.r0, 0], [TER.s0, TER.r1, 0], [TER.s0, TER.r1, h], [TER.s0, TER.r0, h], rgb(70, 36, 22));
  }

  // ---- the café's front: the lit ground floor, its doors and windows, the dark houses above, the balcony
  const OUT = RIGHT;                                        // the café wall faces the street, to the right
  function cafe(S, base) {
    const F = FACADE + .01, G = 4.6, TOP = 15;
    bq(base, [3, F - .01, 0], [60, F - .01, 0], [60, F - .01, TOP], [3, F - .01, TOP], rgb(40, 40, 64));
    // ground floor: the lit wall, sulphur and lemon green, painted in up-and-down strokes
    cover(S, [6.7, F, 0], [27.8, 0, 0], [0, 0, G], OUT, .0108, 1.9, (a, b) => pick(C.wallLit), vert, { warm: C.awning, warmK: .35 });
    // the dark stone doorway near us, and the orange window beside it
    cover(S, [5.2, F + .02, 0], [1.5, 0, 0], [0, 0, 4.2], OUT, .0096, 2, () => pick(C.dark), () => [0, 1, 0], { warmK: .15, warm: C.upper });
    cover(S, [4.75, F + .03, .4], [.45, 0, 0], [0, 0, 3.2], OUT, .0096, 2, () => pick(C.doors), () => [0, 1, 0], { noWarm: true, fx: () => [-1, .9, 0, 0] });
    cover(S, [5.45, F + .04, 0], [1.0, 0, 0], [0, 0, 3.0], OUT, .0096, 1.5, () => rgb(60, 52, 72), () => [0, 1, 0], { noWarm: true });
    // doors and windows along the terrace: orange doors, green-framed windows full of light
    [[9.3, 1.2, 'door'], [11.6, 1.1, 'door'], [14.2, 1.6, 'win'], [17.4, 1.2, 'door'], [20.2, 1.6, 'win'], [23.4, 1.2, 'door'], [26.4, 1.6, 'win'], [29.6, 1.2, 'door']].forEach(([s, w, kind]) => {
      const h0 = kind === 'door' ? 0 : 1, h1 = kind === 'door' ? 2.9 : 2.8;
      cover(S, [s, F + .03, h0], [w, 0, 0], [0, 0, h1 - h0], OUT, .0096, 2.2, () => kind === 'door' ? pick(C.doors) : pick(C.win), () => [0, 1, 0], { noWarm: true, fx: () => [-1, 1, 0, 0] });
      for (const e of [0, w]) cover(S, [s + e - .06, F + .05, h0], [.12, 0, 0], [0, 0, h1 - h0 + .1], OUT, .0096, 2, () => kind === 'door' ? pick(C.wood) : rgb(70, 140, 80), () => [0, 1, 0], { noWarm: true, fx: () => [-1, .9, 0, 0] });
    });
    cover(S, [34.5, F, 0], [25.5, 0, 0], [0, 0, G], OUT, .0144, 1.3, () => pick(C.dark), () => [0, 1, 0], { warmK: .3, warm: C.awning });
    // the houses above: blue-grey and violet, with grey shutters and a few lit windows
    cover(S, [3, F, G], [57, 0, 0], [0, 0, TOP - G], OUT, .0144, 1.3, () => pick(C.upper), vert, { warmK: .3, warm: C.awning });
    for (let s = 4; s < 58; s += rr(2.6, 3.4)) for (let f = 0; f < 3; f++) {
      const h = G + 1.3 + f * 3.1, lit = rnd() < .22, th = rr(.15, 1.1);
      cover(S, [s, F + .03, h], [.9, 0, 0], [0, 0, 1.5], OUT, .012, 2, () => lit ? pick(C.win) : rgb(40, 40, 66), () => [0, 1, 0], { noWarm: true, fx: () => lit ? [-1, -(1 + th), 0, 0] : [-1, 0, 0, 0] });
      for (const e of [-.42, .92]) cover(S, [s + e, F + .06, h - .05], [.48, 0, 0], [0, 0, 1.6], OUT, .012, 1.6, () => pick([rgb(120, 128, 140), rgb(96, 104, 124), rgb(140, 140, 150)]), () => [0, 1, 0], { warmK: .3, warm: C.awning });
    }
    // the iron balcony along the first floor, which he drew as a long diagonal of railings
    for (let s = 4.5; s < 31; s += .07) {
      const p0 = W(s, F + .7, G + .1), p1 = W(s, F + .7, G + 1.05), L = LIT(p0);
      if (rnd() < .5) S.add([lerp(p0[0], p1[0], .5), lerp(p0[1], p1[1], .5), lerp(p0[2], p1[2], .5)], [0, 1, 0], OUT, jit(pick(C.iron), .2), .95, .03, 0, 0, [-1, L * .4, 0, 0]);
    }
    for (let s = 4.5; s < 31; s += .25) for (const h of [G + .1, G + 1.05]) S.add(W(s, F + .7, h), wv(1, 0, 0), OUT, jit(pick(C.iron), .2), .4, .045, 0, 0, [-1, LIT(W(s, F + .7, h)) * .4, 0, 0]);
    bq(base, [4.5, F, G], [31, F, G], [31, F + .75, G], [4.5, F + .75, G], rgb(40, 34, 46));
  }

  // ---- the awning: a great sloped sheet of yellow, lit from under by the lantern
  const awnAt = (s, f) => [s, lerp(FACADE, AWN.rOut, f), lerp(AWN.hWall, AWN.hOut, f)];
  function awning(S, base) {
    const n = Math.round(9000 * Q.land + 1500), dz = AWN.hOut - AWN.hWall, dr = AWN.rOut - FACADE;
    const N = W(0, -dz, dr).map((v, i) => v - W(0, 0, 0)[i]);                // its normal, roughly up and out
    for (let i = 0; i < n; i++) {
      const s = rr(AWN.s0, AWN.s1), f = Math.pow(rnd(), .8), p = W(...awnAt(s, f)), L = LIT(p);
      const c = f > .9 && rnd() < .5 ? pick(C.awningShade) : mix3(pick(C.awning), rgb(250, 240, 170), L * .25);
      const t = rnd() < .75 ? [0, 0, 0].map((_, k) => W(s, FACADE + dr * .1, AWN.hWall + dz * .1)[k] - W(s, FACADE, AWN.hWall)[k]) : wv(1, 0, 0);
      const r = Math.max(1.5, eyeDist(p));
      S.add(p, t, N, jit(c, .1), Math.max(.18, .02 * r) * (.7 + .6 * rnd()), Math.max(.06, .006 * r) * (.75 + .5 * rnd()), 1, 0, [-1, L, 5, f]);
    }
    // the valance at its free edge: a skirt of deeper yellow and orange, scalloped
    cover(S, [AWN.s0, AWN.rOut + .01, AWN.hOut - AWN.drop], [AWN.s1 - AWN.s0, 0, 0], [0, 0, AWN.drop], RIGHT, .0084, 2.4, (a, b) => b < .25 ? pick(C.awningShade) : pick(C.awning), () => [0, 1, 0], { warm: C.awning, warmK: .3, lk: 2, wk: 1 });
    // its near end, a triangle of shadowed cloth
    for (let i = 0; i < 700 * Q.land; i++) {
      const f = rnd(), g = rnd() * (1 - f), sr = [AWN.s0 - .01, lerp(FACADE, AWN.rOut, f), lerp(AWN.hWall, AWN.hOut, f) - g * (AWN.drop + (1 - f) * 0)];
      const p = W(...sr); S.add(p, [0, -1, 0], AHEAD.map(v => -v), jit(pick(C.awningShade), .12), .14, .06, 1, 0, [-1, LIT(p), 0, 0]);
    }
    const A = awnAt(AWN.s0, 0), B = awnAt(AWN.s0, 1), Cc = awnAt(AWN.s1, 1), D = awnAt(AWN.s1, 0);
    bq(base, A, B, Cc, D, rgb(150, 120, 40));
    bq(base, [AWN.s0, AWN.rOut, AWN.hOut - AWN.drop], [AWN.s1, AWN.rOut, AWN.hOut - AWN.drop], [AWN.s1, AWN.rOut, AWN.hOut], [AWN.s0, AWN.rOut, AWN.hOut], rgb(150, 110, 40));
  }

  // ---- the lantern on its iron arm
  function lantern(S, base) {
    const L = LANTERN, F = FACADE;
    for (let i = 0; i < 60; i++) { const f = i / 60, p = W(L.s, lerp(F, L.r, f), L.h + .55 + .12 * Math.sin(f * Math.PI)); S.add(p, wv(0, 1, 0), AHEAD, jit(pick(C.iron), .2), .09, .035, 0, 0, [-1, .5, 0, 0]); }
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, p = W(L.s + Math.cos(a) * .12, F + .35 + Math.sin(a) * .12, L.h + .3); S.add(p, [0, 1, 0], AHEAD, jit(pick(C.iron), .2), .05, .025, 0, 0, [-1, .5, 0, 0]); }
    // the cage: four dark ribs, a cap, and between them glass full of flame
    const P = (ds, dr, dh) => W(L.s + ds, L.r + dr, L.h + dh);
    for (let i = 0; i < 700 * (.6 + .4 * Q.land); i++) {
      const side = Math.floor(rnd() * 4), f = rnd(), g = rnd() * 2 - 1, w = lerp(.3, .22, f);
      const off = [[w * g, -w], [w, w * g], [w * g, w], [-w, w * g]][side];
      const p = P(off[0], off[1], -.6 + f * 1.2), rib = Math.abs(g) > .88;
      S.add(p, [0, 1, 0], [off[0], 0, off[1]], rib ? jit(pick(C.iron), .2) : jit(pick([rgb(255, 240, 150), rgb(255, 222, 100), rgb(255, 250, 214), rgb(250, 200, 80)]), .08), .16, rib ? .035 : .09, 0, 0, [-1, rib ? .4 : 1, 0, 0]);
    }
    for (let i = 0; i < 80; i++) { const a = rnd() * TAU, rr2 = rnd() * .34; S.add(P(Math.cos(a) * rr2, Math.sin(a) * rr2, .64 + (.34 - rr2) * .5), [Math.cos(a), .3, Math.sin(a)], [0, 1, 0], jit(pick(C.iron), .2), .1, .04, 0, 0, [-1, .4, 0, 0]); }
  }

  // ---- tables and straw chairs
  function furniture(S, base) {
    for (const t of TABLES) {
      const c = W(t.s, t.r, t.h), L = LIT(c), tip = 16 * DEG, ds = -Math.cos(Math.atan2(t.r, t.s)), dr = -Math.sin(Math.atan2(t.r, t.s));
      const top = (a, rr2) => W(t.s + Math.cos(a) * rr2, t.r + Math.sin(a) * rr2, t.h + .01 + Math.tan(tip) * ((Math.cos(a) * ds + Math.sin(a) * dr) * rr2));
      for (let i = 0; i < 24; i++) { const a0 = i / 24 * TAU, a1 = (i + 1) / 24 * TAU; base.tri(top(0, 0), top(a0, t.rad), top(a1, t.rad), mix3(rgb(200, 196, 200), rgb(250, 240, 210), L)); }
      for (let i = 0; i < 70; i++) {
        const a = rnd() * TAU, rr2 = Math.sqrt(rnd()) * t.rad, p = top(a, rr2);
        S.add(p, wv(Math.sin(a), -Math.cos(a), 0), [0, 1, 0], jit(mix3(pick(C.marble), rgb(160, 150, 200), (1 - L) * .4), .08), .16, .06, .08, 0, [-1, L, 0, 0]);
      }
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, p = top(a, t.rad); p[1] -= .02; S.add(p, wv(-Math.sin(a), Math.cos(a), 0), [0, 1, 0], jit(rgb(150, 130, 120), .1), .1, .03, 0, 0, [-1, L * .6, 0, 0]); }
      for (let i = 0; i < 12; i++) S.add(W(t.s, t.r, (t.h - .74) + i / 12 * .72), [0, 1, 0], AHEAD, jit(pick(C.iron), .2), .09, .035, 0, 0, [-1, L * .3, 0, 0]);
      for (const a of [0, 2.1, 4.2]) for (let i = 0; i < 4; i++) S.add(W(t.s + Math.cos(a) * .05 * i, t.r + Math.sin(a) * .05 * i, t.h - .74 + .02), wv(Math.cos(a), Math.sin(a), -.2), [0, 1, 0], jit(pick(C.iron), .2), .07, .03, 0, 0, [-1, L * .3, 0, 0]);
    }
    // chairs: at every sitter, and empty ones round the tables
    const chair = (s, r, face, h0) => {
      const fs = Math.cos(face), fr = Math.sin(face), P = (ds, dr, dh) => W(s + ds * fs - dr * fr, r + ds * fr + dr * fs, h0 + dh), L = LIT(P(0, 0, .5));
      for (let i = 0; i < 26; i++) { const a = rr(-.2, .2), b = rr(-.2, .2); S.add(P(a, b, .45), wv(fs, fr, 0), [0, 1, 0], jit(pick(C.straw), .12), .12, .055, .08, 0, [-1, L, 0, 0]); }
      for (const [a, b] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) for (let i = 0; i < 4; i++) S.add(P(a, b, .1 + i * .11), [0, 1, 0], AHEAD, jit(pick(C.doors), .2), .13, .04, 0, 0, [-1, L, 0, 0]);
      for (const b of [-.19, .19]) for (let i = 0; i < 5; i++) S.add(P(-.21, b, .5 + i * .1), [0, 1, 0], AHEAD, jit(pick(C.doors), .2), .13, .045, 0, 0, [-1, L, 0, 0]);
      for (const h of [.72, .88]) S.add(P(-.21, 0, h), wv(-fr, fs, 0), AHEAD, jit(pick(C.straw), .2), .4, .045, 0, 0, [-1, L, 0, 0]);
    };
    for (const p of SITTERS) chair(p.s, p.r, p.face, p.h);
    for (const t of TABLES) { const n = 1 + Math.floor(rnd() * 2); for (let k = 0; k < n; k++) { const a = rnd() * TAU; if (SITTERS.some(p => p.table === t.i && Math.abs(wrapPi(Math.atan2(p.r - t.r, p.s - t.s) - a)) < .9)) continue; chair(t.s + Math.cos(a) * (t.rad + .4), t.r + Math.sin(a) * (t.rad + .4), a + rr(-.6, .6), t.h - .74); } }
    // and a glass or two on each table
    for (const t of TABLES) for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) { const a = rnd() * TAU, p = W(t.s + Math.cos(a) * t.rad * .5, t.r + Math.sin(a) * t.rad * .5, t.h + .07); S.add(p, [0, 1, 0], AHEAD, jit(pick([rgb(240, 236, 200), rgb(200, 220, 160), rgb(230, 190, 90)]), .1), .1, .045, 0, t.i, [-1, LIT(p), 6, 0]); }
  }

  // ---- people: built from a few rounded parts, each covered in small strokes
  function body(S, parts, place, fx, w) {
    for (const pt of parts) {
      const n = Math.round(pt.n * 1.5 * (.6 + .4 * Q.land)), core = Math.round(n * .5);
      for (let i = 0; i < n + core; i++) {
        const deep = i >= n, sh = deep ? .72 : 1;
        let p, nn, t;
        if (pt.cyl) {
          const f = rnd(), th = rnd() * TAU, r = lerp(pt.ra, pt.rb, f), ax = [pt.b[0] - pt.a[0], pt.b[1] - pt.a[1], pt.b[2] - pt.a[2]];
          nn = [Math.cos(th), 0, Math.sin(th)]; p = [pt.a[0] + ax[0] * f + nn[0] * r * sh, pt.a[1] + ax[1] * f, pt.a[2] + ax[2] * f + nn[2] * r * sh]; t = ax;
        } else {
          const u = rnd() * TAU, v = Math.acos(rr(-1, 1));
          nn = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)]; p = [pt.c[0] + nn[0] * pt.r[0] * sh, pt.c[1] + nn[1] * pt.r[1] * sh, pt.c[2] + nn[2] * pt.r[2] * sh]; t = [-nn[2], .6, nn[0]];
        }
        const P = place(p), N = place([p[0] + nn[0], p[1] + nn[1], p[2] + nn[2]]).map((v, k) => v - P[k]), T = place([p[0] + t[0], p[1] + t[1], p[2] + t[2]]).map((v, k) => v - P[k]);
        const L = fx.light === undefined ? LIT(P) : fx.light, col = deep ? mix3(pt.colour(), [0, 0, .03], .5) : pt.colour();
        // the side that faces the lantern catches its light; the rest stays dark against the terrace
        const tl = [LANT.x - P[0], LANT.y - P[1], LANT.z - P[2]], tn = Math.hypot(...tl), facing = fx.local ? .5 : Math.max(0, (N[0] * tl[0] + N[1] * tl[1] + N[2] * tl[2]) / (tn * (Math.hypot(...N) || 1)));
        const warm = deep ? 0 : L * facing * .7;
        S.add(fx.local ? p : P, fx.local ? t : T, fx.local ? nn : N, jit(warm > .03 ? mix3(col, rgb(246, 200, 104), warm) : col, .1), (deep ? .12 : .085) * (.7 + .6 * rnd()), (deep ? .075 : .042) * (.7 + .6 * rnd()), 1, w || 0, [fx.leave === undefined ? -1 : fx.leave, L * .5, pt.part, pt.piv]);
      }
    }
  }
  const coat = () => pick([rgb(46, 52, 92), rgb(64, 58, 104), rgb(36, 40, 72), rgb(80, 74, 116)]);
  const skin = () => pick([rgb(222, 172, 128), rgb(200, 140, 104), rgb(180, 120, 90)]);
  function seatedParts(p) {
    const dress = p.woman ? () => pick([rgb(150, 60, 50), rgb(60, 80, 120), rgb(110, 60, 90), rgb(200, 190, 170)]) : coat;
    const parts = [
      { cyl: true, a: [0, .45, 0], b: [0, .98, 0], ra: .2, rb: .16, part: 0, piv: 0, colour: dress, n: 160 },
      { c: [0, 1.12, .02], r: [.09, .11, .1], part: 1, piv: .98, colour: skin, n: 70 },
      { cyl: true, a: [.06, .45, -.1], b: [.06, .45, .32], ra: .07, rb: .06, part: 0, piv: 0, colour: dress, n: 40 },
      { cyl: true, a: [-.06, .45, -.1], b: [-.06, .45, .32], ra: .07, rb: .06, part: 0, piv: 0, colour: dress, n: 40 },
      { cyl: true, a: [.17, .95, 0], b: [.12, .7, .25], ra: .05, rb: .045, part: 1, piv: .7, colour: dress, n: 40 }
    ];
    if (p.hat) parts.push({ c: [0, 1.22, .02], r: [.15, .045, .15], part: 1, piv: .98, colour: () => pick([rgb(30, 30, 40), rgb(210, 180, 100), rgb(60, 50, 50)]), n: 50 });
    else if (p.woman) parts.push({ c: [0, 1.2, -.03], r: [.1, .07, .1], part: 1, piv: .98, colour: () => pick([rgb(50, 36, 30), rgb(230, 220, 200)]), n: 40 });
    return parts;
  }
  function people(Sit, Wk, Wt) {
    for (const p of SITTERS) {
      const fs = Math.cos(p.face), fr = Math.sin(p.face);
      // local: x across them, z the way they face, y up; placed on their chair
      body(Sit, seatedParts(p), q => W(p.s + q[2] * fs - q[0] * fr, p.r + q[2] * fr + q[0] * fs, p.h + q[1]), { leave: p.leave }, p.table);
    }
    const st = STANDER, fs = Math.cos(st.face), fr = Math.sin(st.face);
    body(Sit, [
      { cyl: true, a: [0, 0, 0], b: [0, .95, 0], ra: .09, rb: .14, part: 0, piv: 0, colour: coat, n: 140 },
      { cyl: true, a: [0, .9, 0], b: [0, 1.48, 0], ra: .2, rb: .18, part: 0, piv: 0, colour: coat, n: 180 },
      { c: [0, 1.6, .02], r: [.1, .12, .1], part: 1, piv: 1.48, colour: skin, n: 60 },
      { c: [0, 1.72, 0], r: [.16, .05, .16], part: 1, piv: 1.48, colour: () => rgb(26, 26, 36), n: 50 }
    ], q => W(st.s + q[2] * fs - q[0] * fr, st.r + q[2] * fr + q[0] * fs, TER.h + q[1]), { leave: .9 }, 0);
    // the waiter: white apron to the ankles, dark waistcoat; he walks between the tables (his own transform)
    body(Wt, [
      { cyl: true, a: [-.08, 0, 0], b: [-.08, .9, 0], ra: .06, rb: .08, part: 1, piv: .9, colour: () => rgb(30, 30, 40), n: 80 },
      { cyl: true, a: [.08, 0, 0], b: [.08, .9, 0], ra: .06, rb: .08, part: 2, piv: .9, colour: () => rgb(30, 30, 40), n: 80 },
      { cyl: true, a: [0, .1, .02], b: [0, 1.05, .03], ra: .24, rb: .19, part: 0, piv: 0, colour: () => pick([rgb(244, 240, 226), rgb(226, 222, 210), rgb(250, 248, 236)]), n: 240 },
      { cyl: true, a: [0, 1.0, 0], b: [0, 1.5, 0], ra: .19, rb: .2, part: 0, piv: 0, colour: () => pick([rgb(30, 34, 50), rgb(240, 236, 222)]), n: 160 },
      { cyl: true, a: [.22, 1.45, 0], b: [.26, 1.0, .1], ra: .055, rb: .05, part: 0, piv: 0, colour: () => rgb(236, 232, 220), n: 50 },
      { cyl: true, a: [-.22, 1.45, 0], b: [-.3, 1.1, .2], ra: .055, rb: .05, part: 0, piv: 0, colour: () => rgb(236, 232, 220), n: 50 },
      { c: [0, 1.63, .02], r: [.1, .12, .1], part: 0, piv: 0, colour: skin, n: 60 },
      { c: [0, 1.7, -.02], r: [.1, .06, .1], part: 0, piv: 0, colour: () => rgb(30, 24, 20), n: 40 }
    ], q => q, { local: true, light: .85 }, 1);
    // the people in the street
    WALKERS.forEach((wk, i) => {
      const dress = () => mix3(wk.colour, [0, 0, 0], rnd() * .25);
      const parts = wk.woman ? [
        { cyl: true, a: [0, 0, 0], b: [0, 1.0, 0], ra: .36, rb: .16, part: 3, piv: 1.0, colour: dress, n: 300 },
        { cyl: true, a: [0, .95, 0], b: [0, 1.4, 0], ra: .17, rb: .15, part: 0, piv: 0, colour: dress, n: 140 },
        { c: [0, 1.52, .02], r: [.09, .11, .09], part: 0, piv: 0, colour: skin, n: 50 },
        { c: [0, 1.6, 0], r: [.12, .08, .12], part: 0, piv: 0, colour: () => i === 1 ? rgb(246, 244, 236) : rgb(40, 30, 30), n: 50 }
      ] : [
        { cyl: true, a: [-.09, 0, 0], b: [-.09, .92, 0], ra: .07, rb: .09, part: 1, piv: .92, colour: dress, n: 110 },
        { cyl: true, a: [.09, 0, 0], b: [.09, .92, 0], ra: .07, rb: .09, part: 2, piv: .92, colour: dress, n: 110 },
        { cyl: true, a: [0, .88, 0], b: [0, 1.48, 0], ra: .21, rb: .19, part: 0, piv: 0, colour: dress, n: 200 },
        { c: [0, 1.6, .02], r: [.1, .12, .1], part: 0, piv: 0, colour: skin, n: 50 },
        { c: [0, 1.72, 0], r: [.15, .05, .15], part: 0, piv: 0, colour: () => i === 3 ? rgb(220, 190, 80) : rgb(28, 28, 36), n: 50 }
      ];
      body(Wk, parts, q => q, { local: true, light: .25, leave: [.55, .72, .72, .4, .3][i] }, i);
    });
  }

  // ---- the horse and carriage at the far end of the street
  function carriage(S) {
    const parts = [
      { c: [0, 1.25, 1.2], r: [.32, .36, .85], part: 0, piv: 0, colour: () => pick([rgb(200, 190, 170), rgb(170, 160, 150)]), n: 260 },
      { cyl: true, a: [0, 1.4, 1.95], b: [0, 1.95, 2.35], ra: .17, rb: .13, part: 0, piv: 0, colour: () => pick([rgb(200, 190, 170), rgb(170, 160, 150)]), n: 90 },
      { c: [0, 2.0, 2.5], r: [.12, .14, .26], part: 0, piv: 0, colour: () => rgb(180, 170, 160), n: 60 },
      ...[[-.16, .7], [.16, .7], [-.16, 1.7], [.16, 1.7]].map(([x, z], k) => ({ cyl: true, a: [x, 0, z], b: [x, 1.05, z], ra: .05, rb: .07, part: 2 + k, piv: 1.05, colour: () => rgb(120, 110, 104), n: 50 })),
      { cyl: true, a: [-.75, .7, -1.3], b: [.75, .7, -1.3], ra: .75, rb: .75, part: 0, piv: 0, colour: () => pick(C.dark), n: 0 },
      { c: [0, 1.6, -1.1], r: [.75, .8, .95], part: 0, piv: 0, colour: () => pick([rgb(28, 30, 44), rgb(46, 40, 50)]), n: 420 },
      { c: [0, 2.5, -1.1], r: [.8, .12, 1.0], part: 0, piv: 0, colour: () => rgb(20, 22, 32), n: 120 },
      { c: [0, 2.15, -.1], r: [.2, .3, .2], part: 0, piv: 0, colour: () => rgb(30, 30, 40), n: 70 }
    ];
    body(S, parts, q => q, { local: true, light: .1 }, 0);
    // wheels: rims and spokes that turn
    for (const x of [-.82, .82]) for (const z of [-1.7, -.5]) {
      const R = z < -1 ? .7 : .5;
      for (let i = 0; i < 70; i++) { const a = i / 70 * TAU; S.add([x, R + Math.cos(a) * R, z + Math.sin(a) * R], [0, -Math.sin(a), Math.cos(a)], [1, 0, 0], jit(rgb(40, 34, 30), .2), .1, .04, 0, 0, [-1, .1, 1, R]); }
      for (let k = 0; k < 8; k++) for (let i = 0; i < 4; i++) { const a = k / 8 * TAU, f = (i + .5) / 4; S.add([x, R + Math.cos(a) * R * f, z + Math.sin(a) * R * f], [0, Math.cos(a), Math.sin(a)], [1, 0, 0], jit(rgb(60, 50, 40), .2), .14, .025, 0, 0, [-1, .1, 1, R]); }
    }
  }

  // ---- the rest of the street, the houses at its end, the square behind us
  function blockFace(S, base, s0, s1, r, h, facing, palette, winP) {
    const n = facing > 0 ? RIGHT : RIGHT.map(v => -v);
    bq(base, [s0, r, 0], [s1, r, 0], [s1, r, h], [s0, r, h], rgb(22, 24, 48));
    cover(S, [s0, r + facing * .01, 0], [s1 - s0, 0, 0], [0, 0, h], n, .0144, 1.3, () => pick(palette), vert, { warmK: .25, warm: C.awning });
    for (let s = s0 + 1.2; s < s1 - 1; s += rr(2.6, 3.6)) for (let f = 0; f < Math.floor((h - 1) / 3.1); f++) {
      const lit = rnd() < winP, th = rr(.15, 1.1), hh = 1.1 + f * 3.1;
      cover(S, [s, r + facing * .03, hh], [.9, 0, 0], [0, 0, 1.5], n, .0144, 2, () => lit ? pick(C.win) : rgb(30, 30, 58), () => [0, 1, 0], { noWarm: true, fx: () => lit ? [-1, -(1 + th), 0, 0] : [-1, 0, 0, 0] });
    }
  }
  function street(S, base) {
    // the right side: the little lit shop, and the houses on down the street
    let first = 0;
    for (let a = 15; a < 130;) {
      const len = a === 15 ? 9 : rr(6, 12), b = Math.min(a + len, 130), r = rightAt((a + b) / 2), h = a === 15 ? 9.5 : rr(8, 12);
      blockFace(S, base, a, b, r, h, -1, C.dark, a < 40 ? .2 : .14);
      if (a === 15) first = h;
      a = b;
    }
    // the corner of the first house, facing the square
    bq(base, [15, rightAt(15), 0], [15, 20, 0], [15, 20, first], [15, rightAt(15), first], rgb(22, 24, 48));
    cover(S, [14.99, rightAt(15), 0], [0, 15, 0], [0, 0, first], AHEAD.map(v => -v), .0144, 1.3, () => pick(C.dark), () => [0, 1, 0], { warmK: .2, warm: C.awning });
    // the shop front: tall windows of orange, green and yellow light, a striped blind over it
    for (let s = SHOP.s0; s < SHOP.s1; s += 1.55) {
      const r = rightAt(s) - .04, lit = pick(C.shop);
      cover(S, [s, r, .3], [1.25, 0, 0], [0, 0, 2.6], RIGHT.map(v => -v), .0096, 2.2, () => lit, () => [0, 1, 0], { noWarm: true, fx: () => [-1, 1, 0, 0] });
      cover(S, [s + 1.25, r, 0], [.3, 0, 0], [0, 0, 3.1], RIGHT.map(v => -v), .0096, 2, () => rgb(40, 40, 60), () => [0, 1, 0], { noWarm: true });
    }
    for (let s = SHOP.s0; s < SHOP.s1; s += .09) { const r = rightAt(s) - .35, k = Math.floor((s - SHOP.s0) / .45) % 2; S.add(W(s, r, 3.2 + rr(-.18, .18)), [0, 1, 0], RIGHT.map(v => -v), jit(k ? rgb(214, 66, 48) : rgb(240, 214, 96), .1), .3, .16, 1, 0, [-1, .9, 0, 0]); }
    // down the left beyond the café, more houses; and at the end, the dark of the rue du Palais and a belfry over it
    for (let s = 60; s < 130; s += 5) blockFace(S, base, s, s + 5, FACADE + .01, rr(10, 14), 1, C.dark, .15);
    bq(base, [130, FACADE, 0], [130, 6, 0], [130, 6, 14], [130, FACADE, 14], rgb(14, 14, 30));
    const T = { s: 72, r: 4.2 };
    for (let i = 0; i < 900 * Q.land; i++) {
      const f = rnd(), h = f * 19, w = h > 15 ? (19 - h) * .5 : 1.6, a = rnd() * TAU;
      const p = W(T.s + Math.cos(a) * w, T.r + Math.sin(a) * w, h + 2);
      S.add(p, [0, 1, 0], [Math.cos(a), 0, Math.sin(a)], jit(pick(C.dark), .2), .012 * eyeDist(p), .005 * eyeDist(p), 0, 0, [-1, 0, 0, 0]);
    }
  }
  // the tree on the right, and the plane trees round the square
  function tree(S, base, T) {
    const c0 = W(T.s, T.r, 0);
    for (let i = 0; i < 160 * Q.land; i++) { const y = rnd() * T.h * .5, p = W(T.s + (rnd() - .5) * .3, T.r + (rnd() - .5) * .3, y); S.add(p, [0, 1, 0], AHEAD, jit(rgb(70, 64, 60), .2), .2, .08, 0, 0, [-1, LIT(p) * .5, 0, 0]); }
    const cy = T.h - T.crown, n = Math.round(T.crown * T.crown * 360 * Q.land);
    for (let i = 0; i < n; i++) {
      const u = rnd() * TAU, v = Math.acos(rr(-.7, 1)), rad = T.crown * Math.cbrt(rr(.4, 1));
      const p = [c0[0] + Math.sin(v) * Math.cos(u) * rad, cy + Math.cos(v) * rad * .85, c0[2] + Math.sin(v) * Math.sin(u) * rad * 1.1], L = LIT(p);
      // he drew its leaves as long, drooping green strokes
      S.add(p, [Math.cos(u) * .4, -1, Math.sin(u) * .4], [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)], jit(L > .05 ? mix3(pick(C.leaf), rgb(170, 190, 90), L * .6) : pick(C.leaf), .2), .3 * (.7 + .6 * rnd()), .07, 0, .04, [-1, L, 0, 0]);
    }
  }
  function square(S, base) {
    // houses round the rest of the square, a few windows lit
    blockFace(S, base, -30, 3, FACADE, 14, 1, C.dark, .2);
    blockFace(S, base, -30, 6, 24, 13, -1, C.dark, .22);
    const back = -28; bq(base, [back, -30, 0], [back, 30, 0], [back, 30, 14], [back, -30, 14], rgb(22, 24, 48));
    cover(S, [back + .01, -30, 0], [0, 60, 0], [0, 0, 14], AHEAD, .0168, 1.2, () => pick(C.dark), () => [0, 1, 0], { noWarm: true });
    // what he left out: just beside the little shop, the corner of a Roman forum, two columns and a scrap of pediment in a house front
    const R = 9.4, s0 = 8.7, s1 = 13.3;
    blockFace(S, base, 6, 14.9, R + .3, 12, -1, C.dark, .25);
    for (const sc of [9.5, 12.5]) {
      for (let i = 0; i < 1100 * Q.land; i++) {
        const h = rnd() * 7.2, a = rnd() * Math.PI + Math.PI / 2, rad = .42, p = W(sc + Math.sin(a) * rad, R + Math.cos(a) * rad * .5 - .2, h), L = LIT(p);
        S.add(p, [0, 1, 0], [Math.sin(a), 0, Math.cos(a)].map((v, k) => v), jit(mix3(rgb(150, 150, 170), rgb(196, 190, 170), rnd()), .14), .22, .06, 0, 0, [-1, L, 0, 0]);
      }
      for (let i = 0; i < 260 * Q.land; i++) { const a = rnd() * TAU, rr2 = rr(.4, .62), h = 7.2 + rnd() * .8; S.add(W(sc + Math.cos(a) * rr2, R - .2 + Math.sin(a) * rr2 * .5, h), [Math.cos(a), .4, Math.sin(a)], [0, 1, 0], jit(rgb(176, 172, 160), .15), .14, .07, 0, 0, [-1, 0, 0, 0]); }
    }
    cover(S, [s0 - .4, R - .45, 8], [s1 - s0 + .8, 0, 0], [0, 0, 1.4], RIGHT.map(v => -v), .012, 2, () => pick([rgb(170, 166, 160), rgb(140, 140, 156)]), () => wv(1, 0, 0), { noWarm: true });
    for (let i = 0; i < 500 * Q.land; i++) { const f = rnd(), g = rnd() * (1 - Math.abs(f * 2 - 1)); S.add(W(lerp(s0 - .4, s1 + .4, f), R - .45, 9.4 + g * 1.4), wv(1, 0, 0), RIGHT.map(v => -v), jit(rgb(160, 156, 150), .15), .2, .07, 0, 0, [-1, 0, 0, 0]); }
    // his easel, just behind where he stood, with the picture on it begun
    const E = { s: -.9, r: .45 };
    for (const [ds, dr] of [[.35, -.3], [.35, .3], [-.4, 0]]) for (let i = 0; i < 18; i++) { const f = i / 18; S.add(W(E.s + ds * (1 - f), E.r + dr * (1 - f), f * 1.75), [-ds, 1.75, -dr], AHEAD, jit(rgb(140, 96, 52), .15), .12, .03, 0, 0, [-1, .1, 0, 0]); }
    for (let i = 0; i < 420; i++) {
      const a = rnd(), b = rnd(), p = W(E.s + .37, E.r - .33 + a * .66, 1.0 + b * .82);
      const col = b > .62 && a > .3 ? (rnd() < .3 ? rgb(250, 240, 200) : rgb(92, 110, 176)) : a < .45 ? (b > .3 ? rgb(232, 200, 70) : rgb(206, 110, 44)) : b < .35 ? pick(C.cobble) : rgb(40, 40, 76);
      S.add(p, [0, 1, 0], AHEAD.map(v => -v), jit(col, .1), .07, .03, 1, 0, [-1, .1, 0, 0]);
    }
  }

  // the lantern's haze, and the small glows of lit windows and the shop
  function glows() {
    const list = [[LANT.x, LANT.y, LANT.z, 1.9, .8, 0]];
    for (let s = SHOP.s0 + .6; s < SHOP.s1; s += 1.55) { const p = W(s, rightAt(s) - .3, 1.6); list.push([...p, 1.9, .8, 1.3]); }
    [[9.9, 1.4], [12.1, 1.4], [15, 1.8], [18, 1.4], [21, 1.8]].forEach(([s, h]) => { const p = W(s, FACADE + .25, h); list.push([...p, 1.2, .35, 1.3]); });
    const g = quadGeo(), P = new Float32Array(list.length * 3), G = new Float32Array(list.length * 4);
    list.forEach((l, i) => { P.set(l.slice(0, 3), i * 3); G.set([l[3], l[4], 0, l[5] ? rr(.6, 1.15) : 0], i * 4); });
    g.setAttribute('aPos', inst(P, 3)); g.setAttribute('aGlow', inst(G, 4)); g.instanceCount = list.length;
    return g;
  }

