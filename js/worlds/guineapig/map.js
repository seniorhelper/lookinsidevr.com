// The map: a top-down plan of Fluffles' home (kitchen, playpen, dream habitat) and the grassland beyond the wall.
import { ROUTE, MARKS, PEN, HAB, CAB, WALLX } from './path.js';

const X0 = -132, X1 = 64, Z0 = -102, Z1 = 94;   // square, so the plan is not stretched
export const mx = x => (x - X0) / (X1 - X0), mz = z => (z - Z0) / (Z1 - Z0);
export const MAP_STOPS = MARKS.map(m => [+mx(m[0]).toFixed(3), +mz(m[1]).toFixed(3)]);
export const MAP_ROUTE = ROUTE.map(p => [+mx(p[0]).toFixed(3), +mz(p[1]).toFixed(3)]);

export function drawMap(c, w, h) {
  const X = x => mx(x) * w, Z = z => mz(z) * h;
  // grassland (west of the wall)
  const g = c.createLinearGradient(0, 0, X(WALLX), 0); g.addColorStop(0, '#b9a96a'); g.addColorStop(1, '#9fae62');
  c.fillStyle = g; c.fillRect(0, Z(-80), X(WALLX), Z(60) - Z(-80));
  c.strokeStyle = 'rgba(80,96,40,0.55)'; c.lineWidth = 2;
  for (let i = 0; i < 90; i++) { const x = X(-130 + ((i * 37) % 80)), y = Z(-78 + ((i * 53) % 136)); c.beginPath(); c.moveTo(x, y + 6); c.lineTo(x - 3, y - 6); c.moveTo(x + 3, y + 6); c.lineTo(x + 5, y - 5); c.stroke(); }
  c.fillStyle = '#c9b48a'; for (const [x, z, r] of [[-121, -7, 7.5], [-104, -35.5, 10]]) { c.beginPath(); c.ellipse(X(x), Z(z), (X(x + r) - X(x)), (Z(z + r) - Z(z)), 0, 0, 7); c.fill(); }
  // kitchen floor and walls
  c.fillStyle = '#d9b98f'; c.fillRect(X(WALLX), Z(CAB.wall), X(100) - X(WALLX), Z(97) - Z(CAB.wall));
  c.fillStyle = '#ece3c8'; c.fillRect(X(WALLX), Z(CAB.wall), X(100) - X(WALLX), Z(CAB.z) - Z(CAB.wall));
  c.fillStyle = '#7a6a58'; c.fillRect(X(WALLX) - 3, Z(CAB.wall), 6, Z(97) - Z(CAB.wall));
  // habitat
  c.fillStyle = '#a9c7ea'; c.fillRect(X(HAB.x0), Z(HAB.z0), X(HAB.x1) - X(HAB.x0), Z(HAB.z1) - Z(HAB.z0));
  c.fillStyle = '#d8b47e'; c.fillRect(X(2), Z(19), X(20) - X(2), Z(39) - Z(19));
  // playpen
  c.fillStyle = '#e9b3b9'; c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath();
  for (let k = 0; k <= 8; k++) { const a = (22.5 + 45 * k) * Math.PI / 180, x = X(PEN.x + Math.cos(a) * PEN.r), y = Z(PEN.z + Math.sin(a) * PEN.r); k ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.fill(); c.stroke();
  c.fillStyle = '#e2dccb'; c.fillRect(X(-6), Z(-36), X(2) - X(-6), Z(-24) - Z(-36));
  c.fillStyle = '#9fd23a'; c.fillRect(X(-14), Z(-33), X(-8) - X(-14), Z(-29) - Z(-33));
  // labels
  c.font = `700 ${Math.round(h * 0.032)}px sans-serif`; c.textAlign = 'center';
  c.fillStyle = 'rgba(40,30,10,0.85)'; c.fillText('Wild grassland', X(-92), Z(-66)); c.fillText('Kitchen', X(40), Z(60));
  c.fillText('Playpen', X(0), Z(-44) + 2); c.fillText('Dream habitat', X(-4), Z(56));
}
