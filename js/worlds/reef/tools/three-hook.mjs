// lets node load the site's own three.js under the name the browser uses
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${new URL('../../../../vendor/three/three.module.min.js', import.meta.url).href}', shortCircuit: true, format: 'module' } : n(s, c); }`));
