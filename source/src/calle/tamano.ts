// Los tres tamaños en que se pega. El mediano es el de siempre y no se guarda (así vale todo lo pegado antes); los otros van en `tam`.
// La imagen es la misma en los tres: solo cambia lo que mide. Sin DOM ni Three.js: también lo usa el servidor.

/** p, pequeño; g, grande; sin nada, mediano. */
export type Tam = 'p' | 'g' | undefined;
export type ConTam = { tam?: 'p' | 'g' };

/** Metros de lado. */
const POSTER = { p: 0.3, m: 0.6, g: 1.2 }, PEGATINA = { p: 0.06, m: 0.1, g: 0.16 };
export const ladoPoster = ({ tam }: ConTam): number => POSTER[tam ?? 'm'];
export const ladoPegatina = ({ tam }: ConTam): number => PEGATINA[tam ?? 'm'];

export const esTam = (x: unknown): x is 'p' | 'g' => x === 'p' || x === 'g';
/** Para copiarlo en otro objeto: el mediano no deja campo. */
export const conTam = (tam: Tam): ConTam => (tam ? { tam } : {});
export const siguienteTamano = (tam: Tam): Tam => (tam === undefined ? 'g' : tam === 'g' ? 'p' : undefined);
export const nombreTamano = (tam: Tam): string => (tam === 'p' ? 'pequeño' : tam === 'g' ? 'grande' : 'mediano');

const GIRO_POSTER = 3 * Math.PI / 180, CAJA_GIRADO = Math.cos(GIRO_POSTER) + Math.sin(GIRO_POSTER);
/** Dos pósters girados ±3° con los centros más cerca que esto, a lo largo y a lo alto, pueden solaparse. */
export const alcanceSolape = (lado: number, otro: number): number => ((lado + otro) / 2) * CAJA_GIRADO;
