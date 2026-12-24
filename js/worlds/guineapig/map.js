// The map: a top-down plan of the playpen in the kitchen and the grassland of the imagination trip.
import { LINE, ROUTE, STOP_AT, PEN } from './path.js';
import { HOME } from './home.js';
import { GLADES } from './wild.js';
const X0 = -112, X1 = 92, Z0 = -102, Z1 = 102; export const mx = x => (x - X0) / (X1 - X0), mz = z => (z - Z0) / (Z1 - Z0);   // square, so the plan is not stretched
export const MAP_STOPS = STOP_AT.map(i => [+mx(ROUTE[i][0]).toFixed(3), +mz(ROUTE[i][1]).toFixed(3)]);
export const MAP_ROUTE = LINE.filter((_, i) => i % 40 === 0).map(p => [+mx(p[0]).toFixed(3), +mz(p[1]).toFixed(3)]);
export function drawMap(c, w, h) {
  const X = x => mx(x) * w, Z = z => mz(z) * h, R = r => r / (X1 - X0) * w, g = c.createLinearGradient(0, 0, X(-10), 0); g.addColorStop(0, '#b9a35e'); g.addColorStop(1, '#8f9a52'); c.fillStyle = g; c.fillRect(0, Z(-58), X(-10), Z(58) - Z(-58));
  c.strokeStyle = 'rgba(66,78,30,0.5)'; c.lineWidth = 2; for (let i = 0; i < 170; i++) { const x = X(-110 + (i * 37.7) % 98), y = Z(-55 + (i * 53.3) % 112); c.beginPath(); c.moveTo(x, y + 6); c.lineTo(x - 3, y - 6); c.moveTo(x + 3, y + 6); c.lineTo(x + 5, y - 5); c.stroke(); }
  c.fillStyle = 'rgba(214,192,140,0.8)'; for (const [x, z, r] of GLADES) { c.beginPath(); c.arc(X(x), Z(z), R(r * 0.8), 0, 7); c.fill(); }
  c.fillStyle = '#b79f7e'; c.fillRect(X(8), Z(-52), X(91) - X(8), Z(47) - Z(-52)); c.fillStyle = '#ece3c8'; c.fillRect(X(8), Z(-52), X(91) - X(8), Z(-35) - Z(-52));
  c.fillStyle = '#e9b3b0'; c.strokeStyle = '#d4707c'; c.lineWidth = 4; c.beginPath(); c.arc(X(PEN.x), Z(PEN.z), R(PEN.r), 0, 7); c.fill(); c.stroke(); c.fillStyle = '#3f7f98'; c.fillRect(X(33), Z(-15), X(68) - X(33), Z(16) - Z(-15));
  const box = (p, a, b, col) => { c.fillStyle = col; c.fillRect(X(p[0] - a), Z(p[1] - b), R(2 * a), R(2 * b)); }; box(HOME.carrier, 4.6, 6.5, '#cdb98c'); box(HOME.fleece, 4.6, 3.6, '#24305c'); c.fillStyle = '#e08a3a'; c.beginPath(); c.arc(X(HOME.cave[0]), Z(HOME.cave[1]), R(5), 0, 7); c.fill(); c.fillStyle = '#b9bd6a'; c.beginPath(); c.arc(X(HOME.hay[0]), Z(HOME.hay[1]), R(6.5), 0, 7); c.fill(); c.fillStyle = '#4f8a2c'; c.beginPath(); c.arc(X(HOME.greens[0]), Z(HOME.greens[1]), R(2.4), 0, 7); c.fill();
  c.strokeStyle = '#c9b46a'; c.lineCap = 'round'; c.lineWidth = R(6.4); for (const [a, b] of [[10, 17], [33, 40]]) { c.beginPath(); LINE.forEach((p, i) => { const k = i / LINE.length * ROUTE.length; if (k < a || k > b) return; c.lineTo(X(p[0]), Z(p[1])); }); c.stroke(); }
  c.font = `700 ${Math.round(h * 0.034)}px sans-serif`; c.textAlign = 'center'; c.fillStyle = 'rgba(40,30,10,0.88)'; c.fillText('Wild grassland', X(-54), Z(-68)); c.fillText('Kitchen and playpen', X(50), Z(-68)); c.fillText('Hay tunnels', X(0), Z(72));
}
