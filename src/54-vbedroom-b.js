  // ================================================================ paints
  // Two ideas run through every stroke. His: flat tints, no shadows, the colour doing all the work.
  // And time's: the red in his violets and lilacs and in the floor has faded, so the walls we see today are blue.
  const NP = 8;
  const U = Object.assign(landUniforms([1, 1, 1], [0, 0, 0]), {
    uTime: { value: 0 }, uFade: { value: 0 }, uOpen: { value: 0 }, uLie: { value: 0 }, uBedY: { value: 0 },
    uPivA: { value: new Float32Array(NP * 4) }, uAxis: { value: new Float32Array(NP * 3) },
    uWin: { value: new THREE.Vector4(WIN.x0, WIN.x1, WIN.y0, WIN.y1) }, uSun: { value: SUN.clone() }
  });
  const blendKeep = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
  const a2c = m => { m.frustumCulled = false; m.onBeforeRender = r => { const gl = r.getContext(); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; m.onAfterRender = r => { const gl = r.getContext(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; return m; };

  const G_ROOM = `
uniform float uTime, uFade, uOpen, uLie;
uniform vec4 uWin; uniform vec3 uSun;
const float ZB = ${ZB.toFixed(4)};
// what the colours were before the red faded out of them
vec3 asPainted(vec3 c, float kind){
  if (kind > .5 && kind < 2.5) return clamp(c + vec3(.12, -.07, .01), 0., 1.);        // walls and doors: blue back to violet and lilac
  if (kind > 2.5 && kind < 3.5) return clamp(c*vec3(1.08, .86, .78) + vec3(.04, 0., 0.), 0., 1.);    // the floor: redder tiles
  if (kind > 3.5 && kind < 4.5) return clamp(c*vec3(1.08, .8, .8), 0., 1.);            // the blanket, scarlet again
  return c;
}
// is this point in the sun that comes through the open window?
float sunlit(vec3 P){
  if (uSun.z > -.01) return 0.;
  float t = (ZB - P.z)/uSun.z; vec3 Q = P + uSun*t;
  float e = .03 + t*.012;
  return smoothstep(uWin.x - e, uWin.x + e, Q.x)*(1. - smoothstep(uWin.y - e, uWin.y + e, Q.x))*smoothstep(uWin.z - e, uWin.z + e, Q.y)*(1. - smoothstep(uWin.w - e, uWin.w + e, Q.y));
}
// his light: none at all, everything its own flat colour. The sun's, if you open the shutters: shading and a bright patch.
vec3 lit(vec3 c, vec3 P, vec3 N, float kind){
  if (kind > 8.5) return c*(.72 + .45*max(dot(N, uSun), 0.));                         // outside, in the morning
  float flatK = .95 + .05*N.y;
  float sun = sunlit(P)*max(dot(N, uSun), 0.)*smoothstep(.3, 1., uOpen);
  float real = .5 + .12*(N.y*.5 + .5) + .1*max(dot(N, normalize(vec3(-.2, .3, -1.))), 0.) + 2.*sun;
  vec3 o = c*mix(flatK, real, uOpen);
  o += vec3(1., .88, .62)*sun*.22;
  return o*(1. - uLie*.25);
}
`;
  const G_MOVE = `
uniform vec4 uPivA[${NP}]; uniform vec3 uAxis[${NP}]; uniform float uBedY;
vec3 rotAbout(vec3 P, vec3 c, vec3 k, float a){ vec3 q = P - c; float ca = cos(a), sa = sin(a); return c + q*ca + cross(k, q)*sa + k*dot(k, q)*(1. - ca); }
`;
  const G_PLACE = `
vec3 strokeOff(vec3 T, vec3 N, float len, float wid, float lie, mat4 mv4, float dist){
  vec3 tv = mat3(mv4)*T; float tl = length(tv.xy); vec2 t2 = tl > 1e-3 ? tv.xy/tl : vec2(1., 0.);
  vec3 off = vec3(t2*(aQuad.x*len*mix(.55, 1., smoothstep(0., .75, tl))) + vec2(-t2.y, t2.x)*(aQuad.y*wid), 0.);
  if (lie > 0.) { vec3 B = normalize(cross(N, T) + vec3(1e-5, 0., 0.)); vec3 lying = mat3(mv4)*(T*(aQuad.x*len) + B*(aQuad.y*wid)); off = mix(off, lying, smoothstep(len*90.*lie, len*30.*lie, dist)); }
  return off;
}
`;
  // aFx: x colour kind (1 wall, 2 door, 3 floor, 4 blanket, 9 outside), z which part moves (1-8, see the pivots), w unused
  function paintMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec3 aNor; in vec4 aCol; in vec4 aSize; in vec4 aFx;
uniform mat4 modelViewMatrix, projectionMatrix;
${G_ROOM}
${G_MOVE}
${G_PLACE}
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
void main(){
  vec3 P = aPos, T = aTan, N = aNor; float seed = aCol.a;
  int part = int(aFx.z + .5);
  if (part == 7) P.y += uBedY*(.4 + .6*clamp(aPos.y/.6, 0., 1.));
  else if (part > 0) { vec4 pv = uPivA[part - 1]; vec3 k = uAxis[part - 1]; P = rotAbout(P, pv.xyz, k, pv.w); T = rotAbout(T + pv.xyz, pv.xyz, k, pv.w) - pv.xyz; N = rotAbout(N + pv.xyz, pv.xyz, k, pv.w) - pv.xyz; }
  vec3 c = mix(aCol.rgb, asPainted(aCol.rgb, aFx.x), uFade);
  c = lit(c, P, normalize(N), aFx.x);
  vec4 mv = modelViewMatrix*vec4(P, 1.); float dist = -mv.z;
  mv.xyz += strokeOff(T, N, aSize.x, aSize.y, aSize.z, modelViewMatrix, dist);
  gl_Position = projectionMatrix*mv;
  // strokes lying in a wall or a floor need only a hair of lift; things standing in the room get more
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(aSize.z > .5 ? .003 + aSize.x*.04 : aSize.x*.5 + .01, max(0., dist - .12)), 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vCol = c; vCol2 = c*mix(.84, 1.14, step(.5, fract(seed*7.31))); vSeed = seed;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); if (o.a < .08) discard; }` }));
  }
  function baseMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 3, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `in vec3 position; in vec3 normal; in vec4 color; uniform mat4 modelViewMatrix, projectionMatrix;
${G_ROOM}
${G_MOVE}
out vec3 vC;
void main(){
  vec3 P = position; int part = int(color.a + .5);
  if (part == 7) P.y += uBedY*(.4 + .6*clamp(position.y/.6, 0., 1.));
  else if (part > 0) { vec4 pv = uPivA[part - 1]; P = rotAbout(P, pv.xyz, uAxis[part - 1], pv.w); }
  vC = lit(color.rgb, P, normalize(normal), 0.)*.92; gl_Position = projectionMatrix*modelViewMatrix*vec4(P, 1.); }`,
      fragmentShader: HEAD + 'in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }' }));
  }
  // dust turning in the sunbeam, once there is one
  function moteMat() {
    return shader({
      depthTest: true, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: U,
      vertexShader: HEAD + `
in vec2 aQuad; in vec4 aRnd;
uniform mat4 modelViewMatrix, projectionMatrix;
${G_ROOM}
out vec2 vP; out float vI;
void main(){
  // a point somewhere along the beam from the window, drifting slowly
  float t = aRnd.x*4.2 + .05;
  vec3 W = vec3(mix(uWin.x, uWin.y, aRnd.y), mix(uWin.z, uWin.w, aRnd.z), ZB);
  vec3 P = W - uSun*t + vec3(sin(uTime*.2 + aRnd.w*40.)*.12, sin(uTime*.13 + aRnd.y*30.)*.1, cos(uTime*.17 + aRnd.z*30.)*.12);
  vec4 mv = modelViewMatrix*vec4(P, 1.);
  mv.xy += aQuad*2.*(.006 + .006*aRnd.w);
  gl_Position = projectionMatrix*mv;
  vP = aQuad*2.; vI = smoothstep(.5, 1., uOpen)*sunlit(P)*(.5 + .5*sin(uTime*1.3 + aRnd.w*50.));
}`,
      fragmentShader: HEAD + `in vec2 vP; in float vI; out vec4 o; void main(){ float r2 = dot(vP, vP); o = vec4(vec3(1., .94, .8)*vI*.55*max(0., exp(-r2*3.) - .05), 1.); }` });
  }

