// Cada parcela del Catastro es una casa: su estilo sale de la semilla de la parcela y, de él, los vanos de cada fachada.
// Cuentas puras: las usan los trazos de fachada y el guion que coloca los locales (datos/vida.ts).
import type { Punto } from '../../datos/lib/tipos.ts';

/** Cómo son los huecos de las plantas de arriba. */
export type Hueco = 'balcon' | 'corrido' | 'ventana' | 'mixto';
/** Y los de las partes de PLANTAS_ALTA plantas o más. */
export type Alta = 'ventanal' | 'franja';
/** Lo que hay en la planta baja de un vano. */
export type Bajo = 'portal' | 'escaparate' | 'persiana' | 'reja' | 'garaje';
export type Casa = { semilla: number; vano: number; hueco: Hueco; alta: Alta; comercial: boolean; cornisa: 1 | 2; arco: boolean };
/** Un vano de una fachada: su centro y su ancho, en metros desde `a`. */
export type Vano = { centro: number; ancho: number; bajo: Bajo };

/** Lo que da vida a un hueco: un toldo, ropa tendida hasta el vano de al lado, un aparato de aire o unas macetas. */
export type Adorno = 'toldo' | 'ropa' | 'aire' | 'macetas';

export const PLANTAS_ALTA = 10, METROS_POR_PORTAL = 35;
/** Qué parte de los huecos lleva cada adorno. Pocos: cada uno gasta tinta, y la tinta es lo que se dibuja en cada fotograma. */
export const ADORNOS: Record<Adorno, number> = { toldo: 0.03, ropa: 0.008, aire: 0.01, macetas: 0.025 };
const ANCHOS = [2.8, 3.2, 3.7];
const COMERCIAL = 0.7, PERSIANA = 0.25, ARCO = 0.25;

export function hash(texto: string): number {
 let h = 0x811c9dc5;
 for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 0x01000193); }
 return h >>> 0;
}

export function azar(semilla: number): () => number {
 let s = semilla | 0;
 return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** La parcela de un edificio del Catastro: su id sin la parte (`_part3`). */
export const parcela = (id: string): string => id.replace(/_part\d+$/, '');

export function casaDe(parcela: string): Casa {
 const semilla = hash(parcela), r = azar(semilla);
 const vano = ANCHOS[Math.floor(r() * ANCHOS.length)], h = r();
 const hueco: Hueco = h < 0.4 ? 'balcon' : h < 0.62 ? 'corrido' : h < 0.85 ? 'ventana' : 'mixto';
 const alta: Alta = r() < 0.5 ? 'ventanal' : 'franja', comercial = r() < COMERCIAL, cornisa = r() < 0.5 ? 1 : 2, arco = r() < ARCO;
 return { semilla, vano, hueco, alta, comercial, cornisa, arco };
}

/** Los portales de una casa, repartidos entre sus fachadas según lo que miden: uno al menos y otro por cada 35 m. */
export function repartirPortales(largos: number[]): number[] {
 const r = largos.map(() => 0);
 if (!largos.length) return r;
 let total = 0;
 for (const l of largos) total += l;
 for (let quedan = Math.max(1, Math.round(total / METROS_POR_PORTAL)); quedan > 0; quedan--) {
  let mejor = 0;
  for (let i = 1; i < largos.length; i++) if (largos[i] / (r[i] + 1) > largos[mejor] / (r[mejor] + 1)) mejor = i;
  r[mejor]++;
 }
 return r;
}

/** Los vanos de una fachada, de `a` a `b`: los portales repartidos a lo largo y, en el resto, lo que toque a su casa. */
export function vanosDe(f: { a: Punto; b: Punto; semilla: number; casa: Casa; portales: number; /** A cuántos metros de `a` está el portón de un garaje. */ garaje?: number }): Vano[] {
 const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), n = Math.max(1, Math.round(L / f.casa.vano)), ancho = L / n;
 const rnd = azar(f.semilla), corrido = Math.floor(rnd() * 3) - 1, portales = Math.min(f.portales, n);
 const portal = new Set<number>();
 for (let k = 0; k < portales; k++) portal.add(Math.floor(((k + 0.5) * n) / portales) + (portales === 1 && n >= 4 ? corrido : 0));
 const vanos: Vano[] = [];
 for (let i = 0; i < n; i++) {
  const suerte = rnd();
  vanos.push({ centro: ancho * (i + 0.5), ancho, bajo: portal.has(i) ? 'portal' : !f.casa.comercial ? 'reja' : suerte < PERSIANA ? 'persiana' : 'escaparate' });
 }
 if (f.garaje !== undefined) {
  // El vado ya se situó en el centro de un vano; aquí solo se reconoce cuál es.
  const d = f.garaje, v = vanos.find(x => Math.abs(x.centro - d) < 0.3);
  if (v) v.bajo = 'garaje';
 }
 return vanos;
}

/**
 * El adorno de un hueco según su suerte (de 0 a 1): la ropa necesita un vano al lado y las macetas, una barandilla;
 * las partes altas no llevan nada.
 */
export function adornoDe(suerte: number, hueco: Hueco | Alta, ultimoVano: boolean): Adorno | null {
 if (hueco === 'franja' || hueco === 'ventanal') return null;
 let r = suerte;
 if (r < ADORNOS.toldo) return 'toldo';
 if ((r -= ADORNOS.toldo) < ADORNOS.ropa) return ultimoVano ? null : 'ropa';
 if ((r -= ADORNOS.ropa) < ADORNOS.aire) return 'aire';
 if ((r -= ADORNOS.aire) < ADORNOS.macetas) return hueco === 'ventana' ? null : 'macetas';
 return null;
}
