// Shared layout of the cattle town for the town, its people and its animals. Metres, +y up, x east, z south. See path.js for the ground.
// yaw = rotation.y for a model whose front points to +z. All pos.y are the floor under the feet.
import { ROUTE, STOP_AT, STOP_IDS, STOP_U, routePoints, groundH, floorH, routeAt, routeDense, uAtNode, EYE, WALK_Y, FLOORS } from './path.js';
const P = routePoints();
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);           // yaw that makes (x, z) look at (tx, tz)
const A = (k, x, z, r, yaw, h = 0) => { const eye = P[STOP_AT[k]], y = floorH(x, z), pos = [x, y + h, z], d = pos.map((v, q) => v - eye[q]), L = Math.hypot(...d); return { eye, pos, look: d.map(v => v / L), dist: L, r, groundY: y, yaw: yaw ?? face(x, z, eye[0], eye[2]) }; };
// pos = the point of interest the seat turns to (chest height), r = free area around it
export const ANCHORS = {
  edge: A(0, -58, 6.2, 5, null, 1.4),            // Main Street in the morning sun, a rider coming in from the right
  street: A(1, -25, 1.6, 4, null, 1.5),         // down Main Street: the freight wagon comes towards us and rolls past on the right
  livery: A(2, -23.3, -7.0, 3, null, 1.4),      // the wide barn door: a horse being brushed
  smith: A(3, -3.0, 12.2, 2, null, 1.3),         // the anvil under the open front of the smithy
  store: A(4, 11.0, 21.0, 2, null, 1.3),         // the shopkeeper behind the counter
  depot: A(5, 50.4, 7.4, 2, null, 1.2),          // the operator at the open bay window, the locomotive behind
  saloon: A(6, 20.6, -16.6, 3, null, 1.2),       // the piano and the bar
  boardwalk: A(7, -6.2, -8.6, 2, null, 1.3),     // the teacher talking with two neighbors at the edge of the boardwalk
  pen: A(8, -49.2, -14.0, 3, null, 1.2),         // cowboys at the fence of the cattle pen
  camp: A(9, -82.0, -7.1, 3, null, 0.9)          // campfire and trail cook, sunset behind
};
// ---- light. One sun, three places in the sky; it only changes place while the rider is indoors (or during the short night at the end of the loop)
export const SUN = { morning: [0.950, 0.270, 0.155], noon: [-0.300, 0.780, 0.549], evening: [-0.985, 0.160, 0.064] };
const K = (u, sun, sunColor, sunIntensity, sky, ground, hemi, fog, fogDensity) => ({ u, sun, sunColor, sunIntensity, sky, ground, hemi, fog, fogDensity });
export const LIGHT_KEYS = [
  K(0, 'morning', [1.0, 0.73, 0.43], 6.8, [0.70, 0.80, 1.00], [0.50, 0.38, 0.27], 2.0, [0.97, 0.83, 0.64], 0.0036),
  K(STOP_U[2], 'morning', [1.0, 0.82, 0.58], 7.0, [0.70, 0.82, 1.00], [0.52, 0.41, 0.30], 2.1, [0.92, 0.86, 0.76], 0.0034),
  K(uAtNode(12), 'morning', [1.0, 0.87, 0.67], 7.2, [0.70, 0.82, 1.00], [0.54, 0.43, 0.32], 2.1, [0.90, 0.87, 0.80], 0.0034),
  K(uAtNode(14), 'noon', [1.0, 0.95, 0.85], 6.6, [0.66, 0.80, 1.00], [0.56, 0.46, 0.35], 1.8, [0.87, 0.86, 0.83], 0.0032),
  K(uAtNode(30), 'noon', [1.0, 0.92, 0.79], 6.6, [0.66, 0.79, 1.00], [0.56, 0.45, 0.34], 1.8, [0.88, 0.85, 0.79], 0.0034),
  K(uAtNode(32), 'evening', [1.0, 0.72, 0.42], 6.8, [0.68, 0.74, 0.92], [0.52, 0.37, 0.26], 2.0, [0.95, 0.82, 0.64], 0.0031),
  K(STOP_U[8], 'evening', [1.0, 0.64, 0.34], 6.0, [0.64, 0.68, 0.90], [0.48, 0.34, 0.25], 1.85, [0.95, 0.76, 0.56], 0.0036),
  K(STOP_U[9], 'evening', [1.0, 0.54, 0.25], 4.6, [0.56, 0.58, 0.82], [0.40, 0.28, 0.22], 1.6, [0.92, 0.66, 0.47], 0.0036),
  K(uAtNode(50), 'evening', [1.0, 0.46, 0.22], 0.0, [0.38, 0.42, 0.66], [0.22, 0.18, 0.18], 0.95, [0.52, 0.47, 0.54], 0.0050),
  K(uAtNode(51), 'morning', [1.0, 0.56, 0.32], 0.0, [0.44, 0.48, 0.70], [0.24, 0.20, 0.19], 1.00, [0.62, 0.55, 0.57], 0.0052),
  K(1, 'morning', [1.0, 0.73, 0.43], 6.8, [0.70, 0.80, 1.00], [0.50, 0.38, 0.27], 2.0, [0.97, 0.83, 0.64], 0.0036)
];
// smooth light at u (0..1). The town drives the scene's one DirectionalLight and HemisphereLight with it: do NOT add lights of your own.
export function lightAt(u, out = {}) { let i = 0; while (i < LIGHT_KEYS.length - 2 && u >= LIGHT_KEYS[i + 1].u) i++; const a = LIGHT_KEYS[i], b = LIGHT_KEYS[i + 1], t = Math.min(1, Math.max(0, (u - a.u) / (b.u - a.u))), m = (p, q) => p + (q - p) * t;
  for (const k of ['sunIntensity', 'hemi', 'fogDensity']) out[k] = m(a[k], b[k]); for (const k of ['sunColor', 'sky', 'ground', 'fog']) { const o = out[k] || (out[k] = [0, 0, 0]); for (let q = 0; q < 3; q++) o[q] = m(a[k][q], b[k][q]); }
  const d = out.sunDir || (out.sunDir = [0, 1, 0]), sa = SUN[a.sun], sb = SUN[b.sun], tt = t * t * (3 - 2 * t); let L = 0; for (let q = 0; q < 3; q++) { d[q] = a.sun === b.sun ? sa[q] : (a.sun === 'evening' ? (tt < 0.5 ? sa[q] : sb[q]) : sa[q] + (sb[q] - sa[q]) * tt);   // the sun glides while the rider is indoors; it changes sides only in the night
    L += d[q] * d[q]; } L = Math.sqrt(L); d[0] /= L; d[1] /= L; d[2] /= L;
  out.wM = a.sun === 'morning' ? (b.sun === 'morning' ? 1 : 1 - tt) : (b.sun === 'morning' ? tt : 0); out.wE = a.sun === 'evening' ? (b.sun === 'evening' ? 1 : 1 - tt) : (b.sun === 'evening' ? tt : 0); out.wN = 1 - out.wM - out.wE; return out; }
export const LIGHT = { sunDir: SUN.morning, sunColor: [1.0, 0.82, 0.58], sunIntensity: 7.0, sky: [0.70, 0.82, 1.0], ground: [0.52, 0.41, 0.30], fog: [0.92, 0.86, 0.76], fogDensity: 0.0038, keys: LIGHT_KEYS, at: lightAt };
// people and animals inside a building must ignore the sun and use this fixed light instead (key = direction TO the light; colours are linear radiance)
export const INDOOR = {
  store: { box: [8, 22, 12, 27], key: [-0.72, 0.38, 0.58], keyColor: [1.0, 0.88, 0.72], keyIntensity: 2.3, ambient: [0.60, 0.52, 0.42], ground: [0.30, 0.22, 0.15] },     // west and back windows
  saloon: { box: [8, 22, -27, -12], key: [-0.30, 0.42, 0.86], keyColor: [1.0, 0.80, 0.55], keyIntensity: 1.9, ambient: [0.46, 0.36, 0.26], ground: [0.28, 0.19, 0.12] },    // street windows, oil lamps
  smith: { box: [-8, 3, 12.4, 20], key: [-0.2, 0.35, -0.9], keyColor: [0.95, 0.92, 0.95], keyIntensity: 2.4, ambient: [0.52, 0.43, 0.34], ground: [0.30, 0.18, 0.10], fire: [-0.9, 1.0, 16.2] },
  livery: { box: [-30, -16, -28, -12], key: [0.1, 0.35, 0.93], keyColor: [1.0, 0.88, 0.70], keyIntensity: 1.3, ambient: [0.34, 0.29, 0.22], ground: [0.26, 0.19, 0.12] }
};
// ---- people. role tells who it is; prop = what they hold or use; stop = the stop that shows them (hero:true = the subject of that stop)
const s = (id, role, x, z, yaw, o = {}) => ({ id, role, pos: [x, floorH(x, z), z], yaw, inside: false, prop: null, ...o });
export const SPOTS = [
  s('sweeper', 'shop owner sweeping the boardwalk', -24, 10.2, Math.PI, { stop: 'street', prop: 'broom' }),
  s('chat1', 'townswoman with a basket', -40.5, 9.8, face(-40.5, 9.8, -39.4, 10.1), { stop: 'edge', prop: 'basket' }),
  s('chat2', 'older townsman', -39.4, 10.1, face(-39.4, 10.1, -40.5, 9.8), { stop: 'edge' }),
  s('benchman', 'man sitting on a bench', -14.6, 11.3, Math.PI, { stop: 'street', seat: 0.46, prop: 'bench' }),
  s('driver', 'wagon driver, seated', 0, 0, 0, { stop: 'street', on: 'wagon', prop: 'reins' }),
  s('rider1', 'cowboy riding in', 0, 0, 0, { stop: 'edge', on: 'riderIn', prop: 'reins', hero: true }),
  s('stablehand', 'stable hand brushing a horse', -20.2, -10.2, face(-20.2, -10.2, -21.0, -11.4), { stop: 'livery', hero: true, prop: 'brush' }),
  s('stableboy', 'stable worker with a hay fork', -26.2, -13.8, 0.5, { stop: 'livery', inside: 'livery', prop: 'fork' }),
  s('smith', 'blacksmith at the anvil', -3.12, 12.26, face(-3.12, 12.26, -3.5, 11.8), { stop: 'smith', hero: true, inside: 'smith', prop: 'hammer' }),   // anvil at (-3.5, 11.8), its face 0.80 m high
  s('smithhelp', 'helper at the bellows', 0.9, 15.3, face(0.9, 15.3, -0.9, 16.2), { stop: 'smith', inside: 'smith', prop: 'bellows' }),
  s('shopkeeper', 'shopkeeper, a woman, behind the counter', 10.97, 21.25, face(10.97, 21.25, 14.2, 17.5), { stop: 'store', hero: true, inside: 'store', prop: 'counter' }),  // counter top 0.98 m, its front edge at x = 11.9
  s('customer1', 'customer at the counter, a farmer', 12.55, 22.3, face(12.55, 22.3, 10.6, 21.6), { stop: 'store', inside: 'store', prop: 'sack' }),
  s('customer2', 'customer talking, a woman', 12.6, 23.7, face(12.6, 23.7, 12.4, 22.4), { stop: 'store', inside: 'store', prop: 'basket' }),
  s('browser', 'Chinese townsman reading a label', 18.9, 15.4, Math.PI / 2, { stop: 'store', inside: 'store', prop: 'can' }),
  s('operator', 'telegraph operator, a woman, seated at the open window', 49.95, 7.80, face(49.95, 7.80, 49.4, 6.6), { stop: 'depot', hero: true, inside: false, seat: 0.46, prop: 'telegraph key' }),   // desk 0.76 m high at z 7.3
  s('engineer', 'locomotive engineer on the platform', 54.0, 5.6, face(54.0, 5.6, 51.0, 3.5), { stop: 'depot', prop: 'oil can' }),
  s('traveler', 'traveler with a suitcase', 44.5, 6.0, 1.2, { stop: 'depot', prop: 'suitcase' }),
  s('pianist', 'piano player, seated', 16.0, -25.50, Math.PI, { stop: 'saloon', hero: true, inside: 'saloon', seat: 0.5, prop: 'piano' }),    // keyboard 0.72 m high at z -25.75, plays facing north (-z)
  s('barkeep', 'barkeeper polishing a glass', 20.9, -18.6, -Math.PI / 2, { stop: 'saloon', inside: 'saloon', prop: 'glass' }),   // bar front x = 19.5, top 1.08 m
  s('barguest', 'guest at the bar', 18.95, -20.2, Math.PI / 2, { stop: 'saloon', inside: 'saloon', prop: 'mug' }),
  s('table1a', 'guest eating at a table, seated', 11.0, -24.0, face(11.0, -24.0, 12.0, -24.6), { stop: 'saloon', inside: 'saloon', seat: 0.46, prop: 'plate' }),
  s('table1b', 'guest with a coffee cup, seated', 13.0, -25.2, face(13.0, -25.2, 12.0, -24.6), { stop: 'saloon', inside: 'saloon', seat: 0.46, prop: 'cup' }),
  s('table2a', 'woman with sarsaparilla, seated', 10.2, -14.2, face(10.2, -14.2, 10.2, -15.4), { stop: 'saloon', inside: 'saloon', seat: 0.46, prop: 'glass' }),
  s('teacher', 'schoolteacher', -9.6, -7.0, face(-9.6, -7.0, -4.6, -9.0), { stop: 'boardwalk', hero: true, prop: 'book' }),
  s('child1', 'townswoman with a basket, talking to the teacher', -8.4, -6.0, face(-8.4, -6.0, -9.6, -7.0), { stop: 'boardwalk', prop: 'basket' }),
  s('child2', 'townsman, talking to the teacher', -10.6, -5.9, face(-10.6, -5.9, -9.6, -7.0), { stop: 'boardwalk' }),
  s('barber', 'barber at his door', -12.8, -11.65, 0.2, { stop: 'boardwalk', prop: 'towel' }),
  s('cowboy1', 'Black cowboy at the fence, talking', -48.6, -14.0, face(-48.6, -14.0, -43.4, -9.2), { stop: 'pen', hero: true, prop: 'rope' }),
  s('cowboy2', 'vaquero with a lariat', -50.6, -13.6, face(-50.6, -13.6, -47.6, -12.6), { stop: 'pen', prop: 'lariat' }),
  s('cook', 'trail cook at the fire', -82.36, -6.86, face(-82.36, -6.86, -81.5, -6.9), { stop: 'camp', hero: true, prop: 'ladle' }),
  s('camper1', 'trail hand sitting on a log', -81.6, -8.9, face(-81.6, -8.9, -81.5, -6.9), { stop: 'camp', seat: 0.42, prop: 'cup' }),
  s('camper2', 'trail hand sitting on the ground', -83.7, -6.2, face(-83.7, -6.2, -81.5, -6.9), { stop: 'camp', seat: 0.30, prop: 'plate' })
];
// final places of the people, a little nearer to the ride than their spots above: [x, floor y, z, yaw]
const at = (x, z, tx, tz, y) => [x, y ?? floorH(x, z), z, face(x, z, tx, tz)];
export const PLACE = {
  chat1: at(-33.2, 8.95, -34.6, 7.4), chat2: at(-32.1, 9.2, -33.8, 8.0), stablehand: [-23.8, groundH(-23.8, -6.9), -6.9, 1.78], customer1: [12.5, 0.35, 23.0, -2.2], customer2: [12.75, 0.35, 24.2, -2.6],
  traveler: at(44.3, 6.4, 47.0, 4.8), engineer: at(53.0, 5.7, 49.0, 4.4), barkeep: [20.9, 0.35, -16.5, -Math.PI / 2], barguest: [18.95, 0.35, -14.95, Math.PI / 2 + 0.25], table2a: [17.9, 0.35, -21.72, 0.0],
  teacher: at(-5.75, -8.95, -4.0, -9.7), child1: at(-6.95, -9.15, -4.8, -9.4), child2: at(-5.5, -7.55, -4.7, -9.2), cowboy1: at(-48.5, -13.8, -46.7, -11.5), cowboy2: at(-49.6, -13.0, -46.9, -11.6)
};
const G = L => L.map(([x, z]) => [x, floorH(x, z), z]);
// walkers: stroll from end to end and back (turn at the ends). They must slow down or wait when the rider is within 2.5 m
export const WALKS = {
  southWalk: G([[-42, 10.6], [-30, 10.7], [-19, 10.6]]), northEast: G([[24, -10.4], [33, -10.3], [41, -10.4]]), streetCross: G([[4.6, -7.6], [5.0, -3.0], [5.2, 1.2]]), yard: G([[30.8, 12.0], [28.2, 7.4], [27.0, 4.6]]), platform: G([[53.9, 9], [53.9, 16], [53.9, 22]])
};
// ---- animals. yaw = where the nose points (+z model). Rails are 1.05 m high; the horse stands with its head over the rail
const h = (id, x, z, yaw, o = {}) => ({ id, pos: [x, floorH(x, z), z], yaw, ...o });
export const RAILS = [{ id: 'livery', a: [-28.6, -9.4], b: [-24.4, -9.4] }, { id: 'boarding', a: [-12.8, -7.4], b: [-8.8, -7.4] }, { id: 'store', a: [17.8, 7.5], b: [21.8, 7.5] }, { id: 'hotel', a: [32.4, -7.4], b: [36.4, -7.4] }];
export const HORSE_SPOTS = [
  h('brushed', -23.06, -7.53, 0.02, { stop: 'livery', hero: true }),                       // in front of the barn door, head towards the ride; the stable hand stands at its shoulder
  h('livery1', -27.6, -10.75, 0, { rail: 'livery', stop: 'livery' }), h('livery2', -25.5, -10.75, 0.08, { rail: 'livery', stop: 'livery' }),   // tied from the barn side, heads towards the street
  h('stall1', -28.4, -17.2, Math.PI / 2, { inside: 'livery' }), h('stall2', -17.6, -17.2, -Math.PI / 2, { inside: 'livery' }),               // heads look into the aisle
  h('boarding1', -11.2, -6.0, Math.PI, { rail: 'boarding', stop: 'street' }), h('store1', 19.4, 6.1, 0.05, { rail: 'store' }),
  h('hotel1', 34.4, -6.0, Math.PI, { rail: 'hotel', stop: 'depot' }), h('buggy', 26.0, -6.5, -Math.PI / 2, { team: 'buggy', stop: 'depot' }),
  h('wagonL', 0, 0, 0, { team: 'wagon', stop: 'street' }), h('wagonR', 0, 0, 0, { team: 'wagon', stop: 'street' }),
  h('camp1', -90.5, -6.0, 0.9, { stop: 'camp' }), h('pen1', -52.6, -13.4, 1.9, { stop: 'pen', saddled: true })
];
// wagon and buggy bodies (and their turning wheels) come from the town: env.links.wagon and env.links.buggy = { obj (Object3D on the ground, nose to +z, origin under
// the front axle), speed (m/s, changes smoothly), team: [[x, z], ...] local places of the horses' centres, seat: Object3D for the driver, hitch: local y of the pole }.
// Parent the team to links.wagon.obj and drive the leg speed with links.wagon.speed. The town moves it along RIDES.wagon.
// Riders on horseback are moved by the animals: start when the ride passes startU, walk at speed, stop at the last point (or loop), hold if the rider comes within 4 m.
export const RIDES = {
  wagon: { pts: G([[-17, 5.9], [-24, 5.9], [-31, 6.2], [-38, 6.2], [-48, 5.4], [-58, 5.0], [-66, 9.0], [-74, 21], [-82, 38], [-62, 60], [-20, 66], [24, 62]]), speed: 1.55 },
  wagonBack: { pts: G([[24, 62], [31, 48], [30.6, 24], [30.4, 12], [24, 4.4], [10, 3.4], [-2, 3.8], [-10, 5.4], [-17, 5.9]]), speed: 1.55 },
  riderIn: { pts: G([[-50, 36], [-53, 27], [-56.5, 18.5], [-61.0, 10.8], [-62.4, 6.9], [-59.6, 6.4], [-56.4, 8.6], [-54.2, 11.4]]), speed: 1.35, startU: 0.985, stop: 'edge', horse: true },
  cowboyPast: { pts: G([[-96, -52], [-80, -40], [-66, -36], [-50, -37], [-40, -34], [-37, -24]]), speed: 1.3, startU: uAtNode(40), stop: 'pen', horse: true }
};
export const CATTLE_PEN = { x0: -62, x1: -45, z0: -33, z1: -15.2, y: 0, gate: [-45, -24], fenceH: 1.5, trough: [-55.5, -17.4], count: 14 };   // keep cattle 1 m off the fence
export const DOG_PATH = G([[6.0, 10.2], [6.7, 16], [6.6, 23], [5.8, 24], [5.9, 17], [5.5, 10.4]]);
export const CHICKENS = [{ x: -33.6, z: -11.6, r: 2.2, count: 7 }, { x: 27.6, z: 14.5, r: 1.8, count: 5 }];
export { ROUTE, STOP_AT, STOP_IDS, STOP_U, routePoints, groundH, floorH, routeAt, routeDense, uAtNode, EYE, WALK_Y, FLOORS };
