  // ================================================================ paints
  const NL = 64, NSRC = 72, NSTAR = 48;
  const U = Object.assign(landUniforms([1, 1, 1], [0, 0, 0]), {
    uTime: { value: 0 }, uChop: { value: .45 }, uFlow: { value: 0 }, uRip: { value: new Float32Array(16) },
    uLamp: { value: new Float32Array(NL).fill(1) }, uGas: { value: 1 }, uNight: { value: 0 },
    uOccA: { value: new Float32Array(OCC.length * 4) }, uOccH: { value: new Float32Array(OCC.length) },
    uBoat: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uPair: { value: new THREE.Matrix4() }, uWalk: { value: 0 }, uStride: { value: 1 }, uLook: { value: 0 },
    uSrcA: { value: new Float32Array(NSRC * 4) }, uSrcB: { value: new Float32Array(NSRC * 4) }
  });
  OCC.forEach((s, i) => { U.uOccA.value.set(s.slice(0, 4), i * 4); U.uOccH.value[i] = s[4]; });
  const blendKeep = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
  const a2c = m => { m.frustumCulled = false; m.onBeforeRender = r => { const gl = r.getContext(); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; m.onAfterRender = r => { const gl = r.getContext(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; return m; };

  const G_LAMPS = `
uniform float uTime, uGas, uNight; uniform float uLamp[${NL}];
float lampLevel(float i){ return uLamp[int(clamp(i, 0., ${NL - 1}.) + .5)]; }
float gasFlicker(float seed, float t){ return .9 + .1*sin(t*(2.1 + seed*3.) + seed*40.)*sin(t*.53 + seed*13.); }
`;
  // what the river shows in its mirror, seen along r from P: 1 where that is the dark of a bank, 0 where it is sky
  const G_BANKS = `
const int NOCC = ${OCC.length};
uniform vec4 uOccA[NOCC]; uniform float uOccH[NOCC];
float hh1(float n){ return fract(sin(n*12.9898)*43758.5453); }
float bankIn(vec3 P, vec3 r, float ch){
  float rl = length(r.xz); if (rl < 1e-4) return 0.;
  vec2 o = P.xz, d = r.xz/rl; float sl = r.y/rl, best = 0.;
  for (int i = 0; i < NOCC; i++) {
    vec4 s = uOccA[i]; vec2 e = s.zw - s.xy, ao = s.xy - o;
    float den = d.x*e.y - d.y*e.x; if (abs(den) < 1e-6) continue;
    float t = (ao.x*e.y - ao.y*e.x)/den, u = (ao.x*d.y - ao.y*d.x)/den;
    if (t <= 0. || u < 0. || u > 1.) continue;
    // a roofline, not a ruler: houses step up and down along it, and the water shakes it
    float L = length(e), k = floor(u*L/9. + float(i)*7.), top = uOccH[i]*(.62 + .55*hh1(k)) + ch*1.4*sin(t*.21 + uTime*1.7 + u*9.);
    best = max(best, 1. - smoothstep(top - .5 - t*.003, top + .5 + t*.003, t*sl));
  }
  return best;
}
`;
  // A stroke faces you from a distance, the way a mark on a canvas does; up close it lies in the surface it was laid on.
  const G_PLACE = `
vec3 strokeOff(vec3 T, vec3 N, float len, float wid, float lie, mat4 mv4, float dist){
  vec3 tv = mat3(mv4)*T; float tl = length(tv.xy); vec2 t2 = tl > 1e-3 ? tv.xy/tl : vec2(1., 0.);
  vec3 off = vec3(t2*(aQuad.x*len*mix(.55, 1., smoothstep(0., .75, tl))) + vec2(-t2.y, t2.x)*(aQuad.y*wid), 0.);
  if (lie > 0.) { vec3 B = normalize(cross(N, T) + vec3(1e-5, 0., 0.)); vec3 lying = mat3(mv4)*(T*(aQuad.x*len) + B*(aQuad.y*wid)); off = mix(off, lying, smoothstep(len*110.*lie, len*40.*lie, dist)); }
  return off;
}
`;

  // ---- land: the strand, the quays, the town, the bridge, the boats, the lovers
  function landMat(move, mirror) {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U, defines: mirror ? { MOVE: move || 0, MIRROR: 1 } : { MOVE: move || 0 } }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec3 aNor; in vec4 aCol; in vec4 aSize; in vec4 aFx;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform mat4 uBoat[2], uPair; uniform float uWalk, uStride, uGust, uLook;
${G_LAMPS}
${G_PLACE}
#ifdef MIRROR
uniform vec3 cameraPosition; uniform float uChop;
#endif
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
vec2 rot(vec2 q, float a){ float c = cos(a), s = sin(a); return vec2(q.x*c - q.y*s, q.x*s + q.y*c); }
void main(){
  vec3 P = aPos, T = aTan, N = aNor; float seed = aCol.a;
#if MOVE == 1
  mat4 M = aFx.z < .5 ? uBoat[0] : uBoat[1]; P = (M*vec4(P, 1.)).xyz; T = mat3(M)*T; N = mat3(M)*N;
#elif MOVE == 2
  // the lovers walk toward us (local +z); each part swings about its own pivot
  float part = aFx.z, piv = aFx.w, w = uWalk*6.28318, st = uStride;
  if (part > .5 && part < 4.5) {                       // legs: 1 2 his, 3 4 hers
    float a = sin(w + (mod(part, 2.) < .5 ? 3.14159 : 0.) + (part > 2.5 ? 1.2 : 0.))*.36*st;
    vec2 q = rot(vec2(P.z, P.y - piv), a); P.z = q.x; P.y = piv + q.y; T.zy = rot(T.zy, a);
  } else if (part > 4.5 && part < 6.5) {               // arms: 5 his free arm, 6 hers
    float a = -sin(w + (part > 5.5 ? 1.2 : 0.))*.22*st;
    vec2 q = rot(vec2(P.z, P.y - piv), a); P.z = q.x; P.y = piv + q.y;
  } else if (part > 6.5 && part < 7.5) {               // her skirt swings
    float k = clamp((piv - P.y)/.9, 0., 1.); P.z += sin(w*2. + P.x*3.)*.035*k*st; P.x += sin(w + 1.2)*.02*k*st;
  } else if (part > 7.5 && part < 8.5) {               // heads: they look up when the sky does something
    vec2 q = rot(vec2(P.z, P.y - piv), uLook*.55); P.z = q.x; P.y = piv + q.y;
  }
  P.y += abs(sin(w + (P.x > 0. ? 1.2 : 0.)))*.022*st;
  P = (uPair*vec4(P, 1.)).xyz; T = mat3(uPair)*T; N = mat3(uPair)*N;
#elif MOVE == 3
  float sw = aSize.w*(1. + uGust*2.);
  P.x += (sin(uTime*.7 + P.y*.2 + P.x*.05)*.6 + sin(uTime*1.7 + seed*6.)*.4)*sw; P.z += cos(uTime*.55 + P.y*.17)*sw*.5;
#endif
  float len = aSize.x, wid = aSize.y;
#ifdef MIRROR
  // the boat upside down in the river, laid onto the surface along your sight line so the water's own paint cannot bury it,
  // and shaken apart as the river roughens
  vec3 Pm = vec3(P.x, -P.y, P.z), C = cameraPosition;
  Pm.x += sin(Pm.y*7. + uTime*(1.4 + uChop*3.) + P.z*.8)*(.03 + .3*uChop)*(.3 - Pm.y);
  float f = (C.y - .02)/max(C.y - Pm.y, .05);
  vec3 Q = C + (Pm - C)*f; len *= f; wid *= f*(1. + uChop);
  P = Q; T.y = -T.y; N.y = -N.y;
  if (fract(sin(seed*91.3 + floor(uTime*(1.5 + 3.*uChop)))*4375.85) < uChop*.75 - .1) { gl_Position = vec4(2., 2., 2., 1.); return; }
#endif
  vec4 mv = modelViewMatrix*vec4(P, 1.); float dist = -mv.z;
  mv.xyz += strokeOff(T, N, len, wid, aSize.z, modelViewMatrix, dist);
  gl_Position = projectionMatrix*mv;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(aSize.x*.5 + .02, max(0., dist - .3)), 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vec3 c = aCol.rgb;
  if (aFx.y < -.5) {
    // a window: lit until the night has gone past its hour, and a little unsteady, the way an oil lamp is
    float th = -aFx.y - 1., on = 1. - smoothstep(th - .03, th + .03, uNight);
    c = mix(vec3(.05, .07, .16), c*gasFlicker(seed, uTime), on);
  } else {
    // painted under gaslight: what the gas lit goes blue when the gas goes out
    float g = aFx.x < -.5 ? 1. : lampLevel(aFx.x);
    vec3 dark = c*vec3(.42, .48, .78) + vec3(.004, .01, .03);
    c = mix(dark, c, mix(.8 + .2*uGas, g, aFx.y));
  }
#ifdef MIRROR
  c = mix(c*.42, vec3(.035, .07, .19), .42);
#endif
  vCol = c; vCol2 = c*mix(.74, 1.24, step(.5, fract(seed*7.31))); vSeed = seed;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); if (o.a < .08) discard; }` }));
  }

  // the dark the strokes are laid over, so a gap between them reads as shadow and never as a hole
  function baseMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 3, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `in vec3 position; in vec3 color; uniform mat4 modelViewMatrix, projectionMatrix; uniform float uGas; out vec3 vC;
void main(){ vC = color*(.78 + .22*uGas); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
      fragmentShader: HEAD + 'in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }' }));
  }

  // ---- the river
  // Its surface: royal blue, paler far off where it mirrors the low sky, dark where it mirrors a bank.
  function riverMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: false, uniforms: U }, blendKeep, {
      vertexShader: HEAD + 'in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; out vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: HEAD + `
in vec3 vW; out vec4 o;
uniform vec3 cameraPosition;
${G_LAMPS}
${G_RIVER}
${G_BANKS}
void main(){
  vec3 v = vW - cameraPosition; float dist = length(v); vec3 r = vec3(v.x, -v.y, v.z)/dist;
  float graze = 1. - smoothstep(.02, .35, r.y);
  vec3 c = mix(vec3(.050, .110, .330), vec3(.150, .320, .600), graze*.8);
  c = mix(c, vec3(.022, .040, .090), bankIn(vW, r, uChop)*.9);
  vec2 rp = ripples(vW.xz, uTime);
  c = mix(c, vec3(.40, .58, .70), min(rp.y, 1.)*.5);
  o = vec4(c*(.85 + .15*uGas), 1.);
}` }));
  }

  // its paint: short level strokes that drift with the current and rock with the waves
  function waterMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec4 aCol; in vec4 aSize;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 cameraPosition;
${G_LAMPS}
${G_RIVER}
${G_BANKS}
${G_PLACE}
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
void main(){
  vec3 P = aPos, T = aTan; float seed = aCol.a, ch = uChop;
  float ph = uFlow*(.6 + .8*fract(seed*13.7)) + seed*6.2832;
  P += T*(sin(ph)*aSize.x*(.12 + .55*ch));
  float rock = sin(uTime*(.8 + 1.6*ch) + seed*31. + P.x*.07)*ch*.45;
  T.xz = vec2(T.x*cos(rock) - T.z*sin(rock), T.x*sin(rock) + T.z*cos(rock));
  vec2 rp = ripples(P.xz, uTime);
  P.y = .015 + rp.x*.06;
  vec3 v = P - cameraPosition; float dist = length(v); vec3 r = vec3(v.x, -v.y, v.z)/dist;
  float bank = bankIn(P, r, ch);
  vec3 c = aCol.rgb;
  c = mix(c, c*vec3(.26, .30, .42) + vec3(.012, .022, .05), bank*.9);
  c *= .84 + .16*uGas;
  c = mix(c, vec3(.52, .72, .84), min(rp.y, 1.)*.62);
  vec4 mv = modelViewMatrix*vec4(P, 1.);
  float nearK = smoothstep(aSize.x*.5, aSize.x*5., dist);
  float len = aSize.x*(1. + .6*min(rp.y, 1.))*mix(.2, 1., nearK), wid = aSize.y*(1. + .3*ch + .5*min(rp.y, 1.))*mix(.3, 1., nearK);
  mv.xyz += strokeOff(T, vec3(0., 1., 0.), len, wid, .3, modelViewMatrix, -mv.z);
  gl_Position = projectionMatrix*mv;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(aSize.x*.25, max(0., -mv.z - .2)), 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vCol = c; vCol2 = c*mix(.78, 1.22, step(.5, fract(seed*5.13))); vSeed = seed;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); if (o.a < .08) discard; }` }));
  }

  // ---- reflections. Every light makes a column of broken gold on the water, and the column always runs
  // from the light's foot to wherever you are standing: walk along the bank and the columns follow you.
  // Each dash of a column is a facet of a wave tilted just enough to send the light to your eye; the rougher the river,
  // the more steeply tilted facets there are, and the longer and more broken the column. Stars do the same,
  // but only a still river is smooth enough to hold them.
  const PER_LAMP = 92, PER_STAR = 26;
  function dashMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in float aSrc; in vec4 aRnd;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 cameraPosition;
uniform vec4 uSrcA[${NSRC}], uSrcB[${NSRC}];
${G_LAMPS}
${G_RIVER}
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed; out float vI;
void main(){
  vec4 A = uSrcA[int(aSrc + .5)], B = uSrcB[int(aSrc + .5)];
  bool star = A.w > .5;
  float E = max(cameraPosition.y, .04), ch = uChop;
  vec2 C = cameraPosition.xz, dh; float D, h, el;
  if (star) { dh = normalize(A.xz + vec2(1e-5, 0.)); D = 1e6; el = asin(clamp(A.y, -1., 1.)); h = 0.; }
  else { vec2 q = A.xz - C; D = length(q); dh = q/max(D, 1e-3); h = A.y; el = 0.; }
  float level = star ? B.x : B.x*lampLevel(B.w);
  float tmax = mix(.008, .25, pow(ch, .55))*(star ? .5 : 1.);
  // where along the column this dash sits, as the tilt of the wave facet that throws it
  float k = aRnd.x, tau = k < .22 ? -tmax*.28*(1. - k/.22) : tmax*pow((k - .22)/.78, 1.15);
  float a = star ? el + 2.*tau : atan((E + h)/D) + 2.*tau;
  if (!star) for (int i = 0; i < 3; i++) { float d0 = E/tan(max(a, .0015)); a = atan(h/max(D - d0, .05)) + 2.*tau; }
  float d = E/tan(max(a, .0015));
  float prof = tau < 0. ? 1. + tau/(tmax*.28) : 1. - tau/tmax;
  // the waves move: facets come and go, so the column breaks and mends
  float n = fract(sin(aRnd.y*91.7 + floor(uTime*(1.2 + ch*3.) + aRnd.z*7.)*13.13)*4375.85);
  float flick = mix(1., smoothstep(.2, .7, n), clamp(ch*1.6, .2, 1.));
  float I = level*pow(max(prof, 0.), .55)*flick*1.25;
  float halfW = (.2 + d*(.007 + .012*ch) + (star ? 0. : h*.012))*mix(.55, 1.2, ch)*B.y;
  vec2 side = vec2(-dh.y, dh.x);
  float lat = (aRnd.y - .5)*.8*halfW + sin(uTime*(.9 + ch*2.) + k*14. + aRnd.w*6.)*halfW*.3*ch;
  vec2 Q = C + dh*d + side*lat;
  vec2 rp = ripples(Q, uTime);
  I *= 1. - min(rp.y, 1.)*.85; Q += side*rp.x*.6;
  if (a <= .0015 || d >= D*.995 || I < .04) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 mv = modelViewMatrix*vec4(Q.x, .03, Q.y, 1.); float dist = -mv.z;
  vec3 Lv = mat3(modelViewMatrix)*vec3(side.x, 0., side.y); vec2 l2 = length(Lv.xy) > 1e-4 ? normalize(Lv.xy) : vec2(1., 0.);
  float len = halfW*(.75 + .6*aRnd.z)*(star ? .7 : 1.), thick = dist*mix(.0036, .0066, aRnd.w)*(star ? .7 : 1.) + .01;
  mv.xy += l2*aQuad.x*len + vec2(-l2.y, l2.x)*aQuad.y*thick;
  gl_Position = projectionMatrix*mv;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(.6, dist*.04), 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  // gold near the light, going down to bronze and green as the column comes toward you
  float down = smoothstep(.15, 1., k);
  vec3 gold = mix(vec3(1., .84, .30), vec3(1., .95, .58), aRnd.w), bronze = mix(vec3(.86, .62, .20), vec3(.56, .62, .28), aRnd.z);
  vec3 c = star ? mix(vec3(.80, .90, .78), vec3(.98, .96, .82), aRnd.w) : mix(gold, bronze, down*.85);
  vec3 water = vec3(.07, .16, .42);
  vCol = mix(water, c, clamp(I*1.8, 0., 1.))*(1. + .25*clamp(I - .6, 0., 1.)); vCol2 = vCol*mix(.85, 1.15, step(.5, aRnd.z)); vSeed = aRnd.w; vI = I;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; in float vI; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); o.a *= smoothstep(.04, .2, vI); if (o.a < .08) discard; }` }));
  }

  // ---- the gas: a flame in its lantern, and the haze round it
  function flameMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec4 aSize;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 cameraPosition;
${G_LAMPS}
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
void main(){
  float g = lampLevel(aSize.z)*gasFlicker(aSize.w, uTime);
  vec4 mv = modelViewMatrix*vec4(aPos, 1.);
  float r = min(aSize.x, .1 + distance(aPos, cameraPosition)*.012)*(.75 + .25*g);
  mv.xy += vec2(aQuad.x, aQuad.y*1.25)*2.*r;
  gl_Position = projectionMatrix*mv;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(r*2., max(0., -mv.z - .2)), 1.); gl_Position.z = nb.z/nb.w*gl_Position.w;
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vec3 on = mix(vec3(.98, .62, .16), vec3(1., .93, .55), aSize.y);
  vCol = mix(vec3(.10, .11, .16), on, g); vCol2 = mix(vec3(.08, .09, .13), vec3(1., .97, .78), g); vSeed = aSize.w;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
void main(){ vec2 p = vec2(vUv.x*2. - 1., vUv.y); float r = length(p), a = 1. - smoothstep(.8, 1., r); if (a < .08) discard; o = vec4(mix(vCol2, vCol, smoothstep(.05, .85, r)), a); }` }));
  }
  function haloMat() {
    return shader({
      depthTest: true, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: U,
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec4 aSize;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 cameraPosition;
${G_LAMPS}
out vec2 vP; out vec3 vC;
void main(){
  vec4 mv = modelViewMatrix*vec4(aPos, 1.);
  mv.xy += aQuad*2.*min(aSize.x, .6 + distance(aPos, cameraPosition)*.06);
  gl_Position = projectionMatrix*mv;
  vP = aQuad*2.;
  float g = lampLevel(aSize.z)*gasFlicker(aSize.w, uTime);
  vC = mix(vec3(1., .58, .16), vec3(1., .84, .42), aSize.y)*g*.8*smoothstep(1.5, 14., -mv.z);
}`,
      fragmentShader: HEAD + `in vec2 vP; in vec3 vC; out vec4 o; void main(){ float r2 = dot(vP, vP); o = vec4(vC*(max(0., exp(-r2*3.6) - .027) + .6*exp(-r2*26.)), 1.); }` });
  }

  // ---- the sky's own marks: the petals of his flower-stars, the lines between the stars of the Plough, falling stars,
  // and the faint stars that only come out when the gas is put out.
  const G_SKYFRAME = `vec3 eOf(vec3 d){ return normalize(vec3(-d.z, 0., d.x) + vec3(0., 1e-5, 0.)); }`;
  function petalMat() {
    return shader({
      transparent: true, side: THREE.DoubleSide,
      uniforms: Object.assign({}, U, { uStar: { value: new Float32Array(NSTAR * 3) }, uStarP: { value: new Float32Array(NSTAR * 4) } }),
      vertexShader: HEAD + `
in vec2 aQuad; in float aStar; in vec4 aPet; in vec4 aRnd;
uniform mat4 modelViewMatrix, projectionMatrix; uniform float uTime;
uniform vec3 uStar[${NSTAR}]; uniform vec4 uStarP[${NSTAR}];
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed; out float vK;
${G_SKYFRAME}
void main(){
  int si = int(aStar + .5); vec3 d = normalize(uStar[si]); vec4 sp = uStarP[si];
  vec3 e = eOf(d), n = cross(e, d);
  float R = sp.x*.0174533*(1. + .3*sp.w), tw = 1. + .12*sin(uTime*(1.1 + aRnd.w*2.3) + aRnd.z*6.28) + .25*sp.w;
  float th = aPet.x + uTime*.025*(aRnd.y - .5);
  vec2 cs = vec2(cos(th), sin(th));
  float r0 = aPet.y*R, r1 = aPet.z*R*tw, hl = (r1 - r0)*.5, hw = abs(aPet.w)*R;
  vec3 T = e*cs.x + n*cs.y, B = n*cs.x - e*cs.y;
  // a petal runs out from the heart; a ring dab lies round it
  vec3 p = aPet.w > 0. ? d + T*((r0 + r1)*.5 + aQuad.x*2.*hl) + B*(aQuad.y*hw*(1. - .3*aQuad.x))
                       : d + T*((r0 + r1)*.5 + aQuad.y*(r1 - r0)) + B*(aQuad.x*2.*hw);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(normalize(p)*98., 1.);
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  float pk = aRnd.x;
  // "a sparkling green and pink", he wrote of the Plough
  vec3 c = pk < .5 ? mix(vec3(.66, .80, .40), vec3(.80, .87, .46), pk/.5) : pk < .85 ? mix(vec3(.88, .90, .54), vec3(.96, .94, .68), (pk - .5)/.35) : pk < .93 ? vec3(.92, .76, .70) : vec3(.62, .82, .70);
  if (aPet.w < 0.) c = mix(c, vec3(.45, .68, .58), .45);
  vCol = c; vCol2 = c*1.12; vSeed = aRnd.y; vK = clamp(sp.y*1.4, 0., 1.);
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; in float vK; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); o.a *= vK; }` });
  }
  const NSEG = 8, PER_SEG = 60;
  function lineMat() {
    return shader({
      transparent: true, side: THREE.DoubleSide,
      uniforms: { uTime: U.uTime, uLA: { value: new Float32Array(NSEG * 3) }, uLB: { value: new Float32Array(NSEG * 3) }, uLine: { value: new Float32Array(NSEG) }, uLineK: { value: 0 } },
      vertexShader: HEAD + `
in vec2 aQuad; in float aSeg; in vec4 aT;
uniform mat4 modelViewMatrix, projectionMatrix; uniform float uTime, uLineK;
uniform vec3 uLA[${NSEG}], uLB[${NSEG}]; uniform float uLine[${NSEG}];
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed; out float vK;
void main(){
  int i = int(aSeg + .5); vec3 a = normalize(uLA[i]), b = normalize(uLB[i]);
  float rev = uLine[i], om = acos(clamp(dot(a, b), -1., 1.));
  // a brush drawn from star to star, stopping short of the flowers at each end
  float gap = min(.03, om*.2), t0 = gap/om, t = mix(t0, 1. - t0, aT.x);
  if (aT.x > rev || om < 1e-4) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = (sin((1. - t)*om)*a + sin(t*om)*b)/sin(om), T = normalize(b - a*dot(a, b)); T = normalize(T - p*dot(T, p));
  vec3 B = cross(p, T);
  float len = om/${PER_SEG}.*3.2*(.8 + .4*aT.w), wid = .0064*(.8 + .5*aT.z);
  vec3 q = p + T*aQuad.x*len + B*(aQuad.y*wid + (aT.y - .5)*.0016);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(normalize(q)*97., 1.);
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  float head = 1. - smoothstep(0., .12, rev - aT.x);
  vCol = mix(vec3(.96, .80, .36), vec3(1., .97, .80), head*.8 + aT.z*.2); vCol2 = vCol*1.1; vSeed = aT.w; vK = uLineK*(1. - .3*(1. - head)*0.);
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; in float vK; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); o.a *= vK; }` });
  }
  const NMET = 3, PER_MET = 40;
  function meteorMat() {
    return shader({
      transparent: true, side: THREE.DoubleSide,
      uniforms: { uTime: U.uTime, uMetA: { value: new Float32Array(NMET * 4).fill(-99) }, uMetB: { value: new Float32Array(NMET * 4) } },
      vertexShader: HEAD + `
in vec2 aQuad; in float aM; in vec4 aK;
uniform mat4 modelViewMatrix, projectionMatrix; uniform float uTime;
uniform vec4 uMetA[${NMET}], uMetB[${NMET}];
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed; out float vK;
void main(){
  vec4 A = uMetA[int(aM + .5)], B = uMetB[int(aM + .5)];
  float age = uTime - A.w, dur = .85, f = age/dur;
  if (f < 0. || f > 1.45) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 s = normalize(A.xyz), T = normalize(B.xyz);
  float L = B.w*.0174533, head = min(f, 1.)*L, tail = L*.42*min(f*2., 1.), ang = head - aK.x*tail;
  vec3 p = s*cos(ang) + T*sin(ang), Tp = -s*sin(ang) + T*cos(ang), Bn = cross(p, Tp);
  float w = (1. - aK.x)*.0085 + .0012, l = tail/${PER_MET}.*2.6;
  vec3 q = p + Tp*aQuad.x*l + Bn*aQuad.y*w;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(normalize(q)*96., 1.);
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  float fade = (1. - smoothstep(1., 1.45, f))*(1. - aK.x*.85);
  vCol = mix(vec3(.85, .95, .80), vec3(1., .98, .86), 1. - aK.x); vCol2 = vCol; vSeed = aK.y; vK = fade;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; in float vK; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); o.a *= vK; }` });
  }
  function faintMat(rot) {
    return shader({
      transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uTime: U.uTime, uDark: { value: 0 }, uRot: { value: rot } },
      vertexShader: HEAD + `
in vec2 aQuad; in vec4 aD;
uniform mat4 modelViewMatrix, projectionMatrix; uniform mat3 uRot; uniform float uTime, uDark;
out vec2 vP; out vec3 vC;
void main(){
  vec3 d = normalize(uRot*aD.xyz), e = normalize(vec3(-d.z, 0., d.x) + vec3(0., 1e-5, 0.)), n = cross(e, d);
  bool cloud = aD.w > 1.5;
  float r = cloud ? .05 + .06*fract(aD.w*3.7) : .0026*(.7 + aD.w*1.4);
  vec3 p = d + (e*aQuad.x + n*aQuad.y)*2.*r;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(normalize(p)*95., 1.);
  vP = aQuad*(cloud ? .9 : 2.);
  float tw = cloud ? 1. : .75 + .25*sin(uTime*(2. + aD.w*5.) + aD.w*90.);
  // the Milky Way: a long cloud of faint light, laid on in soft dabs
  vC = (cloud ? vec3(.085, .10, .14)*(.6 + .4*fract(aD.w*9.1)) : mix(vec3(.70, .82, 1.), vec3(1., .94, .80), fract(aD.w*7.3))*(.45 + 1.1*aD.w))*uDark*tw*smoothstep(-.02, .08, d.y);
}`,
      fragmentShader: HEAD + `in vec2 vP; in vec3 vC; out vec4 o; void main(){ float r2 = dot(vP, vP); o = vec4(vC*(exp(-r2*6.) + .8*exp(-r2*30.)), 1.); }` });
  }

