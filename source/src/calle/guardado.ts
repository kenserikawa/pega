// Lo pegado, guardado en este navegador: las firmas (id → imagen), cuál es la actual, los pósters,
// cada uno relativo a su pared para que siga en su sitio aunque se regenere la escena, y las pegatinas,
// cada una relativa a su señal, farola, semáforo o escultura.
// Se valida al leer: un dato roto o manipulado no rompe la web, y no se borra hasta el siguiente guardado.
import { alturasPoster, LADO } from './pared.ts';
import { alcanceSolape, type ConTam, esTam, ladoPoster } from './tamano.ts';

export type Poster = { id: string; firma: string; edificio: string; tramo: number; s: number; y: number; giro: number; fecha: string } & ConTam;
export type Pegatina = { id: string; firma: string; objeto: string; parte: string; cara: number; u: number; v: number; giro: number; fecha: string } & ConTam;
export type Pegado = { version: 1; actual: string; firmas: Record<string, string>; posters: Poster[]; pegatinas: Pegatina[] };
export type ModoGuardado = 'disponible' | 'sin-guardar' | 'recuperado';

export const VACIO: Pegado = Object.freeze({ version: 1, actual: '', firmas: Object.freeze({}), posters: Object.freeze([]) as unknown as Poster[], pegatinas: Object.freeze([]) as unknown as Pegatina[] }) as Pegado;
export const GIRO_MAX = 3 * Math.PI / 180;
/** Dos pósters medianos más cerca que esto pueden solaparse. */
export const ALCANCE_SOLAPE = alcanceSolape(LADO, LADO);

const ID_FIRMA = /^f[\w-]{1,40}$/;
const ID_POSTER = /^p[\w-]{1,40}$/;
const IMAGEN = /^data:image\/(webp|png);base64,[A-Za-z0-9+/]+={0,2}$/;
export const MAX_IMAGEN = 400_000;
export const MAX_POR_OBJETO = 40;
const ID_PEGATINA = /^s[\w-]{1,40}$/;
const PARTE = /^(poste|base|columna|escultura|peatones|pulsador|placa:\d{1,2})$/;
export const GIRO_PEGATINA = 15 * Math.PI / 180;
/** Sin campo, el mediano. */
const valeTam = (p: Record<string, unknown>): p is Record<string, unknown> & ConTam => !('tam' in p) || esTam(p.tam);

/** estrato.v2:<ruta>:<nombre>, con la ruta acabada en barra y sin index.html (como la clave de la tinta). */
export const claveLocal = (pathname: string, nombre: string) =>
 `estrato.v2:${pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/')}:${nombre}`;

export const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
export const propia = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const numeroEntre = (x: unknown, a: number, b: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b;
const esFecha = (x: unknown) => typeof x === 'string' && x.length <= 40 && !Number.isNaN(Date.parse(x));

/** El sitio de un póster, sin mirar su id, su firma ni su fecha: también lo usan las marcas compartidas. */
export function esSitioPoster(p: Record<string, unknown>): boolean {
 if (!valeTam(p)) return false;
 const [min, max] = alturasPoster(ladoPoster(p));
 return typeof p.edificio === 'string' && p.edificio.length >= 1 && p.edificio.length <= 80
  && Number.isInteger(p.tramo) && numeroEntre(p.tramo, 0, 10_000)
  && numeroEntre(p.s, 0, 1000)
  && numeroEntre(p.y, min - 1e-6, max + 1e-6)
  && numeroEntre(p.giro, -GIRO_MAX - 1e-9, GIRO_MAX + 1e-9);
}

/** Lo mismo para una pegatina. */
export function esSitioPegatina(p: Record<string, unknown>): boolean {
 return typeof p.objeto === 'string' && p.objeto.length >= 1 && p.objeto.length <= 80
  && typeof p.parte === 'string' && PARTE.test(p.parte)
  && Number.isInteger(p.cara) && numeroEntre(p.cara, 0, 2)
  && numeroEntre(p.u, -2 * Math.PI, 2 * Math.PI)
  && numeroEntre(p.v, -2.5, 2.5)
  && valeTam(p)
  && numeroEntre(p.giro, -GIRO_PEGATINA - 1e-9, GIRO_PEGATINA + 1e-9);
}

function esPoster(p: unknown, firmas: Record<string, unknown>): p is Poster {
 return esObjeto(p)
  && typeof p.id === 'string' && ID_POSTER.test(p.id)
  && typeof p.firma === 'string' && propia(firmas, p.firma)
  && esSitioPoster(p)
  && esFecha(p.fecha);
}

function esPegatina(p: unknown, firmas: Record<string, unknown>): p is Pegatina {
 return esObjeto(p)
  && typeof p.id === 'string' && ID_PEGATINA.test(p.id)
  && typeof p.firma === 'string' && propia(firmas, p.firma)
  && esSitioPegatina(p)
  && esFecha(p.fecha);
}

/** Las pegatinas se filtran una a una: una rota (o sin firma, porque la limpió una pestaña con la versión anterior) no se lleva lo demás. */
function pegatinasValidas(x: unknown, firmas: Record<string, unknown>): Pegatina[] {
 if (!Array.isArray(x)) return [];
 const ids = new Set<string>();
 return x.filter((p): p is Pegatina => {
  if (!esPegatina(p, firmas) || ids.has(p.id)) return false;
  ids.add(p.id);
  return true;
 });
}

export function esPegado(x: unknown): x is Omit<Pegado, 'pegatinas'> {
 if (!esObjeto(x) || x.version !== 1 || typeof x.actual !== 'string' || !esObjeto(x.firmas) || !Array.isArray(x.posters)) return false;
 const firmas = x.firmas;
 for (const [k, v] of Object.entries(firmas))
  if (!ID_FIRMA.test(k) || typeof v !== 'string' || v.length > MAX_IMAGEN || !IMAGEN.test(v)) return false;
 if (x.actual !== '' && !propia(firmas, x.actual)) return false;
 const ids = new Set<string>();
 for (const p of x.posters) {
  if (!esPoster(p, firmas) || ids.has(p.id)) return false;
  ids.add(p.id);
 }
 return true;
}

/** Quita las firmas que no usa ningún póster ni pegatina y que no son la actual. */
export function limpiar(d: Pegado): Pegado {
 const usadas = new Set([...d.posters, ...d.pegatinas].map(p => p.firma));
 usadas.add(d.actual);
 return { ...d, firmas: Object.fromEntries(Object.entries(d.firmas).filter(([k]) => usadas.has(k))) };
}

export const conFirma = (d: Pegado, id: string, imagen: string): Pegado => limpiar({ ...d, actual: id, firmas: { ...d.firmas, [id]: imagen } });
export const conPoster = (d: Pegado, p: Poster): Pegado => limpiar({ ...d, posters: [...d.posters, p] });
export const sinPoster = (d: Pegado, id: string): Pegado => limpiar({ ...d, posters: d.posters.filter(p => p.id !== id) });

/** Con más de MAX_POR_OBJETO en un objeto, se van las más antiguas de ese objeto. */
export function conPegatina(d: Pegado, p: Pegatina): Pegado {
 const pegatinas = [...d.pegatinas, p];
 let sobran = pegatinas.filter(q => q.objeto === p.objeto).length - MAX_POR_OBJETO;
 return limpiar({ ...d, pegatinas: pegatinas.filter(q => q.objeto !== p.objeto || sobran-- <= 0) });
}
export const sinPegatina = (d: Pegado, id: string): Pegado => limpiar({ ...d, pegatinas: d.pegatinas.filter(p => p.id !== id) });

/** Prefijo, la hora en base 36 y 4 caracteres al azar. */
export function nuevoId(prefijo: 'p' | 'f' | 'g' | 's'): string {
 const azar = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).padStart(4, '0').slice(-4);
 return prefijo + Date.now().toString(36) + azar;
}

export function leer(almacen: Storage | null, clave: string): { datos: Pegado; modo: ModoGuardado } {
 if (!almacen) return { datos: VACIO, modo: 'sin-guardar' };
 let texto: string | null;
 try { texto = almacen.getItem(clave); } catch { return { datos: VACIO, modo: 'sin-guardar' }; }
 if (texto === null) return { datos: VACIO, modo: 'disponible' };
 try {
  const x: unknown = JSON.parse(texto);
  if (esPegado(x)) return { datos: { ...x, pegatinas: pegatinasValidas((x as Record<string, unknown>).pegatinas, x.firmas) }, modo: 'disponible' };
 } catch { /* copia rota */ }
 return { datos: VACIO, modo: 'recuperado' };
}

/** Sin espacio, 'lleno' y lo que había sigue intacto (setItem no escribe a medias). */
/** Ante un evento 'storage' (otra pestaña guardó): lo que ahora hay en mi clave, o null si no me toca o no se lee bien. */
export function deOtraPestana(clave: string | null, almacen: Storage | null, miClave: string): Pegado | null {
 if (clave !== null && clave !== miClave) return null;
 const r = leer(almacen, miClave);
 return r.modo === 'disponible' ? r.datos : null;
}

export function escribir(almacen: Storage, clave: string, d: Pegado): 'guardado' | 'lleno' | 'error' {
 try { almacen.setItem(clave, JSON.stringify(limpiar(d))); return 'guardado'; }
 catch (e) {
  return e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') ? 'lleno' : 'error';
 }
}
