// Route and hive layout for "Inside a Beehive". Scale: 1 m in the world is about 1 mm in real life, so a worker bee
// is about 13 m long, a comb cell is about 5.4 m across and a wildflower is a sixty-meter saucer.
// The hive front faces +Z with its entrance slot at z = 0, floor (bottom board) at y = 0. Combs are vertical sheets
// (planes of constant x) that run front to back. Corridors between combs are widened a little so the rider fits.
import * as THREE from 'three';

export const HIVE = {
  HX: 200,          // outer half width of the box
  WT: 19,           // wall thickness
  ZB: -404,         // outer back face
  H1: 175,          // top of the brood box
  H2: 350,          // top of the second box
  ENT_W: 78, ENT_H: 19,   // entrance slot half width and height
  LAND: 70,         // landing board reaches out to z = +70
  P: 49, CT: 25,    // comb pitch (center to center) and comb thickness
  KMIN: -3, KMAX: 3,
  CY0: 26, CY1: 145,        // wax comb from bottom bar to top bar
  CZ0: -35, CZ1: -330,      // wax comb front and back (end bars sit just outside)
  BAR: 9,                   // end bar thickness along z
  TOP: 19,                  // top bar thickness
  BOT: 5,                   // bottom bar thickness
  DEPTH: 10.5,              // cell depth
  R: 5.4 / Math.sqrt(3),    // cell circumradius (5.4 m across the flats)
  GROUND: -390
};
export const CORR_A = -24.5, CORR_B = 24.5;
// the honey stop (corridor B): rider eye height and z
export const HONEY = { y: 49, z: -165 };

// The meadow loop is drawn long and then pulled in toward the hive (MZ) so the flights between the flower, the
// entrance and the take-off stay short at the engine's 1 to 3 m/s ride speed.
export const MZ = z => (z > 40 ? 40 + (z - 40) * 0.6 : z);
const MW = z => { const t = Math.min(1, Math.max(0, (z - 40) / 110)); return t * t * (3 - 2 * t); };
export const MX = (x, z) => x * (1 - 0.3 * MW(z));
// closed loop, starting in the meadow (u = 0) so the ride opens on the flowers
const ROUTE0 = [
  [64, 33, 186], [60, 38, 226], [42, 40.5, 258], [16, 39.5, 280], [-6, 37.5, 292], [-26, 36, 294], [-46, 35, 285],
  [-63, 34, 264], [-73, 32.5, 234], [-75, 30, 202], [-70, 26, 170], [-60, 21, 140], [-49, 16, 110], [-39, 12.5, 82],
  [-31, 10.4, 58], [-26.5, 9.7, 42], [-24.5, 9.5, 28], [-24.5, 9.5, 14], [-24.5, 9.6, -4], [-24.5, 10.6, -22],
  // corridor A: climb gently past the first cells to the dance floor and the brood nest
  [-24.5, 13.3, -40], [-24.5, 18, -58], [-24.5, 23.5, -76], [-24.5, 29, -94], [-24.5, 34.5, -114], [-24.5, 39.5, -136],
  [-24.5, 43.5, -158], [-24.5, 46, -180], [-24.5, 48.5, -202], [-24.5, 52.5, -226], [-24.5, 57, -250], [-24.5, 61, -272],
  [-24.5, 64, -294], [-24.5, 65.5, -315],
  // around the back ends of the frames into corridor B (a half circle of 24.5 m radius)
  [-24.5, 66.5, -336], [-19.8, 67, -350.4], [-7.6, 67.5, -359.3], [7.6, 67.5, -359.3], [19.8, 67, -350.4], [24.5, 66.5, -336], [24.5, 66.3, -315],
  // corridor B: the queen, then up past the honey stores and gently down to the entrance
  [24.5, 66, -296], [24.5, 66.3, -278], [24.5, 65.5, -260], [24.5, 63.5, -242], [24.5, 60.5, -225], [24.5, 57, -208], [24.5, 53, -190], [24.5, 49.6, -172], [24.5, 47.6, -154], [24.5, 44.6, -136], [24.5, 40.3, -118], [24.5, 35.6, -100], [24.5, 30.8, -82], [24.5, 26, -65], [24.5, 21.4, -49], [24.5, 17.2, -34], [24.5, 13.6, -20], [24.5, 11.5, -6],
  [25, 10.8, 12],
  // back out into the sun and up over the meadow
  [28, 12.3, 36], [34, 15, 66], [44, 19, 100], [56, 24.5, 138], [63, 28.5, 160]
];
export const ROUTE = ROUTE0.map(p => [MX(p[0], p[2]), p[1], MZ(p[2])]);
export function routePoints() { return ROUTE.map(p => p.slice()); }

// where each stop sits: the nearest point of the (arc-length parametrised) loop to a marked place
export const MARKS = [
  [MX(22, 276), 39, MZ(276)],       // 0 meadow flower: the hero flower ahead and below
  [-24.5, 9.5, 31],    // 1 hive entrance, on the landing board, the slot straight ahead
  [-24.5, 27, -88],    // 2 inside the comb, bee bread at eye level on the left
  [-24.5, 45, -166],   // 3 the dance floor: the dancer ahead on the right
  [-24.5, 61, -272],   // 4 the brood nest, brood cells on both sides
  [24.5, 66, -301],    // 5 the queen, ahead on the left
  [24.5, 49, -165],    // 6 honey making: fanners ahead on the left, wax builders up on the right
  [29, 14, MZ(44)]     // 7 back out into the sun
];
let CURVE = null;
export function curve() { if (!CURVE) CURVE = new THREE.CatmullRomCurve3(ROUTE.map(p => new THREE.Vector3(...p)), true, 'centripetal'); return CURVE; }
export function stopU() {
  const c = curve(), N = 6000, pts = c.getSpacedPoints(N);
  return MARKS.map(m => { let b = 0, bd = 1e18; for (let i = 0; i < N; i++) { const p = pts[i], d = (p.x - m[0]) ** 2 + (p.y - m[1]) ** 2 + (p.z - m[2]) ** 2; if (d < bd) { bd = d; b = i; } } return +(b / N).toFixed(4); });
}
