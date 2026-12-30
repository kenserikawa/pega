// La estación de Noviciado dibujada: suelos, peldaños, azulejo, bóveda, vías, tornos y rótulos. La forma sale de noviciado.ts, la misma
// con la que se choca. Va con luz propia (abajo no llega el sol) y en dos mallas: la obra y los letreros.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { ALTO, NAVE, type Noviciado, type Pieza, REJA } from './noviciado.ts';
import { BLANCO, CALZADA, CRISTAL, NEGRO, PEATONAL, SOMBRA, TINTA } from './paleta.ts';

type V = [number, number, number];
const ROJO = '#d3122c', AZUL = '#1a3fd6', TUNEL = '#232a45', TECHO = '#d3dbef';
const AZULEJO = 0.3, LOSA = 0.6;                 // m de lado
const BANDA = { y: 1.95, alto: 0.12 };           // la raya del color de la línea 2, por todas las paredes
const TUBO = { largo: 30, medio: 2.6, alto: 2.9 }; // el túnel que se ve desde el andén

/** Junta caras planas; cada una mira hacia donde se le dice. `lado`: m de cada baldosa; 0, lisa. */
class Caras {
 private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private col: number[] = [];
 private c = new THREE.Color();
 cara(color: string, l: V[], hacia: V, lado = 0) {
  const [a, b, c] = l, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n: V = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const m = Math.hypot(...n);
  if (m < 1e-9) return;
  const s = n[0] * hacia[0] + n[1] * hacia[1] + n[2] * hacia[2] < 0 ? -1 : 1;
  n = [(n[0] / m) * s, (n[1] / m) * s, (n[2] / m) * s];
  this.c.set(color);
  const tumbada = Math.abs(n[1]) > 0.7, en = (p: V) => (!lado ? [0.5, 0.5] : tumbada ? [p[0] / lado, p[2] / lado] : [(p[0] * n[2] - p[2] * n[0]) / lado, p[1] / lado * 2]);
  for (let i = 1; i + 1 < l.length; i++) for (const p of s > 0 ? [l[0], l[i], l[i + 1]] : [l[0], l[i + 1], l[i]]) { this.pos.push(...p); this.nor.push(...n); this.uv.push(...en(p)); this.col.push(this.c.r, this.c.g, this.c.b); }
 }
 bloque(color: string, [x0, y0, z0]: V, [x1, y1, z1]: V, canto = color) {
  this.cara(color, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]);
  this.cara(canto, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
  for (const [z, s] of [[z0, -1], [z1, 1]]) this.cara(canto, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, s]);
  for (const [x, s] of [[x0, -1], [x1, 1]]) this.cara(canto, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [s, 0, 0]);
 }
 /** Una barra cuadrada de a a b. */
 barra(color: string, r: number, a: V, b: V) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0, 1, 0).cross(d);
  if (u.length() < 0.01) u.set(1, 0, 0);
  u.normalize();
  const w = new THREE.Vector3().crossVectors(d, u), e = (p: V, i: number, j: number): V => [p[0] + (u.x * i + w.x * j) * r, p[1] + (u.y * i + w.y * j) * r, p[2] + (u.z * i + w.z * j) * r];
  for (const [i, j, k, l] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) this.cara(color, [e(a, i, j), e(a, k, l), e(b, k, l), e(b, i, j)], [u.x * (i + k) + w.x * (j + l), u.y * (i + k) + w.y * (j + l), u.z * (i + k) + w.z * (j + l)]);
 }
 geometria(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [n, l, k] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(l, k));
  g.computeBoundingSphere();
  return g;
 }
}

const mezcla = (a: Punto, b: Punto, k: number): Punto => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const centro = (l: Punto[]): Punto => [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length];
const ARRIBA: V = [0, 1, 0], ABAJO: V = [0, -1, 0];

/** Los escalones de una pieza, a la altura media de la rampa que se pisa. */
function peldanos(o: Caras, p: Pieza) {
 const { arriba, abajo, n } = p.peldanos!, sal = centro(abajo), ent = centro(arriba), va: V = [sal[0] - ent[0], 0, sal[1] - ent[1]];
 const y = (k: number, l: 0 | 1) => p.suelo(arriba[l]) + (yAbajo(l) - p.suelo(arriba[l])) * k, yAbajo = (l: 0 | 1) => p.suelo(abajo[l]);
 for (let k = 0; k < n; k++) {
  const a = mezcla(arriba[0], abajo[0], k / n), b = mezcla(arriba[1], abajo[1], k / n), c = mezcla(arriba[1], abajo[1], (k + 1) / n), d = mezcla(arriba[0], abajo[0], (k + 1) / n);
  const m0 = y((k + 0.5) / n, 0), m1 = y((k + 0.5) / n, 1), s0 = k ? y((k - 0.5) / n, 0) : y(0, 0), s1 = k ? y((k - 0.5) / n, 1) : y(0, 1);
  o.cara(k % 2 ? SOMBRA : BLANCO, [[a[0], m0, a[1]], [b[0], m1, b[1]], [c[0], m1, c[1]], [d[0], m0, d[1]]], ARRIBA);
  o.cara(CALZADA, [[a[0], m0, a[1]], [b[0], m1, b[1]], [b[0], s1, b[1]], [a[0], s0, a[1]]], va);
 }
 // Lo que falta del último al suelo.
 const [a, b] = abajo;
 o.cara(CALZADA, [[a[0], yAbajo(0), a[1]], [b[0], yAbajo(1), b[1]], [b[0], y(1 - 0.5 / n, 1), b[1]], [a[0], y(1 - 0.5 / n, 0), a[1]]], va);
 // Los pasamanos, a los dos lados.
 for (const l of [0, 1] as const) {
  const e = 0.1 / Math.hypot(arriba[1][0] - arriba[0][0], arriba[1][1] - arriba[0][1]), q0 = mezcla(arriba[l], arriba[1 - l], e), q1 = mezcla(abajo[l], abajo[1 - l], e);
  o.barra(NEGRO, 0.028, [q0[0], p.suelo(arriba[l]) + 0.9, q0[1]], [q1[0], yAbajo(l) + 0.9, q1[1]]);
  for (const k of [0, 0.25, 0.5, 0.75, 1]) { const q = mezcla(q0, q1, k), h = y(k, l); o.barra(NEGRO, 0.02, [q[0], h - 0.1, q[1]], [q[0], h + 0.9, q[1]]); }
 }
}

/** El fondo de la nave: el arco entero menos las dos escaleras y la boca del túnel. */
function testero(o: Caras, y: number, via: number, z: number, hacia: 1 | -1) {
 const { x, lado, alto, flecha } = NAVE, f = new THREE.Shape(), b = via - y, t = TUBO.medio;
 f.moveTo(-lado, 0);
 f.lineTo(-6.5, 0); f.lineTo(-6.5, ALTO); f.lineTo(-3.5, ALTO); f.lineTo(-3.5, 0); f.lineTo(-NAVE.via, 0); f.lineTo(-NAVE.via, b); f.lineTo(-t, b);
 for (let k = 0; k <= 12; k++) { const a = Math.PI * (1 - k / 12); f.lineTo(t * Math.cos(a), TUBO.alto - 1 + Math.sin(a)); }
 f.lineTo(t, b); f.lineTo(NAVE.via, b); f.lineTo(NAVE.via, 0); f.lineTo(3.5, 0); f.lineTo(3.5, ALTO); f.lineTo(6.5, ALTO); f.lineTo(6.5, 0); f.lineTo(lado, 0);
 for (let k = 0; k <= 16; k++) { const a = (Math.PI * k) / 16; f.lineTo(lado * Math.cos(a), alto + flecha * Math.sin(a)); }
 const g = new THREE.ShapeGeometry(f), p = g.getAttribute('position'), i = g.index!;
 for (let k = 0; k < i.count; k += 3) o.cara(BLANCO, [0, 1, 2].map((n): V => [x + p.getX(i.getX(k + n)), y + p.getY(i.getX(k + n)), z]), [0, 0, hacia], AZULEJO);
 g.dispose();
 // El túnel, oscuro, con su fondo.
 const z2 = z - hacia * TUBO.largo, h = y + TUBO.alto;
 o.cara(CALZADA, [[x - t, via, z], [x + t, via, z], [x + t, via, z2], [x - t, via, z2]], ARRIBA);
 o.cara(TUNEL, [[x - t, h, z], [x + t, h, z], [x + t, h, z2], [x - t, h, z2]], ABAJO);
 for (const s of [-1, 1]) o.cara(TUNEL, [[x + s * t, via, z], [x + s * t, via, z2], [x + s * t, h, z2], [x + s * t, h, z]], [-s, 0, 0]);
 o.cara(NEGRO, [[x - t, via, z2], [x + t, via, z2], [x + t, h, z2], [x - t, h, z2]], [0, 0, hacia]);
}

export function geometriaEstacion(n: Noviciado): THREE.BufferGeometry {
 const o = new Caras(), { x, z0, z1, via, lado } = NAVE, { y } = n;
 for (const p of n.piezas) {
  if (p.clase === 'calle') continue;
  if (p.peldanos) peldanos(o, p);
  else if (p.clase !== 'escalera') o.cara(p.clase === 'via' ? CALZADA : PEATONAL, p.planta.map((q): V => [q[0], p.suelo(q), q[1]]), ARRIBA, p.clase === 'via' ? 0 : LOSA);
  if (p.clase === 'boca' || p.clase === 'anden' || p.clase === 'via') continue;
  // Los techos, a tiras: el de la bajada se quiebra donde deja de ir al ras de la calle.
  const [a, b, c, d] = p.planta, tiras = p.planta.length === 4 ? 10 : 0;
  if (!tiras) o.cara(TECHO, p.planta.map((q): V => [q[0], p.techo(q), q[1]]), ABAJO);
  for (let k = 0; k < tiras; k++) o.cara(TECHO, [mezcla(a, d, k / tiras), mezcla(b, c, k / tiras), mezcla(b, c, (k + 1) / tiras), mezcla(a, d, (k + 1) / tiras)].map((q): V => [q[0], p.techo(q), q[1]]), ABAJO);
 }
 for (const { a, b, pieza: p } of n.muros) {
  const enNave = p.clase === 'anden' || p.clase === 'via', testa = Math.abs(a[1] - b[1]) < 1e-6 && enNave;
  if (p.clase === 'boca' || testa || (p.id === 'pasillo' && a[0] === REJA.x && b[0] === REJA.x)) continue; // la de la boca es su murete
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = centro(p.planta), tramos = p.clase === 'escalera' ? Math.ceil(l) : 1;
  let hacia: V = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l];
  if (hacia[0] * (c[0] - a[0]) + hacia[2] * (c[1] - a[1]) < 0) hacia = [-hacia[0], 0, -hacia[2]];
  for (let k = 0; k < tramos; k++) {
   const q = mezcla(a, b, k / tramos), r = mezcla(a, b, (k + 1) / tramos), bajo = p.clase === 'escalera' ? 0.2 : 0;
   const franja = (color: string, h0: number | null, h1: number | null, sale = 0) => {
    const en = (u: Punto, h: number | null, si: number): V => [u[0] + hacia[0] * sale, h === null ? si : p.suelo(u) + h, u[1] + hacia[2] * sale];
    o.cara(color, [en(q, h0, p.suelo(q) - bajo), en(r, h0, p.suelo(r) - bajo), en(r, h1, p.techo(r)), en(q, h1, p.techo(q))], hacia, sale ? 0 : AZULEJO);
   };
   franja(BLANCO, null, null);
   franja(ROJO, BANDA.y, BANDA.y + BANDA.alto, 0.012);
  }
 }
 // La bóveda, y los filos de los andenes.
 const arco = (k: number): Punto => { const a = Math.PI * (1 - k / 18); return [x + lado * Math.cos(a), y.anden + NAVE.alto + NAVE.flecha * Math.sin(a)]; };
 for (let k = 0; k < 18; k++) { const [p, q] = [arco(k), arco(k + 1)]; o.cara(k % 6 === 0 ? SOMBRA : TECHO, [[p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1]], [x - (p[0] + q[0]) / 2, y.anden - (p[1] + q[1]) / 2, 0]); }
 for (const s of [-1, 1]) {
  const f = x + s * via;
  o.cara(SOMBRA, [[f, y.via, z0], [f, y.via, z1], [f, y.anden, z1], [f, y.anden, z0]], [-s, 0, 0]);
  o.cara(TINTA, [[f, y.anden + 0.006, z0], [f + s * 0.12, y.anden + 0.006, z0], [f + s * 0.12, y.anden + 0.006, z1], [f, y.anden + 0.006, z1]], ARRIBA);
  o.cara(CALZADA, [[f + s * 0.12, y.anden + 0.006, z0], [f + s * 0.5, y.anden + 0.006, z0], [f + s * 0.5, y.anden + 0.006, z1], [f + s * 0.12, y.anden + 0.006, z1]], ARRIBA, 0.2);
  // Los fluorescentes, en dos filas colgadas de la bóveda.
  for (let z = z0 + 3; z < z1 - 3; z += 6) o.bloque(BLANCO, [x + s * 4.6 - 0.12, y.anden + 3.35, z], [x + s * 4.6 + 0.12, y.anden + 3.45, z + 4], '#ffffff');
 }
 testero(o, y.anden, y.via, z0, 1); testero(o, y.anden, y.via, z1, -1);
 // Las dos vías.
 for (const e of [-1.35, 1.35]) {
  for (const s of [-0.72, 0.72]) o.bloque(NEGRO, [x + e + s - 0.04, y.via + 0.1, z0 - TUBO.largo], [x + e + s + 0.04, y.via + 0.24, z1 + TUBO.largo], '#4a5170');
  for (let z = z0 - 6; z < z1 + 6; z += 0.9) o.bloque('#8f96ad', [x + e - 1.1, y.via, z], [x + e + 1.1, y.via + 0.1, z + 0.25], '#767d96');
 }
 for (const b of n.bancos) {
  const s = Math.sign(b.rumbo), [bx, bz] = b.p;
  o.bloque(AZUL, [bx - 0.22, y.anden + 0.4, bz - 0.95], [bx + 0.22, y.anden + 0.47, bz + 0.95], TINTA);
  o.bloque(AZUL, [bx - s * 0.24 - 0.03, y.anden + 0.5, bz - 0.95], [bx - s * 0.24 + 0.03, y.anden + 0.85, bz + 0.95], TINTA);
  for (const k of [-0.7, 0.7]) o.bloque(NEGRO, [bx - 0.15, y.anden, bz + k - 0.03], [bx + 0.15, y.anden + 0.4, bz + k + 0.03]);
 }
 for (const t of n.tornos) {
  const [q, , r] = t.macizo, h = t.y;
  o.bloque(PEATONAL, [q[0], h, q[1]], [r[0], h + ALTO, r[1]], SOMBRA);
  for (const [z, s] of [[q[1], -1], [r[1], 1]]) o.cara(CRISTAL, [[q[0] + 0.5, h + 1, z + s * 0.012], [r[0] - 0.5, h + 1, z + s * 0.012], [r[0] - 0.5, h + 2, z + s * 0.012], [q[0] + 0.5, h + 2, z + s * 0.012]], [0, 0, s]);
  const huecos = Math.floor((t.b[0] - t.a[0]) / 0.95), paso = (t.b[0] - t.a[0]) / huecos, z = t.a[1];
  for (let k = 0; k <= huecos; k++) {
   const cx = t.a[0] + k * paso;
   o.bloque(CALZADA, [cx - 0.12, h, z - 0.38], [cx + 0.12, h + 0.98, z + 0.38], SOMBRA);
   if (k < huecos) for (const dy of [0.82, 0.5]) o.barra(NEGRO, 0.022, [cx + 0.12, h + 0.82, z], [cx + paso - 0.3, h + dy, z]);
  }
 }
 // La reja del transbordo, con lo oscuro detrás.
 const yp = y.sur - 3.4, zr0 = REJA.z0, zr1 = REJA.z1, xr = REJA.x;
 o.cara(CRISTAL, [[xr, yp, zr0], [xr, yp, zr1], [xr, yp + ALTO, zr1], [xr, yp + ALTO, zr0]], [1, 0, 0]);
 for (let z = zr0 + 0.1; z < zr1; z += 0.16) o.barra(NEGRO, 0.016, [xr + 0.15, yp, z], [xr + 0.15, yp + ALTO, z]);
 for (const h of [0.15, 1.2, 2.4]) o.barra(NEGRO, 0.03, [xr + 0.15, yp + h, zr0], [xr + 0.15, yp + h, zr1]);
 return o.geometria();
}

// ---------- los letreros ----------

const LETRAS = { w: 1024, fila: 64 }, TEXTOS = ['Noviciado', 'Línea 2 · Cuatro Caminos', 'Línea 2 · Las Rosas', 'Salida · Noviciado', 'Salida · Ministerio de Justicia', 'Líneas 3 y 10 · Plaza de España'];

/** Dónde va cada uno: qué dice, su centro, hacia dónde mira y lo que mide de ancho. */
export function letreros(n: Noviciado): { k: number; p: V; rumbo: number; ancho: number }[] {
 const { x, z0, z1, lado } = NAVE, a = n.y.anden, l: { k: number; p: V; rumbo: number; ancho: number }[] = [], d = 0.03;
 for (let z = z0 + 9; z < z1; z += 14) for (const s of [-1, 1]) l.push({ k: 0, p: [x + s * (lado - d), a + 1.72, z], rumbo: -s * Math.PI / 2, ancho: 2.6 });
 for (const s of [-1, 1]) {
  l.push({ k: 3, p: [x + s * 5, a + 2.98, z0 + d], rumbo: 0, ancho: 2.5 }, { k: 4, p: [x + s * 5, a + 2.98, z1 - d], rumbo: Math.PI, ancho: 2.5 });
  // Colgados delante de cada bajada: por la izquierda circulan los trenes, y al oeste van los de Cuatro Caminos.
  for (const [h, z, r] of [[n.y.norte, -8.05, Math.PI], [n.y.sur, 100.05, 0]]) l.push({ k: s < 0 ? 1 : 2, p: [x + s * 5, h + 2.45, z], rumbo: r, ancho: 2.7 });
 }
 l.push({ k: 5, p: [74.05, n.y.sur + 2.45, 102.5], rumbo: Math.PI / 2, ancho: 2.7 });
 return l;
}

function geometriaLetreros(n: Noviciado): THREE.BufferGeometry {
 const pos: number[] = [], nor: number[] = [], uv: number[] = [], filas = TEXTOS.length;
 for (const { k, p, rumbo, ancho } of letreros(n)) {
  const s = Math.sin(rumbo), c = Math.cos(rumbo), alto = 0.34;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(p[0] + (c * i * ancho) / 2, p[1] + (j * alto) / 2, p[2] - (s * i * ancho) / 2); nor.push(s, 0, c); uv.push((i + 1) / 2, 1 - (k + (1 - j) / 2) / filas); }
 }
 const g = new THREE.BufferGeometry();
 for (const [m, l, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]] as const) g.setAttribute(m, new THREE.Float32BufferAttribute(l, k));
 return g;
}

const lienzo = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** Solo en el navegador. */
function dibujarLetreros(): THREE.Texture {
 const c = lienzo(LETRAS.w, LETRAS.fila * 2 * TEXTOS.length), g = c.getContext('2d')!, h = LETRAS.fila * 2;
 g.textAlign = 'center'; g.textBaseline = 'middle';
 TEXTOS.forEach((t, k) => {
  g.fillStyle = AZUL; g.fillRect(0, k * h, LETRAS.w, h);
  g.fillStyle = BLANCO; g.font = `700 ${k ? 62 : 92}px Arial, Helvetica, "Liberation Sans", sans-serif`; g.fillText(t, LETRAS.w / 2, (k + 0.5) * h + 5, LETRAS.w - 40);
 });
 const t = new THREE.CanvasTexture(c);
 t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
 return t;
}

/** Una baldosa blanca con su junta; el centro es liso, para lo que no lleva. */
function dibujarBaldosa(): THREE.Texture {
 const c = lienzo(64, 64), g = c.getContext('2d')!;
 g.fillStyle = BLANCO; g.fillRect(0, 0, 64, 64);
 g.strokeStyle = '#b9c4e2'; g.lineWidth = 4; g.strokeRect(0, 0, 64, 64);
 const t = new THREE.CanvasTexture(c);
 t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
 return t;
}

export class Estacion {
 readonly raiz = new THREE.Group();
 private mallas: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];

 constructor(n: Noviciado) {
  this.raiz.name = 'noviciado';
  this.mallas = [
   new THREE.Mesh(geometriaEstacion(n), new THREE.MeshBasicMaterial({ map: dibujarBaldosa(), vertexColors: true })),
   new THREE.Mesh(geometriaLetreros(n), new THREE.MeshBasicMaterial({ map: dibujarLetreros() })),
  ];
  for (const m of this.mallas) { m.matrixAutoUpdate = false; this.raiz.add(m); }
 }

 dispose(): void {
  this.raiz.removeFromParent();
  for (const m of this.mallas) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }
 }
}
