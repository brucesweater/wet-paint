// ================================================================ Almond Blossom
// Saint-Rémy, February 1890, for his brother Theo's newborn son. You stand under an almond tree in flower,
// looking up into its branches against the blue. The tree is grown, not drawn: its twigs reach for where his
// branches are on the canvas, and the blossom comes out where he put the blossom.
const Almond = (() => {
  const rnd = RNG(18900131);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const A3 = v => [v.x, v.y, v.z];
  const rr = (a, b) => a + rnd() * (b - a);
  const EYE = V3(0, 1.5, 0);
  const PAINT = canvasOf(92.4, 73.3, 50, 30, EYE);
  const at = (u, v, t) => EYE.clone().addScaledVector(PAINT.ray(u, v), t);
  const ground = (x, z) => .06 * Math.sin(x * .35 + 1) * Math.cos(z * .3) + .5 * smooth(18, 60, Math.hypot(x, z)) * (.6 + .4 * noise(x * .03, z * .03));

  // ---- where the branches and the blossom are on his canvas: forty by thirty-two cells, 0 to 9, top row first
  const BRANCH = ['1011000000010002123100000000010012310000', '0014210000000003403032010022021016400000', '1101210000000332204312131111100021200000', '0020120000000014247521233223100000000000',
    '0002020000013244203410344722200100000000', '0002312000034122501247663236410221013272', '0000201000000000543536450025632322674200', '0000231000000000002114341020174410004561',
    '0330024000000013303242563200140000110130', '0233327300000058634242311000055320010000', '0000016270000000001340201030354421124000', '0000007220000000000005156440120010012000',
    '0200005540430032400026300254100000040000', '1301235433654274254852002553200102230000', '0002422545565120002573732120121016823410', '0012101031025540002460003422213393400000',
    '0003253255563695100240032443054342130000', '0001310055322335647540512444820004773300', '0000221443780524884169121317445200249500', '0004004652987286999007335450252232202000',
    '0004158999989194707305178464300024100010', '4311144825656260004302449575000027010000', '1422101144145203304323406610000071000110', '0043046213348514434627613664301450000012',
    '1004115691002655455625539999989400000010', '3553433496420642703721596997940000000000', '0435095949599999953925876218656552330000', '0013599402696214999785531157721020010000',
    '2544666967951464214798953489930000000000', '1832000149862774375699985425420000000000', '0000000027600224466599998699675100000000', '0000000333000116593477998999999921101000'];
  const BLOOM = ['1101000000000003100000000000024000100000', '0011000000001631331034150046045001300000', '0000100000005967597532490343910042000000', '0010110000001013232040122001100040000000',
    '0000010000069722316840412100000200000100', '0000000000029501217203310110023492002310', '0000010000000000131203340020000599006430', '0000000000000000000018960052070041006850',
    '4500000000000037604456678100140200000110', '0741000000000034313577154000286800000000', '0000000000000001000111103300296500101000', '0000000000000000000002014830051000000000',
    '0000013510331047600011000323300000000000', '0001673001278672002610001531100001000000', '0009980110012130001201100040011010000100', '0002641000000000000000003150002000000000',
    '0000883200101000001000004844001100000000', '0000430000000100026200100554000000230000', '0001000000000000001100001100000100122100', '0008510000000100000000133200000001001000',
    '0007821000000000000000044110000030000000', '1003100000067200001000021031000000000000', '1000035100069400010018100010000000000000', '0000079300002211840005500000000000000000',
    '5100037100030152283003400201000000000000', '7744000101860000000000210001000000000000', '0357000100111000000003943001100000010000', '0111310000000000000002510002000000000000',
    '1673621000240398900000000003000000000000', '2736000000032477600000000003000000000000', '0400000011000130000000000000000000000000', '0000000000100000003001000000000000000000'];
  const GX = 40, GY = 32;
  const cellOf = (map, u, v) => { const gx = clamp(Math.floor(u * GX), 0, GX - 1), gy = clamp(Math.floor((1 - v) * GY), 0, GY - 1); return +map[gy][gx]; };
  // where a world point lands on the canvas (null if outside or behind)
  const _r = V3(0, 0, 0);
  function canvasUV(p) {
    _r.copy(p).sub(EYE);
    const co = Math.cos(PAINT.pitch), s = Math.sin(PAINT.pitch);
    const fwd = -_r.z * co + _r.y * s, up = _r.y * co + _r.z * s;    // rotate into the canvas frame
    if (fwd < .05) return null;
    const u = (_r.x / fwd / PAINT.tanH + 1) / 2, v = (up / fwd / PAINT.tanV + 1) / 2;
    return u < 0 || u > 1 || v < 0 || v > 1 ? null : { u, v };
  }

  // ---- growing the tree: the trunk comes up just ahead of you and to the right, below the bottom of the canvas,
  // and its branches grow toward a cloud of points: those behind his branches on the canvas, and a crown all round
  const TRUNK = V3(.42, 0, -1.25), FORK = V3(.3, 1.22, -1.32);
  const NODES = [];          // { p, parent, kids: [], r, d (depth from the root), twig }
  function grow() {
    const attract = [];
    // behind the canvas: the darker the cell (more branch), the more points
    for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
      const w = +BRANCH[gy][gx] + .6 * +BLOOM[gy][gx];
      for (let k = 0; k < w * .3; k++) {
        if (rnd() > (w * .3 - k)) break;
        const u = (gx + rnd()) / GX, v = 1 - (gy + rnd()) / GY;
        attract.push(at(u, v, rr(1.15, 2.25) + (1 - v) * .2));
      }
    }
    // the rest of the crown, so the tree is whole from any side
    for (let i = 0; i < 650; i++) {
      const a = rnd() * TAU, b = Math.acos(rr(-.55, 1)), r = Math.cbrt(rnd());
      const p = V3(.25 + Math.cos(a) * Math.sin(b) * 2.3 * r, 2.45 + Math.cos(b) * 1.25 * r, -1.55 + Math.sin(a) * Math.sin(b) * 2.1 * r);
      if (p.distanceTo(EYE) < .75 || p.y < 1.25) continue;
      attract.push(p);
    }
    // the trunk itself, straight up to the fork
    let prev = null;
    for (let i = 0; i <= 12; i++) { const n = { p: TRUNK.clone().lerp(FORK, i / 12), parent: prev, kids: [], r: 0, d: i }; if (prev) prev.kids.push(n); NODES.push(n); prev = n; }
    // space colonisation: every point pulls on the nearest node within reach; points that are reached are spent.
    // Each point remembers its nearest node, and only the nodes just grown are checked against the points round them.
    const STEP = .04, REACH = .34, KILL = .09, CELL = REACH;
    const key = (x, y, z) => (Math.floor(x / CELL) + 512) * 1048576 + (Math.floor(y / CELL) + 512) * 1024 + (Math.floor(z / CELL) + 512);
    const agrid = new Map();
    attract.forEach((a, i) => { const k = key(a.x, a.y, a.z); let l = agrid.get(k); if (!l) agrid.set(k, l = []); l.push(i); });
    const alive = attract.map(() => true), near = attract.map(() => null), nd = attract.map(() => 1e9);
    const meet = n => {
      const cx = Math.floor(n.p.x / CELL), cy = Math.floor(n.p.y / CELL), cz = Math.floor(n.p.z / CELL);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const l = agrid.get((cx + dx + 512) * 1048576 + (cy + dy + 512) * 1024 + (cz + dz + 512));
        if (l) for (const i of l) { if (!alive[i]) continue; const d = n.p.distanceTo(attract[i]); if (d < nd[i]) { nd[i] = d; near[i] = n; } }
      }
    };
    NODES.forEach(meet);
    const pull = new Map();
    for (let it = 0; it < 460; it++) {
      pull.clear();
      for (let i = 0; i < attract.length; i++) {
        if (!alive[i] || nd[i] > REACH) continue;
        if (nd[i] < KILL) { alive[i] = false; continue; }
        const n = near[i]; let v = pull.get(n); if (!v) pull.set(n, v = V3(0, 0, 0));
        v.add(attract[i].clone().sub(n.p).normalize());
      }
      if (!pull.size) {
        // nothing in reach yet: the nearest tip reaches for the nearest point it has not got
        let bi = -1; for (let i = 0; i < attract.length; i++) if (alive[i] && nd[i] > REACH && (bi < 0 || nd[i] < nd[bi])) bi = i;
        if (bi < 0 || it > 80 && NODES.length > 200) break;
        if (!near[bi]) { for (let i = 0; i < attract.length; i++) { for (const n of NODES) { const d = n.p.distanceTo(attract[i]); if (d < nd[i]) { nd[i] = d; near[i] = n; } } } }
        pull.set(near[bi], attract[bi].clone().sub(near[bi].p).normalize());
      }
      const fresh = [];
      for (const [n, v] of pull) {
        if (n.kids.length > 2 || n.blocked > 2 || NODES.length > 9000) continue;
        // wood does not grow straight: it keeps some of the way it was going, and kinks
        const was = n.parent ? n.p.clone().sub(n.parent.p).normalize() : V3(0, 1, 0);
        const dir = v.normalize().multiplyScalar(.62).addScaledVector(was, .38).add(V3(rr(-.32, .32), rr(-.2, .3), rr(-.32, .32))).normalize();
        const c = { p: n.p.clone().addScaledVector(dir, STEP), parent: n, kids: [], r: 0, d: n.d + 1 };
        if (c.p.distanceTo(EYE) < .55) { n.blocked = (n.blocked || 0) + 1; continue; }
        n.kids.push(c); NODES.push(c); fresh.push(c);
      }
      fresh.forEach(meet);
      if (!fresh.length) break;
    }
    // how thick: each branch carries all the wood beyond it
    for (let i = NODES.length - 1; i >= 0; i--) {
      const n = NODES[i];
      n.r = n.kids.length ? Math.pow(n.kids.reduce((s, k) => s + Math.pow(k.r, 2.6), 0), 1 / 2.6) : .003;
    }
    NODES.forEach(n => { n.r = Math.min(.11, n.r * (n.r > .025 ? 1.25 : .95)); n.twig = n.r < .008; });
    // how far each node is from the fork, as a share of the longest reach: how much it sways
    const far = NODES.reduce((m, n) => Math.max(m, n.d), 1);
    NODES.forEach(n => { n.sway = Math.pow(Math.max(0, n.d - 12) / (far - 12), 1.3); });
  }
