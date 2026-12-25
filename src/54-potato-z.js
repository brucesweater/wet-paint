  // ================================================================ what it does
  // ---- the night outside: dark green-blue, a few stars, a thin moon low over the fields
  const skyU = { uInk: U.uLitho };
  const Sky = createSky({
    rnd, U, uni: skyU, sun: V3(0, -1, 0), key: V3(0, 1, 0), lane: 1, len: [1.6, 3.2], wid: [.5, .9], noise: [3, 3, 1.4, 7], travel: 2.4, cycle: 22, count: Math.round(Q.sky * .55),
    light: `return .32 + .22*exp(-pow((phd - 6.)/9., 2.)) - .14*smoothstep(20., 80., phd);`,
    palette: `
uniform float uInk;
vec3 nightRamp(float v){ return ramp6(v, vec3(.04,.06,.075), vec3(.08,.12,.14), vec3(.13,.19,.21), vec3(.21,.28,.29), vec3(.33,.39,.37), vec3(.52,.55,.46)); }
float amountAt(vec3 d){ return 0.; }
float glowOf(float g, float t){ return g; }
vec3 inked(vec3 c){ float l = dot(c, vec3(.3, .59, .11)); return mix(c, mix(vec3(.07, .06, .055), vec3(.93, .90, .81), smoothstep(.06, .2, l)), smoothstep(.35, .65, uInk)); }
vec3 skyColor(float h, float jit, float light, float glow, float tint, float a, vec3 d){ return inked(mix(nightRamp(h*.5 + light*.7 - .1 + jit), vec3(.86, .84, .66), smoothstep(0., .15, glow*1.7 - h*.8))); }
vec3 skyAccent(vec3 c, float r, float glow, float a){ return r > .94 && glow < .08 ? mix(c, inked(vec3(.16, .22, .2)), .5) : c; }
vec3 skyUnder(float light, float glow, float tint, float a, vec3 d){ return inked(mix(nightRamp(light*.45 + .02), vec3(.8, .78, .6), smoothstep(.05, .7, glow)*.8)*.9); }` });
  const MOON = dirOf(-24 * DEG, 9 * DEG);
  U.uMoon.value.copy(MOON).setY(.35).normalize();
  Sky.cell(MOON, 3.2, 1, 2, { core: .26 });
  for (let i = 0; i < 26; i++) { const d = dirOf(rr(-180, 180) * DEG, rr(14, 80) * DEG); Sky.cell(d, rr(1, 1.8), rnd() < .5 ? 1 : -1, rnd() < .4 ? 1 : 0, { core: .13 }); }

  // ---- building it
  const scene = new THREE.Scene();
  let total = 0;
  function build() {
    const baseIn = new Base(), baseOut = new Base(), S = new Strokes(Math.round(150000 * Q.land + 20000)), P = new Strokes(60000), O = new Strokes(Math.round(100000 * Q.land + 10000));
    table(S, baseIn); lamp(S); room(S, baseIn);
    FOLK.forEach(p => person(P, p));
    outside(O, baseOut);
    for (const [b, w] of [[baseIn, 1], [baseOut, 0]]) { const m = new THREE.Mesh(b.geo(), baseMat(w)); m.frustumCulled = false; scene.add(m); }
    scene.add(a2c(new THREE.Mesh(S.geo(), paintMat())));
    scene.add(a2c(new THREE.Mesh(P.geo(), paintMat())));
    scene.add(a2c(new THREE.Mesh(O.geo(), paintMat())));
    const gl = new THREE.Mesh(lampGlow(), glowMat()); gl.frustumCulled = false; gl.renderOrder = 5; scene.add(gl);
    total = S.n + P.n + O.n;
  }

  // ---- state
  let local = 0, lampI = .9, lampT = .9, meal = .15, mealT = .15, litho = 0, lithoT = 0, pour = 0, pourT = 0, pourUntil = 0, flare = 0, me = -1, lastTick = 0, filming = false;
  const swing = { x: 0, z: 0, vx: 0, vz: 0 }, look = FOLK.map(() => ({ until: -1, yaw: 0, pitch: 0 }));
  const tmp = V3(0, 0, 0), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), rest = LAMP0.clone().sub(HOOK);
  const mouthOf = p => p.head.clone().addScaledVector(p.fwd, .09).add(V3(0, -.07, 0));
  const wave = (t, period, phase, duty) => { const x = ((t / period + phase) % 1 + 1) % 1; return x < duty ? Math.sin(Math.PI * x / duty) : 0; };
  function update(dt, time, focus) {
    if (me < 0) me = ARTS.indexOf(art);
    local += dt; U.uTime.value = local;
    lampI += (lampT - lampI) * (1 - Math.exp(-dt * 2.5));
    flare = Math.max(0, flare - dt * 1.5);
    U.uLampI.value = lampI; U.uFlick.value = .05 * Math.sin(local * 7.3) * Math.sin(local * 2.1) + .04 * Math.sin(local * 13.1) + flare * .5 * Math.sin(local * 30);
    meal += (mealT - meal) * (1 - Math.exp(-dt * 1.4)); U.uMeal.value = meal;
    litho += (lithoT - litho) * (1 - Math.exp(-dt * 1.6)); if (Math.abs(litho - lithoT) < 1e-3) litho = lithoT; U.uLitho.value = smooth(0, 1, litho);
    // the lamp hangs a metre on its chain and swings with a period of about two seconds
    const w2 = 9.81 / (HOOK.y - LAMP0.y);
    swing.vx += (-w2 * swing.x - swing.vx * .5) * dt; swing.vz += (-w2 * swing.z - swing.vz * .5) * dt; swing.x += swing.vx * dt; swing.z += swing.vz * dt;
    M4.makeTranslation(HOOK.x, HOOK.y, HOOK.z).multiply(M5.makeRotationX(swing.x)).multiply(M5.makeRotationZ(swing.z)).multiply(M5.makeTranslation(-HOOK.x, -HOOK.y, -HOOK.z));
    U.uLampM.value.copy(M4); U.uLampP.value.copy(LAMP0).applyMatrix4(M4);
    // the clock
    U.uPend.value = .2 * Math.sin(local * Math.PI);
    if (focus && !filming && Math.floor(local) !== lastTick) { lastTick = Math.floor(local); const cam = View.frames[me].cam.position; if (cam.distanceTo(CLOCK) < 7) Sound.tick(.05, -.5, lastTick % 2 === 0); }
    // the meal: he reaches for the dish, she lifts a potato, the old man drinks, the mother pours
    const going = 1 - smooth(.8, 1, meal);
    const A = U.uArm.value, B = U.uArm2.value, Hd = U.uHead.value;
    const reach = (i, target, k) => { const p = FOLK[i], d = target.clone().sub(p.hand).multiplyScalar(k); A.set([d.x, d.y, d.z, 0], i * 4); };
    reach(0, DISH.clone().add(V3(.02, .05, 0)), .75 * wave(local, 6.5, .1, .55) * going);
    reach(1, mouthOf(FOLK[1]), .7 * wave(local, 7.3, .5, .45) * going);
    reach(2, mouthOf(FOLK[2]), .85 * wave(local, 9.1, .2, .4));
    if (local > pourUntil) { pourT = 0; if (meal < .85 && wave(local, 11, .3, .3) > .2) pourT = 1; } else pourT = 1;
    pour += (pourT - pour) * (1 - Math.exp(-dt * 3)); U.uPour.value = pour;
    A.set([0, -.035 * pour, .02 * pour, 0], 3 * 4);
    B.set([0, .02 * Math.sin(local * .5), 0, 0], 0);
    // heads: small turns as they talk; whoever you click looks round at you for a few seconds
    const cam = View.frames[me].cam.position;
    FOLK.forEach((p, i) => {
      const L = look[i];
      let yaw = .12 * Math.sin(local * .3 + i * 2) + (i === 0 ? .25 * wave(local, 13, .6, .4) : 0), pitch = 0;
      if (local < L.until) {
        const c = litho > .5 ? V3(-cam.x, cam.y, cam.z) : cam, want = Math.atan2(c.x - p.head.x, c.z - p.head.z);
        yaw = clamp(wrapPi(want - p.fy), -1.75, 1.75) * smooth(L.until - 4.6, L.until - 4.1, local) * (1 - smooth(L.until - .6, L.until, local));
      }
      L.yaw += (yaw - L.yaw) * (1 - Math.exp(-dt * 4));
      Hd.set([L.yaw, pitch, 0, 0], i * 4);
    });
    Sky.st.wind = .3;
    Sky.update(dt, time);
  }

  // ---- how it answers a visitor
  function click(o, d) {
    if (litho > .5) { o = o.clone(); d = d.clone(); o.x = -o.x; d.x = -d.x; }
    // a person: they look round at you
    let best = -1, bd = .2;
    FOLK.forEach((p, i) => { const dd = nearSeg(o, d, p.head, p.head.clone().add(V3(0, -.55, 0))); if (dd < bd) { bd = dd; best = i; } });
    if (best >= 0) { look[best].until = local + 5; Sound.chime([57, 60, 64, 62, 69][best], clamp(d.x * 2, -1, 1), .14); return; }
    // the lamp: it swings, and the light swings with it
    const lp = U.uLampP.value;
    if (nearSeg(o, d, lp.clone().add(V3(0, -.1, 0)), lp.clone().add(V3(0, .22, 0))) < .26) { const side = V3(-d.z, 0, d.x).normalize(); swing.vx += side.z * .9; swing.vz -= side.x * .9; flare = 1; Sound.chime(52, 0, .14); return; }
    // the clock strikes
    if (nearSeg(o, d, CLOCK.clone().add(V3(0, -.45, 0)), CLOCK.clone().add(V3(0, .12, 0))) < .16) { for (let k = 0; k < 9; k++) setTimeout(() => Sound.chime(48, -.5, .16), k * 900); return; }
    // the dish: somebody takes a potato
    if (d.y < 0) {
      const t = (TABLE.h - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t;
      if (Math.hypot(x - DISH.x, z - DISH.z) < .26) { mealT = Math.min(1, mealT + 1 / 16); const el = document.getElementById('dial-potato-meal'); if (el) { el.value = Math.round(mealT * 100); el.dispatchEvent(new Event('input')); } Sound.plip(0, .2); return; }
      if (Math.hypot(x - CUPS[2].x, z - CUPS[2].z) < .2) { pourUntil = local + 3.5; [0, 160, 300, 450, 620].forEach(ms => setTimeout(() => Sound.plip(.4, .1), ms)); return; }
    }
    // outside: the stars ring
    const s = Sky.starAt(d); if (s && !inRoom(o)) { Sky.ring(s); return; }
  }

  // ---- stories
  const P = (pos, to, fov) => View.pose(pos, to.clone().sub(pos), fov);
  function stops() {
    const [man, wife, old, mother, girl] = FOLK;
    return [
      { kick: 'Nuenen, spring 1885', title: 'The best thing he did',
        body: 'He painted this between mid-April and early May 1885, in Nuenen, the village in Brabant where his parents lived, after a winter of studies of the people there. It was his first large painting of figures. Two years later, in Paris, he told his sister Wil that it was still, after all, the best thing he had done.',
        pose: { pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 46 * DEG } },
      { kick: 'On the dish', title: 'The hands that dug them', name: 'Hands', at: DISH.clone().add(V3(0, .25, 0)),
        body: 'He wrote to Theo that he wanted people to feel these folk had dug the earth with the very hands they were putting in the dish: that the picture should speak of manual labour, and of food honestly earned. A peasant painting, he said, may smell of bacon, smoke and potato steam. It must never be perfumed.',
        pose: P(V3(-.25, 1.25, -.95), DISH.clone().add(V3(-.05, .1, 0)), 44) },
      { kick: 'Their faces', title: 'The colour of a dusty potato', name: 'Faces', at: old.head.clone().add(V3(0, .25, 0)),
        body: 'All that winter he painted heads of the villagers, one after another. Here he made the faces coarse and bony on purpose: anyone who would rather see sweet, pretty peasants could go ahead, he said. He wrote that he painted them roughly the colour of a really dusty potato, unpeeled of course.',
        pose: P(V3(.05, 1.3, -1.6), V3(.45, 1.22, -2.95), 40) },
      { kick: 'Over the table', title: 'One little lamp', name: 'The lamp', get at() { return U.uLampP.value.clone().add(V3(0, .3, 0)); },
        body: 'Everything in the room is lit by that one small oil lamp: the faces, the hands, the steam, the post by the window. Turn it down and the room goes back to the dark it was painted out of. Click it, and watch the shadows swing.',
        pose: P(V3(.7, 1.45, -1.0), LAMP0.clone(), 50) },
      { kick: 'With her back to us', title: 'The girl in the middle', name: 'The girl', at: girl.head.clone().add(V3(0, .25, 0)),
        body: 'Before him the Hague School painter Jozef Israëls, whom Van Gogh admired, had painted a peasant family at table with a figure seated in the middle with her back to us. Here she makes a dark shape against the lamp, and she is the only one whose face we never see. Click her.',
        pose: P(V3(-.35, 1.2, -.55), girl.head.clone().add(V3(0, -.15, -.4)), 46) },
      { kick: 'Before the painting', title: 'Printed the other way round',
        body: 'He drew the scene as a lithograph first, from memory, in a single day. Drawn straight onto the stone, it printed in reverse, so in the print everyone sits on the other side. His friend Anthon van Rappard condemned the work so harshly that their friendship broke over it. Press See the lithograph.',
        pose: { pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 46 * DEG } },
      { kick: 'Out of the door', title: 'The old tower in the fields', name: 'Old tower', at: TOWER.clone().add(V3(0, 32, 0)),
        body: 'Across the fields stood Nuenen’s old church tower, with the peasants’ graves round its foot. He drew and painted it again and again. His father, the village’s pastor, had died suddenly that March and was buried there.',
        pose: P(V3(7, 1.7, -7), TOWER.clone().add(V3(0, 12, 0)), 36) },
      { kick: 'Amsterdam, 1991', title: 'Thirty-five minutes',
        body: 'On 14 April 1991 thieves took twenty paintings from the Van Gogh Museum, this one among them. Their getaway car had a flat tyre, they ran, and thirty-five minutes after the robbery the paintings were found. It still hangs there.',
        pose: P(V3(1.6, 1.7, .6), V3(-.3, 1.0, -2.5), 58) }
    ];
  }

  // ---- its ride: across the table to the steaming dish, up with the steam past the lamp, out through the thatch
  // into the night over Nuenen; then down again, backwards, through the roof to where he stood.
  const fm = {};
  function plan(key, marks) {
    fm.M = marks; const M = marks;
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const K = (t, p, q, o) => { const a = q.length === 2 ? q : aim(p, q); key(t, Array.isArray(p) ? p : A3(p), a[0], a[1], o); };
    const D = A3(DISH), L0 = A3(LAMP0), T0 = A3(TOWER);
    K(0, A3(EYE), [0, PAINT.pitch], { fov: 46 });
    K(1.1, [D[0] - .12, 1.12, D[2] + .8], [D[0], D[1], D[2]], { fov: 52 });
    M.dish = 1.6;
    K(2.2, [D[0] - .03, D[1] + .28, D[2] + .2], [D[0], D[1], D[2] - .02], { fov: 66 });
    // up with the steam, eye to eye with the flame
    K(3.0, [D[0] + .02, 1.15, D[2] + .18], L0, { fov: 62 });
    M.lamp = 3.4;
    K(3.9, [L0[0] + .24, L0[1] + .03, L0[2] + .26], L0, { fov: 58 });
    // along under the beams to the little window, and out through it
    const Wc = [(WIN.x0 + WIN.x1) / 2, 1.58, ROOM.z0];
    K(4.8, [L0[0] + .25, 2.12, L0[2] - .45], Wc, { fov: 60 });
    K(5.7, [Wc[0], 1.6, ROOM.z0 + .45], [0, -2 * DEG], { fov: 60 });
    M.out = 6.0;
    K(6.4, [Wc[0], 1.58, HOUSE.z0 - .6], [0, -2 * DEG], { fov: 60 });
    const [tz] = aim([Wc[0], 6, -20], [T0[0], 12, T0[2]]);
    K(7.5, [.6, 4.2, -12], [tz * .6, -5 * DEG], { fov: 56 });
    M.night = 7.6;
    K(8.9, [-.4, 7.8, -28], [tz, -3 * DEG], { fov: 44 });
    // and pulled back, backwards, in through the window to the table
    M.home = 9.2;
    K(10.2, [.4, 4.2, -14], [tz * .4, -6 * DEG], { fov: 52 });
    K(11.1, [Wc[0], 1.6, HOUSE.z0 - .8], [0, -2 * DEG], { fov: 56 });
    K(11.7, [Wc[0], 1.6, ROOM.z0 + .5], [0, -3 * DEG], { fov: 54 });
    K(12.6, [.2, 1.4, -1.2], [0, PAINT.pitch], { fov: 50 });
    K(13.3, A3(EYE), [0, PAINT.pitch], { fov: 46 });
    K(13.9, A3(EYE), [0, PAINT.pitch], { fov: 46 });
    const end = 13.9; fm.end = end;
    return { end, cues: [0, M.dish, M.out, M.home], lines: [
      [.3, 1.6, 'Nuenen, 1885. Supper by lamplight.'],
      [1.8, M.lamp - .2, 'Potatoes, from the earth they dug with these hands,'],
      [M.lamp, M.out - .1, 'up with the steam, past the one little lamp,'],
      [M.out + .2, M.home - .2, 'out over the fields under the night,'],
      [M.home + .2, end + 2.2, 'and back in to the table, where they are still eating.']] };
  }
  function frame(T, v, m, once, alive) {
    filming = true;
    once('dish', () => Sound.plip(0, .2));
    once('lamp', () => { flare = 1; Sound.chime(52, 0, .16); });
    once('out', () => Sound.whoosh(.4));
    once('night', () => !Music.playing && [64, 67, 71].forEach((n, i) => setTimeout(() => alive() && Sound.chime(n, -.3 + i * .3, .16), i * 300)));
    once('home', () => { Sound.whoosh(.3); if (!Music.playing) [[57, 0], [60, 420], [64, 900]].forEach(c => setTimeout(() => alive() && Sound.chime(c[0], 0, .18), c[1])); });
  }

  // ---- walls are walls: in and out only by the door
  const last = EYE.clone();
  const inRoomXZ = p => p.x > ROOM.x0 + .15 && p.x < ROOM.x1 - .15 && p.z > ROOM.z0 + .15 && p.z < ROOM.z1 - .15;
  const inHouse = p => p.x > HOUSE.x0 - .15 && p.x < HOUSE.x1 + .15 && p.z > HOUSE.z0 - .15 && p.z < HOUSE.z1 + .15 && p.y < roofY(p.x) + .3;
  const doorway = p => p.x > DOOR.x0 + .1 && p.x < DOOR.x1 - .1 && p.z > ROOM.z1 - .4 && p.z < HOUSE.z1 + .4 && p.y < DOOR.h - .05;
  function clampIt(p) {
    if (inRoomXZ(p)) p.y = Math.min(p.y, ROOM.h - .2);
    else if (inHouse(p) && !doorway(p)) p.copy(last);
    const r = Math.hypot(p.x, p.z); if (r > 420) { p.x *= 420 / r; p.z *= 420 / r; }
    last.copy(p);
  }

  const art = {
    id: 'potato', title: 'The Potato Eaters', by: 'Vincent van Gogh', life: 'Dutch, 1853–1890',
    meta: 'Nuenen, April–May 1885', medium: 'Oil on canvas, 82 × 114 cm',
    paint: PAINT, fov: 46, near: .02, lean: [.1, .05], sky: Sky, scene, landH, ceiling: 60, floor: .25,
    pace: h => clamp(h * 1.3, .9, 25),
    init(renderer) { Sky.init(renderer); build(); },
    get strokes() { return Sky.count + total; },
    update,
    get quiet() { return .35; },
    clamp: clampIt,
    stops,
    hints: coarse
      ? ['Drag to look around. Pinch to walk.', 'Tap someone at the table, the lamp, the dish, or the clock.', 'Turn the lamp down, or up.', 'The door is open behind you.']
      : ['Drag to look around. Scroll to walk, or use W A S D.', 'Click someone at the table: they look round at you.', 'Click the lamp, the dish, the cups, or the clock.', 'Turn the lamp down, or up.', 'The door is open behind you.'],
    dials: [
      { id: 'lamp', label: 'The lamp', value: .6, set(v) { lampT = .12 + v * 1.3; return v < .12 ? 'turned down' : v < .45 ? 'low' : v < .75 ? 'as he painted it' : 'turned up'; } },
      { id: 'meal', label: 'The meal', value: .15, set(v) { mealT = v; return v < .1 ? 'just served' : v < .55 ? 'eating' : v < .9 ? 'second helpings' : 'all gone'; } }
    ],
    extra: { get label() { return lithoT ? 'Back to the painting' : 'See the lithograph'; }, enabled: () => true, run() { lithoT = lithoT ? 0 : 1; Sound.whoosh(.25); } },
    click,
    score: { chords: [[38, 45, 53, 57, 62], [36, 43, 51, 55, 60], [41, 48, 56, 60, 63], [34, 41, 50, 53, 58]] },
    ride: 'Rise with the steam',
    film: { plan, dark: [.02, .02, .015], frame, done() { filming = false; } }
  };
  ARTS.push(art);
  return art;
})();
