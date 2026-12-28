// El minimapa de la calle: qué calle es esta, qué sale en él y cómo se pinta. Lo de delante queda arriba.
import type { Calle, Edificio, Punto } from '../../datos/lib/tipos.ts';
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import { CASILLA, type Recinto } from '../../datos/lib/recintos.ts';
import { AMARILLO, BLANCO, CANTO, NEGRO, PRIVADO, TINTA } from './paleta.ts';

/** Metros del centro al borde. */
export const ALCANCE = 75;
const SOBRA = 45;       // m de plano ya pintado alrededor: hasta andarlos no se vuelve a pintar
const LEJOS = 35;       // más lejos de cualquier eje que esto, no se dice ninguna calle
const CAMBIO = 3;       // m que otra calle tiene que estar más cerca para cambiar el nombre: en los cruces no baila
const ROJO = '#d3122c', AZUL = '#1a3fd6';

/** `mira`: hacia dónde mira la cámara. `cuerpo`: hacia dónde va el muñeco. `policias`: solo los que te persiguen. */
export type EnMapa = { p: Punto; mira: number; cuerpo: number; bicis: Punto[]; policias: Punto[] };
export type Plano = { edificios: Edificio[]; limite: Punto[]; recintos: Recinto[] };

/** La calle en la que se está: la del eje más cercano, sin cambiar de `antes` por poco. */
export function calleEn(calles: Calle[], p: Punto, antes: string | null = null): string | null {
 let mejor: string | null = null, d = LEJOS, dAntes = Infinity;
 for (const { nombre, eje } of calles) {
  if (!nombre) continue;
  for (let i = 0; i + 1 < eje.length; i++) {
   const x = distanciaASegmento(p, eje[i], eje[i + 1]);
   if (x < d) { d = x; mejor = nombre; }
   if (nombre === antes && x < dAntes) dAntes = x;
  }
 }
 return dAntes < LEJOS && dAntes - d < CAMBIO ? antes : mejor;
}

/** Dónde cae `q` en el mapa, en metros desde el centro (x a la derecha, y hacia abajo), con lo que se mira arriba. */
export function enElMapa(p: Punto, mira: number, q: Punto): Punto {
 const x = q[0] - p[0], z = q[1] - p[1], s = Math.sin(mira), c = Math.cos(mira);
 return [z * s - x * c, -x * s - z * c];
}

/** Lo que cae fuera se queda en el borde, en su dirección. */
export function alBorde(q: Punto, radio: number): Punto {
 const d = Math.hypot(q[0], q[1]);
 return d > radio ? [(q[0] * radio) / d, (q[1] * radio) / d] : q;
}

type Caja = { e: Edificio; x0: number; z0: number; x1: number; z1: number };

export class Minimapa {
 private g: CanvasRenderingContext2D;
 private trozo = document.createElement('canvas');
 private centro: Punto | null = null;
 private escala = 0;
 private cajas: Caja[];
 private lienzo: HTMLCanvasElement;
 private plano: Plano;

 constructor(lienzo: HTMLCanvasElement, plano: Plano) {
  this.lienzo = lienzo;
  this.plano = plano;
  this.g = lienzo.getContext('2d')!;
  this.cajas = plano.edificios.map(e => {
   const c = { e, x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
   for (const [x, z] of e.planta) { c.x0 = Math.min(c.x0, x); c.z0 = Math.min(c.z0, z); c.x1 = Math.max(c.x1, x); c.z1 = Math.max(c.z1, z); }
   return c;
  });
 }

 /** El plano de alrededor, con el norte arriba: se pinta una vez y luego solo se gira y se mueve. */
 private pintarTrozo(p: Punto) {
  const r = ALCANCE + SOBRA, k = this.escala, [cx, cz] = (this.centro = [p[0], p[1]]);
  const lado = Math.ceil(2 * r * k), g = this.trozo.getContext('2d')!;
  this.trozo.width = this.trozo.height = lado;
  const poligono = (a: Punto[]) => { a.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); };
  g.fillStyle = CANTO;
  g.fillRect(0, 0, lado, lado);
  g.setTransform(k, 0, 0, k, (r - cx) * k, (r - cz) * k);
  g.fillStyle = BLANCO;
  g.beginPath(); poligono(this.plano.limite); g.fill();
  g.fillStyle = PRIVADO;
  // Cada fila va en casillas: cuántas de fuera, cuántas de dentro, y así (recintos.ts).
  for (const { x0, z0, filas } of this.plano.recintos) filas.forEach((f, j) => {
   const z = (z0 + j) * CASILLA;
   if (Math.abs(z - cz) > r) return;
   for (let i = 0, x = x0; i + 1 < f.length; x += f[i] + f[i + 1], i += 2) g.fillRect((x + f[i] - 0.5) * CASILLA, z - CASILLA / 2, f[i + 1] * CASILLA, CASILLA * 1.2);
  });
  g.fillStyle = TINTA;
  g.beginPath();
  for (const { e, x0, z0, x1, z1 } of this.cajas) {
   if (x1 < cx - r || x0 > cx + r || z1 < cz - r || z0 > cz + r) continue;
   poligono(e.planta);
  }
  g.fill(); g.fill(); // la segunda vez tapa las rendijas entre casas pegadas
 }

 /** `t`: segundos, para el parpadeo de la policía; null sin movimiento. */
 dibujar(x: EnMapa, t: number | null) {
  const px = Math.round(this.lienzo.clientWidth * Math.min(3, devicePixelRatio || 1));
  if (!px) return;
  if (this.lienzo.width !== px) this.lienzo.width = this.lienzo.height = px;
  const R = px / 2, k = R / ALCANCE, g = this.g, u = px / 132; // u: un píxel de interfaz con el mapa a 132
  if (this.escala !== k || !this.centro || Math.hypot(x.p[0] - this.centro[0], x.p[1] - this.centro[1]) > SOBRA) { this.escala = k; this.pintarTrozo(x.p); }
  const [cx, cz] = this.centro!, r = ALCANCE + SOBRA;
  g.setTransform(1, 0, 0, 1, R, R);
  g.clearRect(-R, -R, px, px);
  g.save();
  g.beginPath(); g.arc(0, 0, R, 0, 2 * Math.PI); g.clip();
  g.fillStyle = CANTO;
  g.fillRect(-R, -R, px, px);
  g.rotate(x.mira - Math.PI);
  g.drawImage(this.trozo, (cx - r - x.p[0]) * k, (cz - r - x.p[1]) * k);
  g.restore();

  const punto = ([a, b]: Punto, radio: number, relleno: string, borde: string) => {
   g.beginPath(); g.arc(a, b, radio * u, 0, 2 * Math.PI);
   g.fillStyle = relleno; g.fill(); g.strokeStyle = borde; g.lineWidth = 1.5 * u; g.stroke();
  };
  const en = (q: Punto): Punto => { const [a, b] = enElMapa(x.p, x.mira, q); return [a * k, b * k]; };
  for (const b of x.bicis) { const q = en(b); if (Math.hypot(q[0], q[1]) < R) punto(q, 3.2, AMARILLO, NEGRO); }

  const n = alBorde(en([x.p[0], x.p[1] - 1e4]), R - 9 * u);
  punto(n, 7, BLANCO, TINTA);
  g.fillStyle = TINTA; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${10 * u}px ui-monospace,Consolas,monospace`;
  g.fillText('N', n[0], n[1] + 0.5 * u);

  // Los que te persiguen se ven siempre: si están lejos, en el borde.
  x.policias.forEach((q, i) => punto(alBorde(en(q), R - 7 * u), 5, (t === null ? i : Math.floor(t * 4) + i) % 2 ? AZUL : ROJO, BLANCO));

  g.save();
  g.rotate(x.mira - x.cuerpo);
  g.beginPath(); g.moveTo(0, -9 * u); g.lineTo(6.5 * u, 7 * u); g.lineTo(0, 3.5 * u); g.lineTo(-6.5 * u, 7 * u); g.closePath();
  g.lineJoin = 'round'; g.strokeStyle = NEGRO; g.lineWidth = 3.5 * u; g.stroke();
  g.fillStyle = AMARILLO; g.fill();
  g.restore();
 }
}
