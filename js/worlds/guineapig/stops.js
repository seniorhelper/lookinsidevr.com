// Stops, quiz questions, missions and find-by-looking facts for "Inside a Guinea Pig Home".
// Every fact is checked against the sources listed in FACTS-SOURCES.md (codes in brackets). Kid-friendly, ages 10 and up.
import { stopU } from './path.js';

const U = stopU();
export const STOPS = [
  { title: 'The giant kitchen', u: U[0], kicker: 'Stop 1 · Shrink down', pal: [0xece3c8, 0xe8a7b6],
    facts: ['You are now the size of a guinea pig. Everything here is about 25 times bigger than usual, so the kitchen cabinets tower like buildings.',
      'Guinea pigs are not pigs at all. They are rodents, and they first came from South America.',             // [Z][V]
      'People in South America began keeping guinea pigs around 5,000 B.C., about 7,000 years ago.',               // [P]
      'A pet guinea pig weighs about 700 to 1,100 grams (1.5 to 2.4 pounds).'],                                   // [P]
    fun: 'Welcome to my neighborhood! From down here, the cabinet handles look like castle doors.',
    quiz: { q: 'What kind of animal is a guinea pig?', choices: ['A rodent', 'A small pig', 'A rabbit'], answer: 0, why: 'Despite the name, guinea pigs are rodents. They first came from South America.' } },
  { title: "Fluffles' hidey", u: U[1], kicker: 'Stop 2 · Meet Fluffles', pal: [0x1a1a1e, 0xf2efe8],
    facts: ['This is Fluffles, a real guinea pig. He uses this cream pet carrier as his hidey house.',
      'Guinea pigs like a cave or a little hidey house to sleep and hide in.',                                    // [H]
      'Guinea pigs talk with chutts, squeaks, whistles, purrs and chirps. A purr usually means a guinea pig feels content.',   // [P]
      'A loud, long squeal called a wheek usually means excitement, like at feeding time.'],                    // [M]
    fun: 'Wheek wheek! That means hello. Also maybe snacks. Mostly snacks.',
    quiz: { q: 'What does a loud wheek usually mean?', choices: ['Excitement', 'Danger', 'Sleepiness'], answer: 0, why: 'Wheeks are loud, long squeals. They usually mean excitement, like at feeding time.' } },
  { title: 'The hay pile', u: U[2], kicker: 'Stop 3 · Timothy hay', pal: [0xc7c08a, 0x9fd23a],
    facts: ['Grass hay, like this timothy hay, should make up about 75 percent of what a guinea pig eats every day.',   // [V]
      'A guinea pig has 20 teeth, and they keep growing for its whole life.',                                     // [Z][V]
      'Chewing grass hay all day wears the teeth down, so they do not grow too long.',                            // [V]
      'Grass hay and fresh, clean water should be there for a guinea pig at all times.'],                         // [H]
    fun: 'This is not a mess. This is a buffet you can also nap in.',
    quiz: { q: 'Why do guinea pigs need to chew hay every day?', choices: ['Their teeth keep growing', 'To stay warm', 'To build a nest'], answer: 0, why: 'All of their teeth grow continuously. Chewing grass hay wears them down.' } },
  { title: 'The veggie bar', u: U[3], kicker: 'Stop 4 · Vitamin C', pal: [0xc8141a, 0x3d8a22],
    facts: ['Guinea pigs, like humans, cannot make their own vitamin C. It has to come from their food every day.',   // [V][H]
      'Red and green bell peppers, parsley, cauliflower and broccoli are vegetables high in vitamin C.',          // [V]
      'A handful of fresh leafy vegetables a day is great. Fruit and treats should be just a little.'],          // [H]
    fun: 'Crunchy pepper strips are my favorite. Vitamin C, delivered!',
    quiz: { q: 'What can guinea pigs NOT make on their own, just like us?', choices: ['Vitamin C', 'Protein', 'Saliva'], answer: 0, why: 'Guinea pigs, like humans, cannot make vitamin C, so it has to come from their food.' } },
  { title: 'The dream habitat', u: U[4], kicker: 'Stop 5 · Room to run', pal: [0xa9c7ea, 0xf6a6c1],
    facts: ['Space matters: one guinea pig needs a living space of about 7 square feet, plus 1 to 2 square feet for each extra guinea pig.',   // [H]
      'A happy guinea pig may jump straight up in the air. This is called popcorning!',                           // [H][Z2]
      'Guinea pigs are very social animals and usually do better with a buddy.',                                   // [V]
      'Their home belongs indoors, away from drafts and very hot or cold temperatures.'],                          // [H]
    fun: 'Ramps! A loft! A fleece forest! I just popcorned. Did you see? Watch, I will do it again.',
    quiz: { q: 'What is it called when a happy guinea pig jumps straight up?', choices: ['Popcorning', 'Hopscotching', 'Moonwalking'], answer: 0, why: 'A happy guinea pig may jump straight up in the air. People call it popcorning.' } },
  { title: 'The grass runways', u: U[5], kicker: 'Stop 6 · Imagine the wild', pal: [0x9a9452, 0x704f34],
    facts: ['This part is an imagination trip. Pet guinea pigs always live indoors, and there is no such thing as a wild guinea pig.',   // [Z2][H]
      'Out here live their wild cousins, cavies (Cavia aperea), in grasslands and savannas of South America.',      // [A]
      'Wild cavies do not dig burrows. They use tunnels and runways pressed into thick, low plants.',              // [A]
      'They only come out into the open grass for short times to graze.'],                                        // [A]
    fun: 'Every runway here was pressed flat by little feet. It is a road system made of grass.',
    quiz: { q: 'Where do wild cavies travel and hide?', choices: ['Grass runways', 'Deep burrows', 'High in trees'], answer: 0, why: 'They do not burrow. They use tunnels and pathways in thick, low plants.' } },
  { title: 'A cavy family', u: U[6], kicker: 'Stop 7 · The wild cousins', pal: [0x6e4a2a, 0xb5a462],
    facts: ['Wild cavies live in small family groups: one male, one or two females, and their young.',              // [A]
      'Their short coats are usually brown, darkest along the back and lighter toward the belly.',                // [A]
      'Cavy pups are born with fur and with their eyes open. They can move around on their own within hours of birth.',       // [A]
      'Wild cavies weigh about 520 to 795 grams (1.1 to 1.8 pounds), a little less than most pets.'],             // [A][P]
    fun: 'Meet the cousins. Same nose, same ears, much better at hide and seek.',
    quiz: { q: 'How many males are in a wild cavy family group?', choices: ['One', 'Ten', 'None'], answer: 0, why: 'A family group has one male, one or two females, and their young.' } },
  { title: 'The lookout', u: U[7], kicker: 'Stop 8 · Hawk overhead', pal: [0xbcd4ff, 0x5a4636],
    facts: ['Cavies are hunted by hawks and other birds of prey, by snakes, and by cats.',                          // [A]
      'When a guinea pig senses danger, it may freeze and stay perfectly still until the danger has passed.',      // [P]
      'Or the group scatters in different directions, which can confuse a hunter.',                                // [P]
      'Wild cavies warn their group with a high-pitched scream. Eating as a group also means each one spends less time on watch.'],   // [A]
    fun: 'Freeze... freeze... and scatter! Do not worry: the hawk is way up high, and the grass is our hiding place.',
    quiz: { q: 'What may a guinea pig do first when it senses danger?', choices: ['Freeze', 'Climb a tree', 'Dig a burrow'], answer: 0, why: 'Guinea pigs may stay perfectly still until the danger has passed, or scatter to confuse a hunter.' } },
  { title: 'Dusk grazing', u: U[8], kicker: 'Stop 9 · Golden hour', pal: [0xff9a5a, 0x5f7034],
    facts: ['Wild cavies are active in the daytime, and especially around dawn and dusk.',                          // [A]
      'They mostly eat grasses, and also seeds, leaves and stems.',                                               // [A]
      'Guinea pigs are herbivores: they eat only plants.',                                                         // [P]
      'Wild cavies live in many South American countries, from Colombia and Venezuela down to Argentina and Uruguay.'],   // [A]
    fun: 'Golden hour is snack hour. Then it is time to head home.',
    quiz: { q: 'When are wild cavies especially active?', choices: ['Around dawn and dusk', 'Only at midnight', 'Never in daylight'], answer: 0, why: 'Wild cavies are active by day, and especially around dawn and dusk.' } },
  { title: 'Home sweet home', u: U[9], kicker: 'Stop 10 · Cuddle in', pal: [0xe2dccb, 0x1b2340],
    facts: ['Back home with Fluffles. Pet guinea pigs depend on people for their food.',   // [P]
      'Guinea pigs like close contact with other guinea pigs.',                                                   // [P]
      'Safe chew toys help wear down their ever-growing teeth.',                                                  // [H]
      'Soft fleece or paper-based bedding makes a comfy floor.'],                                                 // [H]
    fun: 'Thanks for visiting! Same time tomorrow? Bring peppers.',
    quiz: { q: 'Where should a pet guinea pig live?', choices: ['Indoors, safe and warm', 'Loose in the yard', 'Out in the wild'], answer: 0, why: 'Keep a guinea pig home indoors, away from drafts and very hot or cold temperatures.' } }
];

export const MISSIONS = [
  { id: 'fav', title: "Find 3 of Fluffles' favorite things", kind: 'find', tag: 'fav', count: 3, short: 'Favorites' },
  { id: 'hab', title: 'Find the bottle, the fleece forest and the hidey', kind: 'find', tag: 'hab', count: 3, short: 'Habitat' },
  { id: 'cavy', title: 'Spot 3 wild cavies', kind: 'find', tag: 'cavy', count: 3, short: 'Cavies' },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5, short: 'Quiz' }
];
export const BADGE = { title: 'Junior Cavy Keeper', line: "You explored Fluffles' home, built him a dream habitat and visited his wild cousins in the grass." };

// things the rider can find by looking at them (tag = mission)
export const FINDS = {
  hay: { tag: 'fav', label: 'Timothy hay', fact: 'Grass hay should make up about 75 percent of what a guinea pig eats every day.' },
  pepper: { tag: 'fav', label: 'Bell pepper strips', fact: 'Red and green bell peppers are high in vitamin C, which guinea pigs cannot make themselves.' },
  carrier: { tag: 'fav', label: "Fluffles' hidey", fact: 'Guinea pigs like a cave or hidey house to sleep and hide in.' },
  bottle: { tag: 'hab', label: 'Water bottle', fact: 'Fresh, clean water should be there at all times.' },
  forest: { tag: 'hab', label: 'Fleece forest', fact: 'Fleece makes a soft lining for a guinea pig home.' },
  hidey: { tag: 'hab', label: 'Hidey house', fact: 'A cave or "igloo" gives a guinea pig a place to sleep and hide.' },
  castle: { tag: 'hab', label: 'Cardboard castle', fact: 'Guinea pigs like a cave or hidey house to sleep and hide in.' },
  hayrack: { tag: 'hab', label: 'Hay rack', fact: 'Grass hay and fresh, clean water should be there for a guinea pig at all times.' },
  handle: { tag: 'home', label: 'Cabinet handle', fact: 'At guinea pig size, this handle is taller than you. Everything here is shown 25 times bigger.' },
  cavyM: { tag: 'cavy', label: 'The father', fact: 'A wild cavy family has one male.' },
  cavyF: { tag: 'cavy', label: 'A mother cavy', fact: 'A family group has one or two females.' },
  cavyP: { tag: 'cavy', label: 'A cavy pup', fact: 'Cavy pups can eat solid food when they are just 3 days old.' },
  cavyL: { tag: 'cavy', label: 'A wild cavy', fact: 'Wild cavies feed in groups, so each one spends less time watching for danger.' },
  cavyD: { tag: 'cavy', label: 'A grazing cavy', fact: 'Wild cavies mostly eat grasses.' },
  hawk: { tag: 'hawk', label: 'A hawk', fact: 'Hawks and other birds of prey hunt cavies.' }
};
