// The map: the whole hurricane seen from above (a spiral of cloud over the sea, the coast on the left), with the
// ride drawn as a dashed line: from the warm sea at the edge, past the growing towers, along a rain band, through the
// eyewall into the eye, up over the top and across to landfall. Drawn once when the map opens; no per-frame work.
export const MAP_STOPS = [[0.86, 0.8], [0.8, 0.56], [0.7, 0.34], [0.5, 0.5], [0.45, 0.43], [0.36, 0.22], [0.14, 0.42]];
const LABELS = ['Warm sea', 'Cloud towers', 'Rain bands', 'The eye', 'Eyewall', 'High above', 'Landfall'];

export function drawMap(c, w, h) {
  // sea
  const bg = c.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0e3f66'); bg.addColorStop(1, '#0a5a7a');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  // land on the left, with a soft beach line
  c.fillStyle = '#5f7a45'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.16, 0);
  for (let i = 0; i <= 20; i++) { const y = i / 20 * h; c.lineTo(w * (0.16 + 0.05 * Math.sin(i * 0.7 + 1) + 0.02 * Math.sin(i * 2.1)), y); }
  c.lineTo(0, h); c.closePath(); c.fill();
  c.strokeStyle = '#e8d6a8'; c.lineWidth = Math.max(3, w * 0.006); c.beginPath();
  for (let i = 0; i <= 20; i++) { const y = i / 20 * h, x = w * (0.16 + 0.05 * Math.sin(i * 0.7 + 1) + 0.02 * Math.sin(i * 2.1)); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  // the storm: spiral arms of cloud around the eye (counterclockwise inflow, as seen from above north of the equator)
  const cx = w * 0.5, cy = h * 0.5, S = Math.min(w, h);
  for (let arm = 0; arm < 3; arm++) {
    for (let k = 0; k < 140; k++) { const f = k / 139, r = S * (0.07 + f * 0.42), a = arm * 2.094 - Math.log(r / (S * 0.07)) * 1.6;
      c.fillStyle = `rgba(240,246,252,${0.42 * (1 - f) + 0.06})`; c.beginPath(); c.arc(cx + Math.cos(a) * r, cy - Math.sin(a) * r, S * (0.05 * (1 - f) + 0.012), 0, Math.PI * 2); c.fill(); }
  }
  const cdo = c.createRadialGradient(cx, cy, S * 0.03, cx, cy, S * 0.17); cdo.addColorStop(0, 'rgba(250,252,255,0.95)'); cdo.addColorStop(1, 'rgba(250,252,255,0)');
  c.fillStyle = cdo; c.beginPath(); c.arc(cx, cy, S * 0.17, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1d5f8a'; c.beginPath(); c.arc(cx, cy, S * 0.028, 0, Math.PI * 2); c.fill();          // the eye
  // turning arrows
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 3;
  for (let i = 0; i < 2; i++) { const a0 = i * Math.PI + 0.3, r = S * 0.24; c.beginPath(); c.arc(cx, cy, r, -a0 - 0.9, -a0, false); c.stroke();
    const ax = cx + Math.cos(-a0 - 0.9) * r, ay = cy + Math.sin(-a0 - 0.9) * r; c.beginPath(); c.arc(ax, ay, 4, 0, Math.PI * 2); c.fill(); }
  // the route
  const P = MAP_STOPS.map(p => [p[0] * w, p[1] * h]);
  c.setLineDash([12, 10]); c.strokeStyle = '#ffd27a'; c.lineWidth = Math.max(3, w * 0.005); c.beginPath();
  P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineTo(P[0][0], P[0][1]); c.stroke(); c.setLineDash([]);
  // stops
  const r = S * 0.03;
  c.textAlign = 'center';
  P.forEach(([x, y], i) => {
    c.fillStyle = '#0a2a40'; c.strokeStyle = '#ffd27a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#ffffff'; c.font = `700 ${Math.round(r * 1.1)}px system-ui, sans-serif`; c.fillText(String(i + 1), x, y + r * 0.38);
    const ly = i === 3 ? y + r * 2.6 : y - r * 1.6; c.font = `700 ${Math.round(h * 0.034)}px system-ui, sans-serif`;
    c.lineWidth = 5; c.strokeStyle = 'rgba(6,20,34,0.85)'; c.strokeText(LABELS[i], x, ly); c.fillStyle = '#f2f7ff'; c.fillText(LABELS[i], x, ly);
  });
  c.fillStyle = 'rgba(230,240,255,0.8)'; c.font = `600 ${Math.round(h * 0.028)}px system-ui, sans-serif`; c.textAlign = 'left';
  c.fillText('Seen from above. Not to scale.', w * 0.03, h * 0.96);
}
