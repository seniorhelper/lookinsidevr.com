// LookInsideVR game layer (engine v3): Explore / Mission modes, gaze-to-find targets, stop quizzes, score, badge.
// Contract: WORLD-API.md "Game layer". The ride state machine stays in app.js; this module owns the game data and its panels.
// Everything here is calm by design: rings ease in and out, nothing flashes, no canvas is redrawn per frame.

const KEY = 'liv-game';
const DWELL = 0.8;            // seconds of steady gaze to "find" a target
const RINGS = 5;              // soft rings shown at once (nearest unfound targets)
const AIM = 0.045;            // aim assist: a target is never smaller than about 2.6 degrees
const PTS = { find: 10, quiz: 20, visit: 5, mission: 50 };

export function createGame(E) {
  const { THREE, WORLD, stops, camera, scene, uiAnchor, hud, canvasPanel, Button, layoutRow, rr, wrapText, FONT, ACC, UIK } = E;
  const targets = [];
  let mode = 'explore', missions = [], run = null, finalized = false;
  const blank = () => ({ score: 0, found: {}, foundN: 0, quizRight: 0, quizSeen: {}, visited: {}, visitN: 0, done: {}, lapShown: false, badgeShown: false, started: false });
  run = blank();

  /* ---------- saved progress (this browser only) ---------- */
  let store = { v: 1, worlds: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.worlds) store = s; } catch (e) {}
  const rec = () => (store.worlds[WORLD.id] = store.worlds[WORLD.id] || { best: 0, badge: false, runs: 0 });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

  /* ---------- targets ---------- */
  function target(obj, o = {}) {
    if (!obj) return null;
    const t = { obj, isObj: !!obj.isObject3D, pos: new THREE.Vector3(), tag: String(o.tag || 'thing'), label: String(o.label || o.tag || 'Look!'), fact: String(o.fact || ''),
      radius: Math.max(0.02, +o.radius || 0.4), range: Math.max(1, +o.range || 30), onFind: typeof o.onFind === 'function' ? o.onFind : null, found: false, cool: 0, i: targets.length };
    if (!t.isObj) t.pos.set(obj.x || 0, obj.y || 0, obj.z || 0);
    targets.push(t); if (finalized) buildMissions();
    return t;
  }
  const shown = o => { while (o) { if (!o.visible) return false; if (o === scene) return true; o = o.parent; } return false; };
  function refresh(t) { if (t.isObj) { const m = t.obj.matrixWorld.elements; t.pos.set(m[12], m[13], m[14]); return shown(t.obj); } return true; }

  /* ---------- missions ---------- */
  const quizStops = () => stops.filter(s => s.quiz && Array.isArray(s.quiz.choices) && s.quiz.choices.length >= 2);
  const tagCount = tag => targets.reduce((n, t) => n + (t.tag === tag ? 1 : 0), 0);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function buildMissions() {
    finalized = true; const out = [], nq = quizStops().length;
    const src = Array.isArray(WORLD.missions) ? WORLD.missions : [];
    src.forEach((m, k) => {
      const kind = m.kind || 'find', id = m.id || kind + k;
      if (kind === 'find') { const n = Math.min(m.count || 1, tagCount(m.tag)); if (n > 0) out.push({ id, kind, tag: m.tag, count: n, title: m.title || `Find ${n}`, short: m.short || cap(String(m.tag)) }); }
      else if (kind === 'quiz') { const n = Math.min(m.count || nq, nq); if (n > 0) out.push({ id, kind, count: n, title: m.title || `Answer ${n} questions`, short: m.short || 'Quiz' }); }
      else if (kind === 'visit') { const n = Math.min(m.count || E.lapStops(), stops.length); out.push({ id, kind, count: n, title: m.title || 'Visit every stop', short: m.short || 'Stops' }); }
    });
    if (!out.length) {   // the world gave no (usable) missions: make sensible ones from what it does have
      if (nq) { const n = Math.min(nq, 4); out.push({ id: 'quiz', kind: 'quiz', count: n, title: n === 1 ? 'Answer the question' : `Answer ${n} questions`, short: 'Quiz' }); }
      const tags = {}; targets.forEach(t => { (tags[t.tag] = tags[t.tag] || { n: 0, label: t.label }).n++; });
      Object.keys(tags).sort((a, b) => tags[b].n - tags[a].n).slice(0, 2).forEach(tag => { const n = Math.min(3, tags[tag].n);
        out.push({ id: 'find-' + tag, kind: 'find', tag, count: n, title: `Find ${n}: ${tags[tag].label}`, short: cap(tag) }); });
      if (!out.length) { const n = Math.max(1, Math.min(E.lapStops(), stops.length)); out.push({ id: 'visit', kind: 'visit', count: n, title: n >= stops.length ? 'Visit every stop' : `Visit ${n} stops`, short: 'Stops' }); }
    }
    missions = out.slice(0, 4); drawScore();
  }
  const have = m => m.kind === 'find' ? (run.found[m.tag] || 0) : m.kind === 'quiz' ? run.quizRight : run.visitN;
  const allDone = () => missions.length > 0 && missions.every(m => run.done[m.id]);
  function check() {
    let fresh = null;
    missions.forEach(m => { if (!run.done[m.id] && have(m) >= m.count) { run.done[m.id] = true; run.score += PTS.mission; fresh = m; } });
    if (fresh) { E.tone(523, 0.22, 0.09, 'triangle'); E.later(() => E.tone(784, 0.3, 0.08, 'triangle'), 170);
      E.toast('Mission complete', fresh.title, 5); const r = rec(); r.best = Math.max(r.best, run.score); if (allDone()) r.badge = true; save(); }
    drawScore();
  }

  /* ---------- score strip: sits just above the glance-down menu, mission mode only ---------- */
  const scoreP = canvasPanel(0.92, 0.07, 1104, 84); scoreP.mesh.position.set(0, 0.095, 0.0); scoreP.mesh.visible = false; hud.add(scoreP.mesh);
  function star(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
  function drawScore() {
    const { ctx: c, cv } = scoreP, W = cv.width, H = cv.height; c.clearRect(0, 0, W, H); c.textBaseline = 'middle'; c.textAlign = 'left';
    // measure first, so the dark pill is only as wide as its text and sits centred above the menu
    const parts = missions.map(m => `${m.short} ${Math.min(have(m), m.count)}/${m.count}`), sc = String(run.score);
    c.font = `800 44px ${FONT}`; const wS = c.measureText(sc).width; c.font = `700 38px ${FONT}`;
    let n = parts.length, w = 0; const widths = parts.map(t => c.measureText(t).width);
    const total = k => 104 + wS + widths.slice(0, k).reduce((a, b) => a + b + 36, 0) + 26;
    while (n > 0 && total(n) > W - 8) n--;
    w = total(n); let x = (W - w) / 2;
    rr(c, x, 3, w, H - 6, 20); c.fillStyle = 'rgba(15,27,46,0.84)'; c.fill();
    c.fillStyle = '#ffd23a'; star(c, x + 44, H / 2, 24); c.fillStyle = '#ffffff'; c.font = `800 44px ${FONT}`; c.fillText(sc, x + 78, H / 2 + 3);
    x += 78 + wS + 36; c.font = `700 38px ${FONT}`;
    for (let k = 0; k < n; k++) { c.fillStyle = run.done[missions[k].id] ? '#8cf0b4' : '#e8eef8'; c.fillText(parts[k], x, H / 2 + 3); x += widths[k] + 36; }
    scoreP.tex.needsUpdate = true;
  }

  /* ---------- soft rings around things still to find (mission mode) ---------- */
  const ringGeo = new THREE.RingGeometry(0.86, 1, 56);
  const rings = []; const cFind = new THREE.Color('#ffe9a8'), cDone = new THREE.Color('#8cf0b4');
  for (let i = 0; i < RINGS; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: cFind.clone(), transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 8; scene.add(m); rings.push({ m, t: null, a: 0, k: 1, done: 0 });
  }
  let ringTick = 0;
  const camP = new THREE.Vector3(), camD = new THREE.Vector3(), camQ = new THREE.Quaternion(), v = new THREE.Vector3();
  function assignRings() {
    for (let k = 0; k < rings.length; k++) { const r = rings[k]; if (r.t && !r.done && (r.t.found || !r.t._near)) r.t = r.a < 0.02 ? null : r.t; }
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i]; if (t.found || !t._near) continue;
      let has = false, free = null; for (let k = 0; k < rings.length; k++) { if (rings[k].t === t) has = true; else if (!rings[k].t && !free) free = rings[k]; }
      if (!has && free) { free.t = t; free.a = 0; free.k = 1; free.done = 0; free.m.material.color.copy(cFind); }
    }
  }

  /* ---------- gaze: called every frame by the engine ---------- */
  let gazeT = null, gazeDwell = 0, calm = 0;   // calm: Explore waits this long after a fact before offering the next one
  const gaze = { hover: false, prog: 0, dist: 2 };
  function fire(t) {
    t.cool = 15; const first = !t.found;
    if (t.onFind) { try { t.onFind(first && mode === 'mission' && run.started); } catch (e) {} }
    if (mode === 'mission' && run.started && !t.found) {
      t.found = true; run.foundN++; run.found[t.tag] = (run.found[t.tag] || 0) + 1; run.score += PTS.find;
      const m = missions.find(q => q.kind === 'find' && q.tag === t.tag);
      E.tone(784, 0.2, 0.08, 'triangle'); E.later(() => E.tone(1047, 0.26, 0.06, 'triangle'), 130);
      for (let k = 0; k < rings.length; k++) if (rings[k].t === t) rings[k].done = 0.001;
      E.factToast(m ? `${t.label}  ·  ${Math.min(run.found[t.tag], m.count)} of ${m.count}` : t.label, t.fact || 'You found it!', 7);
      check();
    } else { E.tone(660, 0.16, 0.05, 'triangle'); E.factToast(t.label, t.fact || '', 7); }
    E.speak(t.label + '. ' + t.fact);
  }
  // canPick: the ride is in a state where looking at the world may select things, and no button is under the gaze
  function update(dt, time, canPick, origin, dir) {
    camP.copy(origin); camD.copy(dir); camera.getWorldQuaternion(camQ);
    let best = null, bestK = 1, bestD = 0;
    const live = mode === 'mission' && run.started;
    // Explore stays calm: a looked-at thing never replaces a toast that is still up, and facts come at most one every few seconds
    if (!live && E.toastBusy && E.toastBusy()) calm = Math.max(calm, 3); else if (calm > 0) calm -= dt;   // 3 s of quiet after any toast closes
    const quiet = !live && calm > 0;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i]; if (t.cool > 0) t.cool -= dt;
      const vis = refresh(t); v.subVectors(t.pos, camP); const d2 = v.lengthSq(); t._near = vis && d2 < t.range * t.range;
      if (!t._near || !canPick || quiet || t.cool > 0) continue;
      const along = v.dot(camD); if (along <= 0.05) continue;
      const r = Math.max(t.radius, along * AIM), k = (d2 - along * along) / (r * r);
      if (k < bestK) { bestK = k; best = t; bestD = along; }
    }
    if (best !== gazeT) { gazeT = best; gazeDwell = 0; }
    if (gazeT) { gazeDwell += dt; if (gazeDwell >= DWELL) { const t = gazeT; gazeT = null; gazeDwell = 0; fire(t); } }
    gaze.hover = !!gazeT; gaze.prog = gazeT ? Math.min(1, gazeDwell / DWELL) : 0; gaze.dist = gazeT ? bestD : 2;
    // rings: nearest unfound targets get a slow, soft ring; found ones bloom gently and fade
    ringTick -= dt; if (ringTick < 0) { ringTick = 0.25; if (live) assignRings(); }
    for (let k = 0; k < rings.length; k++) {
      const r = rings[k], t = r.t; if (!t) { if (r.m.visible) r.m.visible = false; continue; }
      let want = live && t._near && !t.found ? 0.42 + 0.06 * Math.sin(time * 1.6 + k) : 0, wantK = 1;
      if (t === gazeT) { want = 0.75; wantK = 1.1; }
      if (r.done > 0) { r.done += dt; const q = Math.min(1, r.done / 0.9); want = 0.7 * (1 - q); wantK = 1 + 0.5 * q; r.m.material.color.lerpColors(cFind, cDone, Math.min(1, q * 2)); if (q >= 1) { r.t = null; r.done = 0; r.a = 0; r.m.visible = false; continue; } }
      else if (!live) want = 0;
      r.a += (want - r.a) * Math.min(1, dt * (r.done > 0 ? 12 : 2.5)); r.k += (wantK - r.k) * Math.min(1, dt * 5);
      v.subVectors(t.pos, camP); const s = Math.max(t.radius * 1.3, v.length() * 0.03) * r.k;
      r.m.position.copy(t.pos); r.m.quaternion.copy(camQ); r.m.scale.set(s, s, s); r.m.material.opacity = r.a; r.m.visible = r.a > 0.01;
    }
    return gaze;
  }

  /* ---------- quiz panel ---------- */
  const quizGroup = new THREE.Group(); quizGroup.visible = false; uiAnchor.add(quizGroup);
  const quizP = canvasPanel(1.7, 0.6, 1360, 480); quizP.mesh.position.set(0, 0.36, -2.05); quizGroup.add(quizP.mesh);
  class AnswerButton extends Button {   // big button, text wraps to two lines
    constructor(k) { super('', 0.54, 0.26, () => answer(k)); this.mark = ''; }
    set(label, mark, sel) { this.label = label; this.mark = mark; this.selected = sel; this.draw(); }
    draw() {
      const { ctx: c, cv } = this.p, W = cv.width / UIK, H = cv.height / UIK; c.setTransform(UIK, 0, 0, UIK, 0, 0); c.clearRect(0, 0, W, H); rr(c, 5, 5, W - 10, H - 10, 16);
      c.fillStyle = this.selected ? ACC : (this.hover ? '#ffffff' : 'rgba(255,255,255,0.93)'); c.fill();
      c.lineWidth = this.hover ? 8 : 5; c.strokeStyle = this.hover ? ACC : 'rgba(20,30,50,0.3)'; c.stroke();
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = this.selected ? '#ffffff' : '#0f1b2e';
      const txt = this.label || '', maxW = W - 26, words = txt.split(' '); let fs = Math.round(H * 0.3);
      const fits = () => { c.font = `800 ${fs}px ${FONT}`; return words.every(w => c.measureText(w).width <= maxW) && c.measureText(txt).width <= maxW * (words.length > 1 ? 1.8 : 1); };
      while (!fits() && fs > 11) fs--;
      const two = c.measureText(txt).width > maxW, mid = H * (this.mark ? 0.42 : 0.5);
      wrapText(c, txt, W / 2, mid + fs * 0.35 - (two ? fs * 0.56 : 0), maxW, fs * 1.12, 2);
      if (this.mark) { c.font = `700 ${Math.round(H * 0.17)}px ${FONT}`; c.fillText(this.mark, W / 2, H * 0.88); }
      this.p.tex.needsUpdate = true;
    }
  }
  const ansBtns = [0, 1, 2, 3].map(k => new AnswerButton(k));
  const quizRow = new THREE.Group(), quizRow2 = new THREE.Group(); quizGroup.add(quizRow, quizRow2);
  const btnSkip = new Button('Skip question', 0.42, 0.11, () => { if (quizI >= 0 && !quizAnswered) { run.quizSeen[quizI] = true; E.resume(); } });
  const btnQuizGo = new Button('Continue ride', 0.46, 0.12, () => E.resume());
  let quizI = -1, quizAnswered = false, quizT = 0;
  function drawQuiz(result) {
    const s = stops[quizI], q = s.quiz, { ctx: c, cv } = quizP, W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H); rr(c, 6, 6, W - 12, H - 12, 18); c.fillStyle = 'rgba(250,252,255,0.96)'; c.fill(); c.lineWidth = 8; c.strokeStyle = ACC; c.stroke(); c.fillStyle = ACC; c.fillRect(6, 6, W - 12, 16);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = ACC; c.font = `800 32px ${FONT}`; c.fillText(('Mission question · ' + s.title).toUpperCase().slice(0, 60), 60, 88);
    c.fillStyle = '#0f1b2e'; c.font = `800 56px ${FONT}`; const y = wrapText(c, q.q, 60, 162, W - 120, 64, 3);
    if (result) { const y0 = Math.max(y + 34, H - 176); c.fillStyle = result.right ? '#12733a' : '#8a4b00'; c.font = `800 46px ${FONT}`; c.fillText(result.right ? 'Correct!  +' + PTS.quiz : 'Not quite. The answer is: ' + q.choices[q.answer], 60, y0);
      c.fillStyle = '#1d2b44'; c.font = `500 40px ${FONT}`; wrapText(c, q.why || '', 60, y0 + 56, W - 120, 48, 2); }
    else { c.fillStyle = '#5a3fa8'; c.font = `italic 600 34px ${FONT}`; c.fillText('Look at an answer for a moment to choose it.', 60, H - 54); }
    quizP.tex.needsUpdate = true;
  }
  function wantsQuiz(i) { const s = stops[i]; return mode === 'mission' && run.started && !!s && quizStops().includes(s) && !run.quizSeen[i]; }
  function openQuiz(i) {
    quizI = i; quizAnswered = false; quizT = 0; const q = stops[i].quiz, n = Math.min(4, q.choices.length);
    const row = []; for (let k = 0; k < n; k++) { ansBtns[k].set(String(q.choices[k]), '', false); row.push(ansBtns[k]); }
    ansBtns.forEach(b => { if (!row.includes(b)) b.mesh.removeFromParent(); });
    layoutRow(quizRow, row, -0.13, -2.0, 0.05); layoutRow(quizRow2, [btnSkip], -0.36, -2.0); drawQuiz(null);
    E.speak(q.q + ' ' + q.choices.slice(0, n).join(', or '));
  }
  function answer(k) {
    if (quizI < 0 || quizAnswered) return; const q = stops[quizI].quiz, right = k === q.answer;
    quizAnswered = true; quizT = 14; if (right) run.quizSeen[quizI] = true;   // a missed question is asked again on the next visit
    if (right) { run.quizRight++; run.score += PTS.quiz; E.tone(659, 0.18, 0.09, 'triangle'); E.later(() => E.tone(988, 0.26, 0.07, 'triangle'), 140); }
    else E.tone(330, 0.3, 0.07, 'sine');
    ansBtns.forEach((b, j) => { if (b.mesh.parent) b.set(String(q.choices[j]), j === q.answer ? 'Right answer' : (j === k ? 'Your pick' : ''), j === q.answer); });
    layoutRow(quizRow2, [btnQuizGo], -0.36, -2.0); drawQuiz({ right });
    E.speak((right ? 'Correct. ' : 'Not quite. ') + (q.why || '')); check();
  }
  // after an answer the ride moves on by itself, so nobody is left waiting on a panel
  function quizTick(dt) { if (quizAnswered && quizT > 0) { quizT -= dt; if (quizT <= 0) E.resume(); } }

  /* ---------- end-of-lap / badge panel ---------- */
  const endGroup = new THREE.Group(); endGroup.visible = false; uiAnchor.add(endGroup);
  const endP = canvasPanel(1.7, 0.98, 1360, 784); endP.mesh.position.set(0, 0.12, -2.05); endGroup.add(endP.mesh);
  const endRow = new THREE.Group(); endGroup.add(endRow);
  const btnKeep = new Button('Keep riding', 0.44, 0.12, () => E.resume());
  const btnAgain = new Button('Play again', 0.42, 0.12, () => { begin(); E.resume(); });
  let endT = 0;
  function wantsEnd() { return mode === 'mission' && run.started && ((allDone() && !run.badgeShown) || (E.lapDone() && !run.lapShown && !run.badgeShown)); }
  function openEnd() {
    const won = allDone(), r = rec(), b = WORLD.badge || { title: (WORLD.short || WORLD.name) + ' Explorer', line: 'You finished every mission in ' + WORLD.name + '.' };
    run.lapShown = true; if (won) { run.badgeShown = true; r.badge = true; } r.best = Math.max(r.best, run.score); r.runs = (r.runs || 0) + 1; save(); endT = 45;
    const { ctx: c, cv } = endP, W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H); rr(c, 6, 6, W - 12, H - 12, 18); c.fillStyle = 'rgba(250,252,255,0.96)'; c.fill(); c.lineWidth = 8; c.strokeStyle = ACC; c.stroke(); c.fillStyle = ACC; c.fillRect(6, 6, W - 12, 16);
    // medal (drawn, no image files): ribbon, disc, star
    const mx = 230, my = 330; c.fillStyle = won ? ACC : '#9aa6ba'; c.beginPath(); c.moveTo(mx - 78, my + 60); c.lineTo(mx - 118, my + 300); c.lineTo(mx - 40, my + 250); c.lineTo(mx, my + 300); c.lineTo(mx + 40, my + 250); c.lineTo(mx + 118, my + 300); c.lineTo(mx + 78, my + 60); c.closePath(); c.fill();
    c.fillStyle = won ? '#f2b400' : '#c3ccda'; c.beginPath(); c.arc(mx, my, 150, 0, 7); c.fill(); c.fillStyle = won ? '#ffd23a' : '#dde3ee'; c.beginPath(); c.arc(mx, my, 122, 0, 7); c.fill();
    c.fillStyle = won ? '#ffffff' : '#f4f6fa'; star(c, mx, my + 4, 88);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const x = 440;
    c.fillStyle = ACC; c.font = `800 34px ${FONT}`; c.fillText(won ? 'BADGE EARNED' : 'LAP COMPLETE', x, 100);
    c.fillStyle = '#0f1b2e'; c.font = `800 60px ${FONT}`; let y = wrapText(c, won ? b.title : 'Nice riding!', x, 172, W - x - 60, 66, 2);
    c.fillStyle = '#1d2b44'; c.font = `500 38px ${FONT}`; y = wrapText(c, won ? b.line : 'Finish every mission to earn the badge. Keep riding to find the rest.', x, y + 14, W - x - 60, 48, 3);
    y += 26; c.font = `700 38px ${FONT}`;
    missions.forEach(m => { const ok = !!run.done[m.id]; c.fillStyle = ok ? '#12733a' : '#6b7890'; c.lineWidth = 6; c.strokeStyle = c.fillStyle; rr(c, x, y - 32, 36, 36, 8); ok ? c.fill() : c.stroke();
      if (ok) { c.strokeStyle = '#ffffff'; c.beginPath(); c.moveTo(x + 8, y - 14); c.lineTo(x + 16, y - 5); c.lineTo(x + 29, y - 24); c.stroke(); }
      c.fillStyle = '#1d2b44'; c.fillText(`${m.title}  (${Math.min(have(m), m.count)}/${m.count})`.slice(0, 44), x + 54, y); y += 54; });
    if (E.nextRide) { c.textAlign = 'center'; c.fillStyle = '#33415c'; c.font = `700 30px ${FONT}`; c.fillText('Next ride idea:', mx, H - 96); c.fillStyle = '#0f1b2e'; c.font = `800 34px ${FONT}`; c.fillText(E.nextRide.slice(0, 22), mx, H - 54); c.textAlign = 'left'; }
    c.fillStyle = '#5a3fa8'; c.font = `800 44px ${FONT}`; c.fillText(`Score ${run.score}`, x, H - 60); c.fillStyle = '#6b7890'; c.font = `700 34px ${FONT}`; c.textAlign = 'right'; c.fillText(`Best ${r.best}`, W - 60, H - 60);
    endP.tex.needsUpdate = true; layoutRow(endRow, [btnKeep, btnAgain], -0.55, -2.0, 0.05);
    if (won) { E.tone(523, 0.2, 0.09, 'triangle'); E.later(() => E.tone(659, 0.2, 0.09, 'triangle'), 160); E.later(() => E.tone(784, 0.4, 0.09, 'triangle'), 320); }
    E.speak(won ? 'Badge earned. ' + b.title + '. ' + b.line : 'Lap complete. Your score is ' + run.score);
  }
  function endTick(dt) { if (endT > 0) { endT -= dt; if (endT <= 0) E.resume(); } }

  /* ---------- run control ---------- */
  function begin() { run = blank(); run.started = true; targets.forEach(t => { t.found = false; t.cool = 0; }); scoreP.mesh.visible = mode === 'mission'; drawScore(); }
  function setMode(m) { m = m === 'mission' ? 'mission' : 'explore'; if (m === mode) return; mode = m; scoreP.mesh.visible = mode === 'mission' && run.started; if (run.started) begin(); }
  function visit(i) { if (!run.started || run.visited[i]) return; run.visited[i] = true; run.visitN++; if (mode === 'mission') { run.score += PTS.visit; check(); } }

  return {
    target, update, visit, begin, setMode, buildMissions, wantsQuiz, openQuiz, quizTick, wantsEnd, openEnd, endTick, quizGroup, endGroup, targets,
    get mode() { return mode; }, get missions() { return missions; }, get score() { return run.score; }, get started() { return run.started; },
    saved: () => ({ ...rec() }),
    api: { target, get mode() { return mode; }, get score() { return run.score; } },   // what worlds see as ctx.game
    snapshot: () => ({ mode, score: run.score, started: run.started, missions: missions.map(m => ({ id: m.id, kind: m.kind, title: m.title, have: Math.min(have(m), m.count), count: m.count, done: !!run.done[m.id] })),
      targets: targets.map(t => ({ tag: t.tag, label: t.label, found: t.found, near: !!t._near })), foundN: run.foundN, visitN: run.visitN, quizRight: run.quizRight, quizI, quizAnswered, allDone: allDone(),
      rings: rings.filter(r => r.m.visible).length, ringA: rings.map(r => +r.a.toFixed(3)), gaze: gaze.hover, saved: { ...rec() } })
  };
}
