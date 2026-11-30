// Render the explorer pod avatar alone (own renderer, studio env) and save a PNG: node podshot.mjs <out.png>
import { launch, wait } from '../../../../tools/cdp.mjs';
import { writeFileSync } from 'node:fs';
const b = await launch(+(process.env.LIV_CDP_PORT || 9797), { width: 640, height: 400 });
try {
  const p = await b.open('http://localhost:8777/play/?w=volcano');
  await wait(3000);
  const r = await p.eval(`(async () => {
    const THREE = await import('three'); const { buildAvatar } = await import('/js/worlds/volcano/avatar.js');
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; document.body.appendChild(c);
    const R = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
    const S = new THREE.Scene(); S.background = new THREE.Color(0x140805);
    const pm = new THREE.PMREMGenerator(R), es = new THREE.Scene(); es.add(new THREE.HemisphereLight(0x8094c4, 0xff5a10, 2)); es.background = new THREE.Color(0x301810);
    S.environment = pm.fromScene(es, 0.04).texture;
    S.add(new THREE.HemisphereLight(0x8094c4, 0x601808, 1.5)); const pl = new THREE.PointLight(0xff6a20, 40, 20, 2); pl.position.set(1.5, -2, -1); S.add(pl);
    const a = buildAvatar({ THREE, ENV: {} }); S.add(a.obj); a.update(0.016, 1, 1);
    const cam = new THREE.PerspectiveCamera(50, 1.6, 0.05, 50); cam.position.set(${process.env.CAM || '1.4, 0.5, 2.6'}); cam.lookAt(0, -0.4, 0);
    R.render(S, cam); let tris = 0; a.obj.traverse(o => { if (o.geometry) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    return { url: c.toDataURL('image/png'), calls: R.info.render.calls, tris: Math.round(tris) };
  })()`);
  writeFileSync(process.argv[2], Buffer.from(r.url.split(',')[1], 'base64')); console.log('calls', r.calls, 'tris', r.tris, 'errors', JSON.stringify(p.errors));
} finally { b.close(); }
