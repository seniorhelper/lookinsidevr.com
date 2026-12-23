// The garden map: a top-down plan of the flower bed with the route drawn through it.
import { ROUTE, STOP_AT } from './path.js';
import { ANT_TRAIL, BIGLEAF, WEB, DAISY, BFLOWER, STEM } from './anchors.js';
const X0 = -40, X1 = 94, Z0 = -40, Z1 = 94, mx = x => (x - X0) / (X1 - X0), mz = z => (z - Z0) / (Z1 - Z0);
export const MAP_STOPS = STOP_AT.map(i => [+mx(ROUTE[i][0]).toFixed(3), +mz(ROUTE[i][1]).toFixed(3)]);
export const MAP_ROUTE = ROUTE.map(p => [+mx(p[0]).toFixed(3), +mz(p[1]).toFixed(3)]);
export function drawMap(c, w, h) {
  const X = x => mx(x) * w, Z = z => mz(z) * h, r = v => v / (X1 - X0) * w; let g = c.createRadialGradient(w * .5, h * .5, 0, w * .5, h * .5, w * .75); g.addColorStop(0, '#7a5a3a'); g.addColorStop(1, '#5d7a34'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(150,190,84,.75)'; c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 260; i++) { const x = ((i * 73.7) % 100) / 100 * w, y = ((i * 41.3) % 100) / 100 * h, a = i * 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r(6), y + Math.sin(a) * r(6)); c.stroke(); }
  c.fillStyle = '#c58a3a'; for (let i = 0; i < 16; i++) { c.beginPath(); c.ellipse(X(69 + ((i * 7) % 19) - 9), Z(14 + ((i * 11) % 17) - 8), r(4), r(2), i, 0, 7); c.fill(); }
  c.fillStyle = '#8fc04c'; c.beginPath(); c.ellipse(X(BIGLEAF.c[0]), Z(BIGLEAF.c[2]), r(8), r(5), .35, 0, 7); c.fill(); c.beginPath(); c.arc(X(STEM.x), Z(STEM.z), r(2), 0, 7); c.fill();
  c.strokeStyle = '#f4f7ee'; c.lineWidth = 2; for (let k = 1; k < 4; k++) { c.beginPath(); c.arc(X(WEB.c[0]), Z(WEB.c[2]), r(1.6 * k), 0, 7); c.stroke(); }
  const flower = (x, z, s, a, b) => { c.fillStyle = a; for (let i = 0; i < 10; i++) { c.beginPath(); c.ellipse(X(x) + Math.cos(i * .628) * r(s * .6), Z(z) + Math.sin(i * .628) * r(s * .6), r(s * .5), r(s * .22), i * .628, 0, 7); c.fill(); } c.fillStyle = b; c.beginPath(); c.arc(X(x), Z(z), r(s * .32), 0, 7); c.fill(); };
  flower(DAISY.c[0], DAISY.c[2], 6, '#ffffff', '#f2b81e'); flower(BFLOWER.c[0], BFLOWER.c[2], 5, '#ee9cc4', '#f2b81e'); flower(24, 80, 5, '#e2412c', '#2a1a1a'); flower(-22, 62, 5, '#5b78e0', '#2f3f90');
  c.fillStyle = '#2a1208'; for (const p of ANT_TRAIL) { c.beginPath(); c.ellipse(X(p[0]), Z(p[2]), 5, 3, .5, 0, 7); c.fill(); }
}
