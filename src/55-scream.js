// ================================================================ The Scream
// Edvard Munch, 1893. Tempera and crayon on cardboard, 91 x 73.5 cm.
// Seen from one eye: a man's height above the road on Ekeberg hill, looking out over the fjord at sunset.
const Scream = (() => {
  const rnd = RNG(18930122), rr = (a, b) => a + rnd() * (b - a);
  const PAINT = canvasOf(73.5, 91, 58, -7, new THREE.Vector3(0, 1.95, 0));
  const LAND_U = landUniforms([.5, .52, .84], [0, .004, .035]);        // as the hour turns, the land goes cold and blue
  class Strokes extends StrokesBase { constructor(cap) { super(cap, rnd); } }
  const pick = a => a[(rnd() * a.length) | 0];
  const tone = (c, m, j) => { const k = m * (1 + (rnd() - .5) * 2 * j); return [c[0] * k * (1 + (rnd() - .5) * j), c[1] * k, c[2] * k * (1 + (rnd() - .5) * j)]; };

  // The road runs away to the upper left of the canvas; s is distance along it, l is distance to its right.
  const AZP = -19.5 * DEG, dpx = Math.sin(AZP), dpz = -Math.cos(AZP), rtx = -dpz, rtz = dpx, HW = 1.75, SEA = -46;
  const along = (x, z) => x * dpx + z * dpz, across = (x, z) => x * rtx + z * rtz;
  const pathY = s => s > 0 ? .07 * Math.min(s, 80) : .02 * Math.max(s, -60);
  const onPath = (s, l, y) => [dpx * s + rtx * l, pathY(s) + (y || 0), dpz * s + rtz * l];
  const at = (azDeg, r) => [Math.sin(azDeg * DEG) * r, -Math.cos(azDeg * DEG) * r];
  const FIG = { x: 0, z: -1.9 }; FIG.y = pathY(along(FIG.x, FIG.z));
  const head = new THREE.Vector3(FIG.x, FIG.y + 1.5, FIG.z + .02);

  // headlands standing in the fjord: centre, half-lengths, turn, height
  const ISLES = [[at(33, 520), 215, 170, .5, 100], [at(37, 960), 430, 300, .2, 150], [at(-13, 1060), 560, 170, -.35, 62], [at(3, 2100), 700, 260, .1, 90]];
  function isle(x, z, grow) {
    let top = 0;
    for (const I of ISLES) {
      const dx = x - I[0][0], dz = z - I[0][1], c = Math.cos(I[3]), s = Math.sin(I[3]), u = (dx * c + dz * s) / (I[1] * grow), v = (-dx * s + dz * c) / (I[2] * grow), d2 = u * u + v * v;
      if (d2 < 1) top = Math.max(top, (1 - d2) * (1 - d2) * I[4]);
    }
    return top;
  }
  // kind: 0 road, 1 the hill behind us, 2 the slope down to the shore, 3 headland, 4 far shore, 5 under water
  function info(x, z) {
    const s = along(x, z), l = across(x, z), py = pathY(clamp(s, -60, 80)), r = Math.hypot(x, z);
    let h, kind;
    if (l < -HW) { const q = -l - HW; kind = 1; h = py + q * .5 * (1 - .4 * smooth(60, 260, q)) + 1.6 * noise(x * .03, z * .03) * smooth(0, 12, q) + 14 * noise(x * .004 + 7, z * .004) * smooth(20, 200, q); }
    else if (l <= HW) { kind = 0; h = py; }
    else { const q = l - HW; kind = 2; h = py - q * .1 - Math.min(q, 30) * .12 - (py - SEA + 2) * smooth(3, 150, q) + 2.2 * noise(x * .025 + 3, z * .025) * smooth(0, 20, q) * (1 - smooth(105, 150, q)); }
    const it = isle(x, z, 1);
    if (it > 0) { const top = SEA - 5 + (it + 5) * (1 + .22 * noise(x * .006, z * .006)); if (top > h) { h = top; kind = 3; } }
    if (l > 0 && r > 2500) { const top = SEA - 4 + (120 + 140 * (noise(x * .0009, z * .0009) * .5 + .5)) * smooth(2600, 3050, r); if (top > h) { h = top; kind = 4; } }
    if (h < SEA) kind = 5;
    return { h, kind, s, l, r };
  }
  const landH = (x, z) => Math.max(info(x, z).h, SEA);
  // the water's own slow current: it runs along our shore and wraps every headland
  const psiW = (x, z) => 70 * noise(x * .0016 + 3, z * .0016 - 2) + 26 * noise(x * .0042 + 9, z * .0042) + across(x, z) * .06 + isle(x, z, 1.7) * .9;
  const OVAL = at(13, 560);
  function oval(x, z) { const dx = x - OVAL[0], dz = z - OVAL[1], c = Math.cos(-.17), s = Math.sin(-.17), u = (dx * c + dz * s) / 190, v = (-dx * s + dz * c) / 400; return sat(1.15 - u * u - v * v); }
  // the line the film flies out along; paint is laid finer beside it
  const LANE = dirOf(8 * DEG, 0);
  const laneDist = (x, z) => { const t = clamp(x * LANE.x + z * LANE.z, 120, 1000); return Math.hypot(x - LANE.x * t, z - LANE.z * t); };

  const DEEP = [0x0f1a3a, 0x16284f, 0x1e3a6a, 0x25477c, 0x0b1228].map(hex), MID = [0x3b5f8e, 0x4e77a2, 0x2e4e7e].map(hex);
  const PALE = [0xe9d9a0, 0xd9c98e, 0xc7c9a0, 0xa9b9a8, 0xf0e2b4].map(hex), FIRE = [0xc2542a, 0xd9792f, 0xe0a040].map(hex);
  const SLOPE = [0x1b2a4a, 0x23406a, 0x2e5a5a, 0x3a6a4a, 0x5a4a2e, 0x7a5a30, 0x141c34].map(hex), HILL = [0x1a2a22, 0x24382a, 0x3a3a22, 0x2a2030, 0x12181c].map(hex);
  const ISLE = [0x0a0f24, 0x0c1430, 0x121e44, 0x1a2c5e, 0x24407a, 0x35589a].map(hex), FAR = [0x223660, 0x2a4478, 0x3a5a92, 0x4f74a8].map(hex);
  const PLANK = [0xb8642a, 0xc9772f, 0x9a4e22, 0xd99a45, 0x7a3a1c, 0x5b3a5e, 0x3f4f7e, 0xe0b86a].map(hex);
  const ROBE = [0x0a0c18, 0x0e1124, 0x161b36, 0x1f2748, 0x2a2440, 0x3a3350, 0x4a3a2a].map(hex);
  const SKIN = [0xc9b78d, 0xb5a274, 0xd6c8a2, 0xa8986c, 0xbfae84].map(hex), SHADE = [0x8e8f74, 0x7f8a86, 0x6f7a6a].map(hex), INK = hex(0x1c120c);

  const tris = { p: [], c: [] };
  const tri = (a, b, c, col) => { tris.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let i = 0; i < 3; i++) tris.c.push(col[0], col[1], col[2]); };
  const quad = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
  const lamps = { pos: [], glow: [], fx: [] };

  // ---- the land and the water, laid in rings round the eye so that every stroke looks the same size from where he stood
  function paintWorld(S) {
    const g = 1.12, N = 52, dth = TAU / N;
    for (let r0 = 1.2; r0 < 3900; r0 *= g) for (let k = 0; k < N; k++) {
      const rm = r0 * Math.sqrt(g), thm = (k + .5) * dth, lc = across(Math.sin(thm) * rm, -Math.cos(thm) * rm);
      const len0 = clamp(rm * .05, .3, 190), wid0 = len0 * .26, area = r0 * r0 * (g * g - 1) / 2 * dth;
      const want = (lc < -HW - rm * .1 ? 1.2 : 1.95) * Q.land * area / (len0 * wid0 * .8);
      let n = Math.floor(want); if (rnd() < want - n) n++;
      for (let i = 0; i < n; i++) {
        const r = r0 * Math.pow(g, rnd()), th = (k + rnd()) * dth, x = Math.sin(th) * r, z = -Math.cos(th) * r, p = info(x, z);
        if (p.kind === 0 && p.s > -96 && p.s < 152) continue;            // the planks have the road to themselves
        const fine = Math.min(1, (5 + laneDist(x, z) * .5) / len0), len = len0 * fine * rr(.8, 1.2), wid = wid0 * fine * rr(.85, 1.2), near = r < 60;
        if (p.kind === 5) { water(S, x, z, r, len, wid, wid0 * fine); continue; }
        const e = Math.max(.6, len * .25), hx = (landH(x + e, z) - landH(x - e, z)) / (2 * e), hz = (landH(x, z + e) - landH(x, z - e)) / (2 * e);
        let tx = -hz, tz = hx; const gl = Math.hypot(tx, tz);
        if (gl < .02) { const a = rnd() * TAU; tx = Math.cos(a); tz = Math.sin(a); } else { tx /= gl; tz /= gl; }
        const lane = Math.floor(p.h / (wid0 * .9) + noise(x * .02, z * .02) * 2 + (rnd() - .5) * .5), h = h2(lane, 77);
        let col;
        if (p.kind === 1) col = HILL[(h * HILL.length) | 0];
        else if (p.kind === 2 || p.kind === 0) {
          // below the rail the brush swirls: blue, green and earth, one ribbon each
          const sw = noise(x * .012 + 5, z * .012), a = sw * 2.4; const c = Math.cos(a), s = Math.sin(a), ox = tx; tx = tx * c - tz * s; tz = ox * s + tz * c;
          col = mix3(SLOPE[(h * SLOPE.length) | 0], DEEP[1], smooth(70, 120, p.l - HW) * .6);
        }
        else if (p.kind === 3) col = mix3(ISLE[Math.min(5, (h * h * 5.3) | 0)], ISLE[4], sat((p.h - SEA) / 150) * .35);
        else col = FAR[(h * FAR.length) | 0];
        S.add(x, p.h + .2, z, tx, (rnd() - .5) * .14, tz, tone(col, 1, .08), len, wid, near ? -3 : len * .03);
      }
    }
    // extra paint along the film's line over the water, so it holds up when you are a brush's width above it
    for (let i = 0, n = Math.round(30000 * Q.land); i < n; i++) {
      const t = rr(130, 1000), off = (rnd() + rnd() + rnd() - 1.5) * 46, x = LANE.x * t - LANE.z * off, z = LANE.z * t + LANE.x * off, p = info(x, z);
      if (p.kind !== 5) continue;
      const len = rr(3.4, 7.2) * (1 + Math.abs(off) * .02);
      water(S, x, z, Math.hypot(x, z), len, len * .26, len * .26);
    }
  }
  function water(S, x, z, r, len, wid, laneW) {
    const e = Math.max(1, len * .3), gx = (psiW(x + e, z) - psiW(x - e, z)) / (2 * e), gz = (psiW(x, z + e) - psiW(x, z - e)) / (2 * e);
    const lane = Math.floor(psiW(x, z) / (laneW * .17) + (rnd() - .5) * .4), h = h2(lane, 91), ov = oval(x, z);
    let col;
    if (h < ov * .92) col = pick(PALE);                                   // the pale water in the middle of the fjord
    else if (h > .93 - smooth(1500, 3200, r) * .3) col = pick(FIRE);      // the sky's fire, lying on it
    else col = h2(lane, 3) < .6 ? pick(DEEP) : pick(MID);
    col = mix3(col, DEEP[4], smooth(260, 110, across(x, z)) * .45);       // darker in under our own hill
    S.add(x, SEA + rnd() * .5, z, gz, 0, -gx, tone(col, 1, .08), len, wid, r < 60 || len < 9 ? -3 : len * .03, len * .9);
  }

  // ---- the road of planks, and its railing
  function road(S) {
    for (let s = -96; s < 152; s += 4) quad(onPath(s, -HW, -.06), onPath(s + 4, -HW, -.06), onPath(s + 4, HW, -.06), onPath(s, HW, -.06), hex(0x24140c));
    for (let i = 0, n = Math.round(4600 * (.6 + .4 * Q.land)); i < n; i++) {
      const s = -96 + Math.pow(rnd(), 1.25) * 248 * (rnd() < .5 ? 1 : .45), l = rr(-HW, HW), board = Math.floor((l + HW) / .29), b = h2(board, 7);
      let col = PLANK[(b * 5) | 0];
      if (rnd() < .22) col = PLANK[5 + ((rnd() * 3) | 0)];               // streaks of violet, blue and straw dragged along the boards
      const [x, y, z] = onPath(s, l, .03), up = s > 0 && s < 80 ? .07 : 0;
      S.add(x, y, z, dpx + (rnd() - .5) * .03, up, dpz + (rnd() - .5) * .03, tone(col, lerp(.8, 1.08, smooth(-HW, HW, l)), .1), rr(1.7, 3.6), rr(.11, .27), -1);
    }
    const RAIL = [0xb8642a, 0xd08a3a, 0x8a4a22, 0x5b3a5e, 0xe0b060, 0x3f4f7e].map(hex), dark = hex(0x20120a);
    for (let s = -96; s < 152; s += 2.6) {
      const a = onPath(s, HW - .07, 0), b = onPath(s, HW + .07, 0), up = [0, 1.12, 0];
      quad(a, b, [b[0], b[1] + up[1], b[2]], [a[0], a[1] + up[1], a[2]], dark);
      for (let i = 0; i < 4; i++) { const p = onPath(s + (rnd() - .5) * .08, HW, rr(.2, .95)); S.add(p[0], p[1], p[2], 0, 1, 0, tone(pick(RAIL), .8, .12), rr(.5, .9), rr(.1, .15)); }
    }
    [.36, .71, 1.06].forEach((hgt, j) => {
      for (let s = -96; s < 152; s += 2.6) quad(onPath(s, HW, hgt - .07), onPath(s + 2.6, HW, hgt - .07), onPath(s + 2.6, HW, hgt + .07), onPath(s, HW, hgt + .07), dark);
      for (let s = -96; s < 152; s += rr(.55, 1.0)) {
        const p = onPath(s, HW, hgt + (rnd() - .5) * .04), up = s > 0 && s < 80 ? .07 : 0, col = rnd() < .2 ? RAIL[3 + ((rnd() * 3) | 0)] : RAIL[(h2((s / 5) | 0, j) * 3) | 0];
        S.add(p[0], p[1], p[2], dpx, up, dpz, tone(col, 1, .12), rr(1.5, 2.6), rr(.12, .17), -2);
        if (rnd() < .5) { const q = onPath(s, HW, hgt - .09); S.add(q[0], q[1], q[2], dpx, up, dpz, tone(INK, 1, .2), rr(1.4, 2.2), .05, -2); }
      }
    });
  }

  // ---- the one who stopped
  function figure(S) {
    const fx = FIG.x, fz = FIG.z, y0 = FIG.y, H = 1.27;
    const cx = t => fx + .085 * Math.sin(t * 5.4 + .9) * (1 - .45 * t), cz = t => fz + .02 * Math.sin(t * 3.7);
    const sway = t => .004 + .011 * t;
    for (let t = .02; t < 1; t += .03) S.add(cx(t), y0 + t * H, cz(t), 0, 1, 0, tone(ROBE[0], 1, .2), .26, lerp(.24, .15, t), sway(t));      // a solid heart
    for (let i = 0; i < 1300; i++) {
      const t = Math.pow(rnd(), .8), a = rnd() * TAU, r = lerp(.155, .1, Math.pow(t, .8)) * (1 + .1 * Math.sin(t * 9 + a * 2));
      const lane = Math.floor(a * 6 / TAU + t * 7 + rnd() * .3), h = h2(lane, 501), sw = .3 * Math.sin(t * 6 + a);
      let col = ROBE[(h * 5) | 0]; if (Math.sin(a) > .3 && h > .76) col = ROBE[5 + ((rnd() * 2) | 0)];
      S.add(cx(t) + Math.cos(a) * r, y0 + t * H, cz(t) + Math.sin(a) * r * .72, -Math.sin(a) * sw + (cx(t + .02) - cx(t)) * 30, -1, Math.cos(a) * sw, tone(col, 1, .12), rr(.1, .2), rr(.03, .05), sway(t));
    }
    // the head: a bare skull, broad above and narrow at the jaw, laid in small close strokes so it reads as bone, not hair
    const hx = head.x, hy = head.y, hz = head.z, HS = .0035;
    const headR = v => .099 * (.60 + .40 * smooth(-1, .15, v)) * (1 - .12 * smooth(.5, 1, v));
    const rim = v => headR(v) * Math.sqrt(Math.max(0, 1 - v * v * .96));
    for (let i = 0; i < 70; i++) { const v = rr(-.8, .8); S.add(hx + rr(-.02, .02), hy + v * .15, hz + rr(-.01, .03), 1, 0, 0, tone(SKIN[0], .96, .03), rim(v) * 1.5, .06, HS); }    // bone under the paint
    for (let i = 0; i < 1700; i++) {
      const v = rr(-1, 1), a = rnd() * TAU, r = rim(v), nx = Math.cos(a), nz = Math.sin(a);
      const lane = Math.floor(v * 7 + rnd() * .4), h = h2(lane, 611);
      let col = SKIN[(h * 3) | 0];
      if (Math.abs(nx) > .74 && nz > -.2) col = mix3(col, pick(SHADE), .55); else if (nz < -.25) col = tone(col, .72, 0);
      S.add(hx + nx * r, hy + v * .168, hz + nz * r * 1.05, -nz, (rnd() - .5) * .3, nx, tone(col, 1, .035), rr(.026, .042), rr(.012, .018), HS);
    }
    for (let i = 0; i < 90; i++) { const a = rnd() * TAU; S.add(hx + Math.cos(a) * .042, y0 + rr(1.25, 1.37), hz + Math.sin(a) * .038, 0, 1, 0, tone(pick(SHADE), .8, .1), .05, .022, HS); }    // neck
    // everything on the face stands a finger's width proud of the skull, so it is never painted over
    const face = (dx, dy, tx, ty, col, len, wid, lift) => { const r = rim(dy / .168); S.add(hx + dx, hy + dy, hz + Math.sqrt(Math.max(0, r * r - dx * dx)) * 1.05 + (lift || .03), tx, ty, 0, col, len, wid, HS); };
    for (let v = -.98; v < .98; v += .05) for (const sg of [-1, 1]) S.add(hx + sg * (rim(v) + .004), hy + v * .168, hz + .012, sg * (rim(v + .04) - rim(v)) * 4, 1, 0, tone(INK, 1.3, .2), .036, .011, HS);   // the line round it
    for (const sg of [-1, 1]) {
      const ex = sg * .039, ey = .034;                                    // eyes: two small rings, each with its dot
      for (let j = 0; j < 14; j++) { const a = j / 14 * TAU; face(ex + Math.cos(a) * .0205, ey + Math.sin(a) * .0205, -Math.sin(a), Math.cos(a), tone(INK, .9, .15), .013, .0085, .034); }
      for (let j = 0; j < 6; j++) face(ex + rr(-.008, .008), ey + rr(-.008, .008), 1, 0, tone(hex(0xe6dcba), 1, .04), .017, .013, .03);
      face(ex + sg * .001, ey - .002, 1, 0, INK, .0115, .0105, .038);
      face(sg * .011, -.03, 0, 1, tone(INK, 1, .2), .014, .0065);         // nostrils
      for (let j = 0; j < 7; j++) face(sg * rr(.04, .066), rr(-.1, -.02), .2 * sg, 1, tone(pick(SHADE), .82, .1), .034, .011, .02);   // hollow cheeks
    }
    for (let j = 0; j < 20; j++) { const a = j / 20 * TAU; face(Math.cos(a) * .027, -.094 + Math.sin(a) * .046, -Math.sin(a) * .58, Math.cos(a), tone(hex(0x3a2212), 1, .2), .019, .009, .034); }   // the open mouth
    for (let j = 0; j < 26; j++) { const u = rr(-1, 1), w = rr(-1, 1); if (u * u + w * w < 1) face(u * .019, -.094 + w * .036, 0, 1, hex(0x0c0706), .022, .013, .03); }
    // arms up, hands pressed to the sides of the head
    const tube = (a, b, r, n, pal) => { for (let i = 0; i < n; i++) { const t = rnd(), an = rnd() * TAU, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      S.add(a[0] + d[0] * t + Math.cos(an) * r, a[1] + d[1] * t + Math.sin(an) * r * .4, a[2] + d[2] * t + Math.sin(an) * r, d[0], d[1], d[2], tone(pick(pal), 1, .12), rr(.07, .12), rr(.026, .04), sway(.9)); } };
    for (const sg of [-1, 1]) {
      const sh = [cx(1) + sg * .1, y0 + 1.23, fz], el = [fx + sg * .2, y0 + 1.02, fz + .06], wr = [hx + sg * .135, hy - .13, hz + .07];
      tube(sh, el, .042, 110, ROBE.slice(0, 5)); tube(el, wr, .036, 150, ROBE.slice(1, 6));
      const px = hx + sg * .108, py = hy - .025, pz = hz + .072, lean = -sg * .26, hw = .023, hh = .098;
      for (let i = 0; i < 300; i++) {
        const u = rr(-1, 1), w = rr(-1, 1); if (u * u + w * w > 1) continue;
        S.add(px + u * hw + w * lean * hh, py + w * hh, pz + (1 - u * u) * .012, lean, 1, 0, tone(SKIN[(rnd() * 3) | 0], 1.05, .04), rr(.02, .03), rr(.008, .012), HS);
      }
      for (let j = 0; j < 30; j++) { const a = j / 30 * TAU; S.add(px + Math.cos(a) * (hw + .003) + Math.sin(a) * lean * hh, py + Math.sin(a) * (hh + .004), pz + .02, -Math.sin(a) * .25 + lean, Math.cos(a), 0, tone(INK, 1.4, .2), .022, .007, HS); }
      for (let j = -1; j <= 1; j += 2) for (let w = .2; w < .95; w += .15) S.add(px + j * .008 + w * lean * hh, py + w * hh, pz + .026, lean, 1, 0, tone(INK, 1.7, .2), .022, .004, HS);   // fingers
    }
  }
  // ---- the two who walked on
  function man(S, s, l, hgt, mark) {
    const [x, y, z] = onPath(s, l, 0), MEN = [0x0d1022, 0x1b2140, 0x2a3158, 0x12162e, 0x3a3a52].map(hex);
    for (let t = .03; t < .9; t += .06) S.add(x, y + t * hgt, z, 0, 1, 0, MEN[0], .4, lerp(.38, .3, t), .008);
    for (let i = 0; i < 260; i++) {
      const t = rnd(), a = rnd() * TAU, r = lerp(.2, .16, t) * (1 + .08 * Math.sin(t * 8 + a)), h = h2(Math.floor(a * 5 / TAU + t * 5), mark);
      S.add(x + Math.cos(a) * r, y + t * hgt * .82, z + Math.sin(a) * r * .8, 0, -1, 0, tone(MEN[(h * 4) | 0], 1, .12), rr(.18, .32), rr(.05, .08), .008);
    }
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, v = rr(-1, 1), k = Math.sqrt(1 - v * v); S.add(x + Math.cos(a) * .1 * k, y + hgt * .875 + v * .11, z + Math.sin(a) * .1 * k, 0, 1, 0, tone(MEN[4], .9, .15), .1, .04, .008); }
    for (let i = 0; i < 44; i++) { const a = rnd() * TAU; S.add(x + Math.cos(a) * .095, y + hgt * rr(.95, 1.05), z + Math.sin(a) * .095, 0, 1, 0, tone(MEN[0], 1, .2), .14, .045, .008); }      // the hat
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; S.add(x + Math.cos(a) * .15, y + hgt * .945, z + Math.sin(a) * .15, -Math.sin(a), 0, Math.cos(a), MEN[0], .1, .03, .008); }       // and its brim
  }
  // ---- two ships riding in the fjord
  function ship(S, x, z, hd, L) {
    const hx = Math.sin(hd), hz = -Math.cos(hd), wood = [0x1a120e, 0x2a1c14, 0x3a2a1c, 0x0e0a0a].map(hex);
    for (let i = 0, n = Math.round(L * 2.7); i < n; i++) { const t = rr(-.5, .5); S.add(x + hx * L * t + rr(-2, 2), SEA + rr(.4, 3.2) * (L / 30) * (1 - t * t * 1.6), z + hz * L * t + rr(-2, 2), hx, 0, hz, tone(pick(wood), 1, .15), rr(3.5, 6.5), rr(.8, 1.3), .03); }
    for (const m of [-.26, .05, .3]) {
      const mx = x + hx * L * m, mz = z + hz * L * m, top = rr(.6, .78) * L;
      for (let y = 2; y < top; y += 2.2) S.add(mx, SEA + y, mz, 0, 1, 0, tone(wood[1], 1, .2), 3.6, .42, .04);
      for (const yy of [.45, .72]) for (let u = -1; u <= 1; u += .5) S.add(mx + hx * u * 3.4, SEA + top * yy, mz + hz * u * 3.4, hx, 0, hz, tone(u === 0 ? wood[2] : hex(0xcdbf96), .9, .15), 3.4, .55, .04);
    }
    for (let i = 0; i < 14; i++) S.add(x + rr(-3, 3), SEA + .3, z + rr(-3, 3) + 9 + i * 1.6, 0, 0, 1, tone(pick(PALE), .8, .1), rr(3, 6), .7, -3, 2);     // their lights on the water
    lamps.pos.push(x, SEA + 4.5, z); lamps.glow.push(11, .5, .34, .14); lamps.fx.push(1, 0, 0, 0);
  }

  // ---- its sky: bands of fire that never lie still
  const sunDir = dirOf(12 * DEG, -5 * DEG);
  const Sky = createSky({
    rnd, U: LAND_U, sun: sunDir, key: sunDir, noise: [9.5, 2.3, 3.2, 5.6], lane: 1.05, len: [3.4, 6.8], wid: [.5, .95], travel: 3.8, cycle: 14,
    light: 'return .2 + .6*exp(-pow((phd - 2.5)/3.2, 2.)) + .25*exp(-pow((phd - 12.)/6., 2.));',
    // Elevation picks the band, the lane picks the tube. A few lanes are not fire at all but slate blue.
    palette: `
vec3 fire(float e){ return ramp6(clamp(e/26., 0., 1.), vec3(.953,.835,.447), vec3(.945,.690,.243), vec3(.910,.478,.165), vec3(.847,.286,.141), vec3(.722,.180,.118), vec3(.478,.102,.110)); }
vec3 above(float e){ return ramp6(clamp((e - 24.)/60., 0., 1.), vec3(.478,.102,.110), vec3(.330,.090,.150), vec3(.200,.095,.200), vec3(.110,.090,.220), vec3(.065,.075,.200), vec3(.040,.055,.160)); }
float amountAt(vec3 d){ return uA; }
float glowOf(float glow, float tint){ return 0.; }
vec3 skyColor(float h, float jit, float light, float glow, float tint, float dusk, vec3 d){
  float e = degrees(asin(clamp(d.y, -1., 1.)));
  float ee = e + (h - .5)*10. + jit*34.;                                   // lanes wander between neighbouring bands
  vec3 c = mix(fire(max(ee, 0.)), above(ee), smoothstep(21., 30., e));
  c = mix(c, vec3(.976,.890,.560), (1. - smoothstep(.05, .11, h))*smoothstep(15., 2., e)*.85);      // the last of the sun, low down
  float cold = smoothstep(.83, .88, h)*(.5 + .5*smoothstep(2., 16., e));
  c = mix(c, mix(vec3(.40,.52,.63), vec3(.16,.22,.38), smoothstep(5., 22., e)), cold);              // the cold showing through
  vec3 night = mix(vec3(.105,.095,.225), vec3(.045,.055,.165), smoothstep(0., 40., e));
  float k = clamp(dusk*1.25*smoothstep(-8., 24., e + dusk*34. - 10.), 0., 1.);                        // dusk puts the fire out from the top down
  return mix(c, mix(night, c*vec3(.5, .28, .42), .22), k);
}
vec3 skyAccent(vec3 c, float r, float glow, float dusk){ return c; }
vec3 skyUnder(float light, float glow, float tint, float dusk, vec3 d){ return skyColor(.5, 0., light, 0., 0., dusk, d)*.6; }` });
  Sky.cell(PAINT.ray(.80, .90), 8, 1, -1, { slope: .8, inflow: .1 });
  Sky.cell(PAINT.ray(.22, .80), 6, -1, -1, { slope: -.8, inflow: .1 });
  [[-70, 14, 9, 1], [95, 22, 11, -1], [170, 16, 8, 1], [-140, 30, 10, -1]].forEach(s => Sky.cell(dirOf(s[0] * DEG, s[1] * DEG), s[2], s[3], -1, { slope: s[3] * .8, inflow: .12 }));

  const scene = new THREE.Scene();
  let total = 0;
  function build() {
    const S = new Strokes(Math.round(250000 * Q.land + 60000));
    paintWorld(S); road(S); figure(S);
    man(S, 11.2, -.35, 1.84, 31); man(S, 12.7, .32, 1.78, 32);
    const s1 = at(5.2, 700), s2 = at(11.4, 790);
    ship(S, s1[0], s1[1], 1.2, 44); ship(S, s2[0], s2[1], 1.5, 36);
    for (let i = 0; i < 13; i++) { const p = at(rr(-8, 16), rr(2640, 2760)); lamps.pos.push(p[0], SEA + rr(6, 26), p[1]); lamps.glow.push(rr(30, 46), .42, .26, .1); lamps.fx.push(1, 0, 0, 0); }   // the town across the water

    // the dark ground under it all: rings round the eye, finest where he stood
    const NR = 86, NT = 112, pos = new Float32Array((NR + 1) * NT * 3), col = new Float32Array((NR + 1) * NT * 3), idx = [], kc = [0x24140c, 0x0c1612, 0x0c1424, 0x070b1c, 0x141e3c, 0x081028].map(hex);
    for (let j = 0, k = 0; j <= NR; j++) for (let i = 0; i < NT; i++, k += 3) {
      const r = .5 * Math.pow(4400 / .5, j / NR), th = i / NT * TAU, x = Math.sin(th) * r, z = -Math.cos(th) * r, p = info(x, z), c = kc[p.kind];
      pos[k] = x; pos[k + 1] = Math.max(p.h, SEA) - .35; pos[k + 2] = z; col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2];
    }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NT; i++) { const a = j * NT + i, b = j * NT + (i + 1) % NT; idx.push(a, a + NT, b, b, a + NT, b + NT); }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.setIndex(idx);
    const ground = new THREE.Mesh(gg, groundMat(LAND_U)); ground.frustumCulled = false; scene.add(ground);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.p), 3)); bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tris.c), 3));
    const built = new THREE.Mesh(bg, groundMat(LAND_U)); built.frustumCulled = false; scene.add(built);
    const skirt = new THREE.Mesh(new THREE.CircleGeometry(14000, 48), new THREE.MeshBasicMaterial({ color: 0x081028 }));
    skirt.rotation.x = -Math.PI / 2; skirt.position.set(0, SEA - 1.2, 0); scene.add(skirt);
    scene.add(S.mesh(strokeMat(false, LAND_U)));
    const lg = quadGeo();
    lg.setAttribute('aPos', inst(new Float32Array(lamps.pos), 3)); lg.setAttribute('aGlow', inst(new Float32Array(lamps.glow), 4)); lg.setAttribute('aFx', inst(new Float32Array(lamps.fx), 4));
    lg.instanceCount = lamps.pos.length / 3;
    const lm = new THREE.Mesh(lg, glowMat(true, LAND_U)); lm.frustumCulled = false; lm.renderOrder = 5; scene.add(lm);
    total = S.n;
  }

  // ---- what it does
  let now = 0, hour = 0, hourT = 0, dread = .4, beat = 0, lastBeat = -1, shockT = -1, boost = 0;
  // The scream leaves the figure and goes out through everything that grows or flows, and through the sky.
  function scream(from, origin) {
    const o = origin || head;
    LAND_U.uShock.value.set(o.x, o.y, o.z, 0); shockT = 0; boost = origin ? .4 : 1;
    const d = o.clone().sub(from);
    if (d.length() < 1.3) d.copy(dirOf(0, 0)); else d.normalize();
    d.y = Math.max(d.y, -.22); d.normalize();
    Sky.wave(d, origin ? 6 : 11, 58, 7, 1.5);
    if (!origin) Sound.howl();
  }
  function hitPoint(o, d) {
    for (let s = 1; s < 4200; s *= 1.05) { const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s; if (y > 600) return null; if (y < landH(x, z)) return new THREE.Vector3(x, landH(x, z), z); }
    return null;
  }

  function stops() {
    const V = (x, y, z) => new THREE.Vector3(x, y, z), P = (s, l, y) => V(...onPath(s, l, y)), eye = PAINT.eye;
    const look = (from, to, fov) => View.pose(from, to.clone().sub(from), fov);
    const sh = at(8.3, 745);
    return [
      { kick: 'Ekeberg, above Kristiania · 1893', title: 'A walk at sunset',
        body: 'Munch wrote the moment down in Nice in January 1892. He had been walking along the road with two friends when the sun set and the sky turned red as blood. He stopped, tired, and leaned on the railing. His friends walked on. He stood there trembling, and felt what he called “an infinite scream passing through nature.”',
        pose: { pos: eye.clone(), az: 0, el: PAINT.pitch, fov: 62 * DEG } },
      { kick: 'Foreground', title: 'The one who stopped', name: 'The figure', at: head.clone().add(V(0, .25, 0)),
        body: 'The figure is not making the scream. It is hearing it, hands pressed over its ears. Munch stripped away hair, age and sex until only the reaction was left. One suggestion is that he remembered a Peruvian mummy, knees drawn up and hands to its face, shown in Paris in 1889. Click the figure, or press Scream, and watch it leave.',
        pose: look(V(.62, FIG.y + 1.62, -.72), head, 46) },
      { kick: 'Far end of the road', title: 'The two who walked on', name: 'His friends', at: P(12, 0, 2.3),
        body: 'They are the most ordinary thing in the picture: two men in hats, their backs to us, already out of earshot. Whatever is happening is happening to one person only. The railing runs straight to them like a ruled line while everything beyond it bends.',
        pose: look(P(5.2, -.5, 1.75), P(12, 0, 1.3), 40) },
      { kick: 'Under your feet', title: 'The road', name: 'The road', at: P(-5, -.6, .3),
        body: 'The place is real. The road climbs Ekeberg hill on the east side of the city then called Kristiania, now Oslo. At the foot of the hill stood the asylum where his sister Laura was a patient. He painted the picture on plain cardboard, in tempera and crayon, 91 by 73.5 centimetres.',
        pose: look(P(-7, -.9, .95), P(6, .3, 1.5), 66) },
      { kick: 'Upper half', title: 'The sky like blood', name: 'The sky', sky: PAINT.ray(.5, .86),
        body: 'Why was the sky that colour? In 2004 a group of astronomers argued he was remembering the lurid twilights that followed the eruption of Krakatoa in 1883, seen across Norway that winter. Others point to rare mother-of-pearl clouds. He may simply have painted how it felt. Run the cursor through it.',
        pose: View.pose(eye, PAINT.ray(.5, .88), 44) },
      { kick: 'Below the rail', title: 'The fjord', name: 'The fjord', at: V(sh[0], SEA + 24, sh[1]),
        body: 'The water is the Oslofjord, with two ships at anchor and the town across it. He gave it no horizon you could trust: hill, shore and water are one swirling ribbon of blue. The picture was first shown in Berlin under the German title Der Schrei der Natur, the scream of nature.',
        pose: look(V(46, 22, -66), V(sh[0], SEA, sh[1]), 56) },
      { kick: 'Top left corner', title: 'Painted by a madman', name: 'The inscription', sky: PAINT.ray(.2, .93),
        body: 'In the red of the sky, top left, there is a line in pencil: “Can only have been painted by a madman.” For a century it was taken for vandalism. In 2021 the National Museum of Norway compared it with his letters under infrared light and concluded that Munch wrote it himself.',
        pose: View.pose(eye, PAINT.ray(.22, .92), 30) },
      { kick: 'Afterwards', title: 'Four screams, two thefts',
        body: 'He made it four times: two paintings and two pastels, and then a lithograph so it could travel. This one was stolen from the National Gallery in Oslo on the opening day of the 1994 Winter Olympics and recovered three months later. Another was taken at gunpoint from the Munch Museum in 2004 and found in 2006. A pastel version sold in 2012 for nearly 120 million dollars.',
        pose: { pos: V(.5, 2.5, 3.1), az: -3 * DEG, el: -9 * DEG, fov: 66 * DEG } }
    ];
  }

  // ---- its film: the scream itself, out of him, across the fjord to the sky, and back
  const fm = {};
  function plan(key, marks) {
    Object.assign(fm, marks); const M = marks, eye = PAINT.eye;
    const aim = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; return [Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
    const mixv = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
    const lane = (r, y) => [LANE.x * r, y, LANE.z * r], mouth = [head.x, head.y - .092, head.z + .1];
    let t = 0;
    // 1. down the road toward him, the railing counting off on the right, slowing until his face fills the frame; then in at the mouth
    const A0 = onPath(-62, .15, 1.15), D1 = 2.5, [az0, el0] = aim(A0, mouth), L = Math.hypot(mouth[0] - A0[0], mouth[2] - A0[2]);
    const before = d => mixv(A0, mouth, 1 - d / L);                       // the point d metres short of his mouth
    for (let u = 0; u <= 1.0001; u += .06) {
      const g = 1 - Math.pow(1 - u, 2.2);
      key(t + u * D1, mixv(A0, before(1.15), g), az0, lerp(el0, -1 * DEG, smooth(.6, 1, u)), { fov: lerp(84, 56, smooth(.5, 1, u)), blur: 1, side: .9 * (1 - smooth(.55, .95, u)) });
    }
    t += D1; M.face = t - .3;
    key(t + .22, before(.9), az0, -1 * DEG, { fov: 54 });
    key(t + .42, before(.62), az0, -1 * DEG, { fov: 54 });
    key(t + .56, before(.05), az0, -1 * DEG, { fov: 70, dark: .9, blur: 1 });
    t += .56; M.mouth = t;
    // 2. in at the mouth and out of the back of his head: now the camera is the scream. Between the two friends, over the rail.
    const hd = AZP, p2 = [[onPath(3.4, .5, 1.62), .2, hd, -1, .85], [onPath(7.5, .15, 1.7), .42, hd, 0, 0], [onPath(11.9, -.02, 1.62), .62, hd, 0, 0],
      [onPath(19, .9, 2.9), .98, -9, 2, 0], [onPath(30, 6.5, 4.6), 1.5, 3, -4, 0]];
    p2.forEach((k, i) => key(t + k[1], k[0], i < 3 ? k[2] : k[2] * DEG, k[3] * DEG, { fov: 86, blur: 1, side: i < 3 ? 1 : .5, dark: k[4], roll: i === 3 ? .28 : i === 4 ? .2 : 0 }));
    M.men = t + .6; t += 1.5; M.rail = t - .4;
    // 3. down the hill a few metres off the grass, and out over the water a brush's width above it, between the ships
    const hug = (r, c) => lane(r, Math.max(landH(LANE.x * (r - 22), LANE.z * (r - 22)), landH(LANE.x * r, LANE.z * r), landH(LANE.x * (r + 22), LANE.z * (r + 22))) + c);
    const w = [[hug(95, 6.5), .8, -13], [hug(150, 6), 1.22, -11], [hug(205, 6.5), 1.6, -7], [lane(262, SEA + 5.6), 1.95, -3.5], [lane(330, SEA + 3.4), 2.32, -1.5], [lane(420, SEA + 2.8), 2.78, -.5], [lane(640, SEA + 2.8), 3.9, 0], [lane(740, SEA + 2.9), 4.35, 1], [lane(820, SEA + 4.2), 4.7, 5]];
    w.forEach((k, i) => key(t + k[1], k[0], 8 * DEG, k[2] * DEG, { fov: 88, blur: 1, side: i === 6 ? .7 : .2 }));
    M.water = t + 2.1; M.ships = t + 4.3; t += 4.7;
    // 4. up into the burning sky, one slow roll, and hang there in front of the great whorl
    const whorl = PAINT.ray(.80, .90), azW = azOf(whorl) / DEG, elW = elOf(whorl) / DEG;
    const up = [[lane(890, SEA + 13), .3, 8.5, 15, 86, .04], [lane(975, SEA + 52), .65, 9, 27, 78, .15], [lane(1090, SEA + 132), 1.15, lerp(9, azW, .45), 31, 62, .55], [lane(1140, SEA + 192), 1.9, azW, elW + 2, 46, .95], [lane(1150, SEA + 206), 2.5, azW, elW, 40, 1]];
    up.forEach(k => key(t + k[1], k[0], k[2] * DEG, k[3] * DEG, { fov: k[4], roll: TAU * smooth(.1, .95, k[5]), blur: .5 * (1 - k[5]), sz: .1 * k[5], punch: .22 * k[5] }));
    M.sky = t + 1.35; M.apex = t + 2.2; t += 2.5; fm.whorl = whorl;
    // 5. and then it is drawn back the way it came, backwards, to the one who heard it
    const back = [[lane(900, SEA + 170), 1.0, 20, 60], [lane(420, SEA + 95), 2.4, 3, 72], [lane(110, SEA + 62), 3.5, -5, 70], [[1.9, 3.0, -5.2], 4.3, -6.5, 66], [[.62, 2.12, -1.7], 4.9, -7, 63], [[eye.x, eye.y, eye.z], 5.6, -7, 62], [[eye.x, eye.y, eye.z], 6.05, -7, 62]];
    back.forEach((k, i) => key(t + k[1], k[0], lerp(azW, 0, smooth(0, 2, i)) * DEG, k[2] * DEG, { fov: k[3], roll: TAU, blur: i < 3 ? .9 : i === 3 ? .5 : 0, side: i === 3 ? .4 : 0 }));
    M.back = t + 4.3; M.rest = t + 4.8;
    const end = t + 6.05;
    return { end, cues: [0, M.mouth], lines: [
      [.4, M.face - .1, 'It was only a walk along the road at sunset,'],
      [M.face + .2, M.water - .2, 'until something went out of him,'],
      [M.water + .1, M.apex - 1.6, 'over the rail and across the fjord,'],
      [M.apex - 1.3, M.back - 1.5, 'as far as the burning sky,'],
      [M.back - 1.1, end + 2.2, 'and came back to the only one who heard it.']] };
  }

  const art = {
    id: 'scream', title: 'The Scream', by: 'Edvard Munch', life: 'Norwegian, 1863–1944',
    meta: 'Kristiania (Oslo), 1893', medium: 'Tempera and crayon on cardboard, 91 × 73.5 cm',
    paint: PAINT, fov: 62, near: .07, lean: [.3, .13], sky: Sky, scene, landH, ceiling: 240, floor: .85,
    pace: h => clamp(h * 1.1, 2.4, 70),
    init(renderer) { Sky.init(renderer); build(); },
    get strokes() { return Sky.count + total; },
    update(dt, time, focus) {
      now = time;
      hour += (hourT - hour) * (1 - Math.exp(-dt * 2.2)); if (Math.abs(hour - hourT) < 1e-4) hour = hourT;
      // a heartbeat runs under everything, and everything that grows or flows moves to it
      beat += dt * (50 + 72 * dread) / 60;
      const ph = beat % 1, pulse = Math.exp(-ph * 9) + .6 * Math.exp(-Math.pow((ph - .28) / .07, 2));
      if (focus && dread > .12 && Math.floor(beat) !== lastBeat) { lastBeat = Math.floor(beat); Sound.thump(dread); }
      if (shockT >= 0) { shockT += dt; LAND_U.uShock.value.w = shockT; if (shockT > 10) { shockT = -1; LAND_U.uShock.value.w = -1; } }
      boost *= Math.exp(-dt / 1.3);
      LAND_U.uTime.value = time; LAND_U.uFlame.value += dt * (.5 + dread * 1.5); LAND_U.uDawn.value = hour;
      LAND_U.uGust.value = dread * (.25 + .9 * pulse) + boost * 1.6;
      Sky.st.a = hour;
      Sky.update(dt, time);
    },
    get quiet() { return hour * .4; },
    clamp(p) { const r = Math.hypot(p.x, p.z); if (r > 560) { p.x *= 560 / r; p.z *= 560 / r; } },
    stops,
    hints: coarse
      ? ['Drag to look around. Pinch to move.', 'Tap the figure to let the scream out.', 'Tap the water or the hills to send a ripple through them.', 'Follow the scream to be carried with it.']
      : ['Drag to look around. Scroll to move, or use W A S D.', 'Run the cursor through the sky to push the paint.', 'Click the figure to let the scream out.', 'Click the water or the hills to send a ripple through them.', 'Follow the scream to be carried with it.'],
    dials: [
      { id: 'hour', label: 'The hour', value: 0, set(v) { hourT = v; return v < .1 ? 'sunset' : v < .42 ? 'afterglow' : v < .78 ? 'dusk' : 'nightfall'; } },
      { id: 'dread', label: 'The dread', value: calm ? .15 : .4, set(v) { dread = v; Sky.st.wind = .22 + v * 2.7; Sound.wind(v * .55); return v < .1 ? 'calm' : v < .32 ? 'uneasy' : v < .6 ? 'anxious' : v < .85 ? 'trembling' : 'unbearable'; } }
    ],
    extra: { label: 'Scream', enabled: () => shockT < 0 || shockT > 2.5, run: () => scream(View.cam.position) },
    click(o, d) {
      if (nearSeg(o, d, new THREE.Vector3(FIG.x, FIG.y, FIG.z), new THREE.Vector3(head.x, head.y + .18, head.z)) < .34) return scream(o);
      const hit = hitPoint(o, d);
      if (hit) return scream(o, hit);                                     // a ripple from wherever you touched the land or the water
      Sky.whirl(d, rnd() < .5 ? 12 : -12, 9);                             // or an eddy, dropped into the sky
    },
    score: { chords: [[37, 44, 52, 56, 63], [35, 42, 54, 57, 61], [40, 47, 52, 55, 62], [33, 45, 52, 56, 60]], air: 300 },
    ride: 'Follow the scream',
    film: {
      plan, dark: [.07, .008, .006],
      frame(T, v, m, once, alive) {
        Sky.st.gale = 1 + 1.2 * clamp(m.speed / 60, 0, 1);
        once('mouth', () => { scream(new THREE.Vector3(0, 1.95, 3)); Sound.whoosh(.5); });
        once('men', () => Sound.whoosh(.4));
        once('water', () => Sound.whoosh(.55));
        once('ships', () => Sound.whoosh(.35));
        once('sky', () => Sky.wave(fm.whorl, 9, 34, 7, 2.6));                // it arrives, and the sky takes it
        once('apex', () => !Music.playing && [49, 56, 61, 64, 68].forEach((n, i) => setTimeout(() => alive() && Sound.chime(n, Math.sin(i * 2) * .5, .26), i * 260)));
        once('back', () => Sound.whoosh(.4));
      },
      done() { Sky.st.gale = 1; }
    }
  };
  ARTS.push(art);
  return art;
})();
