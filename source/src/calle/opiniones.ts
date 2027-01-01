// Lo que la gente opina de un graffiti: las frases, dónde se pone cada uno a mirarlo y adónde escupe. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Vec3 } from './brazo.ts';

export type Opinion = 'bien' | 'normal' | 'mal';
export const OPINIONES: readonly Opinion[] = ['bien', 'normal', 'mal'];
export const FRASES: Record<Opinion, readonly string[]> = {
 bien: ['¡Qué pasada!', '¡Esto es arte!', '¡Menudo nivel!', '¡Me encanta!', '¡Vaya colores!', '¡Olé tú!', '¡Alegra la calle!', '¡Tremendo!', '¡De museo!', '¡Quiero una foto!'],
 normal: ['Ni fu ni fa.', 'Bueno… está.', 'He visto mejores.', 'Le falta algo.', 'No sé qué decirte.', 'Psé.', 'Regular, ¿no?', 'Tiene un pase.', 'Será moderno.', 'Pues vale.'],
 mal: ['Vaya mamarracho.', 'Eso lo hace mi sobrino.', '¡Qué asco!', 'Otra pared arruinada.', '¿Y esto quién lo limpia?', 'Menuda chapuza.', 'Me duelen los ojos.', 'Vergüenza debería darte.', 'Ni gratis lo quiero.', 'Eso no es arte ni es nada.'],
};

/** De las de siempre, las que valen para una pieza a medias. */
export const DE_AMEDIAS: readonly string[] = FRASES.normal.filter(f => /falta|está|Regular|No sé|moderno/.test(f));

/** Una pintada para quien la mira: `p`, al pie de la pared en su centro; `normal`, hacia la calle; `pie`, la altura del suelo ahí. */
export type Obra = { id: string; p: Punto; normal: Punto; ancho: number; pie: number };
/** Lo que está diciendo alguien y desde hace cuántos segundos. */
export type Dicho = { que: Opinion; frase: string; t: number };
/** Dónde cae el escupitajo. */
export type Blanco = { p: Vec3; normal: Vec3 };

const LADOS = [0.3, 1, 1.7];                      // m desde el borde de la obra, a lo largo de la pared
const FONDOS = [2, 1.6, 2.4, 1.2, 0.9, 0.6];      // m desde la pared; los últimos, para aceras estrechas
const FUERA = 0.07;                               // m por fuera de los trazos de la pared

/** Un punto a `u` m del centro de la obra, a lo largo de la pared, y a `f` m de ella. */
const junto = ({ p, normal: [nx, nz] }: Obra, u: number, f: number): Punto => [p[0] + nz * u + nx * f, p[1] - nx * u + nz * f];

/** Los sitios desde los que se mira la obra sin taparla: a los lados, primero los de más cerca de ella y del lado de quien viene. */
export function* puestos(o: Obra, desde: Punto): Generator<Punto> {
 const lado = (desde[0] - o.p[0]) * o.normal[1] - (desde[1] - o.p[1]) * o.normal[0] >= 0 ? 1 : -1;
 for (const l of LADOS) for (const s of [lado, -lado]) for (const f of FONDOS) yield junto(o, s * (o.ancho / 2 + l), f);
}

/** Delante de la obra, para fotografiarla entera. */
export function* deFrente(o: Obra, desde: Punto): Generator<Punto> { for (const f of [2.6, 2.2, 3, 1.8, 1.4]) for (const u of [0, 0.5, -0.5]) yield junto(o, u, f); yield* puestos(o, desde); }
/** Al pie de la pared, a mano de la obra. */
export function* alPie(o: Obra): Generator<Punto> { for (const f of [0.95, 0.8, 1.15]) for (const u of [0, 0.5, -0.5, 1, -1]) yield junto(o, u, f); }

/** Adónde escupe quien está en `a`: a la pared, junto al borde de la obra, o al suelo entre él y ella. */
export function blanco(o: Obra, a: Punto, aLaPared: boolean, cota: (p: Punto) => number): Blanco {
 const u = (a[0] - o.p[0]) * o.normal[1] - (a[1] - o.p[1]) * o.normal[0], s = u >= 0 ? 1 : -1;
 if (aLaPared) { const q = junto(o, s * (o.ancho / 2 + 0.2), FUERA); return { p: [q[0], o.pie + 0.85, q[1]], normal: [o.normal[0], 0, o.normal[1]] }; }
 const d = Math.hypot(o.p[0] - a[0], o.p[1] - a[1]) || 1, k = Math.min(0.9, d / 2) / d, q: Punto = [a[0] + (o.p[0] - a[0]) * k, a[1] + (o.p[1] - a[1]) * k];
 return { p: [q[0], cota(q) + 0.012, q[1]], normal: [0, 1, 0] };
}

/** Una opinión y su frase, sin repetir la última que se dijo de ese tipo. */
export class Repertorio {
 private antes: Partial<Record<Opinion, number>> = {};
 private azar: () => number;
 constructor(azar: () => number) { this.azar = azar; }
 sortear(fija: Opinion | null = null): Dicho {
  const uno = (n: number) => Math.min(n - 1, Math.floor(this.azar() * n));
  const que = fija ?? OPINIONES[uno(3)], n = FRASES[que].length, a = this.antes[que];
  const i = a === undefined ? uno(n) : (a + 1 + uno(n - 1)) % n;
  this.antes[que] = i;
  return { que, frase: FRASES[que][i], t: 0 };
 }
}
