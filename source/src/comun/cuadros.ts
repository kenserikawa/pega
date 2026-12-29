// En qué cuadro de 200 m cae una marca, cómo cambia un cuadro con cada novedad y cuál se va cuando un sitio se llena.
// El servidor y todos los navegadores tienen que llegar a lo mismo. Sin DOM ni Three.js.
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Pieza } from '../calle/graffiti.ts';
import { alcanceSolape, ladoPoster } from '../calle/tamano.ts';
import { LIMITES, type Marca, type MarcaPegatina, type MarcaPoster, type MarcaTrazo } from './marcas.ts';

/** Lo que mide un cuadro: como un trozo de la escena (`LADO_TROZO`, que no se importa porque arrastra Three.js). */
export const LADO_CUADRO = 200;

/** `n`: el orden en que llegó al servidor. */
export type ConN<T> = T & { n: number };
/** Cada lista, por `n`. */
export type Cuadro = { posters: ConN<MarcaPoster>[]; pegatinas: ConN<MarcaPegatina>[]; trazos: ConN<MarcaTrazo>[] };
export type Novedad = { n: number; marca: Marca } | { n: number; quita: string[] };

/** Un cuadro tal como lo sigue quien escucha al servidor: hasta la novedad `n`. */
export type Seguido = { n: number; cuadro: Cuadro };

export const vacio = (): Cuadro => ({ posters: [], pegatinas: [], trazos: [] });

/** Otro cuadro con las mismas marcas, para aplicar encima (las pendientes del navegador) sin tocar este. */
export const copia = (c: Cuadro): Cuadro => ({ posters: [...c.posters], pegatinas: [...c.pegatinas], trazos: [...c.trazos] });

const indices = ([x, z]: Punto): [number, number] => [Math.floor(x / LADO_CUADRO), Math.floor(z / LADO_CUADRO)];

export function cuadroDe(p: Punto): string {
 return indices(p).join(',');
}

/** El cuadro de `p` y los 8 que lo rodean, el propio el primero. */
export function alrededor(p: Punto): string[] {
 const [i, j] = indices(p);
 return [0, -1, 1].flatMap(a => [0, -1, 1].map(b => `${i + a},${j + b}`));
}

/** La mete en su sitio por `n`; false si ese id ya estaba. */
function meter<T extends { id: string; n: number }>(lista: T[], m: T): boolean {
 if (lista.some(x => x.id === m.id)) return false;
 let k = lista.length;
 while (k && lista[k - 1].n > m.n) k--;
 lista.splice(k, 0, m);
 return true;
}

/** De `grupo` (por n) se van de la lista las más antiguas que pasen del tope; devuelve sus ids. */
function recortar<T extends { id: string }>(lista: T[], grupo: T[], tope: number): string[] {
 return grupo.slice(0, Math.max(0, grupo.length - tope)).map(m => {
  lista.splice(lista.indexOf(m), 1);
  return m.id;
 });
}

/** Si dos pósters se tocan: la cuenta de `capas()` de posteres.ts, con `y` en vez de la altura del terreno. */
const solapan = (p: MarcaPoster, q: MarcaPoster) => {
 if (p.edificio !== q.edificio || p.tramo !== q.tramo) return false;
 const alcance = alcanceSolape(ladoPoster(p), ladoPoster(q));
 return Math.abs(p.s - q.s) < alcance && Math.abs(p.y - q.y) < alcance;
};

/**
 * Cambia el cuadro y devuelve los ids que han dejado de estar por un tope. Una marca cuyo id sigue en el cuadro no cambia
 * nada; la que ya se quitó, o salió por un tope, sí volvería a entrar: lo que llega del servidor va por `avanzar`.
 */
export function aplicar(c: Cuadro, x: Novedad): string[] {
 if ('quita' in x) {
  const fuera = new Set(x.quita), quedan = <T extends { id: string }>(lista: T[]) => lista.filter(m => !fuera.has(m.id));
  c.posters = quedan(c.posters);
  c.pegatinas = quedan(c.pegatinas);
  c.trazos = quedan(c.trazos);
  return [];
 }
 const { marca, n } = x;
 if (marca.tipo === 'poster') {
  const p = { ...marca, n };
  // como mucho se va uno, el más antiguo de los que tapa: un póster que toca varios montones no los vacía
  if (!meter(c.posters, p)) return [];
  const tapados = c.posters.filter(q => q !== p && solapan(p, q));
  if (tapados.length < LIMITES.solapados) return [];
  c.posters.splice(c.posters.indexOf(tapados[0]), 1);
  return [tapados[0].id];
 }
 if (marca.tipo === 'pegatina') {
  const p = { ...marca, n };
  return meter(c.pegatinas, p) ? recortar(c.pegatinas, c.pegatinas.filter(q => q.objeto === p.objeto), LIMITES.porObjeto) : [];
 }
 const t = { ...marca, n };
 return meter(c.trazos, t) ? recortar(c.trazos, c.trazos.filter(q => q.pieza === t.pieza), LIMITES.porPieza) : [];
}

/** Aplica una novedad del servidor; las de n ≤ s.n ya estaban y se ignoran ([]). */
export function avanzar(s: Seguido, x: Novedad): string[] {
 if (x.n <= s.n) return [];
 s.n = x.n;
 return aplicar(s.cuadro, x);
}

/** Los trazos reunidos por pieza, en orden, listos para `Piezas.poner`. El sitio es el del primero. */
export function piezasDe(trazos: MarcaTrazo[]): Pieza[] {
 const piezas = new Map<string, Pieza>();
 for (const { id, pieza, edificio, tramo, s, y, ancho, alto, color, grosor, puntos } of trazos) {
  let p = piezas.get(pieza);
  if (!p) piezas.set(pieza, p = { id: pieza, edificio, tramo, s, y, ancho, alto, fecha: '', compartida: true, trazos: [] });
  p.trazos.push({ id, color, grosor, puntos });
 }
 return [...piezas.values()];
}
