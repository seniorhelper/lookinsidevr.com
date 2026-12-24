// The map: a cutaway drawing of the pyramid seen from the west side, north on the left. Rooms sit where they really are.
// Heights and distances in meters; the drawing is a little stretched in the middle rooms so that they can be read.
const X0 = -128, X1 = 128, Y0 = -34, Y1 = 158;
const mx = n => (n - X0) / (X1 - X0), my = y => 1 - (y - Y0) / (Y1 - Y0);
const P = { start: [-121, 3], door: [-101, 19], corr: [-94, 23], tight: [-76, 10], queen: [0, 21], gallery: [-24, 34], ante: [4, 45], king: [12, 45], relief: [12, 61], void: [-20, 62], top: [0, 141] };
const ORDER = ['start', 'door', 'corr', 'tight', 'queen', 'gallery', 'ante', 'king', 'relief', 'void', 'top'];
export const MAP_STOPS = ORDER.map(k => [+mx(P[k][0]).toFixed(3), +my(P[k][1]).toFixed(3)]);
export const MAP_ROUTE = [[-121, 3], [-101, 19], [-94, 23], [-88, 17], [-76, 10], [-40, 22], [0, 21], [-40, 24], [-24, 34], [0, 44], [12, 45], [12, 61], [-20, 62], [0, 141]].map(p => [+mx(p[0]).toFixed(3), +my(p[1]).toFixed(3)]);
export function drawMap(c, w, h) {
  const X = n => mx(n) * w, Y = y => my(y) * h, line = (pts, wd, col) => { c.lineWidth = wd * w / 256; c.strokeStyle = col; c.lineCap = 'butt'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.stroke(); };
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2b3a5c'); g.addColorStop(0.55, '#c08a5c'); g.addColorStop(0.82, '#e2b478'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#b08a58'; c.fillRect(0, Y(0), w, h - Y(0));
  c.fillStyle = '#d3b180'; c.beginPath(); c.moveTo(X(-115), Y(0)); c.lineTo(X(0), Y(140)); c.lineTo(X(115), Y(0)); c.fill();
  c.strokeStyle = 'rgba(90,64,36,0.28)'; c.lineWidth = 1; for (let y = 3; y < 138; y += 3.4) { const a = 115 * (1 - y / 146); c.beginPath(); c.moveTo(X(-a), Y(y)); c.lineTo(X(a), Y(y)); c.stroke(); }
  const D = '#3a2a1c'; line([[-101, 17], [-76, 5], [-20, -23], [-8, -23]], 2.2, D); c.fillStyle = D; c.fillRect(X(-8), Y(-19), X(6) - X(-8), Y(-25) - Y(-19));
  line([[-80, 7], [-44, 22]], 2.2, D); line([[-44, 22], [-3, 21]], 2.2, D); line([[-44, 25], [-2, 44]], 6.5, D); line([[-2, 43], [10, 43]], 2.4, D); line([[-97, 23], [-88, 23]], 3, D);
  c.fillStyle = D; c.beginPath(); c.moveTo(X(-4), Y(18)); c.lineTo(X(-4), Y(23)); c.lineTo(X(0), Y(26)); c.lineTo(X(4), Y(23)); c.lineTo(X(4), Y(18)); c.fill(); c.fillStyle = '#6d2f22'; c.fillRect(X(8), Y(50), X(17) - X(8), Y(42) - Y(50)); c.fillStyle = D; for (let i = 0; i < 4; i++) c.fillRect(X(8), Y(54.5 + i * 3.4), X(17) - X(8), Y(52.4) - Y(54.5));
  c.setLineDash([7, 6]); c.lineWidth = 3; c.strokeStyle = '#27406b'; c.fillStyle = 'rgba(80,120,190,0.35)'; c.beginPath(); c.ellipse(X(-20), Y(62), X(15) - X(0), Y(0) - Y(5), 0, 0, 7); c.fill(); c.stroke(); c.setLineDash([]);
  c.font = `700 ${Math.round(h * 0.034)}px sans-serif`; c.lineWidth = 5; c.strokeStyle = 'rgba(30,18,8,0.75)'; c.fillStyle = '#fff'; const T = (t, x, y, a = 'center') => { c.textAlign = a; c.strokeText(t, X(x), Y(y)); c.fillText(t, X(x), Y(y)); };
  T('Entrance', -118, 28, 'left'); T('Grand Gallery', -50, 36, 'right'); T('King\'s Chamber', 21, 44, 'left'); T('Queen\'s Chamber', 9, 17, 'left'); T('Unfinished chamber', 9, -25, 'left'); T('Big Void (imagined)', -44, 72, 'right');
}
