// Material kit: every surface type in the engine, from the procedural texture sets in tex.js.
// MeshStandard for most, MeshPhysical where it pays: clearcoat for oil films and paint, anisotropy for machined metal.
import * as THREE from 'three';
import * as T from './tex.js';

export async function makeMats(ctx, step) {
  const sets = {};
  const jobs = [
    ['machined', () => T.machined(512, 3)], ['cast', () => T.castAl(512, 11)], ['honed', () => T.honed(512, 21)], ['forged', () => T.forged(256, 31)],
    ['plastic', () => T.plastic(256, 41)], ['rubber', () => T.rubber(256, 51)], ['paper', () => T.paper(512, 61)], ['soot', () => T.soot(256, 71)],
    ['exhaust', () => T.exhaustSteel(256, 81)], ['wash', () => T.washcoat(256, 91)], ['asphalt', () => T.asphalt(256, 101)], ['perf', () => T.perforated(256, 131)],
  ];
  for (let i = 0; i < jobs.length; i++) { sets[jobs[i][0]] = jobs[i][1](); await step((i + 1) / (jobs.length + 2)); }
  const ripple = T.rippleNormal(256), dot = T.softDot(64, 2), heat = T.heatMap(256);
  await step(1);

  const std = (s, o = {}) => new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, metalnessMap: s.roughnessMap, roughness: 1, metalness: 1, vertexColors: true, ...o });
  const phy = (s, o = {}) => new THREE.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, metalnessMap: s.roughnessMap, roughness: 1, metalness: 1, vertexColors: true, ...o });
  const M = {
    // machined aluminium: stretched highlights along the tool marks
    alu: phy(sets.machined, { anisotropy: 0.55, envMapIntensity: 1.25 }),
    // steel parts: same machining, darker and slightly blue (heat tint comes from vertex colours where used)
    steel: phy(sets.machined, { color: 0x8a9098, anisotropy: 0.4, envMapIntensity: 1.1 }),
    cast: std(sets.cast, { envMapIntensity: 0.9 }),
    // cast aluminium wet with oil (cam cover, crankcase): a thin glossy clearcoat over the matte casting
    castOil: phy(sets.cast, { clearcoat: 0.55, clearcoatRoughness: 0.18, envMapIntensity: 0.9 }),
    bore: phy(sets.honed, { clearcoat: 0.45, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }),
    forged: phy(sets.forged, { clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.0 }),
    plastic: std(sets.plastic),
    rubber: std(sets.rubber),
    paper: std(sets.paper, { side: THREE.DoubleSide, envMapIntensity: 0.4 }),
    soot: std(sets.soot, { envMapIntensity: 0.4 }),
    // exhaust steel: dull red heat glow from the emissive map, slowly breathing (set in world update)
    hot: std(sets.exhaust, { emissive: 0xff3a0a, emissiveMap: heat, emissiveIntensity: 0.9 }),
    pipe: std(sets.exhaust, { envMapIntensity: 0.9 }),
    wash: std(sets.wash, { emissive: 0xff5a14, emissiveMap: heat, emissiveIntensity: 0.35, envMapIntensity: 0.8 }),
    asphalt: std(sets.asphalt, { envMapIntensity: 0.5 }),
    perf: std(sets.perf, { side: THREE.DoubleSide }),
    // car paint: deep metallic blue-grey with a clearcoat
    paint: new THREE.MeshPhysicalMaterial({ color: 0x1f2a38, metalness: 0.6, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.06, vertexColors: true, normalMap: sets.plastic.normalMap, normalScale: new THREE.Vector2(0.15, 0.15) }),
    // motor oil: dark amber, glossy, with a slow ripple
    oil: new THREE.MeshPhysicalMaterial({ color: 0x3a1b04, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, normalMap: ripple, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.4, specularIntensity: 1, sheen: 0.4, sheenColor: new THREE.Color(0x8a4a0a) }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.28, metalness: 0, vertexColors: true }),
    dark: new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9, metalness: 0, vertexColors: true }),
  };
  M.tex = { ripple, dot, heat };
  M.sets = sets;
  return M;
}
