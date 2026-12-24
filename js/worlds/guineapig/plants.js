// Leaves cut from photo scans, laid over bending strips and merged into one draw.
import * as THREE from 'three';
export class Bag {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
const T = new THREE.Vector3(), N = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3();
// base point, heading, start pitch above the horizontal, length, total bend (+ = down), cup (edges up), wave (edge ripples)
export function leaf(bag, R, o) {
  const [u0, v0, u1, v1, asp] = o.rect, L = o.len, W = L * asp * (o.wide || 1), nu = o.nu || 3, nv = o.nv || 7, b0 = bag.p.length / 3, col = o.col || [1, 1, 1], ph = R() * 6; let x = o.p[0], y = o.p[1], z = o.p[2]; const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw);
  for (let j = 0; j <= nv; j++) { const t = j / nv, pit = o.pitch - o.bend * t; if (j) { const st = L / nv; x += Math.cos(pit) * sy * st; z += Math.cos(pit) * cy * st; y += Math.sin(pit) * st; } T.set(Math.cos(pit) * sy, Math.sin(pit), Math.cos(pit) * cy); S.set(cy, 0, -sy); N.crossVectors(T, S).negate(); if (N.y < 0 && Math.abs(pit) < 1.5) N.negate();
    for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, cup = (o.cup || 0) * u * u * W * 0.5 + (o.wave || 0) * Math.abs(u) * Math.sin(t * 9 + ph + u * 1.3) * W * 0.12; P.set(x, y, z).addScaledVector(S, u * W * 0.5).addScaledVector(N, cup); if (o.floor) P.y = Math.max(P.y, o.floor(P.x, P.z) + 0.05); bag.p.push(P.x, P.y, P.z); Q.copy(N).addScaledVector(S, -(o.cup || 0) * u * 2).normalize(); bag.n.push(Q.x, Q.y, Q.z); bag.uv.push(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * t); const k = 0.55 + 0.45 * t; bag.c.push(col[0] * k, col[1] * k, col[2] * k); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b0 + j * (nu + 1) + i, b = a + nu + 1; bag.i.push(a, a + 1, b, b, a + 1, b + 1); }
}
