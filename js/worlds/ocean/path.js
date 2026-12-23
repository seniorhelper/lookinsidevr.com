// Route, seabed and layout for "Inside the Ocean: Coral Reef Dive". Scale: 1 m in the world = 1 m in real life.
// Plan (top view, +x east, +z south, +y up, the sea surface is y = 0):
//   the dive starts just under the surface over a shallow sand patch (x ~ 0), swims east along the reef: the reef crest
//   (a raised coral ridge), the anemone garden, a cleaning station, the parrotfish patch and an octopus den on rubble
//   close to the edge. At x ~ 98 the reef ends in a wall that drops into deep blue water. The route slips over the lip,
//   runs south along the wall face, swings out into open blue water, comes back over the lip onto a sand flat with
//   seagrass (z > 45, about 14 m deep) and rises north-west to a safety stop at 5 m before the descent again.
// The loop is tuned so its length is close to 278 m: the engine's 60-second "real-speed lap" then rides at 278/60 =
// 4.6 m/s, which is 9 knots (1 knot = 0.5144 m/s). tools/route-check.mjs prints the exact length and knots.
export const SURFACE_Y = 0;
const cl = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// the wall line (x of the lip) as a function of z
export function wallX(z) { return 98 + 3 * Math.sin(z * 0.07 + 1) + 1.5 * Math.sin(z * 0.19 + 0.3); }

// how "sand flat" a place is: 0 on the reef, 1 on the southern sand flat
export function sandK(x, z) { return ss(36, 50, z) * (1 - ss(96, 99, x)); }

// seabed height (no corals), smooth; the wall face itself is its own mesh, past the lip this dives steeply
export function floorY(x, z) {
  let y = -5.6 - 6.4 * ss(-6, 92, x);                                                // reef flat, deeper to the east
  y += 1.3 * Math.exp(-(((x - 27) / 7) ** 2)) * (1 - ss(28, 42, z));                 // the reef crest ridge
  y += 0.55 * Math.sin(x * 0.23 + z * 0.11) * Math.cos(z * 0.21 - x * 0.07) + 0.35 * Math.sin(x * 0.61 - z * 0.47);   // lumps and gullies
  const s = sandK(x, z);
  y = y * (1 - s) + (-14 + 0.18 * Math.sin(x * 0.09) * Math.cos(z * 0.13)) * s;     // the sand flat
  const d = x - wallX(z);
  if (d > -2) y -= 70 * ss(-2, 7, d) ** 1.2;                                          // the drop-off
  return y;
}

// eye positions [x, y, z]; stops are tagged (names are the anchor names in anchors.js)
export const ROUTE = [
  [3, -2.6, -1.5, 'descent'], [9, -3.1, -4.2], [15, -3.8, -6],
  [24, -3.7, -6.5, 'crest'], [32, -4.7, -5.5],
  [41, -6.4, -3.2, 'anemone'], [49, -7.2, -1],
  [57, -7.9, 1.5, 'cleaning'], [64, -8.6, 2],
  [71, -9.1, 0.5, 'parrotfish'], [78, -9.4, -1.5],
  [86, -9.6, -1, 'octopus'], [93, -10.2, 3], [99.5, -10.2, 8], [104, -13.5, 13.5],
  [101.7, -17.0, 21, 'wall'], [103.6, -17.4, 28.5],
  [109.5, -16.6, 35, 'blue'], [108.5, -15.2, 42], [102.5, -13.4, 48.5],
  [96, -12.0, 53], [86, -11.8, 55.5, 'sand'], [76, -10.9, 56], [64, -9.2, 54],
  [50, -6.8, 50], [39, -5.0, 46, 'ascent'], [27, -4.2, 38], [17, -3.4, 26], [9, -2.8, 12.5]
];
export const STOP_NAMES = ['descent', 'crest', 'anemone', 'cleaning', 'parrotfish', 'octopus', 'wall', 'blue', 'sand', 'ascent'];
export function routePoints() { return ROUTE.map(p => [p[0], p[1], p[2]]); }
