// Stops, quiz questions, missions and find-by-looking facts for "Inside a Guinea Pig Home".
// Every fact is checked against the sources listed in FACTS-SOURCES.md (codes in brackets). Kid-friendly, ages 10 and up.
import { stopU } from './path.js';

const U = stopU();
const HIM = (out, world) => world && world.fluffles ? world.fluffles(out) : null;   // the card and lingering follow Fluffles himself
export const STOPS = [
  { title: 'Meet Fluffles', u: U[0], subject: HIM, lookRadius: 2.5, kicker: 'Stop 1 · Shrink down', pal: [0xece3c8, 0x2a2624],
    facts: ['This is Fluffles, a real guinea pig, in his playpen on the kitchen floor. You are the size of a mouse, so everything looks about 25 times bigger than usual.',
      'Guinea pigs are not pigs at all. They are rodents, and they first came from South America.',             // [Z][V]
      'People in South America began keeping guinea pigs around 5,000 B.C., about 7,000 years ago.',               // [P]
      'A loud, long squeal called a wheek usually means excitement, like at feeding time.'],                    // [M]
    fun: 'Wheek wheek! That means hello. Also maybe snacks. Mostly snacks.',
    quiz: { q: 'What kind of animal is a guinea pig?', choices: ['A rodent', 'A small pig', 'A rabbit'], answer: 0, why: 'Despite the name, guinea pigs are rodents. They first came from South America.' } },
  { title: 'The carrier hideout', u: U[1], subject: HIM, lookRadius: 2.5, kicker: 'Stop 2 · A place to hide', pal: [0xb8a27a, 0x1b2340],
    facts: ['Fluffles uses this tan pet carrier as a little house. Soft navy fleece lines the floor.',
      'Guinea pigs like a cave or a little hidey house to sleep and hide in.',                                    // [H]
      'Guinea pigs talk with chutts, squeaks, whistles, purrs and chirps. A purr usually means a guinea pig feels content.',   // [P]
      'Space matters: one guinea pig needs a living space of about 7 square feet, plus 1 to 2 square feet for each extra guinea pig.'],   // [H]
    fun: 'My house has forty windows. I counted. Then I napped.',
    quiz: { q: 'What does a guinea pig purr usually mean?', choices: ['It feels content', 'It is hungry', 'It is cold'], answer: 0, why: 'Guinea pigs make many sounds. A purr is usually a sign that a guinea pig feels content.' } },
  { title: 'The hay pile', u: U[2], subject: HIM, lookRadius: 2.5, kicker: 'Stop 3 · Timothy hay', pal: [0xc7c08a, 0x9fd23a],
    facts: ['Grass hay, like this timothy hay, should make up about 75 percent of what a guinea pig eats every day.',   // [V]
      'A guinea pig has 20 teeth, and they keep growing for its whole life.',                                     // [Z][V]
      'Chewing grass hay all day wears the teeth down, so they do not grow too long.',                            // [V]
      'Grass hay and fresh, clean water should be there for a guinea pig at all times.'],                         // [H]
    fun: 'This is not a mess. This is a buffet you can also nap in.',
    quiz: { q: 'Why do guinea pigs need to chew hay every day?', choices: ['Their teeth keep growing', 'To stay warm', 'To build a nest'], answer: 0, why: 'All of their teeth grow continuously. Chewing grass hay wears them down.' } },
  { title: 'Greens and water', u: U[3], subject: HIM, lookRadius: 2.5, kicker: 'Stop 4 · Vitamin C', pal: [0xc8141a, 0x3d8a22],
    facts: ['Guinea pigs, like humans, cannot make their own vitamin C. It has to come from their food every day.',   // [V][H]
      'Red and green bell peppers, parsley, cauliflower and broccoli are vegetables high in vitamin C.',          // [V]
      'A handful of fresh leafy vegetables a day is great. Fruit and treats should be just a little.'],          // [H]
    fun: 'Crunchy pepper strips are my favorite. Vitamin C, delivered!',
    quiz: { q: 'What can guinea pigs NOT make on their own, just like us?', choices: ['Vitamin C', 'Protein', 'Saliva'], answer: 0, why: 'Guinea pigs, like humans, cannot make vitamin C, so it has to come from their food.' } },
  { title: 'The grass runways', u: U[4], kicker: 'Stop 5 · Imagine the wild', pal: [0x9a9452, 0x704f34],
    facts: ['This part is an imagination trip. Pet guinea pigs always live indoors, and there is no such thing as a wild guinea pig.',   // [Z2][H]
      'Out here live their wild cousins, cavies (Cavia aperea), in grasslands and savannas of South America.',      // [A]
      'Wild cavies do not dig burrows. They use tunnels and runways pressed into thick, low plants, like this one.',              // [A]
      'They only come out into the open grass for short times to graze.'],                                        // [A]
    fun: 'Every runway here was pressed flat by little feet. It is a road system made of grass.',
    quiz: { q: 'Where do wild cavies travel and hide?', choices: ['Grass runways', 'Deep burrows', 'High in trees'], answer: 0, why: 'They do not burrow. They use tunnels and pathways in thick, low plants.' } },
  { title: 'A cavy family', u: U[5], kicker: 'Stop 6 · The wild cousins', pal: [0x6e4a2a, 0xb5a462],
    facts: ['Wild cavies live in small family groups: one male, one or two females, and their young.',              // [A]
      'Their short coats are usually brown, darkest along the back and lighter toward the belly.',                // [A]
      'Cavy pups are born with fur and with their eyes open. They can move around on their own within hours of birth.',       // [A]
      'Wild cavies weigh about 520 to 795 grams (1.1 to 1.8 pounds), a little less than most pets.'],             // [A][P]
    fun: 'Meet the cousins. Same nose, same ears, much better at hide and seek.',
    quiz: { q: 'How many males are in a wild cavy family group?', choices: ['One', 'Ten', 'None'], answer: 0, why: 'A family group has one male, one or two females, and their young.' } },
  { title: 'Under the old roots', u: U[6], kicker: 'Stop 7 · Shelter', pal: [0x6b4a30, 0x9aa05a],
    facts: ['A wild cavy rests beside an old bank, tucked in under the roots, the stones and the overhanging grass.',
      'Wild cavies do not dig burrows. Thick plants and their network of grass tunnels are their cover.',          // [A]
      'They live in grasslands and savannas, and only come out into the open for short times to graze.',          // [A]
      'Wild cavies live in many South American countries, from Colombia and Venezuela down to Argentina and Uruguay.'],   // [A]
    fun: 'No digging needed. Just add grass.',
    quiz: { q: 'What do wild cavies use for cover?', choices: ['Thick grass and plants', 'Burrows they dig', 'Bird nests'], answer: 0, why: 'Wild cavies do not burrow. They rely on tunnels and paths in thick, low plants.' } },
  { title: 'The lookout', u: U[7], kicker: 'Stop 8 · Hawk overhead', pal: [0xbcd4ff, 0x5a4636],
    facts: ['Cavies are hunted by hawks and other birds of prey, by snakes, and by cats.',                          // [A]
      'When a guinea pig senses danger, it may freeze and stay perfectly still until the danger has passed.',      // [P]
      'Or the group scatters in different directions, which can confuse a hunter.',                                // [P]
      'Wild cavies warn their group with a high-pitched scream. Eating as a group also means each one spends less time on watch.'],   // [A]
    fun: 'Freeze... freeze... and scatter! Do not worry: the hawk is way up high, and the grass is our hiding place.',
    quiz: { q: 'What may a guinea pig do first when it senses danger?', choices: ['Freeze', 'Climb a tree', 'Dig a burrow'], answer: 0, why: 'Guinea pigs may stay perfectly still until the danger has passed, or scatter to confuse a hunter.' } },
  { title: 'Golden hour grazing', u: U[8], kicker: 'Stop 9 · Golden hour', pal: [0xff9a5a, 0x5f7034],
    facts: ['Wild cavies are active in the daytime, and especially around dawn and dusk.',                          // [A]
      'They mostly eat grasses, and also seeds, leaves and stems.',                                               // [A]
      'Guinea pigs are herbivores: they eat only plants.',                                                         // [P]
      'Eating in a group means each cavy spends less time watching for danger.'],   // [A]
    fun: 'Golden hour is snack hour. Then it is time to head home.',
    quiz: { q: 'When are wild cavies especially active?', choices: ['Around dawn and dusk', 'Only at midnight', 'Never in daylight'], answer: 0, why: 'Wild cavies are active by day, and especially around dawn and dusk.' } },
  { title: 'Home sweet home', u: U[9], subject: HIM, lookRadius: 2.5, kicker: 'Stop 10 · The quilted cave', pal: [0xe08a3a, 0x1b2340],
    facts: ['Back home, where pet guinea pigs belong: indoors, away from drafts and very hot or cold temperatures.',   // [H]
      'A happy guinea pig may jump straight up in the air. This is called popcorning!',                           // [H][Z2]
      'Guinea pigs are very social animals and usually do better with a buddy.',                                   // [V]
      'Soft fleece or paper-based bedding makes a comfy floor, and safe chew toys help wear down their ever-growing teeth.'],   // [H]
    fun: 'I just popcorned. Did you see? Watch, I will do it again.',
    quiz: { q: 'What is it called when a happy guinea pig jumps straight up?', choices: ['Popcorning', 'Hopscotching', 'Moonwalking'], answer: 0, why: 'A happy guinea pig may jump straight up in the air. People call it popcorning.' } }
];

export const MISSIONS = [
  { id: 'fav', title: "Find 3 of Fluffles' favorite things", kind: 'find', tag: 'fav', count: 3, short: 'Favorites' },
  { id: 'cavy', title: 'Spot 3 wild cavies', kind: 'find', tag: 'cavy', count: 3, short: 'Cavies' },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5, short: 'Quiz' }
];
export const BADGE = { title: 'Junior Cavy Keeper', line: 'You explored the home Fluffles lives in and visited his wild cousins in the grass.' };

// things the rider can find by looking at them (tag = mission)
export const FINDS = {
  fluffles: { tag: 'friend', label: 'Fluffles', fact: 'A pet guinea pig weighs about 700 to 1,100 grams (1.5 to 2.4 pounds).' },
  hay: { tag: 'fav', label: 'Timothy hay', fact: 'Grass hay should make up about 75 percent of what a guinea pig eats every day.' },
  pepper: { tag: 'fav', label: 'Bell pepper strips', fact: 'Red and green bell peppers are high in vitamin C, which guinea pigs cannot make themselves.' },
  carrier: { tag: 'fav', label: 'The carrier', fact: 'Guinea pigs like a cave or hidey house to sleep and hide in.' },
  cave: { tag: 'fav', label: 'The quilted cave', fact: 'A cave or "igloo" gives a guinea pig a place to sleep and hide.' },
  bottle: { tag: 'fav', label: 'Water bottle', fact: 'Fresh, clean water should be there at all times.' },
  cavyL: { tag: 'cavy', label: 'A wild cavy', fact: 'Wild cavies feed in groups, so each one spends less time watching for danger.' },
  cavyM: { tag: 'cavy', label: 'The father', fact: 'A wild cavy family has one male.' },
  cavyF: { tag: 'cavy', label: 'A mother cavy', fact: 'A family group has one or two females.' },
  cavyP: { tag: 'cavy', label: 'A cavy pup', fact: 'Cavy pups can eat solid food when they are just 3 days old.' },
  cavyS: { tag: 'cavy', label: 'A resting cavy', fact: 'Wild cavies do not dig burrows. Thick plants are their cover.' },
  cavyW: { tag: 'cavy', label: 'A cavy holding still', fact: 'Cavies are hunted by hawks and other birds of prey, by snakes, and by cats.' },
  cavyD: { tag: 'cavy', label: 'A grazing cavy', fact: 'Wild cavies mostly eat grasses.' },
  hawk: { tag: 'hawk', label: 'A hawk', fact: 'Hawks and other birds of prey hunt cavies.' }
};
