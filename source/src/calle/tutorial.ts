// El tutorial: los pasos y las cuentas de por dónde se va. Sin navegador: lo guardado lo lleva useTutorial.ts y lo que se ve, Tutorial.tsx.
import { AJUSTES } from './ajustes.ts';
import { esObjeto } from './guardado.ts';
import { textos, type Textos } from './idioma.ts';

/** Lo que el juego le cuenta al tutorial. Lo rellena VistaCalle con lo que ya sabe, una vez por segundo como mucho. */
export type Hechos = {
 /** Metros andados desde que se bajó a la calle. */ andado: number;
 /** Latas cogidas de la acera, no las que se llevan: se empieza con unas cuantas, y entonces el paso se daría por hecho sin verlo. */ latas: number;
 /** Hojas del cuaderno con algún trazo propio. */ bocetos: number;
 /** Piezas terminadas (las que cuentan). */ piezas: number;
};

/** Lo que se lee de un paso, en un idioma. Están en textos/es.ts y textos/en.ts. */
export type TextoPaso = {
 titulo: string;
 /** Dos o tres líneas. */ texto: string;
 /** En los que llevan `cuando`: lo que hay que hacer, en una línea. */ haz?: string;
 /** Lo que cambia en pantalla táctil. */ tactil?: { texto?: string; haz?: string };
};
export type Paso = TextoPaso & {
 /** Corto, en minúsculas y sin espacios: es lo que se guarda. No se cambia nunca. */ id: string;
 /** Solo sale en la calle compartida. */ online?: boolean;
 /** Si se cumple, el paso se da por hecho solo. */ cuando?: (h: Hechos) => boolean;
};

const A = AJUSTES, { comisaria, hospital } = A.sedes.latas;
/** Los números que se enseñan; en los textos, ya escritos como en su idioma. */
export const NUMEROS = {
 stamina: A.stamina.dura, primera: A.obra.primera, lleva: A.latas.lleva, caben: A.latas.caben, hojas: A.cuaderno.hojas, termina: A.boceto.termina * 100, cerca: A.obra.cerca, llamar: A.gente.llamar,
 aviso: A.aviso, aturde: A.latas.aturde, comisaria, hospital, vigilada: A.vigilada, radio: A.calor.niveles[0].vigilada, detenciones: A.calabozo.detenciones, ancho: A.extintor.anchoMax, alto: A.extintor.altoMax,
};
export type Numeros = Record<keyof typeof NUMEROS, string>;
/** Los textos de todos los pasos en un idioma. */
export const textosDe = (T: Textos): Record<IdPaso, TextoPaso> =>
 T.tutorial(Object.fromEntries(Object.entries(NUMEROS).map(([k, n]) => [k, T.decimal(Math.round(n * 100) / 100)])) as Numeros);

/**
 * Para añadir un paso:
 * 1. Su línea al final del bloque que le toque, con un `id` nuevo. Nunca se cambia un `id` ni el orden: quien ya lo hizo volvería a verlo.
 * 2. Sus textos, en textos/es.ts y textos/en.ts. Si enseña un número, que salga de AJUSTES: en `NUMEROS`.
 * 3. Si necesita saber algo que el juego aún no cuenta, un campo en `Hechos`, que se rellena en VistaCalle.tsx donde eso ya pasa (nada por fotograma).
 * 4. Si lleva `cuando`, pasa a ser obligatorio para las cuentas nuevas; lleva también `haz`, y su línea en la tabla de test/tutorial.test.ts.
 * 5. Si nombra una tecla, `tactil.texto` con el botón que sale en el móvil, entre comillas y escrito igual.
 * 6. `npm --prefix source test` y una captura.
 */
const LISTA = [
 // La calle
 { id: 'andar', cuando: h => h.andado >= 20 }, { id: 'obra' }, { id: 'latas', cuando: h => h.latas > 0 }, { id: 'cuaderno', cuando: h => h.bocetos > 0 }, { id: 'pieza', cuando: h => h.piezas > 0 },
 // El riesgo
 { id: 'testigos' }, { id: 'patrulla' }, { id: 'cogido' }, { id: 'calabozo' },
 // Lo demás
 { id: 'pegar' }, { id: 'barrio' }, { id: 'extintor' }, { id: 'ajustes' }, { id: 'compartida', online: true },
] as const satisfies readonly Pick<Paso, 'id' | 'online' | 'cuando'>[];
export type IdPaso = (typeof LISTA)[number]['id'];
/** Los textos se leen al mirarlos, en el idioma de ese momento. */
export const PASOS: readonly Paso[] = LISTA.map((p): Paso => {
 const t = () => textosDe(textos())[p.id];
 return { ...p, get titulo() { return t().titulo; }, get texto() { return t().texto; }, get haz() { return t().haz; }, get tactil() { return t().tactil; } };
});

export const textoDe = (p: Paso, tactil: boolean): string => (tactil && p.tactil?.texto) || p.texto;
export const hazDe = (p: Paso, tactil: boolean): string | undefined => (tactil && p.tactil?.haz) || p.haz;

/** `visto`: ya se abrió solo una vez. `hechos`: los ids de los pasos ya dados por hechos, también los saltados. `cumplidos`: los de hacer que se han hecho de verdad. */
export type Guardado = { version: 1; visto: boolean; hechos: string[]; cumplidos: string[] };
export const NUEVO: Guardado = { version: 1, visto: false, hechos: [], cumplidos: [] };

/** Los que se hacen: obligatorios la primera vez que una cuenta va a jugar online. */
export const BASICOS: readonly Paso[] = PASOS.filter(p => p.cuando);
/** Los que aún no se han hecho de verdad: saltarlos no vale. */
export const faltanBasicos = (g: Guardado): Paso[] => BASICOS.filter(p => !g.cumplidos.includes(p.id));

/** Los que salen: el de la calle compartida, solo en ella. */
export const visibles = (online: boolean): readonly Paso[] => (online ? PASOS : PASOS.filter(p => !p.online));
export const pendientes = (g: Guardado, online: boolean): Paso[] => visibles(online).filter(p => !g.hechos.includes(p.id));
/** El de al lado en la lista; null si no hay. */
const vecino = (id: string, lista: readonly Paso[], n: 1 | -1): Paso | null => { const i = lista.findIndex(p => p.id === id); return i < 0 ? null : lista[i + n] ?? null; };
export const siguiente = (id: string, lista: readonly Paso[] = PASOS): Paso | null => vecino(id, lista, 1);
export const anterior = (id: string, lista: readonly Paso[] = PASOS): Paso | null => vecino(id, lista, -1);

/** Lo da por hecho. Si ya lo estaba o no existe, devuelve el mismo. */
export const marcar = (g: Guardado, id: string): Guardado => (g.hechos.includes(id) || !PASOS.some(p => p.id === id) ? g : { ...g, hechos: [...g.hechos, id] });
/** Todos los que salen, por hechos: no vuelve a abrirse solo. */
export const saltar = (g: Guardado, online: boolean): Guardado => ({ ...visibles(online).reduce((x, p) => marcar(x, p.id), g), visto: true });
/** Hecho de verdad. Los que solo se leen no cuentan. */
const cumplir = (g: Guardado, id: string): Guardado => (g.cumplidos.includes(id) || !BASICOS.some(p => p.id === id) ? g : { ...g, cumplidos: [...g.cumplidos, id] });
/** Los que ya se cumplen, por hechos, se esté en ellos o no. */
export const alCumplir = (g: Guardado, h: Hechos): Guardado => BASICOS.reduce((x, p) => (p.cuando!(h) ? cumplir(marcar(x, p.id), p.id) : x), g);

/** Dónde se está. `leyendo`: en tarjeta; si no, en la línea de lo que hay que hacer. `repaso`: viéndolo entero otra vez, también lo hecho. `basico`: solo los obligatorios que falten. */
export type En = { id: string; leyendo: boolean; repaso: boolean; basico?: true };
/** Por el primero que falte; con todo hecho, desde el principio. La primera vez se empieza leyendo, aunque sea de los de hacer. */
export function abrirEn(g: Guardado, online: boolean): En {
 const falta = pendientes(g, online)[0];
 return falta ? { id: falta.id, leyendo: !falta.cuando || !g.visto, repaso: false } : { id: visibles(online)[0].id, leyendo: true, repaso: true };
}
/** Por el primer obligatorio que falte, con su tarjeta; null si no falta ninguno. */
export function abrirBasico(g: Guardado): En | null {
 const falta = faltanBasicos(g)[0];
 return falta ? { id: falta.id, leyendo: true, repaso: false, basico: true } : null;
}
/** «Siguiente», o lo que había que hacer ya está hecho: adónde se va (null, se acabó) y lo que queda guardado. */
export function seguir(g: Guardado, en: En, online: boolean): { guardado: Guardado; en: En | null } {
 if (en.basico) return { guardado: g, en: g.cumplidos.includes(en.id) ? abrirBasico(g) : { ...en, leyendo: false } };
 const lista = visibles(online), p = lista.find(x => x.id === en.id);
 if (p?.cuando && !g.hechos.includes(p.id)) return { guardado: g, en: { ...en, leyendo: false } };
 const guardado = marcar(g, en.id);
 let q = siguiente(en.id, lista);
 while (q && !en.repaso && guardado.hechos.includes(q.id)) q = siguiente(q.id, lista);
 return { guardado, en: q && { id: q.id, leyendo: !q.cuando || guardado.hechos.includes(q.id), repaso: en.repaso } };
}
export function atras(en: En, online: boolean): En | null {
 const p = en.basico ? null : anterior(en.id, visibles(online));
 return p && { ...en, id: p.id, leyendo: true };
}

/** El paso, para leerlo: en tarjeta, uno de hacer es como los demás. */
export const deLeer = (p: Paso): Paso => ({ ...p, cuando: undefined });
/** Si se para el mundo: leyendo, y nunca en la calle compartida, que es de todos. */
export const paraElMundo = (p: Paso | null, red: boolean): boolean => !!p && !p.cuando && !red;

/** Lo guardado; si no se entiende, de cero. Los ids que ya no existen se tiran. */
export function leerTutorial(a: Pick<Storage, 'getItem'> | null, clave: string): Guardado {
 try {
  const x: unknown = JSON.parse(a?.getItem(clave) ?? 'null');
  if (!esObjeto(x) || x.version !== 1 || typeof x.visto !== 'boolean' || !Array.isArray(x.hechos)) return NUEVO;
  const g = x.hechos.reduce<Guardado>((g, id) => marcar(g, id), { ...NUEVO, visto: x.visto });
  return Array.isArray(x.cumplidos) ? x.cumplidos.reduce<Guardado>((g, id) => cumplir(g, id), g) : g;
 } catch { return NUEVO; }
}
/** false si no se ha podido guardar: vale hasta recargar. */
export function guardarTutorial(a: Pick<Storage, 'setItem'> | null, clave: string, g: Guardado): boolean {
 try { if (!a) return false; a.setItem(clave, JSON.stringify(g)); return true; } catch { return false; }
}
