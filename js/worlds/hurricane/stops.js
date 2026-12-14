// Stops, quiz questions, missions and find-by-looking facts. Every fact is checked against a real source
// (NOAA, NASA, university; see FACTS-SOURCES.md), kid-friendly and worded calmly. Safety lines stay honest and simple.
import { STOP_U } from './path.js';

export const STOPS = [
  { title: 'Warm tropical sea: the fuel', u: STOP_U[0],
    quiz: { q: 'How warm must the ocean be for a hurricane to form?', choices: ['At least 80°F (27°C)', 'About 50°F (10°C)', 'Any temperature works'], answer: 0,
      why: 'Hurricanes only form where the sea is at least 80°F, and that warm layer reaches about 50 meters deep.' },
    facts: ['Hurricanes form only over warm ocean water: at least 80°F (about 27°C), with that warmth reaching about 50 meters (165 feet) deep.',
      'Wind blowing over the warm sea makes water evaporate. The water vapor rises, cools, and turns back into droplets that build clouds.',
      'Scientists describe these storms as engines that run on warm, moist air.',
      'Weather buoys out at sea measure wind, waves, air pressure, and air and sea temperature, and send it to forecasters.'],
    fun: "Hi! I'm Splash, a drop of seawater. Today I'm your copilot. I've been a cloud before, you know. Several times. It's a whole thing." },
  { title: 'Clouds that build a storm', u: STOP_U[1],
    quiz: { q: 'Clouds form when water vapor condenses. What does that release into the air?', choices: ['Heat', 'Salt', 'Lightning bolts'], answer: 0,
      why: 'Condensing water vapor gives off heat. The warmed air rises and the clouds grow taller and taller.' },
    facts: ['When water vapor condenses into cloud droplets, it releases heat into the air. That warm air rises, and the clouds grow taller.',
      'A spinning group of thunderstorms with winds below 39 mph is called a tropical depression.',
      'When the winds reach 39 mph, it becomes a tropical storm and gets a name from that year\'s list.',
      'Atlantic storm names come from six lists that take turns, one each year. A name is retired if a storm was very deadly or costly.'],
    fun: 'Look at them grow! Every one of these towers is full of droplets like me, riding the warm air up.' },
  { title: 'The spiral rain bands', u: STOP_U[2],
    quiz: { q: 'Which way do hurricanes spin north of the equator?', choices: ['Counterclockwise', 'Clockwise', 'They do not spin'], answer: 0,
      why: "North of the equator they spin counterclockwise (seen from above). South of it, clockwise. Earth's spin causes this." },
    facts: ['Rain bands are curved lines of clouds and thunderstorms that trail out from the eyewall in a spiral.',
      'Between the bands there are sometimes gaps with no rain or wind. Then the next band arrives.',
      'North of the equator, hurricanes spin counterclockwise. South of the equator, they spin clockwise. Earth\'s rotation causes this through the Coriolis force.',
      'A typical hurricane is about 300 miles wide, but sizes vary a lot. Size does not tell you how strong a storm is.'],
    fun: 'Wheee, a rain band! Hello, cousins! Okay, I know that is a lot of cousins.' },
  { title: 'The eye: calm in the middle', u: STOP_U[3],
    quiz: { q: 'What is the air in the eye of a hurricane doing?', choices: ['Slowly sinking', 'Rushing upward', 'Freezing solid'], answer: 0,
      why: 'Air slowly sinks in the eye. That is why it is calm and often clear, sometimes with blue sky or stars.' },
    facts: ['The eye is the calm center of the storm. Its air slowly sinks, and sometimes you can see blue sky or stars.',
      'Most eyes are about 20 to 40 miles (30 to 60 km) across. A few are as small as 5 miles or wider than 120 miles.',
      'When the eye passes over a town, the calm does not last. The other side of the eyewall comes next, with winds from the opposite direction, so people stay indoors.',
      'A radar study of 33 hurricanes that hit the U.S. coast or Puerto Rico from 2011 to 2020 found signs of birds or insects caught in the eye of every one.'],
    fun: 'Ta-da! The eye! Walls of cloud all the way around, sunshine pouring in. Some seabirds end up riding along in here too. Look for them!' },
  { title: 'The eyewall', u: STOP_U[4],
    quiz: { q: 'What do hurricane hunter crews drop into the storm?', choices: ['Dropsondes', 'Rain gauges', 'Anchors'], answer: 0,
      why: 'A dropsonde falls on a small parachute and radios back temperature, wind, humidity and air pressure.' },
    facts: ['The eyewall is a ring of tall thunderstorms around the eye. It usually has the strongest winds and the heaviest rain.',
      'NOAA\'s propeller hurricane hunter planes fly through the eyewall into the eye, between 8,000 and 10,000 feet up. Inside the eyewall, crews say you can\'t see anything out the windows.',
      'They drop dropsondes: instrument tubes on small parachutes that radio back temperature, wind, humidity and air pressure twice every second.',
      'The Saffir-Simpson scale rates hurricanes from Category 1 (winds of 74 to 95 mph) to Category 5 (157 mph or more).'],
    fun: 'There it is: the eyewall, where the strongest winds usually blow. We fly back through it next. I made it extra smooth for you. Real hurricane hunters get the bumpy version.' },
  { title: 'High above the storm', u: STOP_U[5],
    quiz: { q: 'What is a hurricane called in the Northwest Pacific Ocean?', choices: ['A typhoon', 'A tornado', 'A monsoon'], answer: 0,
      why: 'Same kind of storm, different name: hurricane in the North Atlantic and the central and eastern North Pacific, typhoon in the Northwest Pacific.' },
    facts: ['At the top of the storm, air spreads outward. North of the equator, these high clouds turn clockwise, the opposite way from the winds near the sea.',
      'Weather satellites watch hurricanes from about 22,236 miles above the equator. They move as fast as Earth spins, so they stay over the same spot.',
      'One hurricane hunter jet cruises at about 45,000 feet, high above the storm.',
      'The name depends on the ocean: hurricane in the North Atlantic and the central and eastern North Pacific, typhoon in the Northwest Pacific, tropical cyclone in the South Pacific and Indian Ocean.'],
    fun: 'Look down! That whole swirl is one storm. From up here it looks almost peaceful. Almost.' },
  { title: 'Landfall: the storm fades', u: STOP_U[6],
    quiz: { q: 'Why does a hurricane weaken over land?', choices: ['No warm sea to feed it', 'Trees block the wind', 'It gets too cold to rain'], answer: 0,
      why: 'Over land the storm is no longer fed by the energy of warm ocean water, its fuel, so it usually weakens.' },
    facts: ['Over land, a hurricane usually weakens, because it is no longer fed by the energy of warm ocean water.',
      'Storm surge is a rise of seawater pushed toward the shore by the storm\'s winds. On the coast, storm surge and big waves are the biggest danger to life and property.',
      'Forecasters issue a hurricane watch about 48 hours before strong winds could arrive, and a hurricane warning about 36 hours before they are expected.',
      'Families stay safe by having a plan and always following evacuation orders from local emergency managers. Farther inland, flooding from heavy rain is the main threat.'],
    fun: 'Everyone down there got the warning in time and made a plan. That is the whole point of hunting hurricanes!' }
];

export const MISSIONS = [
  { id: 'buoys', title: 'Find 3 weather buoys', kind: 'find', tag: 'buoy', count: 3, short: 'Buoys' },
  { id: 'sondes', title: 'Spot 3 dropsondes on parachutes', kind: 'find', tag: 'sonde', count: 3, short: 'Sondes' },
  { id: 'birds', title: 'Find 3 seabirds riding the eye', kind: 'find', tag: 'bird', count: 3, short: 'Birds' },
  { id: 'quiz', title: 'Answer 4 questions', kind: 'quiz', count: 4 }
];

export const BADGE = { title: 'Junior Hurricane Hunter', line: 'You flew a hurricane from warm sea to landfall, through the eyewall and into the calm eye.' };

export const FINDS = {
  buoy: { tag: 'buoy', label: 'Weather buoy', fact: 'Buoys like this measure wind, waves, air pressure, and air and sea temperature out where no one lives.' },
  sonde: { tag: 'sonde', label: 'Dropsonde', fact: 'A dropsonde hangs from a parachute about a foot wide and radios its readings twice every second as it falls.' },
  bird: { tag: 'bird', label: 'Seabird in the eye', fact: 'Weather radar shows birds can get caught in a hurricane\'s eye. Stronger storms seem to trap and carry more of them.' }
};
