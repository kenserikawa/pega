// El ojo de sigilo: cuánto se abre. Solo cuenta lo que de verdad saben los demás, para que no engañe.
const CASI = 0.9; // sin descubrir no llega a abrirse del todo

/**
 * De 0 (nadie te ve) a 1 (te han descubierto); null: no hace falta dibujarlo. `notas`: lo que lleva cada uno de darse cuenta, de 0 a 1.
 * `colado`: en un recinto o trepando.
 */
export function abrirOjo(x: { colado: boolean; notas: number[]; descubierto: boolean }): number | null {
 const nota = Math.max(0, ...x.notas);
 if (!x.colado && !nota && !x.descubierto) return null;
 return x.descubierto ? 1 : Math.min(CASI, nota);
}
