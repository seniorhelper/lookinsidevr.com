// The map: a top-down dive chart of the reef (reef flat, the wall, open blue water, the sand flat) with the route.
import { ROUTE, wallX, sandK } from './path.js';
import { ANCHORS } from './anchors.js';

const X0 = -20, X1 = 130, Z0 = -40, Z1 = 110;   // square, so the chart is not stretched
export const mx = x => (x - X0) / (X1 - X0), mz = z => (z - Z0) / (Z1 - Z0);
const NAMES = ['descent', 'crest', 'anemone', 'cleaning', 'parrotfish', 'octopus', 'wall', 'blue', 'sand', 'ascent'];
export const MAP_STOPS = NAMES.map(n => [+mx(ANCHORS[n].eye[0]).toFixed(3), +mz(ANCHORS[n].eye[2]).toFixed(3)]);
export const MAP_ROUTE = ROUTE.map(p => [+mx(p[0]).toFixed(3), +mz(p[2]).toFixed(3)]);

export function drawMap(c, w, h) {
  const X = x => mx(x) * w, Z = z => mz(z) * h;
  // deep blue water everywhere, then the reef and sand on top
  const deep = c.createLinearGradient(X(95), 0, X(130), 0); deep.addColorStop(0, '#1d5f92'); deep.addColorStop(1, '#0d3a66');
  c.fillStyle = deep; c.fillRect(0, 0, w, h);
  // reef flat (west of the wall), coloured by depth-ish: shallow turquoise to deeper teal
  c.beginPath(); c.moveTo(0, 0);
  for (let z = Z0; z <= Z1; z += 2) c.lineTo(X(wallX(z)), Z(z));
  c.lineTo(0, h); c.closePath();
  const rf = c.createLinearGradient(0, 0, X(98), 0); rf.addColorStop(0, '#7fd6cf'); rf.addColorStop(1, '#3aa0a8'); c.fillStyle = rf; c.fill();
  // the sand flat
  c.fillStyle = 'rgba(244,232,196,0.85)';
  for (let x = X0; x < 100; x += 2) for (let z = 30; z < Z1; z += 2) { const s = sandK(x, z); if (s > 0.4 && x < wallX(z) - 1) { c.globalAlpha = Math.min(1, (s - 0.4) * 2); c.fillRect(X(x), Z(z), X(x + 2) - X(x) + 0.5, Z(z + 2) - Z(z) + 0.5); } }
  c.globalAlpha = 1;
  // coral patches (soft dots on the reef flat)
  c.fillStyle = 'rgba(214,120,140,0.55)';
  for (let i = 0; i < 260; i++) { const x = X0 + ((i * 47) % 115), z = Z0 + ((i * 89) % 80); if (x > wallX(z) - 2 || sandK(x, z) > 0.4) continue; c.beginPath(); c.arc(X(x), Z(z), w * 0.006, 0, 7); c.fill(); }
  // the wall edge
  c.strokeStyle = '#0b2f52'; c.lineWidth = w * 0.008; c.beginPath();
  for (let z = Z0; z <= Z1; z += 2) { const x = X(wallX(z)); z === Z0 ? c.moveTo(x, Z(z)) : c.lineTo(x, Z(z)); } c.stroke();
  // labels
  c.font = `700 ${Math.round(h * 0.034)}px sans-serif`; c.textAlign = 'center';
  c.fillStyle = 'rgba(10,40,60,0.85)'; c.fillText('Reef flat', X(45), Z(-28)); c.fillText('Sand flat', X(55), Z(80));
  c.fillStyle = 'rgba(235,245,255,0.92)'; c.fillText('The wall', X(108), Z(-28)); c.fillText('Open blue', X(118), Z(70));
}
