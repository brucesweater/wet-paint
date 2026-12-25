  // ================================================================ paints, and the one light
  const NF = FOLK.length;
  const U = Object.assign(landUniforms([1, 1, 1], [0, 0, 0]), {
    uTime: { value: 0 }, uLampP: { value: LAMP0.clone() }, uLampI: { value: 1 }, uFlick: { value: 0 }, uLampM: { value: new THREE.Matrix4() },
    uLitho: { value: 0 }, uMeal: { value: 0 }, uPour: { value: 0 }, uMoon: { value: new THREE.Vector3(-.3, .3, -.9).normalize() },
    uHead: { value: new Float32Array(NF * 4) }, uNeck: { value: new Float32Array(NF * 3) }, uArm: { value: new Float32Array(NF * 4) }, uArm2: { value: new Float32Array(NF * 4) },
    uPend: { value: 0 }, uPivot: { value: new THREE.Vector3() }
  });
  FOLK.forEach((p, i) => U.uNeck.value.set([p.neck.x, p.neck.y, p.neck.z], i * 3));
  const blendKeep = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
  const a2c = m => { m.frustumCulled = false; m.onBeforeRender = r => { const gl = r.getContext(); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; m.onAfterRender = r => { const gl = r.getContext(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; return m; };

  // The light. Inside, everything is lit by the lamp: strongly near it, falling away fast, the ceiling above its shade in shadow.
  // Outside, a cold moon, and a little warmth where the door and the window let the lamp out.
  // And the lithograph: the same picture printed in black ink on cream paper, and the other way round.
  const G_LIGHT = `
uniform float uTime, uLampI, uFlick, uLitho;
uniform vec3 uLampP, uMoon;
const vec3 DOORP = vec3(${((DOOR.x0 + DOOR.x1) / 2).toFixed(3)}, 1., ${ROOM.z1.toFixed(3)});
vec3 lightAt(vec3 P, vec3 N, float where){
  if (where > 1.5) return vec3(1.)*(where > 2.5 ? uLampI : .55 + .6*uLampI)*(1. + uFlick*.6);         // a flame, or a lit window
  vec3 Lv = uLampP - P; float d = length(Lv); vec3 L = Lv/max(d, 1e-3);
  float above = smoothstep(uLampP.y + .08, uLampP.y + .3, P.y)*(1. - smoothstep(.0, .5, length(P.xz - uLampP.xz))*0.);
  float fall = 1./(1. + d*d*.36);
  float diff = .28 + .72*max(dot(N, L), 0.);
  vec3 lamp = vec3(1., .88, .58)*uLampI*fall*diff*mix(1., .5, above)*(1. + uFlick);
  vec3 amb = vec3(.07, .095, .075)*(.45 + .55*uLampI);
  vec3 moon = vec3(.7, .8, .98)*(.4 + .6*max(dot(N, uMoon), 0.));
  float spill = exp(-distance(P, DOORP)*.35)*uLampI*.6;
  return where > .5 ? lamp*2.3 + amb : moon + vec3(1., .7, .4)*spill;
}
vec3 ink(vec3 c, float seed){
  float l = dot(c, vec3(.3, .59, .11)) + (seed - .5)*.05;
  vec3 k = mix(vec3(.07, .06, .055), vec3(.93, .90, .81), smoothstep(.07, .26, l));
  return mix(c, k, smoothstep(.35, .65, uLitho));
}
// the print comes out the other way round: the whole room turns over, like a sheet of paper, about the line of his sight
vec3 mirrorOf(vec3 P){ P.x *= cos(uLitho*3.14159); return P; }
`;
  const G_PLACE = `
vec3 strokeOff(vec3 T, vec3 N, float len, float wid, float lie, mat4 mv4, float dist){
  vec3 tv = mat3(mv4)*T; float tl = length(tv.xy); vec2 t2 = tl > 1e-3 ? tv.xy/tl : vec2(1., 0.);
  vec3 off = vec3(t2*(aQuad.x*len*mix(.55, 1., smoothstep(0., .75, tl))) + vec2(-t2.y, t2.x)*(aQuad.y*wid), 0.);
  if (lie > 0.) { vec3 B = normalize(cross(N, T) + vec3(1e-5, 0., 0.)); vec3 lying = mat3(mv4)*(T*(aQuad.x*len) + B*(aQuad.y*wid)); off = mix(off, lying, smoothstep(len*90.*lie, len*30.*lie, dist)); }
  return off;
}
vec3 yawAbout(vec3 P, vec3 c, float a, float b){
  vec3 q = P - c; float ca = cos(a), sa = sin(a);
  q.xz = vec2(q.x*ca + q.z*sa, -q.x*sa + q.z*ca);
  float cb = cos(b), sb = sin(b); q.yz = vec2(q.y*cb - q.z*sb, q.y*sb + q.z*cb);
  return c + q;
}
`;

  // Strokes. aFx: x who (a person, or -1), y where (0 outside, 1 in the room, 2 a flame, 3 a lit window seen from outside),
  // z which part moves (1 head, 2 the arm and what it holds, 3 the other arm, 4 the lamp, 5 a potato, 6 the clock's pendulum, 7 the pour), w how far down the limb (0 shoulder .. 1 hand)
  function paintMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec3 aNor; in vec4 aCol; in vec4 aSize; in vec4 aFx;
uniform mat4 modelViewMatrix, projectionMatrix; uniform mat4 uLampM;
uniform vec4 uHead[${NF}], uArm[${NF}], uArm2[${NF}]; uniform vec3 uNeck[${NF}];
uniform float uMeal, uPour, uPend; uniform vec3 uPivot;
${G_LIGHT}
${G_PLACE}
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
void main(){
  vec3 P = aPos, T = aTan, N = aNor; float seed = aCol.a, part = aFx.z, sz = 1.;
  int who = int(max(aFx.x, 0.) + .5);
  if (part > .5 && part < 1.5) { vec4 h = uHead[who]; P = yawAbout(P, uNeck[who], h.x, h.y); T = yawAbout(T + uNeck[who], uNeck[who], h.x, h.y) - uNeck[who]; N = yawAbout(N + uNeck[who], uNeck[who], h.x, h.y) - uNeck[who]; }
  else if (part > 1.5 && part < 2.5) P += uArm[who].xyz*aFx.w;
  else if (part > 2.5 && part < 3.5) P += uArm2[who].xyz*aFx.w;
  else if (part > 3.5 && part < 4.5) { P = (uLampM*vec4(P, 1.)).xyz; T = mat3(uLampM)*T; N = mat3(uLampM)*N; }
  else if (part > 4.5 && part < 5.5) sz = 1. - smoothstep(aSize.w - .02, aSize.w + .02, uMeal);       // eaten
  else if (part > 5.5 && part < 6.5) { vec3 q = P - uPivot; float c = cos(uPend), s = sin(uPend); q.xy = vec2(q.x*c - q.y*s, q.x*s + q.y*c); P = uPivot + q; }
  else if (part > 6.5 && part < 7.5) { P += uArm[who].xyz; sz = smoothstep(.15, .4, uPour); P.y -= (1. - sz)*.1; }
  vec3 c = aCol.rgb*lightAt(P, normalize(N), aFx.y);
  c = ink(c, seed);
  P = mirrorOf(P); T.x *= cos(uLitho*3.14159);
  vec4 mv = modelViewMatrix*vec4(P, 1.); float dist = -mv.z;
  mv.xyz += strokeOff(T, N, aSize.x*sz, aSize.y*sz, aSize.z, modelViewMatrix, dist);
  gl_Position = projectionMatrix*mv;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(aSize.x*.5 + .01, max(0., dist - .12)), 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  if (sz < .02) gl_Position = vec4(2., 2., 2., 1.);
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vCol = c; vCol2 = c*mix(.76, 1.22, step(.5, fract(seed*7.31))); vSeed = seed;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); if (o.a < .08) discard; }` }));
  }

  // the solid dark under the paint: lit the same way, so a gap reads as shadow
  function baseMat(where) {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 3, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `in vec3 position; in vec3 normal; in vec3 color; uniform mat4 modelViewMatrix, projectionMatrix;
${G_LIGHT}
out vec3 vC;
void main(){ vC = ink(color*lightAt(position, normalize(normal), ${where.toFixed(1)})*.8, .5); gl_Position = projectionMatrix*modelViewMatrix*vec4(mirrorOf(position), 1.); }`,
      fragmentShader: HEAD + 'in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }' }));
  }

  // ---- what floats in the light: steam off the potatoes and the coffee, the haze round the lamp
  function glowMat() {
    return shader({
      depthTest: true, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: U,
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec4 aRnd; in vec4 aKind;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform mat4 uLampM; uniform float uMeal, uPour;
${G_LIGHT}
out vec2 vP; out vec3 vC;
void main(){
  vec3 P = aPos; float k = aKind.x, I = 0., r = .05;
  if (k < .5) {
    // steam: rises, spreads, sways, and thins out; the dish steams less as it empties, the cups while they are being filled
    float t = fract(uTime*(.16 + .1*aRnd.x) + aRnd.y);
    P += vec3(sin(uTime*.9 + aRnd.z*20. + t*5.)*(.03 + .12*t), t*(.75 + .4*aRnd.w), cos(uTime*.7 + aRnd.w*20. + t*4.)*(.03 + .1*t));
    float amt = aKind.y < .5 ? 1. - smoothstep(.35, 1., uMeal) : .25 + .75*uPour;
    I = sin(3.14159*t)*(1. - t)*amt*.55; r = .05 + .22*t;
    vC = vec3(.95, .82, .6)*lightAt(P, vec3(0., 0., 1.), 1.)*I*(1. - uLitho);
  } else {
    // the lamp's own haze
    P = (uLampM*vec4(P, 1.)).xyz; r = aRnd.x;
    float dc = distance(P, cameraPosition);
    vC = vec3(1., .74, .38)*aRnd.y*uLampI*(1. + uFlick*.8)*smoothstep(.15, .9, dc)*(1. - uLitho*.9);
  }
  P = mirrorOf(P);
  vec4 mv = modelViewMatrix*vec4(P, 1.);
  mv.xy += aQuad*2.*r;
  gl_Position = projectionMatrix*mv;
  vP = aQuad*2.;
}`,
      fragmentShader: HEAD + `in vec2 vP; in vec3 vC; out vec4 o; void main(){ float r2 = dot(vP, vP); o = vec4(vC*max(0., exp(-r2*3.)- .05), 1.); }` });
  }

