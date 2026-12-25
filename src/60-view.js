// ---------------------------------------------------------------- the eye, and the wall
// On the wall, each picture is locked to its frame: its lens is whatever makes its canvas fill the opening,
// and each is hung at the same scale, centimetre for centimetre. Stepping inside one walks you up to the wall
// until its opening has grown past the edges of the screen, then lets the lens go wide.
const View = (() => {
  const mk = () => { const c = new THREE.PerspectiveCamera(50, 1, .6, 6000); c.rotation.order = 'YXZ'; return c; };
  const home = art => ({ pos: art.paint.eye.clone(), az: 0, el: art.paint.pitch, fov: art.fov * DEG });
  const v = { pos: new THREE.Vector3(), az: 0, el: 0, fov: 1, roll: 0 }, t = { pos: new THREE.Vector3(), az: 0, el: 0, fov: 1 };
  const frames = [], q = new THREE.Vector3();
  const wall = $('#wall'), gal = $('#gal');
  let cur = 0, enter = 0, enterT = 0, enterDur = 3.8, flight = null, driven = false, mode = 'row', slide = 0, F = 30, sig = '', rowW = 0;

  function init() {
    ARTS.forEach((art, i) => {
      const el = document.createElement('div'); el.className = 'frame' + (art.frame ? ' ' + art.frame : ''); $('#frames').appendChild(el);
      frames.push({ art, i, el, plate: null, cam: mk(), home: home(art), base: { cx: 0, cy: 0, w: 10, h: 10 }, now: { cx: 0, cy: 0, w: 10, h: 10, s: 1 }, par: { x: 0, y: 0, tx: 0, ty: 0 }, vis: true, clip: null, focus: false });
    });
    focus(0);
  }
  function focus(i) { cur = i; const h = frames[i].home; v.pos.copy(h.pos); v.az = h.az; v.el = h.el; v.fov = h.fov; v.roll = 0; settle(); }

  function layout() {
    const W = innerWidth, H = innerHeight, n = frames.length;
    F = clamp(Math.min(W, H) * .034, 12, 30);
    // the pictures hang below the heading, however many lines that takes on a narrow screen
    const top = Math.max(H < 560 ? 54 : 86, Math.min($('#gal').getBoundingClientRect().bottom + 12, H * .26)), plateH = H < 560 ? 96 : 158, gap = clamp(W * .05, 34, 96);
    let sumW = 0, maxH = 0; frames.forEach(f => { sumW += f.art.paint.w; maxH = Math.max(maxH, f.art.paint.h); });
    const scH = (H - top - plateH - 2 * F - 20) / maxH, scW = (W - 56 - n * 2 * F - (n - 1) * gap) / sumW;
    let sc = Math.min(scH, scW);
    // all of them in a row if they fit; on a narrower wall, a row you slide along; on a phone, one at a time
    mode = W >= 860 && sc * maxH >= 250 ? 'row' : W >= 860 && scH * maxH >= 250 ? 'pan' : 'one';
    if (mode === 'pan') sc = Math.min(scH, Math.max(scW, Math.min(350, H * .44) / maxH));
    rowW = sumW * sc + n * 2 * F + (n - 1) * gap + 56;
    if (mode !== 'one') {
      let x = mode === 'pan' ? 28 : (W - (sumW * sc + n * 2 * F + (n - 1) * gap)) / 2; const cy = top + F + maxH * sc / 2;
      frames.forEach((f, i) => {
        const w = f.art.paint.w * sc, h = f.art.paint.h * sc;
        f.base = { cx: x + F + w / 2, cy, w, h };
        // a small picture still gets a plate wide enough to read, as long as it does not run into the next one
        const room = i < n - 1 ? w + 2 * F + gap - 18 : 260, pw = Math.max(w + 2 * F, Math.min(260, room));
        f.plate.style.cssText = `left:${mode === 'row' ? Math.min(x, W - 16 - pw) : x}px;top:${cy + maxH * sc / 2 + F + 20}px;width:${pw}px`;
        if (i === n - 1 && mode === 'pan') rowW = Math.max(rowW, x + pw + 28);
        x += w + 2 * F + gap;
      });
    } else frames.forEach(f => {
      const A = f.art.paint.aspect, h = Math.min(H - top - plateH - 2 * F - 14, (W - 2 * F - 36) / A), w = h * A, cy = top + F + h / 2;
      f.base = { cx: W / 2, cy, w, h };
      f.plate.style.cssText = `left:${Math.max(18, W / 2 - w / 2 - F)}px;top:${cy + h / 2 + F + 18}px;width:${Math.min(W - 36, Math.max(w + 2 * F, 300))}px`;
    });
    frames.forEach(f => { f.el.style.width = f.base.w + 'px'; f.el.style.height = f.base.h + 'px'; f.el.style.setProperty('--f', (F / 36).toFixed(3)); });
    stageClass('one', mode === 'one'); stageClass('pan', mode === 'pan');
    sig = '';
  }
  const stageClass = (c, on) => $('#stage').classList.toggle(c, on);

  // how far the row has slid along so that the picture at i (or between two) sits in the middle, without running off its ends
  function panAt(sl) {
    if (mode !== 'pan') return 0;
    const W = innerWidth, off = i => clamp(frames[i].base.cx - W / 2, 0, Math.max(0, rowW - W)), i0 = clamp(Math.floor(sl), 0, frames.length - 1), i1 = Math.min(i0 + 1, frames.length - 1);
    return lerp(off(i0), off(i1), sl - i0);
  }
  // where every frame is right now: the whole wall grows about the one you are walking toward
  function place(e) {
    const W = innerWidth, H = innerHeight, k = frames[cur], p = sat(e / .62), m = smooth(0, 1, p), pan = panAt(slide);
    const bx = f => f.base.cx + (mode === 'one' ? (f.i - slide) * W : -pan);
    const K = 1.3 * Math.max(W / k.base.w, H / k.base.h), s = Math.pow(K, p), kx = bx(k), nx = lerp(kx, W / 2, m), ny = lerp(k.base.cy, H / 2, m);
    for (const f of frames) {
      const n = f.now; n.s = s; n.p = p; n.w = f.base.w * s; n.h = f.base.h * s; n.cx = nx + (bx(f) - kx) * s; n.cy = ny + (f.base.cy - k.base.cy) * s;
      const pad = F * s + 4;
      f.vis = p < 1 && n.cx + n.w / 2 + pad > 0 && n.cx - n.w / 2 - pad < W && n.cy + n.h / 2 + pad > 0 && n.cy - n.h / 2 - pad < H;
    }
  }

  function dress(e) {
    const W = innerWidth, gone = frames[cur].now.p >= 1, px = n => n.toFixed(1) + 'px';
    let s = e.toFixed(4) + '|' + slide.toFixed(3) + '|' + cur;
    if (s === sig) return; sig = s;
    wall.style.display = gone ? 'none' : '';
    let path = 'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0';
    for (const f of frames) {
      const n = f.now, on = f.vis && !gone;
      f.el.style.display = on ? '' : 'none';
      if (on) {
        const l = n.cx - n.w / 2, r = n.cx + n.w / 2, tp = n.cy - n.h / 2, b = n.cy + n.h / 2;
        path += `, ${px(l)} ${px(tp)}, ${px(l)} ${px(b)}, ${px(r)} ${px(b)}, ${px(r)} ${px(tp)}, ${px(l)} ${px(tp)}, 0 0`;
        f.el.style.left = px(n.cx - f.base.w / 2); f.el.style.top = px(n.cy - f.base.h / 2); f.el.style.transform = `scale(${n.s.toFixed(4)})`;
      }
      const dim = mode === 'one' ? sat(1 - Math.abs(f.i - slide) * 1.6) : mode === 'pan' ? .7 + .3 * sat(1 - Math.abs(f.i - slide)) : 1, op = (1 - smooth(0, .16, e)) * dim;
      f.plate.style.opacity = op.toFixed(3);
      f.plate.style.transform = mode === 'one' ? `translateX(${((f.i - slide) * W).toFixed(1)}px)` : mode === 'pan' ? `translateX(${(-panAt(slide)).toFixed(1)}px)` : '';
      f.plate.style.pointerEvents = e > .04 || dim < .6 ? 'none' : '';
      f.plate.style.visibility = e > .2 || dim < .02 ? 'hidden' : '';
    }
    if (!gone) { wall.style.clipPath = path + ')'; wall.style.opacity = (1 - smooth(.3, .62, e)).toFixed(3); }
    gal.style.opacity = (1 - smooth(0, .16, e)).toFixed(3);
    gal.style.pointerEvents = e > .04 ? 'none' : '';
    gal.style.visibility = e > .2 ? 'hidden' : '';
  }

  function fly(to, dur, done) { flight = { k: 0, dur: calm ? Math.min(dur, .9) : dur, a: { pos: v.pos.clone(), az: v.az, el: v.el, fov: v.fov }, b: to, done }; }
  function settle() { t.pos.copy(v.pos); t.az = v.az; t.el = v.el; t.fov = v.fov; }
  function stop() { if (flight) { flight = null; settle(); } }

  function lens(f, tanHalf) {
    const W = innerWidth, H = innerHeight, c = f.cam, n = f.now;
    c.aspect = W / H; c.fov = 2 * Math.atan(tanHalf) / DEG; c.near = f.art.near || .6;
    c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] = -(n.cx - W / 2) / (W / 2);
    c.projectionMatrix.elements[9] = (n.cy - H / 2) / (H / 2);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.updateMatrixWorld(true);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
  }

  function update(dt, keys) {
    if (enter !== enterT) { const d = enterT - enter; enter += Math.sign(d) * Math.min(Math.abs(d), dt / (calm ? .8 : enterDur)); }
    const e = ease(enter), inside = enter > .98, k = frames[cur], art = k.art;
    if (mode !== 'row') { slide += (cur - slide) * (1 - Math.exp(-dt * (mode === 'pan' ? 5 : 7))); if (Math.abs(cur - slide) < .0005) slide = cur; } else slide = cur;

    if (driven) {
      // the film has the camera
    } else if (flight) {
      const f = flight; f.k = Math.min(1, f.k + dt / f.dur);
      const g = ease(f.k);
      v.pos.lerpVectors(f.a.pos, f.b.pos, g);
      v.pos.y += Math.sin(Math.PI * g) * Math.min(16, f.a.pos.distanceTo(f.b.pos) * .1);
      v.az = f.a.az + wrapPi(f.b.az - f.a.az) * g; v.el = lerp(f.a.el, f.b.el, g); v.fov = lerp(f.a.fov, f.b.fov, g);
      if (f.k >= 1) { flight = null; settle(); if (f.done) f.done(); }
    } else {
      if (inside && keys) {
        const ca = Math.cos(v.az), sa = Math.sin(v.az), high = t.pos.y - art.landH(t.pos.x, t.pos.z);
        const sp = (art.pace ? art.pace(high) : 26) * (keys.fast ? 2.7 : 1) * dt;
        t.pos.x += (sa * keys.f + ca * keys.r) * sp; t.pos.z += (-ca * keys.f + sa * keys.r) * sp; t.pos.y += (keys.u + Math.sin(v.el) * keys.f) * sp;
      }
      art.clamp(t.pos);
      t.pos.y = clamp(t.pos.y, art.landH(t.pos.x, t.pos.z) + art.floor, art.ceiling);
      t.el = clamp(t.el, -1.25, 1.5);
      const a = 1 - Math.exp(-dt * 5.5);
      v.pos.lerp(t.pos, a); v.az += wrapPi(t.az - v.az) * a; v.el += (t.el - v.el) * a; v.fov += (t.fov - v.fov) * a;
    }

    place(e);
    const W = innerWidth, H = innerHeight, free = smooth(.42, 1, e), g = 1 - smooth(0, .7, e);
    for (const f of frames) {
      f.focus = f === k && e > .5;
      if (f !== k && !f.vis) { f.clip = null; continue; }
      const c = f.cam, me = f === k, h = f.home, P = f.par, lean = f.art.lean;
      // on the wall, leaning left and right shows what stands in front of what
      P.x += (P.tx - P.x) * (1 - Math.exp(-dt * 3)); P.y += (P.ty - P.y) * (1 - Math.exp(-dt * 3));
      const az = me ? v.az : h.az, w = me ? g : 1;
      c.position.copy(me ? v.pos : h.pos);
      c.position.x += Math.cos(az) * P.x * lean[0] * w; c.position.z += Math.sin(az) * P.x * lean[0] * w; c.position.y += P.y * lean[1] * w;
      c.rotation.set(me ? v.el : h.el, -az, me ? v.roll : 0);
      const lock = f.art.paint.tanV * H / f.now.h;
      // on a tall screen the lens widens, so the canvas still fits across
      lens(f, me ? lerp(lock, Math.min(1.05, Math.tan(v.fov / 2) * Math.max(1, 1.2 * H / W)), free) : lock);
      const n = f.now;
      f.clip = n.p >= 1 ? null : { x: Math.max(0, n.cx - n.w / 2 - 1), y: Math.max(0, n.cy - n.h / 2 - 1), r: Math.min(W, n.cx + n.w / 2 + 1), b: Math.min(H, n.cy + n.h / 2 + 1) };
    }
    dress(e);
  }

  // the sight line through a point on the screen, for the picture you are in or for one hanging on the wall
  function ray(x, y, out, i) {
    const c = frames[i === undefined ? cur : i].cam;
    q.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).applyMatrix4(c.projectionMatrixInverse).normalize();
    return (out || new THREE.Vector3()).copy(q).transformDirection(c.matrixWorld);
  }
  // where a world point lands on the screen, or null if it is behind you
  function screen(p, out) {
    const c = frames[cur].cam;
    q.copy(p).applyMatrix4(c.matrixWorldInverse);
    if (q.z > -c.near) return null;
    q.applyMatrix4(c.projectionMatrix);
    out.x = (q.x * .5 + .5) * innerWidth; out.y = (.5 - q.y * .5) * innerHeight;
    return out;
  }
  function pose(pos, look, fov) { const d = look.clone().normalize(); return { pos: pos.clone(), az: azOf(d), el: elOf(d), fov: fov * DEG }; }
  // which frame, if any, is under this point of the wall
  function frameAt(x, y) { if (enter > .02) return -1; for (const f of frames) { const n = f.now; if (f.vis && Math.abs(x - n.cx) < n.w / 2 && Math.abs(y - n.cy) < n.h / 2) return f.i; } return -1; }
  function point(x, y) { for (const f of frames) { const n = f.now; f.par.tx = clamp((x - n.cx) / (n.w / 2), -1.3, 1.3); f.par.ty = -clamp((y - n.cy) / (n.h / 2), -1.3, 1.3); } }

  return { v, t, frames, init, layout, update, fly, stop, ray, screen, pose, frameAt, point, focus,
    get cam() { return frames[cur].cam; }, get art() { return frames[cur].art; }, get cur() { return cur; }, get HOME() { return frames[cur].home; }, get mode() { return mode; },
    get enter() { return enter; }, get flying() { return !!flight; }, get inside() { return enter > .98; },
    // what to paint this frame: one picture full-bleed once you are inside it, otherwise each picture through its own opening
    list() { return enter > .98 || frames[cur].now.p >= 1 ? [frames[cur]] : frames.filter(f => f.vis); },
    turn(d) { if (enter === 0) focus(clamp(cur + d, 0, frames.length - 1)); },
    goIn(i) { if (enter === 0 && i !== undefined && i !== cur) focus(i); enterT = 1; enterDur = 3.8; },
    goOut(d) { enterT = 0; enterDur = d || 3.8; },
    jumpIn(i) { if (i !== undefined && i !== cur) focus(i); enter = enterT = 1; },
    drive(on) { driven = on; flight = null; if (!on) { v.roll = 0; settle(); t.fov = frames[cur].home.fov; t.el = clamp(t.el, -1.1, 1.2); } } };
})();
