// Stops, quiz questions, missions and find-by-looking facts for "Inside a Garden". Sources: FACTS-SOURCES.md.
export const STOPS = [
  { title: 'Down in the dirt', kicker: 'Stop 1 · You are 1 cm tall', pal: [0x6b4a2c, 0x7fae4a],
    facts: ['You are about as tall as a fingernail is wide. Every crumb of soil is a boulder and every grass blade is a tower.', 'One teaspoon of soil can hold more microbes than there are people on Earth.', 'Most of the life in soil is in the top 5 centimeters (2 inches), right under you.', 'Look to your side: a ground beetle is out for its morning walk.'],
    fun: 'Good morning! Watch your step. Actually, watch everyone else\'s step.',
    quiz: { q: 'What can one teaspoon of soil hold?', choices: ['More microbes than people on Earth', 'About a hundred microbes', 'No living things'], answer: 0, why: 'A single teaspoon can hold more microbes than there are people on the planet.' } },
  { title: 'The grass forest', kicker: 'Stop 2 · Fake bee', pal: [0x5f8a32, 0xe0b030],
    facts: ['That is not a bee hanging in the air. It is a hoverfly, also called a flower fly.', 'It looks like a bee but has one pair of wings. Bees have two pairs.', 'Look for the other clues: very big eyes and short, stubby antennae.', 'The young of many hoverflies eat aphids, which makes them garden helpers.'],
    fun: 'Stripes like a bee, but only a fly. Best costume in the garden.',
    quiz: { q: 'How many pairs of wings does a hoverfly have?', choices: ['One', 'Two', 'Four'], answer: 0, why: 'Flies have one pair of wings. Bees have two pairs.' } },
  { title: 'The ant highway', kicker: 'Stop 3 · Two-way traffic', pal: [0x7a3b22, 0xc7a06a],
    facts: ['Two lanes, no traffic lights. The ants in one lane are carrying bits of leaf.', 'Aphids make a sugary waste called honeydew, and some ants love it.', 'In return, ants protect the aphids and even carry them from plant to plant.'],
    fun: 'They herd aphids for dessert. Tiny cowboys.',
    quiz: { q: 'What sweet stuff do some ants collect from aphids?', choices: ['Honeydew', 'Nectar', 'Honey'], answer: 0, why: 'Honeydew is the sugary waste aphids make. Ants eat it and guard the aphids.' } },
  { title: 'Under the leaf litter', kicker: 'Stop 4 · Crustaceans on land', pal: [0x8a5a2a, 0x6d6a66],
    facts: ['The little gray armored animals are pillbugs. They are not insects. They are crustaceans, closer to shrimp and lobsters.', 'They breathe with gills that must stay damp, so they love wet, shady places.', 'A pillbug can roll into a ball. A sowbug, its cousin, cannot.', 'Pillbugs and earthworms recycle dead leaves. Worm tunnels let water and roots move through the soil.', 'Look past them. That big quiet boulder with golden eyes is a toad.'],
    fun: 'Lobster cousins, living under your flower pot.',
    quiz: { q: 'What is a pillbug related to?', choices: ['Shrimp and lobsters', 'Beetles', 'Spiders'], answer: 0, why: 'Pillbugs are land crustaceans, and they even breathe with gills.' } },
  { title: 'The ladybug and the aphids', kicker: 'Stop 5 · Up the stem', pal: [0xc0281c, 0x86b04a],
    facts: ['You are climbing a plant stem. The small green insects on it are aphids. They drink the plant\'s juices.', 'Climbing up below them is a ladybug, also called a lady beetle.', 'One lady beetle can eat about 50 aphids a day, and around 5,000 in its lifetime.'],
    fun: 'An all-you-can-eat salad bar, where the salad has legs.',
    quiz: { q: 'About how many aphids can a lady beetle eat in a day?', choices: ['50', '5', '500'], answer: 0, why: 'About 50 a day, and around 5,000 in its lifetime.' } },
  { title: 'The snail on the leaf', kicker: 'Stop 6 · Thousands of teeth', pal: [0xa07a48, 0x6fa03c],
    facts: ['A garden snail glides across the leaf on one muscular foot, with waves of muscle and a layer of mucus.', 'It eats with a radula: a ribbon covered in thousands of tiny teeth that scrapes up food.', 'Watch its eye stalks bend and turn. A green caterpillar shares the same leaf.'],
    fun: 'No rush. Seriously, there is no rush here at all.',
    quiz: { q: 'What does a snail scrape its food with?', choices: ['A radula', 'A beak', 'Its foot'], answer: 0, why: 'The radula is a ribbon with thousands of microscopic teeth.' } },
  { title: 'The dewy web', kicker: 'Stop 7 · Stronger than it looks', pal: [0xdfe8dc, 0x9a6a3a],
    facts: ['Morning dew hangs on an orb web. The spider sits in the middle, waiting for a tremble.', 'Orb webs also carry their own tiny sticky droplets of glue along the thread.', 'Spider silk is among the strongest natural materials known.', 'Spiders make silk in their abdomen, and can make several different kinds.'],
    fun: 'She is not interested in you. You are far too big to wrap.',
    quiz: { q: 'What catches insects on an orb web?', choices: ['Tiny droplets of glue', 'Little hooks', 'Dew'], answer: 0, why: 'The thread carries tiny sticky droplets of glue.' } },
  { title: 'The bumblebee on the daisy', kicker: 'Stop 8 · A flower made of flowers', pal: [0xf4f0e4, 0xe0a81c],
    facts: ['A daisy is not one flower. It is well over a hundred tiny flowers packed together.', 'Each white "petal" is a flower, and the yellow center is made of many more.', 'A bumblebee beats its wings 130 times a second or more. On some flowers the shaking knocks pollen loose. That is buzz pollination.'],
    fun: 'Fluffy, loud, and covered in lunch.',
    quiz: { q: 'What is a daisy really?', choices: ['Many tiny flowers packed together', 'One big flower', 'A kind of leaf'], answer: 0, why: 'The white rays and the yellow center are all separate little flowers.' } },
  { title: 'The butterfly', kicker: 'Stop 9 · Clear wings, colored scales', pal: [0xe07a1c, 0xe39ac0],
    facts: ['Under its colors, a butterfly\'s wing is clear. Thousands of tiny scales give it the pattern.', 'Many butterflies taste with their feet. That is how they check a plant.', 'This is a monarch. Watch it slowly open and close its wings.'],
    fun: 'Imagine tasting everything you step on. No, thank you.',
    quiz: { q: 'What do many butterflies taste with?', choices: ['Their feet', 'Their wings', 'Their eyes'], answer: 0, why: 'They have taste sensors on their feet, so landing on a plant is like a taste test.' } },
  { title: 'Above the garden', kicker: 'Stop 10 · Almost half a meter up', pal: [0x7fb0e0, 0x8fbf4a],
    facts: ['You are flying above the flowers now, almost half a meter above the soil. The dirt trail is far below, and a dragonfly circles in front of you.', 'About 70 percent of flowering plants need help moving pollen from plant to plant.', 'Most butterflies top out at around 12 miles per hour (19 kilometers per hour).', 'Next, we glide back down through the grass to where we began.'],
    fun: 'All of this fits in one flower bed.',
    quiz: { q: 'About how many flowering plants need help moving pollen?', choices: ['70 percent', '10 percent', 'None of them'], answer: 0, why: 'About 70 percent of flowering plants need a hand with pollination.' } }
];
export const MISSIONS = [
  { id: 'ground', title: 'Find 3 animals on the ground', kind: 'find', tag: 'ground', count: 3, short: 'Ground crew' },
  { id: 'plant', title: 'Find 3 animals living on plants', kind: 'find', tag: 'plant', count: 3, short: 'Plant life' },
  { id: 'air', title: 'Find 3 flying insects', kind: 'find', tag: 'air', count: 3, short: 'Flyers' },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5, short: 'Quiz' }
];
export const BADGE = { title: 'Junior Garden Explorer', line: 'You crossed the soil, climbed the stems and flew over the flowers at bug size.' };
// matched by the start of the target id that the animals report
export const FINDS = {
  beetle: ['ground', 'Ground beetle', 'Look at its long legs. This beetle walks the soil on foot.'], ants: ['ground', 'Ant trail', 'Some ants guard aphids in return for sugary honeydew.'], lice: ['ground', 'Pillbugs', 'Pillbugs are crustaceans that breathe with gills.'], louse: ['ground', 'Pillbugs', 'Pillbugs are crustaceans that breathe with gills.'], worm: ['ground', 'Earthworm', 'Worm tunnels help water and roots move through soil.'], toad: ['ground', 'Common toad', 'It sits so still that it looks like a stone.'],
  ladybug: ['plant', 'Ladybug', 'A lady beetle can eat about 50 aphids in a day.'], aphids: ['plant', 'Aphids', 'They drink plant juices and make sugary honeydew.'], snail: ['plant', 'Garden snail', 'It has thousands of tiny teeth on a ribbon called a radula.'], spider: ['plant', 'Orb-weaver spider', 'Spider silk is among the strongest natural materials.'], cat: ['plant', 'Caterpillar', 'It is busy on the leaf.'], dragonfly: ['air', 'Dragonfly', 'It circles in the open air on clear, net-veined wings.'], woodlouse: ['ground', 'Pillbugs', 'Pillbugs are crustaceans that breathe with gills.'], larva: ['plant', 'Caterpillar', 'It is busy on the leaf.'],
  hoverfly: ['air', 'Hoverfly', 'It looks like a bee, but it is a fly with one pair of wings.'], bee: ['air', 'Bumblebee', 'It beats its wings 130 times a second or more.'], bumble: ['air', 'Bumblebee', 'It beats its wings 130 times a second or more.'], butterfl: ['air', 'Butterfly', 'Tiny scales give its clear wings their colors.'], monarch: ['air', 'Monarch butterfly', 'Tiny scales give its clear wings their colors.'], sky: ['air', 'Butterfly', 'Most butterflies top out at around 12 miles per hour.']
};
