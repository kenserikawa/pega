// Ayudar a otro jugador al que persiguen: a qué policía va la lata, cuándo se recuperan las tiradas y cuándo se avisa. Cuentas puras, sin escena.
import type { Punto } from '../../datos/lib/tipos.ts';
import { fueraDeSi } from '../comun/policia.ts';
import { AJUSTES } from './ajustes.ts';
import type { Visto } from './red/reproductor.ts';

/** El policía `poli` de los que persiguen a `quien`, y dónde se le ve. */
export type Blanco = { quien: number; poli: number; p: Punto; y: number };

const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A qué policía de otro iría la lata: el más cercano a tiro. `ve`: si se ve ese punto. `mareado`: a cuáles ya les han dado. */
export function blancoAjeno(yo: Punto, vistos: readonly Visto[], ve: (p: Punto) => boolean, mareado: (poli: number) => boolean = () => false): Blanco | null {
 let r: Blanco | null = null, cerca: number = AJUSTES.latas.alcance;
 for (const { quien, policia } of vistos) if (policia?.fase === 'persecucion') for (const x of policia.polis) {
  const p: Punto = [x.x, x.z], d = lejos(yo, p);
  if (d > cerca || fueraDeSi(x.gesto) || mareado(x.id) || !ve(p)) continue;
  r = { quien, poli: x.id, p, y: x.y };
  cerca = d;
 }
 return r;
}

/** ¿Pudo darle a tu policía quien está en `tirador`? null: no se le ve. */
export const valeLata = (tirador: Punto | null, poli: Punto): boolean => !!tirador && lejos(tirador, poli) <= AJUSTES.ayuda.tirador;

export class Ayuda {
 /** Los policías de las persecuciones de las que ya se ha avisado. */
 private avisadas = new Set<number>();
 /** Segundos que faltan para recuperar las latas; 0, ya. */
 private falta = 0;
 /** A quién se le ha dado y aún no se le ve parado, con los segundos que se espera a verlo. */
 private mareos = new Map<number, number>();

 /** `ve`: si se ve ese punto. `huyo`: a ti también te persiguen, y no se te avisa. `avisa`: se acaba de ver que persiguen a alguien. */
 avanzar(dt: number, yo: Punto, vistos: readonly Visto[], ve: (p: Punto) => boolean, huyo = false): { avisa: boolean } {
  const { lejos: LEJOS, aviso, rellena } = AJUSTES.ayuda;
  let avisa = false, cerca = false;
  for (const { policia } of vistos) {
   if (!policia) continue;
   const { fase, polis, vehiculos } = policia;
   if (fase !== 'vuelta') cerca ||= [...polis, ...vehiculos].some(x => lejos(yo, [x.x, x.z]) <= LEJOS);
   if (fase === 'persecucion') {
    const nueva = !polis.some(x => this.avisadas.has(x.id)) && polis.some(x => lejos(yo, [x.x, x.z]) <= aviso && ve([x.x, x.z]));
    if (nueva) { avisa = true; for (const x of polis) this.avisadas.add(x.id); }
   }
   for (const x of polis) if (fueraDeSi(x.gesto)) this.mareos.delete(x.id);
  }
  for (const [k, s] of this.mareos) if (s > dt) this.mareos.set(k, s - dt); else this.mareos.delete(k);
  if (this.falta > 0) this.falta = cerca ? rellena : Math.max(0, this.falta - dt);
  return { avisa: avisa && !huyo };
 }

 /** Le has tirado una lata a la policía de otro. */
 tirada(): void { this.falta = AJUSTES.ayuda.rellena; }
 /** Si las latas pueden volver a ser las de siempre. */
 get rellena(): boolean { return this.falta <= 0; }

 /** Le has dado: su dueño lo parará, y se verá `retraso` ms después. */
 acertar(poli: number, retraso: number): void { this.mareos.set(poli, retraso / 1000 + AJUSTES.ayuda.mareo); }
 mareado(poli: number): boolean { return this.mareos.has(poli); }
}
