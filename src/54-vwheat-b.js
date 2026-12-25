  // ================================================================ paints
  // The field is one restless thing: the wind comes over it in waves, and where a wave passes the wheat bows
  // and shows its paler side. Under the storm everything darkens; lightning lifts it for an instant.
  const U = Object.assign(landUniforms([1, 1, 1], [0, 0, 0]), {
    uWind: { value: .3 }, uWDir: { value: new THREE.Vector2(.78, .62).normalize() }, uFlash: { value: 0 }, uRing: { value: new THREE.Vector4(0, 0, 0, -1) }, uRain: { value: 0 }
  });
  const a2c = m => { m.frustumCulled = false; m.onBeforeRender = r => { const gl = r.getContext(); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; m.onAfterRender = r => { const gl = r.getContext(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; return m; };
  const blendKeep = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };

  const G_WIND = `
uniform float uTime, uWind, uFlash; uniform vec2 uWDir; uniform vec4 uRing;
// how far the head of a stalk is pushed over, in metres
vec3 windAt(vec3 P, float seed){
  float k = dot(P.xz, uWDir);
  float ph = k*.09 - uTime*(1.1 + 1.9*uWind);
  float w = sin(ph) + .6*sin(ph*1.7 + P.x*.03 - P.z*.05 + 1.3) + .35*sin(k*.31 - uTime*(2.4 + 2.*uWind) + P.x*.11);
  float g = smoothstep(-.3, 1.6, w);
  vec2 b = uWDir*(g*(.07 + .55*uWind) + .045*sin(uTime*2.1 + seed*31.)*(.4 + uWind));
  // the ring a click sends out through the wheat
  if (uRing.w >= 0.) { vec2 d = P.xz - uRing.xz; float r = length(d) + 1e-3, front = uRing.w*7.; b += d/r*exp(-(r - front)*(r - front)/5.)*exp(-uRing.w*.55)*.8; }
  return vec3(b.x, 0., b.y);
}
`;
  // aSize: x length, y width, z < 0 for a stroke laid along the ground, w how far it sways (0 the ground, 1 the ears of the wheat)
  function fieldMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec4 aCol; in vec4 aSize;
uniform mat4 modelViewMatrix, projectionMatrix;
${G_WIND}
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
void main(){
  vec3 P = aPos, T = aTan; float seed = aCol.a, sway = aSize.w;
  vec3 c = aCol.rgb;
  if (sway > 0.) {
    vec3 b = windAt(P, seed)*sway;
    P += b; P.y -= dot(b, b)*.2;
    T = normalize(T + b*.9);
    c = mix(c, c*vec3(1.06, 1.04, .88) + vec3(.08, .07, .03), clamp(length(b)*1.1, 0., .6));
  }
  c *= 1. - uWind*.24;
  c += uFlash*vec3(.34, .35, .42)*(.35 + .65*sway);
  vec4 mv = modelViewMatrix*vec4(P, 1.);
  vec3 tv = mat3(modelViewMatrix)*T; float tl = length(tv.xy); vec2 t2 = tl > 1e-3 ? tv.xy/tl : vec2(1., 0.);
  float len = aSize.x*mix(.55, 1., smoothstep(0., .75, tl));
  vec3 off = vec3(t2*(aQuad.x*len) + vec2(-t2.y, t2.x)*(aQuad.y*aSize.y), 0.);
  float lift = min(aSize.x*.45 + .06, max(0., -mv.z - .35));
  if (aSize.z < 0.) {
    // laid along a path: from far off it faces you like a mark on canvas, close by it lies in the ground
    vec3 B = normalize(cross(vec3(0., 1., 0.), T) + vec3(1e-4, 0., 0.));
    vec3 lying = mat3(modelViewMatrix)*(T*(aQuad.x*aSize.x) + B*(aQuad.y*aSize.y));
    float k = smoothstep(16., 5., -mv.z);
    off = mix(off, lying, k); lift = mix(lift, .015 + aSize.x*.05, k);
  }
  mv.xyz += off;
  gl_Position = projectionMatrix*mv;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + lift, 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vCol = c; vCol2 = c*mix(.74, 1.24, step(.5, fract(seed*7.31))); vSeed = seed;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); if (o.a < .08) discard; }` }));
  }
  // the dark earth under the strokes, so a gap reads as shadow and never as a hole
  function earthMat() {
    return shader({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, uniforms: U,
      vertexShader: HEAD + 'in vec3 position; in vec3 color; uniform mat4 modelViewMatrix, projectionMatrix; uniform float uWind, uFlash; out vec3 vC;\nvoid main(){ vC = color*(1. - uWind*.24) + uFlash*vec3(.2, .2, .24); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: HEAD + 'in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }' });
  }
  // a crow: two strokes of near-black for the wings, an M that beats. aC = where and its wingbeat, aD = which way and how big
  function crowMat() {
    return shader({ depthTest: true, depthWrite: true, transparent: false, uniforms: U,
      vertexShader: HEAD + `
in vec2 aQuad; in vec4 aC; in vec4 aD;
uniform mat4 modelViewMatrix, projectionMatrix; uniform float uTime;
out vec2 vP; out float vFlap; out float vSeed;
void main(){
  vec4 mv = modelViewMatrix*vec4(aC.xyz, 1.);
  vec3 hv = mat3(modelViewMatrix)*aD.xyz; float hl = length(hv); hv = hl > 1e-4 ? hv/hl : vec3(0., 0., -1.);
  // seen from the side its wings are foreshortened; it banks into its turns
  float span = mix(.42, 1., 1. - abs(hv.x)), bank = clamp(hv.x*hv.y*-1.5, -.45, .45);
  vec2 q = aQuad*2.;
  vec2 o2 = vec2(q.x*span, q.y*.5)*aD.w;
  float cb = cos(bank), sb = sin(bank);
  mv.xy += vec2(cb*o2.x - sb*o2.y, sb*o2.x + cb*o2.y);
  gl_Position = projectionMatrix*mv;
  vP = q; vFlap = sin(uTime*(8.5 + 2.*fract(aC.w*7.)) + aC.w*6.2832); vSeed = aC.w;
}`,
      fragmentShader: HEAD + `
in vec2 vP; in float vFlap; in float vSeed; out vec4 o;
${G_DAUB}
void main(){
  float ax = abs(vP.x), y = vP.y;
  // up to the wrist, then down to the tip; the beat swings the tips
  float yc = .62*sin(3.1416*min(ax*1.08, 1.))*(.8 - .25*vFlap) + (vFlap*.55 - .25)*ax*ax;
  float th = mix(.24, .05, smoothstep(0., 1., ax)) + .05*vn(vec2(vP.x*6. + vSeed*17., vSeed*3.));
  float d = abs(y - yc) - th;
  d = min(d, length(vec2(vP.x*1.6, y + .05)) - .2);
  float aa = fwidth(d)*1.2 + .01;
  float a = 1. - smoothstep(-aa, aa, d);
  if (a < .3) discard;
  o = vec4(mix(vec3(.02, .025, .05), vec3(.07, .08, .14), vn(vP*4. + vSeed*9.)), 1.);
}` });
  }
  // rain: short slanted strokes falling round you
  function rainMat() {
    return shader({ depthTest: true, depthWrite: false, transparent: true, uniforms: U,
      vertexShader: HEAD + `
in vec2 aQuad; in vec4 aRnd;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uTime, uWind, uRain; uniform vec2 uWDir;
out vec2 vUv; out float vA;
void main(){
  float fall = fract(uTime*(.55 + .25*aRnd.w) + aRnd.y);
  vec3 c = cameraPosition, P = vec3(c.x + (aRnd.x - .5)*44., c.y + 16. - fall*22., c.z + (aRnd.z - .5)*44.);
  P.xz = c.xz + mod(P.xz - c.xz + vec2(uTime*3., 0.)*uWDir.x + 22., 44.) - 22.;
  vec3 V = normalize(vec3(uWDir.x*.35*(1. + uWind), -1., uWDir.y*.35*(1. + uWind)));
  vec4 mv = modelViewMatrix*vec4(P, 1.);
  vec3 tv = mat3(modelViewMatrix)*V; vec2 t2 = length(tv.xy) > 1e-3 ? normalize(tv.xy) : vec2(0., -1.);
  float len = .7 + .5*aRnd.w, wid = .022 + .014*aRnd.y;
  mv.xy += t2*aQuad.x*len + vec2(-t2.y, t2.x)*aQuad.y*wid;
  gl_Position = projectionMatrix*mv;
  vUv = aQuad + .5; vA = uRain*(.5 + .4*aRnd.w)*smoothstep(1.2, 4., -mv.z);
}`,
      fragmentShader: HEAD + `in vec2 vUv; in float vA; out vec4 o; void main(){ float e = smoothstep(0., .3, vUv.x)*smoothstep(1., .6, vUv.x)*smoothstep(.5, .2, abs(vUv.y - .5)); o = vec4(vec3(.62, .68, .78), vA*e); }`,
      blending: THREE.NormalBlending });
  }
