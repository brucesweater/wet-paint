  // ================================================================ paints
  // Every mark here is a brushstroke, and a few of them move: the twigs give in the breeze, the blossom opens with the
  // spring (and wherever you point), the petals fall, or fly round the tree when you shake it.
  const U = Object.assign(landUniforms([1, 1, 1], [0, 0, 0]), {
    uWind: { value: .3 }, uSpring: { value: .62 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uSwirl: { value: 0 }, uSwirlT: { value: 0 },
    uLookP: { value: new THREE.Vector3(0, -99, 0) }, uLookD: { value: new THREE.Vector3(0, 1, 0) }, uLookK: { value: 0 },
    uShake: { value: new THREE.Vector2(0, 99) }, uPop: { value: new THREE.Vector4(0, -99, 0, 99) }, uRes: { value: new THREE.Vector2(1, 1) }, uLineK: { value: 1 }
  });
  const a2c = m => { m.frustumCulled = false; m.onBeforeRender = r => { const gl = r.getContext(); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; m.onAfterRender = r => { const gl = r.getContext(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; return m; };
  const blendKeep = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };

  // how far a twig is pushed by the breeze, and by a shake of the tree; w is how far out on the tree it is
  const G_SWAY = `
uniform float uTime, uWind; uniform vec2 uShake;
vec3 sway(vec3 P, float w){
  float t = uTime;
  vec3 b = vec3(sin(t*1.1 + P.x*1.7 + P.y*.9)*.6 + sin(t*2.6 + P.z*3.1)*.3, sin(t*1.7 + P.x*2.3)*.25, cos(t*.9 + P.z*1.4 + P.y)*.5 + sin(t*2.9 + P.x*2.7)*.25)*(.008 + .05*uWind);
  b += vec3(.7, .15, .5)*sin(uShake.y*13. + P.y*3.)*exp(-uShake.y*2.4)*uShake.x*.07;
  return b*w;
}
`;
  // aSize: x length, y width, z 1 to lie in the surface aNor names (0 to face you), w how far out on the tree (it sways that much)
  // aFx: x kind (0 bark and twigs, 1 petal, 2 the heart of a blossom, 3 a bud, 4 a leaf, 5 grass and far things);
  // for the blossom: y when it opens in the spring, z when its petals fall, w where they fly when the tree is shaken
  function treeMat() {
    return shader(Object.assign({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U }, blendKeep, {
      vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec3 aNor; in vec4 aCol; in vec4 aSize; in vec4 aFx;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uSpring, uSwirl, uSwirlT, uLookK; uniform vec3 uTint, uLookP, uLookD, cameraPosition; uniform vec4 uPop;
${G_SWAY}
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
const vec3 TRUNK = vec3(${TRUNK.x.toFixed(3)}, 0., ${TRUNK.z.toFixed(3)});
void main(){
  int kind = int(aFx.x + .5);
  vec3 P = aPos + sway(aPos, aSize.w), T = aTan; float seed = aCol.a, len = aSize.x, wid = aSize.y, lie = aSize.z;
  vec3 c = aCol.rgb;
  if (kind >= 1 && kind <= 3) {
    // how open this blossom is: the spring brings it out; pointing at it brings it out early; a click opens it at once
    float open = smoothstep(aFx.y, aFx.y + .2, uSpring*1.22);
    vec3 q = aPos - uLookP; float s = dot(q, uLookD), dl = length(q - uLookD*s);
    open = max(open, uLookK*smoothstep(.16, .04, dl));
    float pop = 0.;
    if (uPop.w < 3.) { float dp = distance(aPos, uPop.xyz); open = max(open, smoothstep(.2, .08, dp)*smoothstep(0., .5, uPop.w)); pop = smoothstep(.2, .05, dp)*sin(min(uPop.w*7., 3.1416))*.35; }
    if (kind == 1) {
      vec3 N = aNor;
      P += normalize(T*(.3 + .7*open) + N*(.6*(1. - open)))*len*(.3 + .55*open);
      len *= (.45 + .55*open)*(1. + pop); wid *= (.4 + .6*open)*(1. + pop);
      c = mix(vec3(.93, .72, .74), c, open);
      // the petals let go once the blossom is over, and drift down to the grass
      float fall = clamp((smoothstep(.74, .98, uSpring) - aFx.z)*6., 0., 1.);
      if (fall > 0.) {
        vec3 g = vec3(P.x + (aFx.w - .5)*1.4 + .5, .03, P.z + (fract(aFx.w*7.3) - .5)*1.4);
        P = mix(P, g, fall) + vec3(sin(fall*11. + seed*30.), 0., cos(fall*9. + seed*20.))*.18*fall*(1. - fall)*4.;
        T = mix(T, vec3(1., 0., 0.), fall);
      }
      // shaken: most of them fly once round the tree and settle back
      if (uSwirl > 0. && aFx.w < .6) {
        float a = uSwirlT*(.9 + aFx.w*.8) + aFx.w*10.47, rad = .7 + 1.9*aFx.z;
        vec3 w = vec3(TRUNK.x + cos(a)*rad, 1.95 + aFx.w*2.2 + sin(uSwirlT*1.3 + aFx.z*9.)*.35, TRUNK.z + sin(a)*rad*.85);
        P = mix(P, w, uSwirl*smoothstep(0., .3, uSwirl + aFx.z*.1));
        vec3 dc = P - cameraPosition; float dcl = length(dc); if (dcl < .9) P = cameraPosition + dc/max(dcl, .01)*.9;
      }
    } else if (kind == 2) { len *= open*(1. + pop); wid *= open*(1. + pop); }
    else { len *= 1. - .9*open; wid *= 1. - .9*open; }
  } else if (kind == 4) { float lf = smoothstep(.8, 1., uSpring); len *= lf; wid *= lf; }
  c *= uTint;
  vec4 mv = modelViewMatrix*vec4(P, 1.);
  vec3 tv = mat3(modelViewMatrix)*T; float tl = length(tv.xy); vec2 t2 = tl > 1e-3 ? tv.xy/tl : vec2(1., 0.);
  vec3 off = vec3(t2*(aQuad.x*len*mix(.55, 1., smoothstep(0., .75, tl))) + vec2(-t2.y, t2.x)*(aQuad.y*wid), 0.);
  if (lie > .5) {
    // bark strokes lie in the branch's skin when you are near it
    vec3 B = normalize(cross(aNor, T) + vec3(1e-5, 0., 0.));
    vec3 lying = mat3(modelViewMatrix)*(T*(aQuad.x*len) + B*(aQuad.y*wid));
    off = mix(off, lying, smoothstep(len*60., len*20., -mv.z));
  }
  mv.xyz += off;
  gl_Position = projectionMatrix*mv;
  float lift = kind == 0 && lie > .5 ? .0015 + len*.05 : kind == 5 ? min(len*.4 + .05, max(0., -mv.z - .3)) : kind == 6 ? .001 : .004 + len*.15;
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(lift, max(0., -mv.z - .02)), 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vCol = c; vCol2 = c*mix(.8, 1.16, step(.5, fract(seed*7.31))); vSeed = seed;
}`,
      fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); if (o.a < .08) discard; }` }));
  }
  // the limbs: a dark skin under the bark strokes, and his outline round them, drawn from behind a hair larger
  function limbMats() {
    const vtx = hull => HEAD + `
in vec3 position; in vec3 normal; in float aSway;
uniform mat4 modelViewMatrix, projectionMatrix; uniform vec2 uRes; uniform float uLineK;
${G_SWAY}
out float vS;
void main(){
  vec3 P = position + sway(position, aSway);
  vec4 mv = modelViewMatrix*vec4(P, 1.), cp = projectionMatrix*mv;
  ${hull ? `vec3 nv = normalize(mat3(modelViewMatrix)*normal);
  vec4 c2 = projectionMatrix*vec4(mv.xyz + nv*(.01*max(.2, -mv.z)), 1.);
  vec2 d = (c2.xy/c2.w - cp.xy/cp.w)*uRes; float l = length(d); d = l > 1e-6 ? d/l : vec2(0.);
  cp.xy += d*(2.2 + 1.6*clamp(.6/max(-mv.z, .1), 0., 2.))*uLineK*2./uRes*cp.w;` : ''}
  gl_Position = cp; vS = aSway;
}`;
    const frag = col => HEAD + `in float vS; uniform vec3 uTint; out vec4 o; void main(){ o = vec4(${col}*uTint, 1.); }`;
    const base = shader({ depthTest: true, depthWrite: true, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, uniforms: U, vertexShader: vtx(false), fragmentShader: frag('vec3(.20, .26, .19)') });
    const line = shader({ depthTest: true, depthWrite: true, side: THREE.BackSide, uniforms: U, vertexShader: vtx(true), fragmentShader: frag('vec3(.07, .10, .12)') });
    return [base, line];
  }
  // the earth under the grass
  function earthMat() {
    return shader({ depthTest: true, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, uniforms: U,
      vertexShader: HEAD + 'in vec3 position; in vec3 color; uniform mat4 modelViewMatrix, projectionMatrix; uniform vec3 uTint; out vec3 vC;\nvoid main(){ vC = color*uTint; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: HEAD + 'in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }' });
  }
