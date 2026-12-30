// Lo compartido que se guarda en este navegador, en una base de IndexedDB por servidor y ruta: los cuadros ya vistos, las firmas,
// lo que está por enviar y qué es de uno. Ningún método rechaza: lo que el disco no admite se queda en memoria.
import { copia, type Cuadro } from '../../comun/cuadros.ts';
import type { Marca } from '../../comun/marcas.ts';
import { claveLocal } from '../guardado.ts';
import { SERVIDOR } from './servidor.ts';

/** `enviada`: salió, y no se sabe si llegó. `hecha`: llegó, y es el `pronto` que dijo el servidor; falta que lo guarde. `cuenta`: de quién es, si hay cuentas. */
export type Pendiente = { orden: number; id: string; enviada?: boolean; hecha?: number; cuenta?: string } & ({ marca: Marca } | { quitar: string; cuadro: string });

/** Lo que el servidor todavía no ha aceptado. */
export const sinEnviar = (p: Pendiente): boolean => !(p.enviada && p.hecha);

/** Las imágenes, como data URL. */
export interface Almacen {
 /** De qué servidor (el id que dice al saludar) son los cuadros guardados; null si aún no se sabe. */
 servidor(): Promise<string | null>;
 /**
  * Lo guardado pasa a ser de ese servidor. Si era de otro, fuera los cuadros y el apunte de qué firmas se han subido, que habrá
  * que subir otra vez. Se queda lo que sigue valiendo: las imágenes (su id es su contenido), lo pendiente y qué marcas son de
  * uno (sus ids no se repiten, y si el servidor se rehízo con una copia de las de antes, siguen siendo suyas).
  */
 esDe(servidor: string): Promise<void>;
 cuadro(k: string): Promise<{ n: number; cuadro: Cuadro } | null>;
 /** Si lo guardado ya es de otro servidor (lo ha visto antes otra pestaña), no hace nada. */
 ponerCuadro(k: string, n: number, c: Cuadro, servidor: string): Promise<void>;
 firma(id: string): Promise<string | null>;
 /** Si entre todas pasan de MAX_FIRMAS, fuera las menos usadas que no estén en pendientes. */
 ponerFirma(id: string, imagen: string): Promise<void>;
 /** Por orden. */
 pendientes(): Promise<Pendiente[]>;
 ponerPendiente(p: Pendiente): Promise<void>;
 /** Cómo estaba, si sigue pendiente (otra pestaña puede haberlo enviado o borrado); de paso, apunta si ha salido. En un solo paso. */
 sigue(id: string, enviada?: boolean): Promise<Pendiente | null>;
 /** El servidor la ha aceptado y aún no la ha guardado. */
 hecha(id: string, n: number): Promise<void>;
 /** True si estaba y es seguro que no ha salido de ninguna pestaña. */
 quitarPendiente(id: string): Promise<boolean>;
 /** Ids de lo que es de uno: las marcas (las de `idEnCalle`) y las firmas que ya están en el servidor. */
 mias(): Promise<Set<string>>;
 ponerMia(id: string): Promise<void>;
 quitarMia(id: string): Promise<void>;
}

const MAX_FIRMAS = 20 * 2 ** 20;
/** Lo que se espera a que IndexedDB se abra: a veces no contesta nunca. */
const ABRIR_MS = 3000;

type Ficha = { id: string; peso: number; uso: number };

/** Las firmas que hay que tirar para no pasar de `tope`: las que hace más que no se usan, sin tocar las `intocables`. */
export function sobrantes(fichas: Ficha[], intocables: Set<string>, tope = MAX_FIRMAS): string[] {
 let peso = fichas.reduce((s, f) => s + f.peso, 0);
 const fuera: string[] = [];
 for (const f of [...fichas].sort((a, b) => a.uso - b.uso)) {
  if (peso <= tope) break;
  if (intocables.has(f.id)) continue;
  fuera.push(f.id);
  peso -= f.peso;
 }
 return fuera;
}

const firmasDe = (lista: Pendiente[]) => new Set(lista.flatMap(p => ('marca' in p && p.marca.tipo !== 'trazo' ? [p.marca.firma] : [])));
const porOrden = (lista: Iterable<Pendiente>) => [...lista].sort((a, b) => a.orden - b.orden);

/** Entre lo que es de uno: una firma, y no una marca (que lleva delante su cuadro). */
const esFirma = (id: string) => id[0] === 'f';

class EnMemoria implements Almacen {
 readonly cuadros = new Map<string, { n: number; cuadro: Cuadro }>();
 /** La menos usada, la primera. */
 readonly firmas = new Map<string, string>();
 readonly porEnviar = new Map<string, Pendiente>();
 readonly propias = new Set<string>();
 private suyo: string | null = null;

 async servidor() { return this.suyo; }
 async esDe(servidor: string) {
  if (servidor === this.suyo) return;
  this.suyo = servidor;
  this.cuadros.clear();
  for (const id of this.propias) if (esFirma(id)) this.propias.delete(id);
 }
 async cuadro(k: string) {
  const g = this.cuadros.get(k);
  return g ? { n: g.n, cuadro: copia(g.cuadro) } : null;
 }
 async ponerCuadro(k: string, n: number, c: Cuadro, servidor: string) { if (servidor === this.suyo) this.cuadros.set(k, { n, cuadro: copia(c) }); }
 async firma(id: string) {
  const imagen = this.firmas.get(id);
  if (imagen === undefined) return null;
  this.firmas.delete(id);
  this.firmas.set(id, imagen);
  return imagen;
 }
 async ponerFirma(id: string, imagen: string) {
  this.firmas.delete(id);
  this.firmas.set(id, imagen);
  const fichas = [...this.firmas].map(([f, i], uso) => ({ id: f, peso: i.length, uso }));
  for (const f of sobrantes(fichas, firmasDe([...this.porEnviar.values()]))) this.firmas.delete(f);
 }
 async pendientes() { return porOrden(this.porEnviar.values()).map(p => ({ ...p })); }
 async ponerPendiente(p: Pendiente) { this.porEnviar.set(p.id, { ...p }); }
 async sigue(id: string, enviada?: boolean) {
  const p = this.porEnviar.get(id);
  if (p && enviada !== undefined) this.porEnviar.set(id, { ...p, enviada });
  return p ?? null;
 }
 async hecha(id: string, n: number) {
  const p = this.porEnviar.get(id);
  if (p) this.porEnviar.set(id, { ...p, hecha: n });
 }
 async quitarPendiente(id: string) {
  const p = this.porEnviar.get(id);
  this.porEnviar.delete(id);
  return !!p && !p.enviada;
 }
 async mias() { return new Set(this.propias); }
 async ponerMia(id: string) { this.propias.add(id); }
 async quitarMia(id: string) { this.propias.delete(id); }
}

export function almacenEnMemoria(): Almacen { return new EnMemoria(); }

/** El disco y, para lo que falle (sin sitio, modo privado, conexión perdida), la memoria. */
export function conRespaldo(disco: Almacen): Almacen {
 const memoria = new EnMemoria();
 /** Pendientes que en el disco no están como deberían: sin guardar, o sin borrar. */
 const sinGuardar = new Set<string>(), sinBorrar = new Set<string>();
 /** Las que ya no son mías y en el disco no se han podido quitar. */
 const ajenas = new Set<string>();
 /** Lo del disco es de otro servidor y no se ha podido quitar: ni sus cuadros ni sus firmas subidas valen. */
 let discoAjeno = false;
 const cabe = (f: () => Promise<void>) => f().then(() => true, () => false);
 return {
  servidor: async () => await memoria.servidor() ?? disco.servidor().catch(() => null),
  esDe: async servidor => {
   await memoria.esDe(servidor);
   discoAjeno = !await cabe(() => disco.esDe(servidor));
  },
  cuadro: async k => await memoria.cuadro(k) ?? (discoAjeno ? null : disco.cuadro(k).catch(() => null)),
  ponerCuadro: async (k, n, c, servidor) => {
   if (!discoAjeno && await cabe(() => disco.ponerCuadro(k, n, c, servidor))) memoria.cuadros.delete(k);
   else await memoria.ponerCuadro(k, n, c, servidor);
  },
  firma: async id => await memoria.firma(id) ?? disco.firma(id).catch(() => null),
  ponerFirma: async (id, imagen) => {
   if (await cabe(() => disco.ponerFirma(id, imagen))) memoria.firmas.delete(id);
   else await memoria.ponerFirma(id, imagen);
  },
  // en memoria están todos: si el disco no se puede leer, no parece que se hayan ido
  pendientes: async () => {
   const guardados = await disco.pendientes().catch(() => null);
   if (guardados) {
    const quedan = guardados.filter(p => !sinBorrar.has(p.id) && !sinGuardar.has(p.id));
    for (const id of memoria.porEnviar.keys()) if (!sinGuardar.has(id)) memoria.porEnviar.delete(id);
    for (const p of quedan) memoria.porEnviar.set(p.id, p);
   }
   return memoria.pendientes();
  },
  ponerPendiente: async p => {
   await memoria.ponerPendiente(p);
   sinBorrar.delete(p.id);
   if (await cabe(() => disco.ponerPendiente(p))) sinGuardar.delete(p.id);
   else sinGuardar.add(p.id);
  },
  sigue: async (id, enviada) => {
   if (sinBorrar.has(id)) return null;
   const enDisco = sinGuardar.has(id) ? undefined : await disco.sigue(id, enviada).catch(() => undefined);
   if (enDisco === null) await memoria.quitarPendiente(id);
   const enMemoria = await memoria.sigue(id, enviada);
   return enDisco ?? enMemoria;
  },
  hecha: async (id, n) => {
   await memoria.hecha(id, n);
   if (!sinGuardar.has(id)) await cabe(() => disco.hecha(id, n));
  },
  quitarPendiente: async id => {
   const soloAqui = sinGuardar.delete(id), enMemoria = await memoria.quitarPendiente(id);
   const enDisco = await disco.quitarPendiente(id).catch(() => null);
   if (enDisco === null) sinBorrar.add(id);
   return soloAqui ? enMemoria : enDisco ?? enMemoria;
  },
  mias: async () => {
   for (const id of await disco.mias().catch(() => [])) if (!ajenas.has(id) && !(discoAjeno && esFirma(id))) memoria.propias.add(id);
   return memoria.mias();
  },
  ponerMia: async id => {
   await memoria.ponerMia(id);
   ajenas.delete(id);
   await cabe(() => disco.ponerMia(id));
  },
  quitarMia: async id => {
   await memoria.quitarMia(id);
   if (!await cabe(() => disco.quitarMia(id))) ajenas.add(id);
  },
 };
}

const pedir = <T>(r: IDBRequest<T>) => new Promise<T>((si, no) => {
 r.onsuccess = () => si(r.result);
 r.onerror = () => no(r.error);
});

/** `usos`: el peso y el último uso de cada firma, aparte para no tener que leer las imágenes. */
const TIENDAS = ['cuadros', 'firmas', 'usos', 'pendientes', 'mias', 'ajustes'] as const;
type Tienda = typeof TIENDAS[number];

class EnDisco implements Almacen {
 private db: IDBDatabase;
 constructor(db: IDBDatabase) { this.db = db; }

 /** Una transacción entera: acaba cuando está guardado. */
 private async en<T>(tiendas: Tienda[], modo: IDBTransactionMode, f: (t: (nombre: Tienda) => IDBObjectStore) => Promise<T>): Promise<T> {
  const t = this.db.transaction(tiendas, modo);
  const fin = new Promise<void>((si, no) => {
   t.oncomplete = () => si();
   t.onabort = () => no(t.error ?? new Error('Transacción interrumpida'));
  });
  const [r] = await Promise.all([f(nombre => t.objectStore(nombre)), fin]);
  return r;
 }

 servidor() { return this.en(['ajustes'], 'readonly', async (t): Promise<string | null> => await pedir(t('ajustes').get('servidor')) ?? null); }
 esDe(servidor: string) {
  return this.en(['ajustes', 'cuadros', 'mias'], 'readwrite', async t => {
   if (await pedir(t('ajustes').get('servidor')) === servidor) return;
   await pedir(t('ajustes').put(servidor, 'servidor'));
   await pedir(t('cuadros').clear());
   for (const id of await pedir(t('mias').getAllKeys())) if (esFirma(String(id))) await pedir(t('mias').delete(id));
  });
 }
 cuadro(k: string) { return this.en(['cuadros'], 'readonly', async t => await pedir(t('cuadros').get(k)) ?? null); }
 ponerCuadro(k: string, n: number, cuadro: Cuadro, servidor: string) {
  return this.en(['ajustes', 'cuadros'], 'readwrite', async t => {
   if (await pedir(t('ajustes').get('servidor')) === servidor) await pedir(t('cuadros').put({ n, cuadro }, k));
  });
 }
 async firma(id: string): Promise<string | null> {
  const imagen: string | undefined = await this.en(['firmas'], 'readonly', t => pedir(t('firmas').get(id)));
  if (imagen === undefined) return null;
  // apuntar que se ha usado puede fallar sin que importe
  this.en(['usos'], 'readwrite', async t => { await pedir(t('usos').put({ id, peso: imagen.length, uso: Date.now() })); }).catch(() => {});
  return imagen;
 }
 ponerFirma(id: string, imagen: string) {
  return this.en(['firmas', 'usos', 'pendientes'], 'readwrite', async t => {
   await pedir(t('firmas').put(imagen, id));
   await pedir(t('usos').put({ id, peso: imagen.length, uso: Date.now() } satisfies Ficha));
   const fichas: Ficha[] = await pedir(t('usos').getAll()), pendientes: Pendiente[] = await pedir(t('pendientes').getAll());
   for (const f of sobrantes(fichas, firmasDe(pendientes).add(id))) {
    await pedir(t('firmas').delete(f));
    await pedir(t('usos').delete(f));
   }
  });
 }
 pendientes() { return this.en(['pendientes'], 'readonly', async t => porOrden(await pedir<Pendiente[]>(t('pendientes').getAll()))); }
 ponerPendiente(p: Pendiente) { return this.en(['pendientes'], 'readwrite', async t => { await pedir(t('pendientes').put(p)); }); }
 sigue(id: string, enviada?: boolean) {
  return this.en(['pendientes'], 'readwrite', async t => {
   const p: Pendiente | undefined = await pedir(t('pendientes').get(id));
   if (p && enviada !== undefined) await pedir(t('pendientes').put({ ...p, enviada }));
   return p ?? null;
  });
 }
 hecha(id: string, n: number) {
  return this.en(['pendientes'], 'readwrite', async t => {
   const p: Pendiente | undefined = await pedir(t('pendientes').get(id));
   if (p) await pedir(t('pendientes').put({ ...p, hecha: n }));
  });
 }
 quitarPendiente(id: string) {
  return this.en(['pendientes'], 'readwrite', async t => {
   const p: Pendiente | undefined = await pedir(t('pendientes').get(id));
   await pedir(t('pendientes').delete(id));
   return !!p && !p.enviada;
  });
 }
 mias() { return this.en(['mias'], 'readonly', async t => new Set((await pedir(t('mias').getAllKeys())).map(String))); }
 ponerMia(id: string) { return this.en(['mias'], 'readwrite', async t => { await pedir(t('mias').put(true, id)); }); }
 quitarMia(id: string) { return this.en(['mias'], 'readwrite', async t => { await pedir(t('mias').delete(id)); }); }
}

/** Una por servidor y por ruta, como lo de `localStorage`: con otro servidor, ni los cuadros ni lo pendiente son los mismos. */
export const nombreDeBase = (ruta: string, servidor: string): string => claveLocal(ruta, `calle:${servidor}`);

/** En memoria si IndexedDB falta, falla, está bloqueada por otra pestaña o no contesta. */
export function abrirAlmacen(): Promise<Almacen> {
 return new Promise(listo => {
  let resuelto = false;
  const acabar = (a: Almacen) => { resuelto = true; clearTimeout(tarde); listo(a); };
  const enMemoria = () => { if (!resuelto) acabar(almacenEnMemoria()); };
  const tarde = setTimeout(enMemoria, ABRIR_MS);
  try {
   const r = indexedDB.open(nombreDeBase(location.pathname, SERVIDOR), 1);
   r.onupgradeneeded = () => {
    for (const t of TIENDAS) r.result.createObjectStore(t, t === 'pendientes' || t === 'usos' ? { keyPath: 'id' } : undefined);
   };
   r.onblocked = r.onerror = enMemoria;
   r.onsuccess = () => {
    const db = r.result;
    if (resuelto) return db.close();
    // si otra pestaña trae una versión nueva, no la bloquea: aquí se sigue en memoria
    db.onversionchange = () => db.close();
    acabar(conRespaldo(new EnDisco(db)));
   };
  } catch { enMemoria(); }
 });
}
