// The map: a hand-drawn style plan of the town, the track and the route.
import { ROUTE, STOP_AT } from './path.js';
const X0 = -100, X1 = 76, Z0 = -58, Z1 = 58, mx = x => (x - X0) / (X1 - X0), mz = z => (z - Z0) / (Z1 - Z0);
export const MAP_STOPS = STOP_AT.map(i => [+mx(ROUTE[i][0]).toFixed(3), +mz(ROUTE[i][1]).toFixed(3)]);
export const MAP_ROUTE = ROUTE.map(p => [+mx(p[0]).toFixed(3), +mz(p[1]).toFixed(3)]);
const B = [[-44, -33.8, 12, 25, 'Feed'], [-33, -20.6, 12, 24, 'Boarding house'], [-19.6, -9.6, 12, 24, 'Harness'], [-8, 3, 12, 20.5, 'Smith'], [8, 22, 12, 27, 'General store'], [44.8, 52.4, 6.6, 21, 'Depot'], [-30, -16, -28, -12, 'Livery'], [-14, -7, -23, -12, 'Barber'], [-6.6, 1, -24, -12, 'News'], [8, 22, -27, -12, 'Saloon'], [23.2, 33.4, -24, -12, 'Hotel'], [33.8, 42.2, -22, -12, 'Bank']];
export function drawMap(c, w, h) {
  const X = x => mx(x) * w, Z = z => mz(z) * h, sx = w / (X1 - X0); c.fillStyle = '#d8c090'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) { const a = (i * 7919) % 1000 / 1000, b = (i * 6131) % 997 / 997; c.fillStyle = i % 3 ? 'rgba(150,120,70,.22)' : 'rgba(120,120,70,.28)'; c.fillRect(a * w, b * h, 3, 2); }
  c.strokeStyle = '#c2a26c'; c.lineWidth = 17 * sx; c.beginPath(); c.moveTo(X(-60), Z(0)); c.lineTo(X(56), Z(0)); c.stroke(); c.lineWidth = 6 * sx; c.beginPath(); c.moveTo(X(-60), Z(-2)); c.quadraticCurveTo(X(-80), Z(-8), X(-100), Z(-30)); c.stroke();
  c.strokeStyle = '#5a4632'; c.lineWidth = 1.4 * sx; for (const q of [56.6, 58.6]) { c.beginPath(); c.moveTo(X(q), 0); c.lineTo(X(q), h); c.stroke(); } c.lineWidth = sx; for (let z = Z0; z < Z1; z += 3) { c.beginPath(); c.moveTo(X(55.6), Z(z)); c.lineTo(X(59.6), Z(z)); c.stroke(); }
  c.strokeStyle = '#6b4e32'; c.lineWidth = sx * 0.9; c.setLineDash([6, 4]); c.strokeRect(X(-62), Z(-33), 17 * sx, (Z(-15.2) - Z(-33))); c.setLineDash([]); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${Math.round(Math.max(11, 2.9 * sx))}px Georgia, serif`;
  for (const [a, b, d, e, n] of B) { c.fillStyle = 'rgba(70,48,30,.35)'; c.fillRect(X(a) + 3, Z(d) + 3, X(b) - X(a), Z(e) - Z(d)); c.fillStyle = '#a07a50'; c.fillRect(X(a), Z(d), X(b) - X(a), Z(e) - Z(d)); c.strokeStyle = '#5a3c24'; c.lineWidth = 2; c.strokeRect(X(a), Z(d), X(b) - X(a), Z(e) - Z(d)); c.beginPath(); c.moveTo((X(a) + X(b)) / 2, Z(d)); c.lineTo((X(a) + X(b)) / 2, Z(e)); c.stroke(); c.fillStyle = '#3a2616'; c.fillText(n, (X(a) + X(b)) / 2, d > 0 ? Z(e) + 10 : Z(d) - 10); }
  c.fillStyle = '#3a2616'; c.fillText('Cattle pen', X(-53.5), Z(-37)); c.fillText('Camp', X(-88), Z(-12)); c.fillText('Railroad', X(66), Z(-40)); c.fillStyle = '#d06a2a'; c.beginPath(); c.arc(X(-81.5), Z(-6.9), 1.6 * sx, 0, 7); c.fill();
}
