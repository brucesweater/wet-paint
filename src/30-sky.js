// ---------------------------------------------------------------- a sky
// A sky here is a fluid. A stream function is painted onto the dome every frame: the wind is a slope,
// each star or great swirl is a cone standing in it. Brushstrokes ride its contour lines, so a stroke
// never crosses a lane, and each lane keeps one colour. The visitor's cursor adds to the same function.
// Each painting makes its own sky from this and supplies only its weather and its tubes of colour:
//   palette  GLSL that defines amountAt, glowOf, skyColor, skyAccent and skyUnder (it may read uA and uSun)
//   light    GLSL body of  float lightAt(vec3 d, float phd)  (it may read uKey)
//   thin     true for a sky laid on in glazes: its strokes show no ridges of paint
//   uni      extra uniforms its palette reads, shared by the dome and the strokes
//   hearts   GLSL that sets core and edge from tint, for stars painted in other colours
function createSky(o) {
  const NC = 56, NS = 8, MAXD = 64, rnd = o.rnd, rr = (a, b) => a + rnd() * (b - a);
  const LANE = o.lane || .9, NZ = o.noise || [4.4, 3.3, 1.7, 7.9], LEN = o.len || [2.2, 4.3], WID = o.wid || [.55, .95];
  const cells = [];
  const st = { wind: .8, a: 0, time: 0, gale: 1 };
  const scene = new THREE.Scene(), root = new THREE.Group();
  scene.add(root);
  let R, rtA, rtV, rtD, flip = 0, fsScene, fsCam, fsQuad, mPsi, mVel, mDyn, mStroke, mDome, strokeMesh, discGeo, glowGeo;
  let phase = 0, slow = 0, pend = null, count = 0, onRing = null, wave = null;
  const sunDir = o.sun || new THREE.Vector3(0, -1, 0), keyDir = o.key || new THREE.Vector3(0, 1, 0);

  function cell(dir, R, spin, tint, opt) {
    const c = Object.assign({ dir: dir.clone().normalize(), R, slope: spin * 1.15, tint, k: 1, kT: 1, pulse: 0, core: .2, inflow: 0, light: 0, user: false, dead: false, seed: rnd() }, opt || {});
    cells.push(c);
    return c;
  }

  const dDir = new Float32Array(MAXD * 3), dPar = new Float32Array(MAXD * 4), dK = new Float32Array(MAXD);
  const gPos = new Float32Array(MAXD * 3), gGlow = new Float32Array(MAXD * 4), gFx = new Float32Array(MAXD * 4);

  function init(renderer) {
    R = renderer;
    const tw = Q.tex, th = tw / 4;
    const opt = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
    rtA = new THREE.WebGLRenderTarget(tw, th, opt);
    rtV = new THREE.WebGLRenderTarget(tw, th, opt);
    rtD = [new THREE.WebGLRenderTarget(512, 128, opt), new THREE.WebGLRenderTarget(512, 128, opt)];
    fsScene = new THREE.Scene();
    fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    fsQuad.frustumCulled = false;
    fsScene.add(fsQuad);

    // 1. the stream function: wind + cells + whatever the visitor has stirred in + any wave passing through
    mPsi = shader({
      uniforms: { uCellA: { value: new Float32Array(NC * 4) }, uCellB: { value: new Float32Array(NC * 4) }, uCount: { value: 0 }, tDyn: { value: null }, uT: { value: 0 },
        uWaveC: { value: new THREE.Vector3(0, 0, -1) }, uWave: { value: new THREE.Vector3(0, 0, 1) } },
      vertexShader: V_FULL,
      fragmentShader: HEAD + `
in vec2 vUv; out vec4 o;
uniform vec4 uCellA[${NC}]; uniform vec4 uCellB[${NC}]; uniform int uCount;
uniform sampler2D tDyn; uniform float uT; uniform vec3 uWaveC, uWave;
${G_SKY}
float h3(vec3 p){ p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f);
  return mix(mix(mix(h3(i), h3(i + vec3(1., 0., 0.)), f.x), mix(h3(i + vec3(0., 1., 0.)), h3(i + vec3(1., 1., 0.)), f.x), f.y),
             mix(mix(h3(i + vec3(0., 0., 1.)), h3(i + vec3(1., 0., 1.)), f.x), mix(h3(i + vec3(0., 1., 1.)), h3(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }
void main(){
  vec3 d = dirOf(vUv);
  float psi = -degrees(asin(clamp(d.y, -1., 1.)));
  psi += ${NZ[0].toFixed(2)}*(n3(d*${NZ[1].toFixed(2)} + vec3(0., uT, 0.)) - .5) + ${NZ[2].toFixed(2)}*(n3(d*${NZ[3].toFixed(2)} + vec3(4.1, 0., uT*1.3)) - .5);
  float glow = 0., tint = 0.;
  for (int i = 0; i < ${NC}; i++) {
    if (i >= uCount) break;
    vec4 A = uCellA[i], B = uCellB[i];
    float c = dot(d, A.xyz);
    if (c < A.w) continue;
    float ang = degrees(acos(min(c, 1.)));
    float k = ang/B.x;
    float inner = -degrees(asin(clamp(A.y, -1., 1.))) + B.y*(B.x - ang);
    psi = mix(psi, inner, (1. - smoothstep(.6, 1., k))*B.z);
    if (B.w > -.5) { float g = (1. - k)*B.z; if (g > glow) { glow = g; tint = B.w; } }
  }
  // a ring spreading over the dome from one point, bending every lane it crosses
  float ring = 0.;
  if (uWave.y != 0.) { float a = degrees(acos(clamp(dot(d, uWaveC), -1., 1.))) - uWave.x; ring = uWave.y*exp(-a*a/(uWave.z*uWave.z)); }
  o = vec4(psi + texture(tDyn, vUv).r + ring, glow, psi, tint);
}` });

    // 2. its curl is the wind; also how pale the sky runs here
    mVel = shader({
      uniforms: { tA: { value: rtA.texture }, uPx: { value: new THREE.Vector2(1 / tw, 1 / th) }, uSwA: { value: new Float32Array(NS * 4) }, uSwB: { value: new Float32Array(NS * 4) }, uSwN: { value: 0 }, uKey: { value: keyDir } },
      vertexShader: V_FULL,
      fragmentShader: HEAD + `
in vec2 vUv; out vec4 o;
uniform sampler2D tA; uniform vec2 uPx;
uniform vec4 uSwA[${NS}]; uniform vec4 uSwB[${NS}]; uniform int uSwN; uniform vec3 uKey;
${G_SKY}
float lightAt(vec3 d, float phd){ ${o.light} }
void main(){
  float ph = PHI0 + vUv.y*PHIR, th = (vUv.x - .5)*TAU;
  float cp = cos(ph), sp = sin(ph), ct = cos(th), st = sin(th), cpc = max(cp, .12);
  vec3 d = vec3(cp*st, sp, -cp*ct), e = vec3(ct, 0., st), n = vec3(-sp*st, cp, sp*ct);
  float l = texture(tA, vUv - vec2(uPx.x, 0.)).r, r = texture(tA, vUv + vec2(uPx.x, 0.)).r;
  float b = texture(tA, vUv - vec2(0., uPx.y)).r, t = texture(tA, vUv + vec2(0., uPx.y)).r;
  vec2 grad = vec2((r - l)/(2.*uPx.x*360.*cpc), (t - b)/(2.*uPx.y*PHIRD));
  vec2 v = vec2(-grad.y, grad.x);
  float light = lightAt(d, degrees(ph));
  for (int i = 0; i < ${NS}; i++) {
    if (i >= uSwN) break;
    vec4 A = uSwA[i], B = uSwB[i];
    float c = dot(d, A.xyz);
    if (c < A.w) continue;
    float k = degrees(acos(min(c, 1.)))/B.x, m = 1. - smoothstep(.45, 1., k);
    vec2 inw = vec2(dot(A.xyz, e), dot(A.xyz, n)); float il = length(inw);
    if (il > 1e-4) v += inw/il*B.y*m*smoothstep(.02, .2, k);
    light += B.z*m;
  }
  float mag = length(v); vec2 dir = mag > 1e-5 ? v/mag : vec2(1., 0.);
  float spd = pow(clamp(mag, .04, 1.9), .55);
  o = vec4(dir.x*spd/(360.*cpc), dir.y*spd/PHIRD, clamp(light, 0., 1.), mag);
}` });

    // 3. what the visitor stirs in: it pushes the paint, then slowly lets go
    mDyn = shader({
      uniforms: { tPrev: { value: null }, uDecay: { value: 1 }, uC: { value: new THREE.Vector3(0, 0, -1) }, uPush: { value: new THREE.Vector3() }, uSig: { value: 4.5 } },
      vertexShader: V_FULL,
      fragmentShader: HEAD + `
in vec2 vUv; out vec4 o;
uniform sampler2D tPrev; uniform float uDecay, uSig; uniform vec3 uC, uPush;
${G_SKY}
void main(){
  float p = texture(tPrev, vUv).r*uDecay;
  if (dot(uPush, uPush) > 0.) {
    vec3 d = dirOf(vUv);
    if (dot(d, uC) > .9) {
      vec3 e = normalize(vec3(-uC.z, 0., uC.x)), n = cross(e, uC), dd = d - uC;
      float de = dot(dd, e)*57.2958, dn = dot(dd, n)*57.2958;
      float g = exp(-(de*de + dn*dn)/(uSig*uSig));
      p += (uPush.y*de - uPush.x*dn)*g*.52 + uPush.z*g;
    }
  }
  o = vec4(clamp(p, -16., 16.), 0., 0., 1.);
}` });

    // the underpainting
    const PAL = `uniform float uA; uniform vec3 uSun;\n${G_SKY}${G_RAMP}${o.palette}`;
    mDome = shader({
      side: THREE.BackSide,
      uniforms: Object.assign({ tA: { value: rtA.texture }, tV: { value: rtV.texture }, uA: { value: 0 }, uSun: { value: sunDir } }, o.uni),
      vertexShader: HEAD + 'in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; out vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: HEAD + `
in vec3 vDir; out vec4 o;
uniform sampler2D tA, tV;
${PAL}
void main(){
  vec3 d = normalize(vDir); vec2 uv = uvOf(d); uv.y = clamp(uv.y, .002, .998);
  vec4 A = texture(tA, uv); float light = texture(tV, uv).z;
  o = vec4(skyUnder(light, glowOf(A.y, A.w), A.w, amountAt(d), d), 1.);
}` });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), mDome);
    dome.frustumCulled = false; dome.renderOrder = 0;
    root.add(dome);

    // the strokes: short ribbons that bend with the current
    const SEG = 4, quad = [], idx = [];
    for (let i = 0; i <= SEG; i++) { const a = i / SEG - .5; quad.push(a, -.5, a, .5); }
    for (let i = 0; i < SEG; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('aQuad', new THREE.BufferAttribute(new Float32Array(quad), 2));
    g.setIndex(idx);
    count = o.count || Q.sky;
    const home = new Float32Array(count * 4), rn = new Float32Array(count * 4), s0 = Math.sin(SKY.phi0);
    for (let i = 0; i < count; i++) {
      const el = Math.asin(s0 + rnd() * (1 - s0));
      home[i * 4] = rnd(); home[i * 4 + 1] = (el - SKY.phi0) / SKY.range; home[i * 4 + 2] = rnd(); home[i * 4 + 3] = rnd();
      rn[i * 4] = rnd(); rn[i * 4 + 1] = rnd(); rn[i * 4 + 2] = rnd(); rn[i * 4 + 3] = rnd();
    }
    g.setAttribute('aHome', inst(home, 4));
    g.setAttribute('aRnd', inst(rn, 4));
    g.instanceCount = count;
    mStroke = shader({
      transparent: true,
      uniforms: Object.assign({ tA: { value: rtA.texture }, tV: { value: rtV.texture }, uPhase: { value: 0 }, uTravel: { value: o.travel || 3.3 }, uSize: { value: Q.size }, uA: { value: 0 }, uSun: { value: sunDir } }, o.uni),
      vertexShader: HEAD + `
in vec2 aQuad; in vec4 aHome; in vec4 aRnd;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform sampler2D tV, tA;
uniform float uPhase, uTravel, uSize;
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
${PAL}
float h11(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
void main(){
  vec2 q0 = aHome.xy;
  float life = fract(aHome.z + uPhase);
  float age = (life - .5)*2.*uTravel;
  vec2 q = q0; float h = age/6.;
  for (int i = 0; i < 6; i++) q += texture(tV, q).xy*h;
  q.y = clamp(q.y, .003, .997);
  vec4 fv = texture(tV, q);
  float ph = PHI0 + q.y*PHIR, th = (q.x - .5)*TAU;
  float cp = cos(ph), sp = sin(ph), ct = cos(th), st = sin(th), cpc = max(cp, .12);
  vec3 d = vec3(cp*st, sp, -cp*ct), e = vec3(ct, 0., st), n = vec3(-sp*st, cp, sp*ct);
  vec2 t2 = vec2(fv.x*360.*cpc, fv.y*PHIRD); float sl = length(t2); t2 = sl > 1e-6 ? t2/sl : vec2(1., 0.);
  float len = uSize*mix(${LEN[0].toFixed(2)}, ${LEN[1].toFixed(2)}, aRnd.x)*.0174533;
  float wid = uSize*mix(${WID[0].toFixed(2)}, ${WID[1].toFixed(2)}, aRnd.y)*.0174533;
  // look half a stroke ahead, and bend to meet the current there
  vec4 fa = texture(tV, q + vec2(t2.x/(360.*cpc), t2.y/PHIRD)*(len*.5*57.29578));
  vec2 ta = vec2(fa.x*360.*cpc, fa.y*PHIRD); float sa = length(ta); ta = sa > 1e-6 ? ta/sa : t2;
  float kap = clamp(t2.x*ta.y - t2.y*ta.x, -.85, .85)/(len*.5);
  len *= mix(.4, 1., smoothstep(-.1, .75, dot(t2, ta)));
  float env = smoothstep(0., .16, life)*(1. - smoothstep(.84, 1., life));
  float x = aQuad.x*len*env;
  vec3 T = e*t2.x + n*t2.y, B = n*t2.x - e*t2.y;
  vec3 Bl = normalize(B - T*(kap*x));
  vec3 p = d + T*x + B*(kap*x*x*.5) + Bl*(aQuad.y*wid*(.3 + .7*env));
  gl_Position = projectionMatrix*modelViewMatrix*vec4(normalize(p)*100., 1.);
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vSeed = aRnd.w;
  // colour is read where the stroke lives, not where it has drifted to, so a lane holds its colour
  vec4 A0 = texture(tA, q0); float light = texture(tV, q0).z;
  float lane = A0.z/${LANE.toFixed(2)} + (aRnd.z - .5)*.45;
  float li = floor(lane), lf = lane - li;
  float hA = h11(li), hB = h11(li + 1.);
  hA *= hA*.35 + .65; hB *= hB*.35 + .65;
  float wB = smoothstep(.36, .64, lf), jit = (aRnd.w - .5)*.16;
  vec3 dh = dirOf(q0);
  float amt = amountAt(dh), tint = A0.w, glow = glowOf(A0.y, tint);
  vCol = skyAccent(mix(skyColor(hA, jit, light, glow, tint, amt, dh), skyColor(hB, jit, light, glow, tint, amt, dh), wB), aRnd.x, glow, amt);
  vCol2 = skyColor(mix(hA, hB, wB) + (aRnd.y > .5 ? .2 : -.2), jit, light, glow, tint, amt, dh);
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed);${o.thin ? ' o.rgb = mix(o.rgb, mix(vCol, vCol2, .5), .85);' : ''} }` });
    strokeMesh = new THREE.Mesh(g, mStroke);
    strokeMesh.frustumCulled = false; strokeMesh.renderOrder = 1;
    root.add(strokeMesh);

    // the solid hearts of the stars, the moon's crescent, the sun
    discGeo = quadGeo();
    discGeo.setAttribute('aDir', inst(dDir, 3)); discGeo.setAttribute('aPar', inst(dPar, 4)); discGeo.setAttribute('aK', inst(dK, 1));
    const discs = new THREE.Mesh(discGeo, shader({
      transparent: true,
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aDir; in vec4 aPar; in float aK;
uniform mat4 modelViewMatrix, projectionMatrix;
out vec2 vP; out vec4 vPar; out float vK;
void main(){
  vec3 d = normalize(aDir), e = normalize(vec3(-d.z, 0., d.x)), n = cross(e, d);
  float r = aPar.x*(1. + .22*aPar.w)*(.4 + .6*aK);
  vec3 p = d + (e*aQuad.x + n*aQuad.y)*2.*r;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(normalize(p)*100., 1.);
  vP = aQuad*2.; vPar = aPar; vK = aK;
}`,
      fragmentShader: HEAD + `
in vec2 vP; in vec4 vPar; in float vK; out vec4 o;
${G_DAUB}
// dabs laid in arcs round the centre: coarse, medium and fine
vec3 lay(vec2 p, float seed){ float r = length(p); vec2 u = p/max(r, 1e-4);
  return vec3(vn(u*1.5 + vec2(r*6.5 + seed*5., r*2.)), vn(u*4. + vec2(r*17. + seed, seed*3.)), vn(u*9. + vec2(r*34., seed*7.))); }
void main(){
  float r = length(vP), seed = vPar.z, tint = vPar.y;
  float aa = fwidth(r)*1.4 + .003;
  vec2 u = vP/max(r, 1e-4);                                   // round the disc without a seam
  float rim = .80 + .10*vn(u*1.6 + seed*9.) + .04*vn(u*4.5 + seed);
  float alpha = 1. - smoothstep(rim - aa, rim, r);
  vec3 k = lay(vP, seed); float arcs = k.x, br = k.y, fine = k.z;
  vec3 core, edge;
  if (tint < .5) { core = vec3(.957, .640, .170); edge = vec3(.973, .820, .300); }
  else if (tint < 1.5) { core = vec3(.992, .984, .925); edge = vec3(.890, .930, .880); }
  else if (tint < 2.5) { core = vec3(.965, .850, .370); edge = vec3(.953, .900, .520); }
  else { core = vec3(1., .965, .780); edge = vec3(.992, .860, .400); }
  ${o.hearts || ''}
  vec3 col = mix(core, edge, smoothstep(.15, .85, r + (arcs - .5)*.5));
  if (tint > 1.5 && tint < 2.5) {
    float inner = length(vP - vec2(.30, .05));
    float cres = (1. - smoothstep(.74 - aa, .74, r))*smoothstep(.62 - aa, .62, inner);
    col = mix(col, mix(vec3(.890, .440, .090), vec3(.945, .600, .140), arcs), cres);
  }
  float hgt = dot(k, vec3(.45, .35, .2));
  vec2 g = (vec2(dFdx(vP.x), dFdy(vP.x))*(dot(lay(vP + vec2(.03, 0.), seed), vec3(.45, .35, .2)) - hgt)
          + vec2(dFdx(vP.y), dFdy(vP.y))*(dot(lay(vP + vec2(0., .03), seed), vec3(.45, .35, .2)) - hgt))/.03/(fwidth(r) + 1e-4)*.2;
  vec3 nn = normalize(vec3(-g, 1.)); const vec3 L = vec3(-.410, .547, .730);
  col *= 1. + clamp(dot(nn, L) - L.z, -.4, .4)*.9;
  col *= (.90 + .12*br + .08*fine)*(1. + vPar.w*.4);
  o = vec4(col, alpha*clamp(vK*1.6, 0., 1.));
}` }));
    discs.frustumCulled = false; discs.renderOrder = 2;
    root.add(discs);

    glowGeo = quadGeo();
    glowGeo.setAttribute('aPos', inst(gPos, 3)); glowGeo.setAttribute('aGlow', inst(gGlow, 4)); glowGeo.setAttribute('aFx', inst(gFx, 4));
    const glows = new THREE.Mesh(glowGeo, glowMat(false, o.U));
    glows.frustumCulled = false; glows.renderOrder = 3;
    root.add(glows);
  }

  function pass(material, target) { fsQuad.material = material; R.setRenderTarget(target); R.render(fsScene, fsCam); }
  function ring(c) { c.pulse = 1; if (onRing) onRing(c); }

  function update(dt, time) {
    st.time = time;
    for (let i = cells.length - 1; i >= 0; i--) {
      const c = cells[i];
      c.k += (c.kT - c.k) * (1 - Math.exp(-dt * 1.5));
      c.pulse *= Math.exp(-dt * 1.5);
      if (c.dead && c.k < .02) cells.splice(i, 1);
    }
    phase = (phase + dt * st.wind * st.gale / (o.cycle || 12)) % 1;
    slow += dt * .012 * st.wind;

    let n = 0, s = 0;
    const A = mPsi.uniforms.uCellA.value, B = mPsi.uniforms.uCellB.value, SA = mVel.uniforms.uSwA.value, SB = mVel.uniforms.uSwB.value;
    for (const c of cells) {
      if (c.k < .004 || n >= NC) continue;
      A[n * 4] = c.dir.x; A[n * 4 + 1] = c.dir.y; A[n * 4 + 2] = c.dir.z; A[n * 4 + 3] = Math.cos(c.R * DEG);
      B[n * 4] = c.R; B[n * 4 + 1] = c.slope; B[n * 4 + 2] = c.k; B[n * 4 + 3] = c.tint;
      n++;
      if (c.tint < 0 && s < NS) {
        SA[s * 4] = c.dir.x; SA[s * 4 + 1] = c.dir.y; SA[s * 4 + 2] = c.dir.z; SA[s * 4 + 3] = Math.cos(c.R * DEG);
        SB[s * 4] = c.R; SB[s * 4 + 1] = c.inflow; SB[s * 4 + 2] = c.light; SB[s * 4 + 3] = 0;
        s++;
      }
    }
    mPsi.uniforms.uCount.value = n; mVel.uniforms.uSwN.value = s;
    if (wave) {
      wave.t += dt;
      mPsi.uniforms.uWaveC.value.copy(wave.dir);
      mPsi.uniforms.uWave.value.set(wave.t * wave.speed, wave.amp * Math.exp(-wave.t / wave.life) * smooth(0, .25, wave.t), wave.width);
      if (wave.t > wave.life * 4) { wave = null; mPsi.uniforms.uWave.value.y = 0; }
    }

    const src = rtD[flip], dst = rtD[1 - flip];
    mDyn.uniforms.tPrev.value = src.texture;
    mDyn.uniforms.uDecay.value = Math.exp(-dt / 6.5);
    if (pend) { mDyn.uniforms.uC.value.copy(pend.dir); mDyn.uniforms.uPush.value.set(pend.e, pend.n, pend.w); mDyn.uniforms.uSig.value = pend.sig; pend = null; }
    else mDyn.uniforms.uPush.value.set(0, 0, 0);
    pass(mDyn, dst); flip = 1 - flip;
    mPsi.uniforms.tDyn.value = dst.texture; mPsi.uniforms.uT.value = slow;
    pass(mPsi, rtA);
    pass(mVel, rtV);
    R.setRenderTarget(null);

    mStroke.uniforms.uPhase.value = phase;
    mStroke.uniforms.uA.value = mDome.uniforms.uA.value = st.a;

    let m = 0;
    for (const c of cells) {
      if (c.tint < 0 || c.k < .02 || m >= MAXD) continue;
      const fade = 1 - st.a * (c.tint === 0 ? .85 : c.tint === 1 ? .35 : c.tint === 2 ? .5 : 0);
      dDir[m * 3] = c.dir.x; dDir[m * 3 + 1] = c.dir.y; dDir[m * 3 + 2] = c.dir.z;
      dPar[m * 4] = c.R * c.core * DEG; dPar[m * 4 + 1] = c.tint; dPar[m * 4 + 2] = c.seed; dPar[m * 4 + 3] = c.pulse;
      dK[m] = c.k * fade;
      const col = c.tint === 0 ? [1, .80, .42] : c.tint === 1 ? [.80, .90, 1] : c.tint === 2 ? [1, .86, .5] : [1, .74, .42];
      const I = (c.tint === 3 ? .5 : c.tint === 2 ? .2 : .19) * c.k * fade * (1 + c.pulse * 1.7) * (.9 + .1 * Math.sin(time * (1.1 + c.seed * 2) + c.seed * 30));
      gPos[m * 3] = c.dir.x * 100; gPos[m * 3 + 1] = c.dir.y * 100; gPos[m * 3 + 2] = c.dir.z * 100;
      gGlow[m * 4] = 100 * Math.tan(c.R * 1.3 * DEG) * (1 + c.pulse * .3); gGlow[m * 4 + 1] = col[0] * I; gGlow[m * 4 + 2] = col[1] * I; gGlow[m * 4 + 3] = col[2] * I;
      gFx[m * 4] = 1; gFx[m * 4 + 1] = 0; gFx[m * 4 + 2] = 0; gFx[m * 4 + 3] = 0;
      m++;
    }
    discGeo.instanceCount = glowGeo.instanceCount = m;
    for (const k in discGeo.attributes) if (k !== 'aQuad') discGeo.attributes[k].needsUpdate = true;
    for (const k in glowGeo.attributes) if (k !== 'aQuad') glowGeo.attributes[k].needsUpdate = true;
  }

  // The visitor's hand in the paint: a shove along (east, north), or a twist.
  function push(dir, e, n, sig) {
    if (pend) { pend.dir = dir.clone(); pend.e += e; pend.n += n; pend.sig = sig; }
    else pend = { dir: dir.clone(), e, n, w: 0, sig };
  }
  function whirl(dir, w, sig) { pend = { dir: dir.clone(), e: 0, n: 0, w, sig }; }
  function starAt(dir) {
    let best = null, bd = 1e9;
    for (const c of cells) { if (c.tint < 0 || c.tint > 2 || c.k < .5) continue; const a = c.dir.angleTo(dir) / DEG; if (a < Math.max(1.6, c.R * .45) && a < bd) { bd = a; best = c; } }
    return best;
  }
  function addStar(dir) {
    const mine = cells.filter(c => c.user && !c.dead);
    if (mine.length >= 14) { mine[0].dead = true; mine[0].kT = 0; }
    const c = cell(dir, rr(3.4, 5), rnd() < .5 ? 1 : -1, rnd() < .22 ? 1 : 0, { k: 0 });
    c.user = true; c.pulse = 1;
    return c;
  }
  function clearStars() { cells.forEach(c => { if (c.user) { c.dead = true; c.kT = 0; } }); }
  const mine = () => cells.filter(c => c.user && !c.dead).length;
  function thin(f) { strokeMesh.geometry.instanceCount = Math.round(count * f); mStroke.uniforms.uSize.value = Q.size / Math.sqrt(f); }

  return { init, update, scene, root, st, cells, cell, push, whirl, ring, starAt, addStar, clearStars, mine, thin,
    wave(dir, amp, speed, width, life) { wave = { dir: dir.clone().normalize(), amp, speed, width, life, t: 0 }; },
    get count() { return count; }, set onRing(f) { onRing = f; } };
}
