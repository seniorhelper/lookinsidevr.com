// pop-test.mjs <base> <world> [outDir]: rides the whole path and measures pop-in.
// Checked every 2 metres of path (about a second of riding), so slow dissolves count too.
// Every time a mesh is switched on or off, or gets another geometry or material, while it is in view, the same frame is drawn with and without the change.
// The difference (share of the picture that changes, strongest 1/160 block) says what a rider would see jump. env LIV_POP='{"from":0,"to":1,"m":0.35,"max":250}'
import { launch } from './cdp.mjs';
import fs from 'fs';
const [base, world, out] = process.argv.slice(2), O = { from: 0, to: 1, m: 0.4, max: 250, ...JSON.parse(process.env.LIV_POP || '{}') };
const b = await launch(+(process.env.LIV_CDP_PORT || 9870), { width: 640, height: 400 }), page = await b.open(`${base}/play/?w=${world}&noadapt=1&t=${Date.now()}`), evaluate = x => page.eval(x), close = () => b.close();
for (let i = 0; i < 300 && !(await evaluate('!!(window.__liv && document.getElementById("play-screen") && !document.getElementById("play-screen").disabled)')); i++) await new Promise(r => setTimeout(r, 400));
const res = JSON.parse(await evaluate(`(async()=>{
  document.getElementById('play-screen').click(); const Q=__liv.qa,{THREE,scene,camera,renderer}=Q,O=${JSON.stringify(O)},L=Q.L; Q.hold(true); Q.begin(); __liv.hideUI();
  const W=128,H=80,rt=new THREE.WebGLRenderTarget(W,H,{colorSpace:THREE.SRGBColorSpace}),A=new Uint8Array(W*H*4),B=new Uint8Array(W*H*4),fr=new THREE.Frustum(),pm=new THREE.Matrix4(),sp=new THREE.Sphere(),p=new THREE.Vector3(),all=[];
  rt.isXRRenderTarget=true;const shot=b=>{renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.readRenderTargetPixels(rt,0,0,W,H,b);renderer.setRenderTarget(null);};
  const key=o=>(o.visible?1:0)+'|'+o.geometry.id+'|'+(o.material.id||0); const ui=new Set(); Q.ui.forEach(g=>g.traverse(o=>ui.add(o)));
  const scan=()=>{all.length=0;scene.traverse(o=>{if((o.isMesh||o.isPoints)&&!ui.has(o)&&!Array.isArray(o.material))all.push(o);});};
  __liv.at(O.from);for(let i=0;i<4;i++)Q.step(0.05,0,false);scan();const st=new Map(all.map(o=>[o,[o.visible,o.geometry,o.material]]));
  const pv=o=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return true;},eff=new Map(all.map(o=>[o,pv(o)]));
  const ease=(window.__reef&&__reef.reef&&__reef.reef.uEye)||(window.__dino&&__dino.sc&&__dino.sc.U.uLodEye)||null,old=ease&&ease.value.clone(),soft=[];const pops=[],t0=performance.now();let u=O.from,n=0,flips=0;const diff=()=>{let big=0,share=0;for(let y=0;y<H;y+=8)for(let x=0;x<W;x+=8){let s=0;for(let j=0;j<8;j++)for(let i=0;i<8;i++){const k=((y+j)*W+x+i)*4,d=Math.abs(A[k]-B[k])*.3+Math.abs(A[k+1]-B[k+1])*.59+Math.abs(A[k+2]-B[k+2])*.11;s+=d;if(d>10)share++;}big=Math.max(big,s/64);}return[+(share/W/H*100).toFixed(2),+big.toFixed(1)];};const N=Math.round((O.to-O.from)*L/O.m/5);
  for(;n<N&&(performance.now()-t0)/1000<O.max;n++){for(let q=0;q<5;q++)Q.step(O.m/2,2,false);u=__liv.u;scene.updateMatrixWorld();camera.updateMatrixWorld();pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);fr.setFromProjectionMatrix(pm);camera.getWorldPosition(p);const ch=[];
    for(const o of all){const e=pv(o),s=st.get(o),was=eff.get(o);if(e!==was||(e&&(s[1]!==o.geometry||s[2]!==o.material))){if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();sp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);if(!o.frustumCulled||fr.intersectsSphere(sp))ch.push([o,was,s.slice(),e,o.geometry,o.material,sp.center.distanceTo(p)-sp.radius]);}eff.set(o,e);st.set(o,[o.visible,o.geometry,o.material]);}
    if(ease&&n){const now=ease.value.clone();shot(B);ease.value.copy(old);shot(A);ease.value.copy(now);old.copy(now);soft.push([+u.toFixed(4),...diff()]);}
    if(!ch.length)continue;flips+=ch.length;shot(B);const fix=[];for(const c of ch){const o=c[0];o.geometry=c[2][1];o.material=c[2][2];if(c[1]!==c[3]){if(c[1]){for(let q=o;q;q=q.parent)if(!q.visible){q.visible=true;fix.push([q,false]);}}else{o.visible=false;fix.push([o,true]);}}}
    shot(A);for(const c of ch){c[0].geometry=c[4];c[0].material=c[5];}for(const [q,v] of fix)q.visible=v;
    let big=0,share=0;for(let y=0;y<H;y+=8)for(let x=0;x<W;x+=8){let s=0;for(let j=0;j<8;j++)for(let i=0;i<8;i++){const k=((y+j)*W+x+i)*4,d=Math.abs(A[k]-B[k])*.3+Math.abs(A[k+1]-B[k+1])*.59+Math.abs(A[k+2]-B[k+2])*.11;s+=d;if(d>10)share++;}big=Math.max(big,s/64);}
    pops.push({u:+u.toFixed(4),share:+(share/W/H*100).toFixed(2),block:+big.toFixed(1),what:ch.slice(0,4).map(c=>(c[0].name||c[0].parent?.name||c[0].type)+(c[1]===c[3]?' swap':c[3]?' on':' off')+' '+c[6].toFixed(0)+'m').join(', ')});}
  return JSON.stringify({L,N,n,flips,soft:soft.sort((a,b)=>b[1]-a[1]).slice(0,8),softMean:soft.reduce((a,b)=>a+b[1],0)/(soft.length||1),pops:pops.filter(q=>q.share>0.12||q.block>6).sort((a,b)=>b.share-a.share)});})()`));
await close();
const bad = res.pops.filter(p => p.share > 0.4 || p.block > 12);
console.log(`${world}: ${res.n} of ${res.N} steps, ${res.flips} switches in view, ${res.pops.length} visible, ${bad.length} a rider would notice`);
if (res.soft.length) console.log(`   easing by distance, change per 2 m of travel: average ${res.softMean.toFixed(2)}% of the view, most ${res.soft.slice(0, 5).map(s => s[1] + '% at u ' + s[0]).join(', ')}`);
for (const p of res.pops.slice(0, 14)) console.log(`   u ${p.u}  ${p.share}% of the view, strongest block ${p.block}/255  ${p.what}`);
console.log((bad.length || res.n < res.N ? 'FAIL ' : 'PASS ') + world); if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(`${out}/${world}-pop.json`, JSON.stringify(res)); }
process.exit(bad.length ? 1 : 0);
