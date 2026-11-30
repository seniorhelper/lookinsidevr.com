// Volcano world: v3 game layer data (missions, badge, one quiz per stop, find-target facts).
// Every fact here is listed with its source in FACTS-SOURCES.md.
export const MISSIONS = [
  { id: 'hot', title: 'Find 5 hot spots', kind: 'find', tag: 'hot', count: 5, short: 'Hot' },
  { id: 'rock', title: 'Collect 5 rock samples', kind: 'find', tag: 'rock', count: 5, short: 'Rocks' },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5, short: 'Quiz' }
];
export const BADGE = { title: 'Junior Volcanologist', line: 'You rode from the magma chamber to the sea and back.' };

// one per stop, same order as the stops
export const QUIZ = [
  { q: 'Why does magma rise up through the ground?', choices: ['Lighter than nearby rock', 'The wind pushes it', 'The Moon pulls it'], answer: 0,
    why: 'Magma is less dense than the solid rock around it, so it tends to rise, a bit like a cork in water.' },
  { q: 'What happens to the gas in magma as it rises?', choices: ['It turns to ice', 'It forms bubbles', 'It disappears'], answer: 1,
    why: 'As the pressure drops, the dissolved gas comes out as bubbles, just like opening a soda.' },
  { q: 'What is a fumarole?', choices: ['A kind of lava rock', 'A volcano scientist', 'A vent for gas and steam'], answer: 2,
    why: 'A fumarole is an opening in the ground that lets volcanic gas and steam escape.' },
  { q: 'What do we call magma once it reaches the surface?', choices: ['Ash', 'Lava', 'Sand'], answer: 1,
    why: 'Molten rock is called magma underground and lava once it comes out at the surface.' },
  { q: 'What is smooth, ropy lava called?', choices: ['Pāhoehoe', 'ʻAʻā', 'Obsidian'], answer: 0,
    why: 'Pāhoehoe is smooth and ropy. ʻAʻā is rough and jagged. Both names come from the Hawaiian language.' },
  { q: 'What makes lava crack into tall columns?', choices: ['Ocean waves', 'Earthquakes', 'Cooling lava shrinking'], answer: 2,
    why: 'As a thick lava flow cools, it shrinks and cracks into columns, often with six sides.' },
  { q: 'Which green mineral is common in the mantle?', choices: ['Quartz', 'Olivine', 'Gold'], answer: 1,
    why: 'Mantle rock is rich in olivine, a green mineral. Gem-quality olivine is called peridot.' }
];

// find-target labels and facts (tag 'hot' = hot spots, 'rock' = rock and mineral samples)
export const T = {
  lake: { tag: 'hot', label: 'Lava lake', fact: 'A lava lake is a pool of molten lava inside a crater or vent. Kīlauea in Hawaii held one for about 10 years.' },
  fumarole: { tag: 'hot', label: 'Fumarole', fact: 'Gas from a fumarole can be much hotter than boiling water. Scientists sample it to check on the volcano.' },
  fountain: { tag: 'hot', label: 'Lava fountain', fact: 'Gas bursting out of runny lava can throw it high into the air. That is a lava fountain.' },
  river: { tag: 'hot', label: 'Lava river', fact: 'Lava glows yellow-orange when it is hottest. It turns red, then black, as it cools.' },
  entry: { tag: 'hot', label: 'Ocean entry', fact: 'Where lava meets the sea, a white cloud called laze rises. It carries stinging acid, so people keep away.' },
  sulfur: { tag: 'rock', label: 'Sulfur crystals', fact: 'Bright yellow sulfur crystals grow where hot volcanic gas cools around a vent.' },
  obsidian: { tag: 'rock', label: 'Obsidian', fact: 'Obsidian is natural volcanic glass. It forms when lava cools so fast that crystals cannot grow.' },
  stalactite: { tag: 'rock', label: 'Lava stalactite', fact: 'Drips of molten rock can harden on a lava tube ceiling into stalactites, sometimes called lavacicles.' },
  columns: { tag: 'rock', label: 'Basalt columns', fact: "Giant's Causeway in Northern Ireland has about 40,000 basalt columns like these." },
  olivine: { tag: 'rock', label: 'Olivine', fact: 'Some Hawaiian beaches have green sand made of tiny olivine crystals.' }
};
