(async () => { if (!window.__av) { const THREE = await import('three'); const m = await import('/js/worlds/tree/avatar.js');
  window.__av = m.buildAvatar({ THREE }); __tree.rig.add(__av.obj); window.__avT = setInterval(() => __av.update(0.05, performance.now() / 1000, 6), 50); }
  __tree.camera.position.set(0, 0.5, 1.6); return 'avatar ' + JSON.stringify(__tree.renderer.info.render); })()
