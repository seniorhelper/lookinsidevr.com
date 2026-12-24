// Route of "Inside a Blue Whale". Sea level is y = 0, +y up. Outside the whale 1 unit = 1 m at true size.
// From the krill cloud on you are as small as a krill, so the inside of the whale is built large.
export const ROUTE = [
  [18, 2.4, 0], [24, 1.9, 0.3], [30, 0.3, 0.2], [39, -4.6, -1.2], [50, -8.5, -3], [62, -10, -3.2], [74, -11, -2], [86, -11.7, -0.6],
  [98, -12, 0], [110, -12, 1.4], [122, -11.8, 4.2], [134, -10.2, 2.2], [145, -8.6, 0], [155, -9, 0], [166, -11, 0], [177, -14, 1.5],
  [190, -15, 5], [201, -14.5, 13], [207, -13, 25], [204, -12, 37], [194, -11.5, 46], [182, -10.2, 50], [170, -8.4, 51.5], [156, -7, 48],
  [142, -6.3, 43], [130, -5.4, 40.4], [118, -3.4, 40], [107, 0.6, 39.6], [97, 5.0, 38.4], [85, 7.4, 35.5], [68, 6.2, 30.5], [46, 4.4, 25],
  [27, 3.2, 19.5], [13.5, 2.7, 13], [10.8, 2.5, 4]
];
export const STOP_AT = [0, 4, 6, 8, 10, 12, 16, 20, 24, 29];
export const STOP_IDS = ['surface', 'pass', 'krill', 'lunge', 'baleen', 'tongue', 'stomach', 'heart', 'lungs', 'spout'];
export const routePoints = () => ROUTE.map(p => [p[0], p[1], p[2]]);
// centre points of the big sets (the mouth group's front tip sits at MOUTH when the whale has closed in)
export const MOUTH = [90, -12, 0], GULLET_X = 163, STOMACH = [190, -16.5, 5], HEART = [193, -12.5, 47], LUNG = [141, -6, 43], BLOW = [104, 0.9, 39.4];
export const VALVE = [180.5, -10, 50.3], MITRAL = [203, -2.5, 53];
export const LOOK = [[30, 2.2, 11.5], [50.5, -8.3, 6], [86, -10.6, 2.5], [125, -11, 0], [130, -9.3, 14], [160, -9.5, 0], [200, -15.5, -4], [204, -7, 53], [128, -5.8, 49], [70, .8, 19]];
// 16 samples per control point (uniform Catmull-Rom, close to the engine's curve): [x, y, z, control index]
export const DENSE = (() => { const n = ROUTE.length, o = []; for (let i = 0; i < n; i++) { const a = ROUTE[(i + n - 1) % n], b = ROUTE[i], c = ROUTE[(i + 1) % n], d = ROUTE[(i + 2) % n]; for (let k = 0; k < 16; k++) { const t = k / 16, t2 = t * t, t3 = t2 * t; o.push([...[0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)), i + t]); } } return o; })();
