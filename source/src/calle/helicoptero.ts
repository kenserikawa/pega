// El helicóptero del calor 4: cuándo sale, por dónde viene, dónde baja su policía y qué escalera corta. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { alturaPiso, edificioBajo, libre, type Mundo } from './mundo.ts';
import { MARGEN, susTramos } from './pared.ts';
import { anclajeAMano, enTramo, type Escalera, escalerasA, islaEn, PIE_ESCALERA } from './vertical.ts';

const H = AJUSTES.helicoptero;
const CADA = 0.5; // m entre los puntos de un borde en los que se prueba a anclarse

/**
 * ¿Hay rapel posible desde donde están esos pies, en lo alto? Las escaleras no cuentan: por ahí vienen.
 * `p` e `y`, de pie en un tejado o en un alero; de quien cuelga, el tejado junto a su anclaje.
 */
export function haySalida(m: Mundo, p: Punto, y: number): boolean {
 if (m.techo) return false;
 for (const e of islaEn(m, p, y)) {
  const alto = m.terreno.base(e) + e.altura;
  for (const t of susTramos(e, m.terreno)) {
   if (t.largo < AJUSTES.zona.ancho + 2 * MARGEN) continue;
   const rumbo = Math.atan2(t.normal[0], t.normal[1]);
   for (let s = CADA / 2; s < t.largo; s += CADA) if (anclajeAMano(m, enTramo(t, s, -PIE_ESCALERA), alto, rumbo)) return true;
  }
 }
 return false;
}

export const debeSalir = (nivel: number, enAlto: boolean, salida: boolean): boolean => nivel === AJUSTES.calor.maximo && enAlto && salida;

/** `p`: sobre qué punto del suelo vuela; `y`: a qué altura. `cuenta`: los segundos que le faltan para llegar o, yéndose, para desaparecer. `corta`: la escalera que corta mientras está encima. */
export type Helicoptero = { fase: 'viene' | 'encima' | 'se-va'; p: Punto; y: number; cuenta: number; corta: Escalera | null };

const lejosDe = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** De `a` hacia `b`, como mucho `metros`. */
function hacia(a: Punto, b: Punto, metros: number): Punto {
 const d = lejosDe(a, b), k = d > metros ? metros / d : 1;
 return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

/** La escalera que toca cortar: la que subiste, si llega a donde estás; si no, la más cercana de las que llegan. null: ninguna. */
export function cualCorta(m: Mundo, blanco: Punto, yBlanco: number, subio: Escalera | null): Escalera | null {
 const l = escalerasA(m, blanco, yBlanco);
 return subio && l.includes(subio) ? subio : l.sort((a, b) => lejosDe(a.arriba, blanco) - lejosDe(b.arriba, blanco))[0] ?? null;
}

/** El sitio libre del tejado más cercano a lo alto de la escalera `e` que quede apartado de quien está en `p`: no se le baja encima. null: no lo hay. */
export function dondeBaja(m: Mundo, e: Escalera, p: Punto): Punto | null {
 const vale = (q: Punto) => lejosDe(q, p) >= H.aparte && !!edificioBajo(m, q, e.yArriba) && libre(m, q, true, e.yArriba) && Math.abs(alturaPiso(m, q, e.yArriba) - e.yArriba) <= AJUSTES.vertical.apoyo;
 if (vale(e.arriba)) return e.arriba;
 for (let r = CADA; r <= H.cerca; r += CADA) for (let k = 0, n = Math.ceil((2 * Math.PI * r) / CADA); k < n; k++) {
  const q: Punto = [e.arriba[0] + Math.sin((k / n) * 2 * Math.PI) * r, e.arriba[1] + Math.cos((k / n) * 2 * Math.PI) * r];
  if (vale(q)) return q;
 }
 return null;
}

/** Quitado de golpe: suelta la escalera. Quien lo tenga, que lo deje en null. */
export function retirar(h: Helicoptero | null): null { if (h?.corta) h.corta.cortada = false; return null; }

/** Sale por el lado de la escalera que corta. */
export function llamar(m: Mundo, blanco: Punto, yBlanco: number, subio: Escalera | null): Helicoptero {
 const corta = cualCorta(m, blanco, yBlanco, subio);
 const de = corta?.pie ?? blanco, d = lejosDe(de, blanco), u: Punto = d > 0.01 ? [(de[0] - blanco[0]) / d, (de[1] - blanco[1]) / d] : [1, 0];
 return { fase: 'viene', p: [blanco[0] + u[0] * H.lejos, blanco[1] + u[1] * H.lejos], y: yBlanco + H.alto, cuenta: AJUSTES.aviso, corta };
}

/**
 * Avanza `dt`. `sigue`: la persecución no ha acabado. `baja`, una sola vez, al llegar: el punto del tejado, junto a la escalera cortada, donde aparece el policía.
 * La escalera queda cortada hasta que se va: mientras no sea null, hay que seguir llamándolo.
 */
export function pasoHelicoptero(h: Helicoptero, blanco: Punto, yBlanco: number, dt: number, sigue: boolean): { h: Helicoptero | null; baja: Punto | null } {
 const y = Math.max(h.y, yBlanco + H.alto);
 if (!sigue || h.fase === 'se-va') {
  retirar(h);
  const cuenta = (h.fase === 'se-va' ? h.cuenta : AJUSTES.aviso) - dt;
  if (cuenta <= 1e-9) return { h: null, baja: null };
  // Recto, alejándose de donde estás.
  const d = lejosDe(h.p, blanco), u: Punto = d > 0.01 ? [(h.p[0] - blanco[0]) / d, (h.p[1] - blanco[1]) / d] : [1, 0], anda = (H.lejos / AJUSTES.aviso) * dt;
  return { h: { ...h, fase: 'se-va', p: [h.p[0] + u[0] * anda, h.p[1] + u[1] * anda], cuenta }, baja: null };
 }
 if (h.fase === 'encima') return { h: { ...h, p: hacia(h.p, blanco, H.sigue * dt), y }, baja: null };
 const cuenta = h.cuenta - dt;
 if (cuenta > 1e-9) return { h: { ...h, p: hacia(h.p, blanco, (lejosDe(h.p, blanco) / h.cuenta) * dt), y, cuenta }, baja: null };
 const e = h.corta;
 if (e) e.cortada = true;
 return { h: { ...h, fase: 'encima', p: [blanco[0], blanco[1]], y, cuenta: 0 }, baja: e && e.arriba };
}
