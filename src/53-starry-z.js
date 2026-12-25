  // ---- its film: one unbroken shot in which the camera is the wind. It never turns its head sideways:
  // it only speeds, climbs, rolls and falls.
  const fm = {};
  function plan(key, marks) {
    Object.assign(fm, marks); const M = marks;
    const rd = World.road, H = World.landH, eye = PAINT.eye, C = World.bell.base, y0 = C.y, tipY = World.bell.top.y;
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const mixv = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
    let t = 0, last = null;
    const put = (tt, p, az, el, o) => { last = [p[0], p[1], p[2], az, el]; key(tt, p, az, el, o); };

    // 1. the lane between the walls, then the street: low and fast, eyes lifting to the tower as it fills the end of the street
    const s0 = rd.sAt(112), span = rd.len - s0, sStreet = rd.sAt(-42);
    for (let s = s0; s < rd.len - .3;) {
      const f = (s - s0) / span, v = lerp(36, 50, smooth(0, .14, f)) * (1 - .38 * smooth(.58, .74, f)) * (1 - .64 * smooth(.86, 1, f));
      const p0 = rd.at(s), p1 = rd.at(Math.min(rd.len, s + 30)), up = smooth(.84, 1, f);
      const p = [p0.x, H(p0.x, p0.z) + 1.25 + .1 * Math.sin(t * 2.6) + 1.3 * up * up, p0.z];
      const [az, el] = aim(p, [lerp(p1.x, C.x, up), lerp(H(p1.x, p1.z) + 7, y0 + 24, up), lerp(p1.z, C.z, up)]);
      put(t, p, az, el, { fov: lerp(84, 74, smooth(.55, .8, f)), blur: 1, side: f < .66 ? .85 : 1 });
      if (M.cypress === undefined && p0.z < 30) M.cypress = t;
      if (M.street === undefined && s > sStreet) M.street = t;
      s += v * .12; t += .12;
    }

    // 2. straight up the face of the tower, accelerating
    const kA = last, pA = [kA[0], kA[1], kA[2]], D2 = 1.45;
    M.rocket = t;
    for (let u = .12; u <= 1.0001; u += .11) {
      const p = [C.x + .4 * u, lerp(pA[1], tipY + 3.5, Math.pow(u, 1.7)), lerp(pA[2], C.z + 6.4, smooth(0, .7, u))];
      put(t + u * D2, p, lerp(kA[3], 0, smooth(0, .5, u)), lerp(kA[4], 40 * DEG, smooth(.1, 1, u)), { fov: lerp(74, 80, u), blur: 1, side: 1 });
    }
    t += D2;

    // 3. out over the tip of the spire into open air: the bell, and a slow fall backwards while the lamps answer it
    const pB = [C.x + .4, tipY + 3.5, C.z + 6.4], D3 = 2.5;
    M.bell = t + .12;
    for (let u = .08; u <= 1.0001; u += .115) {
      const p = [pB[0] + 1.6 * u, pB[1] + 22 * (1 - Math.pow(1 - u, 4.2)), pB[2] + 46 * smooth(0, 1, Math.pow(u, .9))];
      put(t + u * D3, p, 2 * DEG * u, lerp(40, -14, smooth(0, .75, u)) * DEG, { fov: lerp(80, 60, smooth(0, .8, u)), blur: 1 - smooth(.05, .4, u), side: 1 - smooth(0, .3, u) });
    }
    t += D3;
    const P2 = [pB[0] + 1.8, pB[1] + 22.6, pB[2] + 48.5];
    put(t + .45, P2, 2 * DEG, -13 * DEG, { fov: 60 });
    t += .45;

    // 4. fall into the sky: the lens closes on the great swirl, the horizon lets go, one slow roll
    const cy = World.cyp, tip = [cy.top.x, cy.top.y, cy.top.z], P3 = [tip[0] - .5, tip[1] + 26, tip[2] + 9];
    const sw = Sky.swirl.dir, swAz = azOf(sw), swEl = elOf(sw), D4 = 3.3;
    M.swirl = t;
    for (let u = .07; u <= 1.0001; u += .12 / D4) {
      const g = ease(smooth(.05, .95, u)), zoom = smooth(.03, .3, u) * (1 - smooth(.62, .9, u)), over = smooth(.66, 1, u);
      const p = [lerp(P2[0], P3[0], g), lerp(P2[1], P3[1], g) + 5 * Math.sin(Math.PI * g), lerp(P2[2], P3[2], g)];
      put(t + u * D4, p, lerp(lerp(2 * DEG, swAz, smooth(0, .26, u)), 3 * DEG, over), lerp(lerp(-13 * DEG, swEl, smooth(0, .26, u)), -70 * DEG, over),
        { fov: lerp(lerp(60, 84, smooth(.6, .95, u)), 13, zoom), roll: TAU * smooth(.1, .8, u), blur: .3 * over, sz: .12 * zoom, punch: .2 * zoom });
    }
    t += D4;

    // 5. nose over and fall down the cypress, tip to root
    const tipIn = [tip[0] + .3, tip[1] + 2.4, tip[2] + .9];
    for (let u = .2; u <= 1.0001; u += .2) put(t + u * .72, mixv(P3, tipIn, Math.pow(u, 1.8)), 3 * DEG, -70 * DEG, { fov: 84 + 2 * u, roll: TAU, blur: .4 + .6 * u, side: u, dark: .04 * u });
    t += .72; M.plunge = t - .1;
    for (let q = .96; q > .13; q -= .075) {
      t += .082;
      const c = cy.spine(q);
      put(t, [c[0] + .5 * (.4 + q), c[1], c[2] + .9 * (.4 + q)], 3 * DEG, lerp(-70, -66, 1 - q) * DEG, { fov: 88, roll: TAU, blur: 1, side: 1, dark: .7 * smooth(.95, .72, q) * (1 - smooth(.32, .13, q)) });
    }
    M.out = t;

    // 6. pull out along the ground toward the village, lose way, then rise backwards to the window while the picture assembles itself
    const bx = cy.base.x, bz = cy.base.z, g1 = [bx + 3, H(bx + 3, bz - 4) + 3.1, bz - 4], g2 = [bx + 5, H(bx + 5, bz - 13) + 2.6, bz - 13];
    put(t + .34, g1, 5 * DEG, -22 * DEG, { fov: 84, roll: TAU, blur: 1, side: .6, dark: .1 });
    put(t + .92, g2, 6 * DEG, 3 * DEG, { fov: 74, roll: TAU, blur: .7 });
    put(t + 1.28, [g2[0] + .5, g2[1] + .4, g2[2] - .5], 5 * DEG, 5 * DEG, { fov: 72, roll: TAU, blur: .3 });
    put(t + 1.98, [-3, eye.y - 8.5, 14], 2 * DEG, 7.5 * DEG, { fov: 66, roll: TAU, blur: .5 });
    put(t + 2.78, [-.9, eye.y - 3, 31], .5 * DEG, 9.6 * DEG, { fov: 62, roll: TAU, blur: .3 });
    put(t + 3.58, [eye.x, eye.y, eye.z], 0, PAINT.pitch, { fov: 60, roll: TAU });
    put(t + 4.05, [eye.x, eye.y, eye.z], 0, PAINT.pitch, { fov: 60, roll: TAU });
    M.rest = t + 2.5;
    const end = t + 4.05;
    return { end, cues: [0, M.street, M.rocket, M.bell], lines: [
      [.4, M.street - .1, 'The wind comes down the lane,'],
      [M.street + .2, M.rocket + .5, 'past the lamps in the stone windows,'],
      [M.bell - .2, M.swirl + 2.2, 'over the steeple and into the sky,'],
      [M.plunge - .9, M.out + .9, 'down through the cypress,'],
      [M.out + 1.6, end + 2.2, 'and comes to rest in a sea of stars that never stops moving.']] };
  }

  // ---- how it answers a visitor
  const SCALE = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84];
  function note(c) {
    if (c.tint === 2) return 50;
    let i = Math.round((elOf(c.dir) / DEG - 14) / 2.6); i = (i % 18 + 18) % 18; if (i > 9) i = 18 - i;
    return SCALE[clamp(i, 0, 9)];
  }
  Sky.onRing = c => { const rel = wrapPi(azOf(c.dir) - View.v.az); Sound.chime(note(c), Math.sin(rel), .26 + .3 * Math.max(0, Math.cos(rel))); };
  let now = 0, hour = 0, hourT = 0, lastGust = -9;
  const ringBell = () => { World.ring(now); Sound.bell(); };

  const art = {
    id: 'starry', title: 'The Starry Night', by: 'Vincent van Gogh', life: 'Dutch, 1853–1890',
    meta: 'Saint-Rémy-de-Provence, June 1889', medium: 'Oil on canvas, 73.7 × 92.1 cm',
    paint: PAINT, fov: 60, lean: [3.2, 1.4], sky: Sky, scene: World.scene, landH: World.landH, ceiling: 170, floor: 2.6,
    init(renderer) { Sky.init(renderer); World.build(); },
    get strokes() { return Sky.count + World.count; },
    update(dt, time) {
      now = time;
      hour += (hourT - hour) * (1 - Math.exp(-dt * 2.2)); if (Math.abs(hour - hourT) < 1e-4) hour = hourT;
      Sky.st.a = World.st.dawn = hour;
      skyBefore(dt); Sky.update(dt, time); World.update(dt, time);
    },
    get quiet() { return hour; },
    // stay in the valley, above the wheat, under the sky
    clamp(p) { const dx = p.x - 10, dz = p.z + 110, r = Math.hypot(dx, dz); if (r > 300) { p.x = 10 + dx / r * 300; p.z = -110 + dz / r * 300; } },
    stops: makeStops,
    hints: coarse
      ? ['Drag to look around. Pinch to fly.', 'Tap the sky to hang a star of your own.', 'Tap a star to ring it. Tap the church to ring the bell.', 'Ride the wind to be flown through all of it.']
      : ['Drag to look around. Scroll to fly, or use W A S D.', 'Run the cursor through the sky to push the paint.', 'Click the sky to hang a star of your own. Click a star to ring it.', 'Click the church to ring its bell and wake the village.', 'Ride the wind to be flown through all of it.'],
    dials: [
      { id: 'hour', label: 'The hour', value: 0, set(v) { hourT = v; return v < .08 ? 'before dawn' : v < .36 ? 'first light' : v < .72 ? 'daybreak' : 'sunrise'; } },
      { id: 'wind', label: 'The wind', value: calm ? .14 : .36, set(v) { Sky.st.wind = .12 + Math.pow(v, 1.5) * 3.4; World.st.wind = v; Sound.wind(v); return v < .06 ? 'still' : v < .28 ? 'a breath' : v < .58 ? 'breeze' : v < .85 ? 'gusts' : 'mistral'; } }
    ],
    extra: { label: 'Take down my stars', enabled: () => Sky.mine() > 0, run: () => Sky.clearStars() },
    click(o, d) {
      if (nearSeg(o, d, World.bell.base, World.bell.top) < 5.5) return ringBell();
      if (nearSeg(o, d, World.cyp.base, World.cyp.top) < 4.5) return World.gust();
      if (groundHit(o, d, World.landH)) return;
      Sky.ring(Sky.starAt(d) || Sky.addStar(d));
    },
    hover(o, d) { if (now - lastGust > .5 && nearSeg(o, d, World.cyp.base, World.cyp.top) < 5) { lastGust = now; World.gust(); } },
    score: { chords: [[38, 45, 53, 57, 64], [34, 41, 50, 57, 62], [41, 48, 55, 57, 64], [36, 43, 52, 55, 62]], air: 420 },
    ride: 'Ride the wind',
    film: {
      plan, dark: [.006, .018, .014],
      frame(T, v, m, once, alive) {
        Sky.st.gale = 1 + 1.4 * clamp(m.speed / 30, 0, 1);       // the sky hurries when the wind does
        // lamps flare as the wind goes by them, but only while it is down among the houses
        if (T < fm.rocket + .6) World.st.wake.copy(v.pos); else World.st.wake.set(0, -9999, 0);
        once('cypress', () => { World.gust(); Sound.whoosh(.32); });
        once('rocket', () => Sound.whoosh(.5));
        once('bell', () => { ringBell(); Sky.whirl(dirOf(0, 16 * DEG), 11, 10); });     // the sky answers the bell too
        once('swirl', () => !Music.playing && [62, 65, 69, 72, 74, 77, 81, 84, 86].forEach((n, i) => setTimeout(() => alive() && Sound.chime(n, Math.sin(i * 1.7) * .6, .34), 250 + i * 150)));
        once('plunge', () => { World.gust(); Sound.whoosh(.6); setTimeout(() => alive() && (World.gust(), Sound.whoosh(.4)), 520); });
        once('rest', () => !Music.playing && [[62, 0], [69, 380], [77, 760], [81, 1300]].forEach(c => setTimeout(() => alive() && Sound.chime(c[0], 0, .3), c[1])));
      },
      done() { World.st.wake.set(0, -9999, 0); Sky.st.gale = 1; }
    }
  };
  ARTS.push(art);
  return art;
})();
