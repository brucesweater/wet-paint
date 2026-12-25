// ---------------------------------------------------------------- hands
const UI = (() => {
  const stage = $('#stage'), canvas = $('#gl'), brush = $('#brush'), card = $('#card'), hint = $('#hint'), top = $('#top'), rail = $('#rail');
  const ptr = { x: -9, y: -9, down: false, moved: 0, t0: 0, over: false, type: 'mouse', has: false, at: -2, dir: new THREE.Vector3(), prev: new THREE.Vector3() };
  const touches = new Map(), keys = { f: 0, r: 0, u: 0, fast: false }, held = new Set();
  const E = new THREE.Vector3(), N = new THREE.Vector3(), D = new THREE.Vector3(), A = new THREE.Vector3(), P2 = { x: 0, y: 0 };
  let stops = [], marks = [], cur = -1, time = 0, pinch = 0, wasInside = false, tick = 0, swap = 0, toastT = 0, dressed = -1;
  const hints = [];       // per painting: how far through its hints you are

  function toast(msg) {
    const t = $('#toast');
    if (!msg) return t.classList.remove('on');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 6500);
  }
  function musicLabel(busy) {
    const text = busy ? 'Music: listening…' : Music.has ? 'Music: ' + Music.name : 'Music: built in';
    document.querySelectorAll('.mus').forEach(b => { b.textContent = text; b.title = Music.has ? 'Choose a different track' : 'Play a track of your own on the rides'; });
    $('#musicX').hidden = !Music.has || !!busy;
  }
  function setSound(v) {
    Sound.set(v);
    document.querySelectorAll('.snd').forEach(b => { b.setAttribute('aria-pressed', v); b.textContent = v ? 'Sound on' : 'Sound off'; });
  }

  // ---- going in and out
  // The rail under a painting is that painting's own: its ride, its two dials, its one extra thing to do.
  function dress(i) {
    if (i === dressed) return; dressed = i;
    const art = ARTS[i], box = $('#dials');
    $('#name').textContent = art.title; $('#ride').textContent = art.ride;
    box.textContent = '';
    art.dials.forEach(d => {
      const lab = document.createElement('label'), sp = document.createElement('span'), inp = document.createElement('input'), em = document.createElement('em');
      lab.className = 'dial'; lab.htmlFor = inp.id = 'dial-' + art.id + '-' + d.id; sp.textContent = d.label;
      inp.type = 'range'; inp.min = 0; inp.max = 100; inp.value = Math.round(d.value * 100);
      const set = () => { d.value = inp.value / 100; em.textContent = d.set(d.value); };
      inp.addEventListener('input', set); set();
      lab.append(sp, inp, em); box.appendChild(lab);
    });
    $('#extra').textContent = art.extra.label;
    cur = -1; card.classList.add('off');
  }
  function goIn(i) {
    if (View.enter > 0 || Film.on) return;
    if (i === undefined) i = View.cur;
    if (Sound.on) { Sound.start(); Sound.score(ARTS[i].score); }
    dress(i); View.goIn(i);
  }
  function goOut() {
    closeCard(); View.stop();
    const h = View.HOME;
    View.fly({ pos: h.pos.clone(), az: h.az, el: h.el, fov: h.fov }, 2.2, () => View.goOut());
  }
  function ride(i) {
    if (Film.on) return;
    if (i === undefined) i = View.cur;
    if (Music.has && !Sound.on) toast('Sound is off, so the ride will be silent.');
    dress(i); Film.start(i);
  }
  function moved() { if (View.flying) View.stop(); }

  // ---- stories
  function fill(i) {
    const s = stops[View.cur][i];
    $('#cKick').textContent = s.kick; $('#cTitle').textContent = s.title; $('#cBody').textContent = s.body; $('#cNum').textContent = (i + 1) + ' / ' + stops[View.cur].length;
    card.classList.remove('off');
  }
  function show(i) {
    if (Film.on) return;
    const list = stops[View.cur];
    i = (i + list.length) % list.length;
    const first = cur < 0; cur = i;
    View.fly(list[i].pose, 4.2);
    clearTimeout(swap);
    if (first) fill(i); else { card.classList.add('off'); swap = setTimeout(() => fill(i), 380); }
  }
  function closeCard() { clearTimeout(swap); cur = -1; card.classList.add('off'); }

  function click(x, y) {
    if (Film.on) return;
    if (!View.inside) { const i = View.frameAt(x, y); if (i >= 0) goIn(i); return; }
    View.art.click(View.cam.position, View.ray(x, y));
  }

  function init() {
    // a plate under each frame
    ARTS.forEach((art, i) => {
      const p = document.createElement('aside');
      p.className = 'plate';
      p.innerHTML = '<p class="who"></p><h2></h2><p class="meta"></p><div class="go"><button class="enter" type="button">Step inside</button><button class="quiet play" type="button"></button></div>';
      const who = p.children[0], sp = document.createElement('span');
      who.textContent = art.by; sp.textContent = art.life; who.appendChild(sp);
      p.children[1].textContent = art.title;
      p.children[2].textContent = art.meta + ' · ' + art.medium;
      const [enterB, rideB] = p.querySelectorAll('button');
      enterB.id = 'enter-' + art.id; rideB.id = 'ride-' + art.id; rideB.textContent = art.ride;
      enterB.addEventListener('click', () => goIn(i)); rideB.addEventListener('click', () => ride(i));
      $('#plates').appendChild(p); View.frames[i].plate = p;
      hints.push({ t: 0, i: -1 });
    });
    stops = ARTS.map(a => a.stops());
    const box = $('#marks');
    stops.forEach((list, ai) => list.forEach((s, i) => {
      if (!s.name) return;
      const b = document.createElement('button');
      b.className = 'mark'; b.type = 'button'; b.setAttribute('aria-label', s.name);
      b.innerHTML = '<span></span>'; b.firstChild.textContent = s.name;
      b.style.opacity = 0; b.style.pointerEvents = 'none';
      b.addEventListener('click', () => show(i));
      box.appendChild(b); marks.push({ el: b, i, ai, s, on: false });
    }));
    if (coarse) $('#how').textContent = 'Run a finger through their skies, then step inside one.';
    dress(0);

    canvas.addEventListener('pointerdown', e => {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      Object.assign(ptr, { type: e.pointerType, down: true, x: e.clientX, y: e.clientY, moved: 0, t0: performance.now(), over: true, has: false });
      if (touches.size === 2) pinch = spread();
      stage.classList.add('dragging');
    });
    canvas.addEventListener('pointermove', e => {
      ptr.type = e.pointerType; ptr.over = true;
      if (touches.has(e.pointerId)) { const t = touches.get(e.pointerId); t.x = e.clientX; t.y = e.clientY; }
      if (touches.size === 2) {
        const s = spread();
        if (View.inside && !Film.on) { moved(); View.t.pos.addScaledVector(View.ray(innerWidth / 2, innerHeight / 2), (s - pinch) * step() * 1.8); }
        pinch = s; ptr.moved += 99; return;
      }
      const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
      ptr.x = e.clientX; ptr.y = e.clientY;
      if (ptr.down) {
        ptr.moved += Math.abs(dx) + Math.abs(dy);
        if (View.inside && !Film.on && ptr.moved > 5) { moved(); const k = View.cam.fov * DEG / innerHeight; View.t.az -= dx * k; View.t.el += dy * k; }
      }
      View.point(ptr.x, ptr.y);
    });
    const up = e => {
      touches.delete(e.pointerId);
      if (!ptr.down) return;
      ptr.down = touches.size > 0;
      if (!ptr.down) stage.classList.remove('dragging');
      if (e.type === 'pointerup' && ptr.moved < 7 && performance.now() - ptr.t0 < 450 && touches.size === 0) click(e.clientX, e.clientY);
      if (e.pointerType !== 'mouse') ptr.over = false;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', () => { if (!ptr.down) ptr.over = false; });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      if (Film.on) return;
      if (!View.inside) { if (e.deltaY < 0) { const i = View.frameAt(e.clientX, e.clientY); if (i >= 0) goIn(i); } return; }
      moved();
      View.t.pos.addScaledVector(View.ray(innerWidth / 2, innerHeight / 2), clamp(-e.deltaY, -140, 140) * step());
    }, { passive: false });

    addEventListener('keydown', e => {
      if (e.target && e.target.tagName === 'INPUT') return;
      held.add(e.code);
      if (e.code === 'Escape') { if (Film.on) Film.skip(); else if (cur >= 0) closeCard(); else if (View.inside) goOut(); }
      else if (e.code === 'KeyR' && !Film.on) ride();
      else if (e.code === 'KeyM') setSound(!Sound.on);
      else if (e.code === 'KeyH') stage.classList.toggle('bare');
      else if (e.code === 'Enter' && View.enter === 0 && document.activeElement === document.body) goIn();
      else if (View.enter === 0 && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) View.turn(e.code === 'ArrowLeft' ? -1 : 1);
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    addEventListener('keyup', e => held.delete(e.code));
    addEventListener('blur', () => held.clear());

    $('#back').addEventListener('click', goOut);
    $('#prev').addEventListener('click', () => View.turn(-1)); $('#next').addEventListener('click', () => View.turn(1));
    document.querySelectorAll('.snd').forEach(b => b.addEventListener('click', () => setSound(!Sound.on)));
    $('#ride').addEventListener('click', () => ride()); $('#skip').addEventListener('click', Film.skip);
    $('#extra').addEventListener('click', () => { View.art.extra.run(); $('#extra').textContent = View.art.extra.label; });
    // a track of the visitor's own for the rides: chosen from their device, or dropped onto the wall
    const pickFile = $('#musicFile');
    document.querySelectorAll('.mus').forEach(b => b.addEventListener('click', () => pickFile.click()));
    pickFile.addEventListener('change', () => { if (pickFile.files[0]) Music.load(pickFile.files[0]); pickFile.value = ''; });
    $('#musicX').addEventListener('click', () => Music.clear());
    addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
    addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) { e.preventDefault(); Music.load(f); } });
    Music.onChange = (kind, msg) => { musicLabel(kind === 'busy'); if (kind !== 'busy' && kind !== 'restored') toast(msg); };
    Music.restore();
    $('#cPrev').addEventListener('click', () => show(cur - 1));
    $('#cNext').addEventListener('click', () => show(cur + 1));
    $('#cClose').addEventListener('click', closeCard);

    // canvas weave over everything, so the light catches a ground under the paint
    const c = document.createElement('canvas'); c.width = c.height = 240;
    const g = c.getContext('2d'), im = g.createImageData(240, 240);
    for (let y = 0, i = 0; y < 240; y++) for (let x = 0; x < 240; x++, i += 4) {
      const w = 128 + (Math.random() - .5) * 74 + Math.sin(x * Math.PI / 2) * 13 + Math.sin(y * Math.PI / 2) * 13;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = w; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    $('#grain').style.backgroundImage = `url(${c.toDataURL()})`;
  }
  function spread() { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
  // how far one notch of the wheel carries you: a stride when you are standing on something, a long way when you are high above it
  function step() { const art = View.art, p = View.t.pos; return art.pace ? art.pace(p.y - art.landH(p.x, p.z)) * .012 : .17; }

  function update(dt, now) {
    time = now;
    keys.f = (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0) - (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0);
    keys.r = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
    keys.u = (held.has('KeyE') || held.has('Space') ? 1 : 0) - (held.has('KeyQ') || held.has('KeyC') ? 1 : 0);
    keys.fast = held.has('ShiftLeft') || held.has('ShiftRight');
    if (Film.on) keys.f = keys.r = keys.u = 0;
    if (View.inside && (keys.f || keys.r || keys.u)) moved();
    Sound.hush(View.enter > .5 ? View.art.quiet : 0);
  }

  // after the camera has moved: the brush, the paint it pushes, the markers
  function late(dt) {
    const inside = View.inside, art = View.art, ai = View.cur;
    if (inside !== wasInside) {
      wasInside = inside;
      stage.classList.toggle('inside', inside);
      top.classList.toggle('gone', !inside); rail.classList.toggle('gone', !inside);
      if (!inside) hint.classList.add('gone');
    }
    const H = hints[ai];
    if (inside && !Film.on && H.i < art.hints.length) {
      H.t += dt;
      const i = Math.floor(H.t / 6.5), ph = H.t % 6.5;
      if (i < art.hints.length && (i !== H.i || hint.textContent !== art.hints[i])) { H.i = i; hint.textContent = art.hints[i]; }
      if (i >= art.hints.length) H.i = art.hints.length;
      hint.classList.toggle('gone', i >= art.hints.length || ph < .35 || ph > 5.4 || cur >= 0);
    }

    // which picture is the cursor in: the one you are inside, or one on the wall
    const over = !ptr.over || View.flying || Film.on ? -1 : inside ? (ptr.down ? -1 : ai) : View.frameAt(ptr.x, ptr.y);
    stage.classList.toggle('brushing', over >= 0 && ptr.type === 'mouse');
    if (over >= 0) {
      brush.style.transform = `translate(${ptr.x}px,${ptr.y}px)`;
      const A2 = ARTS[over], cam = View.frames[over].cam;
      View.ray(ptr.x, ptr.y, ptr.dir, over);
      if (A2.look) A2.look(cam.position, ptr.dir);          // some pictures want to know where you are looking
      if (ptr.has && ptr.at === over && ptr.dir.y > -.06) {
        const dv = ptr.dir;
        E.set(-dv.z, 0, dv.x).normalize(); N.crossVectors(E, dv); D.copy(dv).sub(ptr.prev);
        const pe = D.dot(E) * 57.3, pn = D.dot(N) * 57.3, m = Math.hypot(pe, pn);
        if (m > .015 && m < 10) {
          const k = Math.min(1, 3.4 / m);
          A2.sky.push(dv, pe * k, pn * k, clamp(cam.fov * .085, 2.6, 6));
          if (inside && A2.hover) A2.hover(cam.position, dv);
        }
      }
      ptr.prev.copy(ptr.dir); ptr.has = true; ptr.at = over;
    } else ptr.has = false;

    const showMarks = inside && !View.flying && !Film.on && !stage.classList.contains('bare');
    for (const m of marks) {
      let on = false;
      if (showMarks && m.ai === ai && m.i !== cur) {
        if (m.s.sky) A.copy(View.cam.position).addScaledVector(m.s.sky, 2000); else A.copy(m.s.at);
        const p = View.screen(A, P2);
        if (p && p.x > 20 && p.x < innerWidth - 20 && p.y > 60 && p.y < innerHeight - 110) { on = true; m.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; }
      }
      if (on !== m.on) { m.on = on; m.el.style.opacity = on ? 1 : 0; m.el.style.pointerEvents = on ? '' : 'none'; m.el.tabIndex = on ? 0 : -1; }
    }
    if ((tick++ & 15) === 0) {
      const ex = $('#extra'); ex.disabled = !art.extra.enabled(); if (ex.textContent !== art.extra.label) ex.textContent = art.extra.label;
      $('#prev').disabled = ai === 0; $('#next').disabled = ai === ARTS.length - 1;
    }
  }

  return { init, update, late, keys, goIn, goOut, ride, show, click, closeCard };
})();
