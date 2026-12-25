// ---------------------------------------------------------------- the sound of it
// Nothing recorded: wind is filtered noise, the harmony is four slow chords, each star is a struck note.
const Sound = (() => {
  let ctx = null, out = null, wet = null, windG = null, windF = null, hiss = null, white = null, on = true, live = false, chord = 0, level = 1, air = .12, ducked = 1;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function room(sec) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / n, w = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6); lp += (w - lp) * (.55 - .4 * t); d[i] = lp; }
    }
    return b;
  }
  function start() {
    if (live || !on) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    live = true;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0; out.connect(comp);
    out.gain.linearRampToValueAtTime(.7, ctx.currentTime + 4);
    const verb = ctx.createConvolver(); verb.buffer = room(3.4);
    wet = ctx.createGain(); wet.gain.value = .55; wet.connect(verb); verb.connect(out);

    // wind: a loop of soft noise whose head is cross-faded onto its tail so the seam cannot be heard
    const n = ctx.sampleRate * 5, f = ctx.sampleRate, raw = new Float32Array(n + f); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .03; b1 = .96 * b1 + w * .12; b2 = .6 * b2 + w * .35; raw[i] = (b0 * 3 + b1 + b2 * .25) * .5; }
    const nb = ctx.createBuffer(1, n, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < n; i++) nd[i] = i < f ? raw[i] * (i / f) + raw[n + i] * (1 - i / f) : raw[i];
    hiss = nb;
    white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const wd = white.getChannelData(0); for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
    const bp = windF = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = .7;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 170; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
    windG = ctx.createGain(); windG.gain.value = .14;
    src.connect(bp); bp.connect(windG); windG.connect(out); windG.connect(wet); src.start();
    pad();
  }
  let CHORDS = [[38, 45, 53, 57, 64], [34, 41, 50, 57, 62], [41, 48, 55, 57, 64], [36, 43, 52, 55, 62]];
  // each painting brings its own slow harmony; the next chord to come round is taken from it
  function score(s) { if (s && s.chords) CHORDS = s.chords; }
  function pad() {
    if (!live) return;
    const t = ctx.currentTime + .05, notes = CHORDS[chord++ % CHORDS.length], dur = 15;
    notes.forEach((m, i) => {
      const g = ctx.createGain(), f = ctx.createBiquadFilter(), peak = i === 0 ? .05 : .03;
      f.type = 'lowpass'; f.frequency.value = 900;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 5); g.gain.linearRampToValueAtTime(peak, t + dur - 1); g.gain.linearRampToValueAtTime(0, t + dur + 5);
      [-5, 5].forEach(det => { const o = ctx.createOscillator(); o.type = i === 0 ? 'sine' : 'triangle'; o.frequency.value = mtof(m); o.detune.value = det + Math.random() * 4 - 2; o.connect(f); o.start(t); o.stop(t + dur + 5.2); });
      f.connect(g); g.connect(out); g.connect(wet);
    });
    setTimeout(pad, (dur - 1) * 1000);
  }
  function strike(freq, pan, vel, partials) {
    if (!live || !on) return;
    const t = ctx.currentTime, g = ctx.createGain(); g.gain.value = vel;
    let node = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1); g.connect(p); node = p; }
    node.connect(out); node.connect(wet);
    partials.forEach(([r, a, d]) => {
      const o = ctx.createOscillator(), e = ctx.createGain();
      o.frequency.value = freq * r;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + .008); e.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(e); e.connect(g); o.start(t); o.stop(t + d + .05);
    });
  }
  // a clock's tick: a small dry click
  const tick = (vel, pan, hi) => strike(hi ? 3150 : 2350, pan, (vel === undefined ? .2 : vel) * level, [[1, .30, .045], [1.73, .12, .03], [.41, .07, .06]]);
  const chime = (midi, pan, vel) => strike(mtof(midi), pan, (vel === undefined ? .5 : vel) * level, [[1, .22, 2.8], [2.76, .06, 1.3], [5.4, .022, .6], [.5, .05, 2.2]]);
  function bell() {
    for (let i = 0; i < 3; i++) setTimeout(() => strike(196, 0, .5, [[.5, .18, 6], [1, .42, 5], [1.183, .22, 3.6], [1.506, .16, 2.8], [2, .2, 2.4], [2.514, .1, 1.6], [2.662, .08, 1.3], [3.011, .06, 1], [4.166, .035, .7]]), i * 1500);
  }
  function wind(w) { air = .05 + .2 * w; if (live) windG.gain.setTargetAtTime(air, ctx.currentTime, .6); }
  // the air tearing past when the camera is the wind
  function rush(x) {
    if (!live) return;
    windG.gain.setTargetAtTime(air + .34 * x, ctx.currentTime, .12); windF.frequency.setTargetAtTime(420 + 560 * x, ctx.currentTime, .18);
  }
  function whoosh(vel) {
    if (!live || !on) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(1500, t + .35); f.frequency.exponentialRampToValueAtTime(220, t + 1.1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel || .5, t + .3); g.gain.exponentialRampToValueAtTime(.0005, t + 1.25);
    s.connect(f); f.connect(g); g.connect(out); g.connect(wet); s.start(t, Math.random() * 3); s.stop(t + 1.3);
  }
  // a finger in still water
  function plip(pan, vel) {
    if (!live || !on) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(380, t + .1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((vel || .3) * level, t + .005); g.gain.exponentialRampToValueAtTime(.0005, t + .18);
    let node = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1); g.connect(p); node = p; }
    o.connect(g); node.connect(out); node.connect(wet); o.start(t); o.stop(t + .22);
  }
  function hush(d) { level = 1 - .7 * d; }
  function panned(g, pan) { if (!ctx.createStereoPanner) return g; const p = ctx.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1); g.connect(p); return p; }
  // a plucked koto string: a burst of noise ringing round a delay line (Karplus-Strong), made once for each note
  const strings = {};
  function koto(midi, pan, vel) {
    if (!live || !on) return;
    let b = strings[midi];
    if (!b) {
      const sr = ctx.sampleRate, n = Math.floor(sr * 2.4), P = Math.max(2, Math.round(sr / mtof(midi))), ring = new Float32Array(P);
      let lp = 0; for (let i = 0; i < P; i++) { lp += (Math.random() * 2 - 1 - lp) * .7; ring[i] = lp; }
      b = strings[midi] = ctx.createBuffer(1, n, sr); const d = b.getChannelData(0);
      for (let i = 0, j = 0; i < n; i++, j = (j + 1) % P) { const v = ring[j]; ring[j] = .5 * (v + ring[(j + 1) % P]) * .9985; d[i] = v * .8; }
    }
    const t = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b; g.gain.value = (vel === undefined ? .3 : vel) * level;
    const node = panned(g, pan); s.connect(g); node.connect(out); node.connect(wet); s.start(t);
  }
  // hyoshigi: two blocks of hard wood struck together
  function clack(vel, pan) {
    if (!live || !on) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = white; f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = 7;
    g.gain.setValueAtTime((vel === undefined ? .5 : vel) * level, t); g.gain.exponentialRampToValueAtTime(.0005, t + .08);
    const node = panned(g, pan); s.connect(f); f.connect(g); node.connect(out); node.connect(wet); s.start(t, Math.random() * .5); s.stop(t + .1);
    strike(1480, pan, (vel === undefined ? .5 : vel) * .45 * level, [[1, .5, .06], [2.4, .22, .035]]);
  }
  // a wave coming down: a long roar of noise that darkens as it spends itself
  function surf(vel, pan) {
    if (!live || !on) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = white; s.loop = true; f.type = 'lowpass'; f.Q.value = .5;
    f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(380, t + 2.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((vel === undefined ? .4 : vel) * level, t + .12); g.gain.exponentialRampToValueAtTime(.0005, t + 3);
    const node = panned(g, pan); s.connect(f); f.connect(g); node.connect(out); node.connect(wet); s.start(t, Math.random() * .5); s.stop(t + 3.1);
  }
  // a crow: a harsh, falling call, two or three times
  function caw(pan, vel, n) {
    if (!live || !on) return;
    const v = (vel === undefined ? .2 : vel) * level, k = n || 2;
    for (let i = 0; i < k; i++) {
      const t = ctx.currentTime + i * (.24 + Math.random() * .06), o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.createBufferSource(), sg = ctx.createGain();
      o.type = 'sawtooth'; const f0 = 520 + Math.random() * 120;
      o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 1.12, t + .04); o.frequency.exponentialRampToValueAtTime(f0 * .72, t + .2);
      f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.6;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.setValueAtTime(v * .8, t + .12); g.gain.exponentialRampToValueAtTime(.0005, t + .22);
      s.buffer = white; sg.gain.value = .35;
      o.connect(f); s.connect(sg); sg.connect(f); f.connect(g);
      const node = panned(g, pan); node.connect(out); node.connect(wet);
      o.start(t); o.stop(t + .24); s.start(t, Math.random() * .5); s.stop(t + .24);
    }
  }
  // thunder: a crack, then a long low roll that wanders off
  function thunder(vel, far) {
    if (!live || !on) return;
    const t = ctx.currentTime, v = (vel === undefined ? .5 : vel) * level, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    s.buffer = white; s.loop = true; f.type = 'lowpass'; f.Q.value = .7;
    f.frequency.setValueAtTime(far ? 260 : 900, t); f.frequency.exponentialRampToValueAtTime(70, t + 4.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (far ? .5 : .06)); g.gain.exponentialRampToValueAtTime(v * .35, t + 1.6); g.gain.exponentialRampToValueAtTime(.0005, t + 5.5);
    lfo.frequency.value = 2.2 + Math.random() * 2; lg.gain.value = v * .45; lfo.connect(lg); lg.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(out); g.connect(wet); s.start(t, Math.random() * .5); s.stop(t + 5.6); lfo.start(t); lfo.stop(t + 5.6);
  }
  // a bee going about its business, or off in a huff
  function buzz(pan, vel, dur) {
    if (!live || !on) return;
    const t = ctx.currentTime, d = dur || 1.2, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), v = (vel === undefined ? .12 : vel) * level;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(205, t); o.frequency.linearRampToValueAtTime(240, t + d * .3); o.frequency.linearRampToValueAtTime(190, t + d);
    lfo.frequency.value = 24; lg.gain.value = 9; lfo.connect(lg); lg.connect(o.frequency);
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 1.2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .06); g.gain.setValueAtTime(v, t + d * .6); g.gain.exponentialRampToValueAtTime(.0005, t + d);
    const node = panned(g, pan); o.connect(f); f.connect(g); node.connect(out); node.connect(wet);
    o.start(t); o.stop(t + d + .05); lfo.start(t); lfo.stop(t + d + .05);
  }
  // the baren worked to and fro across the back of the paper
  function rub(dur, vel) {
    if (!live || !on) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), v = (vel === undefined ? .16 : vel) * level;
    s.buffer = white; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = .8;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .08); g.gain.setValueAtTime(v, t + dur - .15); g.gain.linearRampToValueAtTime(0, t + dur);
    lfo.frequency.value = 5.5; lg.gain.value = v * .8; lfo.connect(lg); lg.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .05); lfo.start(t); lfo.stop(t + dur + .05);
  }
  // a heart, close: two soft blows
  function thump(v) {
    if (!live || !on) return;
    [[0, 1, 58], [.23, .62, 52]].forEach(([at, a, f]) => {
      const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + .07);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34 * a * (.4 + .6 * v), t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + .24);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + .26);
    });
  }
  // the scream: not a voice, more the air itself crying out. Two reeds sliding against each other through a throat of filters.
  function howl() {
    if (!live || !on) return;
    const t = ctx.currentTime, g = ctx.createGain(), mix = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .22); g.gain.linearRampToValueAtTime(.2, t + 1.5); g.gain.exponentialRampToValueAtTime(.0005, t + 3.1);
    [[690, 7], [1180, 9], [2550, 10]].forEach(([f, q], i) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * .8, t); b.frequency.linearRampToValueAtTime(f * 1.12, t + .5); b.frequency.linearRampToValueAtTime(f * .9, t + 3); const k = ctx.createGain(); k.gain.value = [1, .6, .22][i]; mix.connect(b); b.connect(k); k.connect(g); });
    [0, 9, -14].forEach(det => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(455, t + .45); o.frequency.exponentialRampToValueAtTime(410, t + 1.6); o.frequency.exponentialRampToValueAtTime(250, t + 3.1); const k = ctx.createGain(); k.gain.value = .25; o.connect(k); k.connect(mix); o.start(t); o.stop(t + 3.2); });
    const s = ctx.createBufferSource(), sk = ctx.createGain(); s.buffer = hiss; s.loop = true; sk.gain.value = 1.6; s.connect(sk); sk.connect(mix); s.start(t, Math.random() * 3); s.stop(t + 3.2);
    g.connect(out); g.connect(wet);
  }
  // step back when a visitor's own track is playing
  function duck(v) { ducked = v; if (live && on) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(.7 * v, ctx.currentTime, .3); } }
  function set(v) {
    on = v;
    if (v && !live) return start();
    if (!live) return;
    if (v) ctx.resume();
    out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(v ? .7 * ducked : 0, ctx.currentTime, .25);
    if (!v) setTimeout(() => { if (!on && ctx.state === 'running') ctx.suspend(); }, 900);
  }
  return { start, set, score, chime, tick, plip, koto, clack, surf, rub, caw, thunder, buzz, bell, thump, howl, wind, hush, duck, rush, whoosh, get on() { return on; }, get live() { return live; }, get ctx() { return ctx; } };
})();
