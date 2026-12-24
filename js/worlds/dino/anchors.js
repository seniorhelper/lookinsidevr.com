// Layout shared by the scenery and the animals (metres, +y up). eye = the rider's eye at the stop, fwd = the way the ride faces there,
// pos = where the hero animal is (on the ground unless noted), look = unit direction eye -> pos, dist = metres between them, r = free area
// around pos, groundY = ground under pos, yaw = rotation.y for a model whose nose points to +z, perch = solid things to sit or stand on.
import { routePoints, STOP_AT, groundH, SCALE, RIVER, LAKE, WATER_Y, routeAt, routeDense } from './path.js';
const P = routePoints(), n = P.length, up = [0, 1, 0], yawTo = (x, z) => Math.atan2(x, z);
const A = (k, x, z, r, yaw, y = null, perch = []) => { const i = STOP_AT[k], eye = P[i], a = P[(i + n - 1) % n], b = P[(i + 1) % n], gy = groundH(x, z), pos = [x, y ?? gy, z], d = pos.map((v, q) => v - eye[q]), L = Math.hypot(...d), f = [b[0] - a[0], b[2] - a[2]], fl = Math.hypot(...f);
  return { eye, fwd: [f[0] / fl, 0, f[1] / fl], pos, look: d.map(v => v / L), dist: L, r, groundY: gy, yaw, perch }; };
// a mossy fallen log beside the fern stop, and a bare drift log lying in the shallows at the river stop: [from, to, radius]; the top runs level
export const FERN_LOG = { a: [36.2, groundH(36.2, 3.4) + 0.24, 3.4], b: [42.6, groundH(42.6, 2.2) + 0.24, 2.2], r: 0.3 };
export const RIVER_LOG = { a: [95.5, 0.12, -19.6], b: [101.5, 0.2, -16.4], r: 0.24 };
const onLog = (l, t) => ({ p: [0, 1, 2].map(q => l.a[q] + (l.b[q] - l.a[q]) * t + (q === 1 ? l.r : 0)), n: up, kind: 'log' });
export const ANCHORS = {
  dawn: A(0, 46, -98, 40, yawTo(1, 0.15)),                                                           // herds far off beyond the river
  ferns: A(1, 39.4, 2.8, 1.6, yawTo(0.6, -0.8), onLog(FERN_LOG, 0.5).p[1], [onLog(FERN_LOG, 0.5), onLog(FERN_LOG, 0.75)]),
  stego: A(2, 69, 15.2, 6, yawTo(1, 0.05)),                                                         // broadside, nose to the east
  river: A(3, 93.6, -14.6, 4, yawTo(0.8, -0.6), null, [onLog(RIVER_LOG, 0.35), onLog(RIVER_LOG, 0.65)]),       // bank; turtles on the log
  nest: A(4, 125.4, 15.9, 1.8, yawTo(0.3, -1)),                                                     // shallow bowl of earth and plants, radius 0.9
  giants: A(5, 158, 56, 16, yawTo(0, 1)),
  canopy: A(6, 104, 78.4, 2, yawTo(0.35, -0.94), 11.8),                                             // the head; the body stands south of it
  hunter: A(7, 53, 82, 4, yawTo(-0.9, -0.2)),
  sky: A(8, -8, 56, 20, yawTo(-1, 0.4), 15),
  tracks: A(9, -2.9, 36.4, 3, yawTo(-0.2, -1))                                                      // footprints in wet mud
};
// open ground where big animals can walk (keep trees off): metres
const G = L => L.map(([x, z]) => [x, groundH(x, z), z]);
export const HERD_PATHS = {
  giants: G([[210, -20], [184, 0], [166, 22], [159, 42], [158, 62], [163, 86], [178, 112], [204, 132]]),    // the Diplodocus herd, passing about 20 m from the giants stop
  dawnFar: G([[-90, -110], [-40, -104], [10, -100], [60, -98], [110, -104], [160, -118]]),            // beyond the river, seen from dawn
  hunter: G([[76, 96], [68, 88], [60, 83.5], [51, 82], [42, 84], [34, 90], [28, 98]]),                   // lane between the trees at the hunter stop, nearest about 9 m
  brachio: G([[104, 90], [98, 96], [90, 102]]),                                                      // standing room south of the canopy stop (body)
  farEast: G([[230, 40], [240, 80], [232, 120]])
};
// curve of the footprint trail in the mud: three-toed prints; long-neck prints lie beside it
export const TRACKWAY = [[-9.5, 47], [-7, 43], [-4.6, 39.4], [-3.4, 35.8], [-6.6, 31], [-10.5, 26]];
// low morning sun in the north-east, behind the rider's shoulder on the southern half
export const LIGHT = { sunDir: [0.62, 0.50, -0.60], sunColor: [1.0, 0.83, 0.58], sunIntensity: 6.0, sky: [0.62, 0.76, 0.92], ground: [0.30, 0.27, 0.17], hemi: 0.8, fog: [0.72, 0.78, 0.76], fogDensity: 0.0042 };
export { groundH, SCALE, RIVER, LAKE, WATER_Y, routeAt, routeDense };
// open spots between the stops, about 6 to 9 m from the ride line, kept free of trees with a clear view from `from` (the rider's place a little earlier).
// Medium and small animals can stand, feed or stroll here (stay inside r). u = where along the ride (0..1) the rider is closest to it.
const SP = (x, z, back, r = 2.4) => { const q = routeAt(x, z), n = routeDense.length, from = routeDense[(q.i + n - back) % n]; return { pos: [x, groundH(x, z), z], from, r, dist: q.d, u: +(q.i / n).toFixed(4), yaw: Math.atan2(from[0] - x, from[2] - z) + 1.2 }; };
export const SPOTS = [SP(20, -17.5, 18), SP(74, -3.5, 15), SP(108, -17, 16), SP(127, 0, 14), SP(142, 22, 14, 3), SP(127, 55, 14, 3), SP(86, 85, 14, 3), SP(40, 81, 14, 3), SP(12, 72, 14, 3), SP(-5, 52, 14, 3), SP(4.5, 28.5, 14, 2), SP(-11.5, 14, 14, 3)];
