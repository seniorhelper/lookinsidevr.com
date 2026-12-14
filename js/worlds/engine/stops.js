// Stops, quiz questions, missions and find-by-looking facts. Every fact is verified (sources in FACTS-SOURCES.md),
// written for ages 10 and up, and worded conservatively. u comes from the route itself (the tagged key points in path.js).
import { TAG } from './path.js';

export const STOPS = [
  { title: 'The air filter', u: TAG.s0,
    quiz: { q: 'Which gas in air does the engine need to burn its fuel?', choices: ['Oxygen', 'Nitrogen', 'Helium'], answer: 0, why: 'Air is about 21% oxygen. Fuel needs oxygen to burn.' },
    facts: ['Air is about 21% oxygen. Almost all the rest is nitrogen. The engine needs the oxygen to burn its fuel.',
      'To burn gasoline completely, an engine needs about 14 to 15 kilograms of air for every kilogram of fuel.',
      'In modern fuel-injected cars, replacing a clogged air filter does not improve gas mileage, but it can help the car speed up better.'],
    fun: 'Hi, I\'m Sparky! You are a tiny puff of air now. Let\'s drift over this paper mountain range and squeeze through.' },
  { title: 'The throttle valve', u: TAG.s1,
    quiz: { q: 'What happens to the throttle plate when the driver presses the gas pedal?', choices: ['It opens', 'It closes', 'It melts'], answer: 0, why: 'The plate tilts open to let more air into the engine.' },
    facts: ['This round metal plate is the throttle valve. It turns on a shaft and controls how much air flows into the engine.',
      'When the driver presses the gas pedal, the plate tilts open and lets more air in. Let go, and it closes again.',
      'More air needs more fuel. A sensor measures the air coming in, and the engine computer has the injectors spray more fuel to match.'],
    fun: 'A giant door that tilts! We\'ll slip up the side hose and sneak into the top of the engine.' },
  { title: 'Camshaft and timing chain', u: TAG.s2,
    quiz: { q: 'How many times does the crankshaft turn for each turn of the camshaft?', choices: ['Once', 'Twice', 'Ten times'], answer: 1, why: 'The camshaft sprocket is bigger, so the camshaft turns at half the speed.' },
    facts: ['Each egg-shaped bump on the camshaft is a cam lobe. As the shaft turns, the lobes push the valves open.',
      'A chain loops around a small sprocket on the crankshaft and a bigger sprocket on the camshaft.',
      'The crankshaft turns two times for every one turn of the camshaft. So each valve opens once for every four strokes of its piston.'],
    fun: 'Bumpy road! These cam lobes are like fingers tapping the valves open, right on time.' },
  { title: 'The crankcase', u: TAG.s3,
    quiz: { q: 'What turns the pistons\' up-and-down push into spinning?', choices: ['The crankshaft', 'The air filter', 'The muffler'], answer: 0, why: 'Connecting rods link the pistons to the crankshaft, which turns their push into rotation.' },
    facts: ['Connecting rods link the pistons to the crankshaft. Together they turn the up-and-down push into spinning.',
      'Motor oil keeps metal parts from rubbing, helps cool the engine and picks up dirt, carrying it to the oil filter.',
      'Using the grade of oil the car maker recommends can improve gas mileage by 1% to 2%.',
      'A little gas leaks past the piston rings into this crankcase. A ventilation system sends it back to be burned. It was the first car pollution control in the United States, required in California in 1961.'],
    fun: 'Splish! Everything down here is slick with warm oil. Watch the crankshaft swing the rods around.' },
  { title: 'The fuel injector', u: TAG.s4,
    quiz: { q: 'During which stroke are fuel and air pulled into the cylinder?', choices: ['Intake', 'Power', 'Exhaust'], answer: 0, why: 'Intake comes first: the piston moves down and the fuel and air mix flows in.' },
    facts: ['During the intake stroke, fuel is mixed with air and pulled into the cylinder.',
      'The more air comes in, the more fuel the injectors spray, so the mix stays right for burning.',
      'When gasoline burns, its hydrogen joins oxygen to make water, and its carbon joins oxygen to make carbon dioxide.'],
    fun: 'Psst, here comes the mist! Now we are a fuel and air mix. Next stop: through the valve!' },
  { title: 'The combustion chamber', u: TAG.s5,
    quiz: { q: 'Which part makes the spark that lights the fuel?', choices: ['The spark plug', 'The piston', 'The camshaft'], answer: 0, why: 'The spark plug makes a small electric spark when the mix is squeezed tight.' },
    facts: ['Most car engines are four-stroke engines. The four strokes are intake, compression, power and exhaust.',
      'The piston squeezes the fuel and air mix. Then the spark plug makes a small electric spark that lights it.',
      'The hot, expanding gases push the piston down, and that turns the crankshaft.',
      'Each cylinder fires once every two turns of the crankshaft. At 3,000 rpm that is 25 sparks a second in each cylinder, or 100 a second in a four-cylinder engine. We slowed it way down for you.'],
    fun: 'This is the big moment! Time is super slow in here, so the flame drifts out gently. Look up at the spark plug!' },
  { title: 'The catalytic converter', u: TAG.s6,
    quiz: { q: 'What is inside a catalytic converter?', choices: ['A ceramic honeycomb', 'A big fan', 'Engine oil'], answer: 0, why: 'A ceramic honeycomb coated with precious metals cleans the exhaust.' },
    facts: ['In a typical gasoline car, only about 16% to 25% of the energy in the fuel ends up turning the wheels. Engine losses use up about 68% to 72%.',
      'Inside is a ceramic honeycomb coated with precious metals: platinum, palladium and rhodium.',
      'They turn carbon monoxide into carbon dioxide, unburned fuel into carbon dioxide and water, and nitrogen oxides into nitrogen.',
      'Catalytic converters use most of the palladium and rhodium used in the whole world.'],
    fun: 'Honeycomb tunnel ahead! These warm walls clean up the exhaust as we drift through.' },
  { title: 'The muffler', u: TAG.s7,
    quiz: { q: 'How does a muffler make an engine quieter?', choices: ['It bounces sound back', 'It adds more oil', 'It cools the fuel'], answer: 0, why: 'Its tubes, walls and chambers bounce sound waves back toward the engine, so less noise gets out.' },
    facts: ['This is the muffler. Its tubes, walls and chambers bounce sound waves back toward the engine, so less noise comes out of the tailpipe.',
      'The tailpipe is next. Burning one gallon of gasoline sends about 8,887 grams (19.6 pounds) of carbon dioxide out of it.',
      'A typical passenger vehicle puts out about 4.6 metric tons of carbon dioxide a year.',
      'Idling for more than 10 seconds uses more fuel than turning the engine off and starting it again.'],
    fun: 'Shh, this is the quiet room. The tailpipe is just ahead, then fresh air and sunshine before the front grille pulls us back in!' }
];

export const MISSIONS = [
  { id: 'valves', title: 'Find 4 valves', kind: 'find', tag: 'valve', count: 4, short: 'Valves' },
  { id: 'oil', title: 'Find 3 oil drops', kind: 'find', tag: 'oil', count: 3, short: 'Oil' },
  { id: 'spark', title: 'Find the spark plug', kind: 'find', tag: 'spark', count: 1, short: 'Plug' },
  { id: 'quiz', title: 'Answer 5 questions', kind: 'quiz', count: 5 }
];
export const BADGE = { title: 'Junior Mechanic', line: 'You rode a puff of air through a whole running engine, from the air filter to the tailpipe.' };

// things the rider can find by looking at them (label, fact)
export const FINDS = {
  throttle: { tag: 'valve', label: 'Throttle valve', fact: 'The throttle valve controls how much air gets in. It tilts open when the driver presses the gas pedal.' },
  pcv: { tag: 'valve', label: 'Ventilation valve', fact: 'This valve lets gas that leaked into the crankcase flow back to the engine to be burned.' },
  camValve: { tag: 'valve', label: 'Valve spring', fact: 'As the camshaft turns, a cam lobe pushes on this valve to open it.' },
  intake: { tag: 'valve', label: 'Intake valve', fact: 'The intake valve opens to let the fuel and air mix into the cylinder.' },
  exhaust: { tag: 'valve', label: 'Exhaust valve', fact: 'The exhaust valve opens to let the burned gas out of the cylinder.' },
  oilCam: { tag: 'oil', label: 'Oil drop', fact: 'Motor oil keeps the cam lobes from rubbing metal on metal.' },
  oilPan: { tag: 'oil', label: 'Oil pool', fact: 'Motor oil also helps cool the engine and picks up dirt, carrying it to the oil filter.' },
  oilChain: { tag: 'oil', label: 'Oil drop', fact: 'Motor oil reduces friction and wear between moving metal parts.' },
  oilCrank: { tag: 'oil', label: 'Oil splash', fact: 'Using the oil grade the car maker recommends can improve gas mileage by 1% to 2%.' },
  plug: { tag: 'spark', label: 'Spark plug', fact: 'The spark plug makes a small electric spark that lights the squeezed fuel and air mix.' },
  plugWell: { tag: 'spark', label: 'Spark plug tube', fact: 'Down this tube is a spark plug. It fires once every two turns of the crankshaft.' }
};
