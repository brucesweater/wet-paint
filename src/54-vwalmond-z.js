  // ================================================================ what it does
  // ---- the sky: his flat blue-green, in short even strokes; rose at dawn, gold and violet at dusk
  const skyU = { uHour: { value: .5 } };
  const Sky = createSky({
    rnd, U, uni: skyU, sun: V3(0, -1, 0), key: V3(0, 1, 0), lane: .9, len: [1.3, 2.5], wid: [.5, .85], noise: [2.2, 2.4, .9, 6.5], travel: 1.6, cycle: 18, count: Math.round(Q.sky * .8),
    light: 'return .5;',
    palette: `
uniform float uHour;
vec3 dayRamp(float v){ return ramp6(v, vec3(.32,.50,.58), vec3(.40,.58,.64), vec3(.47,.63,.67), vec3(.53,.68,.70), vec3(.61,.75,.75), vec3(.72,.82,.80)); }
float amountAt(vec3 d){ return 0.; }
float glowOf(float g, float t){ return g; }
vec3 hourOf(vec3 c, float h, vec3 d){
  float el = degrees(asin(clamp(d.y, -1., 1.)));
  float dawn = smoothstep(.5, 0., uHour), dusk = smoothstep(.5, 1., uHour);
  vec3 dawnC = mix(vec3(.88, .72, .73), vec3(.64, .64, .78), smoothstep(5., 55., el)), duskC = mix(vec3(.97, .70, .40), vec3(.47, .42, .64), smoothstep(4., 45., el));
  c = mix(c, dawnC*(.86 + .28*h), dawn*.85);
  return mix(c, duskC*(.86 + .28*h), dusk*.85);
}
vec3 skyColor(float h, float jit, float light, float glow, float tint, float a, vec3 d){ return hourOf(dayRamp(.5 + (h - .5)*.75 + jit), h, d); }
vec3 skyAccent(vec3 c, float r, float glow, float a){ return r > .93 ? mix(c, vec3(.78, .86, .82), .35) : r < .05 ? mix(c, vec3(.30, .48, .58), .4) : c; }
vec3 skyUnder(float light, float glow, float tint, float a, vec3 d){ return hourOf(dayRamp(.5), .5, d); }` });
  Sky.cell(dirOf(.4, 89 * DEG), 15, 1, -1, { slope: .9, inflow: .08, light: .06 });

  // ---- building it
  const scene = new THREE.Scene();
  let total = 0;
  function build() {
    grow();
    const lg = limbGeo(), [mb, ml] = limbMats();
    const limb = new THREE.Mesh(lg, mb), line = new THREE.Mesh(lg, ml); limb.frustumCulled = line.frustumCulled = false; line.renderOrder = .5; scene.add(limb, line);
    const ground = new THREE.Mesh(earthGeo(), earthMat()); ground.frustumCulled = false; scene.add(ground);
    const S = new Strokes(Math.round(260000));
    wood(S); bloom(S); orchard(S);
    scene.add(S.mesh(treeMat()));
    total = S.n;
  }

  // ---- state
  let me = -1, clock = 0, spring = .62, springT = .62, hour = .5, hourT = .5, gust = 0, look = 0, swirl = { t: 99 }, shake = 99, pop = 99, filming = false;
  const tint = U.uTint.value, lookP = U.uLookP.value, lookD = U.uLookD.value;
  const DAWN = [1.02, .9, .93], DAY = [1, 1, 1], DUSK = [1.06, .84, .7];
  function update(dt, time) {
    if (me < 0) me = ARTS.indexOf(art);
    clock += dt; U.uTime.value = clock;
    spring += (springT - spring) * (1 - Math.exp(-dt * 1.4)); U.uSpring.value = spring;
    hour += (hourT - hour) * (1 - Math.exp(-dt * 1.6)); skyU.uHour.value = hour;
    const tc = hour < .5 ? mix3(DAWN, DAY, hour / .5) : mix3(DAY, DUSK, (hour - .5) / .5); tint.set(tc[0], tc[1], tc[2]);
    gust *= Math.exp(-dt * .8); U.uWind.value = .3 + gust;
    look *= Math.exp(-dt * .9); U.uLookK.value = look;
    // the petal storm: up in half a second, round the tree for three, back to the branches
    swirl.t += dt; const st = swirl.t; U.uSwirl.value = st < .6 ? smooth(0, .6, st) : st < 3.6 ? 1 : 1 - smooth(3.6, 5.4, st); U.uSwirlT.value = st;
    shake += dt; U.uShake.value.set(1, shake);
    pop += dt; U.uPop.value.w = pop;
    renderer.getDrawingBufferSize(U.uRes.value);
    U.uLineK.value = clamp(View.frames[me].now.h / innerHeight * 1.15, .35, 1) * renderer.getPixelRatio() / 2 + .5 * (1 - renderer.getPixelRatio() / 2);
    Sky.st.wind = .3 + gust;
    Sky.update(dt, time);
  }
  let renderer = null;

  // ---- how it answers a visitor
  const PENTA = [67, 69, 72, 74, 76, 79, 81, 84];
  function look2(o, d) { lookP.copy(o); lookD.copy(d); look = Math.min(1, look + .08); }
  function nearestBlossom(o, d, limit) {
    let best = null, bd = limit;
    for (const b of BLOSSOMS) { const s = b.p.clone().sub(o).dot(d); if (s < .05) continue; const dd = o.clone().addScaledVector(d, s).distanceTo(b.p) / Math.max(1, s * .6); if (dd < bd) { bd = dd; best = b; } }
    return best;
  }
  function click(o, d) {
    const b = nearestBlossom(o, d, .035);
    if (b) { U.uPop.value.set(b.p.x, b.p.y, b.p.z, 0); pop = 0; Sound.chime(PENTA[Math.floor(rnd() * PENTA.length)], clamp(d.x * 2, -1, 1), .16); return; }
    // a limb: the tree gives a little, and a few chimes fall out of it
    for (const n of NODES) {
      if (n.r < .009) continue;
      const s = n.p.clone().sub(o).dot(d); if (s < .05) continue;
      if (o.clone().addScaledVector(d, s).distanceTo(n.p) < n.r + .02) { shake = 0; Sound.thump(.18); [0, 160, 300].forEach((ms, i) => setTimeout(() => Sound.chime(PENTA[(i * 3 + 2) % 8], 0, .09), ms + 120)); return; }
    }
    // the sky: a breath of wind goes through the branches
    gust = 1.2; shake = 0; Sound.whoosh(.25);
  }
  function setDial(id, v) { const el = document.getElementById('dial-almond-' + id); if (el) { el.value = Math.round(v * 100); el.dispatchEvent(new Event('input')); } else { const D = art.dials.find(x => x.id === id); D.value = v; D.set(v); } }

  // ---- stories
  const Pose = (pos, to, fov) => View.pose(pos, to.clone().sub(pos), fov);
  const HOME = () => ({ pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 50 * DEG });
  // a blossom near a point of the canvas, for the stories and the ride to visit
  function blossomNear(u, v) { const want = at(u, v, 1.5); let best = BLOSSOMS[0], bd = 1e9; for (const b of BLOSSOMS) { const dd = b.p.distanceTo(want); if (dd < bd) { bd = dd; best = b; } } return best.p.clone(); }
  function limbNear(u, v) { const want = at(u, v, 1.3); let best = NODES[0], bd = 1e9; for (const n of NODES) { if (n.r < .025) continue; const dd = n.p.distanceTo(want); if (dd < bd) { bd = dd; best = n; } } return best.p.clone(); }
  const closeTo = (p, k, fov) => Pose(p.clone().lerp(EYE, k), p, fov);
  function stops() {
    const b1 = blossomNear(.62, .72), b2 = blossomNear(.3, .55), lb = limbNear(.45, .2);
    return [
      { kick: 'Saint-Rémy, February 1890', title: 'A painting for a baby',
        body: 'On 31 January 1890 his brother Theo and Theo\'s wife Jo had a son, and called him Vincent Willem, after his uncle. In the asylum at Saint-Rémy, Van Gogh began at once on a picture for the baby\'s room: big branches of white almond blossom against a blue sky.',
        pose: HOME() },
      { kick: 'The first to flower', title: 'New life', name: 'Blossom', at: b1.clone(),
        body: 'In Provence the almond is the first tree to flower, in February, on bare wood, while the rest of the orchard is still asleep. For a birth there was no better tree. Turn the spring dial: buds, the blossom as he painted it, petals falling, the first leaves.',
        pose: closeTo(b1, .78, 46) },
      { kick: 'Japan', title: 'Like a Japanese print', name: 'Japan', at: at(.2, .85, 1.6),
        body: 'The flat blue ground, the branches cut off by the edges, the view from close underneath: he had collected Japanese prints for years, and this is one of his most Japanese pictures. Hokusai\'s Great Wave hangs further along this wall.',
        pose: Pose(V3(-.3, 1.3, -.7), V3(-.1, 4, -1.3), 62) },
      { kick: 'Outlines', title: 'Drawn round in blue-black', name: 'Outlines', at: lb.clone().add(V3(0, .08, 0)),
        body: 'Every branch is drawn round with a dark line and then filled with colour, the way cloisonné enamel is made: the line holds the colours apart and keeps them flat and clear.',
        pose: closeTo(lb, .7, 44) },
      { kick: 'Thick white paint', title: 'Open, and still in bud', name: 'Buds', at: b2.clone(),
        body: 'The blossoms are thick dabs of white, touched with pink and green, some open and some still in bud. Point at a bud for a moment and it opens. Click a blossom to hear it.',
        pose: closeTo(b2, .8, 42) },
      { kick: 'A letter, April 1890', title: 'Patiently worked',
        body: 'He wrote to Theo that this canvas was perhaps the best and most patiently worked thing he had done, painted calmly and with a surer touch, and that the next day he had collapsed. He was ill for weeks afterwards and could not paint.',
        pose: HOME() },
      { kick: 'Over the piano', title: 'It stayed in the family', name: 'Family', at: V3(1.2, 3.2, -2),
        body: 'Theo and Jo hung it over the piano in their living room in Paris. The baby grew up to be an engineer, and much later he set up the foundation behind the Van Gogh Museum in Amsterdam, where the painting hangs now.',
        pose: Pose(V3(.9, 1.3, -.6), V3(1.2, 4, -2.2), 60) },
      { kick: 'Saint-Paul-de-Mausole', title: 'The orchards by the asylum', name: 'The Alpilles', at: V3(EYE.x + Math.sin(-100 * DEG) * 380, 40, EYE.z - Math.cos(-100 * DEG) * 380),
        body: 'Almond and olive orchards surrounded the asylum where he had lived since May 1889, with the grey-blue Alpilles beyond. Press Shake the tree.',
        pose: Pose(V3(-.3, 1.45, -1.05), V3(-.3, 1.45, -1.05).addScaledVector(dirOf(-100 * DEG, 9 * DEG), 300), 56) }
    ];
  }

  // ---- its ride: right up to the blossom, along the twigs, out through the top of the crown into the blue,
  // round the tree in its orchard, and back underneath
  const fm = {};
  function plan(key, marks) {
    fm.M = marks; const M = marks;
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const K = (t, p, q, o) => { const pa = Array.isArray(p) ? p : A3(p), qa = Array.isArray(q) ? q : A3(q), a = qa.length === 2 ? qa : aim(pa, qa); key(t, pa, a[0], a[1], o); };
    const b1 = blossomNear(.55, .62), b2 = blossomNear(.72, .82), under = V3(TRUNK.x - .55, 1.05, TRUNK.z + .35), crown = V3(TRUNK.x, 3.2, TRUNK.z);
    K(0, EYE, [0, PAINT.pitch], { fov: 50 });
    M.close = 1.2;
    K(1.6, b1.clone().lerp(EYE, .8), b1, { fov: 50 });
    K(3.0, b1.clone().lerp(b2, .5).lerp(EYE, .62), b2, { fov: 54 });
    // down under the crown, looking straight up as the tree throws its petals round
    M.round = 3.9;
    K(4.6, under, [0, 72 * DEG], { fov: 70 });
    K(7.2, under.clone().add(V3(.3, .05, .5)), [40 * DEG, 76 * DEG], { fov: 72 });
    M.home = 8.4;
    K(9.4, V3(TRUNK.x + .2, 1.25, TRUNK.z + 1.5), [-10 * DEG, 38 * DEG], { fov: 60 });
    K(11.0, V3(.15, 1.4, .8), [0, PAINT.pitch + 4 * DEG], { fov: 54 });
    K(12.6, EYE, [0, PAINT.pitch], { fov: 50 });
    K(13.4, EYE, [0, PAINT.pitch], { fov: 50 });
    const end = 13.4; fm.end = end;
    return { end, cues: [0, M.close, M.round, M.home], lines: [
      [.3, 1.4, 'Saint-Rémy, February 1890.'],
      [1.6, 3.6, 'Up close to the first blossom of the year,'],
      [3.8, 6.4, 'down under the branches as they let go,'],
      [6.6, 9.4, 'a sky full of petals,'],
      [10, end + 2.2, 'for a baby called Vincent.']] };
  }
  function frameFilm(T, v, m, once, alive) {
    filming = true;
    once('close', () => { if (!Music.playing) [72, 76, 79].forEach((n, i) => setTimeout(() => alive() && Sound.chime(n, 0, .14), i * 260)); });
    once('round', () => { swirl.t = 0; Sound.whoosh(.35); });
    once('home', () => { if (!Music.playing) [[67, 0], [72, 420], [76, 880], [79, 1300]].forEach(c => setTimeout(() => alive() && Sound.chime(c[0], 0, .15), c[1])); });
  }

  function clampIt(p) { p.x = clamp(p.x, -60, 60); p.z = clamp(p.z, -60, 60); }

  const art = {
    id: 'almond', title: 'Almond Blossom', by: 'Vincent van Gogh', life: 'Dutch, 1853–1890',
    meta: 'Saint-Rémy-de-Provence, February 1890', medium: 'Oil on canvas, 73.3 × 92.4 cm',
    paint: PAINT, fov: 56, near: .02, lean: [.08, .05], sky: Sky, scene, landH: (x, z) => ground(x, z), ceiling: 30, floor: .4,
    pace: h => clamp(h * .9, .5, 8),
    init(r) { renderer = r; Sky.init(r); build(); },
    get strokes() { return Sky.count + total; },
    update, look: look2,
    get quiet() { return .3; },
    clamp: clampIt,
    stops,
    hints: coarse
      ? ['Drag to look around. Pinch to move.', 'Hold your finger on a bud: it opens.', 'Tap a blossom, a branch or the sky.', 'Turn the spring dial.', 'Press Shake the tree.']
      : ['Drag to look around. Scroll to move, or use W A S D.', 'Point at a bud for a moment: it opens.', 'Click a blossom, a branch or the sky.', 'Turn the spring dial.', 'Press Shake the tree.'],
    dials: [
      { id: 'spring', label: 'The spring', value: .62, set(v) { springT = v; return v < .12 ? 'bare wood and buds' : v < .4 ? 'the first flowers' : v < .74 ? 'in full blossom' : v < .9 ? 'petals falling' : 'the first leaves'; } },
      { id: 'light', label: 'The light', value: .5, set(v) { hourT = v; return v < .15 ? 'first light' : v < .38 ? 'morning' : v < .62 ? 'noon, as he painted it' : v < .85 ? 'afternoon' : 'dusk'; } }
    ],
    extra: { get label() { return 'Shake the tree'; }, enabled: () => swirl.t > 5.4 && !Film.on,
      run() { swirl.t = 0; shake = 0; gust = 1; Sound.whoosh(.4); [0, 220, 470, 760, 1100].forEach((ms, i) => setTimeout(() => Sound.chime(PENTA[(i * 2 + 1) % 8], (i % 3 - 1) * .4, .12), ms)); } },
    click,
    score: { chords: [[43, 50, 55, 59, 62], [40, 47, 52, 55, 59], [36, 43, 48, 52, 55], [38, 45, 50, 54, 57]] },
    ride: 'Into the blossom',
    film: { plan, dark: [.04, .06, .08], frame: frameFilm, done() { filming = false; } }
  };
  ARTS.push(art);
  return art;
})();
