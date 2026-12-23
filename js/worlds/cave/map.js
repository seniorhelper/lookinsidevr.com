// The map: a hand-drawn style cross-section plan of the cave, seen from above, with depth shown by color.
import { ROUTE, STOP_AT, SHAFT } from './path.js';
const X0 = -110, X1 = 116, Z0 = -108, Z1 = 118;
const mx = x => (x - X0) / (X1 - X0), mz = z => (z - Z0) / (Z1 - Z0);
export const MAP_STOPS = STOP_AT.map(i => [+mx(ROUTE[i][0]).toFixed(3), +mz(ROUTE[i][2]).toFixed(3)]);
export const MAP_ROUTE = ROUTE.map(p => [+mx(p[0]).toFixed(3), +mz(p[2]).toFixed(3)]);
const ROOMS = [[62, 41, 25, 17, '#c99a62', 'Dripping hall'], [85, 0, 26, 29, '#d9a873', 'Columns'], [73, -49, 17, 22, '#e8bd93', 'Curtains'], [25, -80, 34, 10, '#3f7f90', 'River'], [-21, -76, 31, 18, '#1f5a62', 'Glow-worms'], [-61, -49, 12, 16, '#a98a62', 'Shell wall'], [-73, -5, 32, 29, '#bcd9e4', 'Crystals']];
export function drawMap(c, w, h) {
  const X = x => mx(x) * w, Z = z => mz(z) * h, S = r => r / (X1 - X0) * w;
  c.fillStyle = '#4b433a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? 'rgba(255,240,215,0.05)' : 'rgba(0,0,0,0.07)'; c.beginPath(); c.ellipse((i * 137.5) % w, (i * 71.3) % h, 6 + i % 17, 3 + i % 7, 0, 0, 7); c.fill(); }
  c.fillStyle = '#4e6b38'; c.beginPath(); c.ellipse(X(-30), Z(64), S(54), S(38), 0, 0, 7); c.fill();
  c.lineWidth = S(11); c.lineJoin = 'round'; c.strokeStyle = '#7d6b55'; c.beginPath(); ROUTE.forEach((p, i) => i ? c.lineTo(X(p[0]), Z(p[2])) : c.moveTo(X(p[0]), Z(p[2]))); c.stroke();
  c.font = `700 ${Math.round(h * 0.033)}px sans-serif`; c.textAlign = 'center';
  for (const [x, z, a, b, col] of ROOMS) { c.fillStyle = col; c.beginPath(); c.ellipse(X(x), Z(z), S(a), S(b), 0, 0, 7); c.fill(); }
  c.fillStyle = '#7fb3c4'; c.beginPath(); c.arc(X(SHAFT.x), Z(SHAFT.z), S(SHAFT.r), 0, 7); c.fill(); c.fillStyle = '#39512b'; c.beginPath(); c.arc(X(0), Z(62), S(16), 0, 7); c.fill();
  c.lineWidth = 3; c.strokeStyle = 'rgba(240,250,255,0.9)'; for (const [x, z, a] of [[-88, -14, .5], [-66, 8, 2.4], [-60, -18, 1.3], [-80, 10, .2]]) { c.beginPath(); c.moveTo(X(x) - Math.cos(a) * S(10), Z(z) - Math.sin(a) * S(10)); c.lineTo(X(x) + Math.cos(a) * S(10), Z(z) + Math.sin(a) * S(10)); c.stroke(); }
  c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.5)'; c.fillStyle = '#ffffff';
  const T = (t, x, z) => { c.strokeText(t, X(x), Z(z)); c.fillText(t, X(x), Z(z)); };
  ROOMS.forEach(r => T(r[5], r[0], r[1] + r[3] + 9)); T('Sinkhole', 0, 88); T('Open shaft', -62, 82);
}
