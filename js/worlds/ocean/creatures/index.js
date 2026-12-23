// Every animal on the reef, built in code (no downloaded models or photos). Contract: briefs OCEAN-CONTRACT.md.
//   buildCreatures(ctx, env) -> { update(dt, t, u, riderVel, state), cullables, actors, targets }
// Each animal family lives in its own file and is loaded and built inside its own try/catch, so one broken animal
// never stops the ride (it is logged once and the rest of the reef still swims). No lights, fog or background here.
import * as THREE from 'three';

const MODS = [
  ['reeffish', './reeffish.js'], ['clownfish', './clownfish.js'], ['turtle', './turtle.js'], ['parrotfish', './parrotfish.js'],
  ['octopus', './octopus.js'], ['shark', './shark.js'], ['manta', './manta.js'], ['moray', './moray.js'], ['jacks', './jacks.js'],
  ['whaleshark', './whaleshark.js'], ['stingray', './stingray.js'], ['gardeneels', './gardeneels.js'], ['jellies', './jellies.js']
];
const STOP_ORDER = ['descent', 'crest', 'anemone', 'cleaning', 'parrotfish', 'octopus', 'wall', 'blue', 'sand', 'ascent'];

export async function buildCreatures(ctx, env) {
  const T0 = performance.now();
  const A = env.ANCHORS || {}, W = env.WATER || { surfaceY: 0 };
  const K = {
    THREE, ctx, env, A, W,
    uTime: (env.uniforms && env.uniforms.uTime) || { value: 0 },
    caustics: env.causticsTex || null, cauK: { value: 0.55 },
    quality: env.quality ?? (typeof ctx.quality === 'number' ? ctx.quality : 1),
    rider: ctx.rig ? ctx.rig.position : new THREE.Vector3(), onQ: [], log: [],
    pointScale: () => ctx.pointScale || 800
  };
  // the seabed, if the environment's layout helper is there; otherwise each anchor's seabedY
  let floorY = null; try { const m = await import('../path.js'); if (typeof m.floorY === 'function') floorY = m.floorY; } catch (e) { /* fall back */ }
  K.floor = (x, z, name) => { if (floorY) { try { return floorY(x, z); } catch (e) { /* fall through */ } } const a = A[name]; return a && a.seabedY != null ? a.seabedY : -10; };
  // where the rider sits at each stop, and which way the ride faces there (flat)
  const f = ctx.mkF ? ctx.mkF() : null;
  K.stop = name => {
    const a = A[name] || { pos: [0, -5, 0] }, i = STOP_ORDER.indexOf(name);
    const out = { name, a, pos: new THREE.Vector3().fromArray(a.pos), eye: new THREE.Vector3().fromArray(a.eye || a.pos), fwd: new THREE.Vector3(1, 0, 0), right: new THREE.Vector3(), seabedY: a.seabedY ?? -10, r: a.r ?? 6 };
    try {
      if (a.fwd) out.fwd.set(a.fwd[0], 0, a.fwd[2]);
      else { const st = ctx.stops && ctx.stops[i]; if (f && st && typeof st.u === 'number' && ctx.frameAt) { ctx.frameAt(st.u, f); const T = f.T || f.tangent; if (T) out.fwd.set(T.x, 0, T.z); } }
    } catch (e) { /* keep defaults */ }
    if (out.fwd.lengthSq() < 1e-6) out.fwd.set(1, 0, 0); out.fwd.normalize(); out.right.set(-out.fwd.z, 0, out.fwd.x);
    return out;
  };
  // a point relative to a stop: ahead (m), right (m), and height above the seabed there (m)
  K.at = (st, ahead, right, aboveFloor, out = new THREE.Vector3()) => { out.copy(st.pos).addScaledVector(st.fwd, ahead).addScaledVector(st.right, right); out.y = K.floor(out.x, out.z, st.name) + aboveFloor; return out; };
  K.near = (p, r) => { const d = K.rider; return (d.x - p.x) ** 2 + (d.y - p.y) ** 2 + (d.z - p.z) ** 2 < r * r; };

  // baked textures (round 2): load them all before building, so painting is skipped
  const TB = performance.now();
  try { if (!(ctx.params && ctx.params.has && ctx.params.has('crnobake'))) { const lib = await import('./lib.js'); const man = await (await fetch('/assets/ocean/cr-manifest.json')).json();
    await Promise.all(man.map(k => new Promise(res => { const im = new Image(); im.onload = () => { lib.BAKED[k] = im; res(); }; im.onerror = () => res(); im.src = '/assets/ocean/cr-' + k + '.png'; }))); } } catch (e) { /* paint in code instead */ }
  K.bakeMs = Math.round(performance.now() - TB);
  const root = new THREE.Group(); root.name = 'creatures'; ctx.scene.add(root);
  const ups = [], cullables = [], actors = {}, targets = [];
  const n = MODS.length;
  for (let i = 0; i < n; i++) {
    const [name, path] = MODS[i];
    const t0 = performance.now();
    try {
      const m = await import(path);
      const r = await m.build(K);
      K.times = K.times || {}; K.times[name] = Math.round(performance.now() - t0);
      if (r && r.group) { let n = 0; r.group.traverse(o => { if (o.geometry) { const g = o.geometry; let k = (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3; if (o.isInstancedMesh) k *= o.count; if (!o.isPoints) n += k; } }); K.tris = K.tris || {}; K.tris[name] = Math.round(n); }
      if (r) {
        if (r.group) { r.group.name = r.group.name || name; root.add(r.group); }
        if (r.update) { const fn = r.update; fn.__name = name; ups.push(fn); }
        for (const c of r.cullables || []) cullables.push(c);
        Object.assign(actors, r.actors || {});
        for (const tg of r.targets || []) targets.push(tg);
        if (r.onQuality) K.onQ.push(r.onQuality);
      }
    } catch (e) { console.warn('[ocean creatures] ' + name + ' could not be built:', e && e.message ? e.message : e); K.log.push(name + ': ' + (e && e.message)); }
    try { if (ctx.progress) ctx.progress(0); } catch (e) { /* the world owns the bar */ }
    try { if (ctx.tick) await ctx.tick(); } catch (e) { /* ignore */ }
  }
  try { if (ctx.onQuality) ctx.onQuality(q => { K.quality = q; for (const fn of K.onQ) { try { fn(q); } catch (e) { /* ignore */ } } }); } catch (e) { /* older engine */ }
  // targets are handed to the environment, which registers them with ctx.game (one place decides the facts shown)
  K.buildMs = performance.now() - T0;
  if (typeof window !== 'undefined') { const lib = await import('./lib.js'); window.__oceanCreatures = { K, actors, targets, root, ms: K.buildMs, bakeOut: lib.BAKE_OUT }; }
  const failed = new Set(), last = new THREE.Vector3().copy(K.rider); K.calm = 0; K.rspd = 0;
  return {
    update(dt, t, u, riderVel, state) {
      // how fast the rider moves, and how long they have been still (animals settle down around a still diver)
      if (dt > 0) { const v = last.distanceTo(K.rider) / dt; K.rspd += (v - K.rspd) * Math.min(1, dt * 3); last.copy(K.rider); }
      K.calm = Math.max(0, Math.min(1, K.calm + (K.rspd < 0.25 ? dt / 5 : -dt * 2)));
      for (let i = 0; i < ups.length; i++) {
        const fn = ups[i]; if (failed.has(fn)) continue;
        try { fn(dt, t, state); } catch (e) { failed.add(fn); console.warn('[ocean creatures] ' + fn.__name + ' stopped animating:', e && e.message); }
      }
    },
    cullables, actors, targets
  };
}
