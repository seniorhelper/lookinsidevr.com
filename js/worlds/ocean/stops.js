// Stops, quiz questions, missions and find-by-looking facts for "Inside the Ocean: Coral Reef Dive".
// Every fact is checked against the sources listed in FACTS-SOURCES.md (codes in brackets). Kid-friendly, ages 10 and up.
// Lines with no code describe only what the rider sees and does in the ride.
import { ANCHORS } from './anchors.js';

const U = n => ANCHORS[n].u;
export const STOPS = [
  { title: 'Into the blue', u: U('descent'), kicker: 'Stop 1 · Weightless', pal: [0x7fd6cf, 0xd01810],
    facts: ['You are hovering in the water, not sinking and not floating up. Breathe slowly and look around.',
      'Look at the red floats on the mooring line. They are all the same red, but the deeper ones look darker and duller.',   // [L1]
      'Seawater filters out red light first as you go deeper. Blue light goes the deepest, then green, yellow, orange, and red last of all.',   // [L1]
      'Look at the deepest red float and hold your gaze to switch your dive torch on or off. Its light brings the red back.'],
    fun: 'Breathe slowly. In... and out. See your bubbles drift up?',
    quiz: { q: 'Which color of light does seawater filter out first?', choices: ['Red', 'Blue', 'Green'], answer: 0, why: 'Red light is filtered out quickly as you go deeper. Blue light reaches the deepest.' } },   // [L1]
  { title: 'The reef crest', u: U('crest'), kicker: 'Stop 2 · Corals are animals', pal: [0xa4b6c0, 0x9bc07a],
    facts: ['Corals are animals, not plants or rocks. Each coral is made of hundreds or thousands of tiny animals called polyps.',   // [C1]
      'Look at the round coral head in front of you and hold your gaze. Its polyps stretch out their tentacles, which catch food by stinging it.',   // [C1]
      'Tiny algae live inside the polyps. The coral gives them a home, and the algae make food from sunlight and share it.',   // [C2]
      'Coral polyps are see-through. The colors come from the algae living inside them.',   // [C3]
      'If the water gets too warm, corals push out their algae and turn white. This is called bleaching.'],   // [C4]
    fun: 'Branching coral, table coral, brain coral: a whole city, built by animals.',
    quiz: { q: 'What is a coral made of?', choices: ['Tiny animals', 'Rock crystals', 'Sea plants'], answer: 0, why: 'Each coral is made of hundreds or thousands of tiny animals called polyps.' } },   // [C1]
  { title: 'The anemone', u: U('anemone'), kicker: 'Stop 3 · Partners', pal: [0xe86a1a, 0xd9c79a],
    facts: ['Two clownfish live in this sea anemone, right in front of you.',
      'Anemone tentacles are covered in stinging cells. A coat of mucus protects the clownfish, so they can hide where predators will not follow.',   // [A1]
      'In return, the clownfish bring the anemone scraps of food. Both partners win. This is called mutualism.'],   // [A1]
    fun: 'Two clownfish, one anemone, zero rent. Best deal on the reef.',
    quiz: { q: 'What protects clownfish from the anemone\'s sting?', choices: ['A coat of mucus', 'Hard scales', 'Their speed'], answer: 0, why: 'Clownfish have a coat of mucus that protects them from the stinging tentacles.' } },   // [A1]
  { title: 'The cleaning station', u: U('cleaning'), kicker: 'Stop 4 · Reef spa', pal: [0x2a7fa8, 0xffd23a],
    facts: ['A green sea turtle is holding still on top of this coral head. Look closely at its shell.',
      'Small fish called bluestreak cleaner wrasse are picking over its shell and neck. Cleaner fish give bigger animals a spa-like service.',   // [W1]
      'The green turtle is the biggest hard-shelled sea turtle. A typical adult is 3 to 4 feet long.',   // [T1]
      'Adult green turtles eat mostly seagrass and algae. Their name comes from the green color of their fat, not their shell.'],   // [T2]
    fun: 'Please wait your turn. The turtle booked first.',
    quiz: { q: 'Where does the green turtle get its name?', choices: ['The color of its fat', 'Its green shell', 'Green seaweed on it'], answer: 0, why: 'The "green" comes from the color of the turtle\'s fat, not its shell.' } },   // [T2]
  { title: 'The parrotfish', u: U('parrotfish'), kicker: 'Stop 5 · Sand makers', pal: [0x2fb4a8, 0xf2ecdc],
    facts: ['Watch the parrotfish scrape the coral with its beak-like teeth. It is after the algae.',   // [P1]
      'It grinds up the bits of coral it bites off, and passes them out as sand. Watch for the white cloud after it swims off.'],   // [P1]
    fun: 'Crunch, crunch, crunch. Some of that beach sand? Parrotfish made it.',
    quiz: { q: 'What do parrotfish turn bits of coral into?', choices: ['Sand', 'Bubbles', 'Seaweed'], answer: 0, why: 'Parrotfish grind up the coral they bite off and pass it out as sand.' } },   // [P1]
  { title: "The octopus's den", u: U('octopus'), kicker: 'Stop 6 · Master of disguise', pal: [0x857c68, 0x8a3a2a],
    facts: ['Look at the rock ledge in front of you. Can you find the octopus?',
      'Octopuses are masters of camouflage. They change their color, pattern and even skin texture.',   // [O2]
      'Watch it jet away: it pushes water out through a funnel called a siphon.',   // [O3]
      'An octopus has three hearts. Two pump blood through the gills, and one pumps it around the body. Its blood is blue.'],   // [O1]
    fun: 'Eight arms, three hearts, blue blood. And it still beats me at hide-and-seek.',
    quiz: { q: 'How many hearts does an octopus have?', choices: ['Three', 'One', 'Eight'], answer: 0, why: 'An octopus has three hearts: two for the gills and one for the body.' } },   // [O1]
  { title: 'The wall', u: U('wall'), kicker: 'Stop 7 · The drop-off', pal: [0x1d5f92, 0xc0281c],
    facts: ['The reef ends here. The wall beside you drops away into the deep blue.',
      'Look up: a manta ray is gliding right over you. And watch for the reef shark cruising calmly along the wall.',
      'Down here the red light is gone, so red things look dark. Look at the big sea fan and hold your gaze to switch on your torch.',   // [L1]
      'Many deep-sea animals are red. With no red light in the deep, they look black and are hard to see.'],   // [L2]
    fun: 'Do not look down... okay, look down. It just keeps going!',
    quiz: { q: 'Why does a red sea fan look dark down here?', choices: ['Red light is gone', 'The water is dirty', 'It is asleep'], answer: 0, why: 'Seawater filters out red light, so there is little red left to bounce off it. Your torch brings it back.' } },   // [L1]
  { title: 'Open blue water', u: U('blue'), kicker: 'Stop 8 · Big blue', pal: [0x0d3a66, 0xc8d4dc],
    facts: ['Out here there is no reef, only open water in every direction. A big school of jacks is wheeling around you.',
      'Here comes a whale shark: the biggest fish in the ocean. It can grow longer than 40 feet, about the size of a school bus.',   // [S1][S2]
      'It eats mostly small things like plankton, straining them from the water as it swims, and it is usually gentle.'],   // [S1]
    fun: 'The biggest fish in the sea, and it eats some of the smallest things. Go figure.',
    quiz: { q: 'What is the biggest fish in the ocean?', choices: ['The whale shark', 'The manta ray', 'The reef shark'], answer: 0, why: 'The whale shark is the biggest fish in the ocean. It strains plankton from the water.' } },   // [S1]
  { title: 'The sand flat', u: U('sand'), kicker: 'Stop 9 · Sand and seagrass', pal: [0xf2ecdc, 0x6f8a34],
    facts: ['Rippled sand and a meadow of seagrass. It looks empty, but watch.',
      'A stingray is resting on the sand in front of you. Watch it lift off in a puff of sand.',
      'Look at the garden eels standing up out of the sand. Come closer and they sink back into their burrows. Stay still and they come back out.'],
    fun: 'A garden that hides when you look at it. Rude, but impressive.',
    quiz: { q: 'What did the garden eels do when you came close?', choices: ['Sank into the sand', 'Swam at you', 'Changed color'], answer: 0, why: 'In the ride, the garden eels sink back into their burrows when you come close.' } },
  { title: 'The safety stop', u: U('ascent'), kicker: 'Stop 10 · Going up slowly', pal: [0x7fd6cf, 0x5d7c2c],
    facts: ['Rise slowly and pause here near the surface. Watch your bubbles float up to the bright circle of light.',
      'A green sea turtle is swimming up toward the surface beside you, and moon jellies are drifting past.',
      'Adult green turtles graze on seagrass and algae, like the meadow you just passed.',   // [T2]
      'Reefs need our help: warm water makes corals bleach. Good divers look, but never touch.'],   // [C4]
    fun: 'Slow and steady. Even the turtle agrees.',
    quiz: { q: 'What do adult green turtles mostly eat?', choices: ['Seagrass and algae', 'Fish', 'Jellies'], answer: 0, why: 'Adult green turtles are plant eaters, eating mostly seagrass and algae.' } }   // [T2]
];

export const MISSIONS = [
  { id: 'reef', title: 'Find 5 reef animals', kind: 'find', tag: 'animal', count: 5, short: 'Animals' },
  { id: 'try', title: 'Try 3 dive experiments', kind: 'find', tag: 'try', count: 3, short: 'Try it' },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5, short: 'Quiz' }
];
export const BADGE = { title: 'Junior Reef Diver', line: 'You dove a coral reef, met its animals and brought the colors back with your torch.' };

// things the rider can find by looking at them (tag = mission). Facts here follow the same rule as the stops.
export const FINDS = {
  torch: { tag: 'try', label: 'Dive torch', fact: 'Torch on or off. Seawater filters out red light, but your torch is close, so the red comes back.' },   // [L1]
  polyps: { tag: 'try', label: 'Coral polyps', fact: 'Each coral is made of hundreds or thousands of tiny animals called polyps. Watch their tentacles.' },   // [C1]
  clam: { tag: 'try', label: 'Giant clam', fact: 'Watch the giant clam close up, then slowly open again.' },
  redFan: { tag: 'try', label: 'Sea fan and torch', fact: 'Your torch is on. Down here red light is gone, so this sea fan looked dark.' }   // [L1]
};
// labels and facts for the creatures' targets (ids from creatures/index.js). What the rider sees only, until sourced facts
// arrive in creatures/CREATURE-FACTS.md.
export const CREATURE_FINDS = {
  clownfish: { tag: 'animal', fact: 'A coat of mucus protects clownfish from the anemone\'s stinging tentacles.' },   // [A1]
  turtle: { tag: 'animal', fact: 'The green turtle is the biggest hard-shelled sea turtle.' },   // [T1]
  'turtle-ascent': { tag: 'animal', fact: 'Adult green turtles eat mostly seagrass and algae.' },   // [T2]
  parrotfish: { tag: 'animal', fact: 'Parrotfish grind up bits of coral and pass them out as sand.' },   // [P1]
  octopus: { tag: 'animal', fact: 'An octopus can change its color, pattern and skin texture.' },   // [O2]
  'reef-shark': { tag: 'animal', fact: 'A reef shark cruising calmly along the wall.' },
  manta: { tag: 'animal', fact: 'A manta ray gliding right over you.' },
  moray: { tag: 'animal', fact: 'A moray eel peeking out of its hole in the wall.' },
  jacks: { tag: 'animal', fact: 'A big school of jacks wheeling together.' },
  'whale-shark': { tag: 'animal', fact: 'The whale shark is the biggest fish in the ocean.' },   // [S1]
  stingray: { tag: 'animal', fact: 'A stingray lifting off the sand.' },
  'garden-eels': { tag: 'animal', fact: 'Garden eels standing up out of their burrows in the sand.' },
  'moon-jelly': { tag: 'animal', fact: 'Moon jellies drifting near the surface.' },
  chromis: { tag: 'animal', fact: 'A cloud of small fish over the branching coral.' }
};
