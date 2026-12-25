  // ---- its valley
  const World = (() => {
  const scene = new THREE.Scene();
  const VAL = { x: 10, z: -110, r: 350 };
  const INK = hex(0x060b20);
  const st = { dawn: 0, gust: 0, wind: .3, bellAt: -1e4, flame: 0, wake: new THREE.Vector3(0, -9999, 0) };
  let total = 0;
  const bell = { base: new THREE.Vector3(), top: new THREE.Vector3() };
  const cyp = { base: new THREE.Vector3(), top: new THREE.Vector3() };
  let CHX = 0, CHZ = 0;

  // Flat-bottomed valley, ringed by the Alpilles. The range climbs toward the right of the canvas.
  function land(x, z) {
    const dx = x - VAL.x, dz = z - VAL.z, r = Math.hypot(dx, dz) + 1e-6, ux = dx / r, uz = dz / r;
    const rim = VAL.r + 55 * noise(ux * 1.6 + 5.2, uz * 1.6 - 2.1) + 25 * noise(ux * 3.7 - 1, uz * 3.7 + 8);
    const k1 = (r - rim) / 175, m = smooth(0, 1, k1) * (1 - .5 * smooth(1, 1.75, k1)), right = Math.max(0, ux);
    const amp = 70 + 26 * noise(ux * 2.1 - 3, uz * 2.1 + 9) + 46 * right;
    const roll = .74 + .26 * noise(x * .0065 + 11, z * .0065 + 4) + .10 * Math.sin(r * .028 + ux * 5);
    const m2 = smooth(0, 1, (r - rim - 190) / 200);
    const far = m2 * (64 + 38 * noise(ux * 2.9 + 1, uz * 2.9 + 6) + 22 * right);
    const floor = 2.2 * noise(x * .011, z * .011) + noise(x * .034 + 7, z * .034 - 3);
    return { h: floor * (1 - m * .5) + m * amp * roll + far, m, far: m2, r, crest: Math.max(0, 1 - Math.abs(k1 - 1.02) / .12) };
  }
  const landH = (x, z) => land(x, z).h;

  // The lane: down from the hills between dry-stone walls, past the cypress, along the village street, to the foot of the tower.
  const TOWER = paintGround(.432, .2);
  const road = (() => {
    const C = [[18, 215], [16, 150], [12, 105], [8, 55], [6, 5], [3, -40], [-2, -72], [-8, -97], [TOWER.x, TOWER.z + 10.5], [TOWER.x, TOWER.z - 6]], P = [];
    for (let i = 1; i < C.length - 2; i++) for (let k = 0; k < 24; k++) {
      const t = k / 24, a = C[i - 1], b = C[i], c = C[i + 1], d = C[i + 2], t2 = t * t, t3 = t2 * t;
      const f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      P.push({ x: f(0), z: f(1), s: 0 });
    }
    P.push({ x: C[C.length - 2][0], z: C[C.length - 2][1], s: 0 });
    for (let i = 1; i < P.length; i++) P[i].s = P[i - 1].s + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z);
    const len = P[P.length - 1].s;
    function at(s) {
      s = clamp(s, 0, len - 1e-3);
      let lo = 0, hi = P.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; }
      const a = P[lo], b = P[hi], l = b.s - a.s || 1, f = (s - a.s) / l;
      return { x: lerp(a.x, b.x, f), z: lerp(a.z, b.z, f), tx: (b.x - a.x) / l, tz: (b.z - a.z) / l };
    }
    function near(x, z) {
      let bd = 1e9, bi = 0;
      for (let i = 0; i < P.length; i++) { const dx = P[i].x - x, dz = P[i].z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; } }
      return { d: Math.sqrt(bd), s: P[bi].s };
    }
    const sAt = z => { for (let i = 0; i < P.length; i++) if (P[i].z <= z) return P[i].s; return len; };
    return { len, at, near, sAt };
  })();
  const S_STREET = road.sAt(-42);
  const EARTH = [0x4a3a24, 0x5c4a2c, 0x3a2e20, 0x6a5632, 0x2e2a2c, 0x3b4660].map(hex);
  const GOLD = [0xb07c26, 0xc8922c, 0x8f6520, 0xdcae3c, 0x6e4f1e].map(hex);
  const STONE = [0x4e6288, 0x5f7499, 0x3d4f74, 0x7286a6, 0x2f3e60, 0x66799a].map(hex);
  // Furrows: the ground has its own slow current for the brush to follow.
  const furrow = (x, z) => z * .55 + 30 * noise(x * .010 + 2, z * .010 - 5) + 10 * noise(x * .027, z * .027 + 1);

  const tone = (c, m, j) => { const k = m * (1 + (rnd() - .5) * 2 * j); return [c[0] * k * (1 + (rnd() - .5) * j), c[1] * k, c[2] * k * (1 + (rnd() - .5) * j)]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len3 = a => Math.hypot(a[0], a[1], a[2]);
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  const FIELD_D = [0x0c2140, 0x10305a, 0x153f66, 0x184c60].map(hex);
  const FIELD_M = [0x17495f, 0x1b5a5e, 0x236a5c, 0x1b3f7c, 0x2a5a9a].map(hex);
  const FIELD_L = [0x276e5c, 0x35805f, 0x2f68a8, 0x4a7fb8].map(hex);
  const HILLS = [0x0b1a4e, 0x2452a8, 0x2c63b8, 0x3a78c6, 0x5a93d0, 0x7fb0de].map(hex);
  const HAZE = hex(0x6c9ccd);

  function paintLand(S) {
    const eye = PAINT.eye, cellSize = 8, half = 800;
    for (let gz = -half; gz < half; gz += cellSize) for (let gx = -half; gx < half; gx += cellSize) {
      const cx = VAL.x + gx + cellSize / 2, cz = VAL.z + gz + cellSize / 2, c = land(cx, cz);
      if (c.r > 792) continue;
      const dc = Math.hypot(cx - eye.x, cz - eye.z), hill = c.m > .06;
      const len0 = hill ? clamp(dc * .036, 7, 30) : clamp(dc * .026, 2.6, 7.5), wid0 = len0 * (hill ? .27 : .28);
      const want = (hill ? 2.9 : 1.9) * Q.land * cellSize * cellSize / (len0 * wid0 * .8);
      let n = Math.floor(want); if (rnd() < want - n) n++;
      for (let i = 0; i < n; i++) {
        const x = cx + (rnd() - .5) * cellSize, z = cz + (rnd() - .5) * cellSize, p = land(x, z);
        const len = len0 * rr(.8, 1.2), wid = wid0 * rr(.85, 1.2);
        if (p.m > .06) {
          // on the hills the brush follows the contour, and each contour band is one colour
          const e = 3, hx = (landH(x + e, z) - landH(x - e, z)) / (2 * e), hz = (landH(x, z + e) - landH(x, z - e)) / (2 * e);
          let tx = -hz, tz = hx; const g = Math.hypot(tx, tz);
          if (g < .02) { const a = rnd() * TAU; tx = Math.cos(a); tz = Math.sin(a); } else { tx /= g; tz /= g; }
          const lane = Math.floor(p.h / (wid0 * 1.05) + noise(x * .01, z * .01) * 1.5 + (rnd() - .5) * .5), h = h2(lane, 77);
          let col = h < .15 ? HILLS[0] : HILLS[1 + Math.min(4, (Math.pow((h - .15) / .85, 1.25) * 5) | 0)];
          col = mix3(col, HAZE, p.far * .5);
          if (p.crest * (1 - p.far) > rnd() * .9) col = HILLS[0];   // the dark line along the top of the nearer ridge
          // the foot of the range is darker and greener where it meets the fields
          col = mix3(mix3(FIELD_D[1], FIELD_M[0], h), col, Math.max(smooth(.06, .22, p.m), p.far));
          S.add(x, p.h + .3, z, tx, (rnd() - .5) * .16, tz, tone(col, 1, .07), len, wid);
        } else {
          const nr = Math.abs(x - 6) < 36 && z < 156 && z > TOWER.z + 6 ? road.near(x, z) : null;
          if (nr && nr.d < 2.9) {
            // beaten earth, the brush following the way you walk; gold where the windows spill onto it
            const a = road.at(nr.s), lit = smooth(S_STREET - 14, S_STREET + 8, nr.s) * (.4 + .6 * h2((nr.s / 2.4) | 0, (x * 3) | 0));
            // between the last wall and the first house the lane is in the picture, so there it keeps to the colours of the field
            const open = smooth(18, -6, z) * (1 - smooth(S_STREET - 30, S_STREET - 6, nr.s));
            const col = mix3(mix3(EARTH[(rnd() * EARTH.length) | 0], FIELD_D[(rnd() * 4) | 0], open * .55), GOLD[(rnd() * GOLD.length) | 0], lit);
            S.add(x, p.h + .22, z, a.tx + (rnd() - .5) * .25, 0, a.tz + (rnd() - .5) * .25, tone(col, nr.d > 2.2 ? .7 : 1, .1), rr(2.6, 4.4), rr(.5, .75), -1);
            continue;
          }
          const e = 1, gx2 = (furrow(x + e, z) - furrow(x - e, z)) / 2, gz2 = (furrow(x, z + e) - furrow(x, z - e)) / 2;
          const lane = Math.floor(furrow(x, z) / (wid0 * 1.15) + (rnd() - .5) * .4), h = h2(lane, 31);
          const patch = noise(x * .006 + 40, z * .006 - 17), u = h + patch * .28;
          const set = u < .42 ? FIELD_D : u < .88 ? FIELD_M : FIELD_L;
          const col = tone(set[(h2(lane, 5) * set.length) | 0], lerp(.55, 1, smooth(35, 115, dc)), .09);
          S.add(x, p.h + .25, z, gz2, 0, -gx2, col, len, wid, -1);
        }
      }
    }
  }

  function landMesh() {
    const N = 160, half = 800, pos = new Float32Array((N + 1) * (N + 1) * 3), col = new Float32Array((N + 1) * (N + 1) * 3), idx = [];
    const a = hex(0x091a2e), b = hex(0x0d1d4c);
    for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k += 3) {
      const x = VAL.x - half + i / N * 2 * half, z = VAL.z - half + j / N * 2 * half, p = land(x, z), c = mix3(a, b, smooth(.05, .4, p.m));
      pos[k] = x; pos[k + 1] = p.h - .4; pos[k + 2] = z; col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2];
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * (N + 1) + i; idx.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    return g;
  }

  // ---- built things
  const tris = { p: [], c: [] };
  const tri = (a, b, c, col) => { tris.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let i = 0; i < 3; i++) tris.c.push(col[0], col[1], col[2]); };
  const quad = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
  const lamps = { pos: [], glow: [], fx: [] };
  let Wn = null, street = false;

  function fillQuad(S, o, U, V, out, q) {
    const ul = len3(U), vl = len3(V);
    let n = unit(crs(U, V)); if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    const along = q.along === 'u', T = along ? U : V, tl = along ? ul : vl, xl = along ? vl : ul;
    const cnt = Math.max(2, Math.round(q.cover * ul * vl / (q.len * q.wid * .8)));
    const m = Math.min(.5, q.len * .5 / tl) * .8;
    for (let i = 0; i < cnt; i++) {
      const a = m + rnd() * (1 - 2 * m), b = .06 + rnd() * .88, fu = along ? a : b, fv = along ? b : a;
      const lane = Math.floor(b * xl / (q.wid * 1.1)), c = tone(q.col, .8 + .42 * h2(lane, q.seed), .08);
      S.add(o[0] + U[0] * fu + V[0] * fv + n[0] * .15, o[1] + U[1] * fu + V[1] * fv + n[1] * .15, o[2] + U[2] * fu + V[2] * fv + n[2] * .15,
        T[0] / tl + (rnd() - .5) * .14, T[1] / tl + (rnd() - .5) * (q.flat ? .03 : .14), T[2] / tl + (rnd() - .5) * .14, c, Math.min(q.len, tl * .9) * rr(.8, 1.15), q.wid * rr(.85, 1.2), q.flat ? -2 : 0);
    }
  }
  function fillTri(S, a, b, c, out, q) {
    const U = sub(b, a), V = sub(c, a);
    let n = unit(crs(U, V)); if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    const cnt = Math.max(2, Math.round(q.cover * len3(crs(U, V)) * .5 / (q.len * q.wid * .8)));
    for (let i = 0; i < cnt; i++) {
      let s = rnd(), t = rnd(); if (s + t > 1) { s = 1 - s; t = 1 - t; }
      const p = [a[0] + U[0] * s + V[0] * t, a[1] + U[1] * s + V[1] * t, a[2] + U[2] * s + V[2] * t];
      const d = q.to ? unit(sub(q.to, p)) : q.dir;
      S.add(p[0] + n[0] * .15, p[1] + n[1] * .15, p[2] + n[2] * .15, d[0] + (rnd() - .5) * .12, d[1], d[2] + (rnd() - .5) * .12, tone(q.col, .82 + .4 * rnd(), .08), q.len * rr(.75, 1.1), q.wid * rr(.85, 1.2));
    }
  }
  // the dark line he drew round everything
  function edge(S, a, b, wid, len, flat) {
    const d = sub(b, a), L = len3(d), n = Math.max(1, Math.ceil(L / (len * .6)));
    for (let i = 0; i < n; i++) { const f = (i + .5) / n; S.add(a[0] + d[0] * f, a[1] + d[1] * f, a[2] + d[2] * f, d[0], d[1], d[2], tone(INK, 1, .2), Math.min(len, L * 1.05) * rr(.9, 1.15), wid * rr(.85, 1.2), flat ? -2 : 0); }
  }
  function lamp(p, n, u) {
    const lit = rnd() < (street ? .93 : .6) ? rr(.75, 1) : 0, ph = rnd(), dist = Math.hypot(p[0] - CHX, p[2] - CHZ);
    if (street) { const gx = p[0] + n[0] * 2.3, gz = p[2] + n[2] * 2.3; lamps.pos.push(gx, landH(gx, gz) + .5, gz); lamps.glow.push(5.0, .20, .12, .03); lamps.fx.push(lit, ph, dist, 1); }
    const col = rnd() < .6 ? hex(0xf7cf4a) : hex(0xf2a033);
    for (let k = -1; k <= 1; k += 2) {
      Wn.add(p[0] + u[0] * .3 * k + n[0] * .28, p[1], p[2] + u[2] * .3 * k + n[2] * .28, 0, 1, 0, tone(col, 1, .08), 1.35, .62);
      Wn.fx.push(lit, ph, dist, 0);
    }
    lamps.pos.push(p[0] + n[0] * .7, p[1], p[2] + n[2] * .7); lamps.glow.push(street ? 5 : 6.2, street ? .46 : .78, street ? .30 : .50, street ? .11 : .19); lamps.fx.push(lit, ph, dist, 1);
  }

  function house(S, o) {
    const y0 = landH(o.x, o.z) - .5, cs = Math.cos(o.rot), sn = Math.sin(o.rot), k = o.s || 1;
    const P = (u, y, v) => [o.x + u * cs + v * sn, y0 + y, o.z - u * sn + v * cs];
    const hw = o.w / 2, hd = o.d / 2, wh = o.wall, rh = o.roof, ov = .45;
    const c = [P(-hw, 0, -hd), P(hw, 0, -hd), P(hw, 0, hd), P(-hw, 0, hd)], t = [P(-hw, wh, -hd), P(hw, wh, -hd), P(hw, wh, hd), P(-hw, wh, hd)];
    const r0 = P(-hw, wh + rh, 0), r1 = P(hw, wh + rh, 0);
    const e = [P(-hw - ov, wh - .25, -hd - ov), P(hw + ov, wh - .25, -hd - ov), P(hw + ov, wh - .25, hd + ov), P(-hw - ov, wh - .25, hd + ov)];
    const q0 = P(-hw - ov, wh + rh + .1, 0), q1 = P(hw + ov, wh + rh + .1, 0), mid = [o.x, y0 + wh * .5, o.z];
    const dw = tone(o.wallCol, .3, 0), dr = tone(o.roofCol, .42, 0);
    for (let i = 0; i < 4; i++) quad(c[i], c[(i + 1) % 4], t[(i + 1) % 4], t[i], dw);
    tri(t[0], r0, t[3], dw); tri(t[1], t[2], r1, dw); quad(e[0], e[1], q1, q0, dr); quad(e[3], q0, q1, e[2], dr);
    const shade = [1, .7, .9, .64];
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4], U = sub(b, a), m = [a[0] + U[0] * .5, a[1], a[2] + U[2] * .5], out = unit([m[0] - o.x, 0, m[2] - o.z]);
      fillQuad(S, a, U, [0, wh, 0], out, { col: tone(o.wallCol, shade[i], 0), along: 'u', len: 1.7 * k, wid: .55 * k, cover: 2.6, seed: o.seed + i, flat: true });
      edge(S, a, t[i], .42 * k, 1.8 * k);
      const L = len3(U), ud = unit(U), slots = i % 2 === 0 ? (L > 8.5 ? [.22, .5, .78] : [.3, .7]) : [.5];
      slots.forEach(f => { if (rnd() < .82) lamp([a[0] + U[0] * f, y0 + wh * (o.tall ? .42 : .56), a[2] + U[2] * f], out, ud); });
    }
    const up = (m, y) => [m[0] - o.x, y, m[2] - o.z];
    fillTri(S, t[3], t[0], r0, up(r0, 0), { col: tone(o.wallCol, .64, 0), dir: [0, 1, 0], len: 1.5 * k, wid: .55 * k, cover: 2.6 });
    fillTri(S, t[1], t[2], r1, up(r1, 0), { col: tone(o.wallCol, .7, 0), dir: [0, 1, 0], len: 1.5 * k, wid: .55 * k, cover: 2.6 });
    // roof: the brush runs down the slope
    const rq = (col) => ({ col, along: 'v', len: 2.0 * k, wid: .6 * k, cover: 2.8, seed: o.seed + 9 });
    fillQuad(S, e[0], sub(e[1], e[0]), sub(q0, e[0]), [-sn, 3, -cs], rq(o.roofCol));
    fillQuad(S, e[3], sub(e[2], e[3]), sub(q0, e[3]), [sn, 3, cs], rq(tone(o.roofCol, 1.18, 0)));
    [[e[0], e[1]], [e[3], e[2]], [q0, q1], [e[0], q0], [e[3], q0], [e[1], q1], [e[2], q1]].forEach((s, i) => edge(S, s[0], s[1], .44 * k, 2 * k, i < 3));
    if (rnd() < .55 && !o.tall) { const f = rr(-.3, .3), cp = P(hw * 2 * f, wh + rh * .75, hd * .35); for (let i = 0; i < 3; i++) S.add(cp[0] + (rnd() - .5) * .4, cp[1] + .8, cp[2] + (rnd() - .5) * .4, 0, 1, 0, tone(hex(0x241a2c), 1, .15), 1.9, .6); }
  }

  function church(S) {
    const g = TOWER, rot = .1, cs = Math.cos(rot), sn = Math.sin(rot);
    CHX = g.x; CHZ = g.z;
    house(S, { x: g.x + 12.9 * cs, z: g.z - 12.9 * sn, w: 20, d: 9.5, wall: 7.5, roof: 5.5, rot, wallCol: hex(0x4b6ea8), roofCol: hex(0x1f3a7a), seed: 901, s: 1.15, tall: true });
    house(S, { x: g.x + 25.5 * cs, z: g.z - 25.5 * sn, w: 6, d: 7, wall: 5, roof: 3.4, rot, wallCol: hex(0x3f5f97), roofCol: hex(0x1c3470), seed: 902, s: 1 });
    const y0 = landH(g.x, g.z) - .5, hw = 2.7, th = 17.5, sh = 13.5;
    const P = (u, y, v) => [g.x + u * cs + v * sn, y0 + y, g.z - u * sn + v * cs];
    const c = [P(-hw, 0, -hw), P(hw, 0, -hw), P(hw, 0, hw), P(-hw, 0, hw)], t = [P(-hw, th, -hw), P(hw, th, -hw), P(hw, th, hw), P(-hw, th, hw)];
    const bw = hw + .5, bq = [P(-bw, th, -bw), P(bw, th, -bw), P(bw, th, bw), P(-bw, th, bw)], apex = P(0, th + sh, 0);
    const stone = hex(0x5578ad), slate = hex(0x1b3068), shade = [1, .68, .88, .62];
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4], U = sub(b, a), m = [a[0] + U[0] * .5, 0, a[2] + U[2] * .5], out = unit([m[0] - g.x, 0, m[2] - g.z]);
      quad(a, b, t[(i + 1) % 4], t[i], tone(stone, .3, 0));
      fillQuad(S, a, U, [0, th, 0], out, { col: tone(stone, shade[i], 0), along: 'v', len: 2.2, wid: .62, cover: 2.8, seed: 950 + i });
      edge(S, a, t[i], .5, 2.2);
      edge(S, bq[i], bq[(i + 1) % 4], .5, 2);
      tri(bq[i], bq[(i + 1) % 4], apex, tone(slate, .4, 0));
      fillTri(S, bq[i], bq[(i + 1) % 4], apex, [out[0], .4, out[2]], { col: tone(slate, shade[i] * 1.25, 0), to: apex, len: 2.3, wid: .55, cover: 3 });
      edge(S, bq[i], apex, .46, 2.3);
      // the belfry: one opening on each face, lit when the bell rings
      lamp([m[0], y0 + th - 3.2, m[2]], out, unit(U));
    }
    S.add(apex[0], apex[1] + 1, apex[2], 0, 1, 0, INK, 2.4, .34); S.add(apex[0], apex[1] + 1.3, apex[2], cs, 0, -sn, INK, 1.5, .3);
    bell.base.set(g.x, y0, g.z); bell.top.set(g.x, y0 + th + sh, g.z);
  }

  const LEAF = [0x0a1b28, 0x0d2830, 0x123836, 0x184a3e, 0x10223c, 0x1a3560, 0x235f46].map(hex);
  function blob(S, x, z, r, squash) {
    const y0 = landH(x, z) + r * squash * .5, ax = unit([rnd() - .5, rr(.3, 1), rnd() - .5]), len = clamp(r * .78, 1.3, 5), wid = len * .3;
    const n = Math.round(60 + 70 * Q.land);
    for (let i = 0; i < 14; i++) S.add(x + (rnd() - .5) * r, y0 + (rnd() - .3) * r * squash * .8, z + (rnd() - .5) * r, rnd() - .5, .3, rnd() - .5, tone(LEAF[0], .8, .2), r * 1.1, r * .62, r * .02);
    for (let i = 0; i < n; i++) {
      const ny = rr(-.45, 1), a = rnd() * TAU, s = Math.sqrt(1 - ny * ny), nm = [s * Math.cos(a), ny, s * Math.sin(a)];
      let T = crs(nm, ax); if (len3(T) < .05) T = [1, 0, 0];
      const lane = Math.floor((nm[0] * ax[0] + nm[1] * ax[1] + nm[2] * ax[2]) * 4 + rnd() * .4), h = h2(lane, (x * 7 + z * 13) | 0);
      let col = LEAF[Math.min(LEAF.length - 2, (h * (LEAF.length - 1)) | 0)];
      if (ny > .45 && nm[0] > -.1 && h > .55) col = rnd() < .5 ? LEAF[6] : hex(0x35805a);
      S.add(x + nm[0] * r, y0 + nm[1] * r * squash, z + nm[2] * r, T[0], T[1], T[2], tone(col, 1, .12), len * rr(.8, 1.2), wid * rr(.85, 1.2), r * .03 * (ny + .6));
    }
  }

  // The cypress: a dark flame. Strokes climb it without ever arriving.
  const CYP = [0x050908, 0x0a120e, 0x0f1c14, 0x152819, 0x1c341a, 0x24160c, 0x3b2a12, 0x45441a].map(hex);
  function flame(S, bx, bz, H, R, ph, mark) {
    const y0 = landH(bx, bz) - 2;
    const spine = t => [bx + Math.sin(t * 5.1 + ph) * R * .22 * t + Math.sin(t * 11 + ph * 2) * R * .06, y0 + t * H, bz + Math.cos(t * 4.3 + ph * 1.7) * R * .18 * t];
    const prof = t => Math.max(Math.pow(Math.sin(Math.PI * Math.sqrt(t)), .85) * (1 - .18 * t), t < .25 ? .6 * (1 - t * 4) : 0);
    const rad = (t, a) => R * prof(t) * (1 + .20 * Math.sin(3 * a + 7 * t + ph) + .12 * Math.sin(5 * a - 12 * t + ph * 3) + .06 * Math.sin(9 * a + 20 * t));
    const area = TAU * R * .62 * H, n = Math.round(5.2 * area / 1.05 * (.55 + .45 * Q.land));
    for (let i = 0; i < n; i++) {
      const t = Math.pow(rnd(), .85) * .985, a = rnd() * TAU, inner = rnd() < .22 ? rr(.3, .8) : 1;
      const c = spine(t), c2 = spine(t + .01), r = rad(t, a) * inner, ca = Math.cos(a), sa = Math.sin(a);
      const sw = .38 * Math.sin(6 * t + ph + a);
      const lean = 1 / (H * .01);
      const T = [(c2[0] - c[0]) * lean - sa * sw + ca * .1, 1, (c2[2] - c[2]) * lean + ca * sw + sa * .1];
      const lane = Math.floor(a * 3 / Math.PI + t * 5 + rnd() * .3), h = h2(lane, mark);
      let col = CYP[(h * 6) | 0];
      if (ca > .25 && h > .7 && inner === 1) col = CYP[6 + ((rnd() * 2) | 0)];       // the side that faces the moon
      if (inner < 1) col = CYP[(rnd() * 2) | 0];
      S.add(c[0] + ca * r, c[1], c[2] + sa * r, T[0], T[1], T[2], tone(col, 1, .14), rr(1.7, 2.9), rr(.45, .72), .5 * t * t, 1.7);
    }
    for (let t = .02; t < .96; t += .022) {    // a solid heart, so no sky shows through
      const c = spine(t), r = R * prof(t);
      S.add(c[0], c[1], c[2], (rnd() - .5) * .3, 1, (rnd() - .5) * .3, tone(CYP[0], 1, .2), 3.6, Math.max(.5, r * 1.25), .5 * t * t, 0);
    }
    return { base: new THREE.Vector3(bx, y0, bz), top: new THREE.Vector3(...spine(1)), spine };
  }

  function build() {
    const S = new Strokes(Math.round(260000 * Q.land + 60000));
    Wn = new Strokes(2400); Wn.fx = [];
    paintLand(S);
    church(S);

    // the village, placed by where it falls on the canvas
    const WALLS = [0x3b5f9e, 0x2e4d86, 0x5578b2, 0x7797c6, 0x24406f, 0x6a86a8, 0x8aa6c9].map(hex);
    const ROOFS = [0x16264f, 0x1d3266, 0x26407a, 0x1e4a57, 0x2d2a4f, 0x1b2f60, 0x26407a, 0x23386e, 0x6e442a].map(hex);
    const homes = [];

    // dry-stone walls either side of the lane, as far as the first houses
    const sWall = road.sAt(4);
    for (const side of [-1, 1]) {
      let prev = null;
      for (let s = 0; s <= sWall; s += 2.4) {
        const a = road.at(s), off = 3.5 + .25 * noise(s * .11, side * 7);
        const x = a.x - a.tz * off * side, z = a.z + a.tx * off * side, y = landH(x, z) - .3;
        const hW = 2.55 + .35 * noise(s * .07 + 3, side * 3) - 1.7 * smooth(sWall - 14, sWall, s);
        const cur = { b: [x, y, z], t: [x, y + hW, z] };
        if (prev) {
          const U = sub(cur.b, prev.b), inward = [a.tz * side, 0, -a.tx * side], hh = (prev.t[1] - prev.b[1] + hW) / 2;
          quad(prev.b, cur.b, cur.t, prev.t, tone(STONE[4], .5, 0));
          fillQuad(S, prev.b, U, [0, hh, 0], inward, { col: STONE[(h2((s * 3) | 0, 9) * 4) | 0], along: 'u', len: 1.7, wid: .46, cover: 3.4, seed: 77 + side, flat: true });
          fillQuad(S, prev.b, U, [0, hh, 0], [-inward[0], 0, -inward[2]], { col: STONE[2], along: 'u', len: 1.7, wid: .5, cover: 1.6, seed: 78 + side, flat: true });
          edge(S, prev.t, cur.t, .34, 2.4, true);
        }
        prev = cur;
      }
    }
    // the street: two rows of houses facing each other across the lane, most of their lamps lit
    street = true;
    for (const side of [-1, 1]) {
      let s = road.sAt(-44) + (side > 0 ? 3 : 0);
      for (let i = 0; i < 5; i++) {
        const w = rr(8.6, 10.4), d = rr(5.8, 6.8);
        s += w / 2;
        const a = road.at(s), off = 3.5 + d / 2 + rr(0, .5);
        if (a.z < TOWER.z + 21) break;
        const o = { x: a.x - a.tz * off * side, z: a.z + a.tx * off * side, w, d, wall: rr(4.6, 5.8), roof: rr(2.8, 3.8), rot: Math.atan2(-a.tz, a.tx),
          wallCol: WALLS[(rnd() * WALLS.length) | 0], roofCol: ROOFS[(rnd() * ROOFS.length) | 0], seed: (rnd() * 1e4) | 0 };
        homes.push(o); house(S, o);
        s += w / 2 + rr(1.2, 2.6);
      }
    }
    street = false;

    const put = (x, z, w, d, rot) => {
      if (Math.hypot(x - CHX - 13, z - CHZ) < 19 || Math.hypot(x - CHX, z - CHZ - 3) < 17) return false;
      if (road.near(x, z).d < 5.5 + Math.max(w, d) * .5) return false;
      if (homes.some(h => Math.hypot(h.x - x, h.z - z) < (h.w + w) * .62)) return false;
      const o = { x, z, w, d, wall: rr(3.9, 5.4), roof: rr(2.6, 3.9), rot, wallCol: WALLS[(rnd() * WALLS.length) | 0], roofCol: ROOFS[(rnd() * ROOFS.length) | 0], seed: (rnd() * 1e4) | 0 };
      homes.push(o); house(S, o); return true;
    };
    [[.29, .21], [.345, .225], [.395, .2], [.60, .215], [.655, .2], [.71, .225], [.77, .21], [.835, .225],
     [.33, .16], [.40, .15], [.47, .165], [.545, .15], [.62, .165], [.69, .15],
     [.37, .115], [.455, .105], [.54, .12], [.625, .108]].forEach(([px, py], i) => {
      const g = paintGround(px + rr(-.008, .008), py), near = py < .13;
      put(g.x, g.z, near ? rr(6, 7.5) : rr(8.5, 11.5), near ? rr(5, 6) : rr(6.5, 8), (rnd() < .78 ? 0 : Math.PI / 2) + rr(-.3, .3));
    });
    for (let i = 0, t = 0; i < 16 && t < 600; t++) if (put(rr(-80, 130), rr(-320, -165), rr(8, 11), rr(6, 8), rr(-.5, .5) + (rnd() < .3 ? Math.PI / 2 : 0))) i++;
    for (let i = 0, t = 0; i < 11 && t < 600; t++) {
      const a = rnd() * TAU, r = rr(120, 290), x = VAL.x + Math.cos(a) * r, z = VAL.z + Math.sin(a) * r;
      if (Math.hypot(x - PAINT.eye.x, z - PAINT.eye.z) < 75 || land(x, z).m > .02) continue;
      if (put(x, z, rr(8, 12), rr(6, 8), rnd() * TAU)) i++;
    }

    // orchards and hedges
    const trees = [];
    const plant = (x, z, r, sq) => {
      if (homes.some(h => Math.hypot(h.x - x, h.z - z) < h.w * .6 + r) || Math.hypot(x - CHX - 10, z - CHZ) < 16 + r) return;
      if (Math.hypot(x - PAINT.eye.x, z - PAINT.eye.z) < 22 || land(x, z).m > .15 || road.near(x, z).d < r + 4.6) return;
      trees.push(1); blob(S, x, z, r, sq);
    };
    for (let i = 0; i < 20; i++) { const g = paintGround(rr(.76, 1.04), rr(.055, .24)); plant(g.x, g.z, rr(3, 6.5), rr(.7, 1)); }
    for (let i = 0; i < 6; i++) { const g = paintGround(rr(-.04, .1), rr(.08, .21)); plant(g.x, g.z, rr(3, 5.5), rr(.7, 1)); }
    for (let i = 0; i < 11; i++) { const g = paintGround(rr(.26, .74), rr(.035, .085)); plant(g.x, g.z, rr(1.8, 3.2), rr(.6, .85)); }
    for (let i = 0; i < 16; i++) { const g = paintGround(rr(.27, .86), rr(.1, .235)); plant(g.x, g.z, rr(2.2, 4), rr(.75, 1.05)); }
    for (let i = 0; i < 90; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 330; plant(VAL.x + Math.cos(a) * r, VAL.z + Math.sin(a) * r, rr(3, 7.5), rr(.7, 1.05)); }

    // the cypress and its smaller companion, in front of everything
    Object.assign(cyp, flame(S, -10.5, 12, 33, 3.9, .6, 11));
    flame(S, -7.4, 13.2, 23, 2.6, 2.3, 12);
    for (let i = 0; i < 7; i++) blob(S, -10 + rr(-9, 9), 12 + rr(-5, 6), rr(1.6, 2.8), rr(.6, .85));

    // young cypresses along the walled lane. They stand behind the window, so they are never in the picture, only in the ride.
    [[104, 1], [91, -1], [78, 1], [66, -1], [55, 1], [47, -1]].forEach(([z, side], i) => {
      const a = road.at(road.sAt(z)), off = 6;
      flame(S, a.x - a.tz * off * side, a.z + a.tx * off * side, rr(9.5, 13.5), rr(1.25, 1.65), rnd() * 6, 30 + i);
    });

    // assemble
    const ground = new THREE.Mesh(landMesh(), groundMaterial());
    ground.frustumCulled = false; scene.add(ground);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.p), 3)); bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tris.c), 3));
    const built = new THREE.Mesh(bg, groundMaterial()); built.frustumCulled = false; scene.add(built);
    const skirt = new THREE.Mesh(new THREE.CircleGeometry(4200, 48), new THREE.MeshBasicMaterial({ color: 0x0a1836 }));
    skirt.rotation.x = -Math.PI / 2; skirt.position.set(VAL.x, -6, VAL.z); scene.add(skirt);
    scene.add(S.mesh(strokeMaterial(false)));
    scene.add(Wn.mesh(strokeMaterial(true)));
    const gg = quadGeo();
    gg.setAttribute('aPos', inst(new Float32Array(lamps.pos), 3)); gg.setAttribute('aGlow', inst(new Float32Array(lamps.glow), 4)); gg.setAttribute('aFx', inst(new Float32Array(lamps.fx), 4));
    gg.instanceCount = lamps.pos.length / 3;
    const gm = new THREE.Mesh(gg, glowMaterial(true)); gm.frustumCulled = false; gm.renderOrder = 5; scene.add(gm);
    total = S.n + Wn.n;
  }

  function update(dt, time) {
    st.gust = Math.max(st.gust * Math.exp(-dt / 2.2), 0);
    const g = Math.max(st.gust, st.wind * .35);
    st.flame += dt * (1 + g * 1.8);
    LAND_U.uWake.value.copy(st.wake);
    LAND_U.uTime.value = time; LAND_U.uFlame.value = st.flame; LAND_U.uGust.value = g; LAND_U.uDawn.value = st.dawn; LAND_U.uBell.value = time - st.bellAt;
  }
  return { build, update, scene, st, landH, bell, cyp, road, get count() { return total; }, get church() { return { x: CHX, z: CHZ }; },
    gust() { st.gust = 1; }, ring(time) { st.bellAt = time; } };
})();
