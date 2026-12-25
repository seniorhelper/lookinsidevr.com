// Homepage behavior. Everything works without it: the dive is then a still picture and every card is a plain link.
const calm = matchMedia('(prefers-reduced-motion: reduce)'), net = navigator.connection || {}, thrifty = !!net.saveData || /2g/.test(net.effectiveType || '');
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---- hero ---- */
const hero = document.getElementById('dive'), box = document.getElementById('dive-live'), btn = document.getElementById('dive-pause'), now = document.getElementById('dive-now');
// where each place starts in the film, in seconds (written by work/home/encode.sh). 0 garden, 1 reef, 2 cave
const LEGS = JSON.parse(hero.dataset.legs), PLACES = [['the garden ride', '/inside-a-garden/'], ['the ocean reef ride', '/inside-the-ocean/'], ['the crystal cave ride', '/inside-a-crystal-cave/']];
let dive = null, seen = true, held = false;
const sync = () => { if (!dive) return; if (seen && !document.hidden && !held && !calm.matches) dive.start(); else dive.stop(); };
const label = () => { btn.textContent = held ? 'Play' : 'Pause'; btn.setAttribute('aria-label', held ? 'Play the background film' : 'Pause the background film'); };
async function wake() {
  if (dive || calm.matches || thrifty || !window.WebGLRenderingContext) return;
  try { const { startDive } = await import('./dive.js?v=7.5');
    dive = startDive(box, { legs: LEGS, onPlace(k) { const a = now.querySelector('a'); a.textContent = PLACES[k][0]; a.href = PLACES[k][1]; }, onFail() { dive = null; btn.hidden = true; } });
    btn.hidden = false; label(); sync(); } catch { box.replaceChildren(); btn.hidden = true; }
}
btn.addEventListener('click', () => { held = !held; label(); sync(); });
new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; sync(); }, { threshold: 0.02 }).observe(hero);
document.addEventListener('visibilitychange', sync); calm.addEventListener('change', () => { sync(); if (calm.matches) { box.replaceChildren(); btn.hidden = true; dive = null; } else wake(); });
const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 2500 }) : f => setTimeout(f, 700);
if (document.readyState === 'complete') idle(wake); else addEventListener('load', () => idle(wake), { once: true });

/* ---- ride cards: the picture comes alive when you touch it, point at it or scroll to it ---- */
const cards = [...document.querySelectorAll('.dcard')], inView = new Set(); let pointed = null, loops = new Set();
const id = c => c.dataset.ride;
function clip(c) { let v = c.querySelector('video'); if (v || !loops.has(id(c))) return v;
  v = document.createElement('video'); v.muted = v.defaultMuted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'none'; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
  for (const [ext, type] of [['webm', 'video/webm; codecs="vp9"'], ['mp4', 'video/mp4']]) { const s = document.createElement('source'); s.src = `/assets/home/cards/${id(c)}.${ext}`; s.type = type; v.append(s); }
  v.addEventListener('playing', () => c.classList.add('live'), { once: true }); v.lastElementChild.addEventListener('error', () => { loops.delete(id(c)); v.remove(); });
  c.querySelector('.dpic').append(v); return v; }
function pick() { // the card you point at always moves; besides that at most two (one on a phone) of those in the middle of the screen
  const mid = innerHeight / 2, near = [...inView].filter(c => loops.has(id(c))).sort((a, b) => dist(a) - dist(b)), on = new Set(near.slice(0, canHover ? 2 : 1)); if (pointed) on.add(pointed);
  function dist(c) { const r = c.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - mid); }
  for (const c of cards) { if (on.has(c) && !calm.matches && !thrifty && !document.hidden) { const v = clip(c); if (v && v.paused) v.play().catch(() => {}); } else { const v = c.querySelector('video'); if (v && !v.paused) v.pause(); } } }
let q = 0; const later = () => { if (!q) q = setTimeout(() => { q = 0; pick(); }, 120); };
fetch('/assets/home/cards/cards.json?v=7.5').then(r => r.ok ? r.json() : { loops: [] }).then(j => { loops = new Set(j.loops); later(); }).catch(() => {});
const io = new IntersectionObserver(es => { for (const e of es) e.intersectionRatio >= 0.6 ? inView.add(e.target) : inView.delete(e.target); later(); }, { threshold: [0, 0.6] });
for (const c of cards) { io.observe(c);
  c.addEventListener('pointerenter', () => { pointed = c; pick(); }); c.addEventListener('pointerleave', () => { if (pointed === c) pointed = null; c.style.removeProperty('--lx'); c.style.removeProperty('--ly'); later(); });
  c.addEventListener('focusin', () => { pointed = c; pick(); }); c.addEventListener('focusout', () => { pointed = null; later(); });
  if (canHover) c.addEventListener('pointermove', e => { if (calm.matches) return; const r = c.getBoundingClientRect(); c.style.setProperty('--lx', (((e.clientX - r.left) / r.width - 0.5) * -2).toFixed(3)); c.style.setProperty('--ly', (((e.clientY - r.top) / r.height - 0.5) * -2).toFixed(3)); }); }
addEventListener('scroll', later, { passive: true }); document.addEventListener('visibilitychange', later);

/* ---- three ways to ride: the pictures in the devices look around as you scroll ---- */
const ways = document.getElementById('how');
if (ways && !calm.matches) { let on = false, f = 0; const turn = () => { f = 0; const r = ways.getBoundingClientRect(); ways.style.setProperty('--turn', Math.max(0, Math.min(1, 1 - (r.top + r.height * 0.5) / innerHeight)).toFixed(3)); };
  new IntersectionObserver(e => { on = e[0].isIntersecting; }).observe(ways); addEventListener('scroll', () => { if (on && !f) f = requestAnimationFrame(turn); }, { passive: true }); }

/* links into a folded part of the page open it */
const open = () => { const t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t && t.tagName === 'DETAILS') { t.open = true; t.scrollIntoView(); } };
addEventListener('hashchange', open); open();
