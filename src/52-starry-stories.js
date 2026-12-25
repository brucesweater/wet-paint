// ---------------------------------------------------------------- what the labels say
function makeStops() {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), eye = PAINT.eye, tip = World.bell.top, ch = World.church, cy = World.cyp;
  const look = (from, at, fov) => View.pose(from, at.clone().sub(from), fov);
  const below = tip.clone().addScaledVector(Sky.moon.dir, -46);
  below.y = Math.max(below.y, World.landH(below.x, below.z) + 3);
  const cyFrom = V(7, 7.5, 37), villFrom = V(ch.x + 58, 17, ch.z + 66), hillFrom = V(70, 78, 10);
  return [
    { kick: 'Saint-Rémy-de-Provence · June 1889', title: 'The view from the east window',
      body: 'Van Gogh had been a patient at the Saint-Paul asylum for about six weeks. His bedroom window faced east, over a walled wheat field toward the Alpilles. He watched this sky before dawn, then painted it by day in his studio downstairs, from memory.',
      pose: { pos: eye.clone(), az: 0, el: PAINT.pitch, fov: 62 * DEG } },
    { kick: 'Foreground', title: 'The cypress', name: 'The cypress', at: V(cy.base.x + 1, cy.base.y + 22, cy.base.z),
      body: 'Cypresses filled his thoughts that summer. He told his brother Theo the tree was as beautiful in line and proportion as an Egyptian obelisk, and wondered that nobody had painted it the way he saw it. In Provence it is the tree of graveyards. Here it joins the earth to the sky like a dark flame. Brush past it and it stirs.',
      pose: look(cyFrom, V(-10.5, 21, 12), 62) },
    { kick: 'Beside the cypress', title: 'The morning star', name: 'The morning star', sky: Sky.venus.dir,
      body: 'The white star is Venus. He wrote to Theo of seeing the countryside from his window long before sunrise, with nothing but the morning star, “which looked very big.” Astronomers have since confirmed that Venus was bright in the Provence dawn that spring.',
      pose: View.pose(eye, Sky.venus.dir, 25) },
    { kick: 'Centre of the canvas', title: 'The great swirl', name: 'The great swirl', sky: Sky.swirl.dir,
      body: 'Nothing in a real sky looks like this. Some see a spiral nebula from the astronomy books of his day, others the mistral made visible. In 2024 physicists measured fourteen of the painted eddies and found their sizes follow Kolmogorov’s law of turbulence, the same mathematics that describes moving air and water.',
      pose: View.pose(eye, Sky.swirl.dir, 40) },
    { kick: 'Upper right', title: 'The moon', name: 'The moon', sky: Sky.moon.dir,
      body: 'On the nights he was painting, the real moon was gibbous, well past half full. He painted a crescent anyway and wrapped it in a halo the colour of the sun. He wanted the feeling of the night more than a record of it.',
      pose: View.pose(eye, Sky.moon.dir, 26) },
    { kick: 'Below the hills', title: 'The village', name: 'The village', at: V(ch.x + 46, 13, ch.z + 6),
      body: 'This village cannot be seen from the asylum window. He added it from sketches and from imagination, and lit a few windows against the dark. The houses sit small and still under a sky that will not stop moving.',
      pose: look(villFrom, V(ch.x + 6, 6, ch.z - 6), 54) },
    { kick: 'A memory of the north', title: 'The steeple', name: 'The steeple', at: tip.clone().add(V(0, 2, 0)),
      body: 'The thin spire looks less like the churches of Provence than those of Brabant, where he grew up. Many historians read it as a memory of home, set down in a French valley. Click the church to ring its bell and watch the village wake.',
      pose: look(below, tip.clone().add(V(0, 5, 0)), 44) },
    { kick: 'The horizon', title: 'The Alpilles', name: 'The Alpilles', at: V(150, World.landH(150, -560) + 12, -560),
      body: 'This low limestone range beside the asylum appears in many of his Saint-Rémy canvases. Here it rolls like a wave under a pale band of first light. Drag The hour toward sunrise to see what he would have seen next.',
      pose: look(hillFrom, V(40, 42, -520), 58) },
    { kick: 'Afterwards', title: '“Stars that are too big”',
      body: 'He was not sure the painting worked. Writing to the painter Émile Bernard, he counted it among his failures and said he had let himself reach for stars that were too big. Theo worried that the search for style was costing him the true feeling of things. It has hung in the Museum of Modern Art in New York since 1941.',
      pose: { pos: V(0, 20, 64), az: 0, el: 9.5 * DEG, fov: 66 * DEG } }
  ];
}
