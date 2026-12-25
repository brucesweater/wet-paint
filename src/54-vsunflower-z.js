  // ================================================================ what it does
  // ---- the wall is the sky: pale lemon in short crossing strokes; below the blue line, the table's ochre, on for ever
  const skyU = { uSunT: U.uSunT };
  const Sky = createSky({
    rnd, U, uni: skyU, sun: V3(0, -1, 0), key: V3(0, 1, 0), lane: .6, len: [1.1, 2.1], wid: [.5, .85], noise: [3.4, 4.2, 1.6, 9], travel: 1.4, cycle: 20, count: Math.round(Q.sky * .8),
    light: 'return .5;',
    palette: `
uniform float uSunT;
vec3 wallRamp(float v){ return ramp6(v, vec3(.86,.80,.46), vec3(.90,.85,.52), vec3(.93,.89,.58), vec3(.95,.92,.64), vec3(.97,.94,.70), vec3(.98,.96,.78)); }
vec3 hourSky(vec3 c){ return c*mix(vec3(1.), uSunT < 0. ? vec3(.95, .99, 1.06) : vec3(1.07, .9, .68), abs(uSunT)*.8); }
float amountAt(vec3 d){ return 0.; }
float glowOf(float g, float t){ return g; }
vec3 below(float h, float el){ return mix(vec3(.80, .70, .27), vec3(.86, .77, .33), h)*(1. - .1*smoothstep(-2., -12., el)); }
vec3 skyColor(float h, float jit, float light, float glow, float tint, float a, vec3 d){
  float el = degrees(asin(clamp(d.y, -1., 1.)));
  vec3 c = el < 0. ? below(h + jit, el) : wallRamp(.55 + (h - .5)*.8 + jit);
  c = mix(c, vec3(.24, .40, .70), 1. - smoothstep(.12, .45, abs(el + .05)));
  return hourSky(c);
}
vec3 skyAccent(vec3 c, float r, float glow, float a){ return r > .9 ? mix(c, vec3(.84, .80, .44), .55) : c; }
vec3 skyUnder(float light, float glow, float tint, float a, vec3 d){ float el = degrees(asin(clamp(d.y, -1., 1.))); vec3 c = el < 0. ? below(.5, el) : wallRamp(.55); return hourSky(mix(c, vec3(.24, .40, .70), 1. - smoothstep(.12, .45, abs(el + .05)))); }` });
  Sky.cell(dirOf(.4, 89 * DEG), 15, 1, -1, { slope: .9, inflow: .08, light: .06 });

  // ---- building it
  const scene = new THREE.Scene();
  let total = 0, B = null, renderer = null, capEl = null;
  function build() {
    const solid = new Solid(), S = new Strokes(90000);
    vaseStrokes(S); table(S); stems(S, solid); heads(S, solid);
    const [ms, ml] = solidMats();
    const sm = new THREE.Mesh(solid.geo(), ms); sm.frustumCulled = false; scene.add(sm);
    const vg = vaseSolid(), vm = new THREE.Mesh(vg, ms), vl = new THREE.Mesh(vg, ml); vm.frustumCulled = vl.frustumCulled = false; scene.add(vm, vl);
    scene.add(S.mesh(sunMat()));
    B = new Strokes(NB * 4); bees(B); scene.add(B.mesh(sunMat(), true));
    total = S.n;
    capEl = document.createElement('div'); capEl.id = 'pull2'; capEl.setAttribute('aria-live', 'polite'); $('#stage').appendChild(capEl);
  }

  // ---- state
  let me = -1, clock = 0, days = .5, daysT = .5, sun = .5, sunT = .5, attend = 0, lastLook = -9, spiral = 0, spiralOn = false, spiralT = 0, burst = 0, filming = false;
  const lookAt = V3(0, 0, 0), nod = FLOWERS.map(() => ({ a: 0, v: 0 })), HQ = FLOWERS.map(() => new THREE.Quaternion());
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _t = V3(0, 0, 0), _d = V3(0, 0, 0), _ax = V3(0, 0, 0);
  // the most a head will turn, and how much toward the sun
  const turnTo = (F, want, max) => { const ang = F.angleTo(want); _q.setFromUnitVectors(F, ang > max ? F.clone().lerp(want, max / ang).normalize() : want); return _q; };
  function update(dt, time) {
    if (me < 0) me = ARTS.indexOf(art);
    clock += dt; U.uTime.value = clock;
    days += (daysT - days) * (1 - Math.exp(-dt * 1.3));
    sun += (sunT - sun) * (1 - Math.exp(-dt * 1.5));
    const az = lerp(-75, 75, sun) * DEG, sd = V3(Math.sin(az) * .8, .5 + .25 * Math.sin(sun * Math.PI), Math.cos(az) * .8).normalize();
    U.uSun.value.copy(sd); U.uSunT.value = (sun - .5) * 2 * Math.min(1, Math.abs(sun - .5) * 3);
    if (clock - lastLook > .15) attend = Math.max(0, attend - dt * 1.2);
    FLOWERS.forEach((f, i) => {
      const st = clamp(f.s + (days - .5) * 1.5, 0, 1), C = U.uC.value[i]; C.w = st;
      // where it wants to face: a little toward the sun; toward your cursor if you are pointing
      const free = f.F.y > -.35 ? 1 : .35;
      _d.copy(f.F).addScaledVector(sd, .55 * free * (1 - .6 * smooth(.85, 1, st))).normalize();
      if (attend > 0) { _t.copy(lookAt).sub(f.C).normalize(); _d.lerp(_t, attend * free).normalize(); }
      _q2.copy(turnTo(f.F, _d, 42 * DEG));
      if (filming && i === 4) _q2.identity();          // the flower the ride flies into holds still for it
      HQ[i].slerp(_q2, 1 - Math.exp(-dt * 2.6));
      // a nod when it is touched: a spring about its side
      const n = nod[i]; n.v += (-60 * n.a - 5 * n.v) * dt; n.a += n.v * dt;
      _ax.copy(headFrame(f.F)[0]); _q.setFromAxisAngle(_ax, n.a);
      const out = _q.multiply(HQ[i]); U.uQ.value[i].set(out.x, out.y, out.z, out.w);
    });
    // the spirals: one family, then the other
    spiral += ((spiralOn ? 1 : 0) - spiral) * (1 - Math.exp(-dt * 3)); U.uSpiral.value = spiral;
    if (spiralOn) { spiralT += dt; const fam = Math.floor(spiralT / 3.2) % 2 ? 34 : 21; if (U.uFam.value !== fam) { U.uFam.value = fam; caption(fam === 21 ? ['21 spirals', 'turning one way'] : ['34 spirals', 'turning the other']); Sound.chime(fam === 21 ? 72 : 79, 0, .1); } }
    U.uBurst.value.y = burst;
    // the bees
    BEES.forEach(b => {
      const f = FLOWERS[b.f], t = clock * b.sp + b.ph, R = f.R;
      b.away = Math.max(0, b.away - dt * .16);
      const home = f.C.clone().addScaledVector(f.F, R * .7 + .02).add(V3(Math.cos(t) * R * 1.4, Math.sin(t * 1.7) * R * .7, Math.sin(t) * R * 1.2));
      const off = V3(Math.sin(b.ph) * .6, .5, .3).multiplyScalar(Math.sin(Math.min(1, b.away) * Math.PI) * 1.4);
      const prev = b.p.clone(); b.p.copy(home).add(off);
      const v = b.p.clone().sub(prev); if (v.lengthSq() < 1e-10) v.set(1, 0, 0); v.normalize();
      const flap = Math.sin(clock * 60 + b.ph) * .004, A = B.a;
      A.aPos.set(P3(b.p), b.i * 3); A.aTan.set(P3(v), b.i * 3);
      A.aPos.set(P3(b.p), (b.i + 1) * 3); A.aTan.set(P3(v), (b.i + 1) * 3);
      A.aPos.set(P3(b.p.clone().add(V3(-v.z * .005, .006 + flap, v.x * .005))), (b.i + 2) * 3); A.aPos.set(P3(b.p.clone().add(V3(v.z * .005, .006 - flap, -v.x * .005))), (b.i + 3) * 3);
    });
    B.attr.aPos.needsUpdate = B.attr.aTan.needsUpdate = true;
    const f = View.frames[me], dpr = renderer.getPixelRatio();
    renderer.getDrawingBufferSize(U.uRes.value);
    U.uLineK.value = clamp(f.now.h / innerHeight * 1.15, .3, 1) * (dpr / 2) + .5 * (1 - dpr / 2);
    Sky.st.wind = .4;
    Sky.update(dt, time);
  }
  let capT = 0;
  function caption(lines) { if (!capEl) return; clearTimeout(capT); if (!lines) { capEl.classList.remove('on'); return; } capEl.innerHTML = '<small></small><span></span>'; capEl.firstChild.textContent = lines[0]; capEl.lastChild.textContent = lines[1]; capEl.classList.add('on'); capT = setTimeout(() => capEl.classList.remove('on'), 2900); }

  // ---- how it answers a visitor
  function look(o, d) {
    // the point you are pointing at, a little in front of the flowers: they turn to it as if it were the sun
    const dist = o.distanceTo(V3(0, .4, -.05));
    lookAt.copy(o).addScaledVector(d, dist * .55);
    attend = Math.min(1, attend + .05); lastLook = clock;
  }
  const NOTES = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
  function headHit(o, d) {
    let best = -1, bs = 1e9;
    FLOWERS.forEach((f, i) => { const s = f.C.clone().sub(o).dot(d); if (s < .02) return; if (o.clone().addScaledVector(d, s).distanceTo(f.C) < f.R * 1.25 && s < bs) { bs = s; best = i; } });
    return best;
  }
  function click(o, d) {
    for (const b of BEES) if (nearSeg(o, d, b.p, b.p.clone().add(V3(0, .001, 0))) < .025) { b.away = 1.3; Sound.buzz(clamp(b.p.x * 3, -1, 1), .18, 1.6); return; }
    const h = headHit(o, d);
    if (h >= 0) { nod[h].v += 4.5 * (rnd() < .5 ? 1 : -1); Sound.chime(NOTES[h], clamp(FLOWERS[h].C.x * 3, -1, 1), .14); if (FLOWERS[h].s > .7) [0, 90, 200].forEach(ms => setTimeout(() => Sound.plip(0, .08), 250 + ms)); return; }
    if (nearSeg(o, d, V3(0, 0, 0), V3(0, VASE_H, 0)) < .12) { Sound.chime(55, 0, .2); setTimeout(() => Sound.chime(67, 0, .12), 120); return; }
    if (d.y < 0) { Sound.plip(0, .2); return; }
    Sky.whirl(d, rnd() < .5 ? 7 : -7, 5); Sound.whoosh(.2);
  }

  // ---- stories
  const Pose = (pos, to, fov) => View.pose(pos, to.clone().sub(pos), fov);
  const HOME = () => ({ pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 45 * DEG });
  const SIG = (() => { const th = -.44, y = .15, r = vaseR(y); return V3(r * Math.sin(th), y, r * Math.cos(th)); })();
  const near = (i, k, fov) => Pose(FLOWERS[i].C.clone().addScaledVector(FLOWERS[i].F, k).add(V3(0, .01, 0)), FLOWERS[i].C, fov);
  function stops() {
    return [
      { kick: 'Arles, August 1888', title: 'Waiting for Gauguin',
        body: 'Van Gogh was waiting for Paul Gauguin to come and work with him at the Yellow House in Arles, and painted sunflowers to decorate the room Gauguin would sleep in. He worked fast, because sunflowers wilt fast: four canvases in about a week. This one, with fifteen flowers, was the fourth.',
        pose: HOME() },
      { kick: 'One colour', title: 'Yellow on yellow', name: 'Yellow', sky: dirOf(-20 * DEG, 14 * DEG),
        body: 'Yellow flowers in a yellow vase on a yellow table against a yellow wall. New pigments, the chrome yellows among them, gave him more yellows than painters had ever had, and he set them side by side to see how far one colour would go. Here the yellow goes on for ever. Run your cursor through it.',
        pose: Pose(V3(-.55, .2, .95), V3(.1, .42, -.1), 46) },
      { kick: 'Life and death', title: 'From bud to seed', name: 'Wilting', at: FLOWERS[8].C.clone().add(V3(0, .06, 0)),
        body: 'No two of these flowers are at the same moment of their lives. A few are in full flower, some are wilting, their petals hanging limp, and most have gone to seed. Turn the days dial back to fresh flowers, or forward until the petals drop onto the table.',
        pose: Pose(V3(-.3, .36, .55), FLOWERS[8].C.clone().add(V3(.03, -.01, 0)), 46) },
      { kick: '137.5 degrees', title: 'Seeds in spirals', name: 'Spirals', at: FLOWERS[10].C.clone().add(V3(0, .1, 0)),
        body: 'A sunflower sets each new seed about 137.5 degrees round from the last, the golden angle. That packs them in two sets of spirals, and the number in each set is a Fibonacci number: 21 one way and 34 the other, or 34 and 55. He painted the seed heads in thick dabs; here every seed is placed that way. Press Show the spirals.',
        pose: near(10, .3, 44) },
      { kick: 'Signed', title: 'Vincent', name: 'Signature', at: SIG.clone().add(V3(0, .04, .01)),
        body: 'He signed it on the vase, in blue, with just his first name, as he always did. He thought highly of these pictures: he called them a symphony in blue and yellow, and he was proud enough of the sunflowers to repeat them.',
        pose: Pose(SIG.clone().add(V3(-.07, -.01, .21)), SIG.clone().add(V3(0, .01, 0)), 40) },
      { kick: 'Chrome yellow', title: 'A yellow that darkens', name: 'Chrome yellow', at: FLOWERS[3].C.clone().add(V3(0, .07, 0)),
        body: 'Some of the chrome yellow he used darkens slowly toward brown where light falls on it, so museums now show the sunflowers in careful, low light. The yellow on the wall today is a little quieter than the yellow he mixed.',
        pose: near(3, .3, 44) },
      { kick: 'October 1888', title: 'Gauguin painted him painting them', name: 'Gauguin', at: FLOWERS[0].C.clone().add(V3(0, .1, 0)),
        body: 'When Gauguin arrived he admired the sunflowers, and that winter he painted Van Gogh at his easel, painting sunflowers. After they parted, Gauguin asked for one of them. Turn the sun dial: these flowers follow it, as young sunflowers in a field do.',
        pose: Pose(V3(.35, .62, .6), FLOWERS[0].C, 46) },
      { kick: 'National Gallery, London', title: 'Painted again',
        body: 'In January 1889 he painted repetitions of his own sunflowers. Versions of the sunflowers in a vase now hang in London, Amsterdam, Philadelphia, Tokyo and Munich. This one, the first with fifteen flowers, is in the National Gallery in London.',
        pose: HOME() }
    ];
  }

  // ---- its ride: low across the table to his name, up into the bouquet, nose to nose with an open flower,
  // into its seeds as they fly apart round you like a galaxy, then pulled backwards home while they gather again
  const fm = {};
  function plan(key, marks) {
    fm.M = marks; const M = marks;
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const K = (t, p, q, o) => { const pa = Array.isArray(p) ? p : A3(p), qa = Array.isArray(q) ? q : A3(q), a = qa.length === 2 ? qa : aim(pa, qa); key(t, pa, a[0], a[1], o); };
    const T = FLOWERS[4], C = T.C, F = T.F, sigN = SIG.clone().setY(0).normalize();
    K(0, EYE, [0, PAINT.pitch], { fov: 45 });
    M.sig = 1.2;
    K(1.5, SIG.clone().addScaledVector(sigN, .16).add(V3(0, .01, 0)), SIG, { fov: 46 });
    K(2.7, V3(.1, .2, .32), V3(0, .3, 0), { fov: 50 });
    M.rise = 3.0;
    K(4.0, C.clone().addScaledVector(F, .42).add(V3(0, -.02, 0)), C, { fov: 50 });
    K(5.2, C.clone().addScaledVector(F, .16), C, { fov: 54 });
    M.burst = 5.5;
    K(6.4, C.clone().addScaledVector(F, .085), C, { fov: 62 });
    K(7.8, C.clone().addScaledVector(F, .07), C, { fov: 68 });
    M.back = 8.2;
    K(9.6, C.clone().addScaledVector(F, .5), C, { fov: 50 });
    K(11.0, V3(EYE.x * .5, .3, .7), V3(0, .42, -.05), { fov: 46 });
    K(12.3, EYE, [0, PAINT.pitch], { fov: 45 });
    K(13.1, EYE, [0, PAINT.pitch], { fov: 45 });
    const end = 13.1; fm.end = end;
    return { end, cues: [0, M.rise, M.burst, M.back], lines: [
      [.3, 1.2, 'Arles, August 1888.'],
      [1.4, 2.9, 'Signed Vincent, in blue,'],
      [3.1, 5.4, 'yellow on yellow on yellow,'],
      [5.6, 8.4, 'and inside every flower, a galaxy of seeds,'],
      [8.8, end + 2.2, 'each one set by the golden angle.']] };
  }
  function frameFilm(T, v, m, once, alive) {
    filming = true;
    U.uBurst.value.x = 4; U.uBurst.value.z = T * .7;
    burst = smooth(5.5, 7, T) * (1 - smooth(8.3, 10.3, T));
    once('sig', () => { if (!Music.playing) Sound.chime(67, 0, .14); });
    once('rise', () => Sound.whoosh(.25));
    once('burst', () => { Sound.whoosh(.4); if (!Music.playing) [72, 76, 79, 84, 88].forEach((n, i) => setTimeout(() => alive() && Sound.chime(n, (i - 2) * .3, .12), i * 170)); });
    once('back', () => { if (!Music.playing) [[65, 0], [69, 400], [72, 820], [77, 1250]].forEach(c => setTimeout(() => alive() && Sound.chime(c[0], 0, .14), c[1])); });
  }

  function clampIt(p) { const r = Math.hypot(p.x, p.z); if (r > 2.6) { p.x *= 2.6 / r; p.z *= 2.6 / r; } }

  const art = {
    id: 'sunflowers', title: 'Sunflowers', by: 'Vincent van Gogh', life: 'Dutch, 1853–1890',
    meta: 'Arles, August 1888', medium: 'Oil on canvas, 92.1 × 73 cm',
    paint: PAINT, fov: 45, near: .01, lean: [.03, .015], sky: Sky, scene, landH, ceiling: 1.6, floor: .03,
    pace: h => clamp(h * 1.4, .12, 1.2),
    init(r) { renderer = r; Sky.init(r); build(); },
    get strokes() { return Sky.count + total; },
    update, look,
    get quiet() { return .3; },
    clamp: clampIt,
    stops,
    hints: coarse
      ? ['Drag to look around. Pinch to move.', 'Hold a finger over the flowers: they turn to look at it.', 'Tap a flower, a bee, the vase.', 'Turn the days dial.', 'Press Show the spirals.']
      : ['Drag to look around. Scroll to move, or use W A S D.', 'Move your cursor over the flowers: they turn to look at it.', 'Click a flower, a bee or the vase.', 'Turn the days dial.', 'Press Show the spirals.'],
    dials: [
      { id: 'days', label: 'The days', value: .5, set(v) { daysT = v; return v < .12 ? 'the first flowers' : v < .4 ? 'in full flower' : v < .6 ? 'as he painted them' : v < .85 ? 'wilting' : 'gone to seed'; } },
      { id: 'sun', label: 'The sun', value: .5, set(v) { sunT = v; return v < .15 ? 'early morning' : v < .4 ? 'morning' : v < .6 ? 'midday' : v < .85 ? 'afternoon' : 'evening'; } }
    ],
    extra: { get label() { return spiralOn ? 'Hide the spirals' : 'Show the spirals'; }, enabled: () => !Film.on,
      run() { spiralOn = !spiralOn; spiralT = 0; U.uFam.value = 0; if (!spiralOn) caption(null); } },
    click,
    score: { chords: [[41, 48, 57, 60, 64], [46, 53, 58, 62, 65], [43, 50, 55, 58, 62], [36, 43, 52, 55, 60]] },
    ride: 'Into the sunflower',
    film: { plan, dark: [.1, .08, .02], frame: frameFilm, done() { filming = false; burst = 0; U.uBurst.value.set(-1, 0, 0, 0); } }
  };
  ARTS.push(art);
  return art;
})();
