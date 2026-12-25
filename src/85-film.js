// ---------------------------------------------------------------- the film
// Each painting has one: a single unbroken shot of about twenty seconds, flown live through its own world,
// so it plays at whatever hour and in whatever sky you have made. The painting supplies the route as a handful
// of keys (where, which way, what lens); this turns them into a move with no corners in it and films it
// in two layers, so the ground can streak while the sky holds still.
const Film = (() => {
  const stage = $('#stage'), cap = $('#cap'), curtain = $('#curtain');
  const HZ = 60, CH = 12;       // channels: x y z, heading, pitch, lens, roll, ground blur, side blur, dark, sky zoom, punch
  const K = [], marks = {}, a = new Float32Array(CH), b = new Float32Array(CH);
  const vel = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  let on = false, busy = false, closing = false, T = 0, endT = 0, lines = [], cues = [0], shown = -1, fired = {}, baked = null, NB = 0, warm = 0, art = null;
  let R = null, rtSky = null, rtWorld = null, mat = null, fs = null, fsCam = null;
  const m = { speed: 0, yaw: 0, pitch: 0, roll: 0 };

  const key = (t, p, az, el, o) => K.push({ t, v: [p[0], p[1], p[2], az, el, o.fov, o.roll || 0, o.blur || 0, o.side || 0, o.dark || 0, o.sz || 0, o.punch || 0] });
  function plan() {
    K.length = 0; for (const k in marks) delete marks[k];
    const r = art.film.plan(key, marks);
    endT = r.end; lines = r.lines; cues = r.cues || [0];
    bake();
  }

  // The keys are unevenly spaced, so the curve through them is too. It is then sampled sixty times a second
  // and passed three times through a short averaging window, which leaves no corner anywhere in the move.
  function slope(k0, k1, k2, i) {
    if (k0 === k1) return (k2.v[i] - k1.v[i]) / (k2.t - k1.t);
    if (k1 === k2) return (k1.v[i] - k0.v[i]) / (k1.t - k0.t);
    const h0 = k1.t - k0.t, h1 = k2.t - k1.t;
    return ((k1.v[i] - k0.v[i]) / h0 * h1 + (k2.v[i] - k1.v[i]) / h1 * h0) / (h0 + h1);
  }
  function bake() {
    const n = K.length, W = 6;
    NB = Math.ceil(endT * HZ) + 1;
    let src = new Float32Array(NB * CH), dst = new Float32Array(NB * CH), seg = 0;
    for (let j = 0; j < NB; j++) {
      const t = clamp(j / HZ, K[0].t, K[n - 1].t - 1e-4);
      while (seg < n - 2 && K[seg + 1].t <= t) seg++;
      const k0 = K[Math.max(0, seg - 1)], k1 = K[seg], k2 = K[seg + 1], k3 = K[Math.min(n - 1, seg + 2)];
      const h = k2.t - k1.t, u = (t - k1.t) / h, u2 = u * u, u3 = u2 * u;
      const c0 = 2 * u3 - 3 * u2 + 1, c1 = u3 - 2 * u2 + u, c2 = -2 * u3 + 3 * u2, c3 = u3 - u2;
      for (let i = 0; i < CH; i++) src[j * CH + i] = c0 * k1.v[i] + c1 * slope(k0, k1, k2, i) * h + c2 * k2.v[i] + c3 * slope(k1, k2, k3, i) * h;
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < CH; i++) for (let j = 0; j < NB; j++) {
        let s = 0;
        for (let k = -W; k <= W; k++) s += src[clamp(j + k, 0, NB - 1) * CH + i];
        dst[j * CH + i] = s / (2 * W + 1);
      }
      const sw = src; src = dst; dst = sw;
    }
    baked = src;
  }
  function sample(t, out) {
    const x = clamp(t * HZ, 0, NB - 1.001), j = Math.floor(x), f = x - j;
    for (let i = 0; i < CH; i++) out[i] = lerp(baked[j * CH + i], baked[(j + 1) * CH + i], f);
    return out;
  }

  // ---- the camera: two layers, so the ground can streak while the stars hold still
  function init(renderer) {
    R = renderer;
    fs = new THREE.Scene(); fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    mat = shader({
      uniforms: { tSky: { value: null }, tWorld: { value: null }, uFoe: { value: new THREE.Vector2() }, uPan: { value: new THREE.Vector2() }, uRayY: { value: new THREE.Vector3() },
        uTan: { value: new THREE.Vector2(1, 1) }, uGround: { value: 0 }, uSide: { value: 0 }, uRoll: { value: 0 }, uSkyZoom: { value: 0 }, uDark: { value: 0 }, uDarkC: { value: new THREE.Vector3(.006, .018, .014) }, uPunch: { value: 0 }, uVig: { value: 1 }, uAspect: { value: 1 }, uSeed: { value: 0 } },
      vertexShader: V_FULL,
      fragmentShader: HEAD + `
in vec2 vUv; out vec4 o;
uniform sampler2D tSky, tWorld;
uniform vec2 uFoe, uPan, uTan; uniform vec3 uRayY;
uniform float uGround, uSide, uRoll, uSkyZoom, uDark, uPunch, uVig, uAspect, uSeed; uniform vec3 uDarkC;
void main(){
  vec2 p = vUv*2. - 1.;
  // Things streak away from the point we are flying at, and the nearer they are the longer the streak.
  // Ground is near where the sight line dips steeply; walls and houses are near at the edges of the frame.
  // Whatever lies dead ahead stays sharp, and so does the sky.
  float ry = uRayY.z + p.x*uTan.x*uRayY.x + p.y*uTan.y*uRayY.y;
  vec2 d = p - uFoe; float rd = length(d*vec2(uAspect, 1.));
  float z = max(clamp(-ry*uGround, 0., .36), uSide*smoothstep(.3, 1.3, rd))*smoothstep(.04, .42, rd);
  vec2 spin = uRoll*vec2(-p.y/uAspect, p.x*uAspect);
  vec2 sw = (-d*z + uPan + spin)*.5, ss = ((uPan + spin)*.3 - p*uSkyZoom)*.5;
  float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)) + uSeed));
  vec3 land = vec3(0.), sky = vec3(0.); float cov = 0.;
  for (int i = 0; i < 20; i++) {
    float f = (float(i) + j)/20. - .5;
    vec4 c = texture(tWorld, vUv + sw*f);
    land += c.rgb; cov += sqrt(c.a);
    sky += texture(tSky, vUv + ss*f).rgb;
  }
  vec3 col = clamp((land + sky*(1. - cov/20.))/20.*(1. + uPunch), 0., 1.);
  col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, 1.14);           // a little more colour,
  col = mix(col, col*col*(3. - 2.*col), .3);                          // a little more bite
  col *= 1. - uVig*.6*smoothstep(.5, 1.5, length(p*vec2(.92, 1.)));
  col = mix(col, uDarkC, uDark);
  o = vec4(col, 1.);
}` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    q.frustumCulled = false; fs.add(q);
  }
  function size() { if (rtSky) { rtSky.dispose(); if (rtWorld.depthTexture) rtWorld.depthTexture.dispose(); rtWorld.dispose(); rtSky = rtWorld = null; } }   // made again, at the new size, when next needed
  function alloc() {
    const s = R.getDrawingBufferSize(new THREE.Vector2());
    const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, stencilBuffer: false };
    rtSky = new THREE.WebGLRenderTarget(s.x, s.y, Object.assign({ depthBuffer: false }, opt));
    rtWorld = THREE.WebGLMultisampleRenderTarget ? new THREE.WebGLMultisampleRenderTarget(s.x, s.y, Object.assign({ depthBuffer: true }, opt)) : new THREE.WebGLRenderTarget(s.x, s.y, Object.assign({ depthBuffer: true }, opt));
    rtWorld.samples = 4;
    // ask for a full-depth buffer: the default is too coarse to keep near and far paint apart
    rtWorld.depthTexture = new THREE.DepthTexture(s.x, s.y); rtWorld.depthTexture.type = THREE.UnsignedIntType;
  }
  function render() {
    // a print is filmed as it is: no streaks and no grading, every frame its own clean impression
    if (art.film.raw) { R.setRenderTarget(null); R.render(art.sky.scene, View.cam); R.render(art.scene, View.cam); return; }
    if (!rtSky) alloc();
    const cam = View.cam, U = mat.uniforms, tau = 1 / 38;
    R.setRenderTarget(rtSky); R.setClearColor(0x000000, 1); R.clear(); R.render(art.sky.scene, cam);
    R.setRenderTarget(rtWorld); R.setClearColor(0x000000, 0); R.clear(); R.render(art.scene, cam);
    R.setRenderTarget(null); R.setClearColor(0x0a0d1c, 1);
    const tanV = Math.tan(cam.fov * DEG / 2), tanH = tanV * cam.aspect;
    cam.matrixWorld.extractBasis(X, Y, Z);
    const vx = vel.dot(X), vy = vel.dot(Y), vz = -vel.dot(Z), sp = vel.length();
    if (sp > 1e-4 && Math.abs(vz) > .12 * sp) U.uFoe.value.set(clamp(vx / vz / tanH, -3, 3), clamp(vy / vz / tanV, -3, 3));
    else if (sp > 1e-4) U.uFoe.value.set(vx / sp * 3, vy / sp * 3);
    const height = Math.max(.9, cam.position.y - art.landH(cam.position.x, cam.position.z));
    U.uGround.value = clamp(m.speed * tau / height, 0, 2.4) * clamp(b[7], 0, 1);
    U.uSide.value = clamp(m.speed * tau / 4.2, 0, .34) * clamp(b[8], 0, 1);
    U.uPan.value.set(clamp(m.yaw * tau * .55 / tanH, -.2, .2), clamp(m.pitch * tau * .55 / tanV, -.2, .2));
    U.uRoll.value = clamp(m.roll * tau, -.07, .07);
    U.uDark.value = clamp(b[9], 0, 1); U.uDarkC.value.fromArray(art.film.dark); U.uSkyZoom.value = clamp(b[10], 0, .6); U.uPunch.value = clamp(b[11], 0, .5);
    U.uVig.value = 1 - smooth(endT - 1.3, endT - .1, T);
    U.uRayY.value.set(X.y, Y.y, -Z.y); U.uTan.value.set(tanH, tanV); U.uAspect.value = cam.aspect; U.uSeed.value = (T * 7.13) % 1;
    U.tSky.value = rtSky.texture; U.tWorld.value = rtWorld.texture;
    R.render(fs, fsCam);
  }

  // ---- running it
  function once(name, fn) { if (!fired[name] && T >= marks[name]) { fired[name] = 1; fn(); } }
  function start(i, atOnce) {
    if (on || busy) return;
    busy = true;
    art = ARTS[i === undefined ? View.cur : i];
    UI.closeCard(); View.stop();
    stage.classList.add('film'); curtain.classList.add('on');
    if (Sound.on) { Sound.start(); Sound.score(art.score); }
    Music.arm(7);
    const go = () => {
      View.jumpIn(i);
      plan();
      T = 0; closing = false; fired = {}; shown = -1; cap.classList.remove('on');
      View.drive(true);
      // The first frames through the film camera make the graphics card build new pipelines, which can take a moment.
      // They are drawn behind the black, with the clock stopped, so the shot itself starts clean.
      warm = 4; on = true; busy = false;
      update(0);
    };
    if (atOnce) go(); else setTimeout(go, 540);
  }
  function finish() {
    on = false; closing = false;
    stage.classList.remove('film'); cap.classList.remove('on');
    View.drive(false); Sound.rush(0); art.film.done();
    Music.stop(.7);
  }
  function skip() { if (on && !closing) finish(); }

  function update(dt) {
    if (!on) return;
    if (warm > 0) { dt = 0; if (--warm === 0) { curtain.classList.remove('on'); Music.begin(cues); } }
    T += dt;
    if (closing) { if (T > endT + 1 && View.enter === 0) finish(); }
    else {
      sample(T - 1 / HZ, a); sample(T, b);
      const v = View.v;
      v.pos.set(b[0], b[1], b[2]); v.az = b[3]; v.el = b[4]; v.fov = clamp(b[5], 8, 96) * DEG; v.roll = b[6];
      vel.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      m.speed = vel.length() * HZ; m.yaw = (b[3] - a[3]) * HZ * Math.cos(b[4]); m.pitch = (b[4] - a[4]) * HZ; m.roll = (b[6] - a[6]) * HZ;
      Sound.rush(clamp(m.speed / 42, 0, 1) * (.35 + .65 * clamp(b[7] + b[8], 0, 1)) + clamp(Math.abs(m.roll) / 9, 0, .5));
      Music.roll(T, dt);
      art.film.frame(T, v, m, once, () => on);

      if (T >= endT) {      // the wind has stopped: hang it back on the wall
        closing = true;
        v.pos.copy(View.HOME.pos); v.az = 0; v.el = View.HOME.el; v.fov = View.HOME.fov; v.roll = 0;
        stage.classList.remove('film'); Sound.rush(0); art.film.done();
        Music.stop(3);
        View.goOut(2.5);
      }
    }
    let now = -1;
    for (let i = 0; i < lines.length; i++) if (T >= lines[i][0] && T < lines[i][1]) now = i;
    if (now !== shown) { shown = now; if (now >= 0) cap.textContent = lines[now][2]; cap.classList.toggle('on', now >= 0); }
  }

  return { init, size, start, skip, update, render, marks,
    get on() { return on || busy; }, get shooting() { return on && !closing; }, get time() { return T; }, set time(v) { T = v; }, get length() { return endT; } };
})();
