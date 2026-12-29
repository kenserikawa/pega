// El jugador contra la gente: a quién toca en un fotograma, con cuánta fuerza y qué le pasa. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import type { Animo } from './transeuntes.ts';

/** Alguien que ocupa sitio. `firme`: ni se tumba ni se confunde, te para (una moto, un policía que no va a por ti). `brinco`: m de más a los que se le da con la bici, para que no te coja antes. */
export type Cuerpo = { id: number; p: Punto; animo: Animo; firme?: boolean; brinco?: number };

const { topar: T } = AJUSTES;
const SUBPASO = 0.08;              // m entre dos comprobaciones: un fotograma largo no se salta a nadie
const MORRO = 0.6, RADIO_BICI = 0.45; // la bici, a lo largo, y su medio ancho con el cuerpo de quien toca
const APARTA = 2;                  // m/s: a lo que se lleva a alguien por delante, sin coger carrerilla

/** `n`: de ti a esa persona. `hondo`: m que os estáis pisando, a repartir. */
export type Topada = { id: number; que: 'empuja' | 'confuso' | 'caido'; n: Punto; hondo: number };

/** Lo que va del jugador en `p` a `q`: distancia y hacia dónde. En bici cuenta la bici entera. */
function separa(p: Punto, rumbo: number, bici: boolean, q: Punto): { d: number; n: Punto } {
 const s = Math.sin(rumbo), c = Math.cos(rumbo), k = bici ? Math.max(-MORRO, Math.min(MORRO, (q[0] - p[0]) * s + (q[1] - p[1]) * c)) : 0;
 const x = q[0] - p[0] - s * k, z = q[1] - p[1] - c * k, d = Math.hypot(x, z);
 return { d, n: d > 1e-6 ? [x / d, z / d] : [s, c] };
}

/** De `antes` a `p` a `v` m/s. Devuelve dónde y a qué velocidad queda el jugador (su parte de lo que se pisan, ya quitada) y a quién ha tocado. */
export function toparse(antes: Punto, p: Punto, v: Punto, rumbo: number, bici: boolean, gente: readonly Cuerpo[]): { p: Punto; v: Punto; topadas: Topada[] } {
 const r = { p: [p[0], p[1]] as Punto, v: [v[0], v[1]] as Punto, topadas: [] as Topada[] }, radio = bici ? RADIO_BICI : T.radio;
 for (const g of gente) {
  if (g.animo === 'caido' || Math.hypot(g.p[0] - r.p[0], g.p[1] - r.p[1]) > 4) continue;
  const dx = r.p[0] - antes[0], dz = r.p[1] - antes[1], pasos = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUBPASO));
  for (let k = 0; k <= pasos; k++) {
   const q: Punto = [antes[0] + (dx * k) / pasos, antes[1] + (dz * k) / pasos], { d, n } = separa(q, rumbo, bici, g.p);
   const contra = r.v[0] * n[0] + r.v[1] * n[1], tumba = bici && !g.firme && contra >= T.tumba;
   if (d >= radio + (tumba ? g.brinco ?? 0 : 0)) continue;
   const que = bici ? (tumba ? 'caido' : 'empuja') : contra >= T.corre && g.animo !== 'confuso' && !g.firme ? 'confuso' : 'empuja';
   if (que !== 'empuja') {
    const f = bici ? T.frenaBici : T.frena;
    r.p = q; r.v = [r.v[0] * f, r.v[1] * f];
    r.topadas.push({ id: g.id, que, n, hondo: radio - d });
   } else {
    const fin = separa(r.p, rumbo, bici, g.p), quita = Math.max(0, contra - APARTA), hondo = radio - fin.d;
    r.v = [r.v[0] - n[0] * quita, r.v[1] - n[1] * quita];
    if (hondo > 0) { r.p = [r.p[0] - (fin.n[0] * hondo) / 2, r.p[1] - (fin.n[1] * hondo) / 2]; r.topadas.push({ id: g.id, que, n: fin.n, hondo }); }
   }
   break;
  }
 }
 return r;
}
