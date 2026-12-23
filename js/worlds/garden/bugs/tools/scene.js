// Stand-in garden light and ground for the test pages only.
import * as THREE from 'three';
export function testScene(w = innerWidth, h = innerHeight, LT = null) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(w, h); document.body.append(renderer.domElement); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#a9b98c', .012); scene.background = new THREE.Color('#a9b98c'); const camera = new THREE.PerspectiveCamera(60, w / h, .05, 400);
  const dir = LT ? new THREE.Vector3(...LT.sunDir).normalize() : new THREE.Vector3(.5, .75, .4).normalize(); const sun = LT ? new THREE.DirectionalLight(new THREE.Color(...LT.sunColor), LT.sunIntensity) : new THREE.DirectionalLight('#fff0d6', 3.1); sun.position.copy(dir).multiplyScalar(50); scene.add(sun, new THREE.HemisphereLight('#cfe4ff', '#5b4a2c', 1.3));
  const e = new THREE.Scene(), sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { d: { value: dir } }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 v;uniform vec3 d;void main(){vec3 n=normalize(v);vec3 c=mix(vec3(.30,.42,.16),vec3(.42,.56,.80),smoothstep(-.05,.35,n.y));c=mix(c,vec3(.10,.07,.035),smoothstep(.02,-.25,n.y));float l=sin(n.x*9.)*sin(n.z*11.+n.y*7.);c=mix(c,vec3(.12,.2,.05),smoothstep(.1,.5,l)*smoothstep(.75,.2,n.y)*step(0.,n.y));c+=vec3(9.,8.,6.)*pow(max(0.,dot(n,d)),180.);gl_FragColor=vec4(c,1.);}' })); e.add(sky);
  const pm = new THREE.PMREMGenerator(renderer), envMap = pm.fromScene(e, .03).texture; scene.environment = envMap; scene.environmentIntensity = 1;
  const N = 256, d = new Uint8Array(N * N * 4); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < N * N; i++) { const v = .55 + .45 * r(), q = r() > .93 ? 1.5 : 1; d.set([95 * v * q, 72 * v * q, 48 * v * q, 255], i * 4); }
  const tx = new THREE.DataTexture(d, N, N); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = 1000; tx.repeat.set(60, 60); tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tx, roughness: .95 })); scene.add(ground);
  return { renderer, scene, camera, ground, env: { envMap, LIGHT: LT || { sunDir: dir, sunColor: '#fff0d6', skyColor: '#cfe4ff' }, uniforms: { uTime: { value: 0 } }, quality: 1 } };
}
