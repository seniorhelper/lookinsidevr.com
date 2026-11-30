// Route through the colony. Eye height is EYE above the floor. Scale: rider is ant-sized; 1 m here is about 5 mm real.
// Surface ground is y = 0 with a low mound over the nest. 'g' = ride on the ground (mound height + EYE).
// The entrance is a sloping tunnel on the east flank of the mound; the way out is a second ramp that surfaces on the north side.
export const EYE = 0.55;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const moundH = (x, z) => 0.85 * ss(14, 3.8, Math.hypot(x, z));
export const ROUTE = [
  // out on the north side of the mound, loop west and come back toward the mound (stop 0 faces the mound)
  [-1.6, 'g', -13.2], [-4.5, 'g', -15.6], [-8, 'g', -16.8], [-12, 'g', -17], [-16, 'g', -13], [-15, 'g', -6.5],
  // pass the mound on its west side, south across the gravel disc into the grass
  [-11.5, 'g', 1], [-8.5, 'g', 8], [-6, 'g', 16], [-4, 'g', 25], [-2, 'g', 34], [1, 'g', 43], [6, 'g', 51],
  // swing east and north through the grass (stop 2 dew drop) and back up the east flank of the mound
  [14, 'g', 56], [24, 'g', 56], [33, 'g', 50], [38, 'g', 40], [38, 'g', 30], [33, 'g', 20], [24.5, 'g', 12.5], [16, 'g', 8.2], [10.5, 'g', 5.4], [7.2, 'g', 3.5],
  // the entrance: a ramp that curls down to the south-west, always one ant-height over the tunnel floor
  [4.6, 0.80, 2.3], [3.1, -0.40, 4.9], [1.0, -1.55, 7.4], [-2.2, -2.55, 9.2], [-6, -3.25, 9.6], [-10, -3.75, 7.4], [-13.2, -4.05, 2.8],
  // stop 3 (tunnel junction) and the deep ring of chambers
  [-15.5, -4.3, -3.5], [-20, -4.7, -7.5], [-27, -5.5, -14], [-34, -6.5, -24], [-38, -7.4, -34], [-38, -8.2, -45], [-32, -9.0, -54], [-22, -9.8, -57],
  [-11, -10.6, -55], [-2, -11.4, -48], [6, -12.0, -40], [12, -12.4, -30], [19, -12.8, -22], [26, -13.4, -14], [30, -14.0, -3], [29, -14.6, 9],
  // the queen's chamber: straight across its floor, then out through the west wall
  [24, -15.0, 18], [16, -15.0, 22], [9, -15.0, 21.5], [4, -15.0, 19.8], [0.5, -14.6, 19.3],
  // the way out: one long ramp that curls north under the west side of the mound and surfaces on its north side
  [-4, -12.9, 17.3], [-8, -10.7, 13], [-9.6, -8.4, 7], [-8.6, -6.2, 1], [-5.6, -4.1, -3.4], [-2.3, -2.3, -6.4], [-1.3, -0.75, -9.7]
];
export function routePoints() { return ROUTE.map(p => [p[0], p[1] === 'g' ? moundH(p[0], p[2]) + EYE : p[1], p[2]]); }
