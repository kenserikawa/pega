// El tutorial: los pasos y las cuentas de por dónde se va. Sin navegador: lo guardado lo lleva useTutorial.ts y lo que se ve, Tutorial.tsx.
import { AJUSTES } from './ajustes.ts';
import { esObjeto } from './guardado.ts';

/** Lo que el juego le cuenta al tutorial. Lo rellena VistaCalle con lo que ya sabe, una vez por segundo como mucho. */
export type Hechos = {
 /** Metros andados desde que se bajó a la calle. */ andado: number;
 /** Latas cogidas de la acera, no las que se llevan: se empieza con unas cuantas, y entonces el paso se daría por hecho sin verlo. */ latas: number;
 /** Hojas del cuaderno con algún trazo propio. */ bocetos: number;
 /** Piezas terminadas (las que cuentan). */ piezas: number;
};

export type Paso = {
 /** Corto, en minúsculas y sin espacios: es lo que se guarda. No se cambia nunca. */ id: string;
 titulo: string;
 /** Dos o tres líneas. */ texto: string;
 /** Solo sale en la calle compartida. */ online?: boolean;
 /** Si se cumple, el paso se da por hecho solo. */ cuando?: (h: Hechos) => boolean;
 /** En los que llevan `cuando`: lo que hay que hacer, en una línea. */ haz?: string;
 /** Lo que cambia en pantalla táctil. */ tactil?: { texto?: string; haz?: string };
};

/** Con coma decimal. */
const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
/** El mismo texto con la tecla y, en pantalla táctil, con el botón. */
const segun = (f: (que: string) => string, tecla: string, boton: string, haz?: string): Pick<Paso, 'texto' | 'tactil'> => ({ texto: f(tecla), tactil: { texto: f(boton), haz } });
const A = AJUSTES, { comisaria, hospital } = A.sedes.latas;

/**
 * Para añadir un paso:
 * 1. Su objeto al final del bloque que le toque, con un `id` nuevo. Nunca se cambia un `id` ni el orden: quien ya lo hizo volvería a verlo.
 * 2. Si necesita saber algo que el juego aún no cuenta, un campo en `Hechos`, que se rellena en VistaCalle.tsx donde eso ya pasa (nada por fotograma).
 * 3. Si lleva `cuando`, pasa a ser obligatorio para las cuentas nuevas; lleva también `haz`, y su línea en la tabla de test/tutorial.test.ts.
 * 4. Si enseña un número, que salga de AJUSTES.
 * 5. Si nombra una tecla, `tactil.texto` con el botón que sale en el móvil, entre « ». Si solo cambia eso, `segun`.
 * 6. `npm --prefix source test` y una captura.
 */
export const PASOS: readonly Paso[] = [
 // La calle
 { id: 'andar', titulo: 'Andar y mirar', cuando: h => h.andado >= 20, haz: 'Anda un poco: W A S D',
  texto: `Con W A S D o ↑ ↓ andas y con el ratón miras (un clic lo captura). Mayúsculas corre: ${num(A.stamina.dura)} segundos de stamina a tope y luego más despacio.`,
  tactil: { haz: 'Anda un poco con el joystick', texto: 'El joystick de la izquierda anda, y al borde corre; arrastrando por la pantalla miras.' } },
 { id: 'obra', titulo: 'La obra',
  texto: `El chip amarillo dice qué calle te toca y a cuántos metros, con una flecha. Una pieza en cada calle, en orden: ${num(A.obra.primera)} calles la primera vez.` },
 { id: 'latas', titulo: 'Las latas', cuando: h => h.latas > 0, haz: 'Coge una lata de la acera',
  texto: `Sin latas no se pinta. Empiezas con ${num(A.latas.lleva)} y por la acera hay más, amarillas y negras: se cogen pasando por encima. En la mochila caben ${num(A.latas.caben)}.` },
 { id: 'cuaderno', titulo: 'El cuaderno', cuando: h => h.bocetos > 0, haz: 'Dibuja un boceto en el cuaderno (L)',
  ...segun(q => `Con ${q} te sientas a dibujar. Tiene ${num(A.cuaderno.hojas)} hojas; la primera es para la pieza de tu crew. En local el tiempo se para mientras dibujas. Lo que pintes a mano alzada, sin boceto, no cuenta.`, 'L (o el botón Cuaderno)', '«Cuaderno»', 'Dibuja un boceto en el cuaderno') },
 { id: 'pieza', titulo: 'Repasar el boceto', cuando: h => h.piezas > 0, haz: 'Repasa tu boceto en una pared (F)',
  ...segun(q => `Delante de una pared, ${q}: el boceto se ve translúcido encima y se repasa. Ocho colores y tres boquillas. Cuenta a partir del ${num(A.boceto.termina * 100)} %, y para la obra, a ${num(A.obra.cerca)} metros o menos de la calle que toca.`, 'F (o Graffiti)', '«Graffiti»', 'Repasa tu boceto en una pared') },
 // El riesgo
 { id: 'testigos', titulo: 'Te ven',
  texto: `Quien te ve pintar se para y decide: casi todos pasan, uno de cada cinco llama durante ${num(A.gente.llamar)} segundos y entonces sale la patrulla, y uno de cada cien es policía de paisano y va a por ti. Si das con una lata a quien llama, se le olvida.` },
 { id: 'patrulla', titulo: 'La patrulla',
  ...segun(q => `Avisa ${num(A.aviso)} segundos antes y llega por las calles de verdad, a veces en moto. Te libras si los pierdes de vista. ${q} le tira una al que te persigue y lo deja ${num(A.latas.aturde)} segundos sin correr.`, 'Q (o Tirar lata)', '«Tirar lata»') },
 { id: 'cogido', titulo: 'Si te cogen',
  texto: `Sales de una comisaría, ${comisaria ? `con ${num(comisaria)}` : 'sin'} latas, o de un hospital, con ${num(hospital)} y cojeando un rato. Son ${num(A.vigilada)} segundos sin poder pintar a ${num(A.calor.niveles[0].vigilada)} metros a la redonda, y pierdes la racha. Lo pintado, lo pegado y la obra no se pierden.` },
 { id: 'calabozo', titulo: 'Tres y a casa',
  texto: `Con ${num(A.calabozo.detenciones)} detenciones en el día (también cuentan los guardias del metro) sale el expediente. En local te sueltan, la cuenta vuelve a cero y sigues jugando; online, no vuelves a la calle hasta la medianoche de Madrid.` },
 // Lo demás
 { id: 'pegar', titulo: 'Pósters y pegatinas',
  texto: 'Con E (o Sticker) pegas un póster en una fachada o una pegatina en señales, farolas y semáforos. La firma se dibuja una vez; antes de pegar, T (o Tamaño) cambia el tamaño.',
  tactil: { texto: 'Con «Sticker» pegas un póster en una fachada o una pegatina en señales, farolas y semáforos. La firma se dibuja una vez; antes de pegar, «Tamaño» cambia el tamaño.' } },
 { id: 'barrio', titulo: 'Por el barrio',
  texto: 'Espacio trepa las rejas y sube por las escaleras de incendios; C te agacha y te ven a la mitad de distancia; B coge una bici o un patinete; T en una boca de metro te lleva a otra estación; V abre los gestos.',
  tactil: { texto: 'Los botones salen al acercarte: «Trepar» las rejas, «Subir» por las escaleras de incendios, «Coger» una bici o un patinete y «Metro» en una boca. Con «Agacharse» te ven a la mitad de distancia. «Gestos» abre la rueda de gestos.' } },
 { id: 'extintor', titulo: 'El extintor de pintura',
  ...segun(q => `Por la calle hay válvulas, botes y extintores vacíos. ${q} pinta una pieza de hasta ${num(A.extintor.anchoMax)} × ${num(A.extintor.altoMax)} metros sin moverte de la acera. A cuestas no hay sprint ni bici.`, 'Con R montas la válvula o cargas un bote, y luego F', 'Monta la válvula con «Montar» o carga un bote con «Recargar»; luego, «Graffiti»') },
 { id: 'ajustes', titulo: 'Ajustes y ropa',
  texto: 'N quita el sonido. En Ajustes, desde la pausa, están «Reducir movimiento» y tu cuenta. La ropa no se compra: se gana jugando.',
  tactil: { texto: 'El altavoz de arriba quita el sonido. En Ajustes, desde la pausa, están «Reducir movimiento» y tu cuenta. La ropa no se compra: se gana jugando.' } },
 { id: 'compartida', titulo: 'La calle compartida', online: true,
  texto: 'Con cuenta y online, lo que pintas lo ven todos y cada calle es de la crew con más piezas en pie. Sin cuenta, lo que pintas solo lo ves tú.' },
];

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
