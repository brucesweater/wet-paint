// ================================================================ The Starry Night
// Vincent van Gogh, Saint-Rémy-de-Provence, June 1889. Oil on canvas, 73.7 x 92.1 cm.
// Seen from one eye: an upstairs window looking east.
const Starry = (() => {
  const rnd = RNG(18890618), rr = (a, b) => a + rnd() * (b - a);
  const PAINT = canvasOf(92.1, 73.7, 50, 10.6, new THREE.Vector3(0, 14, 40)), paintRay = PAINT.ray, paintGround = PAINT.ground;
  const LAND_U = landUniforms([1.5, 1.36, 1.04], [.07, .055, 0]);
  class Strokes extends StrokesBase { constructor(cap) { super(cap, rnd); } }
  const strokeMaterial = w => strokeMat(w, LAND_U), glowMaterial = d => glowMat(d, LAND_U), groundMaterial = () => groundMat(LAND_U);

  // ---- its sky
  const sunDir = dirOf(15 * DEG, -16 * DEG), moonDir = paintRay(.885, .84);
  const Sky = createSky({
    rnd, U: LAND_U, sun: sunDir, key: moonDir,
    light: `float l = .26 + .50*exp(-pow((phd - 6.5)/4.4, 2.)) - .24*smoothstep(18., 80., phd);
      return l + .14*exp(-pow(degrees(acos(clamp(dot(d, uKey), -1., 1.)))/26., 2.));`,
    // Tube colours. Night is the canvas as painted; dawn is what the same sky does an hour later.
    palette: `
vec3 nightRamp(float v){ return ramp6(v, vec3(.043,.063,.208), vec3(.071,.133,.392), vec3(.118,.259,.612), vec3(.247,.478,.780), vec3(.541,.733,.863), vec3(.910,.929,.847)); }
vec3 dawnRamp(float v){ return ramp6(v, vec3(.169,.212,.455), vec3(.255,.384,.655), vec3(.365,.608,.722), vec3(.655,.800,.690), vec3(.973,.835,.502), vec3(.996,.925,.765)); }
vec3 warmRamp(float g){ return ramp6(g, vec3(.690,.843,.757), vec3(.886,.918,.722), vec3(.961,.902,.553), vec3(.969,.808,.275), vec3(.957,.682,.196), vec3(.941,.561,.153)); }
vec3 coolRamp(float g){ return ramp6(g, vec3(.584,.776,.871), vec3(.757,.871,.890), vec3(.878,.925,.871), vec3(.949,.957,.878), vec3(.984,.976,.914), vec3(1.,.992,.945)); }
vec3 sunRamp(float g){ return ramp6(g, vec3(.965,.690,.447), vec3(.973,.776,.376), vec3(.984,.847,.349), vec3(.992,.894,.443), vec3(.996,.945,.667), vec3(1.,.980,.850)); }
float amountAt(vec3 d){ float a = acos(clamp(dot(d, normalize(vec3(uSun.x, max(uSun.y, 0.), uSun.z))), -1., 1.)); return uA*(.34 + .66*exp(-a*a/1.1)); }
float glowOf(float glow, float tint){ return glow*(1. - uA*(tint < .5 ? .85 : tint < 1.5 ? .4 : tint < 2.5 ? .6 : 0.)); }
// h picks the lane's place between dark and light; haloes alternate star colour and sky, lane by lane.
vec3 skyColor(float h, float jit, float light, float glow, float tint, float dawn, vec3 d){
  float v = h*.76 + light*.62 - .15 + jit + glow*.55;
  vec3 c = mix(nightRamp(v), dawnRamp(v + .08), dawn);
  float w = smoothstep(0., .15, glow*1.7 - h*.85);
  float g = glow + jit*1.3;
  vec3 s = tint < .5 ? warmRamp(g) : tint < 1.5 ? coolRamp(g) : tint < 2.5 ? warmRamp(g*.86 + .1) : sunRamp(g);
  return mix(c, s, w);
}
vec3 skyAccent(vec3 c, float r, float glow, float dawn){ return r > .9 && glow < .08 ? mix(c, mix(vec3(.20, .54, .52), vec3(.80, .66, .42), dawn), .42) : c; }
vec3 skyUnder(float light, float glow, float tint, float dawn, vec3 d){
  vec3 c = mix(nightRamp(light*.42 + .03), dawnRamp(light*.5 + .1), dawn);
  vec3 s = tint < .5 ? vec3(.86, .70, .26) : tint < 1.5 ? vec3(.72, .82, .86) : tint < 2.5 ? vec3(.88, .76, .30) : vec3(.98, .74, .38);
  return mix(c, s, smoothstep(.05, .7, glow)*.85)*.82;
}` });
  const cell = Sky.cell, cells = Sky.cells;
  // The two interlocked swirls at the centre of the canvas turn against each other; the wind goes over one and under the next.
  [[.535, .57, 9.2, 1, .26], [.705, .465, 6.6, -1, .22]].forEach(s => cell(paintRay(s[0], s[1]), s[2], s[3], -1, { slope: s[3], inflow: s[4], light: .42 }));
  // More weather beyond the edge of the canvas, for when you turn around.
  [[-118, 24, 9, 1], [-94, 16, 6.5, -1], [124, 30, 10, -1], [148, 19, 7, 1], [-176, 34, 11, 1], [66, 56, 9, -1]]
    .forEach(s => cell(dirOf(s[0] * DEG, s[1] * DEG), s[2], s[3], -1, { slope: s[3], inflow: .2, light: .3 }));
  Sky.swirl = cells[0];
  // Eleven stars, where he put them.
  const eleven = [[.035, .615, 3.5, 0, 1], [.085, .775, 2.9, 0, -1], [.105, .93, 3.4, 0, 1], [.268, .95, 3.0, 0, -1], [.338, .605, 5.3, 1, 1],
    [.395, .885, 4.5, 0, -1], [.50, .80, 3.1, 0, 1], [.565, .93, 3.6, 0, -1], [.70, .80, 3.9, 0, 1], [.735, .965, 2.6, 0, -1], [.885, .555, 3.4, 0, 1]]
    .map(s => cell(paintRay(s[0], s[1]), s[2], s[4], s[3]));
  Sky.venus = eleven[4];
  Sky.moon = cell(moonDir, 7.6, -1, 2, { core: .36 });
  // Stars he never painted, around the rest of the dome.
  for (let made = 0, tries = 0; made < 17 && tries < 5000; tries++) {
    const az = rr(-180, 180) * DEG, el = rr(9, 74) * DEG;
    if (Math.abs(az) < 39 * DEG && el < 45 * DEG) continue;
    const d = dirOf(az, el);
    if (cells.some(c => c.tint >= 0 && c.dir.angleTo(d) < (c.R + 9) * DEG)) continue;
    cell(d, rr(2.8, 5.2), rnd() < .5 ? 1 : -1, rnd() < .2 ? 1 : 0);
    made++;
  }
  cell(dirOf(.3, 87 * DEG), 8.5, 1, 0, { core: .16 });
  Sky.sun = cell(sunDir, 13, 1, 3, { k: 0, kT: 0, core: .33, slope: 1.3 });
  Sky.sun.dir = sunDir;                 // the shaders hold this same vector, so moving the sun moves the dawn
  let sweep = -168;
  function skyBefore(dt) {
    Sky.sun.kT = smooth(.1, .55, Sky.st.a);
    sunDir.copy(dirOf(15 * DEG, lerp(-16, 8.5, Sky.st.a) * DEG));
    // A slow line sweeps round the dome and rings each star as it passes: the sky is a music box.
    const before = sweep; sweep += dt * 9;
    for (const c of cells) {
      if (c.tint < 0 || c.tint > 2 || c.k < .6) continue;
      const ahead = ((azOf(c.dir) / DEG - before) % 360 + 360) % 360;
      if (ahead < sweep - before) Sky.ring(c);
    }
  }

