// Por dónde hacen la ronda los vigilantes: una por recinto, a mano. Entre punto y punto se va en línea recta.
import type { Punto } from '../../datos/lib/tipos.ts';

/** `para`: segundos que se queda ahí mirando a los lados. */
export type Ronda = { punto: Punto; para: number }[];

export const RONDAS: Ronda[] = [
 // El patio de Amaniel: los caminos, el paso hacia la reja grande y el césped.
 [{ punto: [-37, 44], para: 0 }, { punto: [-37, 24], para: 3 }, { punto: [6, 23], para: 2 }, { punto: [7, 44], para: 0 }, { punto: [2, 68], para: 3 }, { punto: [-30, 66], para: 0 }, { punto: [-50, 58], para: 4 }],
];
