// ================================================================ The Potato Eaters
// Vincent van Gogh, Nuenen, April to May 1885. Oil on canvas, 82 x 114 cm.
// A family of farm labourers at supper in their cottage, by the light of one small oil lamp. He wanted it to say
// that the hands they put in the dish were the same hands that had dug the potatoes.
// We are inside the room, at the near corner of the table. Everything is placed from his canvas: a point of the picture
// and how far away it is fixes where it stands. Outside the door: the fields of Nuenen at night, and the old church tower.
const Potato = (() => {
  const rnd = RNG(18850430), rr = (a, b) => a + rnd() * (b - a);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const EYE = V3(0, 1.22, 0);
  const PAINT = canvasOf(114, 82, 46, -3.9, EYE);
  const rgb = (r, g, b) => [r / 255, g / 255, b / 255];
  const pick = a => a[Math.floor(rnd() * a.length) % a.length];
  const jit = (c, k) => [clamp(c[0] * (1 + (rnd() - .5) * k), 0, 1), clamp(c[1] * (1 + (rnd() - .5) * k), 0, 1), clamp(c[2] * (1 + (rnd() - .5) * k), 0, 1)];
  const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.3 + 5, y * 2.3 - 3) * .28 + noise(x * 5.3 - 7, y * 5.3 + 1) * .12;

  // a point of the canvas (u from the left, v from the top) at a distance along its sight line; on a level plane; on a wall z = const
  const canvasAt = (u, v, d) => EYE.clone().addScaledVector(PAINT.ray(u, 1 - v), d);
  const planeAt = (u, v, h) => { const r = PAINT.ray(u, 1 - v); return EYE.clone().addScaledVector(r, (h - EYE.y) / r.y); };
  const wallAt = (u, v, z) => { const r = PAINT.ray(u, 1 - v); return EYE.clone().addScaledVector(r, (z - EYE.z) / r.z); };

  // ---- the room: low, a little under five metres each way, the ceiling on beams at 2.5 m
  const ROOM = { x0: -2.25, x1: 2.35, z0: -3.7, z1: 1.2, h: 2.5 };
  const DOOR = { x0: .55, x1: 1.35, h: 1.9 };                          // in the wall behind us, standing open
  const WIN = (() => { const a = wallAt(.57, .42, ROOM.z0), b = wallAt(.665, .24, ROOM.z0); return { x0: a.x, x1: b.x, y0: a.y, y1: b.y }; })();
  const BED = (() => { const a = wallAt(.19, .33, ROOM.z0), b = wallAt(.3, .14, ROOM.z0); return { x0: a.x, x1: b.x, y0: .35, y1: Math.min(b.y, 2.3) }; })();
  const POST = { x: wallAt(.70, .4, ROOM.z0 + .18).x, z: ROOM.z0 + .18, w: .13 };
  const CLOCK = (() => { const c = wallAt(.07, .085, ROOM.z0 + .02); c.y = Math.min(c.y, ROOM.h - .32); return c; })();
  const PRINT = wallAt(.12, .19, ROOM.z0 + .02);
  const RACK = wallAt(.775, .09, ROOM.z0 + .02);
  // the cottage outside: walls of dark brick, a steep thatched roof with its ridge running front to back
  const HOUSE = { x0: ROOM.x0 - .3, x1: ROOM.x1 + .3, z0: ROOM.z0 - .3, z1: ROOM.z1 + .3, eave: 2.7, ridge: 6.4 };
  const roofY = x => HOUSE.eave + (HOUSE.ridge - HOUSE.eave) * (1 - Math.abs(x - (HOUSE.x0 + HOUSE.x1) / 2) / ((HOUSE.x1 - HOUSE.x0) / 2 + .5));

  // ---- the table, the dish, the lamp over it
  const TABLE = { x0: -.8, x1: .8, z0: -2.78, z1: -1.5, h: .74 };
  const DISH = planeAt(.41, .755, .77);
  const LAMP0 = canvasAt(.44, .3, 2.3);                     // the glass globe, where the flame is
  const HOOK = V3(LAMP0.x, ROOM.h - .05, LAMP0.z);
  const LAMP_LEN = HOOK.y - LAMP0.y;
  const CUPS = [planeAt(.605, .735, .755), planeAt(.585, .745, .755), planeAt(.655, .715, .755), planeAt(.635, .755, .755)];

  // ---- the five of them. Each: where the head is (from the canvas), which way they face, and what their hands are doing.
  const FOLK = [
    { name: 'man', head: canvasAt(.19, .385, 2.3), face: 104, tilt: -6, kind: 'man', hat: 'cap', hand: planeAt(.365, .7, .84), hand2: planeAt(.285, .74, .77), coat: rgb(30, 40, 44), seed: .1 },
    { name: 'wife', head: canvasAt(.32, .455, 2.95), face: -22, tilt: -10, kind: 'woman', hat: 'bonnet', hand: planeAt(.315, .655, .88), hand2: planeAt(.36, .69, .8), coat: rgb(58, 62, 34), seed: .3 },
    { name: 'old', head: canvasAt(.585, .415, 3.05), face: -28, tilt: 4, kind: 'man', hat: 'cap', hand: canvasAt(.64, .56, 2.85), hand2: planeAt(.6, .65, .82), coat: rgb(44, 60, 66), seed: .5 },
    { name: 'mother', head: canvasAt(.862, .405, 2.45), face: -78, tilt: -22, kind: 'woman', hat: 'bonnetR', hand: canvasAt(.665, .655, 2.2), hand2: planeAt(.77, .8, .78), coat: rgb(24, 34, 30), seed: .7 },
    { name: 'girl', head: canvasAt(.525, .555, 1.42), face: 180, tilt: -8, kind: 'girl', hat: 'none', hand: planeAt(.47, .7, .8), hand2: planeAt(.57, .7, .8), coat: rgb(26, 28, 26), seed: .9 }
  ];
  FOLK.forEach((p, i) => { p.i = i; p.fy = p.face * DEG; p.fwd = V3(Math.sin(p.fy), 0, Math.cos(p.fy)); p.right = V3(Math.cos(p.fy), 0, -Math.sin(p.fy)); p.neck = p.head.clone().add(V3(0, p.kind === 'girl' ? -.1 : -.13, 0)).addScaledVector(p.fwd, -.03); });

  // ---- outside: the fields of Nuenen, the old church tower among the graves, a few cottages, poplars along a sandy road
  const TOWER = V3(-34, 0, -150);
  const NEIGH = [[-46, -38, 0], [38, -64, .5], [64, 12, 1.4], [-70, 30, -.6], [12, 70, .2]];
  const landH = () => 0;

  // how much lamplight falls on a point: only the room has it, the door lets a little out
  const inRoom = p => p.x > ROOM.x0 - .02 && p.x < ROOM.x1 + .02 && p.z > ROOM.z0 - .02 && p.z < ROOM.z1 + .02 && p.y < ROOM.h + .1;

