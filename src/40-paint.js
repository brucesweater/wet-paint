// ---------------------------------------------------------------- paint for the things on the ground
// Every solid thing is a cloud of strokes. Each one knows where it sits and which way the brush moved;
// it always turns its face to the viewer, the way a mark on a canvas does, and never dries flat.
class StrokesBase {
  constructor(cap, rnd) {
    this.cap = cap; this.n = 0; this.rnd = rnd;
    this.pos = new Float32Array(cap * 3); this.tan = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 4); this.size = new Float32Array(cap * 4);
    this.fx = null;
  }
  add(x, y, z, tx, ty, tz, c, len, wid, sway, flow) {
    if (this.n >= this.cap) return -1;
    const i = this.n++, l = Math.hypot(tx, ty, tz) || 1;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.tan[i * 3] = tx / l; this.tan[i * 3 + 1] = ty / l; this.tan[i * 3 + 2] = tz / l;
    this.col[i * 4] = c[0]; this.col[i * 4 + 1] = c[1]; this.col[i * 4 + 2] = c[2]; this.col[i * 4 + 3] = this.rnd();
    this.size[i * 4] = len; this.size[i * 4 + 1] = wid; this.size[i * 4 + 2] = sway || 0; this.size[i * 4 + 3] = flow || 0;
    return i;
  }
  mesh(material) {
    const g = quadGeo(), n = this.n;
    g.setAttribute('aPos', inst(this.pos.slice(0, n * 3), 3));
    g.setAttribute('aTan', inst(this.tan.slice(0, n * 3), 3));
    g.setAttribute('aCol', inst(this.col.slice(0, n * 4), 4));
    g.setAttribute('aSize', inst(this.size.slice(0, n * 4), 4));
    if (this.fx) g.setAttribute('aFx', inst(new Float32Array(this.fx), 4));
    g.instanceCount = n;
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    // soft stroke edges without sorting: let the multisampler turn alpha into coverage
    m.onBeforeRender = r => { const gl = r.getContext(); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); };
    m.onAfterRender = r => { const gl = r.getContext(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); };
    return m;
  }
}

// What every stroke in one painting's world shares: its clock, its weather, the hour, and anything passing through.
// The grade is how the land's colours shift as that painting's hour is turned (dawn warms one, dusk cools another).
function landUniforms(gradeMul, gradeAdd) {
  return { uTime: { value: 0 }, uFlame: { value: 0 }, uGust: { value: 0 }, uDawn: { value: 0 }, uBell: { value: 1e4 }, uWake: { value: new THREE.Vector3(0, -9999, 0) },
    uShock: { value: new THREE.Vector4(0, 0, 0, -1) }, uGradeMul: { value: new THREE.Vector3(...gradeMul) }, uGradeAdd: { value: new THREE.Vector3(...gradeAdd) } };
}

function strokeMat(windows, LAND_U) {
  return shader({
    depthTest: true, depthWrite: true, side: THREE.DoubleSide,
    // colour replaces what is underneath; alpha keeps the larger value, so a layer of ground stays solid when it is filmed
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    defines: windows ? { WINDOWS: 1 } : {},
    uniforms: LAND_U,
    vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec3 aTan; in vec4 aCol; in vec4 aSize;
#ifdef WINDOWS
in vec4 aFx;
#endif
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uTime, uFlame, uGust, uDawn, uBell; uniform vec3 uWake, uGradeMul, uGradeAdd; uniform vec4 uShock;
out vec2 vUv; out vec3 vCol; out vec3 vCol2; out float vSeed;
${G_WIN}
void main(){
  vec3 P = aPos, T = aTan; float seed = aCol.a, env = 1., hit = 0.;
  if (uShock.w >= 0. && (aSize.z > 0. || aSize.w > 0. || aSize.z < -2.5)) {      // a wave going out through everything that grows or flows
    vec3 dv = P - uShock.xyz; float dist = length(dv.xz) + .001, front = uShock.w*(46. + dist*.5);
    float w = 5. + dist*.16, a = (dist - front)/w;
    hit = exp(-a*a)*exp(-uShock.w*.45)*smoothstep(0., 3., dist);
    float push = hit*(1.2 + dist*.035);
    P.xz += dv.xz/dist*push; P.y += push*.55;
  }
  if (aSize.z > 0.) {                       // trees lean with the wind
    float g = 1. + uGust*2.4;
    float ph = P.y*.17 + (P.x + P.z)*.021;
    P.x += (sin(uTime*.8 + ph)*.65 + sin(uTime*1.9 + ph*1.9 + seed*6.)*.35)*aSize.z*g;
    P.z += cos(uTime*.6 + ph*1.2)*aSize.z*.5*g;
  }
  if (aSize.w > 0.) {                       // and the cypress burns upward like a flame
    float life = fract(uFlame*.06 + seed*9.7);
    P += T*(life - .5)*aSize.w;
    env = sqrt(sin(3.14159*life));
  }
  vec4 mv = modelViewMatrix*vec4(P, 1.);
  vec3 tv = mat3(modelViewMatrix)*T;
  float tl = length(tv.xy); vec2 t2 = tl > 1e-3 ? tv.xy/tl : vec2(1., 0.);
  float len = aSize.x*mix(.5, 1., smoothstep(0., .75, tl))*env*(1. + hit*.5), wid = aSize.y*(.4 + .6*env)*(1. + hit*.5);
  vec3 off = vec3(t2*(aQuad.x*len) + vec2(-t2.y, t2.x)*(aQuad.y*wid), 0.);
  if (aSize.z < 0.) {
    // From far off a stroke faces you, like a mark on a canvas. Up close, on the ground or along a wall,
    // it lies in the surface it was painted on, so a lane looks like a lane when you are down in it.
    vec3 B = aSize.z < -1.5 && aSize.z > -2.5 ? vec3(0., 1., 0.) : normalize(cross(vec3(0., 1., 0.), T) + vec3(1e-4, 0., 0.));
    vec3 lying = mat3(modelViewMatrix)*(T*(aQuad.x*aSize.x) + B*(aQuad.y*aSize.y));
    off = mix(off, lying, smoothstep(36., 10., -mv.z));
  }
  mv.xyz += off;
  gl_Position = projectionMatrix*mv;
  // sit a little proud of whatever it is painted on
  vec4 nb = projectionMatrix*vec4(mv.xy, mv.z + min(aSize.x*.55 + .25, max(0., -mv.z - .75)), 1.);
  gl_Position.z = nb.z/nb.w*gl_Position.w;
  vUv = vec2(aQuad.x + .5, aQuad.y*2.);
  vec3 c = aCol.rgb;
#ifdef WINDOWS
  float lit = windowLit(aFx.x, aFx.y, aFx.z, uTime, uBell, smoothstep(38., 7., distance(aPos, uWake)));
  c = mix(vec3(.045, .07, .19), c, clamp(lit, 0., 1.))*(1. + max(lit - 1., 0.));
#else
  c = mix(c, c*uGradeMul + uGradeAdd, uDawn*.75);
  c += vec3(.55, .22, .06)*hit;
#endif
  vCol = c; vCol2 = c*mix(.7, 1.28, step(.5, fract(seed*7.31))); vSeed = seed;
}`,
    fragmentShader: HEAD + `
in vec2 vUv; in vec3 vCol; in vec3 vCol2; in float vSeed; out vec4 o;
${G_DAUB}
void main(){ o = daub(vUv, vCol, vCol2, vSeed); if (o.a < .08) discard; }` });
}

// Soft light: star haloes in the sky, lamps in the village.
function glowMat(depth, LAND_U) {
  return shader({
    depthTest: depth, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: LAND_U,
    vertexShader: HEAD + `
in vec2 aQuad; in vec3 aPos; in vec4 aGlow; in vec4 aFx;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uTime, uBell, uDawn; uniform vec3 uWake;
out vec2 vP; out vec3 vC;
${G_WIN}
void main(){
  vec4 mv = modelViewMatrix*vec4(aPos, 1.);
  mv.xy += aQuad*2.*aGlow.x;
  gl_Position = projectionMatrix*mv;
  vP = aQuad*2.;
  // a lamp's halo is for seeing from a distance; right beside it you see the window, not the haze
  float k = aFx.w > .5 ? windowLit(aFx.x, aFx.y, aFx.z, uTime, uBell, .6*smoothstep(38., 7., distance(aPos, uWake)))*(1. - .6*uDawn)*smoothstep(2., 26., -mv.z) : aFx.x;
  vC = aGlow.yzw*k;
}`,
    fragmentShader: HEAD + `
in vec2 vP; in vec3 vC; out vec4 o;
void main(){ float r2 = dot(vP, vP); o = vec4(vC*(max(0., exp(-r2*4.2) - .015) + .5*exp(-r2*22.)), 1.); }` });
}

// The dark ground the strokes are laid over, so gaps read as outline and never as holes.
function groundMat(LAND_U) {
  return shader({
    depthTest: true, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
    uniforms: LAND_U,
    vertexShader: HEAD + 'in vec3 position; in vec3 color; uniform mat4 modelViewMatrix, projectionMatrix; uniform float uDawn; uniform vec3 uGradeMul, uGradeAdd; out vec3 vC;\nvoid main(){ vC = mix(color, color*uGradeMul + uGradeAdd*.6, uDawn*.75); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: HEAD + 'in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }' });
}

// ---- two questions every painting asks about a visitor's sight line
const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _D = new THREE.Vector3();
// how close does it pass to an upright thing?
function nearSeg(o, d, a, b) {
  _A.copy(b).sub(a); _B.copy(o).sub(a);
  const bb = d.dot(_A), cc = _A.dot(_A), dd = d.dot(_B), ee = _A.dot(_B), den = cc - bb * bb;
  const t = clamp(den < 1e-6 ? ee / cc : (ee - bb * dd) / den, 0, 1);
  _D.copy(a).addScaledVector(_A, t);
  const s = Math.max(0, d.dot(_B.copy(_D).sub(o)));
  return _B.copy(o).addScaledVector(d, s).distanceTo(_D);
}
// does it come down on land before it reaches the sky?
function groundHit(o, d, landH, far) {
  for (let s = 4; s < (far || 1500); s *= 1.07) { const y = o.y + d.y * s; if (y > 400) return false; if (y < landH(o.x + d.x * s, o.z + d.z * s) + 1) return true; }
  return d.y < 0;
}
