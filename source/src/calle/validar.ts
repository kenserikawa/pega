// Comprueba que lo descargado tiene la forma de una zona antes de montarla.
import type { Zona } from '../../datos/lib/tipos.ts';

export function esZona(x: unknown): x is Zona {
 const z = x as Zona | null;
 return !!z && typeof z === 'object' && z.version === 1
  && [z.limite, z.edificios, z.calles, z.pegables, z.cruces, z.fuentes].every(Array.isArray);
}
