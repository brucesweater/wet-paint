  // ================================================================ what it does
  // ---- its sky: aquamarine, laid on in short level strokes, with his flower-stars in it
  const skyU = { uDark: { value: 0 } };
  const MW = (() => { const a = dirOf(-26 * DEG, 0), b = dirOf(16 * DEG, 42 * DEG); return a.clone().cross(b).normalize(); })();
  const Sky = createSky({
    rnd, U, uni: skyU, sun: V3(0, -1, 0), key: V3(0, 1, 0), lane: .7, hearts: 'if (tint > .5 && tint < 1.5) { core = vec3(.97, .96, .76); edge = vec3(.80, .89, .52); }', len: [1.3, 2.7], wid: [.45, .8], noise: [1.7, 2.6, .9, 6.5], travel: 2.2, cycle: 15,
    light: `float az = atan(d.x, -d.z);
      float l = .27 + .36*exp(-pow((phd - 8.)/6.5, 2.))*(.6 + .4*cos(az + .35)) - .2*smoothstep(12., 45., phd);
      l -= .16*smoothstep(.1, .55, az)*smoothstep(6., 20., phd);
      return l + .07*exp(-pow(phd/3., 2.));`,
    palette: `
uniform float uDark;
vec3 nightRamp(float v){ return ramp6(v, vec3(.026,.054,.165), vec3(.044,.118,.315), vec3(.080,.232,.480), vec3(.160,.390,.610), vec3(.290,.560,.700), vec3(.500,.740,.760)); }
vec3 starRamp(float g){ return ramp6(g, vec3(.28,.54,.60), vec3(.50,.71,.56), vec3(.68,.81,.52), vec3(.83,.87,.56), vec3(.93,.92,.67), vec3(.98,.97,.84)); }
float milky(vec3 d){ float b = dot(d, vec3(${MW.x.toFixed(4)}, ${MW.y.toFixed(4)}, ${MW.z.toFixed(4)})); return exp(-b*b/.03)*smoothstep(-.05, .2, d.y); }
float amountAt(vec3 d){ return uDark*milky(d); }
float glowOf(float glow, float tint){ return glow; }
vec3 skyColor(float h, float jit, float light, float glow, float tint, float mw, vec3 d){
  float v = h*.46 + light*.74 - .08 + jit*.7 + glow*.4 + mw*.38;
  vec3 c = mix(nightRamp(v), vec3(.64, .68, .76), mw*.5*(.6 + .4*h));
  float w = smoothstep(0., .15, glow*1.7 - h*.8);
  return mix(c, starRamp(glow + jit*1.2), w);
}
vec3 skyAccent(vec3 c, float r, float glow, float mw){ return r > .92 && glow < .08 ? mix(c, vec3(.27, .62, .62), .42) : c; }
vec3 skyUnder(float light, float glow, float tint, float mw, vec3 d){ return mix(nightRamp(light*.45 + .04), starRamp(glow), smoothstep(.05, .7, glow)*.8)*.85 + vec3(.16, .17, .2)*mw; }` });

  // ---- the stars: the Plough, the others he painted, Polaris where the pointers say it is, and a few round the rest of the dome
  const STARS = [];
  function star(dir, R, petals, tint, name) {
    const c = Sky.cell(dir, R * 1.3, 1, tint, { slope: .1, core: .1 });
    const s = { base: dir.clone(), dir: c.dir, cell: c, R, petals, name, seed: rnd() };
    STARS.push(s); return s;
  }
  const PLOUGH = PLOUGH_UV.map(([u, v, R], i) => star(skyDir(u, v), R * 1.18, 13 + (i % 3), 1, ['Alkaid', 'Mizar', 'Alioth', 'Megrez', 'Phecda', 'Merak', 'Dubhe'][i]));
  OTHERS_UV.forEach(([u, v, R]) => star(skyDir(u, v), R * 1.12, R > 1 ? 12 : R > .7 ? 9 : 6, 1));
  const POLE = (() => { const m = PLOUGH[5].base, d = PLOUGH[6].base, ax = m.clone().cross(d).normalize(); return d.clone().applyAxisAngle(ax, 28.7 * DEG); })();
  const POLARIS = star(POLE, 1.05, 12, 1, 'Polaris');
  for (let made = 0, tries = 0; made < 16 && tries < 4000; tries++) {
    const d = dirOf(rr(-180, 180) * DEG, rr(6, 78) * DEG);
    if (Math.abs(azOf(d)) < 33 * DEG && elOf(d) < 24 * DEG) continue;
    if (STARS.some(s => s.base.angleTo(d) < (s.R * 1.75 + 7) * DEG)) continue;
    star(d, rr(.6, 1.25), 0, 1); made++;
  }
  // overhead, where every lane of the dome would meet, the paint is let go round in one slow swirl
  Sky.cell(dirOf(.4, 89 * DEG), 15, 1, -1, { slope: .9, inflow: .08, light: .06 });
  STARS.forEach(s => { if (!s.petals) s.petals = s.R > 1 ? 11 : 7; });
  // the sky turns about the pole through the night: the Plough wheels round and the stars below it go down into the town
  const SPIN = new THREE.Matrix4(), SPIN3 = new THREE.Matrix3();
  let spun = -1;
  function turnSky(ang) {
    if (Math.abs(ang - spun) < 1e-6) return; spun = ang;
    SPIN.makeRotationAxis(POLE, -ang); SPIN3.setFromMatrix4(SPIN);
    for (const s of STARS) { s.dir.copy(s.base).applyMatrix4(SPIN); s.cell.kT = smooth(-1.2 * DEG, 2.2 * DEG, Math.asin(s.dir.y)); }
  }

  // ---- building it
  const scene = new THREE.Scene();
  let total = 0, petalM = null, lineM = null, metM = null, faintM = null;
  function build() {
    layTown();
    const base = new Base(), S = new Strokes(Math.round(215000 * Q.land + 30000)), W = new Strokes(Math.round(66000 * Q.land + 2000));
    waterStrokes(W);
    strandStrokes(S, base); wharf(S, base); arcQuay(S, base);
    for (const B of TOWN) blockStrokes(S, base, B, C.wall, C.roof, B.row ? .16 : .24);
    for (const T of TOWERS) towerStrokes(S, base, T);
    bridge(S, base); farBank(S, base); square(S, base); lampStrokes(S);
    const Tr = new Strokes(Math.round(26000 * Q.land + 2000)); for (const T of TREES) treeStrokes(Tr, base, T);
    const Bo = new Strokes(Math.round(9000 * Q.land + 1000)); boats(Bo, base);
    const Lv = new Strokes(16000); lovers(Lv, base);
    const river = new THREE.Mesh(new THREE.CircleGeometry(4000, 96).rotateX(-Math.PI / 2), riverMat()); river.renderOrder = -2; river.frustumCulled = false; scene.add(river);
    const bm = new THREE.Mesh(base.geo(), baseMat()); bm.frustumCulled = false; scene.add(bm);
    boatBase().forEach((b, i) => { const m = new THREE.Mesh(b.geo(), baseMat()); m.frustumCulled = false; m.onBeforeRender = () => {}; m.matrixAutoUpdate = false; BOATS[i].mesh = m; scene.add(m); });
    scene.add(a2c(new THREE.Mesh(W.geo(), waterMat())));
    scene.add(a2c(new THREE.Mesh(S.geo(), landMat(0))));
    scene.add(a2c(new THREE.Mesh(Tr.geo(), landMat(3))));
    const bg = Bo.geo(); scene.add(a2c(new THREE.Mesh(bg, landMat(1)))); scene.add(a2c(new THREE.Mesh(bg, landMat(1, true))));
    scene.add(a2c(new THREE.Mesh(Lv.geo(), landMat(2))));
    // the reflections: one column per lamp, and a faint one per bright star for when the river is still
    const nD = LAMPS.length * PER_LAMP + 10 * PER_STAR, dg = quadGeo(), src = new Float32Array(nD), rn = new Float32Array(nD * 4);
    let k = 0;
    for (let i = 0; i < LAMPS.length; i++) for (let j = 0; j < PER_LAMP; j++, k++) { src[k] = i; rn.set([(j + rnd()) / PER_LAMP, rnd(), rnd(), rnd()], k * 4); }
    for (let i = 0; i < 10; i++) for (let j = 0; j < PER_STAR; j++, k++) { src[k] = LAMPS.length + i; rn.set([(j + rnd()) / PER_STAR, rnd(), rnd(), rnd()], k * 4); }
    dg.setAttribute('aSrc', inst(src, 1)); dg.setAttribute('aRnd', inst(rn, 4)); dg.instanceCount = nD;
    scene.add(a2c(new THREE.Mesh(dg, dashMat())));
    const fl = new THREE.Mesh(lampGeo(false), flameMat()); fl.frustumCulled = false; scene.add(fl);
    const ha = new THREE.Mesh(lampGeo(true), haloMat()); ha.frustumCulled = false; ha.renderOrder = 5; scene.add(ha);
    total = S.n + W.n + Tr.n + Bo.n + Lv.n + nD;
    LAMPS.forEach((L, i) => { U.uSrcA.value.set([L.p.x, L.p.y, L.p.z, 0], i * 4); });

    // the sky's own layers
    // each star a daisy: broad petals out from a pale heart, and a ring of dabs laid round them
    const ringOf = s => Math.round(s.petals * 1.3), pg = quadGeo(), np = STARS.reduce((n, s) => n + s.petals + ringOf(s), 0), aS = new Float32Array(np), aP = new Float32Array(np * 4), aR = new Float32Array(np * 4);
    k = 0;
    STARS.forEach((s, si) => {
      for (let j = 0; j < s.petals; j++, k++) { aS[k] = si; aP.set([(j + rnd() * .4) / s.petals * TAU, rr(.1, .2), rr(.62, .92), rr(.17, .25)], k * 4); aR.set([rnd() * .93, rnd(), rnd(), rnd()], k * 4); }
      for (let j = 0, n = ringOf(s); j < n; j++, k++) { const r = rr(.86, 1.08); aS[k] = si; aP.set([(j + rnd() * .5) / n * TAU, r - .09, r + .09, -TAU / n * r * rr(.5, .62)], k * 4); aR.set([rnd() * .9, rnd(), rnd(), rnd()], k * 4); }
    });
    pg.setAttribute('aStar', inst(aS, 1)); pg.setAttribute('aPet', inst(aP, 4)); pg.setAttribute('aRnd', inst(aR, 4)); pg.instanceCount = np;
    petalM = new THREE.Mesh(pg, petalMat()); petalM.frustumCulled = false; petalM.renderOrder = 1.5; Sky.root.add(petalM);
    const lg = quadGeo(), ns = NSEG * PER_SEG, sg = new Float32Array(ns), st = new Float32Array(ns * 4);
    for (let i = 0; i < ns; i++) { sg[i] = Math.floor(i / PER_SEG); st.set([((i % PER_SEG) + rnd() * .6) / PER_SEG, rnd(), rnd(), rnd()], i * 4); }
    lg.setAttribute('aSeg', inst(sg, 1)); lg.setAttribute('aT', inst(st, 4)); lg.instanceCount = ns;
    lineM = new THREE.Mesh(lg, lineMat()); lineM.frustumCulled = false; lineM.renderOrder = 1.6; Sky.root.add(lineM);
    const mg = quadGeo(), nm = NMET * PER_MET, mi = new Float32Array(nm), mk = new Float32Array(nm * 4);
    for (let i = 0; i < nm; i++) { mi[i] = Math.floor(i / PER_MET); mk.set([(i % PER_MET) / PER_MET, rnd(), rnd(), rnd()], i * 4); }
    mg.setAttribute('aM', inst(mi, 1)); mg.setAttribute('aK', inst(mk, 4)); mg.instanceCount = nm;
    metM = new THREE.Mesh(mg, meteorMat()); metM.frustumCulled = false; metM.renderOrder = 2.6; Sky.root.add(metM);
    // the stars the gas hides: only when it goes out
    const NF = Math.round(2600 * (coarse ? .6 : 1)), NC = 340, fg = quadGeo(), fd = new Float32Array((NF + NC) * 4);
    const e1 = dirOf(-26 * DEG, 0), e2 = MW.clone().cross(e1).normalize();
    for (let i = 0; i < NC; i++) { const a = rnd() * TAU, d = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)).addScaledVector(MW, (rnd() - .5) * .22 * (.5 + .5 * Math.sin(a * 3 + 1))).normalize(); fd.set([d.x, d.y, d.z, 2 + rnd()], (NF + i) * 4); }
    for (let i = 0; i < NF; i++) {
      let d; do { d = V3(rr(-1, 1), rr(-.15, 1), rr(-1, 1)); } while (d.lengthSq() > 1 || d.lengthSq() < .01);
      d.normalize(); if (rnd() < .5) { const b = d.dot(MW); d.addScaledVector(MW, -b * .8).normalize(); }
      fd.set([d.x, d.y, d.z, Math.pow(rnd(), 2.2)], i * 4);
    }
    fg.setAttribute('aD', inst(fd, 4)); fg.instanceCount = NF + NC;
    faintM = new THREE.Mesh(fg, faintMat(SPIN3)); faintM.frustumCulled = false; faintM.renderOrder = 1.4; Sky.root.add(faintM);
    total += np + NF;
    // the segments of the Plough, in the order a finger would trace it, and the pointers on to Polaris
    lineM.userData.seg = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3], [6, -1]];
  }

  // ---- state
  let local = 0, chop = .45, chopT = .45, night = 0, nightT = 0, gas = true, look = 0, lookT = 0, rest = 0, restT = 0, pairS = 0, walk = 0, ripI = 0, metI = 0, lineK = 0, lineKT = 0, lineShow = 0, filming = false, me = -1;
  const kick = [0, 0], kickV = [0, 0], tmp = V3(0, 0, 0), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), E4 = new THREE.Euler();
  const lineRev = new Float32Array(NSEG);
  // their stroll: toward us, round, away to the water, round, and back to where he painted them
  const LOOP = (() => {
    const h = PAIR.home, r = .7, segs = [];
    segs.push({ kind: 'line', a: [h.x, h.z], d: [0, 1], len: 2.2 });
    segs.push({ kind: 'arc', c: [h.x + r, h.z + 2.2], r, from: Math.PI, dir: -1, len: Math.PI * r });
    segs.push({ kind: 'line', a: [h.x + 2 * r, h.z + 2.2], d: [0, -1], len: 5.6 });
    segs.push({ kind: 'arc', c: [h.x + r, h.z - 3.4], r, from: 0, dir: -1, len: Math.PI * r });
    segs.push({ kind: 'line', a: [h.x, h.z - 3.4], d: [0, 1], len: 3.4 });
    const len = segs.reduce((n, s) => n + s.len, 0);
    return { segs, len, at(s, o) {
      s = ((s % len) + len) % len;
      for (const g of segs) {
        if (s > g.len) { s -= g.len; continue; }
        if (g.kind === 'line') { o.x = g.a[0] + g.d[0] * s; o.z = g.a[1] + g.d[1] * s; o.hx = g.d[0]; o.hz = g.d[1]; }
        else { const a = g.from + g.dir * s / g.r; o.x = g.c[0] + Math.cos(a) * g.r; o.z = g.c[1] + Math.sin(a) * g.r; o.hx = -Math.sin(a) * g.dir; o.hz = Math.cos(a) * g.dir; }
        return o;
      }
      return o;
    } };
  })();
  const pq = { x: 0, z: 0, hx: 0, hz: 1 };
  const pairAt = () => { LOOP.at(pairS, pq); return V3(pq.x, landH(pq.x, pq.z), pq.z); };

  function setLamp(L, on, delay) { L.target = on ? 1 : 0; L.delay = delay || 0; L.catch = on ? .5 : 0; }
  function setGas(on, from) {
    gas = on;
    const o = from || EYE, order = LAMPS.slice().sort((a, b) => a.p.distanceTo(o) - b.p.distanceTo(o));
    order.forEach((L, i) => setLamp(L, on, i * .085 + (on ? .1 : 0)));
    Sound.chime(on ? 67 : 60, 0, .18);
  }
  function ripple(x, z, amp) { const R = U.uRip.value; R.set([x, z, local, amp], (ripI++ % 4) * 4); }
  function meteor(dir, along, deg) { const A = metM.material.uniforms.uMetA.value, B = metM.material.uniforms.uMetB.value, i = metI++ % NMET; A.set([dir.x, dir.y, dir.z, local], i * 4); B.set([along.x, along.y, along.z, deg], i * 4); }
  function fallFrom(d) {
    // a falling star from here, sliding down and to the side across the sky
    const e = V3(-d.z, 0, d.x).normalize(), n = e.clone().cross(d).normalize(), side = rnd() < .5 ? 1 : -1;
    meteor(d, e.multiplyScalar(side * .8).addScaledVector(n, -.6).normalize(), rr(16, 26));
    [79, 76, 72, 69].forEach((m, i) => setTimeout(() => Sound.chime(m, side * .4, .1), 60 + i * 120));
  }

  function update(dt, time, focus) {
    if (me < 0) me = ARTS.indexOf(art);
    local += dt; U.uTime.value = local;
    chop += (chopT - chop) * (1 - Math.exp(-dt * 1.6)); U.uChop.value = chop;
    U.uFlow.value += dt * (.5 + chop * 1.4);
    night += (nightT - night) * (1 - Math.exp(-dt * 1.8)); U.uNight.value = night;
    turnSky(night * 90 * DEG);
    // the gas: each lamp goes down or catches in its own moment, with a little stutter as it does
    let sum = 0;
    for (const L of LAMPS) {
      if (L.delay > 0) L.delay -= dt;
      else if (L.level !== L.target) {
        const d = L.target - L.level; L.level += Math.sign(d) * Math.min(Math.abs(d), dt * (L.target ? 1.8 : 2.6));
        if (L.target && L.level >= 1) L.catch = 0;
      }
      const stut = L.catch > 0 && L.level > 0 && L.level < 1 ? .55 + .45 * Math.sin(local * 47 + L.i * 3) : 1;
      U.uLamp.value[L.i] = clamp(L.level * stut, 0, 1);
      U.uSrcB.value.set([L.column, .65 + .75 * L.column, 0, L.i], L.i * 4);
      sum += L.level;
    }
    const gasK = sum / LAMPS.length; U.uGas.value = gasK;
    skyU.uDark.value += ((1 - gasK) - skyU.uDark.value) * (1 - Math.exp(-dt * 1.2)); faintM.material.uniforms.uDark.value = skyU.uDark.value;
    // the brightest stars, mirrored when the river is still enough
    const calmK = 1 - smooth(.08, .42, chop);
    for (let i = 0; i < 10; i++) {
      const s = i < 7 ? PLOUGH[i] : STARS[[7, 15, 16][i - 7]], j = (LAMPS.length + i) * 4;
      U.uSrcA.value.set([s.dir.x, s.dir.y, s.dir.z, 1], j); U.uSrcB.value.set([calmK * s.cell.k * (1.1 + .4 * skyU.uDark.value), s.R * 1.3, 0, 0], j);
    }
    // the stars' own paint
    const pu = petalM.material.uniforms, sd = pu.uStar.value, sp = pu.uStarP.value;
    STARS.forEach((s, i) => { sd.set([s.dir.x, s.dir.y, s.dir.z], i * 3); sp.set([s.R, s.cell.k, s.seed, s.cell.pulse], i * 4); });
    const lu = lineM.material.uniforms, segs = lineM.userData.seg;
    segs.forEach(([a, b], i) => { const A = STARS[a].dir, B = b < 0 ? POLARIS.dir : STARS[b].dir; lu.uLA.value.set([A.x, A.y, A.z], i * 3); lu.uLB.value.set([B.x, B.y, B.z], i * 3); });
    if (!filming) { lineKT = lineShow > 0 ? 1 : 0; lineShow = Math.max(0, lineShow - dt); for (let i = 0; i < NSEG; i++) lineRev[i] = Math.min(1, lineRev[i] + dt * (lineKT ? 1.6 : 0) * (i === 0 || lineRev[i - 1] >= 1 ? 1 : 0)); }
    lineK += (lineKT - lineK) * (1 - Math.exp(-dt * (lineKT ? 3 : 1.2)));
    if (lineK < .01 && !lineKT && !filming) lineRev.fill(0);
    lu.uLine.value.set(lineRev); lu.uLineK.value = lineK;
    // the lovers walk, unless something in the sky has stopped them
    rest += (restT - rest) * (1 - Math.exp(-dt * 2.2)); look += (lookT - look) * (1 - Math.exp(-dt * 1.6));
    if (restT > 0 && (restT -= dt / 7) <= 0) { restT = 0; lookT = 0; }
    const speed = .4 * (1 - rest); pairS += speed * dt; walk += speed * dt / 1.27;
    const pp = pairAt(); U.uPair.value.makeRotationY(Math.atan2(pq.hx, pq.hz)).setPosition(pp.x, pp.y, pp.z);
    U.uWalk.value = walk; U.uStride.value = 1 - rest; U.uLook.value = look;
    // the boats ride the river, and anything that knocks them
    BOATS.forEach((bt, i) => {
      kickV[i] += (-kick[i] * 5 - kickV[i] * 1.1) * dt; kick[i] += kickV[i] * dt;
      const a = .006 + .05 * chop, roll = Math.sin(local * (1.05 + i * .2) + i * 2) * a + kick[i] * .25, pitch = Math.sin(local * .8 + i) * a * .35 + kick[i] * .05, heave = Math.sin(local * 1.3 + i * 1.7) * a * .6;
      E4.set(roll, 0, pitch); M4.makeTranslation(bt.c.x, bt.c.y + heave, bt.c.z).multiply(M5.makeRotationFromEuler(E4)).multiply(M5.makeTranslation(-bt.c.x, -bt.c.y, -bt.c.z));
      U.uBoat.value[i].copy(M4); bt.mesh.matrix.copy(M4); bt.mesh.matrixWorld.copy(M4);
    });
    Sky.st.wind = .35 + chop * .9;
    Sky.update(dt, time);
  }

  // ---- how it answers a visitor
  const SCALE = [65, 67, 69, 72, 74, 77, 79, 81];
  Sky.onRing = c => { const i = STARS.findIndex(s => s.cell === c), rel = wrapPi(azOf(c.dir) - View.v.az); Sound.chime(i >= 0 && i < 7 ? SCALE[i] : i === STARS.indexOf(POLARIS) ? 84 : 72 + (i % 5) * 2, Math.sin(rel), .26); };
  function click(o, d) {
    const pp = pairAt();
    if (nearSeg(o, d, pp, V3(pp.x, pp.y + 1.7, pp.z)) < .6) {
      restT = 1; lookT = 1;
      setTimeout(() => fallFrom(dirOf(azOf(d) + rr(-12, 12) * DEG, rr(24, 40) * DEG)), 700);
      [57, 64, 69, 72].forEach((m, i) => setTimeout(() => Sound.chime(m, .3, .16), i * 140));
      return;
    }
    let best = null, ba = 1e9;
    for (const L of LAMPS) { const dist = tmp.copy(L.p).sub(o).length(), ang = tmp.angleTo(d), tol = Math.atan(1.6 * L.size / dist) + .5 * DEG; if (ang < tol && ang < ba) { ba = ang; best = L; } }
    if (best) { setLamp(best, best.target < .5, 0); Sound.chime(best.target ? 74 : 62, clamp(d.x * 2, -1, 1), .16); return; }
    for (let i = 0; i < 2; i++) {
      // the hull: where the sight line passes through the height of its gunwale; or close by the mast
      const bt = BOATS[i], t = d.y < -1e-4 ? (o.y - .7) / -d.y : -1, x = o.x + d.x * t, z = o.z + d.z * t;
      if ((t > 0 && Math.abs(x - bt.c.x) < bt.L / 2 && Math.abs(z - bt.c.z) < bt.B / 2 + .15) || nearSeg(o, d, V3(bt.c.x + .1, .8, bt.c.z), V3(bt.c.x + .1, bt.mast, bt.c.z)) < .25) { kickV[i] += 1.6; ripple(bt.c.x, bt.c.z, .8); Sound.thump(.3); return; }
    }
    if (d.y < -1e-4) {
      let t = -o.y / d.y, hitLand = false;
      for (const f of [.4, .6, .75, .88, .96]) { const tt = t * f; if (o.y + d.y * tt < landH(o.x + d.x * tt, o.z + d.z * tt)) { hitLand = true; break; } }
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (!hitLand && t < 1200 && ground(x, z).k === 0) { ripple(x, z, 1); Sound.plip(clamp(d.x * 2, -1, 1), .3); return; }
      return;
    }
    const s = Sky.starAt(d);
    if (s) { Sky.ring(s); return; }
    if (groundHit(o, d, landH)) return;
    fallFrom(d);
  }

  // ---- stories
  const PLOUGH_AT = V3(0, 0, -1), YH = V3(YELLOW.x, QUAY_H + 6, YELLOW.z - 4);
  function stops() {
    const at2 = (from, to, fov) => View.pose(from, to.clone().sub(from), fov), pp = PAIR.home.clone();
    const bt = BOATS[0].c, br = BRIDGE.a.clone().lerp(BRIDGE.b, .5).setY(6);
    return [
      { kick: 'Arles, September 1888', title: 'Painted at night',
        body: 'He set up on the wharf on the east bank of the Rhône, a minute or two from the Yellow House he was renting, and painted this in the dark. Gas lighting was new along the quays, and he told his brother Theo he had worked right under one of the lamps. Earlier the same month he had painted the Café Terrace at Night.',
        pose: { pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 50 * DEG } },
      { kick: 'Over the river', title: 'The Plough, out of place', name: 'The Plough', get sky() { return PLOUGH_AT.copy(PLOUGH[3].dir); },
        body: 'From this wharf he was looking south-west, toward the town and Trinquetaille. The Plough, the seven bright stars of the Great Bear, lives in the northern sky: to see it he would have had to turn his head. He put it over the river anyway, so the stars seem to shine down into the water with the gas. Follow its two end stars upward and they point to Polaris.',
        get pose() { lineShow = 14; return View.pose(EYE.clone().add(V3(0, 2, 0)), PLOUGH[3].dir.clone(), 44); } },
      { kick: 'On the water', title: 'Columns of gold', name: 'Reflections', at: V3(30, .5, -150),
        body: 'He wrote that the gas was yellow and its reflections russet gold, going down to green bronze. Every column of light on a river runs from the lamp to whoever is looking at it, so walk along the bank and the columns follow you. Turn the river to glass and they shrink to short bright marks; rough it up and they stretch to your feet. On still water the stars come down into it too.',
        pose: at2(V3(10, 1.4, -40), V3(40, 2, -330), 44) },
      { kick: 'On the strand', title: 'Two lovers', name: 'The lovers', get at() { const q = pairAt(); return q.setY(q.y + 2.05); },
        body: 'In the same letter he mentioned two colourful little figures of lovers in the foreground. The foreground was reworked heavily, wet into wet, once the first state of the picture was done. Click them: they stop, and look up.',
        // wherever they have got to, they stop for you, and you see them against the river and its lights
        get pose() { restT = 1; lookT = 1; const q = pairAt(); return at2(V3(q.x + 2.2, q.y + 1.9, q.z + 5), V3(q.x, q.y + .9, q.z), 38); } },
      { kick: 'At the water’s edge', title: 'Two boats', name: 'Boats', at: V3(bt.x, 2.6, bt.z),
        body: 'Rhône boats, pulled in against the strand. He had painted fishing boats on the beach at Saintes-Maries-de-la-Mer that summer, and he drew these with the same few lines: a hull, a mast, a yard slanting down. Click one and it rocks.',
        pose: at2(V3(bt.x - 7, 2.2, bt.z + 6), V3(bt.x + 1, 1, bt.z), 42) },
      { kick: 'On the horizon', title: 'Arles and its bridge', name: 'The bridge', at: br,
        body: 'From the towers of Saint-Julien and Saint-Trophime on the left, the bank of Arles curves round the knee of the river to the iron bridge that joined the town to Trinquetaille on the far side. Its lamps make the highest line of lights on the horizon.',
        pose: at2(V3(-20, 9, -150), br, 46) },
      { kick: 'Behind you', title: 'The Yellow House', name: 'Yellow House', at: YH,
        body: 'Across Place Lamartine is the house he was renting, the one he painted yellow in his picture of it. He hoped to make it a home for a community of painters. A few weeks after this night, Paul Gauguin came to live and work there with him.',
        pose: at2(V3(-12, 7.5, 40), YH, 44) },
      { kick: 'Nine months later', title: 'The other starry night',
        body: 'Here his stars are flowers. In June 1889, at Saint-Rémy, he painted The Starry Night, and by then they had become swirls of concentric strokes. This canvas was shown in Paris in 1889 at the Salon des Indépendants, where Theo hung it with Irises. It is now in the Musée d’Orsay. Put out the gas, and see the sky the lamps were hiding.',
        pose: { pos: V3(0, 7, 2), az: -6 * DEG, el: 12 * DEG, fov: 62 * DEG } }
    ];
  }

  // ---- its ride: down off the wharf, between the masts, along the gold the far lamp lays on the river, up past it,
  // and from star to star of the Plough to the star it points to; then backwards, home.
  const fm = {};
  function plan(key, marks) {
    fm.M = marks; const M = marks;
    if (!gas) { setGas(true); LAMPS.forEach(L => { L.level = L.target = 1; L.delay = 0; }); }
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const K = (t, p, q, o) => { const a = q.length === 2 ? q : aim(p, q); key(t, p, a[0], a[1], o); };
    // the lamp whose column runs past the boats toward us
    const L = RIDE_LAMP;
    fm.lamp = L;
    const lp = [L.p.x, L.p.y, L.p.z], ln = [L.p.x, .9, L.p.z], A = BOATS[0], B = BOATS[1];
    const gapX = (A.c.x + .1 + B.c.x + .1) / 2, gapZ = (A.c.z + B.c.z) / 2;
    K(0, [EYE.x, EYE.y, EYE.z], [0, PAINT.pitch], { fov: 50 });
    K(.9, [.3, 5.1, -4.5], [gapX, 2.2, gapZ - 20], { fov: 54 });
    M.masts = 1.6;
    K(1.9, [gapX - .2, 2.5, gapZ + 3.5], [gapX + .4, 1.6, gapZ - 18], { fov: 60, blur: .08 });
    K(2.45, [gapX + .15, 2.15, gapZ - 1.2], ln, { fov: 64, blur: .1 });
    // low along the column of gold the far lamp lays on the water toward us
    const along = f => [lerp(gapX, ln[0], f), lerp(1.5, .85, smooth(0, .15, f)), lerp(gapZ - 2, ln[2], f)];
    M.skim = 2.9;
    K(3.2, along(.06), ln, { fov: 66, blur: .12 });
    K(4.1, along(.32), ln, { fov: 68, blur: .12 });
    K(4.9, along(.62), ln, { fov: 68, blur: .12 });
    K(5.6, along(.87), [L.p.x, L.p.y - .5, L.p.z], { fov: 62, blur: .1 });
    M.lamp = 6.0;
    const toL = V3(L.p.x - EYE.x, 0, L.p.z - EYE.z).normalize(), back = (k, up) => [L.p.x - toL.x * k, L.p.y + up, L.p.z - toL.z * k];
    K(6.2, back(15, .3), lp, { fov: 54 });
    // straight up in front of the lamp, the eye lifting to the stars, then drifting back over the river while the Plough is drawn
    const mid = PLOUGH[3].dir, segs = lineM.userData.seg, look = i => { const [a, b] = segs[Math.min(i, 6)], A2 = STARS[a].dir, B2 = b < 0 ? POLARIS.dir : STARS[b].dir; return A2.clone().add(B2).normalize(); };
    const d0 = look(0).lerp(mid, .5).normalize();
    K(6.95, back(16, 8), [azOf(d0), elOf(d0) - 4 * DEG], { fov: 50 });
    M.sky = 7.1;
    const T0 = 7.3, Tseg = .5;
    fm.T0 = T0; fm.Tseg = Tseg;
    for (let i = 0; i <= 7; i++) {
      const t = T0 + i * Tseg, dv = look(i).lerp(mid, .45).normalize();
      K(t, back(18 + i * 5, 9 + i * 2.2), [azOf(dv), elOf(dv)], { fov: lerp(48, 42, i / 7) });
      M['s' + i] = t + Tseg;
    }
    const T1 = T0 + 7 * Tseg;
    // the pointers, on up to Polaris
    M.pole = T1 + .15;
    const pz = POLARIS.dir, pv = PLOUGH[6].dir.clone().lerp(pz, .8).normalize();
    K(T1 + .8, back(62, 27), [azOf(pv), elOf(pv)], { fov: 46 });
    K(T1 + 1.35, back(66, 28), [azOf(pz), elOf(pz) - 4 * DEG], { fov: 48 });
    fm.T1 = T1;
    // and home, pulled backwards across the river while the eye comes down from the pole to the picture
    M.home = T1 + 1.5;
    const top = back(66, 28), h1 = [lerp(top[0], EYE.x, .55), lerp(top[1], EYE.y + 10, .6), lerp(top[2], EYE.z, .55)];
    K(T1 + 2.7, h1, [lerp(azOf(pz), 0, .55), lerp(elOf(pz), 7 * DEG, .65)], { fov: 52 });
    K(T1 + 3.8, [EYE.x + .4, EYE.y + 2, EYE.z - 9], [0, 1 * DEG], { fov: 50 });
    K(T1 + 4.6, [EYE.x, EYE.y, EYE.z], [0, PAINT.pitch], { fov: 50 });
    K(T1 + 5.2, [EYE.x, EYE.y, EYE.z], [0, PAINT.pitch], { fov: 50 });
    const end = T1 + 5.2;
    fm.end = end;
    return { end, cues: [0, M.skim, M.sky, M.home], lines: [
      [.3, 1.8, 'Arles, September 1888. Gas on the Rhône,'],
      [2.0, M.lamp - .3, 'and a road of gold across the water,'],
      [M.lamp - .1, M.sky + .2, 'up past the lamp that laid it,'],
      [M.sky + .4, T1 - .1, 'from star to star of the Plough,'],
      [T1 + .1, M.home + .3, 'to the star it points to.'],
      [M.home + .6, end + 2.2, 'Then home, where two lovers are walking under them.']] };
  }
  let wakeT = 0;
  function frame(T, v, m, once, alive) {
    const M = fm.M; filming = true;
    // the brush draws the Plough as the camera passes along it
    for (let i = 0; i < NSEG; i++) { const t0 = i < 7 ? fm.T0 + i * fm.Tseg : fm.T1 + .2; lineRev[i] = smooth(t0, t0 + (i < 7 ? fm.Tseg : 1.1), T); }
    lineKT = T > fm.T0 - .4 && T < fm.end - 1.4 ? 1 : 0;
    // a wake on the water behind us while we skim it
    if (T > M.skim && T < M.lamp && T - wakeT > .32) { wakeT = T; ripple(v.pos.x, v.pos.z, .7); }
    once('masts', () => { Sound.whoosh(.35); kickV[0] += .9; kickV[1] -= .9; });
    once('skim', () => Sound.whoosh(.45));
    once('lamp', () => { Sound.whoosh(.5); Sound.chime(74, .2, .2); });
    once('sky', () => Sound.chime(62, 0, .14));
    for (let i = 0; i < 7; i++) once('s' + i, () => { const s = PLOUGH[[1, 2, 3, 4, 5, 6, 3][i]]; Sky.ring(s.cell); });
    once('pole', () => { setTimeout(() => alive() && Sky.ring(POLARIS.cell), 900); });
    once('home', () => { Sound.whoosh(.3); if (!Music.playing) [[65, 0], [72, 420], [77, 900]].forEach(c => setTimeout(() => alive() && Sound.chime(c[0], 0, .2), c[1])); });
  }

  const art = {
    id: 'rhone', title: 'Starry Night Over the Rhône', by: 'Vincent van Gogh', life: 'Dutch, 1853–1890',
    meta: 'Arles, September 1888', medium: 'Oil on canvas, 72.5 × 92 cm',
    paint: PAINT, fov: 50, near: .05, lean: [1.4, .5], sky: Sky, scene, landH, ceiling: 160, floor: .35,
    pace: h => clamp(h * 1.4, 2, 40),
    init(renderer) { Sky.init(renderer); build(); turnSky(0); },
    get strokes() { return Sky.count + total; },
    update,
    get quiet() { return .15; },
    clamp(p) { const r = Math.hypot(p.x, p.z + 150); if (r > 1300) { p.x *= 1300 / r; p.z = -150 + (p.z + 150) * 1300 / r; } },
    stops,
    hints: coarse
      ? ['Drag to look around. Pinch to move.', 'Tap the water, a lamp, a star, the boats, or the two lovers.', 'Turn the river to glass and the stars come down into it.', 'Put out the gas and see what the lamps were hiding.']
      : ['Drag to look around. Scroll to move, or use W A S D.', 'Run the cursor through the sky to stir the paint.', 'Click the water, a lamp, a star, the boats, or the two lovers.', 'Turn the river to glass and the stars come down into it.', 'Put out the gas and see what the lamps were hiding.'],
    dials: [
      { id: 'night', label: 'The night', value: 0, set(v) { nightT = v; const q = Math.round(v * 24), hh = (22 + Math.floor(q / 4)) % 24, mm = (q % 4) * 15, hr = hh % 12 || 12; return hh === 0 && !mm ? 'midnight' : hr + (mm ? ':' + mm : '') + (hh < 12 ? ' in the morning' : ' at night'); } },
      { id: 'river', label: 'The river', value: .45, set(v) { chopT = v; Sound.wind(.1 + v * .55); return v < .06 ? 'glass' : v < .3 ? 'smooth' : v < .62 ? 'running' : v < .86 ? 'choppy' : 'mistral'; } }
    ],
    extra: { get label() { return gas ? 'Put out the gas' : 'Light the gas'; }, enabled: () => true, run() { setGas(!gas, View.frames[me >= 0 ? me : 0].cam.position); } },
    click,
    score: { chords: [[41, 48, 57, 60, 64], [38, 45, 53, 57, 62], [43, 50, 58, 62, 65], [36, 43, 52, 55, 62]] },
    ride: 'Connect the stars',
    film: {
      plan, dark: [.01, .02, .05], frame,
      done() { filming = false; lineKT = 0; lineShow = 0; }
    }
  };
  ARTS.push(art);
  return art;
})();
