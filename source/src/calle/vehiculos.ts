// Qué bicis y patinetes hay. Aparte de su dibujo (bici.ts), porque el mapa también lo usa y con él llega al servidor, que no puede llevar Three.js.
export const CLASES = ['bicimad', 'reparto'] as const;
export const PATINETES = ['banana', 'pina'] as const;
export const TODAS = [...CLASES, ...PATINETES] as const;
export type Clase = (typeof TODAS)[number];
export const esPatinete = (c: Clase): boolean => c === 'banana' || c === 'pina';
