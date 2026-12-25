  // ================================================================ what it does
  // ---- its sky: lavender-cobalt dabs, with his blossom stars in it, as he saw it about eleven at night
  const skyU = { uBlack: U.uBlack };
  const Sky = createSky({
    rnd, U, uni: skyU, sun: V3(0, -1, 0), key: V3(0, 1, 0), lane: .8, len: [1.2, 2.4], wid: [.45, .8], noise: [2.4, 3.0, 1.2, 7.5], travel: 2.2, cycle: 16,
    hearts: 'if (tint > .5 && tint < 1.5) { core = vec3(.99, .98, .86); edge = vec3(.95, .92, .62); }',
    light: `float az = atan(d.x, -d.z);
      float l = .44 + .16*exp(-pow((phd - 12.)/12., 2.)) - .12*smoothstep(25., 75., phd);
      return l + .06*exp(-pow(phd/4., 2.));`,
    palette: `
uniform float uBlack;
vec3 nightRamp(float v){ return ramp6(v, vec3(.150,.200,.400), vec3(.250,.320,.560), vec3(.350,.430,.650), vec3(.450,.530,.700), vec3(.560,.620,.740), vec3(.700,.740,.800)); }
vec3 starRamp(float g){ return ramp6(g, vec3(.48,.62,.70), vec3(.60,.74,.72), vec3(.74,.84,.74), vec3(.86,.90,.74), vec3(.94,.94,.80), vec3(.99,.98,.90)); }
float amountAt(vec3 d){ return 0.; }
float glowOf(float glow, float tint){ return glow; }
vec3 olden(vec3 c){ return mix(c, vec3(.018, .02, .03) + c*.08, uBlack*.94); }
vec3 skyColor(float h, float jit, float light, float glow, float tint, float a, vec3 d){
  float v = h*.42 + light*.78 - .12 + jit*.7 + glow*.4;
  float w = smoothstep(0., .15, glow*1.7 - h*.8);
  return olden(mix(nightRamp(v), starRamp(glow + jit*1.2), w));
}
vec3 skyAccent(vec3 c, float r, float glow, float a){ return r > .93 && glow < .08 ? mix(c, olden(vec3(.62, .70, .82)), .4) : c; }
vec3 skyUnder(float light, float glow, float tint, float a, vec3 d){ return olden(mix(nightRamp(light*.5 + .06), starRamp(glow), smoothstep(.05, .7, glow)*.8)*.88); }` });

  const STARS = [];
  function star(dir, R, n) {
    const c = Sky.cell(dir, R * 1.5, 1, 1, { slope: .15, core: .15 });
    const s = { base: dir.clone(), dir: c.dir, cell: c, R, n, seed: rnd() };
    STARS.push(s); return s;
  }
  STARS_UV.forEach(([u, v, R]) => star(skyDir(u, v), R * 1.1, R > .9 ? 10 : R > .6 ? 8 : 5));
  for (let made = 0, tries = 0; STARS.length < NSTAR && tries < 4000; tries++) {
    const d = dirOf(rr(-180, 180) * DEG, rr(10, 80) * DEG);
    if (Math.abs(azOf(d)) < 25 * DEG) continue;
    if (STARS.some(s => s.base.angleTo(d) < (s.R * 1.5 + 8) * DEG)) continue;
    star(d, rr(.5, 1.1), 7); made++;
  }
  Sky.cell(dirOf(.4, 89 * DEG), 15, 1, -1, { slope: .9, inflow: .08, light: .06 });
  // he looked south, so the pole is behind him, and the stars in front of him go over from left to right as the hour turns
  const POLE = dirOf(Math.PI + ROT, 43.7 * DEG), SPIN = new THREE.Matrix4();
  let spun = -9;
  function turnSky(ang) {
    if (Math.abs(ang - spun) < 1e-6) return; spun = ang;
    SPIN.makeRotationAxis(POLE, ang);
    for (const s of STARS) { s.dir.copy(s.base).applyMatrix4(SPIN); s.cell.kT = smooth(-1 * DEG, 3 * DEG, Math.asin(s.dir.y)); }
  }

  // ---- building it
  const scene = new THREE.Scene();
  let total = 0, bloomM = null, metM = null;
  function build() {
    const base = new Base(), S = new Strokes(Math.round(150000 * Q.land + 30000)), Cb = new Strokes(Math.round(60000 * Q.land + 2000));
    cobbles(Cb, base); terrace(S, base); cafe(S, base); lantern(S, base); furniture(S, base); street(S, base); square(S, base);
    const Aw = new Strokes(Math.round(16000 * Q.land + 3000)); awning(Aw, base);
    const Tr = new Strokes(Math.round(26000 * Q.land + 2000)); tree(Tr, base, TREE);
    [[4, 9.5, 9, 2.8], [-6, 6, 10, 3.2], [-12, -6, 9, 3], [-18, 14, 10, 3.4], [-4, 18, 9.5, 3]].forEach(([s, r, h, c]) => tree(Tr, base, { s, r, h, crown: c }));
    const Sit = new Strokes(44000), Wk = new Strokes(20000), Wt = new Strokes(7000), Cr = new Strokes(10000);
    people(Sit, Wk, Wt); carriage(Cr);
    const bm = new THREE.Mesh(base.geo(), baseMat()); bm.frustumCulled = false; scene.add(bm);
    scene.add(a2c(new THREE.Mesh(Cb.geo(), cobbleMat())));
    scene.add(a2c(new THREE.Mesh(S.geo(), landMat(0))));
    scene.add(a2c(new THREE.Mesh(Aw.geo(), landMat(5))));
    scene.add(a2c(new THREE.Mesh(Tr.geo(), landMat(4))));
    scene.add(a2c(new THREE.Mesh(Sit.geo(), landMat(1))));
    scene.add(a2c(new THREE.Mesh(Wk.geo(), landMat(2))));
    scene.add(a2c(new THREE.Mesh(Wt.geo(), landMat(6))));
    scene.add(a2c(new THREE.Mesh(Cr.geo(), landMat(3))));
    const ha = new THREE.Mesh(glows(), haloMat()); ha.frustumCulled = false; ha.renderOrder = 5; scene.add(ha);
    total = S.n + Cb.n + Aw.n + Tr.n + Sit.n + Wk.n + Wt.n + Cr.n;
    // the stars' blossoms: a ring of dabs round each pale heart, and a few short petals
    const pg = quadGeo(), np = STARS.reduce((n, s) => n + s.n * 2, 0), aS = new Float32Array(np), aP = new Float32Array(np * 4), aR = new Float32Array(np * 4);
    let k = 0;
    STARS.forEach((s, si) => {
      for (let j = 0; j < s.n; j++, k++) { aS[k] = si; aP.set([(j + rnd() * .4) / s.n * TAU, rr(.15, .25), rr(.55, .8), rr(.16, .24)], k * 4); aR.set([rnd(), rnd(), rnd(), rnd()], k * 4); }
      for (let j = 0; j < s.n; j++, k++) { const r = rr(.85, 1.05); aS[k] = si; aP.set([(j + rnd() * .5) / s.n * TAU, r - .1, r + .1, -TAU / s.n * r * rr(.5, .62)], k * 4); aR.set([rnd(), rnd(), rnd(), rnd()], k * 4); }
    });
    pg.setAttribute('aStar', inst(aS, 1)); pg.setAttribute('aPet', inst(aP, 4)); pg.setAttribute('aRnd', inst(aR, 4)); pg.instanceCount = np;
    bloomM = new THREE.Mesh(pg, bloomMat()); bloomM.frustumCulled = false; bloomM.renderOrder = 1.5; Sky.root.add(bloomM);
    const mg = quadGeo(), nm = NMET * PER_MET, mi = new Float32Array(nm), mk = new Float32Array(nm * 4);
    for (let i = 0; i < nm; i++) { mi[i] = Math.floor(i / PER_MET); mk.set([(i % PER_MET) / PER_MET, rnd(), rnd(), rnd()], i * 4); }
    mg.setAttribute('aM', inst(mi, 1)); mg.setAttribute('aK', inst(mk, 4)); mg.instanceCount = nm;
    metM = new THREE.Mesh(mg, meteorMat()); metM.frustumCulled = false; metM.renderOrder = 2.6; Sky.root.add(metM);
    total += np;
  }

  // ---- state
  let local = 0, hour = .5, hourT = .5, black = 0, blackT = 0, seated = false, cartBoost = 0, metI = 0, me = -1, filming = false;
  const tmp = V3(0, 0, 0), M4 = new THREE.Matrix4();
  // the waiter's round: from table to table along the terrace, stopping at each
  const ROUND = [[14.2, -1.15], [10.3, -1.0], [7.1, -1.15], [10.3, -1.0], [16.6, -1.05], [20.4, -1.0], [16.6, -1.05]];
  const waiter = { leg: 0, f: 0, wait: 6, s: ROUND[0][0], r: ROUND[0][1], face: Math.atan2(-SA, CA), walk: 0 };
  const walkers = WALKERS.map(w => ({ ...w, pos: 0 }));
  const cart = { s: CARRIAGE.s0 + 4, dir: 1, wheel: 0 };
  const headingOf = (ds, dr) => { const x = dr * CA + ds * SA, z = -ds * CA + dr * SA; return Math.atan2(x, z); };

  function update(dt, time, focus) {
    if (me < 0) me = ARTS.indexOf(art);
    local += dt; U.uTime.value = local;
    hour += (hourT - hour) * (1 - Math.exp(-dt * 1.6)); U.uHour.value = hour;
    black += (blackT - black) * (1 - Math.exp(-dt * 2)); U.uBlack.value = black;
    turnSky((hour - .5) * 60 * DEG);
    U.uBreeze.value = .3 + .2 * Math.sin(local * .13);
    // the waiter: walk, pause at a table, walk on
    if (waiter.wait > 0) waiter.wait -= dt;
    else {
      const a = ROUND[waiter.leg], b = ROUND[(waiter.leg + 1) % ROUND.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      waiter.f += dt * .75 / len; waiter.walk += dt;
      const f = Math.min(waiter.f, 1); waiter.s = lerp(a[0], b[0], f); waiter.r = lerp(a[1], b[1], f); waiter.face = headingOf(b[0] - a[0], b[1] - a[1]);
      if (waiter.f >= 1) { waiter.f = 0; waiter.leg = (waiter.leg + 1) % ROUND.length; waiter.wait = rr(3, 7); }
    }
    const wp = W(waiter.s, waiter.r, TER.h);
    U.uWaiter.value.makeRotationY(waiter.wait > 0 ? waiter.face + Math.sin(local * .4) * .3 : waiter.face).setPosition(wp[0], wp[1], wp[2]);
    // the people in the street walk up and down it
    walkers.forEach((w, i) => {
      const L = w.s1 - w.s0, d = ((local * w.speed / L + w.phase) % 2 + 2) % 2, s = d < 1 ? lerp(w.s0, w.s1, d) : lerp(w.s1, w.s0, d - 1), p = W(s, w.r, 0);
      U.uWalk.value.set([p[0], p[2], d < 1 ? headingOf(1, 0) : headingOf(-1, 0), local * w.speed / 1.3], i * 4);
    });
    // the carriage goes away down the street and comes back, faster if somebody waved at it
    cartBoost = Math.max(0, cartBoost - dt * .15);
    const vC = CARRIAGE.speed * (1 + 2 * cartBoost) * (1 - smooth(.75, .9, hour));
    cart.s += cart.dir * vC * dt; if (cart.s > CARRIAGE.s1) cart.dir = -1; if (cart.s < CARRIAGE.s0) cart.dir = 1;
    cart.wheel += vC * dt / .6;
    const cp = W(cart.s, CARRIAGE.r, 0);
    U.uCartM.value.makeRotationY(headingOf(cart.dir, 0)).setPosition(cp[0], cp[1], cp[2]);
    U.uCart.value.set(0, 0, Math.min(1, vC), cart.wheel);
    // the stars' blossoms follow their stars
    const bu = bloomM.material.uniforms, sd = bu.uStar.value, sp = bu.uStarP.value;
    STARS.forEach((s, i) => { sd.set([s.dir.x, s.dir.y, s.dir.z], i * 3); sp.set([s.R, s.cell.k, s.seed, s.cell.pulse], i * 4); });
    Sky.st.wind = .4;
    Sky.update(dt, time);
  }

  // ---- how it answers a visitor
  Sky.onRing = c => { const i = STARS.findIndex(s => s.cell === c), rel = wrapPi(azOf(c.dir) - View.v.az); Sound.chime([72, 74, 76, 79, 81, 84, 86][Math.max(0, i) % 7], Math.sin(rel), .22); };
  function fallFrom(d) {
    const A = metM.material.uniforms.uMetA.value, B = metM.material.uniforms.uMetB.value, i = metI++ % NMET;
    const e = V3(-d.z, 0, d.x).normalize(), n = e.clone().cross(d).normalize(), side = rnd() < .5 ? 1 : -1, along = e.multiplyScalar(side * .8).addScaledVector(n, -.6).normalize();
    A.set([d.x, d.y, d.z, local], i * 4); B.set([along.x, along.y, along.z, rr(14, 22)], i * 4);
    [79, 76, 72, 69].forEach((m, k) => setTimeout(() => Sound.chime(m, side * .4, .1), 60 + k * 120));
  }
  // does a sight line run into one of the houses before it gets to the sky?
  function intoWall(o, d) {
    for (let t = .5; t < 160; t *= 1.06) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, s = sOf(x, z), r = rOf(x, z);
      if (y > 16) return false;
      if (r < FACADE && s > -30 && s < 130 && y < 15) return true;
      if (s > 15 && s < 130 && r > rightAt(s) && y < 12) return true;
      if ((r > 24 || s < -28 || s > 130) && y < 14) return true;
    }
    return false;
  }
  function click(o, d) {
    // a table: the people at it raise their glasses
    let best = -1, bt = 1e9;
    TABLES.forEach(t => { const tc = WV(t.s, t.r, t.h), dd = nearSeg(o, d, tc, V3(tc.x, tc.y + .5, tc.z)); if (dd < t.rad + .25 && tc.distanceTo(o) < bt) { bt = tc.distanceTo(o); best = t.i; } });
    if (best >= 0) { U.uClink.value[best] = local; [91, 95].forEach((m, i) => setTimeout(() => Sound.chime(m, clamp(d.x * 2, -1, 1), .14), i * 90)); return; }
    if (nearSeg(o, d, WV(LANTERN.s, LANTERN.r, LANTERN.h - .4), WV(LANTERN.s, LANTERN.r, LANTERN.h + .4)) < .5) { U.uFlare.value = local; Sound.chime(67, -.3, .18); Sound.whoosh(.2); return; }
    const cp = WV(cart.s, CARRIAGE.r, 0);
    if (nearSeg(o, d, cp, V3(cp.x, cp.y + 2.6, cp.z)) < 2.2) { cartBoost = 1; [0, 180, 360, 540, 720, 900].forEach((t, i) => setTimeout(() => Sound.tick(.25, .1, i % 2 === 0), t)); return; }
    if (d.y < -1e-4) { [0, 260, 520].forEach((t, i) => setTimeout(() => Sound.tick(.16, clamp(d.x * 2, -1, 1), i % 2 === 1), t)); return; }
    if (groundHit(o, d, landH, 200) || intoWall(o, d)) return;
    const s = Sky.starAt(d);
    if (s) { Sky.ring(s); return; }
    fallFrom(d);
  }

  // ---- stories
  function stops() {
    const at2 = (from, to, fov) => View.pose(from, to.clone().sub(from), fov);
    const lan = WV(LANTERN.s, LANTERN.r, LANTERN.h), mid = STARS[12].dir;
    return [
      { kick: 'Arles, September 1888', title: 'A night without black',
        body: 'He wrote to his sister Wil that this was a painting of night with no black in it, nothing but beautiful blue and violet and green, and the lit square around the café in pale sulphur and lemon green. He painted it on the spot, at night, at the north-east corner of the Place du Forum, looking south. Turn the night dial to see it painted the old way.',
        pose: { pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 56 * DEG } },
      { kick: 'Under the awning', title: 'The huge yellow lantern', name: 'The lantern', at: lan.clone().add(V3(0, .6, 0)),
        body: 'In the same letter he described it: a huge yellow lantern lighting the terrace, the front of the café and the pavement, and throwing its light out over the cobblestones of the street, which take on a pinkish violet. Click it.',
        pose: at2(WV(6.5, .9, 1.7), lan, 44) },
      { kick: 'Over the street', title: 'His first starry sky', name: 'The stars', get sky() { return tmp.copy(STARS[12].dir); },
        body: 'This is the first picture in which he painted stars. Later the same month came Starry Night Over the Rhône, and nine months later The Starry Night. Unlike the Plough over the Rhône, these stars are where they really were: an art historian used them to date the painting to early September 1888, at about eleven at night.',
        get pose() { return View.pose(WV(1, .4, 1.7), STARS[12].dir.clone(), 46); } },
      { kick: 'On the terrace', title: 'Little figures drinking', name: 'The terrace', at: WV(12, -1, 1.7),
        body: 'The tables are marble, the chairs straw: the same chairs he had just bought by the dozen for the Yellow House. Click a table and its people raise their glasses. Turn the hour toward one in the morning and they go home, one by one, until only the waiter is left.',
        pose: at2(WV(8.6, .9, 1.35), WV(14, -1.3, 1.0), 50) },
      { kick: 'In the middle of it all', title: 'The waiter in white', name: 'The waiter', get at() { const p = W(waiter.s, waiter.r, 2.1); return V3(p[0], p[1], p[2]); },
        body: 'One recent theory reads the scene as a Last Supper: a dozen diners round a server in white, and a cross in the window frame behind him. He never said so. But two weeks later he wrote to Theo that he had a terrible need for religion, and so went outside at night to paint the stars.',
        get pose() { const p = W(waiter.s, waiter.r, 1.2); return at2(WV(waiter.s - 5, .8, 1.6), V3(p[0], p[1], p[2]), 40); } },
      { kick: 'He was reading', title: 'Bel-Ami',
        body: 'He asked Wil whether she had read Guy de Maupassant’s novel Bel-Ami, which opens on a starry night in Paris, with the lit cafés of the boulevards: something like the subject he had just painted.',
        pose: at2(WV(-2, 1.2, 2.4), WV(20, -.5, 3.2), 58) },
      { kick: 'Just to the right', title: 'What he left out', name: 'Roman columns', at: WV(11, 9.2, 8),
        body: 'Beside the little lit shop he left out what stood there: the corner of the Roman forum of Arles, two columns and a piece of pediment built into a house front. They are still there.',
        pose: at2(WV(4, 3, 2.2), WV(11, 9.2, 5), 48) },
      { kick: 'Today', title: 'The café is still there',
        body: 'First shown in 1891 as Café, le soir, the painting is now in the Kröller-Müller Museum in the Netherlands. The café still stands on the Place du Forum; in 1990 and 1991 it was redone to look as it does here. Press Take a seat, and stay a while.',
        pose: { pos: WV(-4, .5, 2.6), az: ROT + 2 * DEG, el: 4 * DEG, fov: 60 * DEG } }
    ];
  }
  // the visitor's seat: the free spot on the terrace furthest from anyone, near the lantern, facing the street
  const SEAT = (() => {
    let best = null, bv = -1;
    for (let s = 7; s < 20; s += .25) for (let r = -1.9; r < .4; r += .1) {
      let d = 9; for (const p of SITTERS) d = Math.min(d, Math.hypot(p.s - s, p.r - r)); for (const t of TABLES) d = Math.min(d, Math.hypot(t.s - s, t.r - r) - t.rad);
      d = Math.min(d, Math.hypot(STANDER.s - s, STANDER.r - r)) - Math.abs(s - 12) * .03;
      if (d > bv) { bv = d; best = [s, r]; }
    }
    return () => { const p = WV(best[0], best[1], TER.h + 1.12), q = WV(best[0] + 5, 4.5, 2.2); return View.pose(p, q.clone().sub(p), 62); };
  })();

  // ---- its ride: into the light, along the terrace at the height of the people sitting there, out from under the awning
  // and up between the houses into the stars; then pulled backwards to his easel.
  const fm = {};
  function plan(key, marks) {
    fm.M = marks; const M = marks;
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const K = (t, p, q, o) => { const a = q.length === 2 ? q : aim(p, q); key(t, p, a[0], a[1], o); };
    K(0, [EYE.x, EYE.y, EYE.z], [0, PAINT.pitch], { fov: 56 });
    // along the edge of the terrace, at the height of the people sitting there, never through them
    K(.9, W(2.6, 2.4, 1.5), W(12, -.6, 1.4), { fov: 60 });
    M.terrace = 1.4;
    K(1.8, W(5.5, 2.5, 1.4), W(13, -1, 1.3), { fov: 64, blur: .06 });
    K(2.8, W(9, 2.2, 1.38), W(14, -1.2, 1.6), { fov: 66, blur: .08 });
    M.lantern = 3.3;
    K(3.7, W(12.4, 1.5, 1.4), W(19, -.8, 1.6), { fov: 66, blur: .08 });
    K(4.6, W(16, 1.3, 1.45), W(23, -.3, 1.8), { fov: 66, blur: .08 });
    // out from under the awning, then up between the houses
    K(5.4, W(19.5, 1.5, 1.7), W(27, 1.2, 3.8), { fov: 62, blur: .06 });
    M.up = 5.7;
    K(6.2, W(23, 1.6, 4.8), W(33, 1.2, 14), { fov: 60 });
    const s1 = STARS[12].dir, s2 = STARS[3].dir, s3 = STARS[6].dir;
    K(7.0, W(27, 1.4, 10.5), [azOf(s1), elOf(s1) - 6 * DEG], { fov: 58 });
    M.sky = 7.3;
    K(7.9, W(30, 1.3, 15.5), [azOf(s1), elOf(s1)], { fov: 54 });
    K(8.8, W(32.5, 1.2, 19.5), [lerp(azOf(s1), azOf(s2), .6), lerp(elOf(s1), elOf(s2), .6)], { fov: 52 });
    K(9.6, W(33.5, 1.1, 21.5), [azOf(s3), elOf(s3)], { fov: 52 });
    // and pulled back down the street, backwards, to the easel
    M.home = 9.9;
    K(10.9, W(24, .8, 16), [ROT, 12 * DEG], { fov: 56 });
    K(12.1, W(9, .4, 7), [ROT * .5, 4 * DEG], { fov: 56 });
    K(13.0, W(1.8, .1, 2.1), [0, PAINT.pitch + 1 * DEG], { fov: 56 });
    K(13.7, [EYE.x, EYE.y, EYE.z], [0, PAINT.pitch], { fov: 56 });
    K(14.3, [EYE.x, EYE.y, EYE.z], [0, PAINT.pitch], { fov: 56 });
    const end = 14.3; fm.end = end;
    return { end, cues: [0, M.terrace, M.up, M.home], lines: [
      [.3, 1.8, 'Place du Forum, Arles. Eleven at night.'],
      [2.0, M.lantern - .1, 'In under the big yellow lantern,'],
      [M.lantern + .1, 6.3, 'past the tables and the waiter in white,'],
      [6.5, M.sky, 'up out of the light,'],
      [M.sky + .2, M.home, 'into a night without black,'],
      [M.home + .3, end + 2.2, 'and back to the easel where he painted it.']] };
  }
  function frame(T, v, m, once, alive) {
    filming = true;
    once('terrace', () => Sound.whoosh(.3));
    once('lantern', () => { U.uFlare.value = local; Sound.chime(67, -.4, .2); });
    once('up', () => Sound.whoosh(.45));
    once('sky', () => [12, 3, 6, 11, 14].forEach((k, i) => setTimeout(() => alive() && Sky.ring(STARS[k].cell), i * 420)));
    once('home', () => { Sound.whoosh(.3); if (!Music.playing) [[69, 0], [76, 420], [81, 900]].forEach(c => setTimeout(() => alive() && Sound.chime(c[0], 0, .2), c[1])); });
  }

  const art = {
    id: 'terrace', title: 'Café Terrace at Night', by: 'Vincent van Gogh', life: 'Dutch, 1853–1890',
    meta: 'Arles, September 1888', medium: 'Oil on canvas, 80.7 × 65.3 cm',
    paint: PAINT, fov: 56, near: .03, lean: [.5, .25], sky: Sky, scene, landH, ceiling: 60, floor: .3,
    pace: h => clamp(h * 1.6, 1.2, 20),
    init(renderer) { Sky.init(renderer); build(); turnSky(0); },
    get strokes() { return Sky.count + total; },
    update,
    get quiet() { return .2; },
    clamp(p) { const s = sOf(p.x, p.z), r = rOf(p.x, p.z); if (s < -26 || s > 128 || r < -2.2 || r > 23) { const cs = clamp(s, -26, 128), cr = clamp(r, -2.2, 23); const q = W(cs, cr, 0); p.x = q[0]; p.z = q[2]; } },
    stops,
    hints: coarse
      ? ['Drag to look around. Pinch to walk.', 'Tap a table, the lantern, a star, or the carriage.', 'Turn the hour toward one in the morning.', 'Press Take a seat.']
      : ['Drag to look around. Scroll to walk, or use W A S D.', 'Run the cursor through the sky to stir the paint.', 'Click a table, the lantern, a star, or the carriage.', 'Turn the hour toward one in the morning.', 'Press Take a seat.'],
    dials: [
      { id: 'hour', label: 'The hour', value: .5, set(v) { hourT = v; const q = Math.round(v * 16), hh = 21 + Math.floor(q / 4), mm = (q % 4) * 15, h12 = hh % 12 || 12; return v > .97 ? 'closing time' : hh === 24 && !mm ? 'midnight' : h12 + (mm ? ':' + mm : ' o’clock') + (hh >= 25 ? ' in the morning' : ' at night'); } },
      { id: 'night', label: 'The night', value: 0, set(v) { blackT = v; return v < .08 ? 'his, without black' : v < .5 ? 'going dark' : v < .9 ? 'browns and black' : 'the old way'; } }
    ],
    extra: { get label() { return seated ? 'Stand up' : 'Take a seat'; }, enabled: () => true, run() { seated = !seated; const h = View.HOME; View.fly(seated ? SEAT() : { pos: h.pos.clone(), az: h.az, el: h.el, fov: h.fov }, 3.2); if (seated) setTimeout(() => Sound.chime(91, .2, .1), 2600); } },
    click,
    score: { chords: [[43, 50, 59, 62, 66], [40, 47, 55, 59, 64], [45, 52, 57, 61, 64], [38, 45, 54, 57, 62]] },
    ride: 'Walk into the light',
    film: { plan, dark: [.02, .02, .05], frame, done() { filming = false; } }
  };
  ARTS.push(art);
  return art;
})();
