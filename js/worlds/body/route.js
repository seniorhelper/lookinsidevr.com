// The body's route graph (hub and spoke, like real circulation):
//   bone marrow -> vena cava -> RIGHT HEART -> lungs -> LEFT HEART -> aortic arch
//   arch fork:      brain (carotid) | arm and hand (subclavian) | down the body (descending aorta)
//   abdomen fork:   liver (gut + portal vein) | kidneys | legs to the toes
//   every organ drains back through its own veins to the right heart, and the loop repeats.
// 3D points are metres in ride space (1 m is roughly 7.5 micrometres in a real body).
// The map figure is drawn separately (map.js); each segment also has a 2D polyline on that figure.

// key points where vessels meet (junctions = forks, merges = confluences)
const J1 = [60, 6, -6];        // top of the aortic arch
const J2 = [75, 0, 85];        // abdominal aorta
const M_RA = [-60, 0, 0];      // right atrium inlet (both vena cavae)
const M_SVC = [-20, 2, 40];    // superior vena cava top (jugular + subclavian veins)
const M_HI = [-60, 0, 58];     // hepatic veins join the inferior vena cava
const M_MID = [-60, 0, 112];   // renal veins join
const M_LOW = [-60, 0, 160];   // iliac veins join (legs, pelvis)

export const SEGMENTS = [
  { id: 'marrow', label: 'Bone marrow', next: 'ivcLow', start: true,
    points: [[-150, -8, 316], [-140, -8, 296], [-128, -7, 276], [-114, -6, 254], [-98, -4, 231], [-84, -2, 208], [-72, -1, 186], [-65, 0, 172], M_LOW] },
  { id: 'ivcLow', label: 'Inferior vena cava', next: 'ivcMid', points: [M_LOW, [-60, 0, 145], [-61, 1, 128], M_MID] },
  { id: 'ivcMid', label: 'Inferior vena cava', next: 'ivcHigh', points: [M_MID, [-60, 0, 98], [-61, 1, 78], M_HI] },
  { id: 'ivcHigh', label: 'Inferior vena cava', next: 'rheart', points: [M_HI, [-60, 0, 42], [-61, 1, 24], [-60, 0, 12], M_RA] },
  { id: 'svc', label: 'Superior vena cava', next: 'rheart', points: [M_SVC, [-34, 1, 38], [-46, 0, 30], [-54, 0, 18], [-58, 0, 8], M_RA] },
  { id: 'rheart', label: 'Right heart', next: 'lung',
    points: [M_RA, [-60, 0, -10], [-60, -1, -24], [-59, -2, -38], [-56, -1, -52], [-51, 1, -66], [-45, 3, -80], [-38, 4, -93]] },
  { id: 'lung', label: 'Lungs', next: 'lheart',
    points: [[-38, 4, -93], [-31, 5, -104], [-20, 6, -118], [-6, 7, -131], [12, 8, -139], [30, 8, -135], [45, 7, -125], [55, 5, -114], [60, 3, -104]] },
  { id: 'lheart', label: 'Left heart', junction: 'arch',
    points: [[60, 3, -104], [61, 2, -92], [62, 0, -78], [62, -1, -62], [61, 0, -46], [60, 3, -32], [60, 5, -18], J1] },
  // ---- arch fork ----
  { id: 'brain', label: 'Brain', next: 'svc',
    points: [J1, [54, 7, 2], [42, 8, 8], [24, 9, 12], [6, 9, 16], [-4, 7, 26], [-12, 4, 35], M_SVC] },
  { id: 'arm', label: 'Arm and hand', next: 'svc',
    points: [J1, [57, 5, 7], [50, 3, 24], [38, 1, 40], [20, -1, 52], [2, -1, 56], [-10, 1, 48], M_SVC] },
  { id: 'aortaD', label: 'Descending aorta', junction: 'abd',
    points: [J1, [64, 5, 6], [70, 3, 24], [74, 1, 46], [75, 0, 66], J2] },
  // ---- abdomen fork ----
  { id: 'liver', label: 'Gut and liver', next: 'ivcHigh',
    points: [J2, [69, -1, 95], [58, -3, 100], [40, -5, 100], [20, -6, 96], [0, -5, 92], [-18, -4, 90], [-34, -2, 82], [-50, -1, 74], M_HI] },
  { id: 'kidney', label: 'Kidney', next: 'ivcMid',
    points: [J2, [75, -1, 100], [72, -3, 118], [60, -5, 134], [40, -6, 144], [16, -5, 146], [-8, -4, 144], [-26, -3, 140], [-38, -2, 136], [-50, -1, 128], M_MID] },
  { id: 'leg', label: 'Leg and toes', next: 'ivcLow',
    points: [J2, [80, -1, 98], [88, -4, 122], [88, -8, 155], [79, -11, 185], [58, -12, 205], [32, -12, 212], [8, -11, 206], [-14, -9, 198], [-30, -6, 192], [-44, -4, 184], [-54, -2, 174], [-58, -1, 168], M_LOW] }
];

export const JUNCTIONS = {
  arch: { title: 'The aortic arch: choose your path', where: 'Top of the aortic arch',
    choices: [
      { seg: 'brain', label: 'Brain', teaser: 'Up the carotid artery to the neurons' },
      { seg: 'arm', label: 'Arm and hand', teaser: 'Out the subclavian artery to the fingertips' },
      { seg: 'aortaD', label: 'Down the body', teaser: 'Liver, kidneys or legs come next' }
    ], default: 2 },
  abd: { title: 'The abdominal aorta: choose your path', where: 'Abdominal aorta',
    choices: [
      { seg: 'liver', label: 'Liver', teaser: 'Through the gut, then the portal vein' },
      { seg: 'kidney', label: 'Kidneys', teaser: 'Into a filter called a glomerulus' },
      { seg: 'leg', label: 'Legs to the toes', teaser: 'The longest trip, and the narrowest squeeze' }
    ], default: 2 }
};
