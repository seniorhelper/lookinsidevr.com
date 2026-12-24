// The ranch dog: trots along its path, stops, sits down, pants, looks up at the rider, gets up and goes on.
import { cl, ss, damp } from './core.js';
const wrapA = d => d - Math.round(d / 6.283185) * 6.283185;
export async function buildDog({ env, herd, all, addShadow, targets, Trail, floor, rider, puff, TOWN }) {
  const g = herd.make('dog', { seed: 9, name: 'dog', noRest: true, dust: .5, scale: 1.0 }); if (!g) return null; const P = env.DOG_PATH || TOWN.DOG_PATH, tr = new Trail(P, true), o = { x: 0, z: 0, yaw: 0 }; let s = 2, v = 0, mode = 'trot', mt = 7, sit = 0, first = true; g.kind = 'dog'; g.need = 0; g.far = 75; g.ground = floor; g.v = 0; g.turn = 0; tr.at(s, o); g.place(o.x, o.z, o.yaw); g.yy = o.yaw; g.onStep = null; all.push(g); addShadow([g], 1.7, { res: 128, grid: 8, fade: 24 }); targets.push({ id: 'dog', obj: g.B.spine1, radius: .4 });
  return { dog: g, set(m, t = 9) { mode = m; mt = t; }, update(dt, t) {
    const d = Math.hypot(g.pos.x - rider.x, g.pos.z - rider.z); mt -= dt; const ahead = Math.cos(wrapA(Math.atan2(rider.x - g.pos.x, rider.z - g.pos.z) - g.yaw)) > .3;
    if (mt < 0) { if (mode === 'trot') { mode = d < 14 || Math.sin(t * 7) > .2 ? 'sit' : 'sniff'; mt = mode === 'sit' ? 10 + 5 * Math.sin(t * 3) ** 2 : 4; } else { mode = 'trot'; mt = 7 + 6 * Math.sin(t * 5) ** 2; } } if (mode === 'trot' && d < 2.6 && ahead) { mode = 'sit'; mt = 9; }
    const go = mode === 'trot' && sit < .08; v = damp(v, go ? 1.75 : 0, 1.8, dt); if (v < .05 && !go) v = 0; s += v * dt; tr.at(s, o); g.yy += cl(wrapA(o.yaw - g.yy), -1.8 * dt, 1.8 * dt); g.turn = dt ? cl(wrapA(o.yaw - g.yy) * 2, -1, 1) : 0; g.place(o.x, o.z, g.yy); g.v = v;
    // sitting: the hips go down and back, the hind paws come forward, the chest stays up
    sit = damp(sit, mode === 'sit' && v < .05 ? 1 : 0, 2.4, dt); const k = sit * sit * (3 - 2 * sit); g.dy = -.248 * k; g.dz = .035 * k; g.rp = -.52 * k; for (const L of g.legs) L.home = L.fo ? .0 : .17 * k; g.tailUp = k;
    const W = g.want; W.np = mode === 'sniff' ? .75 : v > .1 ? .10 : 0; W.hp = mode === 'sniff' ? .2 + .05 * Math.sin(t * 9) : 0; W.ny = mode === 'sniff' ? .3 * Math.sin(t * 1.1) : 0; W.hr = mode === 'sit' ? .10 * Math.sin(t * .5) * ss(.3, .8, Math.sin(t * .23)) : 0; g.look = mode !== 'sniff' && d < 11 && (mode === 'sit' || Math.sin(t * .6) > .2) ? rider : null; g.side = .05;
    const pant = mode === 'sniff' ? 0 : ss(-.5, -.2, Math.sin(t * .31)); W.jaw = -.10 + pant * (.20 + .05 * Math.sin(t * 19)); g.wag = mode === 'sit' ? .5 : .28; first = false;
  } };
}
