// Muñeco propio (prueba de usar y tirar). Mira hacia +X, y hacia arriba, +Z su derecha.
import * as THREE from 'three';
const G = Math.PI / 180, PI2 = Math.PI * 2, MUSLO = 0.43, PIERNA = 0.40, ALFA = 42 * G, CADERA = 0.9;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HUESOS = [['pelvis', null, V(0, CADERA, 0)], ['lumbar', 'pelvis', V(0, 1.04, 0)], ['pecho', 'lumbar', V(0, 1.2, 0)], ['cabeza', 'pecho', V(0, 1.47, 0)]];
const brazo = s => { const d = V(0, -Math.cos(ALFA), s * Math.sin(ALFA)), h = V(0, 1.385, s * 0.165), c = h.clone().addScaledVector(d, 0.275), m = c.clone().addScaledVector(d, 0.25); return { d, h, c, m, dedos: m.clone().addScaledVector(d, 0.085) }; };
for (const [n, s] of [['I', -1], ['D', 1]]) {
 const b = brazo(s);
 HUESOS.push(['brazo' + n, 'pecho', b.h], ['ante' + n, 'brazo' + n, b.c], ['mano' + n, 'ante' + n, b.m],
  ['muslo' + n, 'pelvis', V(0, CADERA, s * 0.09)], ['pierna' + n, 'muslo' + n, V(0, CADERA - MUSLO, s * 0.09)], ['pie' + n, 'pierna' + n, V(0, CADERA - MUSLO - PIERNA, s * 0.09)]);
}
const IDX = Object.fromEntries(HUESOS.map(([n], i) => [n, i]));
// Cápsulas: [grupo, hueso, a, b, radio a, radio b]
const CAPS = [['T', 'pelvis', V(0, 0.94, -0.045), V(0, 0.94, 0.045), 0.092, 0.092], ['T', 'lumbar', V(0, 1.0, 0), V(0, 1.16, 0), 0.1, 0.101], ['T', 'pecho', V(0, 1.2, 0), V(0, 1.31, 0), 0.105, 0.115],
 ['T', 'pecho', V(0, 1.375, -0.12), V(0, 1.375, 0.12), 0.058, 0.058], ['T', 'cabeza', V(0, 1.42, 0), V(0.005, 1.54, 0), 0.046, 0.046], ['T', 'cabeza', V(0.011, 1.578, 0), V(0.008, 1.645, 0), 0.089, 0.099]];
for (const [n, s] of [['I', -1], ['D', 1]]) {
 const b = brazo(s);
 CAPS.push(['B' + n, 'brazo' + n, b.h, b.c, 0.05, 0.039], ['B' + n, 'ante' + n, b.c, b.m, 0.039, 0.03], ['B' + n, 'mano' + n, b.m, b.dedos, 0.034, 0.036],
  ['B' + n, 'mano' + n, b.m.clone().add(V(0.012, 0, 0)), b.m.clone().addScaledVector(b.d, 0.05).add(V(0.052, 0, 0)), 0.016, 0.014],
  ['P' + n, 'muslo' + n, V(0, 0.88, s * 0.09), V(0, 0.47, s * 0.09), 0.073, 0.053], ['P' + n, 'pierna' + n, V(0, 0.47, s * 0.09), V(0, 0.08, s * 0.09), 0.053, 0.036],
  ['P' + n, 'pie' + n, V(-0.03, 0.042, s * 0.09), V(0.145, 0.034, s * 0.095), 0.042, 0.034]);
}
function dCap(x, y, z, a, b, ra, rb) { const vx = b.x - a.x, vy = b.y - a.y, vz = b.z - a.z; const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy + (z - a.z) * vz) / (vx * vx + vy * vy + vz * vz))); return Math.hypot(x - a.x - vx * t, y - a.y - vy * t, z - a.z - vz * t) - ra - (rb - ra) * t; }
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function campo(x, y, z) {
 const g = { T: 9, BI: 9, BD: 9, PI: 9, PD: 9 };
 for (const [q, , a, b, ra, rb] of CAPS) { const d = dCap(x, y, z, a, b, ra, rb); g[q] = smin(g[q], d, q === 'T' ? 0.07 : 0.035); }
 return smin(smin(g.T, Math.min(g.PI, g.PD), 0.05), Math.min(g.BI, g.BD), 0.045);
}
function malla(paso = 0.0135) { // surface nets
 const o = [-0.16, -0.03, -0.66], n = [0.36, 1.82, 1.32].map(l => Math.ceil(l / paso) + 1), [nx, ny, nz] = n;
 const f = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
 for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[id(i, j, k)] = campo(o[0] + i * paso, o[1] + j * paso, o[2] + k * paso);
 const pos = [], ind = [], cel = new Int32Array(nx * ny * nz).fill(-1);
 for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
  const c = []; for (let q = 0; q < 8; q++) c.push(f[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
  const neg = c.filter(v => v < 0).length; if (!neg || neg === 8) continue;
  let s = [0, 0, 0], m = 0;
  for (let q = 0; q < 8; q++) for (const e of [1, 2, 4]) { if (q & e) continue; const a = c[q], b = c[q | e]; if ((a < 0) === (b < 0)) continue; const t = a / (a - b); s[0] += (q & 1) + (e === 1 ? t : 0); s[1] += ((q >> 1) & 1) + (e === 2 ? t : 0); s[2] += (q >> 2) + (e === 4 ? t : 0); m++; }
  cel[id(i, j, k)] = pos.length / 3; pos.push(o[0] + (i + s[0] / m) * paso, o[1] + (j + s[1] / m) * paso, o[2] + (k + s[2] / m) * paso);
 }
 const cara = (a, b, c, d, inv) => { if (inv) ind.push(a, c, b, a, d, c); else ind.push(a, b, c, a, c, d); };
 for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
  const a = f[id(i, j, k)] < 0;
  if (a !== f[id(i + 1, j, k)] < 0) cara(cel[id(i, j - 1, k - 1)], cel[id(i, j, k - 1)], cel[id(i, j, k)], cel[id(i, j - 1, k)], !a);
  if (a !== f[id(i, j + 1, k)] < 0) cara(cel[id(i - 1, j, k - 1)], cel[id(i - 1, j, k)], cel[id(i, j, k)], cel[id(i, j, k - 1)], !a);
  if (a !== f[id(i, j, k + 1)] < 0) cara(cel[id(i - 1, j - 1, k)], cel[id(i, j - 1, k)], cel[id(i, j, k)], cel[id(i - 1, j, k)], !a);
 }
 const nor = [], si = [], sw = [], h = 0.004;
 const padre = HUESOS.map(([, p]) => p === null ? -1 : IDX[p]);
 for (let v = 0; v < pos.length; v += 3) {
  const [x, y, z] = [pos[v], pos[v + 1], pos[v + 2]];
  const N = V(campo(x + h, y, z) - campo(x - h, y, z), campo(x, y + h, z) - campo(x, y - h, z), campo(x, y, z + h) - campo(x, y, z - h)).normalize(); nor.push(N.x, N.y, N.z);
  const d = new Array(HUESOS.length).fill(9); for (const [, b, p, q, ra, rb] of CAPS) d[IDX[b]] = Math.min(d[IDX[b]], dCap(x, y, z, p, q, ra, rb));
  const m = d.indexOf(Math.min(...d));
  const w = d.map((q, i) => i === m || padre[i] === m || padre[m] === i ? Math.exp(-(q - d[m]) / 0.014) : 0);
  const top = w.map((q, i) => [q, i]).sort((a, b) => b[0] - a[0]).slice(0, 4), t = top.reduce((a, q) => a + q[0], 0);
  si.push(...top.map(q => q[1])); sw.push(...top.map(q => q[0] / t));
 }
 const geo = new THREE.BufferGeometry(); geo.setIndex(ind);
 geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
 geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
 return geo;
}
// ---------- movimiento ----------
/** Hermite por claves [t, valor…]; m0 y m1, tangentes en los extremos. */
function curva(cl, t, c, m0, m1) {
 let i = 0; while (i < cl.length - 2 && t > cl[i + 1][0]) i++;
 const tan = j => j === 0 ? m0 ?? (cl[1][c] - cl[0][c]) / (cl[1][0] - cl[0][0]) : j === cl.length - 1 ? m1 ?? (cl[j][c] - cl[j - 1][c]) / (cl[j][0] - cl[j - 1][0]) : (cl[j + 1][c] - cl[j - 1][c]) / (cl[j + 1][0] - cl[j - 1][0]);
 const a = cl[i], b = cl[i + 1], h = b[0] - a[0], u = Math.max(0, Math.min(1, (t - a[0]) / h)), u2 = u * u, u3 = u2 * u;
 return (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * tan(i) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * tan(i + 1);
}
const lerp = (a, b, t) => a + (b - a) * t, lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** Ángulos de cadera y rodilla para llevar el tobillo a (x, y) con la cadera a la altura hy. */
function pierna(x, y, hy) { const dy = hy - y, d = lim(Math.hypot(x, dy), 0.2, (MUSLO + PIERNA) * 0.998); return { c: Math.atan2(x, dy) + Math.acos(lim((MUSLO ** 2 + d * d - PIERNA ** 2) / (2 * MUSLO * d), -1, 1)), r: -(Math.PI - Math.acos(lim((MUSLO ** 2 + PIERNA ** 2 - d * d) / (2 * MUSLO * PIERNA), -1, 1))) }; }
const ANDAR = { b: 0.58, x0: 0.38, x1: -0.55, y: [[0, 0.115], [0.09, 0.07], [0.36, 0.085], [0.58, 0.235], [0.68, 0.27], [0.8, 0.17], [0.91, 0.13], [1, 0.115]], g: [[0, 20], [0.09, 0], [0.36, -6], [0.58, -52], [0.68, -55], [0.8, -14], [0.91, 14], [1, 20]], x: [[0.58, -0.55], [0.68, -0.5], [0.8, 0], [0.91, 0.36], [1, 0.38]] };
const correr = v => { const k = lim((v - 3) / 3), T = lerp(0.72, 0.62, k), b = lerp(0.36, 0.26, k), l = v * T * b, x0 = 0.43 * l, x1 = x0 - l, e = lerp(0.6, 1, k); return { T, b, x0, x1,
 y: [[0, 0.095], [b * 0.4, 0.07], [b * 0.72, 0.105], [b, 0.25], [b + 0.13, lerp(0.38, 0.55, k)], [0.56, lerp(0.38, 0.53, k)], [0.7, lerp(0.26, 0.38, k)], [0.84, lerp(0.17, 0.25, k)], [0.93, 0.15], [1, 0.095]],
 g: [[0, 4], [b * 0.4, 0], [b * 0.72, -14], [b, -58], [b + 0.13, -88], [0.56, -62], [0.7, -28], [0.84, -2], [0.93, 8], [1, 4]],
 x: [[b, x1], [b + 0.13, x1 - 0.04 * e], [0.56, -0.24 * e], [0.7, 0.17 * e], [0.84, 0.47 * e], [0.93, x0 + 0.09 * e], [1, x0]] }; };
function pie(m, f, hy, Lc) { f = ((f % 1) + 1) % 1; const x = f < m.b ? m.x0 + (m.x1 - m.x0) * f / m.b : curva(m.x, f, 1, -Lc, -Lc); return { ...pierna(x, curva(m.y, f, 1, 0, 0), hy), g: curva(m.g, f, 1, 0, 0) * G }; }
function base() { return { hy: CADERA, pg: 0, pl: 0, inc: 0, tor: 0, cab: 0, ic: 0, ir: 0, ig: 0, dc: 0, dr: 0, dg: 0, ib: 0, ie: 0, ia: 0, db: 0, de: 0, da: 0 }; }
function brazos(p, f, A, sesgo, codo, extra, ab) { for (const [l, s] of [['i', -1], ['d', 1]]) { const w = s * Math.cos(PI2 * f - 0.15); p[l + 'b'] = (sesgo + A * w) * G; p[l + 'e'] = (codo + extra * w) * G; p[l + 'a'] = ab * G; } }
function marcha(m, f, hy, Lc) { const p = base(); p.hy = hy; const i = pie(m, f, hy, Lc), d = pie(m, f + 0.5, hy, Lc); Object.assign(p, { ic: i.c, ir: i.r, ig: i.g, dc: d.c, dr: d.r, dg: d.g }); return p; }
function poseAndar(f, v) { const p = marcha(ANDAR, f, 0.862 + 0.016 * Math.cos(2 * PI2 * (f - 0.29)), 0.93 / 0.58); p.pg = -7 * G * Math.cos(PI2 * f); p.pl = 3 * G * Math.sin(PI2 * f); p.tor = 8 * G * Math.cos(PI2 * f); p.inc = 4 * G; brazos(p, f, 27, 2, 24, 12, 7); return p; }
function poseCorrer(f, v) { const m = correr(v), k = lim((v - 3) / 3), p = marcha(m, f, lerp(0.862, 0.858, k) - lerp(0.018, 0.026, k) * Math.cos(2 * PI2 * (f - m.b / 2)), v * m.T); p.pg = -9 * G * Math.cos(PI2 * f); p.pl = 4 * G * Math.sin(PI2 * f); p.tor = 14 * G * Math.cos(PI2 * f); p.inc = lerp(8, 14, k) * G; brazos(p, f, lerp(34, 48, k), -6, 88, 16, 10); return p; }
function poseReposo(t) { const p = base(), r = Math.sin(t * 1.9); p.hy = 0.888 + 0.003 * r; const a = pierna(0.015, 0.07, p.hy), b = pierna(-0.02, 0.07, p.hy); Object.assign(p, { ic: a.c, ir: a.r, dc: b.c, dr: b.r }); p.inc = (1 + r * 0.8) * G; p.cab = 2 * G * Math.sin(t * 0.7); for (const l of ['i', 'd']) { p[l + 'b'] = (2 + r) * G; p[l + 'e'] = 14 * G; p[l + 'a'] = (6 + r * 0.7) * G; } return p; }
export const SALTO = 1.5;
const S = { hy: [[0, 0.888], [0.22, 0.64], [0.36, 0.885], [1, 0.85], [1.13, 0.64], [1.5, 0.888]], y: [[0, 0.07], [0.24, 0.08], [0.36, 0.19], [0.44, 0.17], [0.68, 0.31], [0.9, 0.12], [1, 0.1], [1.06, 0.07], [1.5, 0.07]], g: [[0, 0], [0.24, -3], [0.36, -50], [0.5, -45], [0.75, -18], [1, -10], [1.06, 0], [1.5, 0]],
 inc: [[0, 1], [0.22, 32], [0.36, 6], [0.68, 10], [1, 12], [1.13, 28], [1.5, 1]], b: [[0, 2], [0.2, -48], [0.38, 95], [0.6, 80], [0.95, 38], [1.13, 8], [1.5, 2]], e: [[0, 14], [0.2, 22], [0.38, 55], [0.68, 48], [1, 40], [1.13, 45], [1.5, 14]] };
function poseSalto(t) { const p = base(), u = lim((t - 0.36) / 0.64), al = 0.5 * 4 * u * (1 - u), c = (k, a = 0, b = 0) => curva(S[k], t, 1, a, b), hy = c('hy'), aire = Math.sin(Math.PI * u); p.hy = hy + al;
 const i = pierna(0.015 + 0.17 * aire, c('y') + 0.05 * aire, hy), d = pierna(-0.02 - 0.1 * aire, c('y') - 0.03 * aire, hy); Object.assign(p, { ic: i.c, ir: i.r, dc: d.c, dr: d.r, ig: c('g') * G, dg: (c('g') - 14 * aire) * G });
 p.inc = c('inc') * G; p.cab = 0; p.ib = c('b') * G - 0.35 * aire; p.db = c('b') * G; p.ie = p.de = c('e') * G; p.ia = p.da = (8 + 22 * aire) * G; return p; }
const mezclar = (a, b, w) => { const r = {}; for (const k in a) r[k] = lerp(a[k], b[k], w); return r; };
export function crearPropio(materiales) {
 const geo = malla(), hs = HUESOS.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; });
 HUESOS.forEach(([, p, q], i) => { if (p === null) hs[i].position.copy(q); else { hs[IDX[p]].add(hs[i]); hs[i].position.copy(q).sub(HUESOS[IDX[p]][2]); } });
 const grupo = new THREE.Group(), piel = new THREE.SkinnedMesh(geo, materiales[0]), borde = new THREE.SkinnedMesh(geo, materiales[1]);
 grupo.add(piel, borde); piel.add(hs[0]); piel.updateMatrixWorld(true); const esq = new THREE.Skeleton(hs); piel.bind(esq); borde.bind(esq, piel.bindMatrix); piel.castShadow = true; piel.frustumCulled = borde.frustumCulled = false;
 const h = n => hs[IDX[n]], X = V(1, 0, 0), Z = V(0, 0, 1), Y = V(0, 1, 0), q = (e, a) => new THREE.Quaternion().setFromAxisAngle(e, a);
 let fase = 0, reloj = 0, vel = 0, tSalto = -1, wSalto = 0;
 const poner = p => {
  h('pelvis').position.y = p.hy; h('pelvis').quaternion.copy(q(Y, p.pg)).multiply(q(X, p.pl)).multiply(q(Z, -p.inc * 0.25));
  h('lumbar').quaternion.copy(q(Y, (p.tor - p.pg) * 0.45)).multiply(q(X, -p.pl * 0.6)).multiply(q(Z, -p.inc * 0.35));
  h('pecho').quaternion.copy(q(Y, (p.tor - p.pg) * 0.55)).multiply(q(X, -p.pl * 0.4)).multiply(q(Z, -p.inc * 0.4));
  h('cabeza').quaternion.copy(q(Y, -p.tor + p.cab)).multiply(q(Z, p.inc * 0.75));
  for (const [n, l, s] of [['I', 'i', -1], ['D', 'd', 1]]) {
   h('muslo' + n).quaternion.copy(q(Z, p.inc * 0.25)).multiply(q(X, -p.pl)).multiply(q(Y, -p.pg)).multiply(q(Z, p[l + 'c']));
   h('pierna' + n).quaternion.copy(q(Z, p[l + 'r'])); h('pie' + n).quaternion.copy(q(Z, p[l + 'g'] - p[l + 'c'] - p[l + 'r']));
   const adelante = Math.max(0, p[l + 'b']);
   h('brazo' + n).quaternion.copy(q(Z, p.inc)).multiply(q(Z, p[l + 'b'])).multiply(q(X, -s * p[l + 'a'])).multiply(q(Y, s * (0.12 + adelante * 0.35))).multiply(q(X, s * ALFA));
   h('ante' + n).quaternion.copy(q(X, -s * ALFA)).multiply(q(Z, p[l + 'e'])).multiply(q(X, s * ALFA));
   h('mano' + n).quaternion.copy(q(X, -s * ALFA)).multiply(q(Z, 0.12)).multiply(q(X, s * ALFA));
  }
 };
 return { grupo, h, poner, poses: { walk: f => poseAndar(f, 2), trot: f => poseCorrer(f, 3), run: f => poseCorrer(f, 6), jump: f => poseSalto(f * SALTO) }, saltar(si) { if (si && tSalto < 0) tSalto = 0; if (!si) tSalto = -1; }, fijar(v) { vel = v; },
  avanzar(dt, v, saltando) {
   reloj += dt; vel += (v - vel) * (1 - Math.exp(-dt * 7));
   const wc = lim((vel - 2.2) / 0.6), wm = lim(vel / 1.2), T = lerp(0.8, correr(Math.max(3, vel)).T, wc); fase += dt / T * wm;
   let p = mezclar(poseReposo(reloj), mezclar(poseAndar(fase, vel), poseCorrer(fase, Math.max(3, vel)), wc), wm);
   if (saltando) { tSalto = tSalto < 0 ? 0 : (tSalto + dt) % (SALTO + 0.35); } 
   wSalto += ((saltando ? 1 : 0) - wSalto) * (1 - Math.exp(-dt * 14)); if (!saltando && wSalto < 0.01) tSalto = -1;
   if (tSalto >= 0) p = mezclar(p, poseSalto(Math.min(SALTO, tSalto)), wSalto);
   poner(p); return vel;
  } };
}
