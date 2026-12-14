// The map: a "zoom ladder". Each stop is a smaller level of the same pinch of salt, drawn as a little icon,
// and the dashed route loops from the desk all the way down to the quantum lab and back up again.
// Drawn once (the engine draws it when the map opens); no per-frame canvas work.
export const MAP_STOPS = [[0.12, 0.2], [0.37, 0.14], [0.62, 0.2], [0.86, 0.34], [0.8, 0.64], [0.58, 0.84], [0.33, 0.84], [0.12, 0.58]];
const LABELS = ['Salt grain', 'Salt crystal', 'Water', 'One atom', 'Empty atom', 'Nucleus', 'Proton', 'Quantum lab'];

export function drawMap(c, w, h) {
  const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#1a1f3a'); bg.addColorStop(1, '#07081a');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  // faint scale rings in the middle: "getting smaller"
  c.strokeStyle = 'rgba(150,170,255,0.16)'; c.lineWidth = 2;
  for (let i = 1; i <= 5; i++) { c.beginPath(); c.arc(w * 0.48, h * 0.5, Math.min(w, h) * 0.07 * i, 0, Math.PI * 2); c.stroke(); }
  c.fillStyle = 'rgba(210,220,255,0.55)'; c.font = `600 ${Math.round(h * 0.034)}px system-ui, sans-serif`; c.textAlign = 'center';
  c.fillText('smaller and smaller →', w * 0.48, h * 0.08);
  c.fillText('← growing back', w * 0.48, h * 0.97);
  const P = MAP_STOPS.map(p => [p[0] * w, p[1] * h]), r = Math.min(w, h) * 0.065;
  const icon = [
    (x, y) => { c.fillStyle = '#c99a62'; c.fillRect(x - r, y + r * 0.45, r * 2, r * 0.35); c.fillStyle = '#eef6ff'; c.fillRect(x - r * 0.45, y - r * 0.4, r * 0.8, r * 0.8); c.fillRect(x + r * 0.45, y, r * 0.4, r * 0.4); },
    (x, y) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const na = (i + j) & 1; c.fillStyle = na ? '#9a7bff' : '#5fe08a'; c.beginPath(); c.arc(x + i * r * 0.6, y + j * r * 0.6, na ? r * 0.16 : r * 0.28, 0, Math.PI * 2); c.fill(); } },
    (x, y) => { c.fillStyle = '#ff5a4a'; c.beginPath(); c.arc(x, y, r * 0.42, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ffffff';
      [[-0.55, 0.4], [0.55, 0.4]].forEach(o => { c.beginPath(); c.arc(x + o[0] * r, y + o[1] * r, r * 0.26, 0, Math.PI * 2); c.fill(); }); },
    (x, y) => { c.strokeStyle = '#6affd8'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 0.9, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(106,255,216,0.35)';
      c.beginPath(); c.ellipse(x, y - r * 0.4, r * 0.22, r * 0.38, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(x, y + r * 0.4, r * 0.22, r * 0.38, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, r * 0.08, 0, Math.PI * 2); c.fill(); },
    (x, y) => { c.strokeStyle = '#ffc890'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2); c.stroke(); c.fillStyle = '#ffe0b0'; c.beginPath(); c.arc(x, y, r * 0.07, 0, Math.PI * 2); c.fill(); },
    (x, y) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, rr = r * 0.22 * Math.sqrt(i + 0.5); c.fillStyle = i % 2 ? '#7fb4ff' : '#ff9a60'; c.beginPath(); c.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, r * 0.24, 0, Math.PI * 2); c.fill(); } },
    (x, y) => { c.strokeStyle = 'rgba(255,128,208,0.8)'; c.lineWidth = 3; const q = [[0, -0.6], [-0.55, 0.4], [0.55, 0.4]]; c.beginPath(); q.forEach((o, i) => i ? c.lineTo(x + o[0] * r, y + o[1] * r) : c.moveTo(x + o[0] * r, y + o[1] * r)); c.closePath(); c.stroke();
      ['#ff5a5a', '#5aff7a', '#5a8aff'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(x + q[i][0] * r, y + q[i][1] * r, r * 0.2, 0, Math.PI * 2); c.fill(); }); },
    (x, y) => { c.fillStyle = '#9fd8ff'; for (let i = -3; i <= 3; i++) { const a = Math.cos(i * 0.9) ** 2; c.globalAlpha = 0.3 + 0.7 * a; c.fillRect(x + i * r * 0.26 - r * 0.08, y - r * 0.7, r * 0.16, r * 1.4); } c.globalAlpha = 1; }
  ];
  P.forEach(([x, y], i) => {
    c.fillStyle = 'rgba(10,12,30,0.85)'; c.strokeStyle = 'rgba(180,195,255,0.45)'; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y, r * 1.25, 0, Math.PI * 2); c.fill(); c.stroke();
    icon[i](x, y);
    c.fillStyle = '#e8eeff'; c.font = `700 ${Math.round(h * 0.036)}px system-ui, sans-serif`; c.textAlign = 'center';
    c.fillText(`${i + 1}. ${LABELS[i]}`, x, y + r * 1.25 + h * 0.045);
  });
}
