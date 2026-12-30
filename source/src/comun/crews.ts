// Las crews: los bandos que se pelean las calles en la calle compartida. Lo usan la web y el servidor.
// Para añadir una, su entrada aquí y sus dibujos en piezasCrew.ts, y publicar los dos. Para quitarla, `activa: false`, sin borrar la
// entrada: sus calles quedan libres y a su gente se le pide otra al entrar. El `id` no se cambia ni se vuelve a usar.

export type Crew = { id: string; siglas: string; significado: string; color: string; activa: boolean };

/** `color`: el de uno de los botes (paleta.ts). La inicial de las siglas la distingue en el mapa: no puede haber dos activas con la misma. */
export const CREWS: readonly Crew[] = [
 { id: 'zero', siglas: 'ZERO', significado: 'Zonas Entintadas, Rebeldes, Ocupadas', color: '#16151c', activa: true },
 { id: 'asco', siglas: 'ASCO', significado: 'Anarquía, Sprays, Calle, Odio', color: '#2fb457', activa: true },
 { id: 'dirt', siglas: 'DIRT', significado: 'Dañamos, Incendiamos, Rompemos, Tumbamos', color: '#f96358', activa: true },
 { id: 'guns', siglas: 'GUNS', significado: 'Guerrilla Urbana Nocturna de Sprays', color: '#d46bff', activa: true },
 { id: 'hood', siglas: 'HOOD', significado: 'Hartos, Odiando Orden Dominante', color: '#4adbd7', activa: true },
];

export const activas = (): Crew[] => CREWS.filter(c => c.activa);
/** La crew con ese id, si se puede jugar con ella. */
export const crewActiva = (id: unknown, lista: readonly Crew[] = CREWS): Crew | null => lista.find(c => c.id === id && c.activa) ?? null;
export const inicial = (c: Crew): string => c.siglas[0];
