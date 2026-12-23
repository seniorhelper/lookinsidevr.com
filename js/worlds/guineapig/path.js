// Route and layout for "Inside a Guinea Pig Home". Scale: 1 m in the world is 4 cm in real life (everything is 25 times
// bigger), so Fluffles is about 6 m long and the rider's eyes are where a guinea pig's eyes are, about 7 cm off the floor.
// Plan (top view, +x east, +z south): kitchen cabinets along the north wall (z = -52), the pop-up playpen at (0, -20),
// the dream habitat (a big grid-and-tray cage) south of it, the west wall at x = -45. The wild grassland lies west of
// that wall (x < -50): it shares no space with the kitchen on screen, because the two sets are never drawn together
// (each tunnel has a dog-leg in the middle where the swap happens out of sight).
import * as THREE from 'three';

export const EYE = 1.8;
export const PEN = { x: 0, z: -20, r: 19, h: 15 };            // pop-up playpen (152 cm across, 60 cm tall)
export const HAB = { x0: -30, x1: 22, z0: 5, z1: 47, tray: 3.5, grid: 8.75, loftY: 3.0 };
export const LOFT = { x0: -8, x1: 16, z0: 35.5, z1: 45.5 };
export const CAB = { z: -52, wall: -67, top: 22.5, x0: -45, x1: 110 };
export const WALLX = -45;
export const TUBE_R = 3.2;
// outdoor ground: gentle undulation, flattened along the runways (pressed into the grass by many little feet)
export function groundH(x, z) {
  const n = Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.05 - 0.4) * 0.9 + Math.sin(x * 0.11 + z * 0.07) * 0.35;
  const k = Math.min(1, Math.max(0, (-62 - x) / 10));   // flat (y = 0) where the tunnels run, under their floors
  return n * 0.8 * k * k * (3 - 2 * k);
}

// [x, z, floor] ; floor 'g' = outdoor ground. Tags mark tunnel spans for the tunnel builder.
export const ROUTE = [
  [44, 27, 0], [38, 14, 0], [33, 2, 0], [27, -7, 0], [22.5, -12.5, 0], [19.5, -15, 0.06],
  [13, -16, 0.32], [5, -19, 0.32], [-1, -20.5, 0.32], [-6, -21.6, 0.32], [-9, -24.3, 0.06], [-12.2, -26, 0.06], [-15.5, -24.2, 0.06],
  [-16.6, -19.5, 0.06], [-15.5, -16, 0.06], [-12.5, -12.5, 0.06], [-9, -11.2, 0.06], [-6.5, -7.5, 0.06], [-3, -4, 0.06], [-1, -1.5, 0],
  [0, 2, 0], [0, 7, 0.3], [0.4, 11, 0.3], [1, 14.5, 0.3], [1.8, 17.8, 0.3, 'CT0'], [2, 22, 0.3], [2, 26.4, 0.3, 'CT1'],
  // up the grip-rung ramp to the hay loft, across it, down the back ramp to the tunnel
  [2, 28, 0.3], [2, 30, 0.98], [2, 32, 1.65], [2, 34, 2.33], [2, 36, 3.0], [1.5, 39, 3.0], [-1, 41, 3.0], [-5, 41.5, 3.0], [-8, 41.5, 3.0],
  [-10, 41.5, 2.33], [-12, 41.5, 1.65], [-14, 41.5, 0.98], [-16, 41.5, 0.3], [-19, 40, 0.3], [-21.5, 38, 0.3],
  // tunnel 1 (habitat -> grassland): two 90-degree bends of 6 m radius; the swap happens in the short leg between them
  [-24, 37, 0.15, 'T1a'], [-28, 37, 0.15], [-31.6, 36.8, 0.15], [-34.2, 35.2, 0.15], [-35.8, 32.6, 0.15], [-36, 29.5, 0.15], [-36, 27.2, 0.15, 'SW1'], [-36, 24.5, 0.15],
  [-36.8, 21.2, 0.15], [-39, 18.8, 0.15], [-42, 18, 0.15], [-46, 18, 0.15], [-51, 18, 0.15], [-57, 18, 'g', 'T1b'],
  // the wild grassland
  [-63, 18.5, 'g'], [-71, 21, 'g'], [-79, 22, 'g'], [-87, 20, 'g'], [-96, 16, 'g'], [-104, 9, 'g'], [-110, 2, 'g'], [-114, -4.5, 'g'],
  [-116, -12, 'g'], [-114, -20, 'g'], [-109, -27, 'g'], [-103, -32, 'g'], [-95, -37, 'g'], [-86, -42, 'g'], [-78, -46, 'g'], [-71, -51, 'g'], [-67, -57, 'g'], [-64.5, -62, 'g'],
  // tunnel 2 (grassland -> playpen): two bends again, then east along the cabinets and into the playpen
  [-61.5, -64, 0.15, 'T2a'], [-58, -64, 0.15], [-55, -63.2, 0.15], [-52.8, -61, 0.15], [-52, -58, 0.15], [-52, -55, 0.15, 'SW2'], [-52, -52.5, 0.15], [-52, -50, 0.15],
  [-51.2, -47, 0.15], [-49, -44.8, 0.15], [-46, -44, 0.15], [-42, -44, 0.15], [-33, -44, 0.15], [-23, -44, 0.15], [-13, -44, 0.15], [-4, -44, 0.15], [5, -44, 0.15],
  [12.5, -43.6, 0.15], [17, -41.2, 0.15], [17.8, -37.6, 0.15], [15, -34.6, 0.15], [12.6, -32.6, 0.15, 'T2b'],
  // home again: up to the carrier door, then out of the east door
  [10.9, -30.9, 0.06], [10, -28.2, 0.06], [10.2, -25.4, 0.06], [12.3, -23.1, 0.06], [15.5, -22.2, 0.06], [20, -22.5, 0], [27, -25, 0], [38, -27, 0], [49, -20, 0], [55, -7, 0], [56, 7, 0], [52, 20, 0], [48, 26, 0]
];
const tagI = t => ROUTE.findIndex(p => p[3] === t);
export const TUNNEL1 = [tagI('T1a'), tagI('T1b')], TUNNEL2 = [tagI('T2a'), tagI('T2b')], SWAP = [tagI('SW1'), tagI('SW2')], CLEARTUBE = [tagI('CT0'), tagI('CT1')];
export function floorOf(p) { return p[2] === 'g' ? groundH(p[0], p[1]) : p[2]; }
export function routePoints() { return ROUTE.map(p => [p[0], floorOf(p) + EYE, p[1]]); }
// where each stop sits (nearest route point to these marks)
export const MARKS = [
  [33, 2],        // 0 the giant kitchen
  [5, -19],       // 1 Fluffles' hidey
  [-6.4, -21.7],  // 2 the hay pile (stops at its edge, then rides through it)
  [-9, -11.2],    // 3 the veggie bar
  [0.4, 11],      // 4 dream habitat: the whole playground rises in front of you
  [-87, 20],      // 5 the grass runways
  [-114, -6],     // 6 the cavy family
  [-103, -32],    // 7 lookout (hawk shadow)
  [-74.5, -48.5], // 8 dusk grazing
  [10.9, -30.9]   // 9 home again
];
let CURVE = null, SPACED = null;
function spaced() { if (!SPACED) SPACED = curve().getSpacedPoints(8000); return SPACED; }
export function curve() { if (!CURVE) CURVE = new THREE.CatmullRomCurve3(routePoints().map(p => new THREE.Vector3(...p)), true, 'centripetal'); return CURVE; }
export function stopU() {
  const N = 8000, pts = spaced();
  return MARKS.map(m => { let b = 0, bd = 1e18; for (let i = 0; i < N; i++) { const p = pts[i], d = (p.x - m[0]) ** 2 + (p.z - m[1]) ** 2; if (d < bd) { bd = d; b = i; } } return +(b / N).toFixed(4); });
}
// u of a route point (arc-length parameter of the closed curve)
export function routeU(i) { const N = 8000, pts = spaced(), P = routePoints()[i]; let b = 0, bd = 1e18; for (let k = 0; k < N; k++) { const p = pts[k], d = (p.x - P[0]) ** 2 + (p.y - P[1]) ** 2 + (p.z - P[2]) ** 2; if (d < bd) { bd = d; b = k; } } return b / N; }
