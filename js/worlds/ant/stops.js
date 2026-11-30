// Stops, quiz questions, missions and find-by-looking facts. Everything is verified (sources in FACTS-SOURCES.md),
// kid-friendly and worded conservatively. u = where the stop sits along the route (0..1).
export const STOPS = [
  { title: 'The nest disc', u: 0.0417,
    quiz: { q: 'Why do harvester ants clear the plants around their nest?', choices: ['So the sun keeps the nest warm and dry', 'So they can see farther', 'Because they eat the roots'], answer: 0, why: 'With no plants shading it, the nest sits in open sun and stays warm and dry.' },
    pal: [0xc9b39a, 0x8a2e14],
    facts: ['Red harvester ants live in dry grasslands and deserts of the southwestern United States and northern Mexico.',
      'They clear the plants from a wide circle around their nest. Out in the open sun, the nest stays warm and dry.',
      'A cleared nest circle can be anywhere from about 1 to 10 meters (3 to 35 feet) across, with fine gravel around the entrance.'],
    fun: 'Welcome to my neighborhood! At ant size, every pebble here is a boulder.' },
  { title: 'The foraging trail', u: 0.1779,
    quiz: { q: 'Which ants leave the nest first each morning?', choices: ['The queen', 'The patrollers', 'The larvae'], answer: 1, why: 'Patrollers check that it is safe. Foragers only go out after the patrollers come back.' },
    pal: [0x7e8a3c, 0xc89a5a],
    facts: ['Seeds are their main food. That is why they are called harvester ants.',
      'Each morning, patroller ants go out first. Foragers only head out after the patrollers come back safely.',
      'Foraging trails can stretch about 60 meters (200 feet) from the nest. For an ant, that is a very long walk.'],
    fun: 'The patrollers say the coast is clear. Time to go seed shopping!' },
  { title: 'A dew drop and a closer look', u: 0.3142,
    quiz: { q: 'What do ants smell with?', choices: ['Their feet', 'Their eyes', 'Their antennae'], answer: 2, why: 'An ant smells with its antennae. It can even tell what job another ant does by its scent.' },
    pal: [0xbfe3ff, 0x8a2e14],
    facts: ['Like every insect, an ant has six legs and three main body parts: the head, the middle section and the rear section, called the gaster.',
      'Red harvester ants have a "beard" of long hairs under the head, called a psammophore. It works like a basket for carrying sand, pebbles and seeds.',
      'Ants smell with their antennae. Harvester ants can even tell what job another ant has by the scent on its body.',
      'Foragers lose water out in the sun. They get water back from the seeds they eat.'],
    fun: 'Wave at my antennae! They are my nose and fingers, all in one.' },
  { title: 'Into the tunnels', u: 0.4708,
    quiz: { q: 'What do diggers use to carry sand out of the nest?', choices: ['A beard of long hairs under the head', 'Their back legs', 'Their wings'], answer: 0, why: 'The beard is called a psammophore. It works like a basket for sand, pebbles and seeds.' },
    pal: [0x8a5a3c, 0xe0c8a8],
    facts: ['Under the mound is a maze of tunnels and chambers. One harvester ant nest was reported to reach about 4.5 meters (15 feet) deep, with 436 chambers.',
      'In harvester ant nests that scientists have mapped, shafts slope down and the chambers branch off them as wide, flat rooms.',
      'Diggers carry sand and pebbles out of the nest, using the hair basket under their heads.'],
    fun: 'Mind your head. I dug this ceiling myself. Well, my sisters helped.' },
  { title: 'The seed granary', u: 0.6071,
    quiz: { q: 'What is the main food of harvester ants?', choices: ['Leaves', 'Seeds', 'Honey'], answer: 1, why: 'They gather seeds and store them in underground chambers. That is why they are called harvester ants.' },
    pal: [0xc89a5a, 0x6e4a2a],
    facts: ['Harvester ants store seeds in chambers inside the nest, like a pantry.',
      'They like small seeds, including grass seeds, wild sunflower and mesquite.',
      'Seed husks and other leftovers are carried out to a trash pile called the midden. Some workers spend their time on midden work.'],
    fun: 'Never go shopping hungry. Trust me. We have thousands of seeds down here.' },
  { title: 'The nursery', u: 0.7433,
    quiz: { q: 'Which list shows the four stages of an ant\'s life in order?', choices: ['Egg, larva, pupa, adult', 'Egg, pupa, larva, adult', 'Larva, egg, adult, pupa'], answer: 0, why: 'An ant starts as an egg, hatches into a larva, becomes a pupa, and then comes out as an adult.' },
    pal: [0xf7f3ea, 0xd8c09a],
    facts: ['Ants grow up in four stages: egg, larva, pupa and adult.',
      'Larvae cannot find food on their own. Workers feed them bits of seed, and the youngest larvae get food passed mouth to mouth.',
      'The hair basket under a worker\'s head also helps it carry eggs.'],
    fun: 'Shh. The pupae are napping. The larvae? Always hungry.' },
  { title: "The queen's chamber", u: 0.8796,
    quiz: { q: 'How many queens does a red harvester ant colony have?', choices: ['Hundreds', 'Ten', 'Just one'], answer: 2, why: 'One queen is the mother of every ant in the colony, and she can live 20 to 30 years.' },
    pal: [0xffc98a, 0x5a1a0c],
    facts: ['A red harvester ant colony has just one queen. She is the mother of every ant in the colony.',
      'She mates during one summer mating flight, then stores that sperm and uses it to lay eggs for the rest of her life.',
      'A queen can live 20 to 30 years, so her colony can too. A grown colony has about 10,000 workers.'],
    fun: 'Bow your antennae. That is Mom. She has been running this place for years.', radius: 12 }
];

// v3 game layer (WORLD-API "Game layer"). Missions are short and can all be finished in one ride.
export const MISSIONS = [
  { id: 'seeds', title: 'Find 3 seed piles', kind: 'find', tag: 'seed', count: 3 },
  { id: 'brood', title: 'Find the eggs, larvae and pupae', kind: 'find', tag: 'brood', count: 3 },
  { id: 'queen', title: 'Find the queen', kind: 'find', tag: 'queen', count: 1 },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5 }
];
export const BADGE = { title: 'Junior Myrmecologist', line: 'You explored a whole red harvester ant colony. A myrmecologist is a scientist who studies ants.' };
// things the rider can find by looking at them (label, fact); the world places them on the real props
export const FINDS = {
  seed: { label: 'Seed pile', fact: 'Harvester ants store seeds in chambers inside the nest, like a pantry.' },
  egg: { label: 'Egg pile', fact: 'Workers can carry eggs in the hair basket under their heads.' },
  larva: { label: 'Larvae', fact: 'Larvae cannot find food on their own. Workers feed them bits of seed.' },
  pupa: { label: 'Pupae', fact: 'A pupa is the stage between larva and adult. Ants grow up in four stages: egg, larva, pupa, adult.' },
  queen: { label: 'The queen', fact: 'A red harvester ant colony has just one queen. She is the mother of every ant here.' },
  midden: { label: 'The midden', fact: 'Seed husks and other leftovers are carried out to this trash pile, called the midden.' },
  dew: { label: 'Dew drop', fact: 'Foragers lose water out in the sun. They get water back from the seeds they eat.' },
  digger: { label: 'Diggers', fact: 'Diggers carry sand and pebbles out of the nest in the hair basket under their heads.' }
};
