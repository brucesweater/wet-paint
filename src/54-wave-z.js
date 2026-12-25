  // ================================================================ what it does
  // ---- the sky is part of the print: the buff block and its bokashi, drawn behind everything
  let quality = 1;
  const Sky = (() => {
    const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5400, 48, 24), skyMat()); dome.frustumCulled = false; root.add(dome);
    const stirs = U.uStir.value, drift = new THREE.Vector2(); let si = 0;
    return { scene, root, count: 0, st: { wind: 0 },
      update(dt, t) {
        for (const s of stirs) s.w *= Math.exp(-dt * 1.8);
        drift.multiplyScalar(Math.exp(-dt * .25));
        U.uCloud.value.set(Math.sin(t * .021) * 2.5 + drift.x, drift.y);
      },
      // a cursor drawn through the sky scatters the spray and nudges the clouds along
      push(dir, pe, pn) { const s = stirs[si++ % 4]; s.set(dir.x, dir.y, dir.z, Math.min(1, Math.hypot(pe, pn) * .3)); drift.x = clamp(drift.x + pe * .06, -6, 6); drift.y = clamp(drift.y + pn * .03, -2, 2); },
      thin(f) { quality = f; } };
  })();

  // ---- building it
  const scene = new THREE.Scene();
  let renderer = null, sprayGeo = null, pullEl = null;
  function build() {
    planAnchors();
    const add = (geo, mats, order) => mats.map((m, k) => { const me = new THREE.Mesh(geo, m); me.frustumCulled = false; me.renderOrder = order + k * .5; scene.add(me); return me; });
    add(seaGeo(), seaMats(), 1);
    add(sheetGeo(), waveMats(), 2);
    updateSheet(.5); updateAnchors(.5, 0);
    surf0 = surfAt(BOATS[0].p.x, BOATS[0].p.z, .5);
    add(clawGeo(!coarse), clawMats(), 3);
    add(boatGeo(), boatMats(), 4);
    add(fujiGeo(), fujiMats(), 5);
    const NSP = coarse ? 420 : 760, rr = new Float32Array(NSP * 4);
    for (let i = 0; i < NSP; i++) rr.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    sprayGeo = quadGeo(); sprayGeo.setAttribute('aRnd', inst(rr, 4)); sprayGeo.instanceCount = NSP;
    const sp = new THREE.Mesh(sprayGeo, sprayMat()); sp.frustumCulled = false; sp.renderOrder = 6; scene.add(sp);
    U.tCart.value = cartTex();
    const ct = new THREE.Mesh(cartGeo(), cartMat()); ct.frustumCulled = false; ct.renderOrder = 99; scene.add(ct);
    pullEl = document.createElement('div'); pullEl.id = 'pull'; pullEl.setAttribute('aria-live', 'polite'); $('#stage').appendChild(pullEl);
  }

  // ---- pulling a print: blank washi, then each block rubbed on in turn, light to dark
  const BLOCKS = [
    [0, .5, 1.5, 'The key block', 'every line, cut in cherry wood from his drawing'],
    [1, 1.8, 2.6, 'Block two', 'the buff of the sky, cut away round the clouds'],
    [2, 2.8, 3.6, 'Block three', 'grey, wiped on in a gradient: bokashi'],
    [3, 3.8, 4.5, 'Block four', 'the pink of the boats, the straw of their mats'],
    [4, 4.7, 5.4, 'Block five', 'pale blue for the hollows of the foam'],
    [5, 5.6, 6.3, 'Block six', 'a middle blue'],
    [6, 6.5, 7.6, 'Block seven', 'Prussian blue, the new pigment from Europe']];
  const pull = { on: false, t: 0, shown: -1 };
  function startPull() {
    if (pull.on || Film.on) return;
    pull.on = true; pull.t = 0; pull.shown = -1; U.uPullOn.value = 1; U.uPull.value.fill(0);
    Sound.whoosh(.15);
  }
  function caption(i) {
    if (!pullEl) return;
    if (i < 0) { pullEl.classList.remove('on'); return; }
    const B = BLOCKS[i];
    pullEl.innerHTML = '<small></small><span></span>'; pullEl.firstChild.textContent = B[3]; pullEl.lastChild.textContent = B[4];
    pullEl.classList.add('on');
  }
  function updatePull(dt) {
    if (!pull.on) return;
    pull.t += dt;
    const P = U.uPull.value, T = pull.t;
    let now = -1;
    BLOCKS.forEach(([b, t0, t1], i) => {
      P[b] = sat((T - t0) / (t1 - t0));
      if (T >= t0 - .25 && T < t1 + .35) now = i;
      if (T >= t0 && T - dt < t0) { Sound.clack(.42, .2); Sound.rub(t1 - t0 + .1, .14); }
    });
    if (now !== pull.shown) { pull.shown = now; caption(now); }
    if (T > 8.2) { pull.on = false; U.uPullOn.value = 0; P.fill(1); caption(-1); [76, 72, 69].forEach((m, i) => setTimeout(() => Sound.koto(m, 0, .22), i * 180)); }
  }

  // ---- state
  let me = -1, clock = 0, wave = .5, waveT = .5, age = 0, ageT = 0, snap = 0, red = 0, redT = 0, reach = 0, filming = false, frame = 0, insideWas = false;
  const rowK = U.uRow.value, burst = U.uBurst.value, reachAt = V3(0, -999, 0), rect = { x: 0, y: 0, h: 1, w: 1 };
  const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _s = new THREE.Vector2();
  const wNow = () => wave + .012 * Math.sin(clock * .8);
  // the height of the water at a place, the great wave included
  function surfAt(x, z, w) {
    const s = seaH(x, z, clock); let y = 26;
    for (; y > s; y -= .3) if (inWave(_q3.set(x, y, z), w)) break;
    if (y <= s) return s;
    for (let k = 0; k < 6; k++) { y += .05; if (!inWave(_q3.set(x, y, z), w)) return y; }
    return y;
  }
  let surfW = -1, surf0 = 0, boatDY = 0;
  function update(dt, time, focus) {
    if (me < 0) me = ARTS.indexOf(art);
    updatePull(dt);
    if (!pull.on) clock += dt;
    U.uTime.value = clock;
    wave += (waveT - wave) * (1 - Math.exp(-dt * 1.6)); U.uWaveW.value = wave;
    age += (ageT - age) * (1 - Math.exp(-dt * 2.5)); U.uAge.value = age;
    snap *= Math.exp(-dt * 2.2); U.uSnap.value = snap;
    red += (redT - red) * (1 - Math.exp(-dt * 1.4)); U.uRed.value = red;
    for (let i = 0; i < 3; i++) rowK.setComponent(i, rowK.getComponent(i) * Math.exp(-dt * .7));
    if (burst.w >= 0) { burst.w += dt; if (burst.w > 6) burst.w = -1; }
    reach += ((reachAt.y > -900 ? 1 : 0) - reach) * (1 - Math.exp(-dt * 3)); U.uReach.value.set(reachAt.x, reachAt.y, reachAt.z, reach * 1.1);
    // the wave breathes; on the wall, it is redrawn less often
    if (!pull.on && (focus || (frame++ % 3) === 0)) { const w = wNow(); updateSheet(w); updateAnchors(w, clock); }
    // the boats ride it; the one on the wave's shoulder rises and falls with it
    const wv = wNow();
    if (Math.abs(wv - surfW) > .006) { surfW = wv; boatDY = surfAt(BOATS[0].p.x, BOATS[0].p.z, wv) - surf0; }
    BOATS.forEach((B, i) => {
      const t = clock + B.ph, k = 1 + rowK.getComponent(i) * .6;
      _m.makeRotationY(B.yaw); _r.makeRotationZ(B.pitch + .05 * Math.sin(t * .7) * k); _m.multiply(_r); _r.makeRotationX(B.roll + .04 * Math.sin(t * 1.1)); _m.multiply(_r);
      _m.setPosition(B.p.x + Math.cos(B.yaw) * rowK.getComponent(i) * .5 * Math.sin(clock * 3), B.p.y + .22 * Math.sin(t * .9) + (i === 0 ? boatDY : 0), B.p.z - Math.sin(B.yaw) * rowK.getComponent(i) * .5 * Math.sin(clock * 3));
      U.uBoatM.value[i].copy(_m);
    });
    // the sheet this print is pulled on: its frame on the wall, the whole screen once you are inside
    const f = View.frames[me], n = f.now, W = innerWidth, H = innerHeight, dpr = renderer.getPixelRatio();
    const k = View.cur === me ? smooth(.5, 1, ease(View.enter)) : 0;
    rect.x = lerp(n.cx - n.w / 2, 0, k); rect.y = lerp(n.cy - n.h / 2, 0, k); rect.h = lerp(n.h, H, k); rect.w = lerp(n.w, W, k);
    U.uPaper.value.set(rect.x * dpr, (H - rect.y - rect.h) * dpr, rect.h * dpr, rect.w / rect.h);
    renderer.getDrawingBufferSize(_s); U.uRes.value.copy(_s);
    U.uLineW.value = clamp(rect.h * dpr * .0021, .9 * dpr, 3.2 * dpr);
    // as the blocks wear, the colour slips out of register with the key
    const slip = age * age * .0045 * rect.h * dpr; U.uRegN.value.set(slip * .8 * 2 / _s.x, -slip * .6 * 2 / _s.y);
    U.uCart.value = 1;
    Sky.update(dt, clock);
    const inside = View.inside && View.cur === me;
    if (inside !== insideWas) { insideWas = inside; $('#stage').classList.toggle('print', inside); if (inside) Sound.wind(.55 + .3 * wave); }
  }

  // ---- how it answers a visitor
  const toScreen = p => View.screen(p, { x: 0, y: 0 });
  function look(o, d) {
    // the claws reach toward whatever you point at, if it is near them
    let best = 1e9, bp = null;
    for (let c = -10; c <= 12; c += 2) {
      const p = wavePoint(c, U_TIP, wNow());
      const s = Math.max(0, p.clone().sub(o).dot(d)), q = o.clone().addScaledVector(d, s), dd = q.distanceTo(p);
      if (dd < best) { best = dd; bp = q; }
    }
    if (best < 7 && bp) reachAt.copy(bp); else reachAt.set(0, -999, 0);
  }
  function setDial(id, v) { const el = document.getElementById('dial-wave-' + id); if (el) { el.value = Math.round(v * 100); el.dispatchEvent(new Event('input')); } else { const D = art.dials.find(x => x.id === id); D.value = v; D.set(v); } }
  const IN = [64, 65, 69, 71, 72, 76, 77, 81];      // the in scale, on E
  const phrase = (notes, gap, vel) => notes.forEach((m, i) => setTimeout(() => Sound.koto(m, (i % 3 - 1) * .3, vel || .24), i * (gap || 150)));
  function click(o, d) {
    // the cartouche: the title of the print
    const sp = toScreen(o.clone().addScaledVector(d, 10));
    if (sp) { const qx = (sp.x - rect.x) / rect.h, qy = 1 - (sp.y - rect.y) / rect.h; if (qx > .07 && qx < .14 && qy > .7 && qy < .94) { UI.show(0); phrase([76, 72, 69], 140, .2); return; } }
    // Fuji: it reddens, the way it does at dawn at the end of summer
    const fd = V3(FUJI.x, FUJI.H * .45, FUJI.z).sub(o).normalize();
    if (d.dot(fd) > Math.cos(4 * DEG)) { redT = redT > .5 ? 0 : 1; phrase(redT ? [64, 69, 71, 76, 81] : [81, 76, 71], 170, .22); return; }
    // the boats: the rowers pull together
    for (let i = 0; i < 3; i++) {
      const B = BOATS[i], m = U.uBoatM.value[i], bow = V3(B.len / 2, .8, 0).applyMatrix4(m), stern = V3(-B.len / 2, .8, 0).applyMatrix4(m);
      if (nearSeg(o, d, bow, stern) < 1.4) { rowK.setComponent(i, 1); [0, 420, 840, 1260].forEach((ms, j) => setTimeout(() => Sound.clack(.32 + (j % 2) * .1, (i - 1) * .5), ms)); return; }
    }
    // the wave, the sea, the sky
    const w = wNow(), p = V3(0, 0, 0);
    for (let s = 1; s < 160; s += .5) {
      p.copy(o).addScaledVector(d, s);
      if (inWave(p, w) || (p.y > 6 && wavePoint(clamp(toLocal(p).c, -12, 26), U_TIP, w).distanceTo(p) < 3.2)) {
        snap = 1; burst.set(p.x, p.y, p.z, 0); Sound.surf(.42, -.3); phrase([IN[rnd() * 4 | 0], IN[4 + (rnd() * 3 | 0)]], 120, .18); return;
      }
      if (p.y < seaH(p.x, p.z, clock)) { Sound.plip((p.x - o.x) / 30, .25); setTimeout(() => Sound.plip(0, .14), 120); return; }
    }
    if (d.y > 0) { Sound.whoosh(.3); Sky.push(d, (rnd() - .5) * 40, 4); phrase([IN[5], IN[3]], 260, .14); }
  }
  
  // ---- stories
  const Pose = (pos, to, fov) => View.pose(pos, to.clone().sub(pos), fov);
  const B2 = () => BOATS[1].p.clone();
  const LIP = V3(O.x + DX.x * 11, 14, O.z + DX.z * 11);
  function stops() {
    return [
      { kick: 'Hokusai, about 1831', title: 'Under the wave off Kanagawa',
        body: 'The title is printed in the box at the top left: Thirty-six Views of Mount Fuji, and below it, Under the Wave off Kanagawa. It opened the series that made Hokusai, then about seventy, famous in Edo. He signed it beside the box: from the brush of Hokusai, who changed his name to Iitsu. Click the box any time to come back here.',
        pose: { pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 50 * DEG } },
      { kick: 'Thirty-six views', title: 'The smallest thing in the picture', name: 'Fuji', at: V3(FUJI.x, FUJI.H + 60, FUJI.z),
        body: 'The series is about Mount Fuji, and here the sacred mountain is the smallest thing in the picture, sitting in a trough of the sea. The little wave in front of it stands up into the same shape, with foam on its top like snow. Click Fuji: it reddens, as it does at dawn at the end of summer.',
        pose: Pose(V3(1.5, 3.6, -9), V3(FUJI.x, FUJI.H * .45, FUJI.z), 26) },
      { kick: 'Oshiokuri-bune', title: 'Three boats, thirty men', name: 'The rowers', get at() { return B2().add(V3(0, 2.4, 0)); },
        body: 'These are fast boats that carried live fish from the Izu and Bōsō peninsulas to the markets of Edo. Each has eight rowers clinging to their oars, and two more at the bow, so there are thirty men here, though only twenty-two can be seen. They are not running from the wave: they are going into it. Click a boat to make them pull.',
        pose: Pose(V3(11, 3.2, -10.5), V3(5, .4, -18.5), 40) },
      { kick: 'The claws', title: 'Fingers of foam', name: 'Claws', at: LIP.clone().add(V3(0, 2.5, 0)),
        body: 'The crest breaks into fingers, and each finger into smaller fingers, so the edge of the wave branches like a fern, or a fractal. In 1888 Van Gogh wrote to his brother Theo about this print: the waves are claws, the boat is caught in them, you can feel it. Point at them: they reach for you.',
        pose: Pose(V3(1, 3, -5), V3(1.5, 13, -27), 34) },
      { kick: 'Bero-ai', title: 'A new blue', name: 'Prussian blue', at: V3(O.x + DX.x * 2.5 - 1, 7, O.z + DX.z * 2.5),
        body: 'The deep blue is Prussian blue, a synthetic pigment first made in Berlin around 1706. It reached Japan through trade and became cheap enough for prints at the end of the 1820s, just before this one. It was deeper and steadier than the old indigo, and it made a craze for blue prints. In the early impressions of this series even the outlines were printed in it, not in black.',
        pose: Pose(V3(1.2, 6.5, -17.5), V3(O.x + DX.x * 2.5, 9, O.z + DX.z * 2.5), 50) },
      { kick: 'Okinami', title: 'Not a tsunami', name: 'The wave', at: V3(O.x, 24, O.z),
        body: 'It is often called a tsunami, but a tsunami would not stand up and break like this out at sea. It is more likely a huge rogue wave, a wave of the open sea. Measured against the boats, which were about twelve metres long, it would be ten or twelve metres high. Turn the wave dial to see a minute before, and a moment after.',
        pose: Pose(V3(-30, 10, 10), V3(-6, 10, -31), 50) },
      { kick: 'How it was made', title: 'Seven blocks and a baren', name: 'The print',
        at: V3(-24, 30, -40),
        body: 'Hokusai drew it; a carver pasted his drawing face down on a block of cherry and cut through it, so the drawing itself was destroyed; the printer inked each block in turn and rubbed damp paper onto it with a baren, a flat pad of coiled cord. Press Pull a print to watch one made. The same blocks were printed thousands of times, until they wore out.',
        pose: { pos: EYE.clone(), az: 0, el: PAINT.pitch, fov: 50 * DEG } },
      { kick: 'For the price of a bowl of noodles', title: 'It went everywhere',
        body: 'A print like this sold in Edo for about the price of a bowl of noodles. When Japan opened its ports, prints reached Europe in their thousands; painters from Monet to Van Gogh collected them, and Debussy put this wave on the cover of his score for La Mer in 1905. It may now be the most reproduced image in the history of art.',
        pose: Pose(V3(6, 4, 22), V3(-2, 9, -30), 36) }
    ];
  }

  // ---- its ride: down among the rowers, up the face, through the curl under the claws,
  // out through the spray that falls on Fuji like snow, and backwards into the print.
  const fm = {};
  function plan(key, marks) {
    fm.M = marks; const M = marks;
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const K = (t, p, q, o) => { const pa = Array.isArray(p) ? p : A3(p), qa = Array.isArray(q) ? q : A3(q), a = qa.length === 2 ? qa : aim(pa, qa); key(t, pa, a[0], a[1], o); };
    const L = (X, Y, c) => V3(O.x + DX.x * X + CZ.x * c, Y, O.z + DX.z * X + CZ.z * c);
    const fuji = V3(FUJI.x, FUJI.H * .5, FUJI.z);
    K(0, EYE, [0, PAINT.pitch], { fov: 50 });
    M.boat = 1.3;
    K(1.4, V3(7.5, 1.7, -9.5), B2().add(V3(-1, .9, 0)), { fov: 54 });
    M.face = 2.9;
    K(3.0, L(13, 2.4, 6), L(3, 13, -1), { fov: 60 });
    K(4.6, L(16, 6, 4), L(8, 15, -3), { fov: 60 });
    M.claws = 5.3;
    K(6.0, L(22, 24, 3), L(5, 11, -1), { fov: 56 });
    M.fuji = 6.9;
    K(7.4, V3(6, 14, -16), fuji, { fov: 46 });
    K(8.8, V3(7, 5.5, -20), fuji, { fov: 38 });
    M.back = 9.6;
    K(10.3, V3(10, 9.5, -6), L(1, 12, 0), { fov: 50 });
    K(11.6, V3(4, 4.2, 4), [0, PAINT.pitch + 1 * DEG], { fov: 50 });
    K(12.8, EYE, [0, PAINT.pitch], { fov: 50 });
    K(13.6, EYE, [0, PAINT.pitch], { fov: 50 });
    const end = 13.6; fm.end = end;
    return { end, cues: [0, M.face, M.fuji, M.back], lines: [
      [.3, 1.6, 'Off Kanagawa, about 1831.'],
      [1.8, 3.8, 'Low among the rowers,'],
      [4.0, 6.8, 'up the face, eye to eye with its claws,'],
      [6.9, 9.6, 'out under them, where the spray falls on Fuji like snow,'],
      [9.9, end + 2.2, 'and back into the print.']] };
  }
  function frameFilm(T, v, m, once, alive) {
    filming = true;
    once('boat', () => { Sound.clack(.3, .4); setTimeout(() => alive() && Sound.clack(.36, .4), 420); rowK.setComponent(1, 1); });
    once('face', () => Sound.surf(.3, -.2));
    once('claws', () => { Sound.surf(.4, .2); snap = .8; });
    once('fuji', () => { Sound.whoosh(.35); if (!Music.playing) phrase([64, 69, 71, 76], 240, .2); });
    once('back', () => Sound.surf(.3, -.3));
    once('home', () => Sound.whoosh(.25));
  }

  // ---- stay in the air
  const last = EYE.clone();
  function clampIt(p) {
    p.x = clamp(p.x, -70, 70); p.z = clamp(p.z, -110, 30);
    const w = wNow();
    if (inWave(p, w) || inWave(_q3.copy(p).add(_dn), w)) p.copy(last);
    last.copy(p);
  }
  const _q3 = V3(0, 0, 0), _dn = V3(0, -1, 0);

  const art = {
    id: 'wave', title: 'The Great Wave off Kanagawa', by: 'Katsushika Hokusai', life: 'Japanese, 1760–1849',
    meta: 'Edo, about 1831', medium: 'Woodblock print, 25.7 × 37.9 cm',
    paint: PAINT, fov: 50, near: .25, lean: [1.4, .7], sky: Sky, scene, frame: 'print',
    landH: (x, z) => seaH(x, z, clock), ceiling: 90, floor: 1.2,
    pace: h => clamp(h * 1.1, 3, 26),
    init(r) { renderer = r; build(); },
    get strokes() { return 0; },
    update, look,
    get quiet() { return .35; },
    clamp: clampIt,
    stops,
    hints: coarse
      ? ['Drag to look around. Pinch to swim.', 'Tap a boat, the wave, or Fuji.', 'Turn the wave dial: a minute before, a moment after.', 'Press Pull a print.']
      : ['Drag to look around. Scroll to move, or use W A S D.', 'Point at the claws. Click a boat, the wave, or Fuji.', 'Turn the wave dial: a minute before, a moment after.', 'Press Pull a print to watch the blocks.'],
    dials: [
      { id: 'moment', label: 'The wave', value: .5, set(v) { waveT = v; if (insideWas) Sound.wind(.55 + .3 * v); return v < .12 ? 'a swell, a minute before' : v < .4 ? 'rising' : v < .6 ? 'as he printed it' : v < .86 ? 'curling over' : 'coming down'; } },
      { id: 'impression', label: 'The impression', value: 0, set(v) { ageT = v; return v < .12 ? 'an early pull, 1831' : v < .45 ? 'a later pull' : v < .8 ? 'the blocks wearing' : 'worn out, out of register'; } }
    ],
    extra: { get label() { return pull.on ? 'Printing…' : 'Pull a print'; }, enabled: () => !pull.on && !Film.on, run: startPull },
    click,
    score: { chords: [[40, 47, 52, 57, 59], [41, 45, 52, 57, 64], [38, 45, 50, 53, 57], [36, 43, 48, 52, 59]] },
    ride: 'Into the wave',
    film: { plan, dark: [.9, .88, .8], frame: frameFilm, raw: true, done() { filming = false; } }
  };
  ARTS.push(art);
  return art;
})();
