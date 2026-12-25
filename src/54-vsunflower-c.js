  // ================================================================ laying it in
  class Strokes {
    constructor(cap) { this.cap = cap; this.n = 0; this.a = { aPos: new Float32Array(cap * 3), aTan: new Float32Array(cap * 3), aNor: new Float32Array(cap * 3), aCol: new Float32Array(cap * 4), aSize: new Float32Array(cap * 4), aFx: new Float32Array(cap * 4) }; }
    add(p, t, nrm, c, len, wid, lie, w, fx) {
      if (this.n >= this.cap) return -1;
      const i = this.n++, A = this.a, tl = Math.hypot(t[0], t[1], t[2]) || 1;
      A.aPos.set(p, i * 3); A.aTan.set([t[0] / tl, t[1] / tl, t[2] / tl], i * 3); A.aNor.set(nrm || [0, 1, 0], i * 3);
      A.aCol.set([c[0], c[1], c[2], rnd()], i * 4); A.aSize.set([len, wid, lie || 0, w || 0], i * 4); A.aFx.set(fx || [0, 0, 0, rnd()], i * 4);
      return i;
    }
    mesh(mat, dynamic) {
      const g = quadGeo(); this.attr = {};
      for (const k in this.a) { const n = k === 'aPos' || k === 'aTan' || k === 'aNor' ? 3 : 4, at = inst(dynamic ? this.a[k] : this.a[k].slice(0, this.n * n), n); if (dynamic) at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); this.attr[k] = at; }
      g.instanceCount = this.n;
      return a2c(new THREE.Mesh(g, mat));
    }
  }
  const jit = (c, k) => [c[0] * (1 + (rnd() - .5) * k), c[1] * (1 + (rnd() - .5) * k), c[2] * (1 + (rnd() - .5) * k)];
  const pick = l => l[Math.floor(rnd() * l.length)];
  const P3 = v => [v.x, v.y, v.z];
  const GA = 137.50776 * DEG;
  const PETAL = [[.96, .78, .18], [.98, .85, .30], [.93, .70, .13], [.97, .82, .24], [.90, .64, .12]];
  const GREEN = [[.32, .50, .20], [.45, .60, .25], [.26, .43, .28], [.52, .64, .30], [.36, .55, .38]];
  const TABLE = [[.80, .70, .27], [.85, .76, .32], [.75, .64, .23], [.88, .80, .40], [.72, .67, .30]];

  // a solid mesh that knows which flower (if any) it belongs to
  class Solid {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.fi = []; this.idx = []; }
    v(p, n, c, fi) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c[0], c[1], c[2]); this.fi.push(fi); return this.pos.length / 3 - 1; }
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aFi', new THREE.Float32BufferAttribute(this.fi, 1)); g.setIndex(this.idx); return g; }
  }

  // ---- the vase
  const vasePoint = (th, y, out) => { const r = vaseR(y); return [r * Math.sin(th), y, r * Math.cos(th)]; };
  function vaseSolid() {
    const S = new Solid(), NS = 48, NY = 24;
    for (let j = 0; j <= NY; j++) for (let i = 0; i < NS; i++) {
      const y = VASE_H * j / NY, th = i / NS * TAU, r = vaseR(y), dr = (vaseR(Math.min(VASE_H, y + .005)) - vaseR(Math.max(0, y - .005))) / .01;
      const n = V3(Math.sin(th), -dr, Math.cos(th)).normalize();
      S.v(V3(r * Math.sin(th), y, r * Math.cos(th)), n, y > BELT ? [.84, .68, .28] : [.90, .85, .62], -1);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NS; i++) { const a = j * NS + i, b = j * NS + (i + 1) % NS; S.idx.push(a, b, a + NS, b, b + NS, a + NS); }
    // the dark inside of its mouth
    const c = S.v(V3(0, VASE_H - .008, 0), V3(0, 1, 0), [.3, .22, .08], -1), base = S.pos.length / 3;
    for (let i = 0; i < NS; i++) { const th = i / NS * TAU; S.v(V3(.082 * Math.sin(th), VASE_H - .008, .082 * Math.cos(th)), V3(0, 1, 0), [.3, .22, .08], -1); }
    for (let i = 0; i < NS; i++) S.idx.push(c, base + i, base + (i + 1) % NS);
    return S.geo();
  }
  function vaseStrokes(S) {
    for (let k = 0; k < 7000; k++) {
      const y = rr(.002, VASE_H - .002), th = rnd() * TAU, r = vaseR(y) + .0012;
      const p = [r * Math.sin(th), y, r * Math.cos(th)], t = [Math.cos(th), rr(-.12, .12), -Math.sin(th)], n = [Math.sin(th), 0, Math.cos(th)];
      const band = Math.abs(y - BELT) < .0045, c = band ? [.24, .38, .70] : y > BELT ? jit(pick([[.93, .79, .33], [.88, .72, .27], [.96, .85, .42], [.85, .70, .28]]), .08) : jit(pick([[.93, .88, .66], [.90, .84, .58], [.95, .91, .72], [.86, .82, .62]]), .06);
      S.add(p, t, n, c, rr(.009, .016), rr(.004, .006), 1);
    }
    for (let k = 0; k < 260; k++) { const th = k / 260 * TAU, y = BELT + rr(-.002, .002) + .006 * Math.sin(th * 2 + 1), r = vaseR(y) + .0028; S.add([r * Math.sin(th), y, r * Math.cos(th)], [Math.cos(th), 0, -Math.sin(th)], [Math.sin(th), 0, Math.cos(th)], jit([.22, .38, .70], .08), .014, .0045, 1); }
    // his name, in blue, on the shoulder of the vase
    const cv = document.createElement('canvas'), W = 200, H = 50; cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.fillStyle = '#000'; g.font = 'italic 700 36px "Brush Script MT","Snell Roundhand","Segoe Script","Apple Chancery",cursive'; g.textBaseline = 'middle'; g.fillText('Vincent', 6, H / 2 + 2);
    let d; try { d = g.getImageData(0, 0, W, H).data; } catch (e) { d = null; }
    if (d) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (d[(y * W + x) * 4 + 3] < 120) continue;
      const th = lerp(-.8, -.08, x / W), yy = lerp(.172, .128, y / H), r = vaseR(yy) + .0035;
      S.add([r * Math.sin(th), yy, r * Math.cos(th)], [Math.cos(th), rr(-.4, .4), -Math.sin(th)], [Math.sin(th), 0, Math.cos(th)], jit([.20, .33, .68], .1), .0015, .0011, 1);
    }
  }
  // ---- the table: level strokes running left and right, out to where it meets the wall
  function table(S) {
    for (let k = 0; k < 44000; k++) {
      const r = Math.pow(Math.pow(.13, -.7) + rnd() * (Math.pow(3.2, -.7) - Math.pow(.13, -.7)), -1 / .7), a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.hypot(x, z) < vaseR(0) + .004) continue;
      const len = clamp(.008 + r * .03, .008, .14) * rr(.8, 1.3);
      S.add([x, .0015, z], [1, 0, rr(-.12, .12)], [0, 1, 0], jit(pick(TABLE), .08), len, len * .4, 1);
    }
    // a shadow of the vase, as he painted it: a few darker strokes to the right of its foot
    for (let k = 0; k < 400; k++) { const a = rr(-.6, 1.4), r = vaseR(0) + rr(.002, .05); S.add([Math.sin(a) * r + .02, .002, Math.cos(a) * r * .8], [1, 0, rr(-.2, .2)], [0, 1, 0], jit([.66, .56, .2], .1), .012, .005, 1); }
  }
  // ---- stems, from inside the mouth of the vase to the back of each head
  const STEMS = [];
  function stems(S, solid) {
    FLOWERS.forEach((f, i) => {
      const a = rnd() * TAU, E0 = V3(Math.cos(a) * .045, VASE_H - .02, Math.sin(a) * .04), E3 = f.C.clone().addScaledVector(f.F, -f.R * .3);
      const hang = f.F.y < -.3, out = V3(E3.x - E0.x, 0, E3.z - E0.z).multiplyScalar(.35);
      const E1 = E0.clone().add(V3(0, hang ? .14 : .1, 0)).add(out), E2 = E3.clone().addScaledVector(f.F, -.06).add(V3(0, hang ? .1 : -.05, 0));
      const pts = []; for (let k = 0; k <= 24; k++) { const t = k / 24, u = 1 - t; pts.push(E0.clone().multiplyScalar(u * u * u).addScaledVector(E1, 3 * u * u * t).addScaledVector(E2, 3 * u * t * t).addScaledVector(E3, t * t * t)); }
      STEMS.push(pts);
      const base = solid.pos.length / 3, SIDES = 7, rad = .0048;
      pts.forEach((p, k) => {
        const d = pts[Math.min(24, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).normalize(), x = V3(0, 1, 0).cross(d); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const y = d.clone().cross(x);
        for (let s = 0; s < SIDES; s++) { const th = s / SIDES * TAU, n = x.clone().multiplyScalar(Math.cos(th)).addScaledVector(y, Math.sin(th)); solid.v(p.clone().addScaledVector(n, rad), n, [.36, .52, .22], -1); }
        if (k % 2 === 0) for (let s = 0; s < 3; s++) { const th = rnd() * TAU, n = x.clone().multiplyScalar(Math.cos(th)).addScaledVector(y, Math.sin(th)); S.add(P3(p.clone().addScaledVector(n, rad * 1.05)), P3(d), P3(n), jit(pick(GREEN), .1), .022, .005, 1); }
      });
      for (let k = 0; k < 24; k++) for (let s = 0; s < SIDES; s++) { const a0 = base + k * SIDES + s, b0 = base + k * SIDES + (s + 1) % SIDES; solid.idx.push(a0, b0, a0 + SIDES, b0, b0 + SIDES, a0 + SIDES); }
      // a leaf now and then, where he painted them
      if ([3, 8, 13, 14, 9].includes(i)) {
        const p = pts[i === 13 ? 16 : 12], L = rr(.05, .08), dir = V3(rr(-1, 1), rr(-.3, .4), rr(.2, 1)).normalize();
        for (let k = 0; k < 40; k++) { const t = rnd(), w = Math.sin(Math.PI * t) * L * .35, q = p.clone().addScaledVector(dir, t * L).add(V3(rr(-w, w), rr(-w, w) * .5, 0)); S.add(P3(q), P3(dir), [0, 0, 1], jit(pick(GREEN), .12), .02, .008, 0); }
      }
    });
  }
  // ---- the heads
  const SEEDS = [];        // each flower's seed count, for the spirals
  function heads(S, solid) {
    FLOWERS.forEach((f, i) => {
      const { C, R, F } = f, [X, Y] = headFrame(F), fx = (kind, z) => [kind, i, z, rnd()];
      // the green back of the head and the dark disc of its face
      const NS = 20, NR = 6, b0 = solid.pos.length / 3;
      for (let j = 0; j <= NR; j++) for (let s = 0; s < NS; s++) {
        const t = j / NR, th = s / NS * TAU, ring = Math.sin(t * Math.PI / 2), dir = X.clone().multiplyScalar(Math.cos(th)).addScaledVector(Y, Math.sin(th));
        const p = C.clone().addScaledVector(dir, R * .98 * ring).addScaledVector(F, -R * .38 * Math.cos(t * Math.PI / 2) - .002), n = dir.clone().multiplyScalar(ring).addScaledVector(F, -Math.cos(t * Math.PI / 2)).normalize();
        solid.v(p, n, [.30, .42, .18], i);
      }
      for (let j = 0; j < NR; j++) for (let s = 0; s < NS; s++) { const a = b0 + j * NS + s, b = b0 + j * NS + (s + 1) % NS; solid.idx.push(a, b, a + NS, b, b + NS, a + NS); }
      const fc = solid.v(C.clone().addScaledVector(F, -.001), F, [.30, .17, .06], i), fr = solid.pos.length / 3;
      for (let s = 0; s < NS; s++) { const th = s / NS * TAU; solid.v(C.clone().addScaledVector(X, Math.cos(th) * R * .98).addScaledVector(Y, Math.sin(th) * R * .98).addScaledVector(F, -.002), F, [.30, .17, .06], i); }
      for (let s = 0; s < NS; s++) solid.idx.push(fc, fr + s, fr + (s + 1) % NS);
      // the seeds, each at the golden angle from the last
      const n = Math.round(clamp(420 * Math.pow(R / .08, 2), 70, 520)), sz = R * Math.sqrt(Math.PI / n);
      SEEDS.push(n);
      for (let k = 0; k < n; k++) {
        const rf = Math.sqrt((k + .5) / n), th = k * GA, dir = X.clone().multiplyScalar(Math.cos(th)).addScaledVector(Y, Math.sin(th));
        const p = C.clone().addScaledVector(dir, R * rf).addScaledVector(F, .0015), circ = F.clone().cross(dir);
        const t = dir.clone().multiplyScalar(.4 + rf * .6).addScaledVector(circ, rr(-.6, .6)).normalize();
        const col = rf < .32 ? pick([[.42, .48, .18], [.50, .52, .20], [.36, .40, .16]]) : rf < .8 ? pick([[.45, .18, .08], [.60, .25, .10], [.36, .14, .06]]) : pick([[.86, .46, .12], [.78, .36, .10], [.92, .58, .16]]);
        S.add(P3(p), P3(t), P3(F), jit(col, .1), sz * 1.15, sz * 1.0, 1, rf, fx(1, k));
      }
      // the dry florets standing out round a seed head
      for (let k = 0; k < Math.round(70 * R / .08); k++) {
        const th = rnd() * TAU, dir = X.clone().multiplyScalar(Math.cos(th)).addScaledVector(Y, Math.sin(th));
        S.add(P3(C.clone().addScaledVector(dir, R * rr(.8, 1.02)).addScaledVector(F, R * .06)), P3(dir.clone().addScaledVector(F, rr(.2, .7))), P3(F), jit(pick([[.72, .55, .2], [.62, .44, .14], [.82, .66, .26]]), .1), R * rr(.14, .24), R * .09, 0, 0, fx(4, 0));
      }
      // the petals: a Fibonacci number of them, spaced by the golden angle too
      for (let k = 0; k < f.n * 2; k++) {
        const th = k * GA + (k >= f.n ? .07 : 0), dir = X.clone().multiplyScalar(Math.cos(th)).addScaledVector(Y, Math.sin(th));
        const L = R * rr(1.05, 1.5) * (k >= f.n ? .85 : 1), p = C.clone().addScaledVector(dir, R * .92 + L * .5).addScaledVector(F, k >= f.n ? -.003 : -.0015);
        S.add(P3(p), P3(dir), P3(F), jit(pick(PETAL), .08), L, L * rr(.3, .38), 1, 0, fx(2, k));
      }
      // the green bracts behind
      for (let k = 0; k < 26; k++) {
        const th = k / 26 * TAU + rnd() * .2, dir = X.clone().multiplyScalar(Math.cos(th)).addScaledVector(Y, Math.sin(th)), L = R * rr(.45, .7);
        const t = dir.clone().multiplyScalar(.85).addScaledVector(F, -.5).normalize(), p = C.clone().addScaledVector(dir, R * .78).addScaledVector(F, -R * .22).addScaledVector(t, L * .5);
        S.add(P3(p), P3(t), P3(F), jit(pick(GREEN), .1), L, L * .3, 1, 0, fx(3, k));
      }
    });
  }
  // ---- bees: a body, a band of yellow, two wings; flown in update()
  const NB = 3, BEES = [];
  function bees(B) { for (let b = 0; b < NB; b++) { BEES.push({ i: B.n, f: [0, 10, 7][b], ph: rnd() * TAU, sp: rr(1.2, 1.9), away: 0, p: V3(0, 0, 0) }); B.add([0, 0, 0], [1, 0, 0], null, [.16, .12, .05], .016, .008); B.add([0, 0, 0], [1, 0, 0], null, [.95, .76, .18], .006, .0085); B.add([0, 0, 0], [0, 1, 0], null, [.88, .92, .96], .011, .006); B.add([0, 0, 0], [0, 1, 0], null, [.88, .92, .96], .011, .006); } }
