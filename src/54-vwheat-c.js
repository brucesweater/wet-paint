  // ================================================================ laying it in
  const C = {
    yel: [[.93, .76, .20], [.96, .82, .27], [.90, .68, .15], [.86, .63, .13]], och: [[.78, .52, .12], [.70, .45, .10]], lem: [[.98, .90, .45], [.97, .86, .36]],
    ora: [[.83, .40, .12], [.74, .31, .10]], grn: [[.50, .58, .20], [.37, .50, .22]], deep: [.46, .30, .08],
    path: [[.62, .30, .14], [.70, .38, .16], [.77, .50, .22], [.44, .21, .10], [.81, .45, .18], [.40, .32, .40]],
    grass: [[.24, .52, .24], [.36, .62, .28], [.18, .40, .26], [.52, .70, .30], [.20, .46, .42], [.70, .74, .30]]
  };
  const pickOf = list => list[Math.floor(rnd() * list.length)];
  const jitter = (c, k) => [c[0] * (1 + (rnd() - .5) * k), c[1] * (1 + (rnd() - .5) * k), c[2] * (1 + (rnd() - .5) * k)];
  // how wide the grass is beside each path: the left one has a broad green bank in the bend
  // side > 0 is the right of the direction of travel: the left path's broad bank lies on its right, inside the bend
  const verge = (P, s, side) => P.name === 'left' ? (side > 0 ? .45 + 2.2 * smooth(2, 6, s) * (1 - smooth(14, 26, s)) : .35) : P.name === 'right' ? (side < 0 ? .45 + .6 * smooth(3, 7, s) * (1 - smooth(12, 22, s)) : .32) : .3 + .14 * smooth(10, 20, s);
  // which side of its path a point lies: + to the right of the way the path runs (x right, z toward you)
  const sideOf = (np, x, z) => { const q = pointOn(np.P, np.s); return Math.sign((x - q.x) * -q.tz + (z - q.z) * q.tx) || 1; };
  const pointOn = (P, s) => { const L = P.line; let i = 1; while (i < L.length - 1 && L[i].s < s) i++; const a = L[i - 1], b = L[i], t = clamp((s - a.s) / ((b.s - a.s) || 1), 0, 1); return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), tx: b.x - a.x, tz: b.z - a.z }; };

  // ---- the wheat: dabs sown thick near you and thinner and broader toward the crest, so each covers about the same patch of canvas
  function sow(S, n) {
    let made = 0;
    for (let tries = 0; made < n && tries < n * 2; tries++) {
      const front = rnd() < .76, th = front ? rr(-84, 84) * DEG : rr(0, 360) * DEG;
      // more of them close by: there each one is seen large, and a near band of field fills more of the canvas than a far one
      const r = Math.pow(Math.pow(1.1, -.6) + rnd() * (Math.pow(178, -.6) - Math.pow(1.1, -.6)), -1 / .6);
      const x = EYE.x + r * Math.sin(th), z = EYE.z - r * Math.cos(th);
      const np = nearPath(x, z);
      if (np.P && np.d < np.w * .5 + verge(np.P, np.s, sideOf(np, x, z))) continue;
      const g = landH(x, z), wh = wheatH(x, z), near = r < 14;
      const hf = near ? Math.pow(rnd(), .7) : 1 - Math.pow(rnd(), 2) * .45;
      const len = clamp(.065 + r * .0105, .065, 1.75) * rr(.8, 1.25), wid = len * rr(.34, .5);
      // short slanting strokes that run together into currents across the field
      const flow = noise(x * .055 + 5, z * .055) * 1.8 + noise(x * .18, z * .18) * .7;
      const a = (.55 + flow * .75 + rr(-.3, .3)) * (1 - .55 * smooth(30, 120, r)), ax = Math.cos(th), az = Math.sin(th);
      const T = [ax * Math.cos(a), Math.sin(a), az * Math.cos(a)];
      const p = rnd(), patch = noise(x * .04 + 11, z * .04 - 3);
      let c = p < .36 ? pickOf(C.yel) : p < .56 ? pickOf(C.och) : p < .69 ? pickOf(C.lem) : p < .76 + patch * .06 ? pickOf(C.ora) : p < .84 + patch * .04 ? pickOf(C.grn) : pickOf(C.yel);
      c = mix3(C.deep, jitter(c, .12), smooth(0, .55, hf));
      S.add(x, g + wh * hf, z, T[0], T[1], T[2], c, len, wid, 0, hf * hf);
      made++;
    }
  }
  // ---- along the middle path, where you can walk and where the ride goes, the wheat is sown thick at close range
  function sowAlong(S, n) {
    let made = 0;
    for (let tries = 0; made < n && tries < n * 3; tries++) {
      const s = rr(4, MID.len + 3), q = pointOn(MID, Math.min(s, MID.len)), tl = Math.hypot(q.tx, q.tz) || 1, tx = q.tx / tl, tz = q.tz / tl;
      const lat = (rnd() < .5 ? -1 : 1) * (.6 + 9 * Math.pow(rnd(), 1.7)), ahead = s > MID.len ? s - MID.len : 0;
      const x = q.x - tz * lat + tx * ahead, z = q.z + tx * lat + tz * ahead;
      const np = nearPath(x, z);
      if (np.P && np.d < np.w * .5 + verge(np.P, np.s, sideOf(np, x, z))) continue;
      const g = landH(x, z), wh = wheatH(x, z), hf = Math.pow(rnd(), .6), d = Math.abs(lat);
      const len = (.07 + d * .012) * rr(.8, 1.25), a = .9 + rr(-.5, .5), side = rnd() * TAU;
      const T = [Math.cos(side) * Math.cos(a), Math.sin(a), Math.sin(side) * Math.cos(a)];
      const p = rnd(); let c = p < .4 ? pickOf(C.yel) : p < .6 ? pickOf(C.och) : p < .72 ? pickOf(C.lem) : p < .8 ? pickOf(C.ora) : p < .88 ? pickOf(C.grn) : pickOf(C.yel);
      S.add(x, g + wh * hf, z, T[0], T[1], T[2], mix3(C.deep, jitter(c, .12), smooth(0, .55, hf)), len, len * rr(.34, .5), 0, hf * hf);
      made++;
    }
  }
  // ---- beyond the crest the plateau goes on: more fields, laid in broad level strokes, for anyone who climbs up to see them
  function beyond(S, n) {
    for (let i = 0; i < n; i++) {
      const th = rr(-80, 80) * DEG, r = 150 * Math.pow(470 / 150, rnd()), x = EYE.x + r * Math.sin(th), z = EYE.z - r * Math.cos(th);
      const f = noise(x * .012, z * .012), stripe = Math.sin(x * .02 + z * .035 + noise(x * .004, z * .004) * 3);
      const kind = f > .2 || stripe > .55 ? 0 : f > -.25 ? 1 : 2;
      const c = kind === 0 ? jitter(pickOf(C.yel), .15) : kind === 1 ? jitter(pickOf(C.och), .2) : jitter(pickOf(C.grass), .2);
      const len = (.065 + r * .0105) * rr(1.2, 1.9), a = rr(-.25, .35), ax = Math.cos(th), az = Math.sin(th);
      S.add(x, landH(x, z) + (kind === 0 ? .9 : .25), z, ax * Math.cos(a), Math.sin(a), az * Math.cos(a), c, len, len * .4, 0, kind === 0 ? .6 : 0);
    }
  }
  // ---- the paths, laid along their length in red-brown, and the grass at their edges standing up in greens
  function paths(S, n) {
    let made = 0;
    for (let tries = 0; made < n && tries < n * 6; tries++) {
      const P = PATHS[rnd() < .4 ? 0 : rnd() < .5 ? 1 : 2], s = P.len * (P === MID ? Math.pow(rnd(), .9) : Math.pow(rnd(), 2.2)), q = pointOn(P, s);
      const dist = Math.hypot(q.x - EYE.x, q.z - EYE.z);
      if (P !== MID && rnd() > clamp(6 / (dist + .5), .1, 1)) continue;
      const half = lerp(P.w0, P.w1, s / P.len) * .5, vL = verge(P, s, -1), vR = verge(P, s, 1), off = rr(-(half + vL), half + vR);
      const tl = Math.hypot(q.tx, q.tz) || 1, tx = q.tx / tl, tz = q.tz / tl, x = q.x - tz * off, z = q.z + tx * off;
      if (rnd() > clamp(2.6 / (half + vL + vR), .35, 1)) continue;
      const g = landH(x, z), len = clamp(.09 + dist * .011, .09, 1.2) * rr(.8, 1.3);
      if (Math.abs(off) < half) {
        // the track: strokes run along it, a little askew
        const k = rr(-.35, .35);
        S.add(x, g + .015, z, tx + tz * k, 0, tz - tx * k, jitter(pickOf(C.path), .14), len * 1.3, len * .4, -1, 0);
      } else {
        const other = nearPath(x, z);
        if (other.P && other.P !== P && other.d < other.w * .5) continue;
        const hf = rnd(), gh = .14 + .18 * rnd();
        const a = rr(.8, 1.45), side = Math.sign(off);
        S.add(x, g + gh * hf, z, -tz * side * Math.cos(a), Math.sin(a), tx * side * Math.cos(a), mix3([.10, .22, .12], jitter(pickOf(C.grass), .15), smooth(0, .5, hf)), len, len * .4, 0, hf * .6);
      }
      made++;
    }
  }
  // ---- the earth under it all: a wide disc, ochre under the wheat, brown in the lanes, green along their edges, fields beyond
  function earthGeo() {
    const SEG = 180, pos = [], col = [], idx = [], rings = [];
    for (let r = .3; r < 950; r *= 1.05) rings.push(r);
    for (const r of rings) for (let j = 0; j < SEG; j++) {
      const th = j / SEG * TAU, x = EYE.x + r * Math.sin(th), z = EYE.z - r * Math.cos(th);
      pos.push(x, landH(x, z), z);
      const np = nearPath(x, z);
      let c = [.56, .39, .11];
      if (np.P && np.d < np.w * .5) c = [.55, .27, .12];
      else if (np.P && np.d < np.w * .5 + verge(np.P, np.s, sideOf(np, x, z))) c = [.22, .40, .18];
      // past the sown field, painted fields go on: wheat, stubble, green
      const far = smooth(150, 220, r), f = noise(x * .012, z * .012), fieldC = f > .25 ? [.80, .60, .17] : f > -.2 ? [.70, .52, .22] : [.32, .45, .20];
      c = mix3(c, fieldC, far);
      col.push(...c);
    }
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < SEG; j++) {
      const a = k * SEG + j, b = k * SEG + (j + 1) % SEG, c = a + SEG, d = b + SEG;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    return g;
  }
