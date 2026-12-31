// El catálogo de skins: qué hay en cada parte, cómo se llama y lo rara que es. Sin Three: lo comparten la web y el servidor.
// Cómo se dibuja cada una está en calle/atuendo.ts; cómo se gana, en calle/skins.ts.

/** De menos a más, en jerga de graffiti: del que empieza al que manda. */
export const RAREZAS = ['toy', 'biter', 'clean', 'fresh', 'king'] as const;
export type Rareza = (typeof RAREZAS)[number];
export type Skin = { nombre: string; rareza: Rareza };
const s = (nombre: string, rareza: Rareza): Skin => ({ nombre, rareza });

/**
 * Las partes van en este orden y las nuevas se añaden al final: la letra de cada parte en el aspecto es su posición. Dentro de una parte
 * pasa igual: el número de cada cosa es su sitio en la lista más uno (el 0 es «nada»), así que tampoco se reordenan ni se quitan.
 * Como mucho, ocho partes: es lo que deja guardar la base (`perfiles.aspecto`).
 */
export const SKINS = {
 gorro: [s('Gorra', 'toy'), s('Gorro de lana', 'biter'), s('Chistera', 'fresh'), s('Cono de obra', 'clean'), s('Caja de pizza', 'fresh'), s('Pañuelo', 'clean'), s('Pasamontañas', 'king')],
 // encima de la mochila de las latas
 mochila: [s('Banderín', 'toy'), s('Alas de cartón', 'clean'), s('Capa', 'fresh')],
 extra: [s('Gafas de sol', 'toy'), s('Nariz de payaso', 'biter'), s('Paloma al hombro', 'king')],
 // la ropa: colores sobre la malla de todos
 torso: [s('Sudadera', 'toy'), s('Chándal', 'biter'), s('Chaqueta de pana', 'fresh')],
 piernas: [s('Vaqueros', 'toy'), s('Chándal', 'biter'), s('Calzones de corazones', 'fresh')],
 cadena: [s('Cordón con placa', 'toy'), s('Cadena de lata', 'fresh'), s('Cadena de oro', 'king')],
 // diseños de la mochila de las latas, que por dentro no cambia
 macuto: [s('Bolsillos a los lados', 'toy'), s('Roll-top', 'clean')],
} as const satisfies Record<string, readonly Skin[]>;
export type Parte = keyof typeof SKINS;
export const PARTES = Object.keys(SKINS) as Parte[];
/** Lo que cabe en `perfiles.aspecto`: una parte más pediría una migración. */
export const MAX_PARTES = 8;

/** La cosa `n` de una parte; null si es «nada» o no existe. */
export const skinDe = (parte: Parte, n: number): Skin | null => (SKINS[parte] as readonly Skin[])[n - 1] ?? null;
