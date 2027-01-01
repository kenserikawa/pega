// El minimapa de la calle: qué calle es esta, qué sale en él y cómo se pinta. Lo de delante queda arriba.
import type { Calle, Edificio, Punto } from '../../datos/lib/tipos.ts';
import { dentro, distanciaASegmento } from '../../datos/lib/plano.ts';
import { CASILLA, type Recinto } from '../../datos/lib/recintos.ts';
import { CREWS, type Crew, crewActiva, inicial } from '../comun/crews.ts';
import { type Clase, esPatinete } from './vehiculos.ts';
import { AMARILLO, AZUL_GRIS, BLANCO, CALZADA, CANTO, NEGRO, PRIVADO, ROJO, SOMBRA, TINTA } from './paleta.ts';
import { apunto } from './pendientes.ts';
import { COLOR_SEDE, DIBUJO_SEDE, type TipoSede } from './sedes.ts';

/** Metros del centro al borde. */
export const ALCANCE = 75;
const SOBRA = 45;       // m de plano ya pintado alrededor: hasta andarlos no se vuelve a pintar
const LEJOS = 35;       // más lejos de cualquier eje que esto, no se dice ninguna calle
const CAMBIO = 3;       // m que otra calle tiene que estar más cerca para cambiar el nombre: en los cruces no baila
const AZUL = '#1a3fd6';

/** Una comisaría o un hospital. */
export type EnSuSitio = { p: Punto; tipo: TipoSede };
/** `mira`: hacia dónde mira la cámara. `cuerpo`: hacia dónde va el muñeco. `policias`: solo los que te persiguen. */
export type EnMapa = { p: Punto; mira: number; cuerpo: number; bicis: { p: Punto; clase: Clase }[]; policias: Punto[]; sedes: EnSuSitio[]; aMedias: AMedias[]; /** Tus piezas famosas. */ famosas?: { p: Punto }[];
 /** Los demás jugadores de los que ya se sabe por dónde van. */
 jugadores: OtroJugador[];
 /** Bajo tierra: lo que se pisa, en vez del barrio. */
 planta?: readonly { clase: string; planta: Punto[] }[] };
/** `cuerpo`: hacia dónde va. */
export type OtroJugador = { p: Punto; cuerpo: number };
/** Una pieza empezada: lo que lleva, de 0 a 1, y los segundos que le quedan. */
export type AMedias = { p: Punto; valor: number; queda: number };
export type Plano = { edificios: Edificio[]; limite: Punto[]; recintos: Recinto[]; monumentos: SitioMonumento[]; metros: readonly Punto[]; calles: Calle[];
 /** El pie de cada escalera de incendios. */
 escaleras: readonly Punto[] };
/** `fuente`: lleva el dibujo de una fuente y no el de un busto. */
export type SitioMonumento = { p: Punto; fuente: boolean };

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

const cajasDe = (edificios: Edificio[]): Caja[] => edificios.map(e => {
 const c = { e, x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
 for (const [x, z] of e.planta) { c.x0 = Math.min(c.x0, x); c.z0 = Math.min(c.z0, z); c.x1 = Math.max(c.x1, x); c.z1 = Math.max(c.z1, z); }
 return c;
});

/** El plano, con el norte arriba, desde la esquina (x0, z0) hasta llenar `g`, a `k` píxeles por metro. `recorta`: solo el barrio, sin las casas de fuera. */
function pintarSuelo(g: CanvasRenderingContext2D, plano: Plano, cajas: Caja[], x0: number, z0: number, k: number, recorta = false, duenas: Record<string, string> = {}) {
 const { width, height } = g.canvas, x1 = x0 + width / k, z1 = z0 + height / k;
 const poligono = (a: Punto[]) => { a.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); };
 g.setTransform(1, 0, 0, 1, 0, 0);
 g.fillStyle = CANTO;
 g.fillRect(0, 0, width, height);
 g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k);
 g.fillStyle = BLANCO;
 g.beginPath(); poligono(plano.limite); g.fill();
 if (recorta) { g.save(); g.clip(); }
 g.fillStyle = PRIVADO;
 // Cada fila va en casillas: cuántas de fuera, cuántas de dentro, y así (recintos.ts).
 for (const r of plano.recintos) r.filas.forEach((f, j) => {
  const z = (r.z0 + j) * CASILLA;
  if (z < z0 - CASILLA || z > z1 + CASILLA) return;
  for (let i = 0, x = r.x0; i + 1 < f.length; x += f[i] + f[i + 1], i += 2) g.fillRect((x + f[i] - 0.5) * CASILLA, z - CASILLA / 2, f[i + 1] * CASILLA, CASILLA * 1.2);
 });
 tenirCalles(g, plano.calles, duenas);
 g.fillStyle = TINTA;
 g.beginPath();
 for (const c of cajas) if (c.x1 >= x0 && c.x0 <= x1 && c.z1 >= z0 && c.z0 <= z1) poligono(c.e.planta);
 g.fill(); g.fill(); // la segunda vez tapa las rendijas entre casas pegadas
 if (recorta) g.restore();
}

/** El color con el que se tiñe la calle de cada crew. */
export const TINTE: Record<string, string> = Object.fromEntries(CREWS.map(c => [c.id, c.color]));
const CORTA = 30; // m: en un trozo más corto que este no cabe otra chapa
const largoDe = (eje: Punto[]) => eje.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - eje[i - 1][0], q[1] - eje[i - 1][1]) : 0), 0);

/** El punto de la calle a esa parte de su largo, de 0 a 1. */
function aLoLargo(eje: Punto[], parte: number): Punto {
 let falta = largoDe(eje) * parte;
 for (let i = 1; i < eje.length; i++) {
  const [a, b] = [eje[i - 1], eje[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (d > 0 && falta <= d) return [a[0] + ((b[0] - a[0]) * falta) / d, a[1] + ((b[1] - a[1]) * falta) / d];
  falta -= d;
 }
 return eje[eje.length - 1];
}
/** Si una chapa en `q` pisaría un nombre, a `k` px por metro. */
const pisa = (q: Punto, { p, giro, ancho }: Letrero, k: number): boolean => {
 const dx = (q[0] - p[0]) * k, dz = (q[1] - p[1]) * k, c = Math.cos(giro), s = Math.sin(giro);
 return Math.abs(dx * c + dz * s) < ancho / 2 + 9 && Math.abs(dz * c - dx * s) < 14;
};

/** Dónde va la inicial de la crew en cada calle con dueña: en mitad de cada trozo que no sea muy corto, o más allá si ahí hay un nombre. */
export function chapasDeCalles(calles: Calle[], duenas: Record<string, string>, nombres: Letrero[] = [], k = 1): { p: Punto; crew: Crew }[] {
 return calles.flatMap(({ nombre, eje }) => {
  const crew = crewActiva(duenas[nombre]);
  if (!crew || largoDe(eje) < CORTA) return [];
  const sitios = [0.5, 0.25, 0.75, 0.12, 0.88].map(x => aLoLargo(eje, x));
  return [{ p: sitios.find(q => !nombres.some(l => pisa(q, l, k))) ?? sitios[0], crew }];
 });
}
/** Tiñe la calzada de las calles con dueña; las casas van encima. */
function tenirCalles(g: CanvasRenderingContext2D, calles: Calle[], duenas: Record<string, string>) {
 g.lineJoin = g.lineCap = 'round';
 for (const { nombre, eje, ancho } of calles) {
  const crew = crewActiva(duenas[nombre]);
  if (!crew) continue;
  g.beginPath(); eje.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
  g.strokeStyle = TINTE[crew.id]; g.lineWidth = Math.max(5, ancho); g.stroke();
 }
}
/** La inicial, con el color de su crew de fondo: negra o blanca, la que se lea. */
function chapaCrew(g: CanvasRenderingContext2D, q: Punto, crew: Crew, radio: number, u: number) {
 punto(g, q, radio, crew.color, BLANCO, u);
 g.fillStyle = crew.color === NEGRO ? BLANCO : NEGRO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${radio * 1.35 * u}px ui-monospace,Consolas,monospace`;
 g.fillText(inicial(crew), q[0], q[1] + 0.5 * u);
}
const iguales = (a: Record<string, string>, b: Record<string, string>) => a === b || (Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v));

function punto(g: CanvasRenderingContext2D, [a, b]: Punto, radio: number, relleno: string, borde: string, u: number) {
 g.beginPath(); g.arc(a, b, radio * u, 0, 2 * Math.PI);
 g.fillStyle = relleno; g.fill(); g.strokeStyle = borde; g.lineWidth = 1.5 * u; g.stroke();
}

/** Una bici de lado, centrada en el origen: ruedas, cuadro, sillín y manillar. En la de reparto, además, la mochila detrás. Cabe en RADIO_BICI. */
export const DIBUJO_BICI = 'M-9.1 2.8a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0M1.9 2.8a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0M-5.5 2.8L-2.4 -2.6H3.9L-0.4 2.8H-5.5M-0.4 2.8L-2.9 -4.4M-4.6 -4.6H-1.2M5.5 2.8L3.4 -5.2H6.3';
export const DIBUJO_MOCHILA = 'M-9.6 -7H-4.7V-1.5H-9.6Z';
/** Un patinete de lado: las ruedas, la tabla, el mástil y el manillar. */
export const DIBUJO_PATINETE = 'M-8.4 4.6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M4 4.6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M-4.4 3.4H3.4L5.6 1.6L3.2 -6.6M0.8 -6.9H5.4';
export const RADIO_BICI = 12;

/** La chapa amarilla con la bici dentro. `radio`, en píxeles de interfaz. */
function chapaBici(g: CanvasRenderingContext2D, q: Punto, clase: Clase, radio: number, u: number) {
 punto(g, q, radio, AMARILLO, NEGRO, u);
 const e = (radio * u) / RADIO_BICI;
 g.save();
 g.translate(q[0], q[1]); g.scale(e, e);
 g.lineWidth = 1.7; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = NEGRO;
 g.stroke(new Path2D(esPatinete(clase) ? DIBUJO_PATINETE : DIBUJO_BICI));
 if (clase === 'reparto') { const m = new Path2D(DIBUJO_MOCHILA); g.fillStyle = ROJO; g.fill(m); g.lineWidth = 1; g.stroke(m); }
 g.restore();
}

/** Las que caen dentro del minimapa estando en `p`. */
export const chapasCerca = <T extends { p: Punto }>(p: Punto, l: readonly T[]): T[] => l.filter(x => Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) < ALCANCE);

/** Las que salen en el minimapa: las de alrededor y, si no hay ninguna, la más cercana, en el borde. */
export function aMediasEnMinimapa(p: Punto, l: AMedias[]): (AMedias & { borde: boolean })[] {
 const d = (x: AMedias) => Math.hypot(x.p[0] - p[0], x.p[1] - p[1]), cerca = l.filter(x => d(x) < ALCANCE);
 if (cerca.length || !l.length) return cerca.map(x => ({ ...x, borde: false }));
 return [{ ...l.reduce((a, b) => (d(b) < d(a) ? b : a)), borde: true }];
}

export function textoAMedias({ valor, queda }: Pick<AMedias, 'valor' | 'queda'>): string {
 const s = Math.ceil(queda);
 return `${Math.floor(valor * 100 + 1e-9)} % · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Un pincel, centrado en el origen. Cabe en RADIO_BICI. */
export const DIBUJO_PINCEL = 'M7.5 -7.5L-0.5 0.5M-1.5 -1.2C-5 -1.2 -4.5 3 -7.5 6.5C-3 7.5 2 6 1.5 2Z';
/** La chapa de una pieza a medias. `t`: segundos, para el parpadeo cuando le queda poco; null sin movimiento: entonces, el borde rojo. */
function chapaAMedias(g: CanvasRenderingContext2D, q: Punto, x: AMedias, radio: number, u: number, t: number | null) {
 const poco = apunto(x);
 if (poco && t !== null && Math.floor(t * 4) % 2) return;
 punto(g, q, radio, AMARILLO, poco ? ROJO : NEGRO, u);
 const e = (radio * u) / RADIO_BICI;
 g.save();
 g.translate(q[0], q[1]); g.scale(e, e);
 g.lineWidth = 2.4; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = g.fillStyle = NEGRO;
 const d = new Path2D(DIBUJO_PINCEL); g.fill(d); g.stroke(d);
 g.restore();
}

/** La chapa de una comisaría o de un hospital, con el color y el dibujo de su rótulo. */
function chapaSede(g: CanvasRenderingContext2D, q: Punto, tipo: TipoSede, radio: number, u: number) {
 punto(g, q, radio, COLOR_SEDE[tipo], BLANCO, u);
 const e = (radio * u) / 14;
 g.save();
 g.translate(q[0], q[1]); g.scale(e, e);
 g.fillStyle = BLANCO; g.fill(new Path2D(DIBUJO_SEDE[tipo]));
 g.restore();
}

/** Un busto en su pedestal, centrado en el origen. Cabe en RADIO_BICI. */
export const DIBUJO_MONUMENTO = 'M-2.6 -4.8a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0ZM-5 2.2C-5 -1.2 -2.6 -1.9 0 -1.9S5 -1.2 5 2.2ZM-3.2 3.4H3.2V5.6H5V7.8H-5V5.6H-3.2Z';
/** Una fuente: el agua, a trazos (dos chorros que caen a los lados), y el pilón, relleno. Cabe en RADIO_BICI. */
export const DIBUJO_AGUA = 'M0 3V-3.5C0 -8 -6 -8 -6 -1.5M0 -3.5C0 -8 6 -8 6 -1.5', DIBUJO_PILON = 'M-8 2.5H8L5.5 7.5H-5.5Z';
/** La chapa de un monumento o de una fuente: blanca, que el amarillo es de lo que se usa. */
function chapaMonumento(g: CanvasRenderingContext2D, q: Punto, fuente: boolean, radio: number, u: number) {
 punto(g, q, radio, BLANCO, NEGRO, u);
 const e = (radio * u) / RADIO_BICI;
 g.save();
 g.translate(q[0], q[1]); g.scale(e, e);
 g.fillStyle = g.strokeStyle = TINTA; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round';
 g.fill(new Path2D(fuente ? DIBUJO_PILON : DIBUJO_MONUMENTO));
 if (fuente) g.stroke(new Path2D(DIBUJO_AGUA));
 g.restore();
}

/** Una estrella: una pieza tuya que fotografían los turistas. Cabe en RADIO_BICI. */
export const DIBUJO_FAMOSA = 'M0 -7.4L2.1 -2.6L7.2 -2.2L3.3 1.2L4.5 6.3L0 3.5L-4.5 6.3L-3.3 1.2L-7.2 -2.2L-2.1 -2.6Z';
function chapaFamosa(g: CanvasRenderingContext2D, q: Punto, radio: number, u: number) {
 punto(g, q, radio, BLANCO, NEGRO, u);
 const e = (radio * u) / RADIO_BICI;
 g.save();
 g.translate(q[0], q[1]); g.scale(e, e);
 g.fillStyle = TINTA; g.fill(new Path2D(DIBUJO_FAMOSA));
 g.restore();
}

/** Una escalera de mano: los dos largueros y tres peldaños. Cabe en RADIO_BICI. */
export const DIBUJO_ESCALERA = 'M-3.5 -8V8M3.5 -8V8M-3.5 -4.5H3.5M-3.5 0H3.5M-3.5 4.5H3.5';
/** Una escalera de incendios: sin chapa, solo el dibujo en azul grisáceo sobre un filo blanco, para que no compita con lo demás. */
function marcaEscalera(g: CanvasRenderingContext2D, q: Punto, radio: number, u: number) {
 const e = (radio * u) / RADIO_BICI, d = new Path2D(DIBUJO_ESCALERA);
 g.save();
 g.translate(q[0], q[1]); g.scale(e, e);
 g.lineCap = g.lineJoin = 'round';
 g.strokeStyle = BLANCO; g.lineWidth = 4.2; g.stroke(d);
 g.strokeStyle = AZUL_GRIS; g.lineWidth = 1.9; g.stroke(d);
 g.restore();
}

/** El rombo del metro y su banda, centrados en el origen. Caben en RADIO_BICI. */
export const DIBUJO_METRO = 'M0 -11L11 0L0 11L-11 0Z', BANDA_METRO = 'M-12 -3.2H12V3.2H-12Z', COLOR_METRO = { rombo: ROJO, banda: AZUL };
function chapaMetro(g: CanvasRenderingContext2D, q: Punto, radio: number, u: number) {
 const e = (radio * u) / RADIO_BICI;
 g.save();
 g.translate(q[0], q[1]); g.scale(e, e);
 g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = BLANCO;
 for (const [d, color] of [[DIBUJO_METRO, COLOR_METRO.rombo], [BANDA_METRO, COLOR_METRO.banda]]) { const x = new Path2D(d); g.stroke(x); g.fillStyle = color; g.fill(x); }
 g.restore();
}

/** Un jugador: tú, la flecha amarilla, y los demás, blanca. Girada `giro` desde arriba. */
function flecha(g: CanvasRenderingContext2D, q: Punto, giro: number, u: number, color = AMARILLO) {
 g.save();
 g.translate(q[0], q[1]); g.rotate(giro);
 g.beginPath(); g.moveTo(0, -9 * u); g.lineTo(6.5 * u, 7 * u); g.lineTo(0, 3.5 * u); g.lineTo(-6.5 * u, 7 * u); g.closePath();
 g.lineJoin = 'round'; g.strokeStyle = NEGRO; g.lineWidth = 3.5 * u; g.stroke();
 g.fillStyle = color; g.fill();
 g.restore();
}

/** Otro jugador: su flecha blanca sobre negro, que en blanco sola se pierde en las calles. */
function chapaJugador(g: CanvasRenderingContext2D, q: Punto, giro: number, radio: number, u: number) {
 punto(g, q, radio, NEGRO, BLANCO, u);
 flecha(g, q, giro, (radio * u) / RADIO_BICI, BLANCO);
}

/** La estación por dentro: lo que se pisa, en claro, y las vías más oscuras. */
function pintarPlanta(g: CanvasRenderingContext2D, l: NonNullable<EnMapa['planta']>, [px, pz]: Punto, k: number, u: number) {
 g.lineJoin = 'round';
 const traza = (q: Punto[]) => { g.beginPath(); for (const [x, z] of q) g.lineTo((x - px) * k, (z - pz) * k); g.closePath(); };
 g.strokeStyle = TINTA; g.lineWidth = 3 * u;
 for (const { planta } of l) { traza(planta); g.stroke(); }
 for (const { clase, planta } of l) { g.fillStyle = clase === 'via' ? CALZADA : clase === 'escalera' || clase === 'boca' ? SOMBRA : BLANCO; traza(planta); g.fill(); }
}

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
  this.cajas = cajasDe(plano.edificios);
 }

 private duenas: Record<string, string> = {};
 private chapas: { p: Punto; crew: Crew }[] = [];
 /** De qué crew es cada calle. Si no cambia nada no se vuelve a pintar; devuelve si ha cambiado. */
 tenir(duenas: Record<string, string>): boolean {
  if (iguales(duenas, this.duenas)) return false;
  this.duenas = duenas; this.chapas = chapasDeCalles(this.plano.calles, duenas); this.centro = null;
  return true;
 }

 /** El plano de alrededor, con el norte arriba: se pinta una vez y luego solo se gira y se mueve. */
 private pintarTrozo(p: Punto) {
  const r = ALCANCE + SOBRA, k = this.escala;
  this.centro = [p[0], p[1]];
  this.trozo.width = this.trozo.height = Math.ceil(2 * r * k);
  pintarSuelo(this.trozo.getContext('2d')!, this.plano, this.cajas, p[0] - r, p[1] - r, k, false, this.duenas);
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
  if (x.planta) pintarPlanta(g, x.planta, x.p, k, u); else g.drawImage(this.trozo, (cx - r - x.p[0]) * k, (cz - r - x.p[1]) * k);
  g.restore();

  const en = (q: Punto): Punto => { const [a, b] = enElMapa(x.p, x.mira, q); return [a * k, b * k]; };
  for (const p of x.planta ? [] : this.plano.escaleras) { const q = en(p); if (Math.hypot(q[0], q[1]) < R) marcaEscalera(g, q, 8, u); }
  for (const c of x.planta ? [] : this.chapas) if (Math.hypot(c.p[0] - x.p[0], c.p[1] - x.p[1]) < ALCANCE) chapaCrew(g, en(c.p), c.crew, 6.5, u);
  for (const m of x.planta ? [] : this.plano.monumentos) { const q = en(m.p); if (Math.hypot(q[0], q[1]) < R) chapaMonumento(g, q, m.fuente, 9.5, u); }
  for (const p of this.plano.metros) { const q = en(p); if (Math.hypot(q[0], q[1]) < R) chapaMetro(g, q, 9.5, u); }
  if (!x.planta) for (const s of chapasCerca(x.p, x.sedes)) chapaSede(g, en(s.p), s.tipo, 9.5, u);
  for (const b of x.planta ? [] : x.bicis) { const q = en(b.p); if (Math.hypot(q[0], q[1]) < R) chapaBici(g, q, b.clase, 9.5, u); }

  for (const f of x.planta ? [] : chapasCerca(x.p, x.famosas ?? [])) chapaFamosa(g, en(f.p), 9, u);
  for (const m of x.planta ? [] : aMediasEnMinimapa(x.p, x.aMedias)) chapaAMedias(g, m.borde ? alBorde(en(m.p), R - 10 * u) : en(m.p), m, 9.5, u, t);

  const n = alBorde(en([x.p[0], x.p[1] - 1e4]), R - 9 * u);
  punto(g, n, 7, BLANCO, TINTA, u);
  g.fillStyle = TINTA; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${10 * u}px ui-monospace,Consolas,monospace`;
  g.fillText('N', n[0], n[1] + 0.5 * u);

  for (const o of x.planta ? [] : chapasCerca(x.p, x.jugadores)) chapaJugador(g, en(o.p), x.mira - o.cuerpo, 8, u);
  // Los que te persiguen se ven siempre: si están lejos, en el borde.
  x.policias.forEach((q, i) => punto(g, alBorde(en(q), R - 7 * u), 5, (t === null ? i : Math.floor(t * 4) + i) % 2 ? AZUL : ROJO, BLANCO, u));

  flecha(g, [0, 0], x.mira - x.cuerpo, u);
 }
}

// ---------- el mapa ampliado ----------

const POR_METRO = 0.9;      // px de interfaz por metro, como poco: en el móvil el barrio no cabe entero y se arrastra
const LETRA = 11, AIRE = 14; // px: el tamaño de los nombres y lo que se dejan entre sí
const OTRA_VEZ = 420;       // px entre dos letreros de la misma calle
const LADO_MAX = 4000;      // px del plano pintado: más, algunos móviles no lo dan

/** `ancho`: lo que ocupa, en px. */
export type Letrero = { nombre: string; p: Punto; giro: number; ancho: number };

/** Los nombres que caben a `k` px por metro, sobre su calle y sin pisarse; las calles más largas, primero. `mide`: lo que ocupa un texto, en px. */
export function letreros(calles: Calle[], k: number, mide: (t: string) => number): Letrero[] {
 const largo = (c: Calle) => c.eje.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - c.eje[i - 1][0], q[1] - c.eje[i - 1][1]) : 0), 0);
 const porNombre = new Map<string, { c: Calle; l: number }[]>();
 for (const c of calles) if (c.nombre && c.eje.length > 1) porNombre.set(c.nombre, [...(porNombre.get(c.nombre) ?? []), { c, l: largo(c) }]);
 const grupos = [...porNombre].map(([nombre, trozos]) => ({ nombre, trozos: trozos.sort((a, b) => b.l - a.l), total: trozos.reduce((s, t) => s + t.l, 0) })).sort((a, b) => b.total - a.total);
 const puestos: Punto[] = [], salen: Letrero[] = [];
 for (const { nombre: entero, trozos, total } of grupos) {
  const nombre = entero.replace(/^Calle /, 'C. '), w = mide(nombre), suyos: Punto[] = [];
  if (w > total * k * 1.2) continue;
  for (const { c: { eje } } of trozos) {
   const a = eje[0], b = eje[eje.length - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
   if (d < 1) continue;
   const i = Math.floor((eje.length - 1) / 2), p: Punto = [(eje[i][0] + eje[i + 1][0]) / 2, (eje[i][1] + eje[i + 1][1]) / 2];
   if (suyos.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) * k < OTRA_VEZ)) continue;
   let giro = Math.atan2(b[1] - a[1], b[0] - a[0]);
   if (giro > Math.PI / 2) giro -= Math.PI; else if (giro <= -Math.PI / 2) giro += Math.PI; // nunca boca abajo
   const n = Math.ceil(w / LETRA), ocupa = Array.from({ length: n + 1 }, (_, j): Punto => { const s = (j / n - 0.5) * w; return [p[0] * k + s * Math.cos(giro), p[1] * k + s * Math.sin(giro)]; });
   if (ocupa.some(o => puestos.some(q => Math.hypot(o[0] - q[0], o[1] - q[1]) < AIRE))) continue;
   puestos.push(...ocupa); suyos.push(p); salen.push({ nombre, p, giro, ancho: w });
  }
 }
 return salen;
}

/** Hasta dónde se puede arrastrar: el centro de la vista, sin salirse del barrio; si en un lado cabe entero, centrado en él. */
export function centrar(c: number, desde: number, hasta: number, visible: number): number {
 return hasta - desde <= visible ? (desde + hasta) / 2 : Math.max(desde + visible / 2, Math.min(hasta - visible / 2, c));
}

const HOLGURA = 0.4; // de la pantalla: lo que se puede arrastrar más allá de cada borde del barrio

/** Dónde queda el centro de la vista en un eje: hasta un trozo de pantalla más allá del barrio. Si cabe entero, centrado hasta que se arrastra. */
export function encajarVista(c: number, desde: number, hasta: number, visible: number, arrastrado: boolean): number {
 return !arrastrado && hasta - desde <= visible ? (desde + hasta) / 2 : centrar(c, desde - HOLGURA * visible, hasta + HOLGURA * visible, visible);
}

/** El barrio a pantalla completa, con el norte arriba y los nombres de las calles. Se dibuja al abrirlo, al arrastrarlo y al cambiar de tamaño. */
export class MapaGrande {
 private lienzo: HTMLCanvasElement;
 private plano: Plano;
 private fondo = document.createElement('canvas');
 private caja: { x0: number; z0: number; x1: number; z1: number };
 private centro: Punto;
 private k = 0;            // px de interfaz por metro
 private pintado = 0;      // px del fondo por metro
 private duenas: Record<string, string> = {};
 private chapas: { p: Punto; crew: Crew }[] = [];

 constructor(lienzo: HTMLCanvasElement, plano: Plano, centro: Punto) {
  this.lienzo = lienzo; this.plano = plano; this.centro = [centro[0], centro[1]];
  const xs = plano.limite.map(p => p[0]), zs = plano.limite.map(p => p[1]), M = 70; // m de margen: los nombres del borde sobresalen
  this.caja = { x0: Math.min(...xs) - M, z0: Math.min(...zs) - M, x1: Math.max(...xs) + M, z1: Math.max(...zs) + M };
 }

 /** Como en el minimapa. */
 tenir(duenas: Record<string, string>): boolean {
  if (iguales(duenas, this.duenas)) return false;
  this.duenas = duenas; this.k = 0;
  return true;
 }

 private arrastrado = false;
 arrastrar(dx: number, dy: number) { if (!this.k) return; this.arrastrado = true; this.centro = [this.centro[0] - dx / this.k, this.centro[1] - dy / this.k]; }

 /** Dónde cae `q`, en px de interfaz desde la esquina del lienzo. */
 enPantalla(q: Punto): Punto { return [this.lienzo.clientWidth / 2 + (q[0] - this.centro[0]) * this.k, this.lienzo.clientHeight / 2 + (q[1] - this.centro[1]) * this.k]; }

 /** Lleva la vista a `p`; se ve al volver a dibujar. */
 mostrar(p: Punto) { this.centro = [p[0], p[1]]; }

 private pintarFondo(k: number, densidad: number) {
  const { x0, z0, x1, z1 } = this.caja, e = Math.min(k * densidad, LADO_MAX / Math.max(x1 - x0, z1 - z0)), g = this.fondo.getContext('2d')!, u = e / k;
  this.k = k; this.pintado = e;
  this.fondo.width = Math.ceil((x1 - x0) * e); this.fondo.height = Math.ceil((z1 - z0) * e);
  pintarSuelo(g, this.plano, cajasDe(this.plano.edificios), x0, z0, e, true, this.duenas);
  const letra = (px: number) => { g.font = `700 ${px}px system-ui,sans-serif`; };
  letra(LETRA);
  const salen = letreros(this.plano.calles, k, t => g.measureText(t).width).filter(l => dentro(l.p, this.plano.limite));
  this.chapas = chapasDeCalles(this.plano.calles, this.duenas, salen, k).filter(c => dentro(c.p, this.plano.limite));
  letra(LETRA * u);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4 * u; g.strokeStyle = BLANCO; g.fillStyle = NEGRO;
  for (const { nombre, p, giro } of salen) {
   g.setTransform(1, 0, 0, 1, (p[0] - x0) * e, (p[1] - z0) * e); g.rotate(giro);
   g.strokeText(nombre, 0, 0); g.fillText(nombre, 0, 0);
  }
 }

 /** `t`: segundos, para lo que parpadea; null sin movimiento o en pausa. */
 dibujar(x: EnMapa, t: number | null = null) {
  const w = this.lienzo.clientWidth, h = this.lienzo.clientHeight, u = Math.min(3, devicePixelRatio || 1), { x0, z0, x1, z1 } = this.caja;
  if (!w || !h) return;
  const k = Math.max(POR_METRO, Math.min(w / (x1 - x0), h / (z1 - z0)));
  if (k !== this.k) this.pintarFondo(k, u);
  this.centro = [encajarVista(this.centro[0], x0, x1, w / k, this.arrastrado), encajarVista(this.centro[1], z0, z1, h / k, this.arrastrado)];
  const g = this.lienzo.getContext('2d')!, pw = Math.round(w * u), ph = Math.round(h * u);
  if (this.lienzo.width !== pw || this.lienzo.height !== ph) { this.lienzo.width = pw; this.lienzo.height = ph; }
  const en = (q: Punto): Punto => { const [a, b] = this.enPantalla(q); return [a * u, b * u]; };
  g.fillStyle = CANTO; g.fillRect(0, 0, pw, ph);
  const escala = (k * u) / this.pintado;
  g.drawImage(this.fondo, ...en([x0, z0]), this.fondo.width * escala, this.fondo.height * escala);
  for (const p of this.plano.escaleras) marcaEscalera(g, en(p), 11, u);
  for (const c of this.chapas) chapaCrew(g, en(c.p), c.crew, 7, u);
  for (const m of this.plano.monumentos) chapaMonumento(g, en(m.p), m.fuente, 14, u);
  for (const p of this.plano.metros) chapaMetro(g, en(p), 14, u);
  for (const s of x.sedes) chapaSede(g, en(s.p), s.tipo, 16, u);
  for (const b of x.bicis) chapaBici(g, en(b.p), b.clase, 16, u);
  for (const f of x.famosas ?? []) chapaFamosa(g, en(f.p), 14, u);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = `800 ${12 * u}px system-ui,sans-serif`;
  for (const m of x.aMedias) {
   const q = en(m.p), y = q[1] + 26 * u, texto = textoAMedias(m);
   chapaAMedias(g, q, m, 16, u, t);
   g.strokeStyle = NEGRO; g.lineWidth = 4 * u; g.strokeText(texto, q[0], y);
   g.fillStyle = AMARILLO; g.fillText(texto, q[0], y);
  }
  for (const o of x.jugadores) chapaJugador(g, en(o.p), Math.PI - o.cuerpo, 13, u);
  x.policias.forEach((q, i) => punto(g, en(q), 7, i % 2 ? AZUL : ROJO, BLANCO, u));
  flecha(g, en(x.p), Math.PI - x.cuerpo, 1.7 * u);
 }
}
