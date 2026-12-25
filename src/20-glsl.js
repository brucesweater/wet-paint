// ---------------------------------------------------------------- shared shader text
const HEAD = 'precision highp float;\nprecision highp int;\nprecision highp sampler2D;\n';

// The sky lives on a dome. One texture row is one ring of elevation, from just below the horizon to the zenith.
const G_SKY = `
const float PHI0 = ${SKY.phi0.toFixed(6)};
const float PHIR = ${SKY.range.toFixed(6)};
const float PHIRD = ${(SKY.range / DEG).toFixed(4)};
const float TAU = 6.28318530718;
vec3 dirOf(vec2 uv){ float th = (uv.x - .5)*TAU, ph = PHI0 + uv.y*PHIR, c = cos(ph); return vec3(c*sin(th), sin(ph), -c*cos(th)); }
vec2 uvOf(vec3 d){ return vec2(atan(d.x, -d.z)/TAU + .5, (asin(clamp(d.y, -1., 1.)) - PHI0)/PHIR); }
`;

// A six-step colour ramp: the common currency of every palette here.
const G_RAMP = `
vec3 ramp6(float v, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, vec3 f){
  v = clamp(v, 0., 1.)*5.;
  return v < 1. ? mix(a, b, v) : v < 2. ? mix(b, c, v - 1.) : v < 3. ? mix(c, d, v - 2.) : v < 4. ? mix(d, e, v - 3.) : mix(e, f, v - 4.);
}
`;

// One loaded brush dragged across the canvas. s runs along the stroke (0..1), t across it (-1..1).
// Returns colour with a raking gallery light on the ridges of paint, and the stroke's ragged silhouette as alpha.
const G_DAUB = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float bristle(float s, float t, float seed){ return vn(vec2(t*3.4 + seed*37., s*1.2 + seed*11.))*.6 + vn(vec2(t*9.5 + seed*71., s*2.4 + seed*5.))*.4; }
float relief(float s, float t, float seed, float halfW){ float e = clamp((halfW - abs(t))*2.2, 0., 1.); return (.3 + .7*bristle(s, t, seed))*sqrt(e) + (1. - e)*e; }
vec4 daub(vec2 uv, vec3 col, vec3 col2, float seed){
  float s = uv.x, t = uv.y;
  float b1 = vn(vec2(t*3.4 + seed*37., s*1.2 + seed*11.));
  float b2 = vn(vec2(t*9.5 + seed*71., s*2.4 + seed*5.));
  float br = b1*.6 + b2*.4;
  float head = sqrt(clamp(s/.11, 0., 1.));
  float cut = .70 + .30*vn(vec2(t*4.5 + seed*19., seed*3.));
  float halfW = (.84 + .16*vn(vec2(s*2.6 + seed*13., seed*7.)))*head;
  float aa = fwidth(t)*1.3 + .002, as = fwidth(s)*1.5 + .002;
  float alpha = smoothstep(0., aa, halfW - abs(t))*(1. - smoothstep(cut - as, cut, s));
  float edge = clamp((halfW - abs(t))*2.2, 0., 1.);
  // slope of the paint surface, measured in the stroke's own frame so it stays smooth at any pixel size
  float h0 = (.3 + .7*br)*sqrt(edge) + (1. - edge)*edge;
  float ht = (relief(s, t + .07, seed, halfW) - h0)/.07, hs = (relief(s + .05, t, seed, halfW) - h0)/.05;
  vec2 g = (vec2(dFdx(s), dFdy(s))*hs + vec2(dFdx(t), dFdy(t))*ht)/(fwidth(t) + 1e-4);
  vec3 n = normalize(vec3(-g*.42, 1.));
  const vec3 L = vec3(-.410, .547, .730);
  float lit = clamp(dot(n, L) - L.z, -.45, .45);
  vec3 c = mix(col, col2, smoothstep(.5, .78, b2)*.6);
  c *= .9 + .2*b1;
  c *= 1. + lit*.95;
  c += vec3(1., .97, .9)*pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 28.)*.10;
  return vec4(c, alpha);
}
`;

// A lamp behind a window: it flickers, it answers the church bell as the sound reaches it, and it flares when the wind goes by.
const G_WIN = `
float windowLit(float base, float phase, float dist, float t, float bell, float wake){
  float fl = .84 + .16*sin(t*(1.3 + phase*2.1) + phase*40.)*sin(t*.37 + phase*11.);
  float wave = smoothstep(dist - 10., dist + 6., bell*46.)*(1. - smoothstep(24., 46., bell));
  return clamp(max(max(base, wave*1.15), wake*1.3)*fl, 0., 1.3);
}
`;

const V_FULL = HEAD + 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

function shader(o) {
  return new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false }, o));
}
function quadGeo() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('aQuad', new THREE.BufferAttribute(new Float32Array([-.5, -.5, .5, -.5, .5, .5, -.5, .5]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
const inst = (arr, n) => new THREE.InstancedBufferAttribute(arr, n);
