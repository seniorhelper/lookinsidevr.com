// The map: a top-down plan of the meadow and the hive (lid off), with the two comb corridors.
import { HIVE, ROUTE, MARKS } from './path.js';
import { HERO } from './sets/meadow.js';

const X0 = -270, X1 = 270, Z0 = -425, Z1 = 335;
export const mx = x => (x - X0) / (X1 - X0), mz = z => (z - Z0) / (Z1 - Z0);
export const MAP_STOPS = MARKS.map(m => [+mx(m[0]).toFixed(3), +mz(m[2]).toFixed(3)]);
export const MAP_ROUTE = ROUTE.filter((p, i) => i % 2 === 0).concat([ROUTE[0]]).map(p => [+mx(p[0]).toFixed(3), +mz(p[2]).toFixed(3)]);

export function drawMap(c, w, h) {
  const X = x => mx(x) * w, Z = z => mz(z) * h, H = HIVE;
  // meadow
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6f8a3e'); g.addColorStop(1, '#a7b75a');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const cols = ['#5f78e6', '#f2c21a', '#f4f0ea', '#9a5ad8', '#f5d030', '#5a8ae6'];
  for (let i = 0; i < 44; i++) { const x = X0 + ((i * 97) % 540), z = 30 + ((i * 61) % 300); if (z < 90 && Math.abs(x) < 220) continue;
    const r = (5 + (i % 4) * 2) * w / 540; c.fillStyle = cols[i % cols.length]; for (let k = 0; k < 5; k++) { const a = k * 1.2566 + i; c.beginPath(); c.ellipse(X(x) + Math.cos(a) * r, Z(z) + Math.sin(a) * r, r * 0.8, r * 0.55, a, 0, 7); c.fill(); }
    c.fillStyle = '#e6a417'; c.beginPath(); c.arc(X(x), Z(z), r * 0.45, 0, 7); c.fill(); }
  // the hero flower
  c.fillStyle = '#5f72e8'; for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3, r = 22 * w / 540; c.beginPath(); c.ellipse(X(HERO.x) + Math.cos(a) * r, Z(HERO.z) + Math.sin(a) * r, r, r * 0.7, a, 0, 7); c.fill(); }
  c.fillStyle = '#f1d27a'; c.beginPath(); c.arc(X(HERO.x), Z(HERO.z), 7 * w / 540, 0, 7); c.fill();
  // hive: painted box, landing board, raw inside, combs
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(X(-200) + 6, Z(H.ZB) + 6, X(200) - X(-200), Z(H.LAND) - Z(H.ZB));
  c.fillStyle = '#e9e4d8'; c.fillRect(X(-200), Z(-H.WT), X(200) - X(-200), Z(H.LAND) - Z(-H.WT));
  c.fillStyle = '#efeadf'; c.fillRect(X(-200), Z(H.ZB), X(200) - X(-200), Z(0) - Z(H.ZB));
  c.fillStyle = '#5a3a1c'; c.fillRect(X(-181), Z(H.ZB + H.WT), X(181) - X(-181), Z(-H.WT) - Z(H.ZB + H.WT));
  for (let k = H.KMIN; k <= H.KMAX; k++) { const x = k * H.P; c.fillStyle = '#c98a2c'; c.fillRect(X(x - 12.5), Z(H.CZ1), X(x + 12.5) - X(x - 12.5), Z(H.CZ0) - Z(H.CZ1));
    c.fillStyle = '#b7894e'; c.fillRect(X(x - 13.5), Z(H.CZ0 - 5), X(x + 13.5) - X(x - 13.5), Z(H.CZ0 + 9) - Z(H.CZ0 - 5)); c.fillRect(X(x - 13.5), Z(H.CZ1 - 9), X(x + 13.5) - X(x - 13.5), Z(H.CZ1 + 5) - Z(H.CZ1 - 9)); }
  c.fillStyle = '#ffe7a8'; c.fillRect(X(-H.ENT_W), Z(0) - 3, X(H.ENT_W) - X(-H.ENT_W), 6);
  // labels
  c.fillStyle = 'rgba(30,22,10,0.8)'; c.font = `${Math.round(h * 0.035)}px sans-serif`; c.textAlign = 'center';
  c.fillText('Meadow', X(150), Z(300)); c.fillStyle = 'rgba(255,240,210,0.9)'; c.fillText('Inside the hive', X(-120), Z(-220));
}
