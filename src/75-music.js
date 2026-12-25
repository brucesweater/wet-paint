// ---------------------------------------------------------------- your own soundtrack for the ride
// The page ships with no recorded music. A visitor can hand it a track they own; it stays in their browser,
// is never uploaded or published, and replaces the built-in score while the film plays.
// The track is cued by ear, in effect: we find where it lifts off, and start it so that moment lands
// on the frame where the camera clears the steeple.
const Music = (() => {
  const el = new Audio();
  el.preload = 'auto';
  let has = false, name = '', cue = 0, url = null, node = null, gain = null, direct = false, start = 0, state = 'idle', vol = 0, volT = 0, stopAt = 0, listener = null;
  const tell = (kind, msg) => { if (listener) listener(kind, msg); };
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  function store(mode, fn) {
    return new Promise((res, rej) => {
      try {
        const rq = indexedDB.open('starry-night', 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('music');
        rq.onerror = () => rej(rq.error);
        rq.onsuccess = () => {
          const db = rq.result, tx = db.transaction('music', mode), r = fn(tx.objectStore('music'));
          tx.oncomplete = () => { db.close(); res(r && r.result); };
          tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
        };
      } catch (e) { rej(e); }
    });
  }

  // Where does the track lift off? Measure loudness and bass every 50 ms, then find the moment
  // where the ten seconds after are most above the four seconds before. Earlier lifts win ties.
  async function findCue(blob) {
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!AC) return 0;
    let buf;
    try { buf = await new AC(1, 2, 11025).decodeAudioData(await blob.arrayBuffer()); }
    catch (e) { try { buf = await new AC(1, 2, 44100).decodeAudioData(await blob.arrayBuffer()); } catch (e2) { return 0; } }
    const sr = buf.sampleRate, hop = Math.round(sr * .05), N = Math.floor(buf.length / hop);
    const lo = Math.round(8 / .05), hi = N - Math.round(13 / .05);
    if (hi <= lo) return 0;
    const c0 = buf.getChannelData(0), c1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : c0;
    const E = new Float32Array(N), P = new Float64Array(N + 1), Q = new Float64Array(N + 1), k = 1 - Math.exp(-TAU * 150 / sr);
    let lp = 0;
    for (let i = 0; i < N; i++) {
      let s = 0, sb = 0;
      for (let j = i * hop, e = j + hop; j < e; j++) { const x = (c0[j] + c1[j]) * .5; lp += (x - lp) * k; s += x * x; sb += lp * lp; }
      E[i] = Math.sqrt(s / hop) + 2 * Math.sqrt(sb / hop);
      P[i + 1] = P[i] + Math.sqrt(s / hop); Q[i + 1] = Q[i] + Math.sqrt(sb / hop);
    }
    const avg = (S, a, b) => { a = clamp(a, 0, N); b = clamp(b, 0, N); return (S[b] - S[a]) / Math.max(1, b - a); };
    const allP = avg(P, 0, N) + 1e-7, allQ = avg(Q, 0, N) + 1e-7;
    let best = -1e9, at = 0;
    for (let i = lo; i < hi; i++) {
      const after = avg(P, i, i + 200) / allP + avg(Q, i, i + 200) / allQ, before = avg(P, i - 80, i) / allP + avg(Q, i - 80, i) / allQ;
      const score = after - before + .25 * after - .00012 * i;
      if (score > best) { best = score; at = i; }
    }
    // settle on the hardest single hit within half a second of that
    let hit = at, jump = -1;
    for (let i = Math.max(1, at - 10); i <= Math.min(N - 1, at + 10); i++) if (E[i] - E[i - 1] > jump) { jump = E[i] - E[i - 1]; hit = i; }
    return hit * .05;
  }

  function adopt(blob, label, at) {
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob); el.src = url; el.load();
    has = true; name = label; cue = at;
  }
  async function load(file) {
    if (!file) return;
    if (file.type && !/^audio\//.test(file.type) && !/\.(mp3|m4a|aac|wav|flac|ogg|opus)$/i.test(file.name || '')) return tell('error', 'That is not a sound file. Try an MP3 or M4A.');
    const label = (file.name || 'your track').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/^\d+[\s._-]+/, '').slice(0, 30);
    stop(0);
    adopt(file, label, 0);
    tell('busy', label);
    const ok = await new Promise(res => { const done = v => { el.removeEventListener('canplay', y); el.removeEventListener('error', n); res(v); }, y = () => done(true), n = () => done(false); el.addEventListener('canplay', y); el.addEventListener('error', n); setTimeout(() => done(el.readyState > 1), 6000); });
    if (!ok) { clear(true); return tell('error', 'That file would not play here. Try an MP3 or M4A.'); }
    cue = await findCue(file);
    try { await store('readwrite', s => s.put({ blob: file, name: label, cue }, 'track')); } catch (e) { /* it still plays this visit; it just will not be remembered */ }
    tell('ready', cue > 0 ? `“${label}” will play on the ride. Its lift at ${clock(cue)} is timed to the moment you clear the steeple.` : `“${label}” will play on the ride.`);
  }
  function clear(quiet) {
    stop(0);
    if (url) URL.revokeObjectURL(url);
    url = null; has = false; name = ''; cue = 0; el.removeAttribute('src');
    store('readwrite', s => s.delete('track')).catch(() => {});
    if (!quiet) tell('cleared', 'The ride is back to its own music.');
  }
  async function restore() {
    try { const r = await store('readonly', s => s.get('track')); if (r && r.blob) { adopt(r.blob, r.name, r.cue || 0); tell('restored', ''); } }
    catch (e) { /* nothing remembered, or storage is closed to us */ }
  }

  function wire() {
    if (node || direct) return;
    try { const c = Sound.ctx; node = c.createMediaElementSource(el); gain = c.createGain(); gain.gain.value = 0; node.connect(gain); gain.connect(c.destination); }
    catch (e) { direct = true; el.volume = 0; }
  }
  function level(v, sec) {
    volT = v;
    if (gain) { const c = Sound.ctx; gain.gain.cancelScheduledValues(c.currentTime); gain.gain.setTargetAtTime(v, c.currentTime, Math.max(.01, sec / 3)); }
    else stopAt = sec;
  }
  // Called inside the click that starts the film, so the browser lets it play: it runs silently until the picture does.
  function arm(lead) {
    if (!has || !Sound.on || !Sound.ctx) return false;
    wire(); level(0, 0); vol = 0; if (direct) el.volume = 0;
    start = Math.max(0, cue - lead);
    el.playbackRate = 1;
    try { el.currentTime = Math.max(0, start - .65); } catch (e) {}
    const p = el.play(); if (p && p.catch) p.catch(() => { state = 'idle'; });
    state = 'armed'; Sound.duck(.18);
    return true;
  }
  // The film's clock starts now. Marks are moments in the film a lift could land on; take the latest one the track can reach.
  function begin(marks) {
    if (state !== 'armed') return;
    const lead = cue > 0 ? (marks.filter(m => m <= cue).pop() || 0) : 0;
    start = Math.max(0, cue - lead);
    if (Math.abs(el.currentTime - start) > .09) { try { el.currentTime = start; } catch (e) {} }
    state = 'playing'; level(.92, .45);
  }
  // Every frame: keep the track locked to the picture by leaning on its speed a hair, never by jumping.
  function roll(T, dt) {
    if (direct && vol !== volT) { vol += clamp(volT - vol, -dt / Math.max(.05, stopAt || .4), dt / .4); el.volume = clamp(vol, 0, 1); }
    if (state !== 'playing' || el.paused) return;
    const err = el.currentTime - (start + T);
    if (Math.abs(err) > .4) { try { el.currentTime = start + T; } catch (e) {} el.playbackRate = 1; }
    else el.playbackRate = clamp(1 - err * .6, .95, 1.05);
  }
  function stop(sec) {
    if (state === 'idle') return;
    state = 'idle';
    level(0, sec); Sound.duck(1);
    setTimeout(() => { if (state === 'idle') { el.pause(); el.playbackRate = 1; } }, sec * 1000 + 80);
  }

  return { load, clear, restore, arm, begin, roll, stop,
    get has() { return has; }, get name() { return name; }, get cue() { return cue; }, get playing() { return state !== 'idle'; }, get at() { return el.currentTime; }, get from() { return start; }, set onChange(f) { listener = f; } };
})();
