// Sentarse en el suelo a dibujar: cuánto lleva sentado, hacia dónde se vuelve y dónde tiene el cuaderno. Sin Three.js.
import type { Punto } from '../../datos/lib/tipos.ts';
import { estorbo, libre, type Mundo } from './mundo.ts';

/** Lo que tarda en sentarse (s); en levantarse, algo menos. */
export const SENTARSE_S = 0.65;
const LEVANTARSE_S = 0.45;

/** `k`: de 0 (de pie) a 1 (sentado); `meta`: hacia cuál de los dos va. */
export type Sentada = { k: number; meta: 0 | 1 };
export const DE_PIE: Sentada = { k: 0, meta: 0 };
export const quieta = (s: Sentada): boolean => s.k === s.meta;
/** Un paso de `dt` s; `degolpe`, sin animación. */
export function avanzarSentada(s: Sentada, dt: number, degolpe: boolean): Sentada {
 if (quieta(s)) return s;
 return { ...s, k: degolpe ? s.meta : s.meta ? Math.min(1, s.k + dt / SENTARSE_S) : Math.max(0, s.k - dt / LEVANTARSE_S) };
}

/** El cuaderno sobre los muslos, visto de lado: su centro (hacia delante y hacia arriba, m) y lo que se levanta por delante (rad). Sus medidas, en bloc.ts. */
export const HOJA_EN_MANO = { p: [0.3, 0.5], cuesta: 0.55 } as const;

/** Lo que tarda la cámara en llegar a sus ojos y en volver detrás (s). */
const ENTRA_S = 0.6, SALE_S = 0.4;
/** Cuánto se mira ya por sus ojos, de 0 a 1: empieza a medio sentarse. */
export const avanzarOjos = (ojos: number, s: Sentada, dt: number, degolpe: boolean): number =>
 (degolpe ? s.meta : s.meta ? (s.k > 0.55 ? Math.min(1, ojos + dt / ENTRA_S) : ojos) : Math.max(0, ojos - dt / SALE_S));
/** Para levantarse espera a que la cámara haya salido. */
export const puedeLevantarse = (ojos: number): boolean => ojos < 0.5;

const G = Math.PI / 180;
/** Respecto a la cámara, de mejor a peor: de espaldas a ella, que así entra por encima del hombro; luego, lo que se pueda. */
const VUELTAS = [0, 50, -50, 90, -90, 130, -130, 180].map(x => x * G);
const PIES = 0.35;                    // por delante, el sitio de los pies (libre ya deja 0,4 m más hasta una pared)

/** Hacia dónde sentarse en `p` con la cámara mirando a `camara`: hacia donde mira ella y sin meter los pies en una pared ni en un árbol. */
export function rumboSentado(m: Mundo, p: Punto, camara: number): number {
 const cabe = (a: number) => { const q: Punto = [p[0] + Math.sin(a) * PIES, p[1] + Math.cos(a) * PIES]; return libre(m, q) && !estorbo(m, q, 0.25); };
 return camara + (VUELTAS.find(v => cabe(camara + v)) ?? 0);
}
