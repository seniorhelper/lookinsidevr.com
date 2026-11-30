// Route through the colony. Eye height is EYE above the floor. Scale: rider is ant-sized; 1 m here is about 5 mm real.
// Surface ground is y = 0. Nest entrance hole at the origin, a small vestibule chamber under it.
export const EYE = 0.55;
export const ROUTE = [
  // emerge from the entrance heading north, loop west and come back toward the mound (stop 0 faces the mound)
  [0.2, -1.1, -1.0], [0, 0.45, -5], [-1.5, 0.55, -11], [-6, 0.55, -16], [-12, 0.55, -17], [-16, 0.55, -13], [-15, 0.55, -6.5],
  // pass the mound on its west side, south across the gravel disc into the grass
  [-10.5, 0.55, 1], [-8, 0.55, 8], [-6, 0.55, 16], [-4, 0.55, 25], [-2, 0.55, 34], [1, 0.55, 43], [6, 0.55, 51],
  // swing east and north through the grass (stop 2 dew drop) and back in to the entrance from the east
  [14, 0.55, 56], [24, 0.55, 56], [33, 0.55, 50], [38, 0.55, 40], [38, 0.55, 30], [33, 0.55, 20], [24, 0.55, 11], [14, 0.55, 5.5], [7, 0.55, 2.4],
  // drop through the hole into the vestibule and out its west side
  [2.4, -0.5, 0.6], [-0.6, -2.0, 0.2], [-4.2, -3.0, -0.4], [-9, -3.6, -1.5],
  // stop 3 (tunnel junction) and the deep ring of chambers
  [-15, -4.2, -3], [-20, -4.6, -6], [-27, -5.5, -14], [-34, -6.5, -24], [-38, -7.4, -34], [-38, -8.2, -45], [-32, -9.0, -54], [-22, -9.8, -57],
  [-11, -10.6, -55], [-2, -11.4, -48], [6, -12.0, -40], [12, -12.4, -30], [19, -12.8, -22], [26, -13.4, -14], [30, -14.0, -3], [29, -14.6, 9],
  [24, -15.0, 18], [16, -15.0, 22],
  // climb the return shaft into the vestibule from the south
  [9, -13.6, 21], [4.5, -10.5, 16.5], [1.8, -7, 11], [0.6, -4.4, 5.5], [0.6, -2.6, 2]
];
export function routePoints() { return ROUTE.map(p => p.slice()); }
