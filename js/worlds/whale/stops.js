// Stops, quiz questions, missions and find-by-looking facts for "Inside a Blue Whale". Sources: FACTS-SOURCES.md.
export const STOPS = [
  { title: 'There she blows', kicker: 'Stop 1 · The open ocean', pal: [0x2f5f78, 0xe8b46a],
    facts: ['That long grey back belongs to a blue whale, the largest animal ever to live on Earth. It is bigger than any known dinosaur.', 'The spout is not a fountain. It is air and tiny drops of water vapor, and it can rise more than 9 meters (30 feet).', 'A blue whale has two blowholes. They sit behind a raised splash guard that keeps water out.', 'Blue whales can live for 80 to 90 years.'],
    fun: 'Biggest hello in the world.',
    quiz: { q: 'What is a whale spout made of?', choices: ['Air and water vapor', 'Sea water like a hose', 'Smoke'], answer: 0, why: 'The whale breathes out. The warm breath turns into a tall cloud of mist.' } },
  { title: 'Eye to eye with a giant', kicker: 'Stop 2 · True size', pal: [0x2b6a8a, 0x9fb6bd],
    facts: ['This whale is shown at its real size: 28 meters (92 feet) from nose to tail. Take your time. The tail is still on its way.', 'Blue whales grow to between 25 and 32 meters (82 to 105 feet) long and can weigh up to 200 tons.', 'Under the skin lies a thick layer of fat called blubber, 5 to 30 centimeters (2 to 14 inches) deep.', 'It is one of the loudest animals. Its songs reach nearly 200 decibels in water.'],
    fun: 'Please keep your arms inside the ocean at all times.',
    quiz: { q: 'How long can a blue whale grow?', choices: ['Up to 105 feet', 'Up to 30 feet', 'Up to 500 feet'], answer: 0, why: 'Blue whales reach 82 to 105 feet, or 25 to 32 meters.' } },
  { title: 'The krill cloud', kicker: 'Stop 3 · You are shrinking', pal: [0x2f7f9a, 0xe98a5a],
    facts: ['Look at the krill. They seem to grow, but it is you who is shrinking. From here on you are about as small as a krill.', 'These little animals are what the giant eats. One study found that a blue whale eats about 16 tons a day while it is feeding.', 'Being tiny is the only way in. The throat of a baleen whale is narrow, so it cannot swallow big things.', 'The rest of this trip is an imagined shortcut through the body. In a real whale these places are not joined like this.'],
    fun: 'Smile. You are now officially snack sized.',
    quiz: { q: 'How big are you now?', choices: ['About as big as a krill', 'As big as a whale', 'As big as a car'], answer: 0, why: 'You shrank, so the inside of the whale will look enormous.' } },
  { title: 'The big gulp', kicker: 'Stop 4 · Lunge feeding', pal: [0x3a6f86, 0xd98f86],
    facts: ['Here comes the mouth. The whale lunges forward and takes in one huge gulp of water and krill.', 'The throat has long folds, called pleats. They stretch out like a balloon, and the mouth fills in about 5 seconds. Here it is slowed down for you.', 'One gulp of a big whale can hold about 70,000 liters of water. The gulp can weigh more than the whale itself.', 'You are safe in here. The light only fades because the mouth is closing.'],
    fun: 'Table for one krill, please.',
    quiz: { q: 'What stretches when the mouth fills?', choices: ['The pleated throat', 'The tail', 'The eyes'], answer: 0, why: 'The folds in the throat open up and make room for a huge gulp.' } },
  { title: 'The baleen forest', kicker: 'Stop 5 · Hair and fingernails', pal: [0x24414f, 0x8fc3d2],
    facts: ['Blue whales have no teeth. They have baleen: black plates that hang from the upper jaw, up to about 400 on each side.', 'Baleen is made of keratin, the same stuff as your fingernails and hair.', 'The inner edges are frayed into bristles. Together they work like a giant strainer.', 'Watch the drifting specks. The tongue and throat push the water out through the baleen, and the krill stay behind.'],
    fun: 'The largest comb you will ever see.',
    quiz: { q: 'What is baleen made of?', choices: ['Keratin, like fingernails', 'Bone', 'Wood'], answer: 0, why: 'Keratin also makes your hair and your fingernails.' } },
  { title: 'The tongue and the plug', kicker: 'Stop 6 · Back of the mouth', pal: [0xc98a86, 0x7a4a5a],
    facts: ['That soft hill below you is the tongue. The tongue alone can weigh as much as an elephant.', 'Look ahead to the back of the mouth. The round cushion is a plug of muscle and fat.', 'During a lunge the plug keeps water out of the throat. Scientists described it in 2022.', 'Now the plug lifts out of the way, and the narrow throat opens for you.'],
    fun: 'Best door in the ocean. No handle needed.',
    quiz: { q: 'What does the plug at the back of the mouth do?', choices: ['Keeps water out of the throat', 'Makes the whale float', 'Catches fish'], answer: 0, why: 'It seals the throat while the mouth is full of water.' } },
  { title: 'The stomach', kicker: 'Stop 7 · Dinner by lantern light', pal: [0xd9896a, 0x8a4a52],
    facts: ['Down the narrow throat, and here is dinner. The krill drift through the stomach like little orange lanterns.', 'The soft folds in the wall are shown much larger than you would expect, because you are so small.', 'It takes a lot of krill to run a whale: about 16 tons on a feeding day.', 'Do not worry about the menu. You are only visiting.'],
    fun: 'Everything here is krill. The chef is very focused.',
    quiz: { q: 'What does a blue whale eat?', choices: ['Krill', 'Seals', 'Seaweed'], answer: 0, why: 'About 16 tons of krill on a feeding day, according to a study in Nature.' } },
  { title: 'The heart', kicker: 'Stop 8 · Slow and mighty', pal: [0xb8474a, 0xe9b59a],
    facts: ['Listen for the beat. On a dive the heart beats only 4 to 8 times a minute, and sometimes just 2.', 'A blue whale heart weighed in 2015 was about 180 kilograms (400 pounds), about the size of a golf cart.', 'You may have heard that people could swim through its arteries. That is a myth. You fit because you are krill sized.', 'The big way out is the aorta. It stretches to store blood and lets it flow on slowly between the beats.', 'The first recording of a blue whale heartbeat was made in Monterey Bay and published in 2019.'],
    fun: 'Wait for it. Wait for it. Thump.',
    quiz: { q: 'How fast does the heart beat on a dive?', choices: ['4 to 8 beats a minute', '100 beats a minute', '1,000 beats a minute'], answer: 0, why: 'At the surface it speeds up to 25 to 37 beats a minute.' } },
  { title: 'The lungs', kicker: 'Stop 9 · Rising with the breath', pal: [0xe6a79c, 0x8a6a9a],
    facts: ['A whale is a mammal, so it breathes air just like you. These soft little rooms fill with air.', 'Feel the walls move slowly in and out. That is the breath.', 'When the whale comes up to breathe, its heart speeds up to 25 to 37 beats a minute.', 'All that air leaves through the blowholes. Guess which way you are going.'],
    fun: 'Hold on to your hat.',
    quiz: { q: 'How does a blue whale get its air?', choices: ['It comes up to breathe', 'Through its skin', 'It needs no air'], answer: 0, why: 'Whales breathe air through two blowholes on top of the head.' } },
  { title: 'Out with the spout', kicker: 'Stop 10 · Back in the sun', pal: [0x86a9c4, 0xf0c078],
    facts: ['Whoosh! Out you go with the spout, and you are your own size again.', 'Look: a second whale, and a calf swimming close beside it.', 'Whaling nearly wiped blue whales out. Today they are protected, but still endangered.', 'About 10,000 or more are left. The main dangers now are ship strikes and fishing gear, so people work to keep the sea safe for them.'],
    fun: 'Five stars. Would be exhaled again.',
    quiz: { q: 'What is a big danger to blue whales today?', choices: ['Ships and fishing gear', 'Sharks', 'Cold water'], answer: 0, why: 'Ship strikes and fishing gear are the main dangers today, says NOAA.' } }
];
export const MISSIONS = [
  { id: 'krill', title: 'Spot 4 krill up close', kind: 'find', tag: 'krill', count: 4, short: 'Krill' },
  { id: 'clue', title: 'Find 5 whale secrets', kind: 'find', tag: 'clue', count: 5, short: 'Secrets' },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5, short: 'Quiz' }
];
export const BADGE = { title: 'Junior Whale Explorer', line: 'You rode with the largest animal ever, from the big gulp to the spout.' };
// [tag, label, fact]
export const FINDS = {
  krill: ['krill', 'Krill', 'Small animal, big job: krill are the food of the largest animal on Earth.'],
  krill2: ['krill', 'Krill lantern', 'About 16 tons of these on a feeding day.'],
  barnacle: ['clue', 'Barnacle marks', 'Pale rings and scratches on the skin tell where this whale has been.'],
  eye: ['clue', 'The eye', 'One small eye on each side of a very large face.'],
  ring: ['clue', 'Bubble ring', 'A ring of air on its way up.'],
  fringe: ['clue', 'Baleen fringe', 'Bristles made of keratin, like your hair. They hold the krill back.'],
  strings: ['clue', 'Valve strings', 'Strong strings hold the soft doors of the heart in place.'],
  aorta: ['clue', 'The aorta', 'It stretches with each beat and lets the blood out slowly.'],
  calf: ['clue', 'The calf', 'A young whale, swimming close to a grown one.']
};
