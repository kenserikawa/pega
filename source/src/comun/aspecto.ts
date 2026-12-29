// Lo que puede llevar puesto el muñeco de quien ha pagado. Solo cambia el dibujo: ni choca, ni tapa, ni da ventaja. Lo comparten la
// web y el servidor; cómo se dibuja cada cosa está en calle/atuendo.ts. El primero de cada lista es «nada».
export const ATUENDO = {
 gorro: ['Nada', 'Gorra', 'Gorro de lana', 'Chistera', 'Cono de obra', 'Caja de pizza'],
 // encima de la mochila de las latas, que no cambia: lleva dentro las latas de verdad
 mochila: ['Nada', 'Banderín', 'Alas de cartón', 'Capa'],
 extra: ['Nada', 'Gafas de sol', 'Nariz de payaso', 'Paloma al hombro'],
} as const;
export type Parte = keyof typeof ATUENDO;
export const PARTES = Object.keys(ATUENDO) as Parte[];
/** El número de cada parte en su lista. */
export type Aspecto = Record<Parte, number>;

export const SIN_ASPECTO: Aspecto = { gorro: 0, mochila: 0, extra: 0 };
const DIGITOS = '0123456789abcdefghijklmnopqrstuvwxyz';

/** Vacío si no lleva nada: es lo que se guarda y lo que viaja. */
export function escribirAspecto(a: Aspecto): string {
 const texto = PARTES.map(p => DIGITOS[a[p]] ?? '0').join('');
 return /^0+$/.test(texto) ? '' : texto;
}

/** null si no se entiende o si lleva algo que no existe; vacío, nada puesto. */
export function leerAspecto(x: unknown): Aspecto | null {
 if (x === '') return { ...SIN_ASPECTO };
 if (typeof x !== 'string' || x.length !== PARTES.length) return null;
 const a = {} as Aspecto;
 for (const [i, p] of PARTES.entries()) {
  const n = DIGITOS.indexOf(x[i]);
  if (n < 0 || n >= ATUENDO[p].length) return null;
  a[p] = n;
 }
 return a;
}

/** Lo mismo, pero ya como texto bueno: vacío si no vale. */
export const aspectoLimpio = (x: unknown): string => { const a = leerAspecto(x); return a ? escribirAspecto(a) : ''; };
