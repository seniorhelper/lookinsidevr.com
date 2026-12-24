// lets node load the site's own three.js (and its addons) under the names the browser uses
import { register } from 'node:module';
const V = new URL('../../../../vendor/three/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { const f = u => ({ url: u, shortCircuit: true, format: 'module' }); return s === 'three' ? f('${V}three.module.min.js') : s.startsWith('/vendor/three/') ? f('${V}' + s.slice(14)) : n(s, c); }`));
