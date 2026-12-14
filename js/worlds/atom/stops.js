// Stops, quiz questions, missions and find-by-looking facts. Every fact is checked against a real source
// (see FACTS-SOURCES.md), kid-friendly and worded carefully. Pictures of atoms are always "a way to picture it":
// the colors and shapes here are made up to help you imagine.
import { STOP_U } from './path.js';

export const STOPS = [
  { title: 'A pinch of salt', u: STOP_U[0],
    quiz: { q: 'What shape do grains of table salt tend to have?', choices: ['Spheres', 'Tiny cubes', 'Long needles'], answer: 1, why: 'The sodium and chloride in salt stack in a repeating cube pattern, so grains tend to grow as cubes.' },
    facts: ['Table salt is sodium chloride. It is made of two elements, sodium and chlorine.',
      'Look closely at table salt and the grains tend to be little cubes. That cube shape comes from the way its atoms are stacked.',
      'Atoms are tiny. A typical atom is about 0.0000002 millimeters across, so about 5 million of them side by side would make a line just 1 millimeter long.'],
    fun: "Hi! I'm Qubie, your pod's know-it-all. Well, know-most-of-it. Hold on, we're about to get very small!" },
  { title: 'Inside the salt crystal', u: STOP_U[1],
    quiz: { q: 'In a salt crystal, how many chloride neighbors does each sodium ion touch?', choices: ['Two', 'Six', 'Twelve'], answer: 1, why: 'Salt stacks in a cube pattern where each ion sits closest to six ions of the other kind.' },
    facts: ['In salt, each sodium atom gives one electron to a chlorine atom. That makes a positive sodium ion and a negative chloride ion, and opposite charges pull together.',
      'The ions stack in a repeating cube pattern. Each ion sits closest to six ions of the other kind: above, below, left, right, front and back.',
      'A chloride ion is about twice as wide as a sodium ion.',
      'Even in a solid, the ions are never still. They vibrate in place, and they vibrate more when the salt gets warmer.'],
    fun: "Real ions are packed tight. I spread them out so our pod fits. A way to picture it, not a map!" },
  { title: 'A drop of water', u: STOP_U[2],
    quiz: { q: 'What is one water molecule made of?', choices: ['1 oxygen, 2 hydrogen', '2 oxygen, 1 hydrogen', 'Sodium and chlorine'], answer: 0, why: 'Water is H2O: one oxygen atom joined to two hydrogen atoms, in a bent shape.' },
    facts: ['A water molecule is one oxygen atom and two hydrogen atoms. It is bent, with an angle of about 104.5 degrees.',
      'One side of a water molecule is a little positive and the other is a little negative. Neighboring molecules pull on each other with links called hydrogen bonds.',
      'When salt dissolves, water surrounds each ion. The positive sides of water molecules pull on chloride ions, and the negative sides pull on sodium ions.',
      'In a liquid, molecules are always moving and sliding past each other. The warmer the water, the faster they move.'],
    fun: 'Careful, it is crowded in here! Every one of these molecules is tumbling and bumping, all the time.' },
  { title: 'One atom: clouds of chance', u: STOP_U[3],
    quiz: { q: 'What shape is an s orbital?', choices: ['A ball', 'A dumbbell', 'A flat ring'], answer: 0, why: 's orbitals are spherical. p orbitals look like a dumbbell with two lobes.' },
    facts: ['Electrons do not circle the nucleus like tiny planets. An orbital is the space where an electron is most likely to be found, like a blurry cloud.',
      'An orbital marks the region where an electron spends about 90 to 95 percent of its time.',
      'Orbitals come in shapes. s orbitals are round like a ball, and p orbitals look like a dumbbell with two lobes. Each orbital holds at most two electrons.',
      'This is a sodium atom. It has 11 protons, so it also has 11 electrons. When salt forms, sodium gives one of them to chlorine.'],
    fun: 'See the slow sparkles? That is where an electron might turn up. Might! Electrons are slippery.' },
  { title: 'The empty atom', u: STOP_U[4],
    quiz: { q: 'If an atom were a football stadium, how big would its nucleus be?', choices: ['A marble', 'A car', 'Half the field'], answer: 0, why: 'The nucleus would be a marble on the 50-yard line, with the electrons spread out to fill the stadium.' },
    facts: ['If an atom were as big as a football stadium, its nucleus would be about the size of a marble sitting on the 50-yard line.',
      'Only about one part in a trillion of an atom\'s space has "stuff" in it. The rest is empty.',
      'The distance from the nucleus to the electrons is typically about 100,000 times the size of the nucleus itself.',
      'Almost all of an atom\'s mass is in its tiny nucleus. A proton is about 1,836 times heavier than an electron.'],
    fun: 'We have glided for ages and that tiny dot still looks small. Atoms are almost all empty. Spooky!' },
  { title: 'The nucleus', u: STOP_U[5],
    quiz: { q: 'What holds protons together in the nucleus?', choices: ['The strong force', 'Gravity', 'Magnets'], answer: 0, why: 'The strong force is about 100 times stronger than electromagnetism, so it beats the protons\' push apart.' },
    facts: ['A sodium nucleus has 11 protons and 12 neutrons. Protons carry a positive charge and neutrons carry no charge.',
      'The number of protons decides which element an atom is. Eleven protons means sodium, every time.',
      'Protons push each other apart, because like charges repel. The strong force holds them together anyway.',
      'The strong force is about 100 times stronger than electromagnetism, but it only works over very tiny distances, about 100,000 times smaller than an atom.'],
    fun: 'Warm ones are protons, cool ones neutrons. I picked the colors: real ones are far too small to see.' },
  { title: 'Inside a proton', u: STOP_U[6],
    quiz: { q: 'What quarks make up a proton?', choices: ['2 up and 1 down', '1 up and 2 down', '3 strange'], answer: 0, why: 'A proton is two up quarks and one down quark: +2/3 + 2/3 - 1/3 = +1.' },
    facts: ['A proton is made of three quarks: two up quarks and one down quark. A neutron is one up quark and two down quarks.',
      'An up quark has a charge of +2/3 and a down quark has -1/3. Add up a proton\'s quarks and you get +1.',
      'Quarks are held together by gluons, which carry the strong force. A quark has never been found on its own.',
      'Inside a proton, extra quarks and gluons keep popping in and out of existence. The way quarks and gluons interact gives a proton almost all of its mass.'],
    fun: 'Quark "colors" red, green and blue are just names, not real colors. Physicists love a nickname!' },
  { title: 'Quantum weirdness', u: STOP_U[7],
    quiz: { q: 'What builds up when electrons go through two slits one at a time?', choices: ['Stripes', 'One dot', 'A circle'], answer: 0, why: 'Each electron lands as one dot, but together the dots build stripes, an interference pattern like waves make.' },
    facts: ['Send electrons through two narrow slits, one at a time. Each lands as a single dot, but the dots slowly build up stripes, just like waves would.',
      'Electrons act like particles and also like waves. Scientists call this wave-particle duality.',
      'In 1927, Werner Heisenberg showed you cannot know exactly where a particle is and exactly how it is moving, both at once. This is the uncertainty principle.',
      'Tiny particles can sometimes slip through barriers they do not have the energy to climb over. This "tunneling" helps the Sun shine.'],
    fun: 'Time to grow back! I am almost certain you had fun. Well, uncertain. Heisenberg rules!' }
];

export const MISSIONS = [
  { id: 'ions', title: 'Find 3 ions in the salt crystal', kind: 'find', tag: 'ion', count: 3, short: 'Ions' },
  { id: 'clouds', title: 'Find 3 electron clouds', kind: 'find', tag: 'cloud', count: 3, short: 'Clouds' },
  { id: 'quarks', title: 'Find all 3 quarks in the proton', kind: 'find', tag: 'quark', count: 3, short: 'Quarks' },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5 }
];

export const BADGE = { title: 'Junior Quantum Physicist', line: 'You shrank from a salt grain to the inside of a proton and grew back again.' };

// things to find by looking at them. Keyed by kind (or by tag when there is no kind).
export const FINDS = {
  salt: { label: 'A salt grain', fact: 'Salt grains tend to be cubes because their atoms stack in a repeating cube pattern.' },
  na: { label: 'Sodium ion', fact: 'A sodium ion is positive because its atom gave one electron away to chlorine.' },
  cl: { label: 'Chloride ion', fact: 'A chloride ion is negative. It is about twice as wide as a sodium ion.' },
  mol: { label: 'Water molecule', fact: 'One oxygen and two hydrogen atoms, bent at about 104.5 degrees.' },
  hbond: { label: 'Hydrogen bond', fact: 'Water molecules pull on their neighbors with links called hydrogen bonds.' },
  naw: { label: 'Dissolved sodium', fact: 'Water turns its negative oxygen side toward a sodium ion.' },
  clw: { label: 'Dissolved chloride', fact: 'Water turns its positive hydrogen side toward a chloride ion.' },
  s: { label: 'An s orbital', fact: 's orbitals are round, like a ball. Each orbital holds at most two electrons.' },
  p: { label: 'A p orbital', fact: 'p orbitals look like a dumbbell with two lobes.' },
  outer: { label: 'The outer electron cloud', fact: 'An orbital is where an electron is most likely to be found, like a blurry cloud.' },
  marble: { label: 'The nucleus', fact: 'If the atom were a stadium, the nucleus would be a marble on the 50-yard line. (Drawn bigger here.)' },
  proton: { label: 'A proton', fact: 'Protons are positive. Eleven of them make this nucleus sodium.' },
  neutron: { label: 'A neutron', fact: 'Neutrons have no charge. This sodium nucleus has 12 of them.' },
  up: { label: 'Up quark', fact: 'An up quark has a charge of +2/3. A proton has two of them.' },
  down: { label: 'Down quark', fact: 'A down quark has a charge of -1/3. A proton has one of them.' },
  screen: { label: 'The dot screen', fact: 'Dots build up stripes like waves. Check which slit each electron used, and the stripes vanish!' },
  uncertain: { label: 'Uncertainty panel', fact: 'The more exactly you pin down where a particle is, the less exactly you know how it is moving, and the other way around.' },
  tunnel: { label: 'Tunneling', fact: 'Tiny particles can sometimes slip through a barrier. Tunneling helps the Sun shine.' }
};
