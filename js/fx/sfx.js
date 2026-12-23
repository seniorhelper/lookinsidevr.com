// World sounds (ctx.sfx): soft one-shots and looped ambience on the engine's own audio graph, so mute, a hidden tab, and the
// "no sound before the rider presses a button" rule all apply by themselves. Contract: WORLD-API.md "World sounds".
// Every call is safe at any time: before the first press one-shots are dropped (they return false) and loops wait their turn.
const MAX_VOL = 0.4, MAX_VOICES = 12, MIN_ATTACK = 0.012;   // nothing here can be loud or start with a snap
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createSfx({ THREE, camera }) {
  let ac = null, out = null, voices = 0, noiseBuf = null, tickT = 0;
  const files = new Map(), loops = [], warned = new Set();
  const warn = (k, e) => { if (!warned.has(k)) { warned.add(k); console.warn('[liv] sound skipped:', k, (e && e.message) || ''); } };
  const _p = new THREE.Vector3(), _c = new THREE.Vector3(), _r = new THREE.Vector3(), place = { gain: 1, pan: 0 };

  // where: an Object3D or {x,y,z}. Near = full volume, fading softly to silence at `range` metres; panned left/right of the rider's head.
  function placeAt(where, range) {
    place.gain = 1; place.pan = 0; if (!where) return place;
    if (where.isObject3D) _p.setFromMatrixPosition(where.matrixWorld); else _p.set(+where.x || 0, +where.y || 0, +where.z || 0);
    const e = camera.matrixWorld.elements; _c.set(e[12], e[13], e[14]); _r.set(e[0], e[1], e[2]).normalize();
    _p.sub(_c); const d = _p.length(), k = clamp(1 - d / range, 0, 1);
    place.gain = k * k * (3 - 2 * k); place.pan = d > 0.001 ? clamp(_p.dot(_r) / d, -1, 1) * 0.8 : 0; return place;
  }
  // shared one-shot output: envelope, optional pan, voice count
  function voice(o, dur) {
    if (!ac || ac.state !== 'running' || voices >= MAX_VOICES) return null;
    const p = placeAt(o.at, +o.range || 30); if (p.gain < 0.01) return null;
    const vol = clamp(o.vol ?? 0.08, 0, MAX_VOL) * p.gain; if (vol < 0.0005) return null;
    const t = ac.currentTime + Math.max(0, +o.delay || 0) + 0.005, env = ac.createGain(), at = clamp(+o.attack || MIN_ATTACK, MIN_ATTACK, dur * 0.5), rel = clamp(+o.release || dur * 0.4, 0.03, dur - at);
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(vol, t + at); env.gain.setValueAtTime(vol, t + dur - rel); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let tail = env; if (p.pan && ac.createStereoPanner) { const sp = ac.createStereoPanner(); sp.pan.value = p.pan; env.connect(sp); tail = sp; }
    tail.connect(out); voices++;
    return { t, env, end(src) { src.onended = () => { voices--; try { tail.disconnect(); } catch (e) {} }; } };
  }

  // tone({ freq, points:[[seconds,hz],...], dur, vol, type, harmonics:[1,0.3], vibrato:[hz,cents], attack, release, delay, at, range })
  function tone(o = {}) {
    const dur = clamp(+o.dur || 0.3, 0.05, 8), v = voice(o, dur); if (!v) return false;
    const f0 = clamp(+o.freq || 440, 20, 12000), parts = Array.isArray(o.harmonics) && o.harmonics.length ? o.harmonics.slice(0, 5) : [1];
    let lfo = null, first = null;
    if (Array.isArray(o.vibrato)) { lfo = ac.createOscillator(); lfo.frequency.value = clamp(+o.vibrato[0] || 5, 0.1, 40); lfo.start(v.t); lfo.stop(v.t + dur + 0.05); }
    parts.forEach((amp, i) => {
      if (!(amp > 0)) return; const osc = ac.createOscillator(), g = ac.createGain(), m = i + 1; osc.type = o.type || 'sine'; g.gain.value = Math.min(1, amp);
      osc.frequency.setValueAtTime(f0 * m, v.t); (o.points || []).forEach(([s, hz]) => osc.frequency.exponentialRampToValueAtTime(clamp(hz, 20, 12000) * m, v.t + clamp(s, 0.01, dur)));
      if (lfo) { const lg = ac.createGain(); lg.gain.value = clamp(+o.vibrato[1] || 10, 0, 200); lfo.connect(lg).connect(osc.detune); }
      osc.connect(g).connect(v.env); osc.start(v.t); osc.stop(v.t + dur + 0.03); if (!first) first = osc;
    });
    if (first) v.end(first); else voices--;
    return true;
  }
  // noise({ freq, to, q, filter:'bandpass'|'lowpass'|'highpass', dur, vol, attack, release, delay, at, range }): rustles, splashes, breaths
  function noise(o = {}) {
    const dur = clamp(+o.dur || 0.4, 0.05, 8), v = voice(o, dur); if (!v) return false;
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(); src.buffer = noiseBuf; src.loop = true; f.type = o.filter || 'bandpass'; f.Q.value = clamp(o.q ?? 1, 0.1, 20);
    f.frequency.setValueAtTime(clamp(+o.freq || 1200, 40, 12000), v.t); if (o.to) f.frequency.exponentialRampToValueAtTime(clamp(+o.to, 40, 12000), v.t + dur);
    src.connect(f).connect(v.env); src.start(v.t, Math.random()); src.stop(v.t + dur + 0.03); v.end(src); return true;
  }

  /* ---------- files (this site only) ---------- */
  function bytes(url) {
    let f = files.get(url); if (f) return f;
    f = { raw: null, buf: null, seam: null }; files.set(url, f);
    let u; try { u = new URL(url, location.href); if (u.origin !== location.origin) throw new Error('other sites are not allowed'); } catch (e) { warn(url, e); f.raw = Promise.resolve(null); return f; }
    f.raw = fetch(u.href).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).catch(e => { warn(url, e); return null; });
    return f;
  }
  function decoded(url) { const f = bytes(url); return f.buf || (f.buf = f.raw.then(b => b && ac ? ac.decodeAudioData(b) : null).catch(e => { warn(url, e); return null; })); }
  // mp3 files start and end with a little silence, which makes an audible gap when looped. Fold the last second and a half over the
  // start with an equal-power crossfade once, so the loop has no seam and needs no timers.
  function seamless(b) {
    const sr = b.sampleRate, trim = Math.floor(sr * 0.06), n0 = b.length - trim * 2, x = Math.floor(Math.min(1.5, b.duration * 0.2) * sr), n = n0 - x; if (n < sr * 0.5) return b;
    const o = ac.createBuffer(b.numberOfChannels, n, sr);
    for (let c = 0; c < b.numberOfChannels; c++) { const s = b.getChannelData(c), d = o.getChannelData(c); d.set(s.subarray(trim, trim + n));
      for (let i = 0; i < x; i++) { const k = i / x * Math.PI / 2; d[i] = s[trim + i] * Math.sin(k) + s[trim + n + i] * Math.cos(k); } }
    return o;
  }
  function preload(...urls) { urls.flat().forEach(bytes); }
  // sample(url, { vol, rate, at, range, delay }): play a short file once
  function sample(url, o = {}) {
    bytes(url); if (!ac || ac.state !== 'running') return false;
    decoded(url).then(b => { if (!b) return; const rate = clamp(+o.rate || 1, 0.25, 4), dur = b.duration / rate, v = voice({ ...o, release: o.release || Math.min(0.08, dur * 0.3) }, Math.max(0.05, dur)); if (!v) return;
      const src = ac.createBufferSource(); src.buffer = b; src.playbackRate.value = rate; src.connect(v.env); src.start(v.t); v.end(src); });
    return true;
  }
  // loop(url, { vol, fadeIn, at, range }) -> { stop(fadeOut), volume(v, secs) }: ambience. May be called in build: it starts when sound starts.
  function loop(url, o = {}) {
    bytes(url);
    const L = { url, at: o.at || null, range: +o.range || 30, vol: clamp(o.vol ?? 0.15, 0, MAX_VOL), fadeIn: clamp(o.fadeIn ?? 3, 0.05, 30), src: null, g: null, pan: null, dead: false, starting: false };
    loops.push(L); startLoop(L);
    return { stop(fadeOut = 2) { if (L.dead) return; L.dead = true; const i = loops.indexOf(L); if (i >= 0) loops.splice(i, 1);
        if (L.src) { const s = clamp(+fadeOut, 0.05, 30), t = ac.currentTime; hold(L.g.gain, t); L.g.gain.linearRampToValueAtTime(0, t + s); try { L.src.stop(t + s + 0.05); } catch (e) {} } },
      volume(v, secs = 1) { L.vol = clamp(+v || 0, 0, MAX_VOL); if (L.src && !L.dead) { const t = ac.currentTime; hold(L.g.gain, t); L.g.gain.linearRampToValueAtTime(L.vol, t + clamp(+secs, 0.05, 30)); } },
      get playing() { return !!L.src && !L.dead; } };
  }
  function hold(p, t) { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); }   // start a new ramp from where the last one is now
  function startLoop(L) {
    if (!ac || L.dead || L.src || L.starting) return; L.starting = true;
    const f = bytes(L.url); decoded(L.url).then(b => { L.starting = false; if (!b || L.dead) return;
      if (!f.seam) f.seam = seamless(b);
      const src = ac.createBufferSource(); src.buffer = f.seam; src.loop = true; const g = ac.createGain(), near = ac.createGain(); g.gain.value = 0; let tail = near;
      if (L.at && ac.createStereoPanner) { L.pan = ac.createStereoPanner(); near.connect(L.pan); tail = L.pan; }
      L.near = near; const p = placeAt(L.at, L.range); near.gain.value = p.gain; if (L.pan) L.pan.pan.value = p.pan;
      src.connect(g).connect(near); tail.connect(out); const t = ac.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(L.vol, t + L.fadeIn); src.start(t); L.src = src; L.g = g;
      src.onended = () => { try { tail.disconnect(); } catch (e) {} };
    });
  }

  return {
    api: { tone, noise, sample, loop, preload, get ready() { return !!ac && ac.state === 'running'; } },
    attach(context, output) { ac = context; out = output; loops.forEach(startLoop); },
    // ambience tied to a place follows the rider's distance and side, eased, ten times a second
    tick(dt) { tickT -= dt; if (tickT > 0 || !ac) return; tickT = 0.1;
      for (let i = 0; i < loops.length; i++) { const L = loops[i]; if (!L.at || !L.src) continue; const p = placeAt(L.at, L.range), t = ac.currentTime; L.near.gain.setTargetAtTime(p.gain, t, 0.15); if (L.pan) L.pan.pan.setTargetAtTime(p.pan, t, 0.15); } },
    state: () => ({ voices, loops: loops.map(L => ({ url: L.url, playing: !!L.src, gain: L.g ? +L.g.gain.value.toFixed(3) : 0 })) })
  };
}
