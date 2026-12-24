// Stops, quiz questions, missions and find-by-looking facts for "Inside the Time of the Dinosaurs". Sources: FACTS-SOURCES.md.
export const STOPS = [
  { title: 'Morning on the river plain', kicker: 'Stop 1 · 150 million years ago', pal: [0x5d7f4a, 0xd9b778],
    facts: ['Good morning! It is about 150 million years ago, in the Late Jurassic. One day this spot will be Morrison, Colorado.', 'It is warmer and wetter than the Colorado of today, with big rivers and wide floodplains.', 'Look for the Rocky Mountains. You cannot find them, because they do not exist yet.', 'Something else is missing: there is no grass and there are no flowers anywhere. Those shapes far across the river are a herd of long-necks.'],
    fun: 'Nobody has mowed this lawn. Nobody has invented lawn.',
    quiz: { q: 'What is missing from this Jurassic landscape?', choices: ['Grass and flowers', 'Rivers', 'Trees'], answer: 0, why: 'Ferns covered the ground instead. Grass and flowers did not exist here yet.' } },
  { title: 'The fern floor', kicker: 'Stop 2 · Little neighbors', pal: [0x4f8a3a, 0x8a6a45],
    facts: ['Ferns do the job of grass here. They cover the ground like a thick green carpet.', 'Look at the mossy log. Small mammals already live in this world, and none of them is bigger than a badger.', 'The stubby plants with stiff, feathery leaves are cycads. The tall ones with leaves like green umbrellas are tree ferns.', 'The trees with little fan-shaped leaves are ginkgoes. The giants above them are conifers.'],
    fun: 'Small, furry and very good at staying out of the way. Smart plan.',
    quiz: { q: 'What covered the ground in the Late Jurassic here?', choices: ['Ferns', 'Grass', 'Clover'], answer: 0, why: 'Ferns were the ground cover. There was no grass.' } },
  { title: 'Stegosaurus', kicker: 'Stop 3 · Plates and spikes', pal: [0x8a6b3f, 0x5f8a3a],
    facts: ['Meet Stegosaurus: a plant eater about 9 meters (30 feet) long, with two rows of plates down its back.', 'What were the plates for? Scientists still debate it. Blood vessels suggest they helped control temperature, or they may have been for show.', 'Each tail spike is about as long as your forearm. One Allosaurus tail bone has a hole in it that a Stegosaurus spike fits.', 'Its brain was only about the size of a plum or a lime.'],
    fun: 'Big body, tiny brain, excellent taste in ferns.',
    quiz: { q: 'How big was the brain of a Stegosaurus?', choices: ['Like a plum or a lime', 'Like a football', 'Like a car tire'], answer: 0, why: 'The animal was 30 feet long, but its brain was about the size of a plum or a lime.' } },
  { title: 'The river bank', kicker: 'Stop 4 · Who lives by the water?', pal: [0x4d7f86, 0xb59a6a],
    facts: ['The river is home to turtles, clams and relatives of crocodiles.', 'Tracks in the rock near your time show who walked here: turtles, crocodile relatives, pterosaurs, meat eaters, long-necks and stegosaurs.', 'The green stems with rings along the water are horsetails. They grew along rivers like this one.', 'Everyone needs a drink. That makes a river bank the best place to meet the neighbors.'],
    fun: 'Lovely morning for a swim. You go first.',
    quiz: { q: 'Which plants grew along the rivers?', choices: ['Horsetails', 'Sunflowers', 'Corn'], answer: 0, why: 'Horsetails, with rings along their stems, grew along the river banks.' } },
  { title: 'The nest', kicker: 'Stop 5 · Very small giants', pal: [0xb98a55, 0x6d8f45],
    facts: ['Even the longest dinosaurs started small. These are baby long-necks, also called sauropods.', 'We know that babies like these walked here. Footprints of baby sauropods, about 148 million years old, were found near Morrison.', 'Be honest, nobody took photos. The colors and the sounds of the animals in this ride are guesses.', 'Hatchlings had a lot of growing to do. You are about to see how much.'],
    fun: 'They grow up so fast. And then they keep going.',
    quiz: { q: 'What was found near Morrison, Colorado?', choices: ['Baby sauropod footprints', 'A dinosaur photo', 'A T. rex nest'], answer: 0, why: 'The baby footprints are about 148 million years old.' } },
  { title: 'The parade of giants', kicker: 'Stop 6 · Diplodocus', pal: [0x7d7466, 0x9fb26a],
    facts: ['Here they come: Diplodocus, about 26 meters (85 feet) long from nose to tail.', 'The tail is like a whip. It could swing at about 62 miles per hour (100 kilometers per hour).', 'Its teeth stand in rows like a comb, just right for stripping leaves. It grew a new tooth about every 35 days.', 'Its big cousin Apatosaurus was first discovered at Morrison in 1877, by the quarries of Arthur Lakes.'],
    fun: 'If you hear a whoosh, that is only the back half arriving.',
    quiz: { q: 'How long was Diplodocus?', choices: ['About 85 feet', 'About 20 feet', 'About 300 feet'], answer: 0, why: 'About 26 meters, or 85 feet. Much of that was neck and tail.' } },
  { title: 'Eye to eye with Brachiosaurus', kicker: 'Stop 7 · Up in the treetops', pal: [0x6f7f5a, 0x9ec0d8],
    facts: ['You are up among the branches now, face to face with Brachiosaurus.', 'Most long-necks had longer back legs. Brachiosaurus had longer front legs, so its back sloped and its neck reached high, like a giraffe.', 'It was first found in Colorado, in 1900.', 'Look out over the trees. Tall conifers, tree ferns and ginkgoes, all the way to the low hills.'],
    fun: 'Do not worry. It only eats salad, and you are not salad.',
    quiz: { q: 'What was special about the legs of Brachiosaurus?', choices: ['The front legs were longer', 'It had six legs', 'It hopped'], answer: 0, why: 'Longer front legs lifted its shoulders and helped it hold its neck up high.' } },
  { title: 'The hunter', kicker: 'Stop 8 · Allosaurus', pal: [0x7a5238, 0x56703c],
    facts: ['Stay calm and enjoy the view. That is Allosaurus, the most common big hunter here. It is only walking by.', 'It is about 9.7 meters (32 feet) long and walks on two legs.', 'Its teeth are shaped like daggers, with edges like a saw.', 'Looking for T. rex? You are too early. T. rex, Triceratops and Velociraptor came much later.'],
    fun: 'It looked at you, thought about it, and kept walking. Good for everyone.',
    quiz: { q: 'Which big hunter lived here in the Late Jurassic?', choices: ['Allosaurus', 'T. rex', 'Velociraptor'], answer: 0, why: 'T. rex and Velociraptor came much later. Allosaurus was the common big hunter here.' } },
  { title: 'Wings over the water', kicker: 'Stop 9 · Pterosaurs', pal: [0x86a9c4, 0xc9b184],
    facts: ['Look up. Those gliders are pterosaurs, flying reptiles that shared this place with the dinosaurs.', 'They came down to the ground too. Their tracks are found in the same rocks as dinosaur tracks.', 'Those rocks are called the Morrison Formation, named after the town of Morrison, Colorado. They reach across much of the western United States.', 'Many kinds of dinosaurs lived in this landscape, such as Camarasaurus, Ceratosaurus, Brontosaurus and Apatosaurus.'],
    fun: 'No runway, no luggage, no problem.',
    quiz: { q: 'What are the Morrison rocks named after?', choices: ['A town in Colorado', 'A dinosaur', 'A river in Africa'], answer: 0, why: 'The Morrison Formation is named after the town of Morrison, Colorado.' } },
  { title: 'Footprints in the mud', kicker: 'Stop 10 · Back towards today', pal: [0x8d8272, 0xc4a778],
    facts: ['Look down. A dinosaur walked across this wet mud, and its footprints are still fresh.', 'Watch the mud. If prints like these are buried and turn to stone, they can last for millions of years.', 'You can stand next to real dinosaur footprints today, at Dinosaur Ridge near Morrison, Colorado. Those tracks are from a later time, the Cretaceous.', 'Another place to visit is Dinosaur National Monument, on the line between Colorado and Utah.'],
    fun: 'Take only pictures. Leave only footprints. They did.',
    quiz: { q: 'Where can you see real dinosaur footprints today?', choices: ['Dinosaur Ridge, near Morrison', 'Only in movies', 'On the Moon'], answer: 0, why: 'Dinosaur Ridge is near Morrison, just west of Denver. You can visit it.' } }
];
export const MISSIONS = [
  { id: 'clue', title: 'Find 4 clues on the ground', kind: 'find', tag: 'clue', count: 4, short: 'Clues' },
  { id: 'animal', title: 'Meet 5 Jurassic animals', kind: 'find', tag: 'animal', count: 5, short: 'Animals' },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5, short: 'Quiz' }
];
export const BADGE = { title: 'Junior Dinosaur Explorer', line: 'You rode through the Late Jurassic, met the giants and read the footprints.' };
// things lying in the scenery: [tag, label, fact]
export const CLUES = {
  egg: ['clue', 'Dinosaur egg', 'Even giant long-necks began life in an egg.'],
  tooth: ['clue', 'Allosaurus tooth', 'Shaped like a dagger, with edges like a saw.'],
  print: ['clue', 'Fresh footprint', 'Three toes. A meat eater walked here on two legs.'],
  dragonfly: ['clue', 'Dragonfly', 'It holds still for a moment, then darts away over the water.'],
  poop: ['clue', 'Fossil poop in the making', 'Yes, really. When dinosaur droppings turn to stone, they are called coprolites.'],
  ginkgo: ['clue', 'Ginkgo leaf', 'Shaped like a little fan. Ginkgo trees grew here in the Late Jurassic.']
};
// animals, matched by the start of the target id that life/ reports
export const FINDS = {
  steg: ['animal', 'Stegosaurus', 'Two rows of plates, four tail spikes and a brain the size of a plum.'], allo: ['animal', 'Allosaurus', 'The most common big hunter here. It walked on two legs.'], diplo: ['animal', 'Diplodocus', 'About 85 feet long, with a tail like a whip.'], brach: ['animal', 'Brachiosaurus', 'Its front legs were longer than its back legs.'],
  pter: ['animal', 'Pterosaur', 'A flying reptile that shared this world with the dinosaurs.'], turtle: ['animal', 'Turtle', 'Turtles lived in and along these rivers.'], croc: ['animal', 'Crocodile relative', 'Relatives of crocodiles rested on these river banks.'], mammal: ['animal', 'Small mammal', 'No mammal here was bigger than a badger.'],
  hatch: ['animal', 'Baby long-neck', 'Tiny now. Footprints of babies like this were found near Morrison.'], herd: ['animal', 'Long-neck herd', 'Long-necks far across the river plain.'], small: ['animal', 'Small dinosaur', 'Not every dinosaur was a giant.'], camp: ['animal', 'Small dinosaur', 'Not every dinosaur was a giant.'], apato: ['animal', 'Apatosaurus', 'First discovered at Morrison, Colorado, in 1877.'], camar: ['animal', 'Camarasaurus', 'One of the long-necks of the Morrison rocks.'], egg: ['clue', 'Dinosaur egg', 'Even giant long-necks began life in an egg.'], dragon: ['clue', 'Dragonfly', 'It holds still for a moment, then darts away over the water.']
};
