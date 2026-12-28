// Dónde se puede pegar una pegatina en señales, farolas y semáforos. Solo cuentas, sin Three.js:
// las alturas son sobre el pie del objeto, el terreno lo pone quien dibuja.
import type { Farola, Pegable, Punto, Semaforo, Senal } from '../../datos/lib/tipos.ts';
import { contorno } from './caras.ts';
import { GIRO_PEGATINA } from './guardado.ts';
import { COCHES, FAROLA, PEATONES, PLACA, POSTE_SENAL, PULSADOR, SEMAFORO, disponerPlacas } from './objetos.ts';

export { GIRO_PEGATINA };
export const LADO_PEGATINA = 0.1, V_MIN = 0.3, V_MAX = 2.5;

type Comun = { objeto: string; parte: string; cara: number };
/** `y0`, `y1`: metros sobre el pie. `tapas`: cajas que ocultan un trozo del poste, hacia `rumbo`. */
export type Cilindro = Comun & { tipo: 'cilindro'; eje: Punto; r: number; y0: number; y1: number; tapas: { rumbo: number; y0: number; y1: number }[] };
/** `centro`: x, metros sobre el pie, z. `borde`: contorno convexo en metros desde el centro. `poste`: medio ancho del poste que asoma por detrás, o 0. */
export type Plana = Comun & { tipo: 'plana'; centro: [number, number, number]; normal: Punto; borde: [number, number][]; poste: number };
export type Superficie = Cilindro | Plana;
/** `u`: en un cilindro, ángulo atan2(x, z) en ejes del mundo; en una plana, metros a la derecha del centro mirándola de frente. `v`: sobre el pie en un cilindro; desde el centro en una plana. */
export type SitioObjeto = { superficie: Superficie; u: number; v: number; giro: number };

const dir = (r: number): Punto => [Math.sin(r), Math.cos(r)];
const cilindro = (objeto: string, parte: string, eje: Punto, r: number, y0: number, y1: number, tapas: Cilindro['tapas'] = []): Cilindro =>
 ({ tipo: 'cilindro', objeto, parte, cara: 0, eje, r, y0, y1, tapas });
const rectangulo = (ancho: number, alto: number): [number, number][] =>
 [[-ancho / 2, -alto / 2], [ancho / 2, -alto / 2], [ancho / 2, alto / 2], [-ancho / 2, alto / 2]];

function deSenal(s: Senal): Superficie[] {
 const [x, z] = s.p, f = dir(s.rumbo), placas = disponerPlacas(s), baja = placas[placas.length - 1];
 const lista: Superficie[] = [];
 if (s.soporte === 'poste' && baja) lista.push(cilindro(s.id, 'poste', s.p, POSTE_SENAL, 0, baja.y - baja.diseno.alto / 2));
 placas.forEach(({ y, diseno }, i) => {
  // todos los contornos son simétricos: por detrás sirve el mismo sin reflejar
  const comun = { tipo: 'plana' as const, objeto: s.id, parte: `placa:${i}`, borde: contorno(diseno) };
  lista.push({ ...comun, cara: 0, centro: [x + f[0] * PLACA.cara, y, z + f[1] * PLACA.cara], normal: f, poste: 0 });
  if (s.soporte === 'poste')
   lista.push({ ...comun, cara: 1, centro: [x + f[0] * PLACA.separacion, y, z + f[1] * PLACA.separacion], normal: [-f[0], -f[1]], poste: POSTE_SENAL });
 });
 return lista;
}

const deFarola = (o: Farola): Superficie[] => [
 cilindro(o.id, 'base', o.p, FAROLA.rBase, 0, FAROLA.base),
 cilindro(o.id, 'columna', o.p, FAROLA.rColumna, FAROLA.base, FAROLA.columna),
];

/** Caras de una caja: 0 frente, 1 derecha, 2 izquierda (mirando el frente desde fuera). */
function caraDeCaja(objeto: string, parte: string, cara: number, [ancho, alto, fondo]: number[], [x, z]: Punto, y: number, rumbo: number): Plana {
 const f = dir(rumbo);
 const normal: Punto = cara === 0 ? f : cara === 1 ? [f[1], -f[0]] : [-f[1], f[0]];
 const d = (cara === 0 ? fondo : ancho) / 2;
 return { tipo: 'plana', objeto, parte, cara, centro: [x + normal[0] * d, y, z + normal[1] * d], normal, borde: rectangulo(cara === 0 ? ancho : fondo, alto), poste: 0 };
}

function deSemaforo(s: Semaforo): Superficie[] {
 const [x, z] = s.p, botonera = s.peatones ?? s.coches ?? 0;
 const fuera = (r: number, d: number): Punto => [x + dir(r)[0] * d, z + dir(r)[1] * d];
 const tapa = (rumbo: number, y: number, alto: number) => ({ rumbo, y0: y - alto / 2, y1: y + alto / 2 });
 const tapas: Cilindro['tapas'] = [];
 if (s.coches !== null) tapas.push(tapa(s.coches, COCHES.y, COCHES.caja[1]));
 if (s.peatones !== null) tapas.push(tapa(s.peatones, PEATONES.y, PEATONES.caja[1]));
 if (s.pulsador) tapas.push(tapa(botonera, PULSADOR.y, PULSADOR.caja[1]));
 const lista: Superficie[] = [cilindro(s.id, 'poste', s.p, SEMAFORO.r, 0, SEMAFORO.alto, tapas)];
 // la caja de coches no se pega, y la de peatones solo por los lados: delante van las lentes
 if (s.peatones !== null)
  for (const cara of [1, 2]) lista.push(caraDeCaja(s.id, 'peatones', cara, PEATONES.caja, fuera(s.peatones, PEATONES.fuera), PEATONES.y, s.peatones));
 // los lados del pulsador son más estrechos que la pegatina girada
 if (s.pulsador) lista.push(caraDeCaja(s.id, 'pulsador', 0, PULSADOR.caja, fuera(botonera, PULSADOR.fuera), PULSADOR.y, botonera));
 return lista;
}

export function superficies(o: Pegable): Superficie[] {
 return o.tipo === 'senal' ? deSenal(o) : o.tipo === 'farola' ? deFarola(o) : deSemaforo(o);
}

/** Medio ancho (y medio alto) de la pegatina girada. */
const medio = (giro: number) => (LADO_PEGATINA / 2) * (Math.cos(giro) + Math.abs(Math.sin(giro)));
const acotar = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

/** Las cuatro esquinas de la pegatina girada, en metros de la cara (en un cilindro, x es el arco u · r). */
export function esquinas(s: SitioObjeto): [number, number][] {
 const x = s.superficie.tipo === 'cilindro' ? s.u * s.superficie.r : s.u;
 const c = Math.cos(s.giro) * LADO_PEGATINA / 2, n = Math.sin(s.giro) * LADO_PEGATINA / 2;
 return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [x + a * c - b * n, s.v + a * n + b * c]);
}

/** Si el punto está dentro (o en el filo) de un contorno convexo, recorrido en cualquier sentido. */
export function dentroDe(borde: [number, number][], x: number, y: number): boolean {
 let izquierda = false, derecha = false;
 for (const [i, [ax, ay]] of borde.entries()) {
  const [bx, by] = borde[(i + 1) % borde.length];
  const lado = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  if (lado > 1e-12) izquierda = true;
  if (lado < -1e-12) derecha = true;
 }
 return !(izquierda && derecha);
}

function encajarCilindro(s: Cilindro, u: number, v: number, giro: number): SitioObjeto | null {
 const m = medio(giro), min = Math.max(V_MIN, s.y0 + m), max = Math.min(V_MAX, s.y1 - m);
 if (min > max) return null;
 const estorban = s.tapas.filter(t => Math.abs(Math.atan2(Math.sin(u - t.rumbo), Math.cos(u - t.rumbo))) < 1.2 + LADO_PEGATINA / 2 / s.r);
 const libre = (y: number) => y >= min && y <= max && estorban.every(t => y + m <= t.y0 + 1e-9 || y - m >= t.y1 - 1e-9);
 const tocado = acotar(v, min, max);
 const sitios = [tocado, ...estorban.flatMap(t => [t.y0 - m, t.y1 + m])].filter(libre);
 if (!sitios.length) return null;
 return { superficie: s, u, v: sitios.reduce((a, b) => Math.abs(b - tocado) < Math.abs(a - tocado) ? b : a), giro };
}

/** Entre qué alturas de su centro cabe la pegatina en (u, ·): el contorno es convexo y antihorario, así que es un solo tramo (vacío si min > max). */
function alturas(s: Plana, u: number, giro: number): [min: number, max: number] {
 let min = -Infinity, max = Infinity;
 const esq = esquinas({ superficie: s, u, v: 0, giro });
 for (const [i, [ax, ay]] of s.borde.entries()) {
  const [bx, by] = s.borde[(i + 1) % s.borde.length], dx = bx - ax;
  for (const [x, y] of esq) {
   const lado = dx * (y - ay) - (by - ay) * (x - ax); // con la pegatina en v: lado + dx · v ≥ 0
   if (dx > 0) min = Math.max(min, -lado / dx);
   else if (dx < 0) max = Math.min(max, -lado / dx);
   else if (lado < -1e-12) return [Infinity, -Infinity];
  }
 }
 return [min, max];
}

function encajarPlana(s: Plana, u: number, v: number, giro: number): SitioObjeto | null {
 const m = medio(giro), min = V_MIN - s.centro[1], max = V_MAX - s.centro[1];
 // por detrás, con poste, la pegatina va a un lado o al otro de él
 const franja = s.poste ? s.poste + m : 0, lado = u < 0 ? -1 : 1;
 const u1 = franja && Math.abs(u) < franja ? lado * franja : u, v1 = acotar(v, min, max);
 const u0 = lado * franja;
 let v0 = acotar(0, min, max);
 const sitio = (t: number): SitioObjeto => ({ superficie: s, u: u0 + t * (u1 - u0), v: v0 + t * (v1 - v0), giro });
 const cabe = (t: number) => esquinas(sitio(t)).every(([x, y]) => dentroDe(s.borde, x, y));
 if (cabe(1)) return sitio(1);
 if (!cabe(0)) {
  // en un triángulo, junto al poste solo hay hueco hacia el lado ancho: se parte de la altura que cabe más cerca de la tocada
  const [abajo, arriba] = alturas(s, u0, giro), desde = Math.max(min, abajo), hasta = Math.min(max, arriba);
  if (desde > hasta) return null;
  v0 = acotar(v1, desde, hasta);
  if (!cabe(0)) return null;
 }
 let si = 0, no = 1;
 for (let i = 0; i < 20; i++) {
  const t = (si + no) / 2;
  if (cabe(t)) si = t; else no = t;
 }
 return sitio(si);
}

/** El sitio más cercano al tocado en el que la pegatina cabe entera, o null si no hay. */
export function encajar(s: Superficie, u: number, v: number, giro: number): SitioObjeto | null {
 return s.tipo === 'cilindro' ? encajarCilindro(s, u, v, giro) : encajarPlana(s, u, v, giro);
}

/** El centro (con la y sobre el pie, no la del mundo) y la normal, a `fuera` metros de la superficie. */
export function puntoDe(s: SitioObjeto, fuera: number): { centro: [number, number, number]; normal: Punto } {
 const p = s.superficie;
 if (p.tipo === 'cilindro') {
  const normal = dir(s.u), d = p.r + fuera;
  return { centro: [p.eje[0] + normal[0] * d, s.v, p.eje[1] + normal[1] * d], normal };
 }
 const [nx, nz] = p.normal, [x, y, z] = p.centro; // la derecha, mirando la cara de frente, es [nz, −nx]
 return { centro: [x + nz * s.u + nx * fuera, y + s.v, z - nx * s.u + nz * fuera], normal: p.normal };
}
