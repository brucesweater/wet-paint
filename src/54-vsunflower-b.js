  // ================================================================ paints
  const U = Object.assign(landUniforms([1, 1, 1], [0, 0, 0]), {
    uQ: { value: Array.from({ length: NF }, () => new THREE.Vector4(0, 0, 0, 1)) },
    uC: { value: FLOWERS.map(f => new THREE.Vector4(f.C.x, f.C.y, f.C.z, f.s)) },
    uF: { value: FLOWERS.map(f => new THREE.Vector4(f.F.x, f.F.y, f.F.z, f.R)) },
    uSun: { value: V3(-.3, .5, .8).normalize() }, uSunT: { value: 0 }, uSpiral: { value: 0 }, uFam: { value: 21 },
    uBurst: { value: new THREE.Vector4(-1, 0, 0, 0) }, uRes: { value: new THREE.Vector2(1, 1) }, uLineK: { value: 1 }
  });
  const a2c = m => { m.frustumCulled = false; m.onBeforeRender = r => { const gl = r.getContext(); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; m.onAfterRender = r => { const gl = r.getContext(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; return m; };
  const blendKeep = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };

  const G_HEAD = `
uniform vec4 uQ[${NF}]; uniform vec4 uC[${NF}]; uniform vec4 uF[${NF}];
uniform vec3 uSun; uniform float uSunT, uTime;
vec3 qrot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
// the light of the hour: cool and pale in the morning, deep and orange toward evening
vec3 hour(vec3 c){ return c*mix(vec3(1.), uSunT < 0. ? vec3(.95, .99, 1.06) : vec3(1.07, .9, .68), abs(uSunT)*.8); }
`;
  // aSize: x length, y width, z 1 to lie in the surface aNor names, w for seeds how far out from the middle (0..1)
  // aFx: x kind (0 still: vase, table, stems; 1 seed; 2 petal; 3 bract; 4 the dry florets round a seed head; 5 a bee),
  //      y which flower, z for seeds their number in the spiral and for petals their angle, w a random number
  function sunMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec3 aNor; in vec4 aCol; in vec4 aSize; in vec4 aFx;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uSpiral, uFam; uniform vec4 uBurst;
${G_HEAD}
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
vec3 spiralCol(float h){ h = fract(h)*6.; return h < 1. ? vec3(.86, .22, .12) : h < 2. ? vec3(.96, .62, .12) : h < 3. ? vec3(.98, .9, .3) : h < 4. ? vec3(.36, .6, .22) : h < 5. ? vec3(.18, .38, .72) : vec3(.42, .24, .58); }
void main(){
  int kind = int(aFx.x + .5), fi = int(aFx.y + .5);
  vec3 P = aPos, T = aTan, N = aNor, c = aCol.rgb; float seed = aCol.a, len = aSize.x, wid = aSize.y, lie = aSize.z, rnd = aFx.w;
  float fall = 0.; vec3 down = vec3(0.);
  if (kind >= 1 && kind <= 4) {
    vec4 Cs = uC[fi], Fs = uF[fi]; vec3 C = Cs.xyz, F = Fs.xyz; float st = clamp(Cs.w, 0., 1.), R = Fs.w;
    float wilt = smoothstep(.55, .92, st), bud = 1. - smoothstep(.04, .34, st), ripe = smoothstep(.45, .8, st);
    if (kind == 2) {
      // a petal folds in over the bud, opens flat, then droops back and browns, and at the very end lets go
      vec3 base = P - T*len*.5;
      float a = bud*1.25 - wilt*(1.15 + .5*rnd);
      vec3 T2 = normalize(T*cos(a) + F*sin(a));
      T2 = normalize(T2 + cross(F, T)*wilt*(rnd - .5)*.9);
      len *= (1. - .32*wilt)*(1. - .45*bud); wid *= 1. - .3*wilt;
      P = base + T2*len*.5; T = T2;
      c = mix(c, vec3(.62, .44, .14), wilt*.75);
      fall = clamp((st - (.955 + .04*rnd))*30., 0., 1.);
      down = vec3(base.x + (fract(rnd*7.1) - .5)*.25, .003, base.z + (fract(rnd*3.7) - .2)*.25);
    } else if (kind == 1) {
      // the disc: green at the heart and red-orange round it while it flowers, a dome of brown-gold seed after
      float rf = aSize.w;
      vec3 seedC = mix(vec3(.58, .40, .13), vec3(.80, .60, .22), fract(rnd*5.3))*(.86 + .3*rf);
      c = mix(c, seedC, ripe);
      P += F*(1. - rf*rf)*R*(.08 + .22*ripe);
      c = mix(c, spiralCol(mod(aFx.z, uFam)/uFam), uSpiral);
      if (fi == int(uBurst.x + .5) && uBurst.y > 0.) {
        // the seeds go out in a spiral galaxy round you, and come home again
        float b = uBurst.y, ang = b*(2.4 - 2.*rf)*(1. + uBurst.z*.6);
        vec3 q = P - C, along = F*dot(q, F), acr = q - along;
        acr = acr*cos(ang) + cross(F, acr)*sin(ang);
        P = C + along + acr*(1. + b*(.6 + 2.2*rf)) + F*b*(.006 + .045*rnd*rnd);
        len *= 1. + b*.5; wid *= 1. + b*.5;
        c = mix(c, spiralCol(mod(aFx.z, 21.)/21. + uBurst.z*.15), b*.75);
      }
    } else if (kind == 3) {
      vec3 base = P - T*len*.5; float a = -wilt*.6*rnd;
      T = normalize(T*cos(a) + F*sin(a)); P = base + T*len*.5;
      c = mix(c, vec3(.5, .45, .16), wilt*.5);
    } else if (kind == 4) { len *= ripe; wid *= ripe; }
    // the whole head turns on its neck
    vec4 q = uQ[fi];
    P = C + qrot(q, P - C); T = qrot(q, T); N = qrot(q, N);
    if (fall > 0.) {
      P = mix(P, down, fall) + vec3(sin(fall*9. + rnd*20.), 0., cos(fall*7. + rnd*30.))*.05*fall*(1. - fall)*4.;
      T = normalize(mix(T, vec3(T.x, 0., T.z) + vec3(1e-3, 0., 0.), fall)); N = normalize(mix(N, vec3(0., 1., 0.), fall)); lie = max(lie, fall);
    }
    c *= .82 + .3*max(dot(normalize(N), uSun), 0.);
  }
  c = hour(c);
  vec4 mv = modelViewMatrix*vec4(P, 1.);
  vec3 tv = mat3(modelViewMatrix)*T; float tl = length(tv.xy); vec2 t2 = tl > 1e-3 ? tv.xy/tl : vec2(1., 0.);
  vec3 off = vec3(t2*(aQuad.x*len*mix(.55, 1., smoothstep(0., .75, tl))) + vec2(-t2.y, t2.x)*(aQuad.y*wid), 0.);
  float dist = -mv.z;
  if (lie > .5) {
    vec3 B = normalize(cross(N, T) + vec3(1e-5, 0., 0.));
    vec3 lying = mat3(modelViewMatrix)*(T*(aQuad.x*len) + B*(aQuad.y*wid));
    off = mix(off, lying, smoothstep(len*70., len*25., dist));
  }
  mv.xyz += off;
  gl_Position = projectionMatrix*mv;
  float lift = lie > .5 ? .0008 + len*.04 : .002 + len*.25;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(lift, max(0., dist - .01)), 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vCol = c; vCol2 = c*mix(.82, 1.14, step(.5, fract(seed*7.31))); vSeed = seed;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); if (o.a < .08) discard; }` }));
  }
  // the solids under the paint: the vase, the stems, the green backs of the heads (which turn with them);
  // and the vase drawn round in blue, from behind, a hair larger
  function solidMats() {
    const vtx = hull => HEAD + `
in vec3 position; in vec3 normal; in vec3 color; in float aFi;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec2 uRes; uniform float uLineK; uniform vec4 uBurst;
${G_HEAD}
out vec3 vC;
void main(){
  vec3 P = position, N = normal;
  if (aFi > -.5) { int fi = int(aFi + .5); vec3 C = uC[fi].xyz; P = C + qrot(uQ[fi], P - C); N = qrot(uQ[fi], N); }
  vec4 mv = modelViewMatrix*vec4(P, 1.), cp = projectionMatrix*mv;
  ${hull ? `vec3 nv = normalize(mat3(modelViewMatrix)*N);
  vec4 c2 = projectionMatrix*vec4(mv.xyz + nv*(.01*max(.2, -mv.z)), 1.);
  vec2 d = (c2.xy/c2.w - cp.xy/cp.w)*uRes; float l = length(d); d = l > 1e-6 ? d/l : vec2(0.);
  cp.xy += d*3.*uLineK*2./uRes*cp.w;` : ''}
  gl_Position = cp;
  vC = hour(color*(.8 + .25*max(dot(normalize(N), uSun), 0.)));
}`;
    const solid = shader({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, uniforms: U, vertexShader: vtx(false), fragmentShader: HEAD + 'in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }' });
    const line = shader({ depthTest: true, depthWrite: true, side: THREE.BackSide, uniforms: U, vertexShader: vtx(true), fragmentShader: HEAD + 'uniform float uSunT; out vec4 o; void main(){ o = vec4(.22, .38, .66, 1.); }' });
    return [solid, line];
  }
