  // ================================================================ cutting the blocks: the shapes
  // ---- the great wave's skin: sections across, crest along. Rebuilt whenever the wave moves.
  const NU = (NP - 1) * 10 + 1, NS = 64, SUB = 10, WB = [];
  for (let k = 0; k <= SUB; k++) { const t = k / SUB, t2 = t * t, t3 = t2 * t; WB.push([.5 * (-t + 2 * t2 - t3), .5 * (2 - 5 * t2 + 3 * t3), .5 * (t + 4 * t2 - 3 * t3), .5 * (-t2 + t3)]); }
  const SK = { geo: null, pos: null, nor: null, info: null };
  function sheetGeo() {
    const g = new THREE.BufferGeometry(), n = NU * NS, idx = [];
    SK.pos = new Float32Array(n * 3); SK.nor = new Float32Array(n * 3); SK.info = new Float32Array(n * 4);
    for (let j = 0; j < NS - 1; j++) for (let i = 0; i < NU - 1; i++) { const a = j * NU + i, b = a + 1, c = a + NU, d = c + 1; idx.push(a, b, c, b, d, c); }
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(SK.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(SK.nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aInfo', new THREE.BufferAttribute(SK.info, 4).setUsage(THREE.DynamicDrawUsage));
    SK.geo = g; return g;
  }
  const _prof = new Float32Array(NP * 2);
  function updateSheet(w) {
    const P = SK.pos, I = SK.info, N = SK.nor;
    for (let j = 0; j < NS; j++) {
      const c = cOfS(j / (NS - 1)), h = hS(c), cf = cfOf(c), sx = sxOf(h), xo = xoOf(c);
      morph(w * cf, _prof);
      const top = _prof[11] * h - 2.2 * (1 - h);
      for (let i = 0; i < NU; i++) {
        const seg = Math.min(NP - 2, Math.floor(i / SUB)), wb = WB[i - seg * SUB], i0 = Math.max(0, seg - 1), i3 = Math.min(NP - 1, seg + 2);
        const X = wb[0] * _prof[i0 * 2] + wb[1] * _prof[seg * 2] + wb[2] * _prof[seg * 2 + 2] + wb[3] * _prof[i3 * 2];
        const Y = wb[0] * _prof[i0 * 2 + 1] + wb[1] * _prof[seg * 2 + 1] + wb[2] * _prof[seg * 2 + 3] + wb[3] * _prof[i3 * 2 + 1];
        const x = X * sx + xo, y = Y * h - 2.2 * (1 - h), v = j * NU + i;
        P[v * 3] = O.x + DX.x * x + CZ.x * c; P[v * 3 + 1] = y; P[v * 3 + 2] = O.z + DX.z * x + CZ.z * c;
        I[v * 4] = i / (NU - 1); I[v * 4 + 1] = c; I[v * 4 + 2] = cf; I[v * 4 + 3] = top;
      }
    }
    // normals from the neighbours: across the section and along the crest (toward us)
    for (let j = 0; j < NS; j++) for (let i = 0; i < NU; i++) {
      const v = j * NU + i, a = j * NU + Math.min(NU - 1, i + 1), b = j * NU + Math.max(0, i - 1), c = Math.max(0, j - 1) * NU + i, d = Math.min(NS - 1, j + 1) * NU + i;
      const ux = P[a * 3] - P[b * 3], uy = P[a * 3 + 1] - P[b * 3 + 1], uz = P[a * 3 + 2] - P[b * 3 + 2];
      const cx = P[c * 3] - P[d * 3], cy = P[c * 3 + 1] - P[d * 3 + 1], cz = P[c * 3 + 2] - P[d * 3 + 2];
      let nx = cy * uz - cz * uy, ny = cz * ux - cx * uz, nz = cx * uy - cy * ux;
      const l = Math.hypot(nx, ny, nz) || 1; N[v * 3] = nx / l; N[v * 3 + 1] = ny / l; N[v * 3 + 2] = nz / l;
    }
    const g = SK.geo; g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.aInfo.needsUpdate = true;
  }

  // ---- the claws: each anchored to a point of foam; the anchors move with the wave, the fingers are fixed in their own frame
  const ANCH = [], AT = new Float32Array(NA * 4 * 4);
  const anchTex = new THREE.DataTexture(AT, NA, 4, THREE.RGBAFormat, THREE.FloatType);
  anchTex.minFilter = anchTex.magFilter = THREE.NearestFilter; anchTex.generateMipmaps = false; anchTex.needsUpdate = true;
  U.tAnch.value = anchTex;
  const ROWS = [[5.6, 6], [6.3, 10], [7.0, 16], [7.7, 24], [8.4, 34], [9.0, 44], [9.6, 56], [10.2, 66]];
  function planAnchors() {
    // along the crest of the great wave, rows from the top of the lip round to its underside
    for (let c = -8; c <= 27; c += .7 + rnd() * .2) ROWS.forEach(([u, a0], r) => {
      if ((c > 12 || c < -6) && r > 4) return;
      if (r > 1 && r < 5 && rnd() < .4) return;
      if (c > 20 && r % 2) return;
      ANCH.push({ kind: 0, c: c + (rnd() - .5) * .45, u: (u + (rnd() - .5) * .3) / 19, a0: a0 * DEG, roll: (rnd() - .5) * .7, size: (.8 + rnd() * .45) * (.72 + .07 * r), flex: .1 + rnd() * .1, under: r >= 6 });
    });
    // the crests of the other waves
    for (let a = .24; a <= .86; a += .028) ANCH.push({ kind: 1, r: 0, a, size: .55 + rnd() * .35, roll: (rnd() - .5) * .6, flex: .1 + rnd() * .1 });
    for (let a = .18; a <= .82; a += .05) ANCH.push({ kind: 1, r: 1, a, size: .32 + rnd() * .2, roll: (rnd() - .5) * .6, flex: .1 + rnd() * .1 });
    for (let k = 0; k < 9; k++) ANCH.push({ kind: 2, ang: k / 9 * TAU + rnd() * .3, size: .3 + rnd() * .15, roll: (rnd() - .5) * .5, flex: .12 });
    ANCH.length = Math.min(ANCH.length, NA);
  }
  const _a = V3(0, 0, 0), _b = V3(0, 0, 0), _c = V3(0, 0, 0), _d = V3(0, 0, 0), _e = V3(0, 0, 0);
  const T_ = V3(0, 0, 0), N_ = V3(0, 0, 0), S_ = V3(0, 0, 0), F_ = V3(0, 0, 0), K_ = V3(0, 0, 0), DOWN = V3(0, -1, 0), UP = V3(0, 1, 0);
  function putAnchor(i, p, f, k, s, scale, flex) {
    const o = i * 4;
    AT.set([p.x, p.y, p.z, scale], o); AT.set([f.x, f.y, f.z, flex], NA * 4 + o); AT.set([k.x, k.y, k.z, 0], NA * 8 + o); AT.set([s.x, s.y, s.z, 0], NA * 12 + o);
  }
  // a claw starts out along d0 and curls toward the water below it
  function clawFrame(d0, roll) {
    K_.copy(DOWN).addScaledVector(d0, -DOWN.dot(d0));
    if (K_.lengthSq() < .02) K_.copy(T_).negate().addScaledVector(d0, T_.dot(d0));
    K_.normalize(); S_.crossVectors(d0, K_).normalize();
    const cr = Math.cos(roll), sr = Math.sin(roll);
    _e.copy(K_).multiplyScalar(cr).addScaledVector(S_, sr); K_.copy(_e).normalize(); S_.crossVectors(d0, K_).normalize();
  }
  function updateAnchors(w, t) {
    ANCH.forEach((A, i) => {
      if (A.kind === 0) {
        const p = wavePoint(A.c, A.u, w, _a);
        wavePoint(A.c, Math.min(1, A.u + .004), w, _b); wavePoint(A.c, Math.max(0, A.u - .004), w, _c);
        wavePoint(A.c + .4, A.u, w, _d); wavePoint(A.c - .4, A.u, w, _e);
        T_.subVectors(_b, _c).normalize(); const Cd = _d.sub(_e).normalize();
        N_.crossVectors(Cd, T_).normalize();
        F_.copy(T_).multiplyScalar(Math.cos(A.a0)).addScaledVector(N_, Math.sin(A.a0)).normalize();
        clawFrame(F_, A.roll);
        const h = hS(A.c), cf = cfOf(A.c);
        p.addScaledVector(N_, -.12 * A.size);
        putAnchor(i, p, F_, K_, S_, A.size * (.5 + .95 * cf) * Math.pow(h, .5) * 2.2, A.flex);
      } else if (A.kind === 1) {
        const R = RIDGES[A.r], x = R.A[0] + R.ab[0] * A.a, z = R.A[1] + R.ab[1] * A.a, y = seaH(x, z, t);
        _a.set(x, y - .1, z); T_.set(-R.n[0], 0, -R.n[1]);
        F_.copy(T_).multiplyScalar(Math.cos(.3)).addScaledVector(UP, Math.sin(.3)).normalize();
        clawFrame(F_, A.roll);
        putAnchor(i, _a, F_, K_, S_, A.size * (.5 + .9 * clamp(lerp(R.h0, R.h1, A.a) / 10, 0, 1)) * 2, A.flex);
      } else {
        const r = LITTLE.R * .3, x = LITTLE.x + Math.cos(A.ang) * r, z = LITTLE.z + Math.sin(A.ang) * r;
        _a.set(x, seaH(x, z, t) - .05, z); T_.set(Math.cos(A.ang), 0, Math.sin(A.ang));
        F_.copy(T_).multiplyScalar(Math.cos(.5)).addScaledVector(UP, Math.sin(.5)).normalize();
        clawFrame(F_, A.roll);
        putAnchor(i, _a, F_, K_, S_, A.size * 2, A.flex);
      }
    });
    anchTex.needsUpdate = true;
  }
  function clawGeo(deep) {
    const pos = [], nor = [], info = [], idx = [], SIDES = 6, RINGS = 7;
    function tube(ai, pts, shade, phase) {
      const base = pos.length / 3;
      for (const p of pts) {
        const ca = Math.cos(p.a), sa = Math.sin(p.a);
        for (let k = 0; k < SIDES; k++) {
          const f = k / SIDES * TAU, cx = Math.cos(f), cz = Math.sin(f), nx = -sa * cx, ny = ca * cx;
          pos.push(p.x + nx * p.r, p.y + ny * p.r, p.z + cz * p.r * .5); nor.push(nx, ny, cz); info.push(ai, p.g, shade, phase);
        }
      }
      const L = pts[pts.length - 1], ca = Math.cos(L.a), sa = Math.sin(L.a);
      pos.push(L.x + ca * L.r * 1.25, L.y + sa * L.r * 1.25, L.z); nor.push(ca, sa, 0); info.push(ai, L.g, shade, phase);
      const tip = pos.length / 3 - 1;
      for (let r = 0; r < pts.length - 1; r++) for (let k = 0; k < SIDES; k++) {
        const a = base + r * SIDES + k, b = base + r * SIDES + (k + 1) % SIDES, c = a + SIDES, d = b + SIDES;
        idx.push(a, b, c, b, d, c);
      }
      const lr = base + (pts.length - 1) * SIDES;
      for (let k = 0; k < SIDES; k++) idx.push(lr + k, lr + (k + 1) % SIDES, tip);
    }
    // a finger: a spine that curls tighter toward its tip, and smaller fingers off its outer side
    function finger(ai, x, y, z, a, L, r0, depth, shade, phase, curl, L0) {
      const pts = [], n = RINGS, step = L / (n - 1);
      let norm = 0; for (let i = 0; i < n - 1; i++) norm += .12 + 2.2 * Math.pow(i / (n - 1), 2);
      let px = x, py = y, pa = a;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        pts.push({ x: px, y: py, z, a: pa, r: r0 * (1 - .55 * t) * (t > .9 ? 1.15 : 1), g: Math.min(1, Math.hypot(px, py) / L0) });
        pa += curl * (.12 + 2.2 * t * t) / norm; px += Math.cos(pa) * step; py += Math.sin(pa) * step;
      }
      tube(ai, pts, shade, phase);
      if (depth > 0) [.3, .52, .74].forEach((tb, k) => {
        const p = pts[Math.round(tb * (n - 1))];
        finger(ai, p.x, p.y, p.z + (rnd() - .5) * p.r, p.a - (48 + rnd() * 22) * DEG, L * (.34 + .12 * rnd()) * (k === 2 ? .8 : 1), p.r * .8, depth - 1, shade, phase + k, curl * (.9 + .3 * rnd()), L0);
      });
    }
    ANCH.forEach((A, ai) => {
      const big = A.kind === 0 && A.size > .95, ph = rnd() * TAU, shade = A.under && rnd() < .6 ? 1 : 0;
      finger(ai, -.18, 0, 0, (rnd() - .5) * .3, A.kind === 0 ? 1.25 + rnd() * .45 : 1 + rnd() * .25, .11 + rnd() * .03, big && deep ? 2 : 1, shade, ph, (170 + rnd() * 60) * DEG, 1.1);
      // a second, smaller claw beside the first on the big ones
      if (A.kind === 0 && rnd() < .35) finger(ai, -.1, .05, (rnd() - .5) * .9, .4 + rnd() * .3, .6 + rnd() * .2, .08, 1, shade, ph + 2, (180 + rnd() * 60) * DEG, 1.1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('aLoc', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aLN', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4));
    g.setIndex(idx);
    return g;
  }

  // ---- the sea: a disc of water centred on the eye, fine near and coarse toward the horizon
  function seaGeo() {
    const SEG = coarse ? 192 : 256, pos = [], idx = [];
    let r = .4; const rings = [];
    while (r < 5300) { rings.push(r); r *= 1.045; }
    for (const rr of rings) for (let j = 0; j < SEG; j++) { const th = j / SEG * TAU; pos.push(EYE.x + rr * Math.sin(th), 0, EYE.z - rr * Math.cos(th)); }
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < SEG; j++) {
      const a = k * SEG + j, b = k * SEG + (j + 1) % SEG, c = a + SEG, d = b + SEG;
      idx.push(a, b, c, b, d, c);
    }
    pos.push(EYE.x, 0, EYE.z); const mid = pos.length / 3 - 1;
    for (let j = 0; j < SEG; j++) idx.push(mid, (j + 1) % SEG, j);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    return g;
  }

  // ---- the boats, their rowers and their oars, all three in one piece; each has its own matrix
  function boatGeo() {
    const pos = [], nor = [], ab = [], piv = [], idx = [];
    const vert = (p, n, b, kind, ph, along, pv) => { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); ab.push(b, kind, ph, along); piv.push(pv[0], pv[1], pv[2]); };
    // an ellipsoid, for rowers' backs and heads
    function blob(b, kind, c, r, ph, pv, tilt) {
      const base = pos.length / 3, NA2 = 10, NB = 7, ct = Math.cos(tilt || 0), st = Math.sin(tilt || 0);
      for (let i = 0; i <= NB; i++) for (let j = 0; j < NA2; j++) {
        const th = i / NB * Math.PI, ph2 = j / NA2 * TAU, sx = Math.sin(th) * Math.cos(ph2), sy = Math.cos(th), sz = Math.sin(th) * Math.sin(ph2);
        let x = sx * r[0], y = sy * r[1]; const z = sz * r[2];
        let nx = sx / r[0], ny = sy / r[1]; const nz = sz / r[2];
        [x, y] = [x * ct - y * st, x * st + y * ct]; [nx, ny] = [nx * ct - ny * st, nx * st + ny * ct];
        const l = Math.hypot(nx, ny, nz);
        vert([c[0] + x, c[1] + y, c[2] + z], [nx / l, ny / l, nz / l], b, kind, ph, 0, pv);
      }
      for (let i = 0; i < NB; i++) for (let j = 0; j < NA2; j++) {
        const a = base + i * NA2 + j, bb = base + i * NA2 + (j + 1) % NA2, c2 = a + NA2, d = bb + NA2;
        idx.push(a, bb, c2, bb, d, c2);
      }
    }
    // a box between two points, for oars
    function bar(b, p0, p1, w, ph, pv) {
      const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(...d), t = d.map(x => x / L);
      let s = [t[1] * 0 - t[2] * 1, t[2] * 0 - t[0] * 0, t[0] * 1 - t[1] * 0]; let sl = Math.hypot(...s); if (sl < .1) { s = [1, 0, 0]; sl = 1; } s = s.map(x => x / sl);
      const u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
      const base = pos.length / 3, corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      for (const p of [p0, p1]) for (const [a, c] of corners) { const n = [s[0] * a + u[0] * c, s[1] * a + u[1] * c, s[2] * a + u[2] * c]; vert([p[0] + n[0] * w, p[1] + n[1] * w, p[2] + n[2] * w], n.map(x => x * .7071), b, 4, ph, 0, pv); }
      for (let k = 0; k < 4; k++) { const a = base + k, bb = base + (k + 1) % 4, c = a + 4, dd = bb + 4; idx.push(a, bb, c, bb, dd, c); }
      idx.push(base, base + 2, base + 1, base, base + 3, base + 2, base + 4, base + 5, base + 6, base + 4, base + 6, base + 7);
    }
    BOATS.forEach((B, b) => {
      const L = B.len, half = L / 2, NX = 28, beam = .82;
      const gun = xn => .55 + (xn > .45 ? Math.pow((xn - .45) / .55, 2) * 1.25 : 0) + (xn < -.85 ? Math.pow((-xn - .85) / .15, 2) * .15 : 0);
      const wid = xn => xn > 0 ? beam * Math.sqrt(Math.max(0, 1 - Math.pow(xn, 2.4))) : beam * (.62 + .38 * Math.sqrt(Math.max(0, 1 - Math.pow(-xn, 5))));
      const keel = xn => gun(xn) - .78 * (1 - Math.pow(Math.max(0, xn), 6));
      // the hull: a closed ring at each station, the deck across its top
      const ring = xn => { const g = gun(xn), k = keel(xn), w = wid(xn); return [[0, g - .03, w * .97], [0, g, w], [0, lerp(g, k, .55), w * .92], [0, k, w * .5], [0, k, -w * .5], [0, lerp(g, k, .55), -w * .92], [0, g, -w], [0, g - .03, -w * .97]]; };
      const base = pos.length / 3, RN = 8;
      for (let i = 0; i <= NX; i++) {
        const xn = -1 + 2 * i / NX, x = xn * half, R = ring(xn);
        R.forEach(p => { const ny = p[1] > gun(xn) - .05 && Math.abs(p[2]) < wid(xn) * .98 ? 1 : 0; vert([x, p[1], p[2]], ny ? [0, 1, 0] : [0, (p[1] - keel(xn)) < .1 ? -1 : 0, Math.sign(p[2])], b, 0, 0, xn * half, [0, 0, 0]); });
      }
      for (let i = 0; i < NX; i++) for (let k = 0; k < RN; k++) {
        const a = base + i * RN + k, bb = base + i * RN + (k + 1) % RN, c = a + RN, d = bb + RN;
        idx.push(a, bb, c, bb, d, c);
      }
      // the stern's flat transom
      for (let k = 1; k < RN - 1; k++) idx.push(base, base + k + 1, base + k);
      // straw mats laid over the middle of the deck
      const mb = pos.length / 3, MX = 12;
      for (let i = 0; i <= MX; i++) {
        const xn = -.7 + 1.15 * i / MX, x = xn * half, g = gun(xn) + .025, w = wid(xn) * .9;
        vert([x, g, w], [0, 1, 0], b, 1, 0, x, [0, 0, 0]); vert([x, g, -w], [0, 1, 0], b, 1, 0, x, [0, 0, 0]);
      }
      for (let i = 0; i < MX; i++) { const a = mb + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      // eight rowers in four pairs, bent over their oars, and two more at the bow
      const seats = [[-.5, 1], [-.5, -1], [-.3, 1], [-.3, -1], [-.1, 1], [-.1, -1], [.1, 1], [.1, -1], [.42, .5], [.5, -.5]];
      seats.forEach(([xn0, side], k) => {
        const xn = Math.min(.62, xn0 + (B.seats || 0)), x = xn * half, g = gun(xn), z = side * wid(xn) * .45, seat = [x, g, z];
        blob(b, 2, [x + .05, g + .34, z], [.3, .36, .25], k, seat, -.55);
        blob(b, 3, [x + .3, g + .66, z], [.15, .15, .15], k, seat, 0);
        if (k < 8) bar(b, [x + .2, g + .5, z], [x - .4, g - .7, side * (wid(xn) + 1.5)], .028, k, [x, g + .1, side * wid(xn)]);
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aB', new THREE.Float32BufferAttribute(ab, 4));
    g.setAttribute('aPiv', new THREE.Float32BufferAttribute(piv, 3));
    g.setIndex(idx);
    return g;
  }

  // ---- Fuji: the long concave slopes of a volcano, the summit cut flat
  function fujiGeo() {
    const pts = [new THREE.Vector2(FUJI.R * 1.04, -40)];
    for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector2(26 + (FUJI.R - 26) * Math.pow(1 - t, 1.45), t * FUJI.H)); }
    pts.push(new THREE.Vector2(0, FUJI.H));
    const g = new THREE.LatheGeometry(pts, 72);
    g.translate(FUJI.x, 0, FUJI.z);
    return g;
  }

  // ---- the title cartouche and the signature, cut into the key block
  function cartTex() {
    const W = 440, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), FONT = '"Hiragino Mincho ProN","Hiragino Mincho Pro","Yu Mincho","YuMincho","Noto Serif JP","Noto Serif CJK JP","Source Han Serif","MS Mincho",serif';
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#00ff00'; g.fillRect(212, 26, 202, 796);
    g.strokeStyle = '#ff0000'; g.lineWidth = 5; g.strokeRect(214, 28, 198, 792); g.lineWidth = 2.2; g.strokeRect(226, 40, 174, 768);
    g.fillStyle = '#ff0000'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const column = (text, x, y0, step, size) => { g.font = `600 ${size}px ${FONT}`; [...text].forEach((ch, i) => g.fillText(ch, x, y0 + i * step)); };
    column('冨嶽三十六景', 292, 92, 56, 50);
    column('神奈川沖', 360, 452, 56, 46);
    column('浪裏', 292, 660, 66, 52);
    // his signature, written with a brush: Hokusai, changing his name to Iitsu
    g.save(); g.font = `400 40px ${FONT}`;
    [...'北斎改為一筆'].forEach((ch, i) => { g.save(); g.translate(78 + Math.sin(i * 1.7) * 5, 440 + i * 86); g.rotate((i % 2 ? 1 : -1) * .06); g.scale(1, 1.25); g.fillText(ch, 0, 0); g.restore(); });
    g.restore();
    const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    return t;
  }
  function cartGeo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('aCorner', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  }
