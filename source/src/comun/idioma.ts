// El idioma de la interfaz: cuál toca, dónde se recuerda y a quién se avisa al cambiarlo. Solo de este navegador: no va a la cuenta ni al servidor.
// Va en el paquete principal. El trozo de la calle no lo importa, se lo pasa App (`conectarIdioma`): si lo importaran los dos, habría que bajar un tercer trozo.

export const IDIOMAS = ['es', 'en'] as const;
export type Idioma = (typeof IDIOMAS)[number];
/** Aparte de lo de la partida (estrato.v2:…): vale para toda la web. */
export const CLAVE_IDIOMA = 'estrato.idioma';
export const esIdioma = (x: unknown): x is Idioma => x === 'es' || x === 'en';

/** El primero de los del navegador: cualquier español, en español; cualquier otro, en inglés; sin saberlo, en español. */
export function delNavegador(lenguas: readonly string[] | null | undefined): Idioma {
 const l = lenguas?.[0];
 return !l || /^es(-|_|$)/i.test(l) ? 'es' : 'en';
}
/** Lo que diga la dirección (`?idioma=es` o `?idioma=en`); null si no dice nada que valga. */
export function deLaDireccion(busca: string): Idioma | null {
 const x = new URLSearchParams(busca).get('idioma');
 return esIdioma(x) ? x : null;
}
/** Lo elegido la última vez; null si no hay nada o no se puede leer. */
export function leerIdioma(a: Pick<Storage, 'getItem'> | null): Idioma | null {
 try { const x = a?.getItem(CLAVE_IDIOMA); return esIdioma(x) ? x : null; } catch { return null; }
}
/** Si no se puede guardar, vale para esta visita. */
export function guardarIdioma(a: Pick<Storage, 'setItem'> | null, idioma: Idioma): void {
 try { a?.setItem(CLAVE_IDIOMA, idioma); } catch { /* sin sitio o sin permiso */ }
}

type Sitio = { busca: string; almacen: Pick<Storage, 'getItem' | 'setItem'> | null; lenguas: readonly string[] | null | undefined; /** El `lang` de la página. */ raiz: { lang: string } };

/** El idioma de ahora y quién quiere saber que cambia. */
export class Idiomas {
 private idioma: Idioma;
 private sitio: Sitio;
 private oyentes = new Set<() => void>();
 constructor(sitio: Sitio) {
  const pedido = deLaDireccion(sitio.busca);
  this.sitio = sitio;
  this.idioma = pedido ?? leerIdioma(sitio.almacen) ?? delNavegador(sitio.lenguas);
  if (pedido) guardarIdioma(sitio.almacen, pedido);
  sitio.raiz.lang = this.idioma;
 }
 get actual(): Idioma { return this.idioma; }
 /** Lo elige quien juega: se recuerda. */
 poner(idioma: Idioma): void { guardarIdioma(this.sitio.almacen, idioma); this.pasarA(idioma); }
 /** Se ha elegido en otra pestaña: ya está guardado. */
 deOtraPestana(clave: string | null, valor: string | null): void { if (clave === CLAVE_IDIOMA && esIdioma(valor)) this.pasarA(valor); }
 alCambiar(f: () => void): () => void { this.oyentes.add(f); return () => { this.oyentes.delete(f); }; }
 private pasarA(idioma: Idioma): void {
  if (idioma === this.idioma) return;
  this.idioma = idioma;
  this.sitio.raiz.lang = idioma;
  for (const f of [...this.oyentes]) f();
 }
}

/** El de esta página. Sin página (las pruebas), en español. */
function deEstaPagina(): Idiomas {
 if (typeof document === 'undefined') return new Idiomas({ busca: '', almacen: null, lenguas: null, raiz: { lang: 'es' } });
 let almacen: Storage | null = null, lenguas: readonly string[] | null = null;
 try { almacen = localStorage; } catch { /* sin permiso: vale para esta visita */ }
 try { lenguas = navigator.languages?.length ? navigator.languages : [navigator.language]; } catch { /* no se sabe */ }
 const i = new Idiomas({ busca: location.search, almacen, lenguas, raiz: document.documentElement });
 addEventListener('storage', e => { if (!e.storageArea || e.storageArea === almacen) i.deOtraPestana(e.key, e.newValue); });
 return i;
}
export const idiomas = deEstaPagina();
