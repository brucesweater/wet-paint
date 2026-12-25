// ---------------------------------------------------------------- begin
function fail(msg) {
  $('#veil .mix').hidden = true;
  $('#veilMsg').textContent = msg || 'These paintings need WebGL 2 to move. A current Chrome, Edge, Safari or Firefox will show them.';
}

function boot() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: false, powerPreference: 'high-performance' }); }
  catch (e) { return fail(); }
  const gl = renderer.getContext();
  if (!renderer.capabilities.isWebGL2 || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return fail();
  renderer.autoClear = false;
  renderer.setClearColor(0x0a0d1c, 1);

  const pick = () => { let d = Math.min(devicePixelRatio || 1, 2); while (d > 1 && innerWidth * innerHeight * d * d > 5.2e6) d -= .25; return d; };
  let dpr = pick(), cap = 2;
  const resize = () => { dpr = Math.min(pick(), cap); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); View.layout(); Film.size(); };

  ARTS.forEach(a => a.init(renderer));
  View.init();
  Film.init(renderer);
  UI.init();
  resize();
  addEventListener('resize', resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  $('#count').textContent = (Math.round(ARTS.reduce((n, a) => n + a.strokes, 0) / 1000) * 1000).toLocaleString('en-US');

  let last = 0, time = 0, frames = 0, slow = 0, tuned = 0;
  // one frame of everything; the browser calls it, and so can a test
  function tick(dt) {
    time += dt;
    UI.update(dt, time);
    Film.update(dt);
    View.update(dt, UI.keys);
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    renderer.clear();
    if (Film.shooting) {
      const f = View.frames[View.cur];
      f.art.update(dt, time, true);
      f.art.sky.root.position.copy(f.cam.position);
      Film.render();
    } else {
      // each picture is painted through its own opening in the wall, or right across the screen once you are inside it
      const H = innerHeight;
      for (const f of View.list()) {
        f.art.update(dt, time, f.focus);
        f.art.sky.root.position.copy(f.cam.position);
        const c = f.clip;
        if (c && c.r > c.x && c.b > c.y) { renderer.setScissorTest(true); renderer.setScissor(c.x, H - c.b, c.r - c.x, c.b - c.y); }
        else if (c) continue;
        else renderer.setScissorTest(false);
        renderer.render(f.art.sky.scene, f.cam);
        renderer.render(f.art.scene, f.cam);
      }
      renderer.setScissorTest(false);
    }
    UI.late(dt);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now;
    tick(clamp(raw || .016, .001, .05));
    // if the machine is struggling, paint with a slightly bigger brush rather than drop frames
    if (++frames > 40 && tuned < 3 && raw < .25 && !Film.on) {
      slow += raw;
      if (frames === 130) {
        if (slow / 90 > .026) { tuned++; cap = Math.max(1, dpr - .5); ARTS.forEach(a => a.sky.thin(tuned > 1 ? .62 : .8)); resize(); frames = 0; }
        else tuned = 3;
        slow = 0;
      }
    }
  }
  requestAnimationFrame(t => { last = t; frame(t); });
  setTimeout(() => { const v = $('#veil'); v.style.opacity = 0; v.style.pointerEvents = 'none'; setTimeout(() => v.remove(), 1600); }, 350);
  window.wet = { ARTS, View, UI, Sound, Film, Music, renderer, tick, step(sec) { for (let t = 0; t < sec; t += 1 / 60) tick(1 / 60); } };
}

if (!window.THREE) fail('The drawing library did not load. Check the connection and reload.');
else {
  // start on the first frame; or, if the page opened in a tab nobody is looking at, a moment later anyway
  let started = false;
  const go = () => { if (started) return; started = true; try { boot(); } catch (e) { console.error(e); fail('Something went wrong while mixing the paint: ' + e.message); } };
  requestAnimationFrame(() => setTimeout(go, 40)); setTimeout(go, 2500);
}
})();
