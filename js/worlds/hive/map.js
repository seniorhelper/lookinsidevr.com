// The map: a top-down plan of the hive with the lid off and the flowers in front of it.
import { ROUTE, HIVE as H } from './path.js';
import { FLOWERS, EYES } from './anchors.js';
const X0 = -54, X1 = 54, Z0 = -84, Z1 = 82; const mx = x => (x - X0) / (X1 - X0), mz = z => (z - Z0) / (Z1 - Z0);
export const MAP_STOPS = EYES.map(e => [+mx(e[0]).toFixed(3), +mz(e[2]).toFixed(3)]);
export const MAP_ROUTE = ROUTE.concat([ROUTE[0]]).map(p => [+mx(p[0]).toFixed(3), +mz(p[2]).toFixed(3)]);
export function drawMap(c, w, h) {
  const X = x => mx(x) * w, Z = z => mz(z) * h, r = v => v / (X1 - X0) * w; const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#59662f'); g.addColorStop(1, '#8c9445'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(170,190,90,.55)'; c.lineWidth = 2.5; c.lineCap = 'round'; for (let i = 0; i < 220; i++) { const x = ((i * 73.7) % 100) / 100 * w, y = ((i * 41.3) % 100) / 100 * h, a = i * 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r(4), y + Math.sin(a) * r(4)); c.stroke(); }
  const flower = (x, z, s, a) => { c.fillStyle = a; for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; c.beginPath(); c.ellipse(X(x) + Math.cos(t) * r(s * 0.6), Z(z) + Math.sin(t) * r(s * 0.6), r(s * 0.45), r(s * 0.16), t, 0, 7); c.fill(); } c.fillStyle = '#e0a81e'; c.beginPath(); c.arc(X(x), Z(z), r(s * 0.34), 0, 7); c.fill(); };
  for (const f of FLOWERS) flower(f.c[0], f.c[2], f.r * 1.5, '#8f86d8'); for (const [x, z] of [[-40, 60], [32, 60], [-2, 45], [40, 30], [-44, 26], [30, 74]]) flower(x, z, 3.4, '#f2efe6');
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(X(-H.X) + 6, Z(H.ZB) + 6, r(H.X * 2), Z(H.LAND) - Z(H.ZB)); c.fillStyle = '#a79a86'; c.fillRect(X(-24), Z(0), r(48), Z(H.LAND) - Z(0)); c.fillStyle = '#e4dfd2'; c.fillRect(X(-H.X), Z(H.ZB), r(H.X * 2), Z(0) - Z(H.ZB)); c.fillStyle = '#4b2c12'; c.fillRect(X(-H.X + H.WT), Z(H.ZB + H.WT), r((H.X - H.WT) * 2), Z(-H.WT) - Z(H.ZB + H.WT));
  for (let k = -2; k <= 2; k++) { const x = k * H.PITCH; c.fillStyle = '#c9902f'; c.fillRect(X(x - 1.45), Z(H.Z1), r(2.9), Z(H.Z0) - Z(H.Z1)); c.fillStyle = '#c7a06a'; c.fillRect(X(x - 1.7), Z(H.Z0), r(3.4), r(1.4)); c.fillRect(X(x - 1.7), Z(H.Z1) - r(1.4), r(3.4), r(1.4)); }
  c.fillStyle = '#ffe2a0'; c.fillRect(X(-H.SLOT_X), Z(-H.WT), r(H.SLOT_X * 2), Z(0) - Z(-H.WT)); c.fillStyle = 'rgba(255,240,210,.92)'; c.font = `${Math.round(h * 0.034)}px sans-serif`; c.textAlign = 'center'; c.fillText('Meadow', X(30), Z(48)); c.fillText('Hive', X(-27), Z(-40));
}
