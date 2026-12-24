// The map: a plan of the river plain, the old river bend, the forest and the route.
import { ROUTE, STOP_AT, RIVER, LAKE, groundH } from './path.js';
const X0 = -72, X1 = 188, Z0 = -92, Z1 = 118, mx = x => (x - X0) / (X1 - X0), mz = z => (z - Z0) / (Z1 - Z0);
export const MAP_STOPS = STOP_AT.map(i => [+mx(ROUTE[i][0]).toFixed(3), +mz(ROUTE[i][1]).toFixed(3)]);
export const MAP_ROUTE = ROUTE.map(p => [+mx(p[0]).toFixed(3), +mz(p[1]).toFixed(3)]);
export function drawMap(c, w, h) {
  const n = 130, m = Math.round(n * h / w), cw = w / n, ch = h / m;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = X0 + (i + .5) / n * (X1 - X0), z = Z0 + (j + .5) / m * (Z1 - Z0), y = groundH(x, z), k = Math.max(-1, Math.min(1, (y - 1.8) * .5)); c.fillStyle = y < 0 ? '#6f9ea0' : y < .35 ? '#b9a680' : `rgb(${122 + k * 26},${132 + k * 14},${78 + k * 10})`; c.fillRect(i * cw, j * ch, cw + 1, ch + 1); }
  const X = x => mx(x) * w, Z = z => mz(z) * h; c.fillStyle = 'rgba(44,74,38,.8)';
  for (let i = 0; i < 520; i++) { const a = i * 2.399, r = Math.sqrt(i / 520) * 74, x = 62 + Math.cos(a) * r * 1.2, z = 38 + Math.sin(a) * r * .82; if (groundH(x, z) < .8 || ROUTE.some(p => Math.hypot(p[0] - x, p[1] - z) < 8)) continue; c.beginPath(); c.arc(X(x), Z(z), 3 + (i * 7 % 5), 0, 7); c.fill(); }
  c.fillStyle = 'rgba(60,44,30,.75)'; for (let i = 0; i < 9; i++) { const x = X(-10 + (i % 2) * 2.5), z = Z(50 - i * 3); c.beginPath(); c.ellipse(x, z, 2.5, 4, .3, 0, 7); c.fill(); }
}
