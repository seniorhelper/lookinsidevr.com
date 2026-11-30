// Headless screenshot + stats tool for the body world (local testing only). Uses tools/cdp.mjs on port 9794.
// usage: node tools-body/shot.mjs <outDir> <shot> [<shot> ...]
//   shot = "stop:<i>[:yaw[:pitch]]"  or  "seg:<id>:<metres>[:yaw[:pitch]]"  or  "map[:seg:metres]"  or  "choose:<trunkSeg>"   (yaw/pitch in degrees)
//   prefix a shot with "ui+" to keep the UI visible.
// Needs: python -m http.server 8774 running in the worktree root.
import { launch, wait } from '../tools/cdp.mjs';
import { mkdirSync } from 'node:fs';
const [outDir, ...shots] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const BASE = process.env.LIV_BASE || 'http://localhost:8774';
const b = await launch(+(process.env.LIV_CDP_PORT || 9794), { width: 1280, height: 720 });
const p = await b.open(`${BASE}/play/?w=body&dev=1`);
await p.until('!!(window.__liv && window.__body)', 60000, 300);
console.log('build ms:', await p.eval('window.__body && window.__body.buildMs'));
await p.eval("document.getElementById('play-screen').click()");
await wait(400);
for (const s0 of shots) {
  const keepUI = s0.startsWith('ui+'); const s = keepUI ? s0.slice(3) : s0;
  const parts = s.split(':'); const kind = parts[0];
  let yaw = 0, pitch = 0;
  if (kind === 'avatar') { await p.eval(`__liv.goSeg(${JSON.stringify(parts[1] || 'aortaD')}, ${parts[2] || 30}); __body.showAvatar()`); pitch = -18; }
  if (kind === 'stop') { await p.eval(`__liv.jump(${parts[1]})`); yaw = +(parts[2] || 0); pitch = +(parts[3] || 0); }
  else if (kind === 'seg') { await p.eval(`__liv.goSeg(${JSON.stringify(parts[1])}, ${parts[2]})`); yaw = +(parts[3] || 0); pitch = +(parts[4] || 0); }
  else if (kind === 'map') { await p.eval(`__liv.goSeg(${JSON.stringify(parts[1] || 'brain')}, ${parts[2] || 40}); __liv.showMap(); 1`); }
  else if (kind === 'choose') {
    await p.eval(`__liv.goSeg(${JSON.stringify(parts[1])}, __liv.route().segs.find(x => x.id === ${JSON.stringify(parts[1])}).len - 22)`);
    if (await p.eval(`__liv.ui().state`) !== 'ride') { for (let q = 0; q < 60 && await p.eval(`__liv.ui().state`) !== 'ride'; q++) { await p.eval(`__liv.aim('Continue ride') || __liv.aim('Start the ride')`); await wait(300); } }
    await p.eval(`__liv.look(0, 1.1)`);
  }
  if (kind === 'choose') { const ok = await p.until(`__liv.ui().state === 'choose'`, 30000, 200); if (!ok) console.log('never reached choose, state', await p.eval('__liv.ui().state')); await p.eval('__liv.look(0, 0.115)'); await wait(700); }
  if (!keepUI && kind !== 'map' && kind !== 'choose') await p.eval('__liv.hideUI()');
  if (kind === 'stop' || kind === 'seg' || kind === 'avatar') { await p.eval(`__body.face(); __body.camera.rotation.set(${pitch}*Math.PI/180, ${yaw}*Math.PI/180, 0, 'YXZ'); 1`); await wait(2200);
    await p.eval(`__body.face(); __body.camera.rotation.set(${pitch}*Math.PI/180, ${yaw}*Math.PI/180, 0, 'YXZ'); 1`); }
  else if (kind === 'map') { await p.eval(`__liv.look(-0.72, 0.02)`); await wait(1500); }
  { const f0 = await p.eval('__liv.info().frame'); await p.until(`__liv.info().frame > ${f0 + 7}`, 30000, 200); }   // let culling and the world catch up (software GL is slow)
  const info = await p.eval('JSON.stringify(Object.assign({}, __liv.info(), { seg: __liv.ui().seg, state: __liv.ui().state }))');
  if (process.env.LIV_TRIS) console.log('  tris:', await p.eval(`(() => { const out = []; __body.scene.traverseVisible(o => { if (!o.isMesh || !o.geometry) return; const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    out.push([Math.round(n), (o.material && o.material.customProgramCacheKey ? o.material.customProgramCacheKey().slice(0, 40) : o.type) + (o.isInstancedMesh ? ' x' + o.count : '')]); });
    return out.sort((a, b) => b[0] - a[0]).slice(0, 9).map(e => e.join(' ')).join(' | '); })()`));
  const fn = `${outDir}/${s.replace(/[:.]/g, '_')}.png`;
  await p.shot(fn);
  console.log(s, info, '->', fn);
}
console.log('game targets (dev stub on a v2 engine):', await p.eval('JSON.stringify(__body.game && { n: __body.game.n, tags: __body.game.tags })'));
console.log('--- errors ---\n' + p.errors.join('\n'));
console.log('--- logs ---\n' + p.logs.slice(-12).join('\n'));
p.close(); b.close(); process.exit(0);
