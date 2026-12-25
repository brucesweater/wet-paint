  // ================================================================ laying it in
  class Strokes {
    constructor(cap) { this.cap = cap; this.n = 0; this.a = { aPos: new Float32Array(cap * 3), aTan: new Float32Array(cap * 3), aNor: new Float32Array(cap * 3), aCol: new Float32Array(cap * 4), aSize: new Float32Array(cap * 4), aFx: new Float32Array(cap * 4) }; }
    add(p, t, nrm, c, len, wid, lie, sway, fx) {
      if (this.n >= this.cap) return;
      const i = this.n++, A = this.a, tl = Math.hypot(t[0], t[1], t[2]) || 1;
      A.aPos.set(p, i * 3); A.aTan.set([t[0] / tl, t[1] / tl, t[2] / tl], i * 3); A.aNor.set(nrm || [0, 1, 0], i * 3);
      A.aCol.set([c[0], c[1], c[2], rnd()], i * 4); A.aSize.set([len, wid, lie, sway], i * 4); A.aFx.set(fx || [0, 0, 0, 0], i * 4);
    }
    mesh(mat) {
      const g = quadGeo();
      for (const k in this.a) g.setAttribute(k, inst(this.a[k].slice(0, this.n * (k === 'aPos' || k === 'aTan' || k === 'aNor' ? 3 : 4)), k === 'aPos' || k === 'aTan' || k === 'aNor' ? 3 : 4));
      g.instanceCount = this.n;
      return a2c(new THREE.Mesh(g, mat));
    }
  }
  const jit = (c, k) => [c[0] * (1 + (rnd() - .5) * k), c[1] * (1 + (rnd() - .5) * k), c[2] * (1 + (rnd() - .5) * k)];
  const pick = l => l[Math.floor(rnd() * l.length)];
  const P3 = v => [v.x, v.y, v.z];
  // his colours for the wood: sage and olive greens, a blue-green in the shadows, ochre and rust where it catches the light
  const BARK_LIT = [[.58, .66, .50], [.66, .70, .52], [.72, .66, .42], [.55, .62, .46], [.75, .60, .36]];
  const BARK_DARK = [[.27, .38, .34], [.32, .42, .36], [.24, .32, .30], [.40, .36, .26], [.30, .44, .44]];
  const TWIG = [[.40, .48, .36], [.48, .52, .38], [.34, .42, .36], [.55, .46, .32], [.46, .56, .44]];
  const PETAL = [[.96, .96, .92], [.97, .94, .90], [.93, .95, .90], [.95, .90, .88], [.90, .94, .90], [.98, .93, .93]];
  const HEART = [[.62, .26, .20], [.72, .44, .22], [.52, .58, .30], [.80, .62, .30]];
  // a frame round a direction
  const frameOf = d => { const a = Math.abs(d.y) < .9 ? V3(0, 1, 0) : V3(1, 0, 0), b1 = V3(0, 0, 0).crossVectors(d, a).normalize(), b2 = V3(0, 0, 0).crossVectors(d, b1).normalize(); return [b1, b2]; };

  // ---- the limbs: tubes for everything thicker than a finger, chained so a ring is shared along a run of wood
  const SIDES = 7;
  function limbGeo() {
    const pos = [], nor = [], sw = [], idx = [];
    const ring = (c, d, r, s) => { const [b1, b2] = frameOf(d), base = pos.length / 3; for (let k = 0; k < SIDES; k++) { const a = k / SIDES * TAU, n = b1.clone().multiplyScalar(Math.cos(a)).addScaledVector(b2, Math.sin(a)); pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); nor.push(n.x, n.y, n.z); sw.push(s); } return base; };
    const join = (a, b) => { for (let k = 0; k < SIDES; k++) { const k2 = (k + 1) % SIDES; idx.push(a + k, a + k2, b + k, a + k2, b + k2, b + k); } };
    for (const n of NODES) {
      if (!n.parent) continue;
      const p = n.parent, d = n.p.clone().sub(p.p).normalize();
      // a run continues the parent's ring; at a fork the branch starts with a ring of its own
      let a = p.ring !== undefined && p.kids.length === 1 ? p.ring : ring(p.p, d, Math.min(p.r, n.r * 1.15), p.sway);
      n.ring = ring(n.p, d, n.r, n.sway);
      join(a, n.ring);
    }
    // the stub where a thick branch ends: close it
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1));
    g.setIndex(idx);
    return g;
  }
  // ---- the bark: strokes laid along each limb, lighter on the side to the sky, bluer underneath; and the twigs, each a stroke
  function wood(S) {
    for (const n of NODES) {
      if (!n.parent) continue;
      const p = n.parent, d = n.p.clone().sub(p.p), L = d.length(); d.normalize();
      const [b1, b2] = frameOf(d), around = Math.max(1, Math.round(TAU * n.r / .011));
      for (let k = 0; k < around; k++) {
        if (n.r < .006 && rnd() < .5) continue;
        const a = (k + rnd() * .6) / around * TAU, rad = b1.clone().multiplyScalar(Math.cos(a)).addScaledVector(b2, Math.sin(a));
        const c = p.p.clone().lerp(n.p, rnd()).addScaledVector(rad, n.r * 1.03);
        const twist = d.clone().addScaledVector(rad.clone().cross(d), rr(-.35, .35)).normalize();
        const lit = rad.y * .6 + rad.dot(V3(-.3, .2, .9)) * .4;
        const col = n.r < .008 ? pick(TWIG) : lit > .15 ? pick(BARK_LIT) : lit > -.25 ? (rnd() < .5 ? pick(BARK_LIT) : pick(BARK_DARK)) : pick(BARK_DARK);
        S.add(P3(c), P3(twist), P3(rad), jit(col, .12), Math.max(L * 1.7, .03) * rr(.8, 1.3), Math.min(.012, Math.max(n.r * .9, .004)) * rr(.8, 1.2), n.r < .008 ? 0 : 1, n.sway);
      }
    }
  }
  // ---- the blossom: five petals round a heart, or a pink bud, and later a few leaves; thickest where he painted the most
  const BLOSSOMS = [];
  function bloom(S) {
    for (const n of NODES) {
      if (!n.twig || !n.parent) continue;
      const uv = canvasUV(n.p);
      const chance = uv ? .1 + .12 * cellOf(BLOOM, uv.u, uv.v) : (n.kids.length ? .08 : .3);
      if (rnd() > chance) {
        if (rnd() < .3) S.add(P3(n.p.clone().add(V3(rr(-.01, .01), .008, rr(-.01, .01)))), [rr(-1, 1), rr(.5, 1), rr(-1, 1)], null, jit([.40, .58, .30], .2), .034, .014, 0, n.sway, [4, 0, 0, 0]);
        continue;
      }
      // a blossom faces out from the twig, mostly toward the light and toward you
      const out = V3(rr(-1, 1), rr(-.2, 1), rr(-1, 1)).normalize().addScaledVector(EYE.clone().sub(n.p).normalize(), .8).normalize();
      const C = n.p.clone().addScaledVector(out, .012), [b1, b2] = frameOf(out);
      const opens = rnd() < .85 ? rr(0, .5) : rr(.55, .78), falls = rnd(), flies = rnd(), size = rr(1.1, 1.5), tint = pick(PETAL);
      BLOSSOMS.push({ p: C, n });
      const turn = rnd() * TAU;
      for (let k = 0; k < 5; k++) {
        const a = turn + k / 5 * TAU, dir = b1.clone().multiplyScalar(Math.cos(a)).addScaledVector(b2, Math.sin(a));
        const col = jit(rnd() < .7 ? tint : pick(PETAL), .05);
        S.add(P3(C), P3(dir), P3(out), col, .02 * size, .017 * size, 0, n.sway, [1, opens, falls + k * .01, flies]);
      }
      S.add(P3(C.clone().addScaledVector(out, .004)), [rr(-1, 1), rr(-1, 1), rr(-1, 1)], P3(out), jit(pick(HEART), .1), .009 * size, .008 * size, 0, n.sway, [2, opens, 0, 0]);
      S.add(P3(C), P3(out), P3(out), jit([.92, .74, .76], .06), .016 * size, .011 * size, 0, n.sway, [3, opens, 0, 0]);
      for (let k = 0; k < 2; k++) S.add(P3(C.clone().add(V3(rr(-.02, .02), rr(-.01, .02), rr(-.02, .02)))), [rr(-1, 1), rr(.2, 1), rr(-1, 1)], null, jit(rnd() < .5 ? [.42, .60, .30] : [.55, .66, .32], .15), .036, .015, 0, n.sway, [4, 0, 0, 0]);
    }
  }
  // ---- the orchard round it: grass, more almond trees in flower, the Alpilles beyond
  function orchard(S) {
    const G = [[.40, .56, .28], [.50, .62, .30], [.33, .48, .30], [.60, .62, .32], [.45, .58, .40], [.70, .66, .38]];
    for (let i = 0; i < Math.round(36000 * Q.land); i++) {
      const r = .4 * Math.pow(60 / .4, Math.pow(rnd(), 1.15)), a = rnd() * TAU, x = TRUNK.x + Math.cos(a) * r, z = TRUNK.z + Math.sin(a) * r;
      const len = clamp(.03 + r * .012, .03, .7) * rr(.8, 1.3), flower = rnd() < .05;
      S.add([x, ground(x, z) + len * .4, z], [rr(-.3, .3), 1, rr(-.3, .3)], null, flower ? (rnd() < .6 ? [.95, .93, .82] : [.92, .80, .30]) : jit(pick(G), .12), len, len * .38, 0, .4, [5, 0, 0, 0]);
    }
    // other trees in the orchard, each a dark trunk and a cloud of white and pink dabs
    for (let gx = -6; gx <= 6; gx++) for (let gz = -6; gz <= 6; gz++) {
      // the orchard in rows, every tree in flower; none too close to ours
      const x = TRUNK.x + gx * 6.5 + rr(-.8, .8), z = TRUNK.z + gz * 6.5 + rr(-.8, .8), h = rr(2.2, 3), g = ground(x, z);
      if (Math.hypot(x - TRUNK.x, z - TRUNK.z) < 5 || rnd() < .12) continue;
      for (let k = 0; k < 22; k++) { const y = g + h * .55 * rnd(); S.add([x + rr(-.06, .06), y, z + rr(-.06, .06)], [rr(-.3, .3), 1, rr(-.3, .3)], null, jit(pick(BARK_DARK), .15), .16, .06, 0, 0, [5, 0, 0, 0]); }
      const near = Math.hypot(x - TRUNK.x, z - TRUNK.z) < 16;
      for (let k = 0; k < (near ? 620 : 240); k++) {
        const u = rnd() * TAU, v = Math.acos(rr(-.35, 1)), rad = Math.cbrt(rnd());
        const p = [x + Math.cos(u) * Math.sin(v) * 1.9 * rad, g + h * .55 + Math.cos(v) * 1.2 * rad + .9, z + Math.sin(u) * Math.sin(v) * 1.9 * rad];
        const dark = rnd() < .15;
        S.add(p, [rr(-1, 1), rr(-.5, .5), rr(-1, 1)], null, dark ? jit(pick(TWIG), .1) : jit(rnd() < .72 ? pick(PETAL) : [.94, .78, .80], .05), rr(.1, .17), rr(.06, .1), 0, .2, [5, 0, 0, 0]);
      }
    }
    // the Alpilles, blue-violet in the haze to the south, as he saw them from Saint-Rémy
    for (let i = 0; i < 9000; i++) {
      const az = rr(-175, -45) * DEG, d = rr(320, 460), ridge = 26 + 30 * (.5 + .5 * Math.sin(az * 5.3 + 1)) * (.6 + .4 * noise(az * 9, 1)) + 14 * Math.max(0, Math.sin(az * 13));
      const y = rnd() * ridge, x = EYE.x + Math.sin(az) * d, z = EYE.z - Math.cos(az) * d;
      const top = y / ridge;
      S.add([x, y, z], [Math.cos(az), rr(-.2, .2), Math.sin(az)], null, jit(mix3([.42, .46, .62], [.62, .62, .74], top), .08), rr(3, 5), rr(1.2, 2), 0, 0, [5, 0, 0, 0]);
    }
  }
  function earthGeo() {
    const SEG = 120, pos = [], col = [], idx = [], rings = [];
    rings.push(0); for (let r = .2; r < 700; r *= 1.08) rings.push(r);
    for (const r of rings) for (let j = 0; j < SEG; j++) { const a = j / SEG * TAU, x = TRUNK.x + Math.cos(a) * r, z = TRUNK.z + Math.sin(a) * r; pos.push(x, ground(x, z) - .01, z); col.push(...mix3([.36, .42, .26], [.48, .52, .38], smooth(20, 200, r))); }
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < SEG; j++) { const a = k * SEG + j, b = k * SEG + (j + 1) % SEG; idx.push(a, b, a + SEG, b, b + SEG, a + SEG); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    return g;
  }
