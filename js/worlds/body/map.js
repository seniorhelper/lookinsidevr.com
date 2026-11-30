// "You are here" anatomy chart for the body world. Drawn in code (canvas), front view, like a classroom chart:
// arteries red, veins blue (pulmonary arteries blue and pulmonary veins red, the usual chart convention).
// Design space is 1000 x 1500; everything is scaled to the canvas the engine hands us.
// Each route segment has a polyline [x, y, t] (t = fraction along that segment) so the marker tracks the real ride.

const ART = '#d0262d', ART_D = '#8f1218', VEIN = '#2d5bd2', VEIN_D = '#1a347f', SKIN = '#f7e1d3', SKIN_E = '#c99a86';

// route polylines on the chart (x, y in design space, t = fraction of the 3D segment)
export const MAP_ROUTE = {
  marrow: [[402, 770, 0], [410, 776, 0.22], [428, 790, 0.42], [452, 782, 0.62], [474, 762, 0.84], [486, 746, 1]],
  ivcLow: [[486, 746, 0], [486, 700, 0.5], [486, 652, 1]],
  ivcMid: [[486, 652, 0], [485, 610, 0.5], [484, 572, 1]],
  ivcHigh: [[484, 572, 0], [483, 520, 0.45], [482, 470, 0.8], [481, 432, 1]],
  svc: [[472, 300, 0], [474, 340, 0.45], [478, 390, 0.8], [481, 432, 1]],
  rheart: [[481, 432, 0], [486, 438, 0.1], [494, 446, 0.24], [505, 448, 0.42], [512, 428, 0.62], [506, 398, 0.78], [472, 386, 0.9], [445, 392, 1]],
  lung: [[445, 392, 0], [420, 396, 0.2], [398, 410, 0.38], [386, 430, 0.5], [398, 448, 0.62], [428, 440, 0.78], [470, 424, 0.9], [522, 410, 1]],
  lheart: [[522, 410, 0], [532, 412, 0.12], [540, 428, 0.26], [544, 448, 0.44], [530, 420, 0.62], [519, 384, 0.76], [516, 350, 0.88], [528, 334, 1]],
  brain: [[528, 334, 0], [522, 300, 0.12], [519, 250, 0.26], [512, 200, 0.36], [504, 150, 0.52], [488, 138, 0.62], [474, 190, 0.74], [470, 250, 0.88], [472, 300, 1]],
  arm: [[528, 334, 0], [556, 330, 0.08], [610, 306, 0.18], [652, 330, 0.28], [690, 470, 0.36], [718, 640, 0.42], [744, 800, 0.48], [760, 870, 0.55], [748, 880, 0.62],
    [728, 800, 0.69], [700, 640, 0.76], [676, 470, 0.83], [640, 330, 0.89], [580, 304, 0.94], [472, 300, 1]],
  aortaD: [[528, 334, 0], [552, 350, 0.12], [546, 400, 0.3], [534, 480, 0.6], [524, 560, 0.85], [520, 600, 1]],
  liver: [[520, 600, 0], [514, 640, 0.1], [508, 690, 0.2], [496, 712, 0.3], [478, 680, 0.4], [462, 630, 0.5], [436, 575, 0.62], [418, 548, 0.7], [446, 545, 0.84], [484, 572, 1]],
  kidney: [[520, 600, 0], [538, 618, 0.12], [560, 636, 0.3], [580, 648, 0.47], [574, 660, 0.58], [548, 660, 0.7], [516, 656, 0.85], [486, 652, 1]],
  leg: [[520, 600, 0], [516, 680, 0.1], [510, 742, 0.18], [538, 790, 0.24], [558, 900, 0.3], [566, 1100, 0.36], [563, 1380, 0.41], [584, 1442, 0.5],
    [552, 1440, 0.58], [550, 1380, 0.64], [552, 1100, 0.74], [542, 900, 0.86], [520, 800, 0.94], [486, 746, 1]]
};

export function mapPos(segId, t, out) {
  const P = MAP_ROUTE[segId]; if (!P) { out[0] = 0.5; out[1] = 0.5; return out; }
  let i = 0; while (i < P.length - 2 && t > P[i + 1][2]) i++;
  const a = P[i], b = P[i + 1], k = Math.max(0, Math.min(1, (t - a[2]) / Math.max(1e-6, b[2] - a[2])));
  out[0] = (a[0] + (b[0] - a[0]) * k) / 1000; out[1] = (a[1] + (b[1] - a[1]) * k) / 1500; return out;
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
function path(c, pts, close) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (close) c.closePath(); }
// smooth curve through points (Catmull-Rom to Bezier)
function smooth(c, pts) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
}
function vessel(c, pts, col, dark, w) {
  smooth(c, pts); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = dark; c.lineWidth = w + 3; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = Math.max(1, w * 0.25); smooth(c, pts.map(p => [p[0] - w * 0.15, p[1] - w * 0.1])); c.stroke();
}
function blob(c, x, y, rx, ry, rot, fill, edge) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = 2.5; c.strokeStyle = edge; c.stroke(); }

function figure(c) {
  // the silhouette is a union of soft capsules: outline pass, then fill pass
  const limbs = [
    [[[500, 232], [500, 262]], 52],                                     // neck
    [[[372, 300], [312, 560], [262, 790]], 62], [[[628, 300], [688, 560], [738, 790]], 62],   // arms
    [[[262, 790], [248, 870]], 50], [[[738, 790], [752, 870]], 50],       // hands
    [[[448, 790], [438, 1100], [444, 1380]], 98], [[[552, 790], [562, 1100], [556, 1380]], 98],   // legs
    [[[444, 1380], [430, 1445]], 50], [[[556, 1380], [574, 1445]], 50]  // feet
  ];
  const torso = [[372, 278], [452, 258], [548, 258], [628, 278], [650, 320], [622, 470], [602, 620], [618, 760], [560, 812], [500, 800], [440, 812], [382, 760], [398, 620], [378, 470], [350, 320]];
  for (const pass of [0, 1]) {
    c.fillStyle = pass ? SKIN : SKIN_E; c.strokeStyle = pass ? SKIN : SKIN_E;
    limbs.forEach(([pts, w]) => { smooth(c, pts); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = w + (pass ? 0 : 6); c.stroke(); });
    smooth(c, torso.concat([torso[0]])); c.lineWidth = pass ? 0.1 : 6; c.stroke(); c.fill();
    c.beginPath(); c.ellipse(500, 140, 64 + (pass ? 0 : 3), 84 + (pass ? 0 : 3), 0, 0, 7); c.fill();
  }
  // fingers and toes hints
  c.strokeStyle = SKIN_E; c.lineWidth = 2;
  [[248, 880], [738 + 14, 880]].forEach(([x, y]) => { for (let f = -2; f <= 2; f++) { c.beginPath(); c.moveTo(x + f * 8, y - 6); c.lineTo(x + f * 9, y + 18); c.stroke(); } });
  // skeleton hint: pelvis (bone marrow lives in it) and femurs
  c.fillStyle = 'rgba(236,222,196,0.95)'; c.strokeStyle = '#b69c74'; c.lineWidth = 2.5;
  path(c, [[392, 742], [420, 712], [470, 730], [500, 752], [530, 730], [580, 712], [608, 742], [584, 790], [540, 806], [500, 790], [460, 806], [416, 790]], true); c.fill(); c.stroke();
  c.fillStyle = 'rgba(214,120,110,0.55)'; c.beginPath(); c.ellipse(412, 768, 16, 12, -0.4, 0, 7); c.fill();   // red marrow in the hip bone
}

function organs(c) {
  // brain with folds
  blob(c, 500, 122, 54, 50, 0, '#f2b8c4', '#b9707f');
  c.strokeStyle = '#c5808e'; c.lineWidth = 2.5;
  for (let k = 0; k < 9; k++) { c.beginPath(); const y = 88 + k * 8; for (let x = 452; x <= 548; x += 6) { const yy = y + Math.sin(x * 0.21 + k * 1.7) * 3.5; x === 452 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.stroke(); }
  c.beginPath(); c.moveTo(500, 74); c.lineTo(500, 170); c.strokeStyle = '#a86070'; c.stroke();
  // lungs (with the heart notch on the left lung)
  c.fillStyle = 'rgba(244,170,170,0.9)'; c.strokeStyle = '#b96a6e'; c.lineWidth = 2.5;
  smooth(c, [[474, 300], [430, 306], [392, 360], [376, 450], [384, 520], [440, 528], [480, 500], [486, 400], [474, 300]]); c.fill(); c.stroke();
  smooth(c, [[526, 300], [570, 306], [608, 360], [624, 450], [616, 520], [570, 528], [552, 482], [520, 470], [514, 400], [526, 300]]); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(160,80,90,0.6)'; c.lineWidth = 2;
  [[[476, 318], [450, 360], [420, 420]], [[450, 360], [440, 460]], [[524, 318], [552, 360], [584, 420]], [[552, 360], [566, 460]]].forEach(p => { smooth(c, p); c.stroke(); });
  // liver, stomach, intestines, kidneys
  smooth(c, [[384, 528], [470, 516], [560, 524], [566, 548], [520, 576], [450, 598], [398, 592], [384, 528]]); c.fillStyle = '#9b3b2c'; c.fill(); c.strokeStyle = '#5e1d14'; c.stroke();
  smooth(c, [[548, 548], [598, 530], [618, 566], [596, 604], [556, 600], [548, 548]]); c.fillStyle = '#e9b29b'; c.fill(); c.strokeStyle = '#a46a55'; c.stroke();
  c.fillStyle = '#f0c2b0'; c.strokeStyle = '#b98270'; c.lineWidth = 2;
  for (let k = 0; k < 14; k++) { const x = 432 + (k % 5) * 34 + (Math.floor(k / 5) % 2) * 16, y = 640 + Math.floor(k / 5) * 34; c.beginPath(); c.ellipse(x, y, 22, 15, (k * 0.7) % 3, 0, 7); c.fill(); c.stroke(); }
  [[446, 640, 0.3], [580, 648, -0.3]].forEach(([x, y, r]) => { c.beginPath(); c.ellipse(x, y, 20, 34, r, 0, 7); c.fillStyle = '#b5523e'; c.fill(); c.strokeStyle = '#6a2416'; c.lineWidth = 2.5; c.stroke(); });
}

function heart(c) {
  c.save(); c.translate(512, 430); c.rotate(-0.5);
  c.beginPath(); c.moveTo(0, -46); c.bezierCurveTo(44, -60, 60, -10, 34, 30); c.bezierCurveTo(18, 52, 6, 60, 0, 64); c.bezierCurveTo(-30, 40, -58, 10, -50, -20); c.bezierCurveTo(-44, -50, -16, -56, 0, -46); c.closePath();
  c.fillStyle = '#b8262e'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#5f0d12'; c.stroke();
  c.strokeStyle = 'rgba(255,220,200,0.6)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-8, -40); c.bezierCurveTo(-4, 0, 6, 30, 2, 58); c.stroke();
  c.restore();
}

function vessels(c) {
  // ---- veins first (they sit behind) ----
  vessel(c, [[486, 750], [486, 650], [484, 560], [481, 440]], VEIN, VEIN_D, 16);                         // inferior vena cava
  vessel(c, [[472, 300], [476, 360], [481, 432]], VEIN, VEIN_D, 15);                                     // superior vena cava
  vessel(c, [[474, 190], [470, 250], [472, 300]], VEIN, VEIN_D, 10); vessel(c, [[526, 196], [530, 252], [500, 290], [472, 300]], VEIN, VEIN_D, 9);   // jugulars
  vessel(c, [[472, 300], [580, 304], [640, 330], [676, 470], [700, 640], [728, 800], [748, 870]], VEIN, VEIN_D, 9);   // left arm veins
  vessel(c, [[472, 300], [420, 304], [360, 330], [322, 470], [300, 640], [272, 800], [252, 870]], VEIN, VEIN_D, 9);   // right arm veins
  vessel(c, [[486, 746], [520, 800], [542, 900], [552, 1100], [550, 1380], [560, 1440]], VEIN, VEIN_D, 11);           // left leg veins
  vessel(c, [[486, 746], [462, 800], [448, 900], [442, 1100], [446, 1380], [436, 1440]], VEIN, VEIN_D, 11);           // right leg veins
  vessel(c, [[486, 652], [516, 656], [548, 660], [574, 660]], VEIN, VEIN_D, 8); vessel(c, [[486, 650], [462, 646], [446, 640]], VEIN, VEIN_D, 8);   // renal veins
  vessel(c, [[446, 545], [484, 572]], VEIN, VEIN_D, 9);                                                  // hepatic vein
  vessel(c, [[496, 712], [478, 680], [462, 630], [440, 580]], '#6b4fc6', '#3a2a7a', 10);                  // hepatic portal vein (purple)
  vessel(c, [[486, 434], [472, 386], [440, 392], [404, 412]], VEIN, VEIN_D, 12); vessel(c, [[505, 398], [548, 384], [590, 404]], VEIN, VEIN_D, 10);   // pulmonary arteries (blue)
  // ---- arteries ----
  vessel(c, [[398, 448], [450, 428], [522, 410]], ART, ART_D, 10); vessel(c, [[602, 448], [560, 430], [530, 412]], ART, ART_D, 10);   // pulmonary veins (red)
  vessel(c, [[519, 400], [514, 350], [530, 330], [552, 346], [546, 400], [534, 480], [522, 560], [516, 680], [508, 742]], ART, ART_D, 17);   // aorta
  vessel(c, [[522, 336], [519, 250], [512, 200], [504, 150]], ART, ART_D, 10); vessel(c, [[508, 336], [482, 300], [484, 250], [490, 196]], ART, ART_D, 10);   // carotids
  vessel(c, [[548, 336], [610, 306], [652, 330], [690, 470], [718, 640], [744, 800], [760, 870]], ART, ART_D, 9);    // left subclavian -> brachial -> radial
  vessel(c, [[508, 336], [440, 310], [348, 330], [310, 470], [282, 640], [256, 800], [240, 870]], ART, ART_D, 9);    // right subclavian (via brachiocephalic)
  vessel(c, [[508, 742], [538, 790], [558, 900], [566, 1100], [563, 1380], [584, 1442]], ART, ART_D, 11);            // left iliac -> femoral -> tibial
  vessel(c, [[508, 742], [470, 790], [452, 900], [436, 1100], [438, 1380], [418, 1442]], ART, ART_D, 11);            // right leg arteries
  vessel(c, [[524, 620], [550, 636], [578, 648]], ART, ART_D, 8); vessel(c, [[520, 624], [484, 632], [452, 638]], ART, ART_D, 7);   // renal arteries
  vessel(c, [[522, 600], [514, 640], [508, 690], [496, 712]], ART, ART_D, 8);                              // gut artery (superior mesenteric)
}

const LABELS = [
  // [text, labelX, labelY, pointX, pointY]: left column is right-aligned at x 215, right column left-aligned at x 785
  ['Brain', 215, 110, 452, 118], ['Jugular vein', 215, 240, 471, 248], ['Carotid artery', 785, 240, 520, 250],
  ['Lungs', 215, 380, 392, 400], ['Heart', 785, 450, 548, 440], ['Aorta', 785, 360, 552, 350], ['Vena cava', 215, 470, 482, 470],
  ['Liver', 215, 560, 410, 560], ['Gut', 215, 680, 440, 690], ['Kidney', 785, 650, 598, 648],
  ['Arm and hand', 785, 900, 760, 872], ['Marrow (hip)', 215, 760, 406, 770],
  ['Femoral artery', 785, 1000, 563, 1000], ['Femoral vein', 215, 1000, 444, 1000], ['Toes', 785, 1440, 588, 1442]
];
function labels(c, hot) {
  c.font = `700 30px ${FONT}`; c.textBaseline = 'middle';
  LABELS.forEach(([t, lx, ly, px, py]) => {
    const right = lx > 500, isHot = hot && hot.includes(t);
    c.strokeStyle = isHot ? '#b07800' : 'rgba(40,50,70,0.55)'; c.lineWidth = isHot ? 3 : 2;
    c.beginPath(); c.moveTo(lx + (right ? -8 : 8), ly); c.lineTo(px, py); c.stroke();
    c.fillStyle = isHot ? '#b07800' : '#26324a'; c.beginPath(); c.arc(px, py, 4, 0, 7); c.fill();
    c.textAlign = right ? 'left' : 'right'; c.fillStyle = isHot ? '#7a4f00' : '#16213a';
    c.font = `${isHot ? 800 : 700} ${isHot ? 30 : 28}px ${FONT}`; c.fillText(t, lx, ly);
  });
}
const HOT = { marrow: ['Marrow (hip)'], ivcLow: ['Vena cava'], ivcMid: ['Vena cava'], ivcHigh: ['Vena cava'], svc: ['Vena cava'], rheart: ['Heart'], lung: ['Lungs'], lheart: ['Heart', 'Aorta'],
  brain: ['Brain', 'Carotid artery', 'Jugular vein'], arm: ['Arm and hand'], aortaD: ['Aorta'], liver: ['Gut', 'Liver'], kidney: ['Kidney'], leg: ['Femoral artery', 'Femoral vein', 'Toes'] };

function routeLine(c, id, style) {
  const P = MAP_ROUTE[id]; if (!P) return;
  smooth(c, P); c.lineCap = 'round'; c.lineJoin = 'round';
  if (style === 'now') { c.strokeStyle = 'rgba(255,200,0,0.45)'; c.lineWidth = 22; c.stroke(); c.strokeStyle = '#ffd000'; c.lineWidth = 7; c.stroke(); }
  else { c.setLineDash([16, 12]); c.strokeStyle = '#e0a800'; c.lineWidth = 6; c.stroke(); c.setLineDash([]); }
}

export function drawBodyMap(ctx, W, H, sel) {
  const c = ctx; c.save();
  // card
  c.fillStyle = 'rgba(252,250,246,0.97)'; c.strokeStyle = '#d6204a'; c.lineWidth = 8;
  c.beginPath(); c.roundRect ? c.roundRect(4, 4, W - 8, H - 8, 22) : c.rect(4, 4, W - 8, H - 8); c.fill(); c.stroke();
  c.scale(W / 1000, H / 1500);
  c.fillStyle = '#16213a'; c.font = `800 40px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText('Your route', 30, 58);
  c.font = `600 24px ${FONT}`; c.fillStyle = '#4a5670'; c.fillText('Front view. Your left is on the right.', 30, 90);
  figure(c); organs(c); vessels(c); heart(c);
  // where you are now, and the branch you picked next
  if (sel) {
    routeLine(c, sel.seg, 'now');
    if (sel.next && sel.next !== sel.seg) routeLine(c, sel.next, 'next');
    Object.values(sel.chosen || {}).forEach(id => { if (id !== sel.next) routeLine(c, id, 'next'); });
  }
  labels(c, sel ? (HOT[sel.seg] || []).concat(HOT[sel.next] || []) : []);
  // legend
  const lg = [[ART, 'Artery: oxygen-rich blood'], [VEIN, 'Vein: oxygen-poor blood'], ['#ffd000', 'Your path now'], ['#e0a800', 'Next part of your path']];
  c.font = `600 26px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
  lg.forEach(([col, t], k) => { const y = 1290 + k * 44; c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 2; c.beginPath(); c.roundRect ? c.roundRect(30, y - 10, 44, 20, 6) : c.rect(30, y - 10, 44, 20); c.fill(); c.stroke(); c.fillStyle = '#16213a'; c.fillText(t, 86, y); });
  c.restore();
}
