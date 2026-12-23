// Layout shared by the garden scenery and the garden animals. eye = the rider's eye at the stop, pos = where the hero animal
// is, look = unit direction from eye to pos. perch entries: { p:[x,y,z], n:[surface normal], kind }. World metres (1 m = 1 real cm).
import { routePoints, STOP_AT, groundH, SCALE } from './path.js';
const P = routePoints(), g = (x, z) => groundH(x, z);
const A = (i, pos, r, perch = []) => { const eye = P[STOP_AT[i]], d = [pos[0] - eye[0], pos[1] - eye[1], pos[2] - eye[2]], L = Math.hypot(...d);
  return { eye, pos, look: d.map(v => v / L), dist: L, r, groundY: g(pos[0], pos[2]), perch }; };
const up = [0, 1, 0], soil = (x, z) => ({ p: [x, g(x, z), z], n: up, kind: 'soil' });
export const ANT_TRAIL = [[30, -14.5], [36, -11.6], [42, -8.8], [48, -6.4], [54, -2.6], [60, 0.4], [67, 3.5], [75, 5]].map(([x, z]) => [x, g(x, z), z]);
export const STEM = { x: 77.2, z: 37.2, r: 0.38, y0: g(77.2, 37.2), y1: 34 };                 // upright green stem (aphids, ladybug)
export const BIGLEAF = { c: [56.8, 20.5, 59], rx: 7.5, rz: 5, yaw: 0.35, tilt: 0.06 };          // broad leaf the snail crosses; near-flat ellipse
export const WEB = { c: [31, 27, 69], r: 5, n: [0.28, -0.05, -0.96] };                         // orb web centre, radius, normal towards the route
export const DAISY = { c: [6, 27.2, 58], r: 4, disc: 1.5, n: [0.25, 0.93, -0.25] };            // flower head the bumblebee visits (petal radius, disc radius)
export const BFLOWER = { c: [-21, 29.6, 33.6], r: 2.6, n: [0.25, 0.95, 0.15] };                // flower head the butterfly rests on
export const ANCHORS = {
  soil: A(0, [4.6, g(4.6, -4) + 0.4, -4], 3, [soil(4.6, -4), soil(7, -6.5), soil(2, -5)]),          // ground beetle walks by
  grass: A(1, [25.5, g(25.5, -12) + 3.2, -12], 4, [{ p: [25.5, g(25.5, -12) + 3.2, -12], n: up, kind: 'bent grass blade' }]),   // hoverfly hangs here
  ants: A(2, [48, g(48, -6.4) + 0.2, -6.4], 3, ANT_TRAIL.map(p => ({ p, n: up, kind: 'trail' }))),
  leaflitter: A(3, [69.2, g(69.2, 14.2) + 0.3, 14.2], 3, [soil(69.2, 14.2), soil(70.6, 12.6), soil(68.6, 16.2), soil(71.5, 16)]),   // woodlice, earthworm
  stem: A(4, [STEM.x - 0.25, 13.3, STEM.z - 0.3], 3, [{ p: [STEM.x - 0.25, 13.3, STEM.z - 0.3], n: [-0.55, 0, -0.83], kind: 'stem' }]),
  leaf: A(5, [57.4, 20.7, 58.7], 5, [{ p: [57.4, 20.6, 58.7], n: up, kind: 'leaf' }, { p: [62.2, 20.8, 58.2], n: up, kind: 'leaf edge' }]),
  web: A(6, WEB.c, 5, [{ p: WEB.c, n: WEB.n, kind: 'web' }]),
  flower: A(7, [6, 28.2, 57.6], 4, [{ p: [6, 27.9, 58], n: DAISY.n, kind: 'daisy disc' }]),
  butterfly: A(8, [-21, 31, 33.6], 6, [{ p: [-21, 30.1, 33.6], n: BFLOWER.n, kind: 'flower head' }]),
  sky: A(9, [-34, 47, -14], 12, [{ p: [-34, 47, -14], n: up, kind: 'air' }])
};
export { SCALE, groundH };
// early sun, low and warm, from ahead-right on the first half of the ride so grass and petals glow against it
export const LIGHT = { sunDir: [0.52, 0.42, -0.74], sunColor: [1.0, 0.86, 0.64], sunIntensity: 4.2, sky: [0.55, 0.72, 0.95], ground: [0.32, 0.27, 0.16], hemi: 1.0, fog: [0.70, 0.76, 0.62], fogDensity: 0.011 };
