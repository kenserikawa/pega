// El golpe de un coche contra el jugador: si lo toca, con cuánta fuerza y qué le pasa. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';

/** La forma con la que choca un coche: perfiles convexos (hacia delante, hacia arriba; en sentido antihorario) y su medio ancho. El suelo está en 0. */
export type Casco = { perfil: Punto[]; ancho: number }[];
/** Los lados de cada perfil: un punto y hacia dónde queda fuera (frente, arriba). Se calculan una vez. */
const LADOS = new WeakMap<Punto[], [number, number, number, number][]>();
function ladosDe(perfil: Punto[]) {
 let r = LADOS.get(perfil);
 if (!r) LADOS.set(perfil, r = perfil.map((a, i) => { const b = perfil[(i + 1) % perfil.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0], a[1], (b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }));
 return r;
}
// Por debajo llegan más abajo del suelo: el cuerpo no se cuela bajo las ruedas.
export const TURISMO: Casco = [
 { perfil: [[2.15, -0.5], [2.15, 0.5], [1.98, 0.72], [0.9, 0.92], [-1.95, 0.96], [-2.15, 0.7], [-2.15, -0.5]], ancho: 0.9 },
 { perfil: [[1, 0.88], [0.2, 1.4], [-1.05, 1.43], [-1.75, 0.9]], ancho: 0.72 },
];
/** La furgoneta del tráfico: las formas de SILUETAS[1] en turismo.ts. */
export const FURGONETA: Casco = [
 { perfil: [[2.15, -0.5], [2.15, 0.62], [2.02, 0.9], [1.5, 1.0], [-2.15, 1.0], [-2.15, -0.5]], ancho: 0.9 },
 { perfil: [[1.52, 0.96], [0.95, 1.82], [-2.08, 1.82], [-2.13, 0.96]], ancho: 0.8 },
];
export const PATRULLA: Casco = [
 { perfil: [[2.15, -0.5], [2.15, 0.96], [-2.15, 0.96], [-2.15, -0.5]], ancho: 0.9 },
 { perfil: [[0.85, 0.9], [0.85, 1.48], [-1.35, 1.48], [-1.35, 0.9]], ancho: 0.8 },
];
export type EnMarcha = { p: Punto; rumbo: number; velocidad: number };
export type Golpe = { kmh: number; normal: Punto; p: Punto };
export type Gravedad = 'empujon' | 'cojo' | 'muerto';

const MEDIO: Punto = [0.9, 2.15], ESQUINA = 0.35; // visto desde arriba: medio ancho, medio largo y el redondeo de las esquinas
const CUERPO = 0.27;
const SUBPASO = 0.08;                             // m entre dos comprobaciones: un fotograma largo no salta el choque
const EN_MARCHA = 0.5;                            // m/s hacia el jugador; por debajo, el coche es solo un obstáculo

export const gravedad = (kmh: number): Gravedad => (kmh < AJUSTES.atropello.empujon ? 'empujon' : kmh <= AJUSTES.atropello.muerte ? 'cojo' : 'muerto');

/** De los ejes del mundo a los del coche (lado, frente) y al revés; la rotación es su propia inversa. */
const girar = ([x, z]: Punto, rumbo: number): Punto => { const s = Math.sin(rumbo), c = Math.cos(rumbo); return [c * x - s * z, s * x + c * z]; };
const deshacer = ([l, f]: Punto, rumbo: number): Punto => { const s = Math.sin(rumbo), c = Math.cos(rumbo); return [c * l + s * f, c * f - s * l]; };

/** Distancia del punto (en ejes del coche) a su contorno redondeado, y hacia dónde queda fuera. */
function contorno([l, f]: Punto): { d: number; n: Punto } {
 const a = Math.abs(l) - MEDIO[0] + ESQUINA, b = Math.abs(f) - MEDIO[1] + ESQUINA, sl = Math.sign(l) || 1, sf = Math.sign(f) || 1;
 if (a > 0 && b > 0) { const h = Math.hypot(a, b) || 1; return { d: h - ESQUINA, n: [(sl * a) / h, (sf * b) / h] }; }
 return a > b ? { d: a - ESQUINA, n: [sl, 0] } : { d: b - ESQUINA, n: [0, sf] };
}

/**
 * ¿Toca el coche al jugador en este fotograma? El coche va de `antes` a `c` y el jugador está en p con velocidad v. Devuelve la
 * velocidad del golpe en km/h (0 si el coche no se le echa encima), hacia dónde lo empuja y dónde queda, ya sin pisarlo.
 */
export function choque(antes: { p: Punto; rumbo: number }, c: EnMarcha, p: Punto, v: Punto): Golpe | null {
 const dx = c.p[0] - antes.p[0], dz = c.p[1] - antes.p[1], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUBPASO));
 const giro = Math.atan2(Math.sin(c.rumbo - antes.rumbo), Math.cos(c.rumbo - antes.rumbo));
 for (let k = 1; k <= n; k++) {
  const q: Punto = [antes.p[0] + (dx * k) / n, antes.p[1] + (dz * k) / n], rumbo = antes.rumbo + (giro * k) / n;
  const local = girar([p[0] - q[0], p[1] - q[1]], rumbo), x = contorno(local);
  if (x.d >= CUERPO) continue;
  const normal = deshacer(x.n, rumbo), coche = c.velocidad * (Math.sin(rumbo) * normal[0] + Math.cos(rumbo) * normal[1]);
  // De refilón, con la esquina, el cuerpo sale girado y se lleva menos.
  const borde = Math.max(0, Math.min(1, (Math.abs(local[0]) - 0.55) / 0.35)), parte = 1 - (1 - AJUSTES.atropello.refilon) * borde;
  // Lo que cuenta es cuánto se acercan: correr hacia él suma y huir resta.
  const contra = -(v[0] * normal[0] + v[1] * normal[1]);
  // Donde deja al jugador se mide con el coche ya en su sitio de este fotograma.
  const fin = girar([p[0] - c.p[0], p[1] - c.p[1]], c.rumbo), frente = x.n[1] > 0.5;
  let sale = contorno(fin);
  if (frente && fin[1] < MEDIO[1] + CUERPO && Math.abs(fin[0]) < MEDIO[0] + CUERPO) sale = { d: fin[1] - MEDIO[1], n: [0, 1] };
  const falta = Math.max(0, CUERPO + 1e-3 - sale.d), fuera = deshacer(sale.n, c.rumbo);
  return { kmh: coche > EN_MARCHA ? Math.max(0, coche + contra) * parte * 3.6 : 0, normal, p: [p[0] + fuera[0] * falta, p[1] + fuera[1] * falta] };
 }
 return null;
}

/** Si la bola de radio r en (lado, alto, frente), en ejes del coche, se mete en él: cuánto y hacia dónde sale. */
export function dentroDelCasco(casco: Casco, lado: number, alto: number, frente: number, r: number): { hondo: number; n: [number, number, number] } | null {
 let mejor: { hondo: number; n: [number, number, number] } | null = null;
 for (const { perfil, ancho } of casco) {
  let d = Math.abs(lado) - ancho, n: [number, number, number] = [Math.sign(lado) || 1, 0, 0];
  if (d >= r) continue;
  for (const [f0, a0, nf, na] of ladosDe(perfil)) {
   const e = (frente - f0) * nf + (alto - a0) * na;
   if (e > d) { d = e; n = [0, na, nf]; }
   if (d >= r) break;
  }
  if (d < r && (!mejor || r - d > mejor.hondo)) mejor = { hondo: r - d, n };
 }
 return mejor;
}
