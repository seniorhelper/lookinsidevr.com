// Labeled cutaway map of the ride: air path through a four-cylinder engine. Drawn with canvas 2D at any size.
export const MAP_STOPS = [[0.13, 0.2], [0.3, 0.22], [0.53, 0.17], [0.56, 0.74], [0.41, 0.36], [0.5, 0.5], [0.75, 0.75], [0.87, 0.81]];
const ROUTE = [[0.03, 0.2], [0.13, 0.2], [0.22, 0.26], [0.3, 0.22], [0.36, 0.12], [0.53, 0.17], [0.66, 0.2], [0.68, 0.45], [0.66, 0.74], [0.56, 0.74], [0.38, 0.74],
  [0.3, 0.6], [0.32, 0.38], [0.41, 0.36], [0.47, 0.42], [0.5, 0.5], [0.58, 0.42], [0.66, 0.5], [0.72, 0.62], [0.75, 0.75], [0.84, 0.79], [0.9, 0.83], [0.97, 0.85]];
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
export function drawMap(c, w, h) {
  const X = x => x * w, Y = y => y * h, s = Math.min(w, h) / 600;
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#16202b'); g.addColorStop(1, '#0c1117'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const part = (x, y, ww, hh, r, fill, stroke) => { rr(c, X(x), Y(y), X(ww), Y(hh), r * s); c.fillStyle = fill; c.fill(); c.lineWidth = 2 * s; c.strokeStyle = stroke; c.stroke(); };
  // engine block, head, cam cover, crankcase, oil pan
  part(0.27, 0.27, 0.42, 0.2, 10, '#3a4350', '#7d8a99');          // cylinder head
  part(0.29, 0.06, 0.38, 0.17, 16, '#2d3540', '#6d7a88');         // cam cover
  part(0.27, 0.47, 0.42, 0.2, 8, '#333b46', '#7d8a99');           // block
  part(0.29, 0.66, 0.38, 0.16, 18, '#2b2a24', '#8a7a55');         // crankcase + pan
  c.fillStyle = '#6a3a0c'; rr(c, X(0.31), Y(0.76), X(0.34), Y(0.05), 10 * s); c.fill();   // oil
  // cylinders and pistons
  for (let i = 0; i < 4; i++) { const x = 0.31 + i * 0.09; c.fillStyle = '#1b2129'; c.fillRect(X(x), Y(0.44), X(0.07), Y(0.2)); c.fillStyle = '#a9b3bd'; c.fillRect(X(x + 0.004), Y(0.5 + (i % 2) * 0.06), X(0.062), Y(0.05)); }
  // cams
  c.fillStyle = '#c7ced6'; for (let i = 0; i < 8; i++) { c.beginPath(); c.ellipse(X(0.33 + i * 0.043), Y(0.17), 9 * s, 6 * s, i * 0.8, 0, Math.PI * 2); c.fill(); }
  // timing chain
  c.strokeStyle = '#d0b070'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(X(0.67), Y(0.13)); c.lineTo(X(0.7), Y(0.7)); c.moveTo(X(0.64), Y(0.15)); c.lineTo(X(0.67), Y(0.71)); c.stroke();
  // air box + filter pleats, throttle tube
  part(0.03, 0.12, 0.17, 0.16, 10, '#24282e', '#5a636e'); c.strokeStyle = '#e8d6a8'; c.lineWidth = 2 * s; c.beginPath();
  for (let i = 0; i <= 12; i++) { const x = 0.045 + i * 0.012; c.lineTo(X(x), Y(i % 2 ? 0.18 : 0.23)); } c.stroke();
  c.fillStyle = '#20242a'; c.fillRect(X(0.2), Y(0.19), X(0.07), Y(0.05));
  // intake runner + injector, exhaust manifold, cat, muffler, tailpipe
  c.fillStyle = '#4a5260'; c.fillRect(X(0.3), Y(0.33), X(0.1), Y(0.05));
  c.fillStyle = '#c84a1c'; c.fillRect(X(0.6), Y(0.4), X(0.08), Y(0.045)); c.fillRect(X(0.66), Y(0.44), X(0.04), Y(0.24));
  part(0.68, 0.7, 0.12, 0.1, 14, '#6a4a3a', '#e08a4a'); part(0.82, 0.76, 0.1, 0.09, 16, '#3a3f46', '#8a96a4');
  c.fillStyle = '#5a6470'; c.fillRect(X(0.92), Y(0.81), X(0.06), Y(0.035));
  // route
  c.strokeStyle = 'rgba(140, 220, 255, 0.85)'; c.lineWidth = 3.5 * s; c.setLineDash([10 * s, 7 * s]); c.beginPath(); ROUTE.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.stroke(); c.setLineDash([]);
  // labels
  c.font = `600 ${Math.round(15 * s)}px system-ui, sans-serif`; c.fillStyle = '#e8eef4'; c.textBaseline = 'middle';
  [['Air filter', 0.04, 0.08], ['Throttle', 0.2, 0.3], ['Camshafts', 0.38, 0.03], ['Timing chain', 0.71, 0.3], ['Injector', 0.3, 0.42], ['Cylinder', 0.4, 0.62],
    ['Crankcase and oil', 0.32, 0.86], ['Exhaust manifold', 0.71, 0.42], ['Catalytic converter', 0.62, 0.92], ['Muffler', 0.83, 0.7], ['Tailpipe', 0.9, 0.9]].forEach(([t, x, y]) => c.fillText(t, X(x), Y(y)));
  c.font = `700 ${Math.round(20 * s)}px system-ui, sans-serif`; c.fillStyle = '#ffb066'; c.fillText('Inside a Car Engine', X(0.03), Y(0.96));
}
