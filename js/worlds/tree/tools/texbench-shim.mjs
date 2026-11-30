import { makeTextures } from '../tex.js';
const t = performance.now(); makeTextures(); console.log('total', Math.round(performance.now() - t));
