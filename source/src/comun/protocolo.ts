// Lo que se dicen el navegador y el servidor, en JSON. Cada lado comprueba lo que le llega: lo que no se entiende es null.
import { esObjeto, propia } from '../calle/guardado.ts';
import type { ConN, Cuadro, Novedad } from './cuadros.ts';
import { esMira } from '../calle/emotes.ts';
import { esApodo } from './apodo.ts';
import { leerAspecto } from './aspecto.ts';
import { esIdCrew, leerMarca, type Marca, type MarcaTrazo } from './marcas.ts';
import { esNumero, leerPolicia, type PoliciaViaja } from './policia.ts';
import { leerRuta, type Tramo } from './recorrido.ts';

/** 2: pósters y pegatinas llevan su tamaño; un servidor de la 1 lo quitaría sin decir nada. 3: el «hola» lleva el token de la cuenta. 4: las crews y sus calles. 5: los gestos de los patinetes. 6: los trazos se contestan antes de guardarlos (`pronto`, «guardado») y pueden ir juntos («marcas»). 7: lo pintado puede estar a más de 10 m. 8: las piezas altas del extintor, con su chorro. 9: la rueda de gestos y a dónde señalas. */
export const VERSION = 9;

/** Lo que puede acompañar a un recorrido. `cada`: cada cuántos segundos se manda. `policia`: la que tiene encima. `mira`: a dónde señalas, si estás señalando: [giro desde tu rumbo, alto de tu cámara], en milirradianes. */
export type Mas = { cada?: number; policia?: PoliciaViaja; mira?: [number, number] };

export type DelNavegador =
 /** `secreto`: 128 bits en base64url. `token`: el de la cuenta, o vacío; con él sobran el secreto y la clave. */
 | { t: 'hola'; version: number; secreto: string; clave: string; token?: string }
 /** La última n que se tiene de cada cuadro. Sustituye a los de antes. */
 | { t: 'ver'; cuadros: Record<string, number> }
 | { t: 'firmas'; ids: string[] }
 /** `imagen`: en base64, sin «data:». */
 | { t: 'firma'; id: string; imagen: string }
 /** `otra`: ya se había enviado, y lo que dijo el servidor entonces (el `pronto` de su «hecho»), o 0 si no se sabe. Así no vuelve lo borrado. */
 | { t: 'marca'; marca: Marca; otra?: number }
 /** Varios trazos de una vez, por orden; a cada uno se le contesta por su cuenta. `malas`: los ids de los que no se entienden, y lo pone quien lee. */
 | { t: 'marcas'; marcas: MarcaTrazo[]; otras?: Record<string, number>; malas?: string[] }
 /** `id`: el de la petición. `de`: el del póster, la pegatina o la pieza. */
 | { t: 'quitar'; id: string; de: string; cuadro: string }
 /** Avisa a quien modera de algo que ha puesto otro. Se contesta con «hecho» (deja de verse), «cupo» o «no» (`propia`, o `revisada`: ya se miró y se queda). */
 | { t: 'denunciar'; id: string; de: string; cuadro: string }
 /** Por dónde se ha ido desde el recorrido anterior. */
 | { t: 'ruta'; tramo: Tramo } & Mas
 /** Le ha tirado una lata al policía `poli` de los que persiguen a `a`. */
 | { t: 'lata'; a: number; poli: number }
 /** Te ve pintar el policía `poli` de los que persiguen a `a`: que te lo dé. */
 | { t: 'coger'; a: number; poli: number }
 /** Lo que se contesta a `a`, que lo ha pedido. `si`: ya es suyo. */
 | { t: 'dado'; a: number; poli: number; si: boolean }
 | { t: 'nada' };

/** `cuantas`: las piezas en pie de cada crew. */
export type ComoQueda = { nombre: string; duena: string; cuantas: Record<string, number> };

export type DelServidor =
 /** `servidor`: cuál es, sorteado al crearse su base; si cambia, lo que se tenía guardado ya no vale. */
 | { t: 'hola'; servidor: string }
 /** `cuenta`: el token no vale, o le falta el apodo. `invitado`: la cuenta vale, pero todavía no puede entrar. `crew`: no ha elegido, o la suya está retirada. `moderado`: le ha echado quien lleva el juego, o aún dura su veto. */
 | { t: 'fuera'; motivo: Motivo }
 /** `completo` sustituye a lo que se tenía, y ya está en `n`; si es null, a lo que se tenía se le aplican las novedades y queda en `n`. */
 | { t: 'cuadro'; cuadro: string; n: number; completo: Cuadro | null; novedades: Novedad[] }
 | { t: 'novedad'; cuadro: string; novedad: Novedad }
 | { t: 'firma'; id: string; imagen: string }
 /** Hecho lo que pedía `id`. `novedad`: lo que cambia en el cuadro; null si ya estaba así, si no se sigue ese cuadro o si era una firma (con `cuadro` vacío). */
 | { t: 'hecho'; id: string; cuadro: string; novedad: Novedad | null;
   /** Si es un trazo que aún no está en la base: su `n`. Hasta que llegue un «guardado» que la alcance, hay que poder reenviarlo. */
   pronto?: number;
   /** Si ha terminado una pieza que cuenta: cómo queda su calle. */
   calle?: ComoQueda }
 /** Todo lo tuyo hasta esa n está ya en la base. */
 | { t: 'guardado'; hasta: number }
 /** Queda poco cupo del día: los trazos, juntos cada tantos segundos; 0, al momento. */
 | { t: 'ahorro'; segundos: number }
 /** De qué crew es cada calle; vacío, de nadie. `todas`: las que tienen dueña, y sustituye a lo de antes; si no, solo las que cambian. */
 | { t: 'calles'; todas: boolean; duenas: Record<string, string>; crew?: string }
 /** `espera`: segundos hasta que merezca la pena volver a enviarlo, por cupo o porque ahora no se ha podido guardar. */
 | { t: 'cupo'; id: string; espera: number }
 | { t: 'no'; id: string; motivo: string }
 | { t: 'gente'; cuantos: number }
 /** Cada cuántos segundos hay que mandar el recorrido propio; 0, nunca: no hay nadie cerca. */
 | { t: 'ritmo'; cada: number }
 /** `quien`: un número al azar por conexión, que no dice nada de su autor. */
 /** `aspecto`: lo que lleva puesto (comun/aspecto.ts). `apodo`: su nombre, si entró con cuenta. Los pone el servidor, que es quien los sabe. */
 | { t: 'ruta'; quien: number; tramo: Tramo; aspecto?: string; apodo?: string } & Mas
 /** `de` te ayuda: le ha tirado una lata a tu policía `poli`. */
 | { t: 'lata'; de: number; poli: number }
 | { t: 'coger'; de: number; poli: number }
 | { t: 'dado'; de: number; poli: number; si: boolean }
 | { t: 'sefue'; quien: number };

/** Lo que cabe en un «marcas»: trazos, y letras entre todos. */
export const JUNTAS = { trazos: 50, letras: 60_000 };
const MAX_TEXTO = 65_536, MAX_CUADROS = 9, MAX_FIRMAS = 100, MAX_ID = 64;
const CUADRO = /^(0|-?[1-9]\d{0,3}),(0|-?[1-9]\d{0,3})$/, BITS_128 = /^[\w-]{22}$/;
const RITMOS = [0, 0.5, 2, 4, 10];
const MOTIVOS = ['clave', 'version', 'lleno', 'prisa', 'cuenta', 'invitado', 'crew', 'calabozo', 'moderado'] as const;
export type Motivo = typeof MOTIVOS[number];
const MAX_TOKEN = 8192;

const esTexto = (x: unknown): x is string => typeof x === 'string';
const esId = (x: unknown): x is string => esTexto(x) && x.length >= 1 && x.length <= MAX_ID;
const esCuadro = (x: unknown): x is string => esTexto(x) && CUADRO.test(x);
const esCuenta = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;

/** Lo que no se entienda se quita: el recorrido vale sin ello. */
function leerMas({ cada, policia, mira }: Record<string, unknown>): Mas {
 const r: Mas = {};
 if (cada !== 0 && RITMOS.includes(cada as number)) r.cada = cada as number;
 if (leerPolicia(policia)) r.policia = policia as PoliciaViaja;
 // Si no cuadra se tira, y el recorrido vale sin ella.
 if (esMira(mira)) r.mira = [mira[0], mira[1]];
 return r;
}

/** El objeto de un texto JSON, o null. */
function leerObjeto(texto: string): Record<string, unknown> | null {
 try {
  const x: unknown = JSON.parse(texto);
  return esObjeto(x) ? x : null;
 } catch { return null; }
}

export function leerDelNavegador(texto: string): DelNavegador | null {
 const x = texto.length <= MAX_TEXTO ? leerObjeto(texto) : null;
 if (!x) return null;
 switch (x.t) {
  case 'nada': return { t: 'nada' };
  case 'ruta': return leerRuta(x.tramo) && { t: 'ruta', tramo: x.tramo as Tramo, ...leerMas(x) };
  case 'lata': case 'coger': return esNumero(x.a) && esNumero(x.poli) ? { t: x.t, a: x.a, poli: x.poli } : null;
  case 'dado': return esNumero(x.a) && esNumero(x.poli) && typeof x.si === 'boolean' ? { t: 'dado', a: x.a, poli: x.poli, si: x.si } : null;
  case 'hola':
   // de otra versión no se sabe qué más trae, pero hay que poder decirle que no vale
   if (esCuenta(x.version) && x.version !== VERSION) return { t: 'hola', version: x.version, secreto: '', clave: '', token: '' };
   return x.version === VERSION && esTexto(x.secreto) && BITS_128.test(x.secreto) && esTexto(x.clave) && (x.token === undefined || esTexto(x.token) && x.token.length <= MAX_TOKEN)
    ? { t: 'hola', version: VERSION, secreto: x.secreto, clave: x.clave, token: x.token ?? '' } : null;
  case 'ver': {
   if (!esObjeto(x.cuadros)) return null;
   const pares = Object.entries(x.cuadros);
   if (pares.length > MAX_CUADROS || !pares.every(([k, n]) => esCuadro(k) && esCuenta(n))) return null;
   return { t: 'ver', cuadros: Object.fromEntries(pares) as Record<string, number> };
  }
  case 'firmas': return Array.isArray(x.ids) && x.ids.length <= MAX_FIRMAS && x.ids.every(esId) ? { t: 'firmas', ids: x.ids } : null;
  case 'firma': return esId(x.id) && esTexto(x.imagen) ? { t: 'firma', id: x.id, imagen: x.imagen } : null;
  case 'marca': {
   const marca = leerMarca(x.marca);
   return marca && { t: 'marca', marca, ...(esCuenta(x.otra) && { otra: x.otra }) };
  }
  case 'marcas': {
   if (!Array.isArray(x.marcas) || !x.marcas.length || x.marcas.length > JUNTAS.trazos) return null;
   const marcas: MarcaTrazo[] = [], malas: string[] = [];
   for (const y of x.marcas) {
    const marca = leerMarca(y);
    if (marca?.tipo === 'trazo') marcas.push(marca);
    else if (esObjeto(y) && esId(y.id)) malas.push(y.id);
    else return null;
   }
   const otras = esObjeto(x.otras) ? Object.fromEntries(marcas.flatMap(({ id }) => { const n = (x.otras as Record<string, unknown>)[id]; return esCuenta(n) ? [[id, n]] : []; })) : {};
   return { t: 'marcas', marcas, ...(Object.keys(otras).length && { otras }), ...(malas.length && { malas }) };
  }
  case 'quitar': case 'denunciar': return esId(x.id) && esId(x.de) && esCuadro(x.cuadro) ? { t: x.t, id: x.id, de: x.de, cuadro: x.cuadro } : null;
  default: return null;
 }
}

/** De un mensaje que no se entiende, el id de lo que pedía, para contestarle que no; null si no lo lleva. */
export function idDePeticion(texto: string): string | null {
 const x = texto.length <= MAX_TEXTO ? leerObjeto(texto) : null;
 const id = x && (x.t === 'marca' ? esObjeto(x.marca) && x.marca.id : (x.t === 'firma' || x.t === 'quitar' || x.t === 'denunciar') && x.id);
 return esId(id) ? id : null;
}

const esDuena = (x: unknown): x is string => x === '' || esIdCrew(x);
function leerComoQueda(x: unknown): ComoQueda | null {
 return esObjeto(x) && esTexto(x.nombre) && esDuena(x.duena) && esObjeto(x.cuantas) && Object.entries(x.cuantas).every(([k, n]) => esIdCrew(k) && esCuenta(n))
  ? { nombre: x.nombre, duena: x.duena, cuantas: x.cuantas as Record<string, number> } : null;
}

function leerNovedad(x: unknown): Novedad | null {
 if (!esObjeto(x) || !esCuenta(x.n)) return null;
 if (propia(x, 'quita')) return Array.isArray(x.quita) && x.quita.every(esId) ? { n: x.n, quita: x.quita } : null;
 const marca = leerMarca(x.marca);
 return marca && { n: x.n, marca };
}

/** Una marca que no se entienda se salta, y las demás valen. */
function leerCuadro(x: unknown): Cuadro | null {
 if (!esObjeto(x)) return null;
 const lista = <M extends Marca>(tipo: M['tipo'], y: unknown): ConN<M>[] => (Array.isArray(y) ? y : []).flatMap(m => {
  const marca = leerMarca(m);
  return marca?.tipo === tipo && esCuenta(m.n) ? [{ ...marca as M, n: m.n }] : [];
 });
 return { posters: lista('poster', x.posters), pegatinas: lista('pegatina', x.pegatinas), trazos: lista('trazo', x.trazos) };
}

export function leerDelServidor(texto: string): DelServidor | null {
 const x = leerObjeto(texto);
 if (!x) return null;
 switch (x.t) {
  case 'hola': return esTexto(x.servidor) && BITS_128.test(x.servidor) ? { t: 'hola', servidor: x.servidor } : null;
  case 'fuera': return MOTIVOS.includes(x.motivo as Motivo) ? { t: 'fuera', motivo: x.motivo as Motivo } : null;
  case 'cuadro': {
   if (!esCuadro(x.cuadro) || !esCuenta(x.n) || !Array.isArray(x.novedades)) return null;
   const completo = x.completo === null ? null : leerCuadro(x.completo);
   if (x.completo !== null && !completo) return null;
   return { t: 'cuadro', cuadro: x.cuadro, n: x.n, completo, novedades: x.novedades.map(leerNovedad).filter(y => y !== null) };
  }
  case 'novedad': {
   const novedad = leerNovedad(x.novedad);
   return esCuadro(x.cuadro) && novedad ? { t: 'novedad', cuadro: x.cuadro, novedad } : null;
  }
  case 'firma': return esId(x.id) && esTexto(x.imagen) ? { t: 'firma', id: x.id, imagen: x.imagen } : null;
  case 'hecho': {
   const calle = leerComoQueda(x.calle);
   return esId(x.id) && (x.cuadro === '' || esCuadro(x.cuadro)) ? { t: 'hecho', id: x.id, cuadro: x.cuadro, novedad: leerNovedad(x.novedad), ...(esCuenta(x.pronto) && { pronto: x.pronto }), ...(calle && { calle }) } : null;
  }
  case 'guardado': return esCuenta(x.hasta) ? { t: 'guardado', hasta: x.hasta } : null;
  case 'ahorro': return esCuenta(x.segundos) && x.segundos <= 60 ? { t: 'ahorro', segundos: x.segundos } : null;
  case 'calles': return typeof x.todas === 'boolean' && esObjeto(x.duenas) && Object.values(x.duenas).every(esDuena) && (x.crew === undefined || esIdCrew(x.crew))
   ? { t: 'calles', todas: x.todas, duenas: x.duenas as Record<string, string>, ...(x.crew !== undefined && { crew: x.crew as string }) } : null;
  case 'cupo': return esId(x.id) && esCuenta(x.espera) ? { t: 'cupo', id: x.id, espera: x.espera } : null;
  case 'no': return esId(x.id) && esTexto(x.motivo) ? { t: 'no', id: x.id, motivo: x.motivo } : null;
  case 'gente': return esCuenta(x.cuantos) ? { t: 'gente', cuantos: x.cuantos } : null;
  case 'ritmo': return RITMOS.includes(x.cada as number) ? { t: 'ritmo', cada: x.cada as number } : null;
  case 'ruta': return esCuenta(x.quien) && leerRuta(x.tramo) ? { t: 'ruta', quien: x.quien, tramo: x.tramo as Tramo, ...leerMas(x), ...(leerAspecto(x.aspecto) && x.aspecto !== '' && { aspecto: x.aspecto as string }), ...(esApodo(x.apodo) && { apodo: x.apodo }) } : null;
  case 'lata': case 'coger': return esNumero(x.de) && esNumero(x.poli) ? { t: x.t, de: x.de, poli: x.poli } : null;
  case 'dado': return esNumero(x.de) && esNumero(x.poli) && typeof x.si === 'boolean' ? { t: 'dado', de: x.de, poli: x.poli, si: x.si } : null;
  case 'sefue': return esCuenta(x.quien) ? { t: 'sefue', quien: x.quien } : null;
  default: return null;
 }
}
