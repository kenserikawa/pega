// La vida de la calle (assets/zonas/<zona>-vida.json): lo que OpenStreetMap sabe del barrio además de sus calles —árboles, bancos,
// papeleras, bocas de metro, paradas, aparcabicis, fuentes, locales, motos aparcadas, contenedores, buzones, kioscos y marquesinas—, en metros locales como el fichero de zona. Lo lee también la web.
import type { Punto } from './tipos.ts';

export const TIPOS_LOCAL = ['bar', 'cafe', 'restaurante', 'tienda', 'alimentacion', 'ropa', 'libros', 'farmacia', 'peluqueria'] as const;
export type TipoLocal = (typeof TIPOS_LOCAL)[number];
/** Algo que mira hacia un lado: `rumbo` en radianes (como en la zona), siempre un número entero de grados. */
export type Orientado = { p: Punto; rumbo: number };
/** El toldo de un local, en metros: lo más ancho que es, lo que le falta para llenar su vano y lo que sale de la pared. */
export const TOLDO = { ancho: 2.4, holgura: 0.3, vuelo: 0.9 };
/** Un local: el centro de su vano en la pared, hacia dónde da, qué es, si saca mesas a la calle y lo que mide de ancho su toldo. */
export type Local = Orientado & { tipo: TipoLocal; terraza: boolean; ancho: number };
/** La talla de un árbol: 0, pequeño (junto a una fachada); 1, mediano; 2, grande (con sitio alrededor). */
export type Talla = 0 | 1 | 2;
/** Lo que ocupa más que un punto y se comprueba por su huella (HUELLAS, en montarVida.ts). Mira hacia la calle. */
export const MUEBLES = ['motos', 'contenedores', 'buzones', 'kioscos', 'marquesinas'] as const;
export type Mueble = (typeof MUEBLES)[number];
/** Un coche aparcado. `hondo`: en la calzada, un bordillo por debajo de la acera. */
export type CocheAparcado = Orientado & { hondo: boolean };
/** `tallas`: la de cada árbol, en el orden de `arboles`. */
export type DatosVida = { version: 1; arboles: Punto[]; tallas: Talla[]; bancos: Orientado[]; papeleras: Punto[]; metros: Punto[]; buses: Punto[]; bicis: Orientado[]; fuentes: Punto[]; locales: Local[]; mesas: Orientado[]; coches: CocheAparcado[] } & Record<Mueble, Orientado[]>;
/**
 * El fichero: cada lista, una fila de enteros. Los puntos, en decímetros y como diferencia con el anterior (x, z); los orientados
 * añaden el rumbo en grados; los locales, además, el tipo (su número en TIPOS_LOCAL) más 16 si tienen terraza y más 32 por cada
 * decímetro de ancho de su toldo. Las tallas, tal cual. Los
 * coches aparcados, tras el rumbo, 1 si están en la calzada y 0 si no.
 */
export type VidaCompacta = { version: 1; arboles: number[]; tallas: number[]; bancos: number[]; papeleras: number[]; metros: number[]; buses: number[]; bicis: number[]; fuentes: number[]; locales: number[]; mesas: number[]; coches: number[] } & Record<Mueble, number[]>;

/** Las listas de puntos sueltos (los árboles, aparte: llevan su talla) y las de lo que mira hacia un lado. */
export const PUNTOS = ['papeleras', 'metros', 'buses', 'fuentes'] as const, ORIENTADOS = ['bancos', 'bicis', 'mesas', ...MUEBLES] as const;
const TERRAZA = 16, ANCHO = 32;

export const gradosARumbo = (g: number): number => (g * Math.PI) / 180;
export const rumboAGrados = (r: number): number => ((Math.round((r * 180) / Math.PI) % 360) + 360) % 360;
export const vidaVacia = (): DatosVida => ({ version: 1, arboles: [], tallas: [], bancos: [], papeleras: [], metros: [], buses: [], bicis: [], fuentes: [], locales: [], mesas: [], motos: [], contenedores: [], buzones: [], kioscos: [], marquesinas: [], coches: [] });

function compactar<T>(lista: T[], punto: (x: T) => Punto, mas: (x: T) => number[]): number[] {
 const fila: number[] = [];
 let x = 0, z = 0;
 for (const e of lista) {
  const p = punto(e), a = Math.round(p[0] * 10), b = Math.round(p[1] * 10);
  fila.push(a - x, b - z, ...mas(e));
  x = a; z = b;
 }
 return fila;
}

function expandir<T>(fila: unknown, paso: number, que: string, hacer: (p: Punto, mas: number[]) => T): T[] {
 if (!Array.isArray(fila) || fila.length % paso !== 0 || !fila.every(Number.isInteger)) throw new Error(`Fichero de vida: «${que}» no es una fila de enteros de ${paso} en ${paso}`);
 const lista: T[] = [];
 let x = 0, z = 0;
 for (let i = 0; i < fila.length; i += paso) {
  x += fila[i]; z += fila[i + 1];
  lista.push(hacer([x / 10 || 0, z / 10 || 0], fila.slice(i + 2, i + paso)));
 }
 return lista;
}

export function compactarVida(v: DatosVida): VidaCompacta {
 const c = { version: 1 } as VidaCompacta;
 for (const k of ['arboles', ...PUNTOS] as const) c[k] = compactar(v[k], p => p, () => []);
 c.tallas = [...v.tallas];
 for (const k of ORIENTADOS) c[k] = compactar(v[k], o => o.p, o => [rumboAGrados(o.rumbo)]);
 c.locales = compactar(v.locales, l => l.p, l => [rumboAGrados(l.rumbo), TIPOS_LOCAL.indexOf(l.tipo) + (l.terraza ? TERRAZA : 0) + ANCHO * Math.round(l.ancho * 10)]);
 c.coches = compactar(v.coches, x => x.p, x => [rumboAGrados(x.rumbo), x.hondo ? 1 : 0]);
 return c;
}

/** Lanza si `x` no es un fichero de vida: quien lo pide decide qué hacer sin él. */
export function expandirVida(x: unknown): DatosVida {
 if (!x || typeof x !== 'object' || (x as VidaCompacta).version !== 1) throw new Error('Fichero de vida: no lo es, o es de otra versión');
 const c = x as VidaCompacta, v = vidaVacia();
 for (const k of ['arboles', ...PUNTOS] as const) v[k] = expandir(c[k], 2, k, p => p);
 if (!Array.isArray(c.tallas) || c.tallas.length !== v.arboles.length || !c.tallas.every(t => t === 0 || t === 1 || t === 2)) throw new Error('Fichero de vida: las tallas no son una por árbol, de 0 a 2');
 v.tallas = [...c.tallas] as Talla[];
 // Un fichero de antes de los muebles (en la caché del navegador, recién publicada la web) no los trae: vale sin ellos.
 for (const k of ORIENTADOS) v[k] = expandir(c[k] ?? ((MUEBLES as readonly string[]).includes(k) ? [] : undefined), 3, k, (p, [g]) => ({ p, rumbo: gradosARumbo(g) }));
 v.locales = expandir(c.locales, 4, 'locales', (p, [g, t]) => {
  const tipo = TIPOS_LOCAL[t % TERRAZA], ancho = Math.floor(t / ANCHO) / 10;
  if (!tipo || t < 0) throw new Error(`Fichero de vida: tipo de local ${t}`);
  if (ancho < 0.5 || ancho > TOLDO.ancho) throw new Error(`Fichero de vida: un toldo de ${ancho} m`);
  return { p, rumbo: gradosARumbo(g), tipo, terraza: t % ANCHO >= TERRAZA, ancho };
 });
 v.coches = expandir(c.coches ?? [], 4, 'coches', (p, [g, h]) => ({ p, rumbo: gradosARumbo(g), hondo: h === 1 }));
 return v;
}
