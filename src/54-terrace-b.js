  // ================================================================ paints
  const NWALK = WALKERS.length, NTAB = TABLES.length, NSTAR = 32;
  const U = Object.assign(landUniforms([1, 1, 1], [0, 0, 0]), {
    uTime: { value: 0 }, uHour: { value: 0 }, uBlack: { value: 0 }, uLamp: { value: 1 }, uFlare: { value: 0 },
    uWalk: { value: new Float32Array(NWALK * 4) }, uCart: { value: new THREE.Vector4(0, 0, 0, 0) }, uCartM: { value: new THREE.Matrix4() },
    uWaiter: { value: new THREE.Matrix4() }, uClink: { value: new Float32Array(NTAB).fill(-99) }, uBreeze: { value: 0 }
  });
  const blendKeep = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
  const a2c = m => { m.frustumCulled = false; m.onBeforeRender = r => { const gl = r.getContext(); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; m.onAfterRender = r => { const gl = r.getContext(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; return m; };

  // How a colour is lit, and how the same thing would look in the old way of painting night, all browns and black.
  const G_NIGHT = `
uniform float uTime, uHour, uBlack, uLamp, uFlare;
vec3 litBy(vec3 c, float L){
  // painted as he saw it, under the gas: take the lantern away and what it lit goes back to blue
  vec3 dark = c*vec3(.34, .40, .70) + vec3(.004, .008, .03);
  float flare = exp(-max(uTime - uFlare, 0.)*2.2)*step(uFlare, uTime);
  return mix(dark, c, mix(1., uLamp, L))*(1. + flare*L*.5);
}
vec3 oldNight(vec3 c, float L){
  float l = dot(c, vec3(.3, .59, .11));
  vec3 lit = mix(vec3(.30, .20, .11), vec3(.93, .80, .52), smoothstep(.2, .85, l));
  return mix(vec3(.012, .010, .008), lit, smoothstep(.0, .55, l*(.3 + 1.1*L)));
}
vec3 grade(vec3 c, float L){ return mix(c, oldNight(c, L), uBlack); }
`;
  const G_PLACE = `
vec3 strokeOff(vec3 T, vec3 N, float len, float wid, float lie, mat4 mv4, float dist){
  vec3 tv = mat3(mv4)*T; float tl = length(tv.xy); vec2 t2 = tl > 1e-3 ? tv.xy/tl : vec2(1., 0.);
  vec3 off = vec3(t2*(aQuad.x*len*mix(.55, 1., smoothstep(0., .75, tl))) + vec2(-t2.y, t2.x)*(aQuad.y*wid), 0.);
  if (lie > 0.) { vec3 B = normalize(cross(N, T) + vec3(1e-5, 0., 0.)); vec3 lying = mat3(mv4)*(T*(aQuad.x*len) + B*(aQuad.y*wid)); off = mix(off, lying, smoothstep(len*110.*lie, len*40.*lie, dist)); }
  return off;
}
vec2 rot(vec2 q, float a){ float c = cos(a), s = sin(a); return vec2(q.x*c - q.y*s, q.x*s + q.y*c); }
`;

  // Strokes for everything solid. aFx: x the hour a person leaves (or -1), y how much the lantern lights it (or a window),
  // z which part of a body it is, w that part's pivot height. MOVE 1 sitters, 2 walkers, 3 the carriage, 4 leaves, 5 the awning, 6 the waiter.
  function landMat(move) {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U, defines: { MOVE: move || 0 } }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec3 aNor; in vec4 aCol; in vec4 aSize; in vec4 aFx;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform vec4 uWalk[${NWALK}]; uniform mat4 uCartM, uWaiter; uniform vec4 uCart; uniform float uClink[${NTAB}]; uniform float uBreeze;
${G_NIGHT}
${G_PLACE}
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
void main(){
  vec3 P = aPos, T = aTan, N = aNor; float seed = aCol.a, part = aFx.z, piv = aFx.w, gone = 0.;
  if (aFx.x >= 0.) gone = smoothstep(aFx.x - .015, aFx.x + .015, uHour);          // gone home
#if MOVE == 1
  // the sitters breathe, and turn their heads to talk; when their table clinks they lift a little
  float ph = seed*40., clink = exp(-max(uTime - uClink[int(aSize.w + .5)], 0.)*1.6)*step(uClink[int(aSize.w + .5)], uTime);
  if (part > .5) { float k = clamp((P.y - piv)/.4, 0., 1.); P.x += sin(uTime*.7 + ph)*.035*k; P.z += cos(uTime*.53 + ph)*.03*k; }
  P.y += sin(uTime*1.4 + ph)*.006 + clink*.06*step(.5, part);
#elif MOVE == 2
  vec4 w = uWalk[int(aSize.w + .5)];
  float st = w.w*6.28318;
  if (part > .5 && part < 2.5) { float a = sin(st + (part > 1.5 ? 3.14159 : 0.))*.35; vec2 q = rot(vec2(P.z, P.y - piv), a); P.z = q.x; P.y = piv + q.y; }
  else if (part > 2.5 && part < 3.5) { float k = clamp((piv - P.y)/.9, 0., 1.); P.z += sin(st*2.)*.04*k; }
  P.y += abs(sin(st))*.025;
  vec2 xz = rot(P.xz, w.z); P.xz = xz + w.xy; T.xz = rot(T.xz, w.z); N.xz = rot(N.xz, w.z);
#elif MOVE == 3
  if (part > .5 && part < 1.5) { vec2 q = rot(vec2(P.z, P.y - piv), uCart.w); P.z = q.x; P.y = piv + q.y; T.zy = rot(T.zy, uCart.w); }       // wheels turn
  if (part > 1.5 && part < 5.5) { float a = sin(uCart.w*2.3 + part*1.7)*.45*uCart.z; vec2 q = rot(vec2(P.z, P.y - piv), a); P.z = q.x; P.y = piv + q.y; }   // the horse's legs
  P = (uCartM*vec4(P, 1.)).xyz; T = mat3(uCartM)*T; N = mat3(uCartM)*N;
#elif MOVE == 4
  float sw = aSize.w*(1. + uBreeze*2.);
  P.x += (sin(uTime*.7 + P.y*.3 + P.z*.2)*.6 + sin(uTime*1.9 + seed*6.)*.4)*sw; P.z += cos(uTime*.55 + P.y*.2)*sw*.6;
#elif MOVE == 5
  // the awning's cloth lifts and settles in the breeze, most at its free edge
  P.y += sin(uTime*1.1 + P.x*.4 - P.z*.3)*.03*piv*(1. + uBreeze*2.);
#elif MOVE == 6
  if (part > .5 && part < 2.5) { float a = sin(uTime*2.4 + (part > 1.5 ? 3.14159 : 0.))*.25*aSize.w; vec2 q = rot(vec2(P.z, P.y - piv), a); P.z = q.x; P.y = piv + q.y; }
  P = (uWaiter*vec4(P, 1.)).xyz; T = mat3(uWaiter)*T; N = mat3(uWaiter)*N;
#endif
  vec4 mv = modelViewMatrix*vec4(P, 1.); float dist = -mv.z;
  float sz = 1. - gone;
  mv.xyz += strokeOff(T, N, aSize.x*sz, aSize.y*sz, aSize.z, modelViewMatrix, dist);
  gl_Position = projectionMatrix*mv;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(aSize.x*.5 + .02, max(0., dist - .3)), 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  if (sz < .02) gl_Position = vec4(2., 2., 2., 1.);
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vec3 c = aCol.rgb; float L = max(aFx.y, 0.);
  if (aFx.y < -.5) {
    // a window: lit until the night has gone past its hour
    float th = -aFx.y - 1., on = 1. - smoothstep(th - .03, th + .03, uHour);
    c = mix(vec3(.05, .06, .16), c*(.92 + .08*sin(uTime*1.7 + seed*30.)), on); L = on;
  } else c = litBy(c, L);
#if MOVE == 1
  c += vec3(1., .85, .5)*clink*.35*step(5.5, part)*step(part, 6.5);
#endif
  c = grade(c, L);
  vCol = c; vCol2 = c*mix(.76, 1.22, step(.5, fract(seed*7.31))); vSeed = seed;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); if (o.a < .08) discard; }` }));
  }

  // the dark the strokes are laid on, graded the same way
  function baseMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 3, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `in vec3 position; in vec3 color; uniform mat4 modelViewMatrix, projectionMatrix;
${G_NIGHT}
out vec3 vC;
void main(){ vC = grade(color*(.6 + .4*uLamp), .3); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
      fragmentShader: HEAD + 'in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }' }));
  }

  // ---- the cobbles: every stone a rounded dab of its own colour, lying in the street, dark between them
  function cobbleMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec4 aCol; in vec4 aSize;
uniform mat4 modelViewMatrix, projectionMatrix;
${G_NIGHT}
out vec2 vP; out vec3 vCol; out float vSeed;
void main(){
  vec3 T = normalize(aTan), B = normalize(cross(vec3(0., 1., 0.), T));
  vec4 mv = modelViewMatrix*vec4(aPos, 1.);
  vec3 ot = mat3(modelViewMatrix)*(T*(aQuad.x*aSize.x)), ob = mat3(modelViewMatrix)*(B*(aQuad.y*aSize.y));
  float need = abs(aQuad.y)*aSize.y*.42;
  if (abs(ob.y) < need) ob.y = need*sign(aQuad.y);
  mv.xyz += ot + ob;
  gl_Position = projectionMatrix*mv;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(.02 + aSize.x*.1, max(0., -mv.z - .3)), 1.); gl_Position.z = nb.z/nb.w*gl_Position.w;
  vP = aQuad*2.; vSeed = aCol.a;
  vCol = grade(litBy(aCol.rgb, aSize.z), aSize.z);
}`,
      fragmentShader: HEAD + `
in vec2 vP; in vec3 vCol; in float vSeed; out vec4 o;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  // a stone's rim is uneven, its top is domed, and the brush went round it
  float a = atan(vP.y, vP.x), rim = .82 + .12*vn(vec2(a*1.6 + vSeed*20., vSeed*7.)), r = length(vP);
  float aa = fwidth(r)*1.3 + .004, al = 1. - smoothstep(rim - aa, rim, r);
  if (al < .08) discard;
  float dome = 1. - r*r/(rim*rim), swirl = vn(vec2(a*3. + r*6. + vSeed*13., r*4.));
  vec3 c = vCol*(.72 + .38*dome)*(.9 + .2*swirl);
  c = mix(c, vCol*.45, smoothstep(rim - .2, rim, r)*.7);
  o = vec4(c, al);
}` }));
  }

  // ---- light: the big lantern's haze, and the small glows of windows and the shop
  function haloMat() {
    return shader({
      depthTest: true, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: U,
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec4 aGlow;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 cameraPosition;
${G_NIGHT}
out vec2 vP; out vec3 vC;
void main(){
  vec4 mv = modelViewMatrix*vec4(aPos, 1.);
  float dc = distance(aPos, cameraPosition), r = min(aGlow.x, .5 + dc*.09);
  mv.xy += aQuad*2.*r;
  gl_Position = projectionMatrix*mv;
  vP = aQuad*2.;
  float flare = exp(-max(uTime - uFlare, 0.)*2.2)*step(uFlare, uTime);
  // aGlow.w: 0 the lantern, otherwise the hour the window goes dark
  float on = aGlow.w < .001 ? uLamp*(1. + flare*.8)*(.94 + .06*sin(uTime*5.3)*sin(uTime*1.7)) : 1. - smoothstep(aGlow.w - .03, aGlow.w + .03, uHour);
  vec3 c = aGlow.w < .001 ? vec3(1., .80, .36) : vec3(1., .66, .28);
  vC = c*aGlow.y*on*(1. - .8*uBlack)*smoothstep(.6, 4., dc);
}`,
      fragmentShader: HEAD + `in vec2 vP; in vec3 vC; out vec4 o; void main(){ float r2 = dot(vP, vP); o = vec4(vC*(max(0., exp(-r2*3.2) - .04) + .55*exp(-r2*22.)), 1.); }` });
  }

  // ---- the stars: blossoms, a pale heart and a ring of dabs round it, the way he put them in this sky
  function bloomMat() {
    return shader({
      transparent: true, side: THREE.DoubleSide,
      uniforms: Object.assign({}, U, { uStar: { value: new Float32Array(NSTAR * 3) }, uStarP: { value: new Float32Array(NSTAR * 4) } }),
      vertexShader: HEAD + `
in vec2 aQuad; in float aStar; in vec4 aPet; in vec4 aRnd;
uniform mat4 modelViewMatrix, projectionMatrix; uniform float uTime, uBlack;
uniform vec3 uStar[${NSTAR}]; uniform vec4 uStarP[${NSTAR}];
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed; out float vK;
void main(){
  int si = int(aStar + .5); vec3 d = normalize(uStar[si]); vec4 sp = uStarP[si];
  vec3 e = normalize(vec3(-d.z, 0., d.x) + vec3(0., 1e-5, 0.)), n = cross(e, d);
  float R = sp.x*.0174533*(1. + .3*sp.w)*(1. + .08*sin(uTime*(1.2 + aRnd.w*2.) + aRnd.z*6.28));
  float th = aPet.x + uTime*.02*(aRnd.y - .5); vec2 cs = vec2(cos(th), sin(th));
  vec3 T = e*cs.x + n*cs.y, B = n*cs.x - e*cs.y;
  float r0 = aPet.y*R, r1 = aPet.z*R, hw = abs(aPet.w)*R;
  vec3 p = aPet.w > 0. ? d + T*((r0 + r1)*.5 + aQuad.x*(r1 - r0)) + B*(aQuad.y*hw)
                       : d + T*((r0 + r1)*.5 + aQuad.y*(r1 - r0)) + B*(aQuad.x*2.*hw);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(normalize(p)*98., 1.);
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  float pk = aRnd.x;
  vec3 c = aPet.w > 0. ? mix(vec3(.98, .96, .78), vec3(.96, .90, .52), pk) : mix(vec3(.62, .80, .74), vec3(.80, .90, .82), pk);
  c = mix(c, vec3(.9, .88, .8), uBlack*.6)*(1. - uBlack*.35);
  vCol = c; vCol2 = c*1.1; vSeed = aRnd.y; vK = clamp(sp.y*1.4, 0., 1.)*(1. - uBlack*.5);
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
  float age = uTime - A.w, f = age/.85;
  if (f < 0. || f > 1.45) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 s = normalize(A.xyz), T = normalize(B.xyz);
  float L = B.w*.0174533, head = min(f, 1.)*L, tail = L*.42*min(f*2., 1.), ang = head - aK.x*tail;
  vec3 p = s*cos(ang) + T*sin(ang), Tp = -s*sin(ang) + T*cos(ang), Bn = cross(p, Tp);
  vec3 q = p + Tp*aQuad.x*(tail/${PER_MET}.*2.6) + Bn*aQuad.y*((1. - aK.x)*.0085 + .0012);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(normalize(q)*96., 1.);
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vCol = mix(vec3(.85, .92, .80), vec3(1., .98, .86), 1. - aK.x); vCol2 = vCol; vSeed = aK.y; vK = (1. - smoothstep(1., 1.45, f))*(1. - aK.x*.85);
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; in float vK; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); o.a *= vK; }` });
  }

