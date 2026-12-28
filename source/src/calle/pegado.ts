// Los tiempos de la animación de pegar: la brocha da cola en zigzag, baja el papel, la brocha lo alisa
// y el brillo de mojado se va apagando. Lo que pasa a cada milisegundo, como cuenta pura.

export const TIEMPOS = { cola: 700, papel: 700, alisado: 600, brillo: 4000 };
/** Una pegatina: la mano va al sitio y vuelve (`gesto`), y a los `aparece` ya está pegada. */
export const TIEMPOS_PEGATINA = { gesto: 600, aparece: 300 };

/**
 * cola[k]: lo hecho de la banda k (de arriba abajo). papel: lo desenrollado. brocha: [u, v] en fracciones
 * del póster, de −0,5 a 0,5 (v = 0,5 es arriba), o null si no se ve. bloquea: aún no se puede andar ni pegar otro.
 */
export type Fase = { cola: [number, number, number]; papel: number; alisado: number; brillo: number; brocha: [u: number, v: number] | null; bloquea: boolean; fin: boolean };

const entre01 = (x: number) => Math.min(1, Math.max(0, x));
const suave = (t: number) => t * t * (3 - 2 * t);
const FIN_PAPEL = TIEMPOS.cola + TIEMPOS.papel;
const FIN_ALISADO = FIN_PAPEL + TIEMPOS.alisado;
const FIN = FIN_ALISADO + TIEMPOS.brillo;
const BANDAS_V = [1 / 3, 0, -1 / 3];

export function fase(ms: number): Fase {
 // Tres bandas de 233,3 ms: izquierda→derecha, derecha→izquierda, izquierda→derecha.
 const x = (ms * 3) / TIEMPOS.cola;
 const cola: [number, number, number] = [entre01(x), entre01(x - 1), entre01(x - 2)];
 const papel = suave(entre01((ms - TIEMPOS.cola) / TIEMPOS.papel));
 const alisado = entre01((ms - FIN_PAPEL) / TIEMPOS.alisado);
 const brillo = 1 - entre01((ms - FIN_ALISADO) / TIEMPOS.brillo);
 let brocha: [number, number] | null = null;
 if (ms < TIEMPOS.cola) {
  const k = Math.min(2, Math.floor(x)), hecho = cola[k];
  brocha = [k % 2 === 0 ? -0.5 + hecho : 0.5 - hecho, BANDAS_V[k]];
 } else if (ms >= FIN_PAPEL && ms < FIN_ALISADO) brocha = [0, 0.5 - alisado];
 return { cola, papel, alisado, brillo, brocha, bloquea: ms < FIN_ALISADO, fin: ms >= FIN };
}
