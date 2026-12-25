  // ================================================================ what it does
  // ---- the sky: heavy strokes, darkest at the top, cobalt toward the crest, two pale clouds caught in the current
  const skyU = { uStorm: { value: .3 }, uFlashS: { value: 0 } };
  const Sky = createSky({
    rnd, U, uni: skyU, sun: V3(0, -1, 0), key: V3(0, 1, 0), lane: .8, len: [2.3, 4.6], wid: [.6, 1.05], noise: [5.4, 3.1, 2.4, 8.4], travel: 3.1, cycle: 10, count: Math.round(Q.sky * .85),
    light: 'return .5 + .08*sin(d.x*3. + d.z*2.);',
    palette: `
uniform float uStorm, uFlashS;
vec3 stormRamp(float v){ return ramp6(v, vec3(.03,.05,.11), vec3(.05,.10,.25), vec3(.09,.19,.45), vec3(.15,.30,.63), vec3(.24,.41,.73), vec3(.35,.51,.79)); }
float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7))))*43758.55); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
// the clouds: ragged pale masses, wider than they are tall
float cloudAt(vec3 d){ float k = 0., el = degrees(asin(clamp(d.y, -1., 1.))), az = degrees(atan(d.x, -d.z)); vec2 q;
  q = vec2((az - (${(CLOUDS[0].az / DEG).toFixed(3)}))*.8, (el - (${(CLOUDS[0].el / DEG).toFixed(3)}))*1.45)/${CLOUDS[0].R.toFixed(2)}; k = max(k, 1. - smoothstep(.5, 1.05, length(q) + .42*(cn(q*1.7 + 0.0) - .5) + .18*(cn(q*4.3) - .5)));
  q = vec2((az - (${(CLOUDS[1].az / DEG).toFixed(3)}))*.8, (el - (${(CLOUDS[1].el / DEG).toFixed(3)}))*1.45)/${CLOUDS[1].R.toFixed(2)}; k = max(k, 1. - smoothstep(.5, 1.05, length(q) + .42*(cn(q*1.7 + 3.1) - .5) + .18*(cn(q*4.3) - .5)));
  return k; }
float amountAt(vec3 d){ return cloudAt(d); }
float glowOf(float g, float t){ return g; }
vec3 skyColor(float h, float jit, float light, float glow, float tint, float cl, vec3 d){
  float el = degrees(asin(clamp(d.y, -1., 1.)));
  vec3 c = stormRamp((1. - smoothstep(3., 17., el))*.74 + .1 + (h - .5)*.42 + jit);
  c = mix(c, vec3(.06, .17, .16), step(.8, h)*smoothstep(10., 16., el)*.7);           // green-black in the dark band at the top
  c = mix(c, mix(vec3(.55, .74, .84), vec3(.86, .93, .90), h), smoothstep(.2, .7, cl + (h - .5)*.5));
  return c*(1. - uStorm*.32) + uFlashS*vec3(.55, .6, .75)*(.35 + .65*cl);
}
vec3 skyAccent(vec3 c, float r, float glow, float cl){ return r > .94 ? mix(c, vec3(.02, .03, .07), .65) : c; }
vec3 skyUnder(float light, float glow, float tint, float cl, vec3 d){ float el = degrees(asin(clamp(d.y, -1., 1.)));
  return mix(stormRamp((1. - smoothstep(3., 17., el))*.7 + .1), vec3(.7, .84, .88), cl*.8)*(1. - uStorm*.32) + uFlashS*vec3(.4); }` });
  // the current turns round the clouds, and the wind tears little eddies in the rest
  CLOUDS.forEach((c, i) => Sky.cell(c.dir, c.R * 1.6, i ? -1 : 1, -1, { slope: .12, k: .3, kT: .3, light: .06 }));
  for (let i = 0; i < 9; i++) { const d = dirOf(rr(-170, 170) * DEG, rr(6, 40) * DEG); Sky.cell(d, rr(7, 13), rnd() < .5 ? 1 : -1, -1, { slope: rr(.1, .22), k: .6, kT: .6 }); }
  Sky.cell(dirOf(.4, 89 * DEG), 15, 1, -1, { slope: .9, inflow: .08, light: .06 });

  // ---- a bolt of lightning: a jagged white stroke down the sky, for a fraction of a second
  const boltGeo = new THREE.BufferGeometry(), BN = 14, boltPos = new Float32Array((BN + 1) * 2 * 3);
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3).setUsage(THREE.DynamicDrawUsage));
  { const ix = []; for (let i = 0; i < BN; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } boltGeo.setIndex(ix); }
  const boltU = { uA: { value: 0 } };
  const bolt = new THREE.Mesh(boltGeo, shader({ transparent: true, depthTest: false, side: THREE.DoubleSide, uniforms: boltU,
    vertexShader: HEAD + 'in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: HEAD + 'uniform float uA; out vec4 o; void main(){ o = vec4(vec3(1., .99, .9), uA); }' }));
  bolt.frustumCulled = false; bolt.renderOrder = 4; Sky.root.add(bolt);
  function shapeBolt(az) {
    let a = az, e = rr(11, 15) * DEG; const w = .5;
    for (let i = 0; i <= BN; i++) {
      const d = dirOf(a, e), side = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(w * (1 - i / BN * .6));
      boltPos.set([d.x * 90 - side.x, d.y * 90, d.z * 90 - side.z, d.x * 90 + side.x, d.y * 90, d.z * 90 + side.z], i * 6);
      a += rr(-1.4, 1.4) * DEG; e -= (e + .5 * DEG) / (BN - i + 1) * rr(.7, 1.3);
    }
    boltGeo.attributes.position.needsUpdate = true;
  }

  // ---- the crows
  const NCROW = 160, cA = new Float32Array(NCROW * 4), cD = new Float32Array(NCROW * 4), crowGeo = quadGeo();
  crowGeo.setAttribute('aC', inst(cA, 4).setUsage(THREE.DynamicDrawUsage)); crowGeo.setAttribute('aD', inst(cD, 4).setUsage(THREE.DynamicDrawUsage));
  const crows = [];
  for (let i = 0; i < NCROW; i++) {
    // most wheel over the field ahead and to the right, as he put them; a few skim low over the wheat
    const low = rnd() < .3, home = V3(rr(-26, 50), low ? rr(3, 6) : rr(6, 17), rr(-82, -22));
    home.y += landH(home.x, home.z);
    crows.push({ home, p: home.clone().add(V3(rr(-6, 6), rr(-2, 2), rr(-6, 6))), v: V3(rr(-3, 3), 0, rr(-3, 3)), R: rr(5, 17), w: (rnd() < .5 ? 1 : -1) * rr(.16, .4), ph: rnd() * TAU, size: rr(.78, 1.02), seed: rnd(), flee: V3(0, 0, 0) });
  }
  let crowN = 40, follow = 0, lastCaw = 0;
  const tgt = V3(0, 0, 0), acc = V3(0, 0, 0), drift = V3(0, 0, 0), fwd = V3(0, 0, 0), right = V3(0, 0, 0);
  function flyCrows(dt, t) {
    drift.set(Math.sin(t * .05) * 8, Math.sin(t * .07) * 1.5, Math.cos(t * .04) * 6);
    if (follow > 0) { const v = View.v; fwd.copy(dirOf(v.az, v.el)); right.set(Math.cos(v.az), 0, Math.sin(v.az)); }
    for (let i = 0; i < crowN; i++) {
      const c = crows[i], a = c.ph + t * c.w * (1 + storm * .9);
      tgt.set(c.home.x + Math.cos(a) * c.R + drift.x, c.home.y + Math.sin(a * 1.7 + c.seed * 9) * 1.6 + drift.y, c.home.z + Math.sin(a) * c.R * .6 + drift.z);
      if (follow > 0) {
        // during the ride they fly with you, a loose crowd ahead and to the sides
        const k = i % 24, row = Math.floor(k / 6);
        tgt.lerp(V3(0, 0, 0).copy(View.v.pos).addScaledVector(fwd, 16 + row * 5 + c.seed * 8).addScaledVector(right, ((k % 6) - 2.5) * 3.2 + Math.sin(t * 1.3 + i) * .8).add(V3(0, 1.5 + Math.sin(t + i) * 1.4 + (c.seed - .5) * 3, 0)), follow);
      }
      acc.subVectors(tgt, c.p).multiplyScalar(1.3).add(c.flee);
      // and none comes closer than a few metres to you
      const away = c.p.distanceTo(View.v.pos);
      if (away < 9) { const k = (9 - away) / 9; acc.addScaledVector(V3(0, 0, 0).subVectors(c.p, View.v.pos).normalize(), 60 * k); }
      c.v.addScaledVector(acc, dt);
      const sp = c.v.length(), top = 12 + 8 * storm + c.flee.length() * 1.5 + follow * 14;
      if (sp > top) c.v.multiplyScalar(top / sp); else if (sp < 3.5) c.v.multiplyScalar(3.5 / Math.max(sp, .01));
      c.p.addScaledVector(c.v, dt);
      c.flee.multiplyScalar(Math.exp(-dt * 1.4));
      const floor = landH(c.p.x, c.p.z) + 1.7; if (c.p.y < floor) { c.p.y = floor; c.v.y = Math.abs(c.v.y); }
      cA.set([c.p.x, c.p.y, c.p.z, c.seed], i * 4);
      const vl = c.v.length() || 1; cD.set([c.v.x / vl, c.v.y / vl, c.v.z / vl, 1.9 * c.size], i * 4);
    }
    crowGeo.instanceCount = crowN;
    crowGeo.attributes.aC.needsUpdate = crowGeo.attributes.aD.needsUpdate = true;
  }
  // startle the crows near a point: they burst away and up, and some of them call
  function scare(p, radius, power) {
    let called = 0;
    for (let i = 0; i < crowN; i++) {
      const c = crows[i], d = c.p.distanceTo(p);
      if (d > radius) continue;
      const k = (1 - d / radius) * power;
      c.flee.add(V3(0, 0, 0).subVectors(c.p, p).normalize().multiplyScalar(k * 14)).add(V3(0, k * 9, 0));
      if (called < 3 && clock - lastCaw > .25 && rnd() < .5) { called++; setTimeout(() => Sound.caw(clamp((c.p.x - View.v.pos.x) / 30, -1, 1), .14 + .1 * rnd(), 1 + (rnd() * 2 | 0)), 80 + rnd() * 400); }
    }
    if (called) lastCaw = clock;
  }

  // ---- building it
  const scene = new THREE.Scene();
  let total = 0, rainGeo = null;
  function build() {
    const ground = new THREE.Mesh(earthGeo(), earthMat()); ground.frustumCulled = false; scene.add(ground);
    const S = new StrokesBase(Math.round(150000 * Q.land) + Math.round(52000 * Q.land) + Math.round(30000 * Q.land) + Math.round(40000 * Q.land) + 1000, rnd);
    sow(S, Math.round(150000 * Q.land));
    paths(S, Math.round(52000 * Q.land));
    beyond(S, Math.round(30000 * Q.land));
    sowAlong(S, Math.round(40000 * Q.land));
    scene.add(a2c(S.mesh(fieldMat())));
    total = S.n;
    const cm = new THREE.Mesh(crowGeo, crowMat()); cm.frustumCulled = false; cm.renderOrder = 4; scene.add(cm);
    const NR = coarse ? 900 : 1600, rr4 = new Float32Array(NR * 4); for (let i = 0; i < NR; i++) rr4.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    rainGeo = quadGeo(); rainGeo.setAttribute('aRnd', inst(rr4, 4)); rainGeo.instanceCount = NR;
    const rm = new THREE.Mesh(rainGeo, rainMat()); rm.frustumCulled = false; rm.renderOrder = 6; scene.add(rm);
  }

  // ---- state
  let me = -1, clock = 0, storm = .3, stormT = .3, crowsT = .3, flash = { t: 9, next: 6 }, filming = false;
  const walk = { on: false, at: false, s: 0, step: 0 };
  function lightning(az) {
    flash.t = 0; shapeBolt(az === undefined ? rr(-60, 60) * DEG : az);
    const far = rnd() < .5;
    setTimeout(() => Sound.thunder(.35 + .25 * storm, far), (far ? 1800 : 700) + rnd() * 900);
    scare(View.v.pos.clone().add(V3(0, 10, -50)), 90, .6);
  }
  function flashAt(t) { return t < .06 ? 1 : t < .12 ? .25 : t < .2 ? .85 : .85 * Math.exp(-(t - .2) * 7); }
  function update(dt, time, focus) {
    if (me < 0) me = ARTS.indexOf(art);
    clock += dt; U.uTime.value = clock;
    storm += (stormT - storm) * (1 - Math.exp(-dt * 1.2));
    U.uWind.value = skyU.uStorm.value = storm; U.uRain.value = smooth(.5, .85, storm);
    crowN = Math.round(lerp(5, NCROW, Math.pow(crowsT, 1.4)));
    // the storm brings its own lightning
    if (storm > .72 && !filming) { flash.next -= dt; if (flash.next < 0) { flash.next = rr(4, 11) * (1.6 - storm); lightning(); } }
    flash.t += dt; const fl = flash.t < 2 ? flashAt(flash.t) : 0;
    U.uFlash.value = fl * .8; skyU.uFlashS.value = fl; boltU.uA.value = flash.t < .3 ? fl : 0;
    const R = U.uRing.value; if (R.w >= 0) { R.w += dt; if (R.w > 8) R.w = -1; }
    flyCrows(dt, clock);
    // walking the middle path
    if (walk.on) {
      walk.s += dt * 2;
      const q = pointOn(MID, Math.min(walk.s, MID.len - .4)), t = View.t;
      t.pos.set(q.x, landH(q.x, q.z) + 1.6 + .035 * Math.sin(walk.s * 5.6), q.z);
      t.az = Math.atan2(q.tx, -q.tz); t.el = -7 * DEG;
      if (Math.floor(walk.s / .75) !== walk.step) { walk.step = Math.floor(walk.s / .75); Sound.tick(.05, (walk.step % 2) * .3 - .15); }
      if (walk.s >= MID.len - .4) { walk.on = false; walk.at = true; t.az = Math.atan2(q.tx, -q.tz) - .5; t.el = -2 * DEG; scare(PATH_END.clone().add(V3(0, 4, -12)), 40, .8); }
    }
    Sky.st.wind = .55 + storm * 1.9;
    Sky.update(dt, time);
  }

  // ---- how it answers a visitor
  const nearestCrow = (o, d) => { let best = -1, bd = 1e9; for (let i = 0; i < crowN; i++) { const p = crows[i].p, s = Math.max(0, p.clone().sub(o).dot(d)); const dd = o.clone().addScaledVector(d, s).distanceTo(p); if (dd < bd && dd < 1.4 + s * .03) { bd = dd; best = i; } } return best; };
  function look(o, d) {
    // the crows shy away from your cursor
    const i = nearestCrow(o, d);
    if (i >= 0) { const c = crows[i]; c.flee.add(V3(0, 0, 0).subVectors(c.p, o).normalize().multiplyScalar(4)).add(V3(0, 3, 0)); }
  }
  function click(o, d) {
    const ci = nearestCrow(o, d);
    if (ci >= 0) { scare(crows[ci].p, 22, 1); Sound.caw(clamp(d.x * 2, -1, 1), .26, 3); return; }
    // the wheat: a ring of wind goes out through it from where you touched
    for (let s = .5; s < 400; s *= 1.03) {
      const p = o.clone().addScaledVector(d, s);
      if (p.y < landH(p.x, p.z) + .9) { U.uRing.value.set(p.x, 0, p.z, 0); Sound.whoosh(.22); scare(p, 25, .7); return; }
      if (p.y > 300) break;
    }
    // the sky: with a storm up, lightning; otherwise the clouds turn
    if (d.y > 0) {
      if (storm > .45) lightning(Math.atan2(d.x, -d.z));
      else { Sky.whirl(d, rnd() < .5 ? 7 : -7, 6); Sound.whoosh(.2); }
    }
  }
  function setDial(id, v) { const el = document.getElementById('dial-wheat-' + id); if (el) { el.value = Math.round(v * 100); el.dispatchEvent(new Event('input')); } else { const D = art.dials.find(x => x.id === id); D.value = v; D.set(v); } }

  // ---- stories
  const Pose = (pos, to, fov) => View.pose(pos, to.clone().sub(pos), fov);
  const HOME = () => ({ pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 40 * DEG });
  function stops() {
    return [
      { kick: 'Auvers-sur-Oise, July 1890', title: 'Wheatfield with Crows',
        body: 'In May 1890 Van Gogh left the asylum at Saint-Rémy and came to Auvers, a village north of Paris. In about seventy days there he painted more than seventy pictures. This is one of a set of wide canvases of the wheat fields on the plateau above the village, painted in the middle of July.',
        pose: HOME() },
      { kick: 'A letter, July 1890', title: 'Under troubled skies', name: 'The sky', sky: CLOUDS[0].dir,
        body: 'He wrote to his brother Theo and Theo\'s wife Jo that these were "vast fields of wheat under troubled skies", and that he had not needed to go out of his way to express sadness and extreme loneliness. In the same letter he hoped they would also show what he found healthy and strengthening in the countryside. Turn the storm dial.',
        pose: Pose(V3(0, 3.4, 2), V3(6, 6, -100), 48) },
      { kick: 'The middle path', title: 'A road that stops', name: 'The path', at: PATH_END.clone().setY(landH(PATH_END.x, PATH_END.z) + 1.4),
        body: 'Three paths meet where you are standing. The ones to the left and right run out of the picture. The red one in the middle goes into the wheat, turns, and simply stops. People have read a great deal into that. He never explained it. Press Walk the path to follow it to its end.',
        pose: Pose(V3(1.3, 1.75, -9), PATH_END.clone().setY(.4), 46) },
      { kick: 'The crows', title: 'Coming or going?', name: 'Crows', at: V3(16, 15, -60),
        body: 'Each crow is two quick strokes of near-black, an M in the air, and you cannot tell whether the flock is flying toward you or away. Point at them and they shy away; click one and they scatter. Turn the crows dial to fill the sky.',
        pose: Pose(V3(1.5, 1.6, -4), V3(14, 12, -55), 44) },
      { kick: 'A legend', title: 'Not his last painting', name: 'The legend', at: V3(-26, 6, -70),
        body: 'It is often called the last thing he painted before he shot himself at the end of July 1890. The dates say otherwise: he described canvases like this in a letter of about 10 July, and other works, Tree Roots among them, are thought to have come later.',
        pose: Pose(V3(-5, 2.1, 3), V3(10, 4, -80), 52) },
      { kick: 'Opposites', title: 'Yellow on blue, red on green', name: 'Colours', at: V3(-6, 1.2, -5.5),
        body: 'He sets complementary colours side by side, so each makes the other louder: the yellow wheat against the blue sky, and the red-brown of the paths against the green grass along their edges.',
        pose: Pose(V3(.8, 1.8, 1.5), V3(-5, .3, -8), 54) },
      { kick: 'The weather', title: 'A storm coming in', name: 'The storm', sky: CLOUDS[1].dir,
        body: 'The sky is laid on in heavy strokes, darkest at the top, with two pale clouds caught in it. Click the sky and it turns. With the storm dial high the wheat goes flat in the gusts, the rain comes, and the lightning; click the sky then and you call it down.',
        pose: Pose(EYE.clone(), EYE.clone().addScaledVector(CLOUDS[1].dir, 100), 40) },
      { kick: 'Van Gogh Museum, Amsterdam', title: 'Two squares wide',
        body: 'The canvas is 50.5 by 103 centimetres, two squares side by side, a format he used for about a dozen landscapes at Auvers. It belongs to the Van Gogh Museum in Amsterdam.',
        pose: HOME() }
    ];
  }

  // ---- its ride: down the middle path in among the wheat, up out of it with the crows, on toward the storm,
  // and pulled back to the edge of the field
  const fm = {};
  function plan(key, marks) {
    fm.M = marks; const M = marks;
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const K = (t, p, q, o) => { const pa = Array.isArray(p) ? p : A3(p), qa = Array.isArray(q) ? q : A3(q), a = qa.length === 2 ? qa : aim(pa, qa); key(t, pa, a[0], a[1], o); };
    const on = (s, y) => { const q = pointOn(MID, s); return V3(q.x, landH(q.x, q.z) + y, q.z); };
    const cloud = EYE.clone().addScaledVector(CLOUDS[1].dir, 400);
    K(0, EYE, [0, PAINT.pitch], { fov: 40 });
    M.path = 1.0;
    K(1.3, on(6, .85), on(13, .5), { fov: 62 });
    K(2.5, on(13, .8), on(19, .5), { fov: 64 });
    M.rise = 3.2;
    K(3.7, on(20.5, 2.6), V3(4, 6, -45), { fov: 60 });
    K(5.1, V3(5, 7, -42), V3(10, 9, -90), { fov: 56 });
    K(6.6, V3(9, 13, -66), cloud, { fov: 54 });
    M.storm = 7.0;
    K(8.0, V3(12, 18, -84), cloud, { fov: 52 });
    M.back = 8.4;
    K(9.8, V3(6, 10, -48), [4 * DEG, 1 * DEG], { fov: 48 });
    K(11.5, V3(1.5, 3.4, -14), [1 * DEG, PAINT.pitch], { fov: 42 });
    K(12.9, EYE, [0, PAINT.pitch], { fov: 40 });
    K(13.7, EYE, [0, PAINT.pitch], { fov: 40 });
    const end = 13.7; fm.end = end;
    return { end, cues: [0, M.path, M.storm, M.back], lines: [
      [.3, 1.5, 'Auvers, July 1890.'],
      [1.6, 3.4, 'Down the path that goes nowhere,'],
      [3.6, 6.6, 'up out of the wheat with the crows,'],
      [6.8, 8.6, 'into a troubled sky,'],
      [9, end + 2.2, 'and back to the edge of the field.']] };
  }
  function frameFilm(T, v, m, once, alive) {
    filming = true;
    once('path', () => Sound.whoosh(.2));
    once('rise', () => { Sound.whoosh(.4); scare(v.pos.clone().add(V3(0, -1, -3)), 30, 1); Sound.caw(.2, .3, 3); setTimeout(() => alive() && Sound.caw(-.4, .22, 2), 500); });
    follow = T > fm.M.rise && T < fm.M.back + .6 ? Math.min(1, follow + .03) : Math.max(0, follow - .02);
    once('storm', () => { if (storm > .4) lightning(CLOUDS[1].dir ? Math.atan2(CLOUDS[1].dir.x, -CLOUDS[1].dir.z) : 0); else Sound.whoosh(.3); });
    once('back', () => { Sound.caw(.5, .18, 2); if (!Music.playing) [[62, 0], [65, 380], [69, 820]].forEach(c => setTimeout(() => alive() && Sound.chime(c[0], 0, .16), c[1])); });
  }

  // ---- stay on the plateau, above the ground, below the storm
  function clampIt(p) { p.x = clamp(p.x, -160, 160); p.z = clamp(p.z, -170, 60); }

  const art = {
    id: 'wheat', title: 'Wheatfield with Crows', by: 'Vincent van Gogh', life: 'Dutch, 1853–1890',
    meta: 'Auvers-sur-Oise, July 1890', medium: 'Oil on canvas, 50.5 × 103 cm',
    paint: PAINT, fov: 46, near: .05, lean: [.5, .25], sky: Sky, scene, landH, ceiling: 60, floor: .55,
    pace: h => clamp(h * 1.5, 1.6, 18),
    init(renderer) { Sky.init(renderer); build(); },
    get strokes() { return Sky.count + total; },
    update, look,
    get quiet() { return .3; },
    clamp: clampIt,
    stops,
    hints: coarse
      ? ['Drag to look around. Pinch to walk.', 'Tap the wheat, the sky or a crow.', 'Turn the storm dial.', 'Press Walk the path.']
      : ['Drag to look around. Scroll to walk, or use W A S D.', 'Click the wheat, the sky or a crow.', 'Turn the storm dial all the way.', 'Press Walk the path.'],
    dials: [
      { id: 'storm', label: 'The storm', value: .3, set(v) { stormT = v; Sound.wind(.2 + .7 * v); return v < .12 ? 'a still evening' : v < .4 ? 'troubled' : v < .72 ? 'the wind rising' : v < .9 ? 'rain' : 'the storm breaks'; } },
      { id: 'crows', label: 'The crows', value: .3, set(v) { crowsT = v; return v < .1 ? 'a few' : v < .45 ? 'a flock' : v < .8 ? 'hundreds' : 'a sky full of crows'; } }
    ],
    extra: { get label() { return walk.on ? 'Walking…' : walk.at ? 'Walk back' : 'Walk the path'; }, enabled: () => !walk.on,
      run() { if (walk.at) { walk.at = false; View.fly(HOME(), 3.4); return; } View.stop(); walk.on = true; walk.s = 2.5; walk.step = 0; } },
    click,
    score: { chords: [[38, 45, 50, 53, 57], [34, 41, 50, 53, 58], [36, 43, 48, 51, 55], [33, 40, 45, 52, 57]] },
    ride: 'Fly with the crows',
    film: { plan, dark: [.02, .03, .06], frame: frameFilm, done() { filming = false; follow = 0; } }
  };
  ARTS.push(art);
  return art;
})();
