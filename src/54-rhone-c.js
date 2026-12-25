  // ================================================================ the world, in paint
  class Strokes {
    constructor(cap) {
      this.cap = cap; this.n = 0;
      this.pos = new Float32Array(cap * 3); this.tan = new Float32Array(cap * 3); this.nor = new Float32Array(cap * 3);
      this.col = new Float32Array(cap * 4); this.size = new Float32Array(cap * 4); this.fx = new Float32Array(cap * 4);
    }
    // p, t, n: where, which way the brush went, which way the surface faces. fx: nearest lamp, how much it lights this, part, pivot.
    add(p, t, n, c, len, wid, lie, sway, fx) {
      if (this.n >= this.cap) return -1;
      const i = this.n++, tl = Math.hypot(t[0], t[1], t[2]) || 1, nl = Math.hypot(n[0], n[1], n[2]) || 1;
      this.pos[i * 3] = p[0]; this.pos[i * 3 + 1] = p[1]; this.pos[i * 3 + 2] = p[2];
      this.tan[i * 3] = t[0] / tl; this.tan[i * 3 + 1] = t[1] / tl; this.tan[i * 3 + 2] = t[2] / tl;
      this.nor[i * 3] = n[0] / nl; this.nor[i * 3 + 1] = n[1] / nl; this.nor[i * 3 + 2] = n[2] / nl;
      this.col[i * 4] = c[0]; this.col[i * 4 + 1] = c[1]; this.col[i * 4 + 2] = c[2]; this.col[i * 4 + 3] = rnd();
      this.size[i * 4] = len; this.size[i * 4 + 1] = wid; this.size[i * 4 + 2] = lie; this.size[i * 4 + 3] = sway || 0;
      const f = fx || NOFX; this.fx[i * 4] = f[0]; this.fx[i * 4 + 1] = f[1]; this.fx[i * 4 + 2] = f[2] || 0; this.fx[i * 4 + 3] = f[3] || 0;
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
  const NOFX = [-1, 0, 0, 0];
  // the solid dark under the paint
  class Base {
    constructor() { this.p = []; this.c = []; }
    tri(a, b, c, col) { for (const v of [a, b, c]) this.p.push(v[0], Math.max(v[1], 0), v[2]); for (let i = 0; i < 3; i++) this.c.push(...col); }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    // a block standing on the ground: centre of its foot, size, the direction its front faces
    box(x, y, z, w, h, d, fx, fz, col, roof) {
      const tx = -fz, tz = fx, P = (a, b, c) => [x + tx * a + fx * c, y + b, z + tz * a + fz * c];
      const A = P(-w / 2, 0, d / 2), B = P(w / 2, 0, d / 2), C = P(w / 2, 0, -d / 2), D = P(-w / 2, 0, -d / 2);
      const A2 = P(-w / 2, h, d / 2), B2 = P(w / 2, h, d / 2), C2 = P(w / 2, h, -d / 2), D2 = P(-w / 2, h, -d / 2);
      this.quad(A, B, B2, A2, col); this.quad(B, C, C2, B2, col); this.quad(C, D, D2, C2, col); this.quad(D, A, A2, D2, col);
      if (roof) { const R1 = P(-w / 2, h + roof, 0), R2 = P(w / 2, h + roof, 0); this.quad(A2, B2, R2, R1, col); this.quad(D2, C2, R2, R1, col); this.tri(A2, R1, D2, col); this.tri(B2, R2, C2, col); }
      else this.quad(A2, B2, C2, D2, col);
    }
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
  }

  // ---- tubes of colour, read off the canvas and off his letter: "the sky is aquamarine, the water royal blue,
  // the ground mauve; the town blue and purple; the gas yellow, its reflections russet gold going down to green bronze"
  const C = {
    water: [rgb(10, 22, 68), rgb(20, 44, 120), rgb(34, 74, 158), rgb(62, 112, 186), rgb(66, 134, 150), rgb(118, 160, 196), rgb(16, 52, 66), rgb(30, 60, 140)],
    strand: [rgb(124, 108, 150), rgb(84, 98, 164), rgb(62, 128, 132), rgb(98, 142, 100), rgb(164, 150, 88), rgb(184, 186, 124), rgb(128, 164, 190), rgb(70, 108, 168), rgb(146, 122, 160), rgb(76, 146, 140)],
    strandDark: [rgb(40, 66, 120), rgb(34, 84, 104), rgb(56, 58, 110), rgb(30, 54, 96), rgb(50, 92, 110), rgb(72, 70, 120)],
    spit: [rgb(186, 186, 124), rgb(160, 172, 108), rgb(204, 206, 156), rgb(140, 160, 104), rgb(176, 168, 96)],
    stone: [rgb(98, 118, 150), rgb(120, 136, 168), rgb(78, 96, 136), rgb(140, 150, 176)],
    wall: [rgb(30, 42, 88), rgb(46, 42, 96), rgb(24, 32, 70), rgb(54, 52, 110), rgb(34, 56, 94), rgb(48, 36, 84)],
    roof: [rgb(26, 32, 66), rgb(38, 34, 72), rgb(22, 28, 54), rgb(46, 40, 80)],
    far: [rgb(14, 20, 46), rgb(22, 26, 58), rgb(12, 16, 38), rgb(28, 30, 64)],
    leaf: [rgb(12, 30, 34), rgb(18, 44, 40), rgb(26, 56, 50), rgb(14, 24, 44)],
    warm: [rgb(204, 150, 72), rgb(228, 192, 104), rgb(188, 128, 60), rgb(236, 206, 128)],
    win: [rgb(255, 204, 92), rgb(250, 182, 70), rgb(255, 226, 140)],
    iron: [rgb(14, 18, 36), rgb(20, 26, 48), rgb(28, 30, 56)]
  };
  // which lamp lights this point, and how much
  function lampLit(x, y, z, reach) {
    let best = -1, bl = 0;
    for (const L of LAMPS) { const d = Math.hypot(L.p.x - x, (L.p.y - y) * 1.2, L.p.z - z), l = Math.max(0, 1 - d / (reach * (.6 + .4 * L.size))); if (l > bl) { bl = l; best = L.i; } }
    return [best, Math.min(1, bl * bl * 1.4)];
  }
  // a colour as it is painted: the tube, then the gas on it if a lamp is near
  function under(c, x, y, z, reach) {
    const [li, l] = lampLit(x, y, z, reach || 18);
    return { c: l > .02 ? mix3(c, pick(C.warm), l * .72) : c, fx: [li, l, 0, 0] };
  }
  // strokes are sized for whoever looks: his eye, except where the ride goes close, which gets a second, finer coat
  let VIEW = EYE, KMUL = 1;
  const eyeDist = (x, y, z) => Math.hypot(x - VIEW.x, y - VIEW.y, z - VIEW.z);

  // Cover a flat patch with strokes, as many as it takes from his eye: p0 a corner, eu and ev its two sides.
  // k is the spacing of the strokes as an angle seen from the eye; each stroke is lk spacings long and wk wide.
  function cover(S, p0, eu, ev, nrm, k, layers, colour, dir, o) {
    o = o || {}; k *= KMUL;
    const lu = Math.hypot(...eu), lv = Math.hypot(...ev), nu = Math.max(1, Math.ceil(lu / 8)), nv = Math.max(1, Math.ceil(lv / 8)), nl = Math.hypot(...nrm) || 1;
    const lk = o.lk || 2.6, wk = o.wk || 1, mn = o.min || 0;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const cx = p0[0] + eu[0] * (i + .5) / nu + ev[0] * (j + .5) / nv, cy = p0[1] + eu[1] * (i + .5) / nu + ev[1] * (j + .5) / nv, cz = p0[2] + eu[2] * (i + .5) / nu + ev[2] * (j + .5) / nv;
      const r = Math.max(1, eyeDist(cx, cy, cz)), cell = Math.max(mn, k * r);
      const facing = Math.max(r < 60 ? .7 : .3, Math.abs(((cx - VIEW.x) * nrm[0] + (cy - VIEW.y) * nrm[1] + (cz - VIEW.z) * nrm[2]) / (r * nl)));
      const n = Math.round((lu / nu) * (lv / nv) / (cell * cell) * layers * facing * Q.land + rnd());
      for (let m = 0; m < n; m++) {
        const a = (i + rnd()) / nu, b = (j + rnd()) / nv;
        const p = [p0[0] + eu[0] * a + ev[0] * b, p0[1] + eu[1] * a + ev[1] * b, p0[2] + eu[2] * a + ev[2] * b];
        const c2 = Math.max(mn, k * Math.max(1, eyeDist(...p))), t = dir(a, b), u = under(colour(a, b, p), p[0], p[1], p[2], o.reach);
        const fx = o.fx ? o.fx(a, b, u.fx) : u.fx;
        S.add(p, t, nrm, jit(u.c, .14), c2 * lk * (.7 + .6 * rnd()), c2 * wk * (.75 + .5 * rnd()), o.lie === undefined ? 1 : o.lie, o.sway || 0, fx);
      }
    }
  }

  // ---- the river
  function waterStrokes(S) {
    const N = Math.round(66000 * Q.land), s0 = Math.sin(.1 * DEG), s1 = Math.sin(68 * DEG), o = {};
    for (let i = 0; i < N; i++) {
      let d, inside = rnd() < .4;
      if (inside) d = PAINT.ray(rnd() * 1.06 - .03, 1 - lerp(.43, 1.03, rnd()));
      else { const az = rr(-178, 178) * DEG; d = dirOf(az, -Math.asin(lerp(s0, s1, Math.pow(rnd(), 1.3)))); }
      if (d.y > -1e-4) continue;
      const t = -EYE.y / d.y, x = EYE.x + d.x * t, z = EYE.z + d.z * t;
      if (t > 2600 || ground(x, z).k !== 0) continue;
      // does the strand or a wall stand between his eye and this bit of water?
      let blocked = false;
      for (const f of [.55, .75, .88, .96]) { const tt = t * f; if (EYE.y + d.y * tt < landH(EYE.x + d.x * tt, EYE.z + d.z * tt)) { blocked = true; break; } }
      if (blocked && rnd() < .85) continue;
      // the current runs along the river; in the bay under the town it follows the curve of the quay
      let tx = 1, tz = .04 * noise(x * .02, z * .02);
      if (x < 10 && z > -260) { const n = ARC.near(x, z); ARC.at(n.s, o); const w = smooth(60, 5, n.d) * smooth(-20, 2, -x); tx = lerp(tx, -o.tx, w); tz = lerp(tz, -o.tz, w); }
      const dep = -Math.asin(d.y), graze = 1 - smooth(.3 * DEG, 9 * DEG, dep);
      // lanes of lighter and darker water, as he laid them
      const lane = .55 + .34 * fbm(x * .03 + 3, z * .16) + .22 * graze + (rnd() - .5) * .34;
      const nearShore = smooth(14, 2, Math.min(STRAND.near(x, z).d, ARC.near(x, z).d));
      let c = lane < .2 ? C.water[0] : lane < .44 ? C.water[1] : lane < .64 ? (rnd() < .35 ? C.water[7] : C.water[2]) : lane < .82 ? C.water[3] : rnd() < .6 ? C.water[4] : C.water[5];
      if (nearShore > .2 && rnd() < nearShore * .55) c = rnd() < .5 ? C.water[6] : C.strand[2];
      const big = inside ? 1 : 1.35, len = .016 * t * (.65 + .7 * rnd()) * big, wid = .0046 * t * (.7 + .6 * rnd()) * big;
      S.add([x, .015, z], [tx + (rnd() - .5) * .18, 0, tz + (rnd() - .5) * .18], [0, 1, 0], jit(c, .16), len, wid, 1, 0);
    }
  }

  // ---- the strand under his feet: mauve and blue and green, laid on in long strokes that climb to the right
  function strandStrokes(S, base) {
    const N = Math.round(17000 * Q.land), N2 = Math.round(9000 * Q.land), s0 = Math.sin(3 * DEG), s1 = Math.sin(72 * DEG), s2 = Math.sin(22 * DEG), s3 = Math.sin(80 * DEG);
    for (let i = 0; i < N + N2; i++) {
      // the canvas, the strand round it, and (for a tall screen, or looking down) the ground right under his feet
      const d = i >= N ? dirOf(rr(-100, 100) * DEG, -Math.asin(lerp(s2, s3, rnd()))) : rnd() < .55 ? PAINT.ray(rnd() * 1.06 - .03, 1 - lerp(.62, 1.03, rnd())) : dirOf(rr(-115, 115) * DEG, -Math.asin(lerp(s0, s1, rnd())));
      if (d.y > -.01) continue;
      // march down the sight line between the height of the strand's top and the water
      let ta = (EYE.y - STRAND_H - .3) / -d.y, tb = EYE.y / -d.y, hitT = -1;
      for (let k = 0; k <= 14; k++) { const t = lerp(ta, tb, k / 14), x = EYE.x + d.x * t, z = EYE.z + d.z * t, g = ground(x, z); if (g.k !== 1 && g.k !== 0) continue; if (EYE.y + d.y * t <= g.h) { hitT = t; break; } }
      if (hitT < 0) continue;
      const x = EYE.x + d.x * hitT, z = EYE.z + d.z * hitT, g = ground(x, z);
      if (g.k !== 1) continue;
      const y = g.h, zw = waterZ(x), f = sat((z - zw) / (QUAY - zw));
      const spit = Math.exp(-Math.pow((x - 2.2) / 3.2, 2)) * smooth(.4, .05, f);
      let c = rnd() < spit * 1.4 ? pick(C.spit) : rnd() < .62 ? pick(C.strandDark) : pick(C.strand);
      if (f < .12 && rnd() < .5) c = mix3(c, C.water[6], .5);
      const u = under(c, x, y, z, 9);
      // strokes climb to the right as seen from the wharf, and turn along the waterline near the river
      const ang = lerp(.62, .12, smooth(.3, 0, f)) + (rnd() - .5) * .35, tx = Math.cos(ang), tz = -Math.sin(ang);
      const gy = (ground(x + tx * .3, z + tz * .3).h - y) / .3;
      S.add([x, y + .02, z], [tx, gy, tz], [0, 1, 0], jit(u.c, .15), .03 * hitT * (.6 + .8 * rnd()), .0068 * hitT * (.7 + .6 * rnd()), .25, 0, u.fx);
    }
    // its dark ground
    const xs = []; for (let x = -8.5; x < 420; x += x < 30 ? .8 : x < 100 ? 3 : 12) xs.push(x);
    for (let i = 1; i < xs.length; i++) for (let j = 0; j < 8; j++) {
      const P = (x, f) => { const zw = waterZ(x), z = lerp(zw - .6, QUAY, f); return [x, Math.max(ground(x, z).h, 0) - .04, z]; };
      const col = mix3(rgb(62, 66, 108), rgb(44, 70, 96), j / 8);
      base.quad(P(xs[i - 1], j / 8), P(xs[i], j / 8), P(xs[i], (j + 1) / 8), P(xs[i - 1], (j + 1) / 8), col);
    }
  }

  // ---- our wharf and the square behind it
  function wharf(S, base) {
    // the wall of the wharf, from the strand up to where he stood
    cover(S, [-9, STRAND_H - .2, QUAY], [430, 0, 0], [0, QUAY_H - STRAND_H + .2, 0], [0, 0, -1], .009, .9, () => pick(C.stone), () => [1, (rnd() - .5) * .15, 0], { min: .14 });
    base.quad([-9, 0, QUAY], [430, 0, QUAY], [430, QUAY_H, QUAY], [-9, QUAY_H, QUAY], rgb(30, 38, 66));
    // the top of the wharf and the square: gravel under the gas
    const N = Math.round(56000 * Q.land), s0 = Math.sin(.4 * DEG), s1 = Math.sin(75 * DEG);
    for (let i = 0; i < N; i++) {
      const d = dirOf(rr(-180, 180) * DEG, -Math.asin(lerp(s0, s1, rnd())));
      const t = (EYE.y - QUAY_H) / -d.y, x = EYE.x + d.x * t, z = EYE.z + d.z * t;
      if (t > 400 || ground(x, z).k !== 2) continue;
      const sq = smooth(8, 30, z), u = under(rnd() < sq * .55 ? pick([rgb(150, 126, 82), rgb(126, 108, 78), rgb(170, 146, 96)]) : rnd() < .3 ? pick(C.stone) : rnd() < .5 ? rgb(92, 84, 120) : rgb(70, 78, 112), x, QUAY_H, z, 24);
      S.add([x, QUAY_H + .02, z], [Math.cos(i), 0, Math.sin(i * 1.3)], [0, 1, 0], jit(u.c, .15), .02 * t * (.6 + .8 * rnd()), .007 * t * (.7 + .6 * rnd()), 1, 0, u.fx);
    }
    base.quad([-400, QUAY_H - .05, QUAY], [900, QUAY_H - .05, QUAY], [900, QUAY_H - .05, 900], [-400, QUAY_H - .05, 900], rgb(74, 64, 70));
    // the square in front of the Yellow House, painted a second time as seen from the middle of it
    VIEW = V3(-14, QUAY_H + 1.6, 42);
    const N2 = Math.round(38000 * Q.land), t0 = Math.sin(.8 * DEG), t1 = Math.sin(70 * DEG);
    for (let i = 0; i < N2; i++) {
      const d = dirOf(rr(95, 265) * DEG, -Math.asin(lerp(t0, t1, Math.pow(rnd(), 1.6)))), t = 1.6 / -d.y, x = VIEW.x + d.x * t, z = VIEW.z + d.z * t;
      if (t > 160 || ground(x, z).k !== 2 || z < 8) continue;
      const u = under(rnd() < .6 ? pick([rgb(150, 126, 82), rgb(126, 108, 78), rgb(170, 146, 96), rgb(110, 96, 90)]) : rnd() < .5 ? rgb(92, 84, 120) : rgb(70, 78, 112), x, QUAY_H, z, 24);
      S.add([x, QUAY_H + .03, z], [Math.cos(i * .7), 0, Math.sin(i * 1.1)], [0, 1, 0], jit(u.c, .15), .03 * t * (.6 + .8 * rnd()), .011 * t * (.7 + .6 * rnd()), 1, 0, u.fx);
    }
    VIEW = EYE;
  }

  // ---- the quay round the knee, and Arles above it
  const TOWN = [], TOWERS = [], TREES = [];
  function layTown() {
    const o = {};
    // first row along the quay road, second row higher up the rock behind
    for (const [from, to, back, hLo, hHi] of [[24, 820, 9, 9, 17], [46, 640, 24, 12, 21]]) {
      for (let s = from; s < to;) {
        const w = rr(7, 13.5), d = rr(9, 13); ARC.at(Math.min(s + w / 2, ARC.len), o);
        const nx = o.tz, nz = -o.tx, b = back + rr(0, 2.5) + d / 2;
        const tall = s < 120 ? .55 + .45 * smooth(60, 120, s) * .5 : s < 430 ? 1 : .7;
        TOWN.push({ x: o.x + nx * b, z: o.z + nz * b, w, d, h: lerp(hLo, hHi, rnd()) * tall + 3, fx: -nx, fz: -nz, s, row: back > 15 ? 1 : 0 });
        s += w + rr(.2, 2);
      }
    }
    // two towers, after Saint-Julien and Saint-Trophime: one tapering to a spire, one square with a low pyramid
    [[150, 32, 38, 6.5, 'spire'], [258, 24, 33, 8.5, 'pyramid']].forEach(([s, back, h, w, kind]) => { ARC.at(s, o); const nx = o.tz, nz = -o.tx; TOWERS.push({ x: o.x + nx * back, z: o.z + nz * back, h, w, kind, fx: -nx, fz: -nz }); });
    // plane trees along the quay road where it leaves our wharf
    for (let s = 16; s < 118; s += rr(11, 16)) { ARC.at(s, o); const nx = o.tz, nz = -o.tx; TREES.push({ x: o.x + nx * 4.5, z: o.z + nz * 4.5, h: rr(13, 17), r: rr(3.8, 5.2) }); }
    // the Trinquetaille church and the square in front of the Yellow House get theirs below
  }
  function blockStrokes(S, base, B, palette, roofs, winP) {
    const gy = Math.min(ground(B.x + B.fx * B.d / 2, B.z + B.fz * B.d / 2).h, ground(B.x, B.z).h) - .3, tx = -B.fz, tz = B.fx;
    const P = (a, b, c) => [B.x + tx * a + B.fx * c, gy + b, B.z + tz * a + B.fz * c];
    const roof = B.d * .17, wall = pick(palette), wall2 = pick(palette), H = B.h;
    base.box(B.x, gy, B.z, B.w, H, B.d, B.fx, B.fz, mix3(wall, [0, 0, .04], .55), roof);
    const col = () => rnd() < .7 ? wall : wall2;
    // the front, facing the river
    cover(S, P(-B.w / 2, 0, B.d / 2 + .02), [tx * B.w, 0, tz * B.w], [0, H, 0], [B.fx, 0, B.fz], .0055, 1.3, col, () => rnd() < .7 ? [tx, (rnd() - .5) * .3, tz] : [0, 1, 0], { min: .05 });
    // the ends, which you only see from along the river
    [-1, 1].forEach(e => cover(S, P(e * B.w / 2 + e * .02, 0, B.d / 2), [-B.fx * B.d, 0, -B.fz * B.d], [0, H, 0], [tx * e, 0, tz * e], .007, 1, col, () => [B.fx, (rnd() - .5) * .4, B.fz], { min: .05 }));
    // the roof, two slopes of dark tile
    const R1 = P(-B.w / 2, H + roof, 0), rv = [B.fx * B.d / 2, -roof, B.fz * B.d / 2], rb = [-B.fx * B.d / 2, -roof, -B.fz * B.d / 2];
    cover(S, R1, [tx * B.w, 0, tz * B.w], rv, [B.fx * .3, 1, B.fz * .3], .006, 1.2, () => pick(roofs), () => [tx, 0, tz], { min: .05 });
    cover(S, R1, [tx * B.w, 0, tz * B.w], rb, [-B.fx * .3, 1, -B.fz * .3], .009, .8, () => pick(roofs), () => [tx, 0, tz], { min: .05 });
    // windows: some lit, and each lit one goes out at its own hour of the night
    const floors = Math.floor((H - 1) / 3.1), cols = Math.max(1, Math.floor(B.w / 2.7));
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      if (rnd() < .2) continue;
      const lit = rnd() < winP, th = rr(.12, 1.25), a = (c + .5) / cols * B.w - B.w / 2 + (rnd() - .5) * .3, b = 1.4 + f * 3.1 + 1;
      const p = P(a, b, B.d / 2 + .07), r = eyeDist(...p), wc = lit ? pick(C.win) : rgb(14, 18, 40);
      const n = Math.max(1, Math.round(lerp(4, 1, smooth(40, 300, r))));
      for (let m = 0; m < n; m++) S.add([p[0] + tx * (rnd() - .5) * .7, p[1] + (rnd() - .5) * 1.1, p[2] + tz * (rnd() - .5) * .7], [0, 1, 0], [B.fx, 0, B.fz], jit(wc, .1), Math.max(.6, .0075 * r), Math.max(.35, .0042 * r), 1, 0, lit ? [-1, -(1 + th), 0, 0] : NOFX);
    }
  }
  function towerStrokes(S, base, T) {
    const gy = ground(T.x, T.z).h - .3, tx = -T.fz, tz = T.fx, w = T.w;
    const P = (a, b, c) => [T.x + tx * a + T.fx * c, gy + b, T.z + tz * a + T.fz * c];
    const shaft = T.kind === 'spire' ? T.h * .62 : T.h * .86, cap = T.h - shaft;
    base.box(T.x, gy, T.z, w, shaft, w, T.fx, T.fz, rgb(20, 24, 50), 0);
    const faces = [[P(-w / 2, 0, w / 2 + .02), [tx * w, 0, tz * w], [T.fx, 0, T.fz]], [P(w / 2 + .02, 0, w / 2), [-T.fx * w, 0, -T.fz * w], [tx, 0, tz]], [P(-w / 2 - .02, 0, -w / 2), [T.fx * w, 0, T.fz * w], [-tx, 0, -tz]], [P(w / 2, 0, -w / 2 - .02), [-tx * w, 0, -tz * w], [-T.fx, 0, -T.fz]]];
    faces.forEach(([p0, eu, n], i) => cover(S, p0, eu, [0, shaft, 0], n, i === 0 ? .005 : .007, i === 0 ? 1.6 : 1, () => pick(i === 0 ? C.wall : C.far), () => [0, 1, 0], { min: .05 }));
    // belfry openings near the top of the shaft
    for (let k = -1; k <= 1; k += 2) { const p = P(k * w * .22, shaft - 2.8, w / 2 + .1); S.add(p, [0, 1, 0], [T.fx, 0, T.fz], rgb(8, 10, 24), 2.2, .7, 1, 0); }
    // the cap: a tall spire or a low pyramid, drawn as strokes running to its point
    const top = P(0, T.h, 0), steps = Math.round(240 * Q.land * (T.kind === 'spire' ? 1.3 : 1));
    for (let i = 0; i < steps; i++) {
      const side = Math.floor(rnd() * 4), f = Math.sqrt(rnd()), a = (rnd() - .5) * w * (1 - f * .98);
      const ring = [[a, shaft + cap * f, w / 2 * (1 - f)], [w / 2 * (1 - f), shaft + cap * f, a], [a, shaft + cap * f, -w / 2 * (1 - f)], [-w / 2 * (1 - f), shaft + cap * f, a]][side];
      const p = P(...ring), r = eyeDist(...p);
      S.add(p, [top[0] - p[0], top[1] - p[1], top[2] - p[2]], [T.fx, .4, T.fz], jit(pick(C.roof), .2), .012 * r, .0045 * r, 1, 0);
    }
    for (let k = 0; k < 4; k++) { const a = [w / 2, -w / 2][k & 1], c2 = [w / 2, -w / 2][k >> 1]; base.tri(P(a, shaft, c2), P(-a, shaft, c2), top, rgb(18, 20, 44)); base.tri(P(a, shaft, c2), P(a, shaft, -c2), top, rgb(18, 20, 44)); }
  }
  function treeStrokes(S, base, T) {
    const gy = ground(T.x, T.z).h;
    for (let i = 0; i < 70 * Q.land; i++) { const y = rnd() * T.h * .45, r = eyeDist(T.x, gy + y, T.z); S.add([T.x + (rnd() - .5) * .5, gy + y, T.z + (rnd() - .5) * .5], [0, 1, 0], [0, 0, 1], jit(rgb(24, 26, 40), .2), .012 * r, .004 * r, 0, 0); }
    const crownY = gy + T.h * .66, r0 = eyeDist(T.x, crownY, T.z), n = Math.round(T.r * T.r * 3.14 * 2.2 / Math.pow(.0045 * r0, 2) * Q.land * .45);
    for (let i = 0; i < n; i++) {
      const u = rnd() * TAU, v = Math.acos(rr(-.75, 1)), rad = T.r * Math.cbrt(rr(.5, 1));
      const p = [T.x + Math.sin(v) * Math.cos(u) * rad, crownY + Math.cos(v) * rad * .78, T.z + Math.sin(v) * Math.sin(u) * rad];
      const uc = under(pick(C.leaf), p[0], p[1], p[2], 13);
      S.add(p, [Math.cos(u + 1.2), (rnd() - .5) * .8, Math.sin(u + 1.2)], [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)], jit(uc.c, .2), .013 * r0 * (.6 + .8 * rnd()), .0055 * r0 * (.7 + .6 * rnd()), 0, .05, uc.fx);
    }
    const g = new THREE.SphereGeometry(T.r * .85, 10, 7).scale(1, .75, 1).translate(T.x, crownY, T.z), pp = g.attributes.position.array, ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) { const v = k => [pp[ix[i + k] * 3], pp[ix[i + k] * 3 + 1], pp[ix[i + k] * 3 + 2]]; base.tri(v(0), v(1), v(2), rgb(8, 18, 24)); }
  }
  function arcQuay(S, base) {
    const o = {}, o2 = {};
    for (let s = 0; s < ARC.len - 1 && s < 1400;) {
      const step = s < 200 ? 6 : 20, s2 = Math.min(s + step, ARC.len);
      ARC.at(s, o); ARC.at(s2, o2);
      const h1 = wallTop(s), h2 = wallTop(s2), nx = o.tz, nz = -o.tx;
      // the face of the wall, down to the water, and the light band of the parapet along its top that he painted
      base.quad([o.x, -.5, o.z], [o2.x, -.5, o2.z], [o2.x, h2, o2.z], [o.x, h1, o.z], rgb(26, 34, 62));
      base.quad([o.x, h1, o.z], [o2.x, h2, o2.z], [o2.x + nx * 3, h2, o2.z + nz * 3], [o.x + nx * 3, h1, o.z + nz * 3], rgb(44, 52, 80));
      const T = [o2.x - o.x, h2 - h1, o2.z - o.z];
      cover(S, [o.x - nx * .03, 0, o.z - nz * .03], T, [0, h1, 0], [-nx, 0, -nz], .006, 1.3, () => rnd() < .6 ? pick(C.stone) : pick(C.wall), () => [T[0], (rnd() - .5) * .3, T[2]], { reach: 16, min: .07 });
      cover(S, [o.x, h1 + .03, o.z], T, [nx * 2.6, 0, nz * 2.6], [0, 1, 0], .005, 1.6, () => rnd() < .7 ? mix3(pick(C.stone), [.8, .84, .9], .25) : pick(C.stone), () => T, { reach: 16, min: .06, lk: 3, wk: .8 });
      s = s2;
    }
    // the quay road behind the parapet and the ground of the town, rising up the rock
    for (let s = 0; s < ARC.len - 1 && s < 1400;) {
      const step = s < 200 ? 8 : 30, s2 = Math.min(s + step, ARC.len); ARC.at(s, o); ARC.at(s2, o2);
      const offs = [3, 12, 30, 60, 120, 300];
      for (let j = 1; j < offs.length; j++) {
        const Pt = (q, off) => { const x = q.x + q.tz * off, z = q.z - q.tx * off; return [x, ground(x, z).h - .1, z]; };
        base.quad(Pt(o, offs[j - 1]), Pt(o2, offs[j - 1]), Pt(o2, offs[j]), Pt(o, offs[j]), rgb(22, 24, 48));
      }
      s = s2;
    }
  }

  // ---- the iron bridge to Trinquetaille
  function bridge(S, base) {
    const A = BRIDGE.a, B = BRIDGE.b, L = A.distanceTo(B), tx = (B.x - A.x) / L, tz = (B.z - A.z) / L, nx = -tz, nz = tx, top = BRIDGE.deck;
    const at = (f, off, y) => [lerp(A.x, B.x, f) + nx * off, y, lerp(A.z, B.z, f) + nz * off];
    base.quad(at(0, 4, top - .9), at(1, 4, top - .9), at(1, 4, top), at(0, 4, top), rgb(12, 14, 30));
    base.quad(at(0, -4, top), at(1, -4, top), at(1, 4, top), at(0, 4, top), rgb(12, 14, 30));
    const spans = [0, .34, .67, 1];
    for (let i = 1; i < 3; i++) for (const off of [-3, 3]) base.box(at(spans[i], 0, 0)[0], -.3, at(spans[i], 0, 0)[2], 3, top - .9, 9, nx, nz, rgb(30, 34, 58), 0);
    for (let i = 1; i < 3; i++) cover(S, at(spans[i] - .012, 4.6, -.2), [tx * 3.2, 0, tz * 3.2], [0, top - .9, 0], [nx, 0, nz], .005, 1.4, () => pick(C.stone), () => [0, 1, 0], { min: .05 });
    // the arches: iron ribs from pier to pier, and the lattice that hangs the deck from them
    const N = Math.round(1800 * Q.land);
    for (let i = 0; i < N; i++) {
      const sp = Math.floor(rnd() * 3), f = rnd(), g = lerp(spans[sp], spans[sp + 1], f), off = rnd() < .5 ? 4.1 : -4.1, yA = 1.2 + 5 * Math.sin(Math.PI * f);
      const kind = rnd(), p = kind < .5 ? at(g, off, yA) : kind < .8 ? at(g, off, lerp(yA, top - .9, rnd())) : at(g, off, top + rr(0, 1.1));
      const t = kind < .5 ? [tx, 5 * Math.PI * Math.cos(Math.PI * f) / (L * (spans[sp + 1] - spans[sp])), tz] : kind < .8 ? [tx * (rnd() - .5), 1, tz * (rnd() - .5)] : [tx, 0, tz];
      const u = under(pick(C.iron), p[0], p[1], p[2], 10), r = eyeDist(...p);
      S.add(p, t, [nx, 0, nz], u.c, .012 * r, .0032 * r, 1, 0, u.fx);
    }
    cover(S, at(0, 4.15, top - .9), [tx * L, 0, tz * L], [0, .9, 0], [nx, 0, nz], .0045, 1.6, () => pick(C.iron), () => [tx, 0, tz], { reach: 12, lk: 3, wk: .8, min: .05 });
  }

  // ---- Trinquetaille, on the far bank: a low line of houses along its quay
  function farBank(S, base) {
    const o = {}, o2 = {};
    const sRide = FAR.near(RIDE_LAMP.p.x, RIDE_LAMP.p.z).s;
    for (let s = 0; s < FAR.len - 5 && s < 1700; s += 26) {
      FAR.at(s, o); FAR.at(Math.min(s + 26, FAR.len), o2);
      const fine = Math.abs(s + 13 - sRide) < 60;
      base.quad([o.x, -.5, o.z], [o2.x, -.5, o2.z], [o2.x, 2.6, o2.z], [o.x, 2.6, o.z], rgb(18, 22, 46));
      base.quad([o.x, 2.6, o.z], [o2.x, 2.6, o2.z], [o2.x + o2.tz * 400, 3.5, o2.z - o2.tx * 400], [o.x + o.tz * 400, 3.5, o.z - o.tx * 400], rgb(16, 18, 40));
      const T = [o2.x - o.x, 0, o2.z - o.z];
      if (!fine) cover(S, [o.x - o.tz * .05, 0, o.z + o.tx * .05], T, [0, 2.7, 0], [-o.tz, 0, o.tx], .0055, 1.4, () => rnd() < .3 ? pick(C.stone) : pick(C.far), () => T, { reach: 10, min: .05 });
    }
    const near = [];
    for (let s = 6; s < FAR.len && s < 1500;) {
      const w = rr(8, 16), d = rr(9, 12); FAR.at(s + w / 2, o);
      const nx = o.tz, nz = -o.tx, b = 8 + rr(0, 3) + d / 2, B = { x: o.x + nx * b, z: o.z + nz * b, w, d, h: (s < 400 ? rr(5, 9) : rr(4, 7)) + 1, fx: -nx, fz: -nz };
      if (Math.hypot(B.x - RIDE_LAMP.p.x, B.z - RIDE_LAMP.p.z) < 70) { near.push(B); base.box(B.x, ground(B.x, B.z).h - .3, B.z, B.w, B.h, B.d, B.fx, B.fz, rgb(10, 14, 32), B.d * .17); }
      else blockStrokes(S, base, B, C.far, C.roof, .18);
      s += w + rr(.5, 6);
    }
    // where the ride comes in to the far quay: the same walls again, painted for a near eye
    const L = RIDE_LAMP, toL = V3(L.p.x - EYE.x, 0, L.p.z - EYE.z).normalize(), skip = new Base();
    VIEW = V3(L.p.x - toL.x * 20, L.p.y + 3, L.p.z - toL.z * 20); KMUL = 1.8;
    for (const B of near) blockStrokes(S, skip, B, C.far, C.roof, .18);
    const sL = FAR.near(L.p.x, L.p.z).s;
    for (let s = Math.max(0, sL - 73); s < sL + 73; s += 8) { FAR.at(s, o); FAR.at(s + 8, o2); const T = [o2.x - o.x, 0, o2.z - o.z]; cover(S, [o.x - o.tz * .05, 0, o.z + o.tx * .05], T, [0, 2.7, 0], [-o.tz, 0, o.tx], .0055, 1.4, () => rnd() < .3 ? pick(C.stone) : pick(C.far), () => T, { reach: 10, min: .03 }); }
    VIEW = EYE; KMUL = 1;
    // its church tower, dark against the sky beside the bridge
    FAR.at(30, o); towerStrokes(S, base, { x: o.x + o.tz * 34, z: o.z - o.tx * 34, h: 19, w: 5, kind: 'pyramid', fx: -o.tz, fz: o.tx });
    // and beyond everything, the flat dark line of the Camargue
    const N = Math.round(3500 * Q.land);
    for (let i = 0; i < N; i++) {
      const az = rr(-24, 75) * DEG, r = rr(1600, 2300), x = Math.sin(az) * r, z = -Math.cos(az) * r;
      if (ground(x, z).k === 0 && !inPoly(WESTP, x, z) && !inPoly(EASTP, x, z)) continue;
      const h = 4 + 9 * Math.max(0, noise(az * 9, 3)) + rnd() * 3, y = rnd() * h;
      S.add([x, y, z], [Math.cos(az), (rnd() - .5) * .3, Math.sin(az)], [-Math.sin(az), 0, Math.cos(az)], jit(pick(C.leaf.concat(C.far)), .2), .012 * r, .005 * r, 0, 0);
    }
  }

  // ---- the boats, pulled in against the strand, bows to the left
  const BOATS = [{ c: V3(-.3, 0, -22.4), L: 7.6, B: 2.1, mast: 4.3, yaw: -.05 }, { c: V3(2.9, 0, -23.7), L: 6.6, B: 1.9, mast: 3.9, yaw: .08 }];
  function hullPoint(bt, f, a, o) {
    // f along the hull from stern (0) to bow (1); a round the hull from the top of one side (-1) through the keel to the other (1)
    const half = bt.B / 2 * Math.pow(Math.sin(Math.PI * clamp(.06 + f * .9, 0, 1)), .7), sheer = .62 + .75 * Math.pow(f, 3) + .15 * Math.pow(1 - f, 3);
    const th = a * Math.PI / 2, x = (f - .5) * bt.L, y = sheer - (sheer + .25) * Math.cos(th) * (1 - .2 * Math.pow(Math.abs(Math.sin(th)), 3)), z = half * Math.sin(th);
    const cy = Math.cos(bt.yaw), sy = Math.sin(bt.yaw);
    o[0] = bt.c.x - x * cy + z * sy; o[1] = bt.c.y + y - .1; o[2] = bt.c.z + x * sy + z * cy;
    return o;
  }
  function boats(S, base) {
    BOATS.forEach((bt, bi) => {
      const p = [0, 0, 0], q = [0, 0, 0], r2 = [0, 0, 0];
      const N = Math.round(2600 * Q.land);
      for (let i = 0; i < N; i++) {
        const f = rnd(), a = rr(-1, 1); hullPoint(bt, f, a, p); hullPoint(bt, Math.min(1, f + .02), a, q); hullPoint(bt, f, Math.min(1, a + .04), r2);
        const t = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], n = [(q[1] - p[1]) * (r2[2] - p[2]) - (q[2] - p[2]) * (r2[1] - p[1]), (q[2] - p[2]) * (r2[0] - p[0]) - (q[0] - p[0]) * (r2[2] - p[2]), (q[0] - p[0]) * (r2[1] - p[1]) - (q[1] - p[1]) * (r2[0] - p[0])];
        const inside = rnd() < .18;
        const top = Math.abs(a) > .9; let c = top ? (rnd() < .5 ? rgb(196, 204, 140) : rgb(150, 176, 112)) : rnd() < .5 ? rgb(16, 46, 58) : rnd() < .5 ? rgb(34, 74, 76) : rgb(14, 28, 52);
        if (inside) { c = rgb(30, 34, 50); p[1] -= .05; }
        if (p[1] < .02 && !top) continue;
        const d = eyeDist(...p), u = under(c, p[0], p[1], p[2], 12);
        S.add([p[0], p[1], p[2]], t, n, jit(u.c, .12), Math.max(.12, .016 * d) * (.7 + .6 * rnd()), Math.max(.035, .0045 * d) * (.7 + .6 * rnd()), 1, 0, [u.fx[0], u.fx[1], bi, 0]);
      }
      // the gunwale, picked out in pale green the way he outlined them
      for (const side of [-1, 1]) for (let i = 0; i < 70 * Q.land + 20; i++) { const f = (i + rnd()) / (70 * Q.land + 20); hullPoint(bt, f, side * .99, p); hullPoint(bt, Math.min(1, f + .03), side * .99, q); const d = eyeDist(...p); S.add([p[0], p[1] + .02, p[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]], [0, 1, 0], jit(pick([rgb(190, 206, 138), rgb(160, 190, 120), rgb(214, 214, 160)]), .1), Math.max(.18, .02 * d), Math.max(.04, .0042 * d), .5, 0, [-1, 0, bi, 0]); }
      // the mast, a yard slanting down from it, and the rigging he drew as single lines
      const mx = bt.c.x + .1, mz = bt.c.z, top = bt.mast;
      const line = (a, b, n, col, w) => { const sl = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let i = 0; i < n; i++) { const f = (i + rnd()) / n, pp = [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)], d = eyeDist(...pp); S.add(pp, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [0, 0, 1], jit(col, .1), sl / n * 1.8, Math.max(.025, w * d), 0, 0, [-1, 0, bi, 0]); } };
      line([mx, .5, mz], [mx, top, mz], 26, rgb(24, 30, 36), .0028);
      line([mx + .2, top - .5, mz], [mx - bt.L * .52, .9, mz + .1], 30, rgb(30, 40, 46), .0016);
      line([mx, top, mz], [bt.c.x + bt.L * .48, .7, mz], 18, rgb(60, 80, 80), .0011);
      line([mx, top - .2, mz], [bt.c.x - bt.L * .45, .75, mz], 18, rgb(60, 80, 80), .0011);
    });
  }
  function boatBase() {
    const b = [new Base(), new Base()], p = [0, 0, 0];
    BOATS.forEach((bt, bi) => {
      const G = (f, a) => hullPoint(bt, f, a, [0, 0, 0]);
      for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) { const f0 = i / 16, f1 = (i + 1) / 16, a0 = -1 + j / 4, a1 = -1 + (j + 1) / 4; b[bi].quad(G(f0, a0), G(f1, a0), G(f1, a1), G(f0, a1), rgb(14, 26, 36)); }
    });
    return b;
  }

  // ---- the lovers, arm in arm, coming toward us along the strand
  const PAIR = { home: V3(2.85, 0, -9.3), path: 0 };
  function lovers(S, base) {
    const parts = [];
    const ell = (c, r, part, piv, colour, dirOf2, n) => parts.push({ c, r, part, piv, colour, dirOf2, n });
    const cyl = (a, b, ra, rb, part, piv, colour, n) => parts.push({ a, b, ra, rb, part, piv, colour, n, cyl: true });
    const M = -.28, W = .28;
    const blue = () => pick([rgb(28, 44, 112), rgb(36, 60, 140), rgb(22, 34, 86), rgb(54, 82, 150)]);
    // him: blue smock, lighter trousers, a straw hat
    cyl([M - .1, .0, 0], [M - .09, .9, 0], .06, .085, 1, .9, () => pick([rgb(46, 64, 120), rgb(60, 80, 136), rgb(30, 44, 90)]), 260);
    cyl([M + .1, .0, 0], [M + .09, .9, 0], .06, .085, 2, .9, () => pick([rgb(46, 64, 120), rgb(60, 80, 136), rgb(30, 44, 90)]), 260);
    ell([M, 1.18, 0], [.2, .3, .13], 0, 0, blue, null, 560);
    ell([M, 1.43, 0], [.25, .1, .14], 0, 0, blue, null, 200);
    cyl([M - .25, 1.44, 0], [M - .29, .84, .04], .055, .045, 5, 1.44, blue, 160);
    cyl([M + .2, 1.4, .04], [W - .12, 1.08, .1], .055, .05, 0, 0, blue, 110);
    ell([M, 1.61, .01], [.1, .12, .1], 8, 1.52, () => pick([rgb(214, 160, 120), rgb(190, 130, 96), rgb(170, 110, 84)]), null, 120);
    ell([M, 1.7, 0], [.24, .03, .24], 8, 1.52, () => pick([rgb(214, 190, 104), rgb(236, 214, 130), rgb(180, 150, 76)]), null, 130);
    ell([M, 1.76, 0], [.12, .08, .12], 8, 1.52, () => pick([rgb(214, 190, 104), rgb(236, 214, 130)]), null, 70);
    // her: a long dark-red skirt, a dark bodice, a pale shawl, her hair up
    cyl([W, .0, 0], [W, .98, 0], .4, .18, 7, .98, () => pick([rgb(110, 28, 26), rgb(150, 42, 30), rgb(80, 22, 26), rgb(170, 62, 40)]), 760);
    cyl([W - .05, .02, .1], [W - .05, .1, .1], .06, .06, 3, .5, () => rgb(20, 18, 24), 20);
    ell([W, 1.18, 0], [.17, .24, .12], 0, 0, () => pick([rgb(26, 26, 34), rgb(40, 36, 46), rgb(18, 20, 30)]), null, 360);
    ell([W, 1.31, .02], [.22, .1, .15], 0, 0, () => pick([rgb(170, 176, 160), rgb(130, 150, 140), rgb(200, 200, 180)]), null, 240);
    cyl([W + .2, 1.32, 0], [W + .24, .88, .05], .05, .045, 6, 1.32, () => pick([rgb(26, 26, 34), rgb(40, 36, 46)]), 100);
    ell([W, 1.5, .01], [.09, .11, .09], 8, 1.42, () => pick([rgb(220, 170, 136), rgb(196, 140, 110)]), null, 110);
    ell([W, 1.58, -.04], [.09, .08, .09], 8, 1.42, () => pick([rgb(30, 22, 18), rgb(50, 34, 24)]), null, 80);
    const v = [0, 0, 0];
    for (const pt of parts) {
      const n = Math.round(pt.n * 2.4 * (.6 + .4 * Q.land)), core = Math.round(n * .45);
      for (let i = 0; i < n + core; i++) {
        const deep = i >= n, sh = deep ? .72 : 1;
        let p, nn, t;
        if (pt.cyl) {
          const f = rnd(), th = rnd() * TAU, r = lerp(pt.ra, pt.rb, f), ax = [pt.b[0] - pt.a[0], pt.b[1] - pt.a[1], pt.b[2] - pt.a[2]];
          nn = [Math.cos(th), 0, Math.sin(th)];
          p = [pt.a[0] + ax[0] * f + nn[0] * r * sh, pt.a[1] + ax[1] * f, pt.a[2] + ax[2] * f + nn[2] * r * sh]; t = ax;
        } else {
          const u = rnd() * TAU, w = Math.acos(rr(-1, 1));
          nn = [Math.sin(w) * Math.cos(u), Math.cos(w), Math.sin(w) * Math.sin(u)];
          p = [pt.c[0] + nn[0] * pt.r[0] * sh, pt.c[1] + nn[1] * pt.r[1] * sh, pt.c[2] + nn[2] * pt.r[2] * sh]; t = [-nn[2], .6, nn[0]];
        }
        const wx = p[0] + PAIR.home.x, wz = p[2] + PAIR.home.z, u2 = under(deep ? mix3(pt.colour(), [0, 0, .03], .55) : pt.colour(), wx, p[1] + .8, wz, 22);
        S.add(p, t, nn, jit(u2.c, .1), (deep ? .1 : .065) * (.7 + .6 * rnd()), (deep ? .06 : .03) * (.7 + .6 * rnd()), 1, 0, [u2.fx[0], u2.fx[1], pt.part, pt.piv]);
      }
    }
  }

  // ---- the lamps: posts and lanterns in paint, the flame and the haze as their own two layers
  function lampStrokes(S) {
    for (const L of LAMPS) {
      const r = eyeDist(L.p.x, L.p.y, L.p.z), fy = L.side === 'bridge' ? BRIDGE.deck : L.foot.y;
      const n = Math.max(3, Math.round(lerp(16, 4, smooth(20, 300, r))));
      for (let i = 0; i < n; i++) { const y = lerp(fy, L.p.y - .35, (i + rnd()) / n); S.add([L.p.x, y, L.p.z], [0, 1, 0], [0, 0, 1], jit(rgb(16, 20, 34), .2), Math.max(.3, .009 * r), Math.max(.05, .0018 * r), 0, 0, [L.i, .3, 0, 0]); }
      for (let i = 0; i < 5; i++) S.add([L.p.x + (rnd() - .5) * .3, L.p.y + .35 + rnd() * .15, L.p.z + (rnd() - .5) * .3], [1, 0, 0], [0, 0, 1], jit(rgb(20, 22, 30), .2), Math.max(.3, .0042 * r), Math.max(.12, .0024 * r), 0, 0, [L.i, .6, 0, 0]);
    }
  }
  function lampGeo(halo) {
    const g = quadGeo(), n = LAMPS.length, P = new Float32Array(n * 3), Z = new Float32Array(n * 4);
    LAMPS.forEach((L, i) => {
      const r = eyeDist(L.p.x, L.p.y, L.p.z);
      P[i * 3] = L.p.x; P[i * 3 + 1] = L.p.y; P[i * 3 + 2] = L.p.z;
      // the painted blobs of gas are far bigger than flames; from the wharf they look as he made them, close to they are lanterns
      Z[i * 4] = halo ? (1.3 + .022 * r) * L.size : (.16 + .0042 * r) * L.size; Z[i * 4 + 1] = rnd(); Z[i * 4 + 2] = L.i; Z[i * 4 + 3] = rnd();
    });
    g.setAttribute('aPos', inst(P, 3)); g.setAttribute('aSize', inst(Z, 4)); g.instanceCount = n;
    return g;
  }

  // ---- behind him: Place Lamartine, and the Yellow House he was renting
  const YELLOW = { x: -30, z: 122, w: 11, d: 7, h: 9.4 };
  function square(S, base) {
    // the house: yellow walls, green shutters and door, one lamp lit upstairs
    const Y = YELLOW, gy = QUAY_H, fx = 0, fz = -1;
    base.box(Y.x, gy, Y.z, Y.w, Y.h, Y.d, fx, fz, rgb(70, 56, 24), 1.3);
    const yellow = () => pick([rgb(216, 176, 60), rgb(236, 198, 84), rgb(196, 156, 48), rgb(226, 188, 96)]);
    cover(S, [Y.x - Y.w / 2, gy, Y.z - Y.d / 2 - .03], [Y.w, 0, 0], [0, Y.h, 0], [0, 0, -1], .0045, 1.6, yellow, () => [1, (rnd() - .5) * .4, 0], { reach: 22, min: .05 });
    cover(S, [Y.x - Y.w / 2 - .03, gy, Y.z - Y.d / 2], [0, 0, Y.d], [0, Y.h, 0], [-1, 0, 0], .006, 1.2, yellow, () => [0, 1, 0], { reach: 22, min: .05 });
    cover(S, [Y.x - Y.w / 2, gy + Y.h, Y.z - Y.d / 2], [Y.w, 0, 0], [0, 1.3, Y.d / 2], [0, .8, -.6], .006, 1.2, () => pick([rgb(150, 82, 56), rgb(120, 66, 50), rgb(170, 100, 66)]), () => [1, 0, 0], { reach: 22, min: .05 });
    const shutter = (a, b, w2, h2, lit) => { for (let i = 0; i < 26; i++) S.add([Y.x + a + (rnd() - .5) * w2, gy + b + (rnd() - .5) * h2, Y.z - Y.d / 2 - .1], [0, 1, 0], [0, 0, -1], lit ? pick(C.win) : jit(rgb(44, 108, 70), .2), .45, .2, 1, 0, lit ? [-1, -(1 + 2), 0, 0] : NOFX); };
    [-3.6, -1.2, 1.2, 3.6].forEach((a, i) => { shutter(a, 6.4, .9, 1.5, i === 1); shutter(a - .75, 6.4, .3, 1.5); shutter(a + .75, 6.4, .3, 1.5); });
    shutter(-2.4, 1.3, 1.1, 2.4); shutter(2, 1.6, 2.4, 1.8);
    // its neighbour, the pink restaurant, and the lit door of a café beyond
    blockStrokes(S, base, { x: Y.x - 13.5, z: Y.z + .5, w: 15, d: 8, h: 11, fx: 0, fz: -1 }, [rgb(166, 112, 108), rgb(186, 132, 120), rgb(140, 96, 100)], [rgb(110, 64, 52), rgb(90, 54, 50)], .55);
    // the rest of the square: lower houses round it, plane trees in it
    for (const [x, z, w, h, fx2, fz2] of [[-70, 128, 22, 10, 0, -1], [26, 130, 20, 12, 0, -1], [56, 126, 16, 9, 0, -1], [-112, 60, 30, 11, 1, 0], [118, 66, 30, 12, -1, 0], [-112, 100, 20, 9, 1, 0], [118, 104, 22, 10, -1, 0]])
      blockStrokes(S, base, { x, z, w, d: 10, h, fx: fx2, fz: fz2 }, C.wall, C.roof, .45);
    for (let i = 0; i < 9; i++) { const x = -60 + i * 15 + rr(-3, 3), z = 30 + (i % 3) * 26 + rr(-4, 4); treeStrokes(S, base, { x, z, h: rr(11, 15), r: rr(3.2, 4.6) }); }
    // the railway bridges behind the house, as in his painting of it
    for (let i = 0; i < 1600 * Q.land; i++) {
      const x = rr(-160, 120), k = ((x + 400) % 14) / 14, arch = 5.6 + 1.8 * Math.sin(Math.PI * k), y = QUAY_H + (rnd() < .6 ? arch + rnd() * (9 - arch) : rnd() * 9), z = 168 + rr(-1, 1);
      if (y < QUAY_H + arch - .2 && k > .12 && k < .88) continue;
      const r = eyeDist(x, y, z); S.add([x, y, z], [1, (rnd() - .5) * .3, 0], [0, 0, -1], jit(rgb(30, 30, 60), .2), .012 * r, .005 * r, 0, 0);
    }
  }

