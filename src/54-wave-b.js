  // ================================================================ the inks, the paper and the blocks
  // A print is made in layers: the key block (every line) first, then one block per colour, light to dark.
  // Here every surface is shaded the same way: no light, no shadow, only which block's ink lies on it,
  // and how that ink sat on the paper (the wood grain of the block, the mottle the baren leaves, the fibres of the washi).
  const NA = 512;     // claw anchors: one row of four texels each
  const U = {
    uTime: { value: 0 }, uPaper: { value: new THREE.Vector4(0, 0, 600, PAINT.aspect) }, uRes: { value: new THREE.Vector2(1, 1) }, uLineW: { value: 1.5 },
    uAge: { value: 0 }, uRegN: { value: new THREE.Vector2() }, uPullOn: { value: 0 }, uPull: { value: [1, 1, 1, 1, 1, 1, 1, 1] },
    uSnap: { value: 0 }, uReach: { value: new THREE.Vector4(0, -999, 0, 0) }, uRed: { value: 0 }, uWaveW: { value: .5 },
    uCloud: { value: new THREE.Vector2() }, uStir: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
    tAnch: { value: null }, uBoatM: { value: [0, 1, 2].map(() => new THREE.Matrix4()) }, uRow: { value: new THREE.Vector3() },
    uCart: { value: 1 }, tCart: { value: null }, uBurst: { value: new THREE.Vector4(0, -999, 0, -1) }
  };

  const G_HASH = `
float hh(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), f.x), f.y); }
`;
  // the inks, as they look rubbed onto fresh paper
  const G_INKS = `
const vec3 PAPER = vec3(.945, .918, .842);
const vec3 KEY = vec3(.115, .165, .30);
const vec3 BUFF = vec3(.875, .805, .66);
const vec3 GREY = vec3(.45, .445, .44);
const vec3 PINK = vec3(.905, .735, .625);
const vec3 STRAW = vec3(.80, .685, .47);
const vec3 PALE = vec3(.70, .80, .84);
const vec3 MID = vec3(.30, .455, .64);
const vec3 DEEP = vec3(.10, .175, .365);
`;
  // Everything about the sheet itself is measured on the sheet: in print heights from its lower-left corner,
  // so the paper and the grain stay put on the print while the sea moves behind them.
  const G_PRINT = G_INKS + `
uniform vec4 uPaper; uniform vec2 uRes; uniform float uAge, uPullOn; uniform float uPull[8];
vec2 sheet(){ return (gl_FragCoord.xy - uPaper.xy)/uPaper.z; }
// washi: kozo fibres every which way, a little cloud in the pulp; it yellows and foxes with the years
vec3 washi(vec2 q){
  vec2 a = mat2(.8, .6, -.6, .8)*q, b = mat2(.34, -.94, .94, .34)*q;
  float fib = max(smoothstep(.8, .98, nn(a*vec2(38., 820.))), smoothstep(.8, .98, nn(b*vec2(34., 760.))));
  float cl = nn(q*6.) - .5 + (nn(q*21.) - .5)*.5;
  vec3 c = PAPER*(1. + .04*cl + .012*fib);
  c = mix(c, c*vec3(.95, .87, .72), uAge*(.7 + .5*nn(q*3. + 4.)));
  float fox = smoothstep(.9, .99, nn(q*48. + 7.))*smoothstep(.45, .85, nn(q*4. + 1.));
  return mix(c, vec3(.74, .6, .44), fox*uAge*.45);
}
// has the printer rubbed this block onto this part of the sheet yet? He works the baren across from the right.
float pulled(float b, vec2 q){
  if (uPullOn < .5) return 1.;
  float p = uPull[int(b + .5)];
  float tau = .6*(1. - clamp(q.x/uPaper.w, 0., 1.)) + .3*nn(q*7. + b*13.1) + .1*nn(q*26. + b*3.);
  return smoothstep(tau - .05, tau + .015, p*1.07);
}
// one block's ink: never quite even. The cherry's grain runs across the block, the baren leaves a mottle,
// and a worn block prints thinner and blotchier.
vec3 lay(vec3 under, vec3 ink, float k, float b){
  vec2 q = sheet();
  float grain = nn(vec2(q.x*2.6 + b*4.7, q.y*140. + b*9.))*.6 + nn(vec2(q.x*8. + b, q.y*380.))*.4;
  float mott = nn(q*90. + b*31.);
  float d = 1. - (.08 + .07*uAge)*grain - (.05 + .12*uAge)*mott*mott;
  d *= pulled(b, q);
  return under*mix(vec3(1.), ink/PAPER, clamp(k*d, 0., 1.));
}
vec3 paperHere(){ return washi(sheet()); }
// the blues of the sea: 0 bare paper (foam), 1 pale, 2 middle, 3 Prussian
vec3 water(float z){
  vec3 c = paperHere();
  if (z > .5 && z < 1.5) c = lay(c, PALE, 1. - .2*uAge, 4.);
  else if (z > 1.5 && z < 2.5) c = lay(c, MID, 1. - .1*uAge, 5.);
  else if (z > 2.5) c = lay(c, DEEP, 1., 6.);
  return c;
}
vec3 keyLine(vec3 c, float cov){ return mix(c, lay(c, KEY, 1., 0.), cov); }
// a carved line wherever f passes a whole number, about w pixels wide
float carved(float f, float w){ float d = abs(fract(f + .5) - .5)/max(fwidth(f), 1e-4); return 1. - smoothstep(w*.5 - .6, w*.5 + .6, d); }
`;
  // the outline: the key block. Every solid is drawn once more from behind, a hair larger, in the key's ink.
  const G_HULL_V = `
uniform float uLineW; uniform vec2 uRegN;
vec4 hullPos(vec3 P, vec3 N, float lw){
  vec4 mv = viewMatrix*vec4(P, 1.), cp = projectionMatrix*mv;
  vec3 nv = normalize(mat3(viewMatrix)*N);
  vec4 c2 = projectionMatrix*vec4(mv.xyz + nv*(.01*max(1., -mv.z)), 1.);
  vec2 d = (c2.xy/c2.w - cp.xy/cp.w)*uRes; float l = length(d);
  d = l > 1e-6 ? d/l : vec2(0.);
  float w = uLineW*lw*(.78 + .44*nn(P.xz*.37 + P.y*.21));
  cp.xy += (d*w*2./uRes + uRegN)*cp.w;
  return cp;
}
`;
  const F_HULL = HEAD + `
out vec4 o;
${G_HASH}
${G_PRINT}
void main(){
  vec2 q = sheet();
  // as a block wears, its finest ridges crumble and the line breaks
  if (nn(q*vec2(70., 70.)) < uAge*.5 - .12) discard;
  if (uPullOn > .5 && pulled(0., q) < .5) discard;
  o = vec4(lay(washi(q), KEY, 1., 0.), 1.);
}`;
  // a solid with an outline: its colour pass, and the same vertices again from behind for the line
  function pair(attrs, uniforms, body, frag, lw, opt) {
    opt = opt || {};
    const vtx = hull => HEAD + `
${attrs}
uniform mat4 viewMatrix, projectionMatrix; uniform vec2 uRes; uniform float uTime;
${uniforms}
${G_HASH}
${G_HULL_V}
out vec3 vP; out vec3 vN;
${opt.vary || ''}
${opt.lib || ''}
void main(){
  vec3 P, N; float lw = ${lw.toFixed(3)};
  ${body}
  vP = P; vN = N;
  ${hull ? 'gl_Position = hullPos(P, N, lw);' : 'gl_Position = projectionMatrix*viewMatrix*vec4(P, 1.);'}
}`;
    const colour = shader({ depthTest: true, depthWrite: true, side: opt.side === undefined ? THREE.DoubleSide : opt.side, uniforms: U,
      vertexShader: vtx(false),
      fragmentShader: HEAD + `
in vec3 vP; in vec3 vN; out vec4 o;
${(opt.vary || '').replace(/\bout\b/g, 'in')}
uniform float uTime;
${uniforms}
${G_HASH}
${G_PRINT}
${opt.flib || ''}
void main(){ ${frag} }` });
    const line = shader({ depthTest: true, depthWrite: true, side: THREE.BackSide, uniforms: U, vertexShader: vtx(true), fragmentShader: F_HULL.replace('out vec4 o;', 'out vec4 o;\n' + (opt.vary || '').replace(/\bout\b/g, 'in')) });
    return [colour, line];
  }

  // ---- the sea's shape, the twin of seaH() in JS
  const rv = r => `vec4(${r.A[0].toFixed(2)}, ${r.A[1].toFixed(2)}, ${r.B[0].toFixed(2)}, ${r.B[1].toFixed(2)}), vec4(${r.h0.toFixed(2)}, ${r.h1.toFixed(2)}, ${r.wF.toFixed(2)}, ${r.wB.toFixed(2)}), ${r.pw.toFixed(2)}`;
  const G_SEA = `
vec3 ridge(vec2 p, vec4 R, vec4 Rh, float pw){
  vec2 A = R.xy, ab = R.zw - R.xy; float a = clamp(dot(p - A, ab)/dot(ab, ab), 0., 1.);
  vec2 n = normalize(vec2(ab.y, -ab.x)); float d = dot(p - A - ab*a, n), w = d < 0. ? Rh.z : Rh.w, k = max(0., 1. - abs(d)/w);
  float h = mix(Rh.x, Rh.y, a)*pow(k, pw)*smoothstep(0., .2, a)*(1. - smoothstep(.8, 1., a))*(1. + .05*sin(uTime*.45 + a*3.));
  return vec3(h, a, d/w);
}
vec3 ridge0(vec2 p){ return ridge(p, ${rv(RIDGES[0])}); }
vec3 ridge1(vec2 p){ return ridge(p, ${rv(RIDGES[1])}); }
const vec4 LIT = vec4(${LITTLE.x.toFixed(2)}, ${LITTLE.z.toFixed(2)}, ${LITTLE.h.toFixed(2)}, ${LITTLE.R.toFixed(2)});
float little(vec2 p){ float r = length(p - LIT.xy)/LIT.w; return r >= 1. ? 0. : LIT.z*pow(1. - r, 1.8)*(1. + .06*sin(uTime*.7)); }
float chop(vec2 p){ float far = 1. - smoothstep(80., 260., length(p)); return far*(.32*sin(.23*p.x + .11*p.y + uTime*.8) + .22*sin(-.15*p.x + .29*p.y + uTime*1.1) + .1*sin(.47*p.x - .31*p.y + uTime*1.7)); }
float seaH(vec2 p){ return -.7 + chop(p) + ridge0(p).x + ridge1(p).x + little(p); }
`;

  // ---- the materials
  // the sea: its shape is worked out on the card, so it can run; its blues are bands, as he cut them
  const seaMats = () => pair('in vec3 position;', 'uniform vec3 cameraPosition;', `
  vec2 p = position.xz;
  float e = .12 + length(p - cameraPosition.xz)*.006;
  P = vec3(p.x, seaH(p), p.y);
  N = normalize(vec3(seaH(p - vec2(e, 0.)) - seaH(p + vec2(e, 0.)), 2.*e, seaH(p - vec2(0., e)) - seaH(p + vec2(0., e))));
  lw *= 1. - smoothstep(110., 220., length(p - cameraPosition.xz));`, `
  vec2 p = vP.xz; float dist = length(p - cameraPosition.xz), zone = 3.;
  vec3 r0 = ridge0(p), r1 = ridge1(p); float li = little(p);
  if (dist > 420.) zone = 3.;
  else if (li > .3 && li > r0.x && li > r1.x) {
    // the little wave: a cap of foam, like the snow on Fuji behind it, and deep blue below
    float r = length(p - LIT.xy)/LIT.w, ang = atan(p.y - LIT.y, p.x - LIT.x);
    float cap = .33 + .06*sin(ang*7.) + .04*sin(ang*13. + 1.);
    zone = r < cap ? 0. : r < cap + .08 ? 1. : fract(ang*2.6 + r*1.5) < .24 ? 2. : 3.;
  } else {
    vec3 R = r0.x > r1.x ? r0 : r1;
    if (max(r0.x, r1.x) > .4) {
      float d = R.z, a = R.y, rag = .045*sin(a*96.) + .03*sin(a*231. + 1.);
      if (d > -.1 + rag && d < .07) zone = 0.;
      else if (d < 0.) {
        // bands down the face, parallel to the crest, each tapering to a point
        float band = fract((-d - .1)*5.5 + .4*sin(a*31. - d*3.));
        zone = band < .5 ? 3. : band < .6 ? 0. : band < .88 ? 2. : 1.;
      } else zone = d < .32 ? 1. : 2.;
    } else {
      // open water: long swells of Prussian and middle blue, streaked paler
      float band = fract(p.x*.11 + p.y*.045 + sin(p.y*.08 + p.x*.03)*1.3);
      zone = band < .6 ? 3. : band < .68 ? 1. : 2.;
    }
  }
  o = vec4(water(zone), 1.);`, .9, { lib: G_SEA, flib: G_SEA, side: THREE.FrontSide });

  // the great wave itself: its back bare paper, the lip all foam, the hollow Prussian blue in ribbons, cut through with spray
  const waveMats = () => pair('in vec3 position; in vec3 normal; in vec4 aInfo;', '', `
  P = position; N = normal; vI = aInfo;`, `
  float u = vI.x, c = vI.y, hf = vP.y/max(vI.w, 1.), zone;
  float edge = .55 + .05*sin(c*1.7) + .04*sin(c*4.3 + 1.), lip = ${(U_TIP + .02).toFixed(4)} + .015*sin(c*3.1);
  if (u < ${(U_CREST - .015).toFixed(4)} && hf > edge) zone = 0.;
  else if (u < ${(U_CREST - .015).toFixed(4)} && hf > edge - .08) zone = 1.;
  else if (u >= ${(U_CREST - .015).toFixed(4)} && u < ${(U_CREST + .06).toFixed(4)} + .015*sin(c*2.9)) zone = 0.;
  else if (u >= ${(U_CREST - .015).toFixed(4)} && u < ${(U_CREST + .085).toFixed(4)} + .015*sin(c*2.9 + 1.)) zone = 1.;
  else if (u > .93) zone = u > .965 ? 0. : 1.;
  else {
    float f = c*.62 + .5*sin(u*7. + c*.21), band = fract(f);
    zone = band < .2 ? 2. : 3.;
    // spray: small holes cut in the block, thickest under the claws
    vec2 g = vec2(c*1.3 + u*9., u*120.)/.9, id = floor(g), fr = fract(g) - .5, off = vec2(hh(id), hh(id + 7.1)) - .5;
    float rr = .07 + .13*hh(id + 3.3)*hh(id + 5.9);
    float a = atan(fr.y - off.y*.55, fr.x - off.x*.55), wob = 1. + .25*sin(a*3. + hh(id)*9.);
    if (hh(id + 11.) < .25 + .45*smoothstep(lip + .22, lip, u) && length(fr - off*.55) < rr*wob) zone = 0.;
  }
  o = vec4(water(zone), 1.);`, 1.15, { vary: 'out vec4 vI;' });

  // the claws: fingers of foam, each one curling, each sprouting smaller fingers. Paper, with pale blue in their hollows.
  const clawMats = () => pair('in vec3 aLoc; in vec3 aLN; in vec4 aInfo;', 'uniform highp sampler2D tAnch; uniform float uSnap; uniform vec4 uReach;', `
  int ai = int(aInfo.x + .5);
  vec4 A = texelFetch(tAnch, ivec2(ai, 0), 0), F = texelFetch(tAnch, ivec2(ai, 1), 0), K = texelFetch(tAnch, ivec2(ai, 2), 0), S = texelFetch(tAnch, ivec2(ai, 3), 0);
  float t = aInfo.y;
  // each finger curls a little tighter and lets go; clicked, they all snap shut
  float ang = t*(F.w*sin(uTime*1.25 + aInfo.w) + uSnap*.6), ca = cos(ang), sa = sin(ang);
  vec3 q = vec3(ca*aLoc.x - sa*aLoc.y, sa*aLoc.x + ca*aLoc.y, aLoc.z), qn = vec3(ca*aLN.x - sa*aLN.y, sa*aLN.x + ca*aLN.y, aLN.z);
  P = A.xyz + (F.xyz*q.x + K.xyz*q.y + S.xyz*q.z)*A.w;
  N = normalize(F.xyz*qn.x + K.xyz*qn.y + S.xyz*qn.z);
  // and they reach for whatever you point at
  vec3 toR = uReach.xyz - P; float dr = length(toR);
  P += toR/max(dr, .001)*uReach.w*t*t*smoothstep(9., 2., dr)*min(dr*.5, 1.4);
  vK = vec2(t, aInfo.z + (qn.y > .35 ? 1. : 0.));`, `
  o = vec4(water(vK.y > .5 ? 1. : 0.), 1.);`, 1.0, { vary: 'out vec2 vK;' });

  // the boats: pink hulls, straw mats lined along their length, the rowers' indigo backs and grey heads
  const boatMats = () => pair('in vec3 position; in vec3 normal; in vec4 aB; in vec3 aPiv;', 'uniform mat4 uBoatM[3]; uniform vec3 uRow;', `
  int b = int(aB.x + .5); float kind = aB.y;
  vec3 lp = position, ln = normal;
  if (kind > 1.5) {
    // the rowers pull together: bodies rock about their seats, the oars sweep about the gunwale
    float s = sin(uTime*(2.1 + 1.6*uRow[b]) + aB.z*.45 + float(b)*2.1)*(1. + 1.3*uRow[b]);
    vec3 d = lp - aPiv;
    if (kind < 3.5) { float a = s*.16, c = cos(a), sn = sin(a); d.xy = mat2(c, sn, -sn, c)*d.xy; ln.xy = mat2(c, sn, -sn, c)*ln.xy; }
    else { float a = s*.3, c = cos(a), sn = sin(a); d.xz = mat2(c, sn, -sn, c)*d.xz; ln.xz = mat2(c, sn, -sn, c)*ln.xz; }
    lp = aPiv + d;
  }
  mat4 M = uBoatM[b];
  P = (M*vec4(lp, 1.)).xyz; N = normalize(mat3(M)*ln); vB = aB;`, `
  float kind = vB.y; vec3 c = paperHere();
  if (kind < .5) c = lay(c, PINK, 1. - .25*uAge, 3.);
  else if (kind < 1.5) { c = lay(c, STRAW, 1. - .15*uAge, 3.); c = keyLine(c, carved(vB.w*1.6, 1.)*.85); }
  else if (kind < 2.5) c = lay(c, DEEP, 1., 6.);
  else if (kind < 3.5) c = lay(c, MID, 1., 5.);
  o = vec4(c, 1.);`, .8, { vary: 'out vec4 vB;' });

  // Fuji: snow that is only the paper left bare, its ravines cut into it; Prussian blue below. Clicked, it turns red at dawn.
  const fujiMats = () => pair('in vec3 position; in vec3 normal;', 'uniform float uRed;', `
  P = position; N = normal;`, `
  vec2 r = vP.xz - vec2(${FUJI.x.toFixed(1)}, ${FUJI.z.toFixed(1)});
  float hf = vP.y/${FUJI.H.toFixed(1)}, ang = atan(r.y, r.x);
  float snow = .5 + .07*sin(ang*9.) + .05*sin(ang*23. + 2.) + .09*(nn(vec2(ang*7., 0.)) - .5) + uRed*.2;
  float ravine = smoothstep(.06, .0, abs(fract(ang*3.1 + .2) - .5) - .03 - .25*(hf - snow))*step(hf, snow + .22);
  vec3 c = paperHere();
  if (hf < snow || ravine > .5) c = lay(c, mix(DEEP, vec3(.64, .26, .17), uRed), 1., 6.);
  else c = lay(c, vec3(.96, .86, .78), uRed*.6, 3.);
  o = vec4(c, 1.);`, .7);

  // the spray: dots of bare paper, cut out of the sky, falling on Fuji like snow
  function sprayMat() {
    return shader({ depthTest: true, depthWrite: true, uniforms: U,
      vertexShader: HEAD + `
in vec2 aQuad; in vec4 aRnd;
uniform mat4 viewMatrix, projectionMatrix; uniform float uTime, uWaveW; uniform vec4 uStir[4]; uniform vec4 uBurst;
out vec2 vQ; out float vS;
void main(){
  float fall = fract(uTime*(.03 + .03*aRnd.w) + aRnd.y);
  float X = mix(1., 15., aRnd.x) + fall*2.5 + sin(uTime*.5 + aRnd.w*30.)*.5, Y = mix(19., -1., fall), c = mix(-11., 9., aRnd.z);
  vec3 P = vec3(${O.x.toFixed(3)} + ${DX.x.toFixed(4)}*X + ${CZ.x.toFixed(4)}*c, Y, ${O.z.toFixed(3)} + ${DX.z.toFixed(4)}*X + ${CZ.z.toFixed(4)}*c);
  // stirred by a passing cursor
  vec3 eye = (inverse(viewMatrix)*vec4(0., 0., 0., 1.)).xyz, dv = normalize(P - eye);
  for (int i = 0; i < 4; i++) { vec4 s = uStir[i]; if (s.w > 0.) { float k = dot(dv, s.xyz); vec3 side = dv - s.xyz*k; P += side/max(length(side), .02)*s.w*smoothstep(.985, .999, k)*6.; } }
  // a burst from where the wave was struck
  if (uBurst.w >= 0.) { vec3 d = P - uBurst.xyz; P += d/max(length(d), .1)*uBurst.w*3.*exp(-uBurst.w*.6); }
  vec4 mv = viewMatrix*vec4(P, 1.);
  float sz = (.05 + .1*aRnd.w*aRnd.w)*(.8 + .6*smoothstep(.55, 1., uWaveW));
  mv.xy += aQuad*sz*2.;
  gl_Position = projectionMatrix*mv;
  vQ = aQuad*2.; vS = aRnd.w;
}`,
      fragmentShader: HEAD + `
in vec2 vQ; in float vS; out vec4 o;
${G_HASH}
${G_PRINT}
void main(){ float r = length(vQ) + .07*sin(atan(vQ.y, vQ.x)*3. + vS*20.); if (r > .86) discard; o = vec4(paperHere(), 1.); }` });
  }

  // the sky: the buff block, cut away where the clouds are; grey wiped on along the horizon
  function skyMat() {
    return shader({ depthTest: false, depthWrite: false, side: THREE.BackSide, uniforms: U,
      vertexShader: HEAD + 'in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vD;\nvoid main(){ vD = position; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }',
      fragmentShader: HEAD + `
in vec3 vD; out vec4 o;
uniform vec2 uCloud;
${G_HASH}
${G_PRINT}
float blob(vec2 p, vec2 c, vec2 r){ vec2 d = (p - c)/r; return 1. - dot(d, d); }
float cloud(vec2 p){
  p -= uCloud;
  float b = blob(p, vec2(15., 21.), vec2(12., 4.6));
  b = max(b, blob(p, vec2(8., 24.), vec2(5.5, 4.)));
  b = max(b, blob(p, vec2(15.5, 26.5), vec2(6.5, 4.4)));
  b = max(b, blob(p, vec2(23., 24.), vec2(5.5, 3.8)));
  b = max(b, blob(p, vec2(-19., 33.), vec2(8., 2.4)));
  b = max(b, blob(p, vec2(-55., 24.), vec2(14., 3.)));
  b += (nn(p*.32) - .5)*.55 + (nn(p*1.05) - .5)*.2;
  return smoothstep(-.06, .22, b);
}
void main(){
  vec3 d = normalize(vD);
  float el = degrees(asin(clamp(d.y, -1., 1.))), az = degrees(atan(d.x, -d.z));
  vec3 c = paperHere();
  c = lay(c, BUFF, (1. - cloud(vec2(az, el)))*(1. - .3*uAge), 1.);
  c = lay(c, GREY, pow(1. - clamp(el/17., 0., 1.), 1.7)*.92, 2.);
  c = lay(c, BUFF, smoothstep(42., 80., el)*.45, 1.);
  o = vec4(c, 1.);
}` });
  }

  // the title cartouche and his signature, printed from the key block onto a patch of bare paper
  function cartMat() {
    return shader({ depthTest: false, depthWrite: false, transparent: true, uniforms: U,
      vertexShader: HEAD + `in vec2 aCorner; uniform vec4 uPaper; uniform vec2 uRes; out vec2 vUv;
void main(){ vUv = aCorner; vec2 q = mix(vec2(.02, .66), vec2(.14, .94), aCorner), px = uPaper.xy + q*uPaper.z; gl_Position = vec4(px/uRes*2. - 1., 0., 1.); }`,
      fragmentShader: HEAD + `
in vec2 vUv; out vec4 o;
uniform sampler2D tCart; uniform float uCart;
${G_HASH}
${G_PRINT}
void main(){
  vec4 t = texture(tCart, vUv);
  float ink = t.r*(nn(sheet()*70.) < uAge*.5 - .12 ? 0. : 1.), fill = t.g;
  if (max(ink, fill) < .02) discard;
  vec3 c = paperHere();
  c = mix(c, lay(c, KEY, 1., 0.), ink);
  o = vec4(c, max(fill, ink)*uCart);
}` });
  }
