// El perro de quien pasea con uno: va a su lado con la correa corta, olfatea la pared de vez en cuando (y su dueño espera) y, si te ven pintar,
// tira hacia ti. Nunca pisa la calzada. Cuentas puras: lo lleva transeuntes.ts y lo dibuja bichos.ts.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { aceraDeBicho } from './gatos.ts';
import { alturaSuelo, libre, type Mundo } from './mundo.ts';

/** `v`: a cuánto va. `t`: segundos en su estado. `capa`: de qué color es. `lado`: a qué mano va (1, derecha). `pared`: lo que olfatea. */
export type Perro = { p: Punto; y: number; rumbo: number; v: number; estado: 'anda' | 'olfatea' | 'tira'; t: number; fase: number; capa: number; lado: 1 | -1; falta: number; dura: number; pared: Punto | null };

const { perros: A } = AJUSTES;
const VUELTA = 2 * Math.PI, HOLGURA = 0.15;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const corto = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const en = (p: Punto, rumbo: number, d: number): Punto => [p[0] + Math.sin(rumbo) * d, p[1] + Math.cos(rumbo) * d];

export function nuevoPerro(m: Mundo, p: Punto, rumbo: number, azar: () => number): Perro {
 return { p: [p[0], p[1]], y: alturaSuelo(m, p), rumbo, v: 0, estado: 'anda', t: 0, fase: 0, capa: Math.floor(azar() * 3), lado: azar() < 0.5 ? 1 : -1, falta: A.cada[0] * azar() + 2, dura: 0, pared: null };
}

/** El pie de la pared más cercana a `p`, a mano del perro; null si no la hay. */
export function paredCerca(m: Mundo, p: Punto): Punto | null {
 for (let d = 0.4; d <= A.pared; d += 0.2) for (let k = 0; k < 12; k++) {
  const r = (k * VUELTA) / 12;
  if (libre(m, en(p, r, d + 0.25))) continue;
  const q = en(p, r, d);
  if (aceraDeBicho(m, q, HOLGURA)) return q;
 }
 return null;
}

/**
 * Un fotograma. `dueno`: dónde va quien lo lleva; `quieto`, si está parado por lo suyo. `tira`: hacia dónde tira, si te han visto pintar.
 * `yo`: dónde está el jugador; el perro se pone al otro lado de su dueño si se le echa encima.
 */
export function pasoPerro(m: Mundo, x: Perro, dueno: { p: Punto; rumbo: number; quieto: boolean }, dt: number, tira: Punto | null, yo: Punto, azar: () => number): void {
 x.t += dt;
 const pasa = (e: Perro['estado']) => { if (x.estado !== e) { x.estado = e; x.t = 0; } };
 if (tira) { pasa('tira'); x.pared = null; }
 else if (x.estado === 'tira') pasa('anda');
 else if (x.estado === 'olfatea') { if (x.t >= x.dura) { pasa('anda'); x.pared = null; x.falta = A.cada[0] + azar() * (A.cada[1] - A.cada[0]); } }
 else if ((x.falta -= dt) <= 0 && !dueno.quieto) {
  const q = paredCerca(m, dueno.p);
  if (q && lejos(q, dueno.p) <= A.correa) { x.pared = q; x.dura = A.olfatea[0] + azar() * (A.olfatea[1] - A.olfatea[0]); pasa('olfatea'); } else x.falta = 1;
 }
 if (lejos(yo, x.p) < 0.7 && lejos(yo, x.p) < lejos(yo, dueno.p)) x.lado = -x.lado as 1 | -1;
 // A su lado y un poco por delante; donde no quepa, al otro, detrás o pegado a las piernas.
 const aLado = (l: number, alante: number): Punto => { const q = en(dueno.p, dueno.rumbo, alante); return [q[0] - Math.cos(dueno.rumbo) * l * A.lado, q[1] + Math.sin(dueno.rumbo) * l * A.lado]; };
 const sitios = tira ? [1, 0.7, 0.4].map(k => en(dueno.p, Math.atan2(tira[0] - dueno.p[0], tira[1] - dueno.p[1]), A.correa * 0.95 * k)) : x.pared ? [x.pared] : [aLado(x.lado, 0.35), aLado(-x.lado, 0.35)];
 const vale = (q: Punto) => aceraDeBicho(m, q, HOLGURA), meta = [...sitios, en(dueno.p, dueno.rumbo, -0.5), en(dueno.p, dueno.rumbo, 0.5)].find(vale) ?? dueno.p;
 const d = lejos(x.p, meta), antes = x.p;
 if (d > 0.04) {
  const v = Math.min(A.corre, d * 4), paso = Math.min(d, v * dt), q: Punto = [x.p[0] + ((meta[0] - x.p[0]) / d) * paso, x.p[1] + ((meta[1] - x.p[1]) / d) * paso];
  if (vale(q)) x.p = q;
 }
 // La correa no da más: se viene con su dueño, que siempre está en la acera.
 const l = lejos(x.p, dueno.p);
 if (l > A.correa) { const q: Punto = [dueno.p[0] + ((x.p[0] - dueno.p[0]) / l) * A.correa, dueno.p[1] + ((x.p[1] - dueno.p[1]) / l) * A.correa]; x.p = vale(q) ? q : [dueno.p[0], dueno.p[1]]; }
 const anda = lejos(antes, x.p);
 x.v = dt > 0 ? Math.min(A.corre, anda / dt) : 0;
 x.fase = (x.fase + (anda * VUELTA) / A.zancada) % (VUELTA * 100);
 const mira = x.v > 0.25 ? Math.atan2(x.p[0] - antes[0], x.p[1] - antes[1]) : tira ? Math.atan2(tira[0] - x.p[0], tira[1] - x.p[1]) : x.pared ? Math.atan2(x.p[0] - dueno.p[0], x.p[1] - dueno.p[1]) : dueno.rumbo;
 x.rumbo += Math.max(-9 * dt, Math.min(9 * dt, corto(mira - x.rumbo)));
 x.y = alturaSuelo(m, x.p);
}
