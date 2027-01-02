// Lo que te cuenta la gente cuando le hablas: cada cual, una historia en tres frases, una por cada vez que le hablas. Van del barrio, las paredes
// y las firmas, con humor o con algo de misterio. Cuentas puras, sin escena.
// Al escribir más: frases cortas (`LARGO`), que se entiendan solas y sin nombres que haya que conocer, sin suponer si quien juega es él o ella y sin personas ni negocios de verdad.
import { es } from './textos/es.ts';
import type { Rol } from './transeuntes.ts';

export type Historia = readonly [string, string, string];
/** Letras como mucho: caben en dos líneas y da tiempo a leerlas. */
export const LARGO = 38;

// En español, que hace de clave; se traducen al dibujarlas (`fraseDicha`). Todas están en textos/.
export const HISTORIAS: readonly Historia[] = es.frases.historias;
/** Quien lleva algo o trabaja en la calle cuenta lo suyo. */
export const DE_OFICIO: Record<Rol, Historia> = es.frases.oficio;
/** Cuando ya te lo ha contado todo. */
export const SE_CALLA: readonly string[] = es.frases.seCalla;
/** Si te ha visto pintando y se lo está pensando. */
export const TE_HA_VISTO: readonly string[] = es.frases.teHaVisto;

/** Saca los números de 0 a `n` − 1 en desorden, sin repetir hasta que han salido todos ni sacar dos veces seguidas el mismo. */
function baraja(n: number, azar: () => number): () => number {
 let quedan: number[] = [], antes = -1;
 return () => {
  if (!quedan.length) quedan = Array.from({ length: n }, (_, i) => i);
  const vale = quedan.length > 1 ? quedan.filter(i => i !== antes) : quedan, i = vale[Math.min(vale.length - 1, Math.floor(azar() * vale.length))];
  quedan = quedan.filter(x => x !== i);
  return (antes = i);
 };
}

/** Por dónde va la historia que te está contando alguien. */
export type Hilo = { historia: Historia; va: number };
/** Reparte las historias: cada persona, la suya, y ninguna se repite hasta que se han contado todas. */
export class Cuentos {
 private historia: () => number; private calla: () => number; private visto: () => number;
 constructor(azar: () => number) { this.historia = baraja(HISTORIAS.length, azar); this.calla = baraja(SE_CALLA.length, azar); this.visto = baraja(TE_HA_VISTO.length, azar); }
 empezar(rol?: Rol): Hilo { return { historia: rol ? DE_OFICIO[rol] : HISTORIAS[this.historia()], va: 0 }; }
 /** La frase que toca, y pasa a la siguiente. */
 sigue(h: Hilo): string { return h.va < h.historia.length ? h.historia[h.va++] : SE_CALLA[this.calla()]; }
 teHaVisto(): string { return TE_HA_VISTO[this.visto()]; }
}
