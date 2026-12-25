  // ================================================================ what it does
  // ---- outside the shutters: an October morning over Place Lamartine
  const Sky = createSky({
    rnd, U, sun: SUN.clone(), key: SUN.clone(), lane: 1.2, len: [2.4, 4.4], wid: [.6, 1], noise: [2.2, 2, 1, 5], travel: 2.2, cycle: 26, count: Math.round(Q.sky * .4),
    light: `return .5 + .2*exp(-pow((phd - 10.)/14., 2.));`,
    palette: `
vec3 dayRamp(float v){ return ramp6(v, vec3(.62,.72,.80), vec3(.50,.64,.80), vec3(.42,.58,.80), vec3(.56,.70,.84), vec3(.74,.82,.86), vec3(.92,.92,.84)); }
float amountAt(vec3 d){ return 0.; }
float glowOf(float g, float t){ return g; }
vec3 skyColor(float h, float jit, float light, float glow, float tint, float a, vec3 d){ return mix(dayRamp(h*.6 + light*.5 - .1 + jit), vec3(1., .96, .78), smoothstep(0., .15, glow*1.7 - h*.8)); }
vec3 skyAccent(vec3 c, float r, float glow, float a){ return r > .9 ? mix(c, vec3(.95, .95, .92), .5) : c; }
vec3 skyUnder(float light, float glow, float tint, float a, vec3 d){ return mix(dayRamp(light*.6 + .1), vec3(1., .95, .75), smoothstep(.05, .7, glow)*.8); }` });
  Sky.cell(SUN.clone(), 6, 1, 3, { core: .25 });

  // ---- building it
  const scene = new THREE.Scene();
  let total = 0;
  function build() {
    const base = new Base(), S = new Strokes(200000), O = new Strokes(46000);
    room(S, base); pictures(S); bed(S, base); table(S, base); towel(S);
    chair(S, base, CHAIR_F, 108 * DEG, 6); chair(S, base, CHAIR_B, 8 * DEG, 0);
    beyond(S, base); garden(O, base);
    const bm = new THREE.Mesh(base.geo(), baseMat()); bm.frustumCulled = false; scene.add(bm);
    scene.add(a2c(new THREE.Mesh(S.geo(), paintMat())));
    scene.add(a2c(new THREE.Mesh(O.geo(), paintMat())));
    const NM = 260, mg = quadGeo(), mr = new Float32Array(NM * 4); for (let i = 0; i < NM; i++) mr.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    mg.setAttribute('aRnd', inst(mr, 4)); mg.instanceCount = NM;
    const mm = new THREE.Mesh(mg, moteMat()); mm.frustumCulled = false; mm.renderOrder = 5; scene.add(mm);
    total = S.n + O.n;
    // the hinges and pivots of everything that moves
    const piv = U.uPivA.value, ax = U.uAxis.value, set = (p, at, axis) => { piv.set([at[0], at[1], at[2], 0], (p - 1) * 4); ax.set(axis, (p - 1) * 3); };
    set(1, [WIN.x0, WIN.y0, ZB + .03], [0, 1, 0]); set(2, [WIN.x1, WIN.y0, ZB + .03], [0, 1, 0]);
    for (const p of [3, 4]) { const D = DOORS[p]; set(p, A3(onWall(D.W, D.hinge, 0).addScaledVector(D.W.n, .02)), [0, 1, 0]); }
    set(5, A3(TOWEL.p.clone().addScaledVector(LW.n, .03)), A3(LW.dir)); set(6, A3(CHAIR_F), [0, 1, 0]); set(8, [HAT.x, HAT.y + .03, HAT.z], [0, 0, 1]);
    // which way each door swings to open away from the room
    for (const p of [3, 4]) {
      const D = DOORS[p], hinge = onWall(D.W, D.hinge, 0), tip = onWall(D.W, D.hinge === D.s0 ? D.s1 : D.s0, 0), q = tip.clone().sub(hinge), moved = q.clone().applyAxisAngle(V3(0, 1, 0), .3);
      DOORS[p].sign = moved.dot(D.W.n) < q.dot(D.W.n) ? 1 : -1;
    }
  }

  // ---- state
  let local = 0, fade = 0, fadeT = 0, open = 0, openT = 0, lie = 0, lying = false, me = -1, filming = false, filmOpen = 0;
  const door = { 3: 0, 4: 0 }, doorT = { 3: 0, 4: 0 }, swing = { towel: 0, tv: 0, chair: 0, cv: 0, bed: 0, bv: 0, hat: 0, hv: 0 };
  const last = EYE.clone();
  function update(dt, time) {
    if (me < 0) me = ARTS.indexOf(art);
    local += dt; U.uTime.value = local;
    fade += (fadeT - fade) * (1 - Math.exp(-dt * 2)); U.uFade.value = fade;
    const want = filming ? Math.max(openT, filmOpen) : openT;
    open += (want - open) * (1 - Math.exp(-dt * 2.4)); U.uOpen.value = open;
    lie += ((lying ? 1 : 0) - lie) * (1 - Math.exp(-dt * 1.2)); U.uLie.value = lie;
    const piv = U.uPivA.value, ang = smooth(0, 1, open) * 1.75;
    piv[3] = -ang; piv[4 + 3] = ang;
    for (const p of [3, 4]) { door[p] += (doorT[p] - door[p]) * (1 - Math.exp(-dt * 2.5)); piv[(p - 1) * 4 + 3] = DOORS[p].sign * door[p] * 1.5; }
    // springs: the towel swings, the chair rocks, the bed gives, the hat spins down
    const spring = (k, v, w, damp) => { swing[v] += (-w * swing[k] - damp * swing[v]) * dt; swing[k] += swing[v] * dt; };
    spring('towel', 'tv', 9, .8); spring('chair', 'cv', 30, 4); spring('bed', 'bv', 120, 7); swing.hv *= Math.exp(-dt * .9); swing.hat += swing.hv * dt;
    piv[4 * 4 + 3] = swing.towel; piv[5 * 4 + 3] = swing.chair; piv[7 * 4 + 3] = swing.hat; U.uBedY.value = swing.bed;
    Sky.st.wind = .25;
    Sky.update(dt, time);
  }

  // ---- how it answers a visitor
  const hitRect = (o, d, W, s0, s1, h0, h1) => {
    const n = W.n, den = n.dot(d); if (Math.abs(den) < 1e-5) return false;
    const t = W.far.clone().sub(o).dot(n) / den; if (t < 0) return false;
    const p = o.clone().addScaledVector(d, t), s = p.clone().sub(W.far).setY(0).dot(W.dir);
    return s > s0 && s < s1 && p.y > h0 && p.y < h1 ? t : false;
  };
  const birds = () => [0, 90, 170, 600, 680, 1400].forEach((ms, i) => setTimeout(() => Sound.chime(93 + (i % 3) * 2, -.3 + i * .1, .05), ms));
  function setDial(id, v) { const el = document.getElementById('dial-bedroom-' + id); if (el) { el.value = Math.round(v * 100); el.dispatchEvent(new Event('input')); } else { const D = art.dials.find(x => x.id === id); D.value = v; D.set(v); } }
  function click(o, d) {
    // the window: open or close the shutters
    if (d.z < 0) { const t = (ZB - o.z) / d.z, x = o.x + d.x * t, y = o.y + d.y * t; if (x > WIN.x0 - .05 && x < WIN.x1 + .05 && y > WIN.y0 - .05 && y < WIN.y1 + .05) { setDial('shutters', openT > .5 ? 0 : 1); if (openT > .5) setTimeout(birds, 900); Sound.whoosh(.2); return; } }
    // the doors
    for (const p of [3, 4]) { const D = DOORS[p]; if (hitRect(o, d, D.W, D.s0, D.s1, 0, D.h)) { doorT[p] = doorT[p] > .5 ? 0 : 1; Sound.thump(.2); return; } }
    // the towel, the hat, the chair, the bed, the basin, the pictures
    const towelTop = TOWEL.p.clone().addScaledVector(LW.n, .05);
    if (nearSeg(o, d, towelTop, towelTop.clone().add(V3(0, -.9, 0))) < .16) { swing.tv += 2.2; Sound.whoosh(.12); return; }
    if (nearSeg(o, d, HAT, HAT.clone().add(V3(0, .05, 0))) < .2) { swing.hv += 14; Sound.chime(79, .4, .1); return; }
    if (nearSeg(o, d, CHAIR_F.clone().setY(.2), CHAIR_F.clone().setY(.95)) < .28) { swing.cv += 1.6; Sound.tick(.3, -.6, true); return; }
    if (d.y < 0) {
      const t = (BED.mat - o.y) / d.y, p = o.clone().addScaledVector(d, t), q = p.clone().sub(BED.f1), acr = BED.f2.clone().sub(BED.f1), a = q.dot(acr) / acr.lengthSq(), s = q.dot(BED.along);
      if (a > -.05 && a < 1.05 && s > -.05 && s < BED.len) { swing.bv -= 1.4; Sound.thump(.35); return; }
    }
    const basin = TABLE.c.clone().add(V3(-.12, .1, -.02));
    if (nearSeg(o, d, basin, basin.clone().add(V3(0, .25, 0))) < .2) { [0, 140, 260, 420].forEach(ms => setTimeout(() => Sound.plip(-.3, .15), ms)); return; }
    for (const P of PICS) if (nearSeg(o, d, P.c, P.c.clone().add(V3(0, .01, 0))) < Math.max(P.w, P.ht) * .6) { Sound.chime(P.kind === 'boch' ? 72 : P.kind === 'milliet' ? 67 : 76, .5, .14); return; }
    if (open > .5 && d.z < 0) birds();
  }

  // ---- stories
  const Pose = (pos, to, fov) => View.pose(pos, to.clone().sub(pos), fov);
  function stops() {
    const mid = BED.f1.clone().lerp(BED.h2, .5).setY(.75), pic = PICS[0].c.clone().lerp(PICS[1].c, .5);
    return [
      { kick: 'Arles, October 1888', title: 'Simply my bedroom',
        body: 'He painted his own room upstairs in the Yellow House, after an illness had kept him in bed for days. He told Theo the colour had to do all the work here: the picture should suggest rest, or sleep in general, and looking at it should rest the mind, or rather the imagination.',
        pose: { pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 58 * DEG } },
      { kick: 'Every colour named', title: 'Butter yellow, lemon green', name: 'His colours', at: mid.clone().add(V3(0, .5, 0)),
        body: 'In the same letter he listed them: the walls pale violet, the floor red tiles, the bed and chairs fresh butter yellow, the sheet and pillows a very bright lemon green, the blanket scarlet, the window green, the dressing table orange, the basin blue, the doors lilac. As there is no white in the painting, he wanted its frame white.',
        pose: Pose(V3(-.3, 1.75, -1.1), mid, 52) },
      { kick: 'Today', title: 'Where the violet went', name: 'Faded', at: A3toV(onWall(RW, DOORR.s0 + .4, 2.4)),
        body: 'The walls you see now are blue, and so are the doors. The red in his violets and lilacs, and in the floor, has faded with time, leaving the blue behind. Turn the colours dial to put the red back and see the room as he mixed it.',
        pose: Pose(V3(-.6, 1.6, -.4), onWall(RW, DOORR.s0 + .2, 1.4), 54) },
      { kick: 'No shadows', title: 'Like a Japanese print', name: 'Shutters', at: V3((WIN.x0 + WIN.x1) / 2, WIN.y1 + .25, ZB),
        body: 'He painted it with the shutters closed, and left out the shadows and the cast shadows altogether: flat, plain tints, like the Japanese prints he collected. Open the shutters, and the sun puts the shadows back. It is a different, ordinary room.',
        pose: Pose(V3(.1, 1.6, -1.6), V3((WIN.x0 + WIN.x1) / 2, 1.8, ZB), 54) },
      { kick: 'On the wall', title: 'The poet and the lover', name: 'Portraits', at: pic.clone().add(V3(0, .45, 0)),
        body: 'Over the bed hang small versions of two portraits he had painted that autumn: his friend Eugène Boch as The Poet, against a sky of stars, and Paul-Eugène Milliet, a lieutenant of the Zouaves, as The Lover.',
        pose: Pose(V3(-.4, 1.7, -2.4), pic, 44) },
      { kick: 'Not square', title: 'A crooked room', name: 'The corners', at: V3(BL.x, 2.4, ZB + .05),
        body: 'The real room was not rectangular but a trapezoid: an obtuse angle at the left of the window wall, an acute one at the right. That is why the perspective in the picture looks so odd, as if the walls were sliding. It is built crooked here too.',
        pose: { pos: V3(.15, 2.9, .7), az: -4 * DEG, el: -38 * DEG, fov: 64 * DEG } },
      { kick: 'The door on the left', title: 'A room for Gauguin', name: 'Guest room', get at() { return onWall(LW, (DOORL.s0 + DOORL.s1) / 2, 2.3); },
        body: 'That door led to the guest room he had got ready for Paul Gauguin, who arrived later that October. He had painted sunflowers to hang in it. Click the door. The other one, on the right, opened on the stairs.',
        get pose() { doorT[3] = 1; const d = onWall(LW, (DOORL.s0 + DOORL.s1) / 2, 1.4); return Pose(V3(.6, 1.55, d.z + .6), d.clone().addScaledVector(LW.n, -2), 52); } },
      { kick: 'Three bedrooms', title: 'Painted again',
        body: 'In 1889, while he was in hospital, this canvas was damaged by a flood of the Rhône. He painted it again at full size that September, now in Chicago, and a smaller version for his mother and his sister Wil, now in Paris. In 2016 the three hung together for the first time, in Chicago.',
        pose: { pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 58 * DEG } }
    ];
  }
  const A3toV = v => v.clone();

  // ---- its ride: low across the red tiles, over the footboard, along the scarlet blanket to the pillows,
  // then to the window: the shutters swing open, out into the October morning, and back in, backwards, to the doorway.
  const fm = {};
  function plan(key, marks) {
    fm.M = marks; const M = marks;
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const K = (t, p, q, o) => { const pa = Array.isArray(p) ? p : A3(p), qa = Array.isArray(q) ? q : A3(q), a = qa.length === 2 ? qa : aim(pa, qa); key(t, pa, a[0], a[1], o); };
    const F1 = BED.f1, al = BED.along, acr = BED.f2.clone().sub(BED.f1), B = (a, s, y) => F1.clone().addScaledVector(acr, a).addScaledVector(al, s).setY(y);
    const Wc = V3((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, ZB);
    K(0, EYE, [0, PAINT.pitch], { fov: 58 });
    K(1.1, B(.32, -1.15, .95), B(.45, .6, .85), { fov: 60 });
    M.foot = 1.6;
    K(2.0, B(.45, -.05, 1.22), B(.5, BED.len, .7), { fov: 64 });
    K(2.9, B(.5, BED.len * .45, .9), B(.5, BED.len, .78), { fov: 64 });
    M.pillow = 3.3;
    K(3.7, B(.45, BED.len - .55, 1.05), LANDSCAPE.clone().add(V3(0, -.2, 0)), { fov: 60 });
    // across to the window: the shutters open as we come
    M.window = 4.3;
    K(4.9, V3(Wc.x + .5, 1.75, ZB + 1.3), Wc, { fov: 58 });
    M.open = 4.6;
    K(5.7, V3(Wc.x, Wc.y + .05, ZB + .55), [0, -3 * DEG], { fov: 60 });
    K(6.4, V3(Wc.x, Wc.y, ZB - .9), [0, -8 * DEG], { fov: 62 });
    M.out = 6.3;
    K(7.6, V3(Wc.x - .4, Wc.y + 1.6, ZB - 8), [-6 * DEG, -10 * DEG], { fov: 58 });
    K(8.8, V3(Wc.x - 1, Wc.y + 3, ZB - 16), [-10 * DEG, -6 * DEG], { fov: 54 });
    M.home = 9.1;
    K(10.1, V3(Wc.x - .3, Wc.y + .9, ZB - 5), [-4 * DEG, -6 * DEG], { fov: 56 });
    K(11.0, V3(Wc.x, Wc.y, ZB - .6), [-1 * DEG, -6 * DEG], { fov: 58 });
    K(11.7, V3(Wc.x, Wc.y - .02, ZB + .7), [-1 * DEG, -9 * DEG], { fov: 58 });
    K(12.7, V3(Wc.x * .4, 1.62, -1.4), [0, PAINT.pitch + 2 * DEG], { fov: 58 });
    K(13.4, EYE, [0, PAINT.pitch], { fov: 58 });
    K(14.0, EYE, [0, PAINT.pitch], { fov: 58 });
    const end = 14.0; fm.end = end;
    return { end, cues: [0, M.foot, M.open, M.home], lines: [
      [.3, 1.8, 'Arles, October 1888. Simply his bedroom.'],
      [2.0, M.pillow + .2, 'Butter yellow, scarlet, lemon green,'],
      [M.window - .1, M.out, 'the shutters he kept closed,'],
      [M.out + .2, M.home, 'open on an October morning,'],
      [M.home + .3, end + 2.2, 'and close again, for rest, or for sleep.']] };
  }
  function frame(T, v, m, once, alive) {
    filming = true;
    filmOpen = T > fm.M.open && T < fm.M.home + 2.4 ? 1 : 0;
    once('foot', () => Sound.whoosh(.25));
    once('pillow', () => Sound.thump(.15));
    once('open', () => { Sound.whoosh(.35); setTimeout(() => alive() && birds(), 700); });
    once('home', () => { Sound.whoosh(.3); if (!Music.playing) [[65, 0], [69, 420], [72, 900]].forEach(c => setTimeout(() => alive() && Sound.chime(c[0], 0, .18), c[1])); });
  }

  // ---- stay in the room
  function clampIt(p) {
    const ok = p.z > ZB + .25 && p.z < ZN - .25 && sideOf(LW, p) > .25 && sideOf(RW, p) > .25;
    if (!ok) p.copy(last);
    p.y = clamp(p.y, .35, H - .2);
    last.copy(p);
  }
  const LIE = () => { const p = BED.f1.clone().addScaledVector(BED.f2.clone().sub(BED.f1), .55).addScaledVector(BED.along, BED.len - .62).setY(BED.mat + .42); const w = TABLE.c.clone().add(V3(.1, .45, .45)); return View.pose(p, w.sub(p), 70); };

  const art = {
    id: 'bedroom', title: 'The Bedroom', by: 'Vincent van Gogh', life: 'Dutch, 1853–1890',
    meta: 'Arles, October 1888', medium: 'Oil on canvas, 72 × 90 cm',
    paint: PAINT, fov: 58, near: .02, lean: [.12, .05], sky: Sky, scene, landH, ceiling: 40, floor: .3,
    pace: h => clamp(h * 1.1, .8, 6),
    init(renderer) { Sky.init(renderer); build(); },
    get strokes() { return Sky.count + total; },
    update,
    get quiet() { return .4 + .3 * lie; },
    clamp: clampIt,
    stops,
    hints: coarse
      ? ['Drag to look around. Pinch to walk.', 'Tap the window, a door, the bed, the towel or the hat.', 'Turn the colours dial: this is how they faded.', 'Press Lie down.']
      : ['Drag to look around. Scroll to walk, or use W A S D.', 'Click the window to open the shutters.', 'Click a door, the bed, the towel, the chair or the hat.', 'Turn the colours dial: this is how they faded.', 'Press Lie down.'],
    dials: [
      { id: 'colours', label: 'The colours', value: 0, set(v) { fadeT = v; return v < .1 ? 'faded, as it hangs today' : v < .5 ? 'some of the red back' : v < .9 ? 'nearly as he mixed them' : 'as he painted them'; } },
      { id: 'shutters', label: 'The shutters', value: 0, set(v) { openT = v; return v < .06 ? 'closed, as he painted it' : v < .5 ? 'ajar' : v < .9 ? 'open' : 'wide open: shadows'; } }
    ],
    extra: { get label() { return lying ? 'Get up' : 'Lie down'; }, enabled: () => true, run() { lying = !lying; const h = View.HOME; View.fly(lying ? LIE() : { pos: h.pos.clone(), az: h.az, el: h.el, fov: h.fov }, 3.4); if (lying) [60, 64, 67].forEach((n, i) => setTimeout(() => Sound.chime(n, 0, .1), 2400 + i * 500)); } },
    click,
    score: { chords: [[41, 48, 57, 60, 65], [43, 50, 59, 62, 67], [36, 43, 52, 55, 64], [38, 45, 53, 57, 62]] },
    ride: 'Open the shutters',
    film: { plan, dark: [.04, .04, .06], frame, done() { filming = false; filmOpen = 0; } }
  };
  ARTS.push(art);
  return art;
})();
