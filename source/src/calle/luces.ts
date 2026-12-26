// Ciclo de los semáforos, igual para toda la zona: 40 s (coches 18 verde, 3 ámbar, 19 rojo; peatones verde de 22 a 36).
export type EstadoLuces = { coches: 'verde' | 'ambar' | 'rojo'; peatones: 'verde' | 'rojo' };

const CICLO = 40;
const CAMBIOS = [18, 21, 22, 36, CICLO];

const enCiclo = (s: number) => ((s % CICLO) + CICLO) % CICLO;

export function estadoLuces(segundos: number): EstadoLuces {
 const t = enCiclo(segundos);
 return { coches: t < 18 ? 'verde' : t < 21 ? 'ambar' : 'rojo', peatones: t >= 22 && t < 36 ? 'verde' : 'rojo' };
}

/** Segundos que faltan para el siguiente cambio de alguna luz. */
export function proximoCambio(segundos: number): number {
 const t = enCiclo(segundos);
 return CAMBIOS.find(c => c > t)! - t;
}
