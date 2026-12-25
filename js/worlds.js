// World definitions: routes, stops, verified facts, guide lines, maps.
function loop(rx, rz, yAmp, seed, n = 22) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * rx * (1 + 0.07 * Math.sin(3 * a + seed)), yAmp * Math.sin(2 * a + seed) + yAmp * 0.4 * Math.sin(5 * a), Math.sin(a) * rz * (1 + 0.06 * Math.cos(2 * a + seed))]);
  }
  return pts;
}

/* ---------- map silhouettes (all drawn in code) ---------- */
function bodyMap(ctx, w, h) {
  ctx.fillStyle = '#ffe3e6'; ctx.strokeStyle = '#d9a1aa'; ctx.lineWidth = 3;
  const cx = w * 0.5;
  ctx.beginPath(); ctx.ellipse(cx, h * 0.07, w * 0.075, h * 0.06, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.04, h * 0.13); ctx.lineTo(cx - w * 0.17, h * 0.17); ctx.lineTo(cx - w * 0.27, h * 0.45); ctx.lineTo(cx - w * 0.22, h * 0.47); ctx.lineTo(cx - w * 0.14, h * 0.27);
  ctx.lineTo(cx - w * 0.14, h * 0.55); ctx.lineTo(cx - w * 0.15, h * 0.97); ctx.lineTo(cx - w * 0.04, h * 0.97); ctx.lineTo(cx - w * 0.015, h * 0.58);
  ctx.lineTo(cx + w * 0.015, h * 0.58); ctx.lineTo(cx + w * 0.04, h * 0.97); ctx.lineTo(cx + w * 0.15, h * 0.97); ctx.lineTo(cx + w * 0.14, h * 0.55);
  ctx.lineTo(cx + w * 0.14, h * 0.27); ctx.lineTo(cx + w * 0.22, h * 0.47); ctx.lineTo(cx + w * 0.27, h * 0.45); ctx.lineTo(cx + w * 0.17, h * 0.17); ctx.lineTo(cx + w * 0.04, h * 0.13);
  ctx.closePath(); ctx.fill(); ctx.stroke();
}
function treeMap(ctx, w, h) {
  ctx.fillStyle = '#e9f7e4'; ctx.fillRect(0, 0, w, h * 0.8); ctx.fillStyle = '#e8d9c4'; ctx.fillRect(0, h * 0.8, w, h * 0.2);
  ctx.fillStyle = '#9c7a4e'; ctx.fillRect(w * 0.46, h * 0.35, w * 0.08, h * 0.47);
  ctx.strokeStyle = '#9c7a4e'; ctx.lineWidth = 4; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.82); ctx.quadraticCurveTo(w * (0.5 + i * 0.04), h * 0.9, w * (0.5 + i * 0.09), h * 0.98); ctx.stroke(); }
  ctx.fillStyle = '#7cc46a'; [[0.5, 0.25, 0.26], [0.33, 0.33, 0.15], [0.68, 0.3, 0.16]].forEach(c => { ctx.beginPath(); ctx.arc(w * c[0], h * c[1], w * c[2], 0, 7); ctx.fill(); });
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(w * 0.25, h * 0.08, w * 0.12, h * 0.045, 0, 0, 7); ctx.fill();
}
function volcanoMap(ctx, w, h) {
  ctx.fillStyle = '#dff1ff'; ctx.fillRect(0, 0, w, h * 0.3);
  ctx.fillStyle = '#b9a497'; ctx.beginPath(); ctx.moveTo(0, h * 0.55); ctx.lineTo(w * 0.42, h * 0.2); ctx.lineTo(w * 0.58, h * 0.2); ctx.lineTo(w, h * 0.55); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8590c'; ctx.fillRect(w * 0.48, h * 0.2, w * 0.04, h * 0.5);
  ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.74, w * 0.16, h * 0.07, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c2410c'; ctx.fillRect(0, h * 0.88, w, h * 0.12);
  ctx.strokeStyle = '#ff8c42'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(w * 0.55, h * 0.22); ctx.quadraticCurveTo(w * 0.72, h * 0.3, w * 0.9, h * 0.43); ctx.stroke();
}
function phoneMap(ctx, w, h) {
  ctx.fillStyle = '#eef4ff'; ctx.strokeStyle = '#7f93b8'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(w * 0.22, h * 0.02, w * 0.56, h * 0.96, 30) : ctx.rect(w * 0.22, h * 0.02, w * 0.56, h * 0.96); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b6f0d2'; ctx.fillRect(w * 0.3, h * 0.52, w * 0.4, h * 0.24);
  ctx.fillStyle = '#c9d8f5'; ctx.fillRect(w * 0.3, h * 0.28, w * 0.4, h * 0.2);
  ctx.fillStyle = '#7aa2ff'; ctx.fillRect(w * 0.44, h * 0.31, w * 0.12, h * 0.08);
  ctx.fillStyle = '#ffd6e8'; ctx.fillRect(w * 0.3, h * 0.08, w * 0.4, h * 0.14);
}

// Every world id the play page accepts, in menu order (?w= is checked against this list before it is used in an import path).
// Module-only worlds (no classic entry below) show a "still being built" card until js/worlds/<id>/world.js exists.
// `look` marks two looks of the same ride (same page, for example id reef = Realistic, id ocean = Cartoon): menus list it once, the start card shows a switch.
export const WORLD_LIST = [
  { id: 'body', short: 'Human Body', page: '/human-body/' },
  { id: 'tree', short: 'Tree', page: '/inside-a-tree/' },
  { id: 'volcano', short: 'Volcano', page: '/inside-a-volcano/' },
  { id: 'phone', short: 'Smartphone', page: '/inside-a-smartphone/' },
  { id: 'ant', short: 'Ant Colony', page: '/inside-an-ant-colony/' },
  { id: 'hive', short: 'Beehive', page: '/inside-a-beehive/', look: 'Realistic' },
  { id: 'bee', short: 'Beehive (Cartoon)', page: '/inside-a-beehive/', look: 'Cartoon' },
  { id: 'engine', short: 'Car Engine', page: '/inside-a-car-engine/' },
  { id: 'atom', short: 'Atom', page: '/inside-an-atom/' },
  { id: 'hurricane', short: 'Hurricane', page: '/inside-a-hurricane/' },
  { id: 'guineapig', short: 'Guinea Pig Home', page: '/inside-a-guinea-pig-home/' },
  { id: 'reef', short: 'Ocean Reef', page: '/inside-the-ocean/', look: 'Realistic' },
  { id: 'ocean', short: 'Ocean (Cartoon)', page: '/inside-the-ocean/', look: 'Cartoon' },
  { id: 'garden', short: 'Garden', page: '/inside-a-garden/' },
  { id: 'cave', short: 'Crystal Cave', page: '/inside-a-crystal-cave/' },
  { id: 'dino', short: 'Dinosaurs', page: '/inside-the-time-of-the-dinosaurs/' },
  { id: 'pyramid', short: 'Great Pyramid', page: '/inside-the-great-pyramid/' },
  { id: 'west', short: 'Old West', page: '/inside-the-old-west/' },
  { id: 'whale', short: 'Blue Whale', page: '/inside-a-blue-whale/' }
];

export const WORLDS = {
  body: {
    id: 'body', name: 'The Human Body', short: 'Human Body', page: '/human-body/',
    blurb: 'You are a red blood cell. Ride from your birthplace in the bone marrow through the heart, lungs, brain, liver, kidneys and all the way to your toes.',
    introTitle: 'You are a red blood cell',
    introBody: 'You were just born in the bone marrow. Real red blood cells visit one organ per lap, then head back to the heart. This guided ride is your all-access pass.',
    introFun: "Hi, I'm Plip, a platelet. I patch leaks. Today I'm your tour guide. Stay in the middle of the vessel!",
    lap: true, lapDone: 'At rest, your blood makes about one full trip around your body every minute, day and night, for your whole life.',
    path: () => loop(118, 92, 7, 0.6), tubeRadius: 3.2, chamberRadius: 11.5, radial: 20, pattern: 'organic', pulse: true,
    fog: '#4d0f19', fogDensity: 0.028, hemi: ['#ffd6dc', '#4a0a12'], lamp: '#ffe2e2', rim: '#e0566a', membrane: '#c0405a', accent: '#ff9aa8', uiAccent: '#d6204a',
    gradient: [[0, '#8c1a2b'], [0.29, '#8c1a2b'], [0.34, '#e23a4c'], [0.93, '#e23a4c'], [0.975, '#8c1a2b'], [1, '#8c1a2b']],
    guide: { name: 'Plip', shape: 'disc', color: 0xf3c94e },
    audio: { whoosh: 420, drone: 55, heartbeat: true, sparkle: 'none' },
    particles: [
      { type: 'rbc', count: 210, size: 0.5, colorByU: true, colorMul: 1.05, rough: 0.35, emissive: 0x3a0008, emissiveIntensity: 0.4 },
      { type: 'ico', count: 55, size: 0.14, color: 0xf3d27a, emissive: 0x6b5410, flowMul: 1.1 },
      { type: 'sphere', count: 60, size: 0.05, color: 0xfff1d6, opacity: 0.55, emissive: 0x332211 }
    ],
    events: [{ u: 0.625, gen: 'chase', pal: [0xf4f1ea, 0x7bc96f] }],
    map: { draw: bodyMap, stops: [[0.43, 0.62], [0.46, 0.33], [0.36, 0.29], [0.55, 0.34], [0.5, 0.07], [0.42, 0.43], [0.57, 0.47], [0.4, 0.95]], get route() { return this.stops; } },
    stops: [
      { title: 'Bone Marrow: where you were born', gen: 'lattice', pal: [0xf2e4cf, 0xff7f96],
        facts: ['Red blood cells are made in red bone marrow, the soft tissue inside bones like your hips, ribs, spine and breastbone.',
          'Your body makes roughly 2 million new red blood cells every second.',
          'As it matures, a red blood cell pushes out its nucleus. That leaves more room for hemoglobin, the protein that carries oxygen.',
          'An adult skeleton has 206 bones. Bone marrow also makes white blood cells and platelets.'],
        fun: "Welcome to the world, rookie! You're only about 7 micrometers wide. That's 10 of you across a human hair." },
      { title: 'The Heart: right side', gen: 'valves', pal: [0xb0182e, 0xffd0d8],
        facts: ['Your heart has four chambers. The right side pumps blood to the lungs. The left side pumps it to the rest of your body.',
          'At rest, an adult heart pumps about 5 liters (over 5 quarts) of blood every minute.',
          'That adds up to about 100,000 heartbeats every day.',
          "The 'lub-dub' sound is heart valves snapping shut so blood can only flow one way."],
        fun: 'Hold on to your hemoglobin. This pump never takes a day off!' },
      { title: 'The Lungs: alveoli', gen: 'spheres', pal: [0xffb3c1, 0xd6283c],
        facts: ['Your lungs hold hundreds of millions of tiny air sacs called alveoli, each wrapped in a net of capillaries.',
          'Oxygen passes into your blood through walls far thinner than a human hair.',
          'Each red blood cell carries about 270 million hemoglobin molecules, and each one can hold up to four oxygen molecules.',
          'Carbon dioxide moves the other way and leaves your body when you breathe out.'],
        fun: 'Deep breath! See how you just turned bright red? Fresh oxygen looks great on you.' },
      { title: 'The Heart: left side', gen: 'valves', pal: [0xc81e36, 0xffe1e6],
        facts: ['The left ventricle has the thickest muscle wall in the heart because it pushes blood out to your whole body.',
          'From here, blood rushes into the aorta, the largest artery, about an inch (2.5 cm) wide.',
          'Oxygen-rich blood is bright red. Oxygen-poor blood is a darker red. Blood is never actually blue.'],
        fun: 'Next stop: everywhere. Pick a lane!' },
      { title: 'The Brain: neurons', gen: 'branches', pal: [0xc9b6ff, 0x7df9ff],
        facts: ['Your brain has about 86 billion neurons, the nerve cells that send signals.',
          "It's only about 2% of your body weight, but it uses about 20% of your body's energy at rest.",
          'The blood-brain barrier is a tight filter that controls what can pass from your blood into brain tissue.',
          'The fastest nerve signals travel about 120 meters per second. That is over 250 miles per hour!'],
        fun: 'Shhh. Thinking in progress.', radius: 12.5 },
      { title: 'The Liver: lobules', gen: 'hex', pal: [0xa0522d, 0xffd27f],
        facts: ['Your liver is your largest internal organ, about 3 pounds (1.4 kg) in an adult.',
          'It cleans your blood, stores energy as glycogen and makes bile to help digest fats.',
          'It is built from tens of thousands of tiny, roughly six-sided units called lobules.',
          'The liver can regrow lost tissue. It is one of the few organs that can regenerate.'],
        fun: "The liver has hundreds of jobs. It's basically the body's overworked office manager." },
      { title: 'The Kidneys: nephrons', gen: 'loops', pal: [0xff9a76, 0xffe08a],
        facts: ['Each kidney has about a million tiny filters called nephrons.',
          'Together, your kidneys filter about 180 liters (around 48 gallons) of fluid from your blood every day.',
          'Most of it gets reabsorbed. Only about 1 to 2 liters leaves your body as urine.',
          'Kidneys also help control blood pressure and signal your bone marrow to make more red blood cells.'],
        fun: "Relax. You're too big to slip through the filter. The good stuff stays in." },
      { title: 'Capillaries: way down in the toes', gen: 'branches', pal: [0xff6b7d, 0xffd1d8],
        facts: ['Capillaries are so narrow that red blood cells pass through them in single file.',
          'Your flexible, donut-like shape lets you bend and fold to squeeze through.',
          'Laid end to end, your blood vessels would stretch for many thousands of miles. A classic estimate is about 60,000 miles, though newer estimates are lower.',
          'A red blood cell lives about 120 days. Then old cells are recycled, mostly by the spleen and liver.'],
        fun: 'Single file, please! Oxygen delivered. You are welcome, toes.', opts: {} }
    ]
  },

  tree: {
    id: 'tree', name: 'Inside a Tree', short: 'Tree', page: '/inside-a-tree/',
    blurb: 'You are a drop of water. Get pulled from the soil up through the trunk, into a leaf, out into the sky, and back down as rain.',
    introTitle: 'You are a drop of water',
    introBody: 'Trees move enormous amounts of water from their roots to their leaves without a single pump. Ride along and find out how.',
    introFun: "Hey, I'm Drip. I've been rain, a river and a snowflake. Today I'm a tree. Let's go up!",
    path: () => loop(86, 70, 9, 1.7), tubeRadius: 3.2, chamberRadius: 11, radial: 16, pattern: 'fiber', pulse: false,
    fog: '#6c6a40', fogDensity: 0.026, hemi: ['#f3ffe0', '#3d2b17'], lamp: '#fff6dc', rim: '#c9a36a', membrane: '#4f8f5a', accent: '#d9f2a6', uiAccent: '#2f8f3a',
    gradient: [[0, '#a5774a'], [0.083, '#a5774a'], [0.25, '#d8b273'], [0.417, '#c4955a'], [0.583, '#4cc256'], [0.75, '#9ade73'], [0.917, '#9ad8ff'], [1, '#a5774a']],
    guide: { name: 'Drip', shape: 'drop', color: 0x5bc0ff },
    audio: { whoosh: 900, drone: 98, heartbeat: false, sparkle: 'chime' },
    particles: [
      { type: 'drop', count: 200, size: 0.2, color: 0x8fdcff, opacity: 0.8, emissive: 0x1f6fb0, emissiveIntensity: 0.5, rough: 0.1 },
      { type: 'box', count: 50, size: 0.1, color: 0xe6cf8a, emissive: 0x5a4510 }
    ],
    map: { draw: treeMap, stops: [[0.5, 0.9], [0.5, 0.62], [0.53, 0.45], [0.68, 0.24], [0.8, 0.32], [0.25, 0.08]], get route() { return this.stops; } },
    stops: [
      { title: 'Soil and root hairs', gen: 'branches', pal: [0xf1e6d0, 0xfff7c2],
        facts: ['Roots soak up water through millions of tiny root hairs. Each one is part of a single cell that grows out sideways.',
          'Water moves into the root by osmosis, from the wetter soil toward the drier inside of the root.',
          'Roots also take in dissolved minerals like nitrogen, phosphorus and potassium.',
          'Many trees team up with fungi underground. The fungi help gather water and nutrients in exchange for sugar from the tree.'],
        fun: "It's dark, damp and crowded down here. My kind of party." },
      { title: 'The xylem highway', gen: 'pillars', pal: [0xc9a36a, 0x9fe0ff], opts: { hollow: true, tall: 7, count: 70 },
        facts: ['Xylem is a bundle of hollow tubes. They are made from cells that died and left open pipes behind.',
          'No pump pushes water up. It gets pulled up as water evaporates from the leaves. This is called transpiration.',
          'Water molecules cling to each other (cohesion) and to the tube walls (adhesion), so they form an unbroken chain.',
          'This pull can lift water over 100 meters (330 feet) to the tops of the tallest coast redwoods.'],
        fun: 'Going up! No elevator, no stairs, just teamwork.' },
      { title: 'Rings and bark', gen: 'rings', pal: [0xb48a55, 0xe5c48f], opts: { count: 14, flat: true },
        facts: ['A tree grows wider each year by adding a new layer of wood just under the bark.',
          'In places with seasons, each year usually leaves one visible ring. Counting rings estimates a tree\'s age.',
          'Phloem, a living layer just under the bark, carries sugar made in the leaves down to the roots.',
          'Bark protects the tree from insects, disease, weather and even fire.'],
        fun: 'Tree birthdays are written in wood. No candles, thank goodness.' },
      { title: 'Inside a leaf', gen: 'hex', pal: [0x4cbf56, 0xb7ff7a], opts: { dotSize: 0.32 },
        facts: ['Leaf cells are packed with chloroplasts, tiny green structures where photosynthesis happens.',
          'Using energy from sunlight, they turn carbon dioxide and water into sugar and release oxygen.',
          'Chlorophyll looks green because it absorbs mostly red and blue light and reflects green light.',
          'Photosynthesis by plants, algae and tiny ocean life makes the oxygen we breathe.'],
        fun: 'Sunlight in, sugar out. Plants have run on solar power forever.' },
      { title: 'Stomata: the exit doors', gen: 'spheres', pal: [0x9be07a, 0x3f9d3a], opts: { count: 30, opacity: 0.85, net: false },
        facts: ['Stomata are tiny pores, mostly on the underside of leaves. Two guard cells open and close each one.',
          'They let carbon dioxide in and let oxygen and water vapor out.',
          'A large oak tree can release about 40,000 gallons of water into the air in a year.',
          'On hot, dry days plants close their stomata to save water.'],
        fun: 'This is my stop. Time to evaporate. See you in the clouds!' },
      { title: 'Up into the clouds', gen: 'spheres', pal: [0xffffff, 0xcfeaff], opts: { count: 60, opacity: 0.55, net: false, breath: 0.4 },
        facts: ['Water vapor rises, cools and condenses onto tiny specks of dust, forming cloud droplets.',
          'When droplets join together and get heavy enough, they fall as rain or snow.',
          'Earth\'s water keeps cycling. The water in your glass has been moving around the planet for billions of years.',
          'Back on the ground, water soaks into the soil and the trip starts all over again.'],
        fun: 'Wheee! Gravity: the original water slide.' }
    ]
  },

  volcano: {
    id: 'volcano', name: 'Inside a Volcano', short: 'Volcano', page: '/inside-a-volcano/',
    blurb: 'You are a drop of magma. Rise from deep in the mantle, erupt from the crater, flow as lava and cool into brand-new rock.',
    introTitle: 'You are a drop of magma',
    introBody: 'Deep below the surface it is hot, crowded and under huge pressure. Ride up through a volcano and watch new land being made. No flashing lights, just a slow, steady glow.',
    introFun: "I'm Ember. I'm hot-headed, but I mean well. Buckle up!",
    path: () => loop(86, 70, 10, 2.4), tubeRadius: 3.2, chamberRadius: 11.5, radial: 16, pattern: 'lava', pulse: false,
    fog: '#2e0f07', fogDensity: 0.03, hemi: ['#ffd7a8', '#2a0c05'], lamp: '#ffd2a1', rim: '#5a3a30', membrane: '#7a2a12', accent: '#ffb347', uiAccent: '#d9480f',
    gradient: [[0, '#6b2a14'], [0.083, '#7a2a12'], [0.25, '#b8400e'], [0.417, '#d4560f'], [0.583, '#e88a2c'], [0.75, '#b8400e'], [0.917, '#4a3830'], [1, '#6b2a14']],
    guide: { name: 'Ember', shape: 'ember', color: 0xff7a1a },
    audio: { whoosh: 160, drone: 41, heartbeat: false, sparkle: 'bubble' },
    particles: [
      { type: 'sphere', count: 150, size: 0.32, color: 0xffa040, emissive: 0xff5a00, emissiveIntensity: 1.1, rough: 0.6 },
      { type: 'ico', count: 40, size: 0.22, color: 0x7aa04a, emissive: 0x1a2a0a }
    ],
    map: { draw: volcanoMap, stops: [[0.5, 0.94], [0.5, 0.74], [0.5, 0.46], [0.5, 0.2], [0.74, 0.32], [0.9, 0.44]], get route() { return this.stops; } },
    stops: [
      { title: 'Deep in the mantle', gen: 'crystals', pal: [0x6fa34a, 0xffb347],
        facts: ["Earth's mantle is mostly solid rock, but over millions of years it slowly flows, like extremely thick putty.",
          'Mantle rock is rich in olivine, a green mineral.',
          'Magma forms where rock partly melts. That can happen when pressure drops, when water is added, or above hot plumes rising from deep inside Earth.',
          'The Hawaiian Islands formed as the Pacific Plate slid over one of these hotspots.'],
        fun: 'The pressure down here is intense. Same, honestly.' },
      { title: 'The magma chamber', gen: 'spheres', pal: [0xff8a2a, 0xffd27a], opts: { count: 40, opacity: 0.75, net: false, rise: 0.6, ei: 0.9 },
        facts: ['A magma chamber is a large underground zone of molten and partly molten rock.',
          'Magma holds dissolved gases like water vapor, carbon dioxide and sulfur dioxide.',
          'Magma is less dense than the solid rock around it, so it tends to rise.',
          'Scientists watch for rising magma by tracking small earthquakes and the ground swelling upward.'],
        fun: "It's like a shaken soda bottle. Don't open it yet!" },
      { title: 'The conduit', gen: 'spheres', pal: [0xffc06a, 0xff6a1a], opts: { count: 50, opacity: 0.6, net: false, rise: 1.4, ei: 0.8 },
        facts: ['The conduit is the pipe that carries magma up to the surface.',
          'As magma rises and pressure drops, dissolved gases form bubbles, just like opening a soda.',
          'Runny magma with little gas usually erupts gently. Thick magma full of gas can erupt explosively.'],
        fun: 'Next floor: daylight!' },
      { title: 'The eruption', gen: 'fountain', pal: [0xffb347, 0x3b2a24], radius: 13,
        facts: ['Once magma reaches the surface, it is called lava.',
          "Basalt lava, like Hawaii's, erupts at about 1,100 to 1,200 °C (around 2,000 to 2,200 °F).",
          'Volcanoes also release gas, ash and steam. Most volcanic gas is water vapor.',
          'Earth has about 1,350 potentially active volcanoes on land, plus many more on the seafloor.'],
        fun: 'Ta-da! Totally worth the wait.' },
      { title: 'Lava flows and lava tubes', gen: 'crystals', pal: [0x5a3a30, 0xff7a1a], opts: { count: 45, ei: 0.25 },
        facts: ['Smooth, ropy lava is called pāhoehoe. Rough, jagged lava is called ʻaʻā. Both names come from the Hawaiian language.',
          'When the top of a lava flow crusts over, lava can keep flowing underneath through a lava tube.',
          'The crust insulates the lava, so it can travel for miles and stay hot.'],
        fun: "I'm cooling down. Finally, some chill." },
      { title: 'New rock and the rock cycle', gen: 'crystals', pal: [0x3a3330, 0xc2410c], opts: { count: 70, ei: 0.15 },
        facts: ['Lava cools into igneous rock. Fast cooling makes fine-grained rock like basalt, or even glassy obsidian.',
          'Over time, rock breaks down into sediment, which can be pressed into new sedimentary rock.',
          'Where tectonic plates sink back into the mantle, rock can melt again and the cycle starts over.',
          "Kīlauea's 2018 eruption added about 875 acres of brand-new land to Hawaii's Big Island."],
        fun: 'Rock today, magma tomorrow. Recycling at its finest.' }
    ]
  },

  phone: {
    id: 'phone', name: 'Inside a Smartphone', short: 'Smartphone', page: '/inside-a-smartphone/',
    blurb: 'You are an electric signal. Leave the battery, race across the circuit board, through the processor and memory, light up the screen and fly out the antenna.',
    introTitle: 'You are an electric signal',
    introBody: 'Every tap, photo and message is a flood of electric signals inside your phone. Shrink down and ride one through the hardware.',
    introFun: "I'm Zip, an electron. I'm actually pretty slow. The message I carry? Super fast. You'll see.",
    path: () => loop(86, 70, 4, 3.1), tubeRadius: 3.2, chamberRadius: 11.5, radial: 16, pattern: 'circuit', pulse: false,
    fog: '#0c2c3a', fogDensity: 0.026, hemi: ['#e6fbff', '#0a1c2a'], lamp: '#e9fbff', rim: '#d9a520', membrane: '#1b6f8a', accent: '#ffd34d', uiAccent: '#0e7fa6',
    gradient: [[0, '#0f7a4c'], [0.083, '#0f7a4c'], [0.25, '#0b6a66'], [0.417, '#1f3f9e'], [0.583, '#4a2a9a'], [0.75, '#1f4aa8'], [0.917, '#0a6f86'], [1, '#0f7a4c']],
    guide: { name: 'Zip', shape: 'orb', color: 0x45fff0 },
    audio: { whoosh: 1400, drone: 110, heartbeat: false, sparkle: 'bleep' },
    particles: [
      { type: 'sphere', count: 200, size: 0.13, color: 0x9ffff6, emissive: 0x22ffee, emissiveIntensity: 1.3 },
      { type: 'box', count: 50, size: 0.22, color: 0xffd34d, emissive: 0x7a5a00, emissiveIntensity: 0.8 }
    ],
    map: { draw: phoneMap, stops: [[0.5, 0.64], [0.33, 0.42], [0.5, 0.35], [0.66, 0.42], [0.5, 0.15], [0.5, 0.05]], get route() { return this.stops; } },
    stops: [
      { title: 'The battery', gen: 'ions', pal: [0x8fa3b8, 0xd7b46a],
        facts: ['Most phones run on a lithium-ion battery.',
          "When the battery powers your phone, lithium ions move inside it while electrons flow out through the phone's circuits.",
          'Charging pushes the ions back the other way, storing energy for later.',
          'Batteries slowly lose capacity over many charge cycles. That is why older phones die faster.'],
        fun: 'Fully charged and ready to zoom!' },
      { title: 'The circuit board', gen: 'pillars', pal: [0x2a3a4a, 0xffd34d], opts: { box: true, metal: 0.5, rough: 0.3, tall: 2.5, count: 70 },
        facts: ["A phone's main board links every part with thin copper paths called traces.",
          'Here is the surprise: each electron drifts slowly, often less than a millimeter per second.',
          'But the electrical signal itself moves through the circuit at a large fraction of the speed of light.',
          "It's like a hose already full of water. Turn on the tap and water comes out the other end right away."],
        fun: "I'm slow, but my message is fast. Long story." },
      { title: 'The processor', gen: 'pillars', pal: [0x3b4f7a, 0x7df9ff], opts: { box: true, metal: 0.6, rough: 0.25, tall: 5, count: 110 },
        facts: ['A modern phone processor packs roughly 15 to 20 billion transistors onto a chip about the size of a fingernail.',
          'Each transistor is a tiny switch. On means 1, off means 0.',
          'Processor speeds are measured in gigahertz: billions of cycles every second.',
          'Transistors are so small that more than a thousand could sit side by side across a human hair.'],
        fun: 'Billions of switches, and not one of them is a light switch.' },
      { title: 'Memory and storage', gen: 'grid', pal: [0xb48cff, 0x5b2bbf], opts: { n: 34, cell: 0.55 },
        facts: ['Phones store your photos, apps and messages in flash memory, which keeps data even with the power off.',
          'Flash memory traps tiny amounts of electric charge in cells to stand for 1s and 0s.',
          'RAM is short-term working memory the processor uses while apps are open.',
          'A single photo can take millions of bytes. Each byte is 8 bits, eight tiny 1s and 0s.'],
        fun: "Everything you've ever saved is just a very organized pile of 1s and 0s." },
      { title: 'The screen', gen: 'grid', pal: [0xffffff, 0xffffff], opts: { rgb: true, n: 36, cell: 0.32 },
        facts: ['Your screen is made of millions of pixels. Many phones have around 3 million.',
          'Each pixel has red, green and blue parts called subpixels. Mixing them makes every color you see.',
          'In an OLED screen, each subpixel makes its own light, and black pixels simply turn off.',
          'A touchscreen senses the tiny electric charge in your fingertip.'],
        fun: "Red, green, blue. That's the whole rainbow trick." },
      { title: 'The antenna', gen: 'rings', pal: [0x7df9ff, 0xffffff], opts: { count: 10, flat: true, expand: true, opacity: 0.9, ei: 1.0 },
        facts: ['Phones talk to cell towers and Wi-Fi routers using radio waves.',
          'Radio waves travel at the speed of light, about 186,000 miles (300,000 km) per second.',
          'A phone has several antennas for cellular, Wi-Fi, Bluetooth and GPS.',
          'GPS works by timing signals from satellites orbiting about 12,550 miles (20,200 km) up.'],
        fun: 'Message sent at the speed of light. Showoff mode: on.' }
    ]
  }
};
