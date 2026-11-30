globalThis.__texlog = 1;
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {} , set: () => true }) }) };
const m = await import('./texbench-shim.mjs');
