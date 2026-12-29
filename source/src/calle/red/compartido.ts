// Lo que hay pegado y pintado en la calle entre todos, visto desde este navegador: lo que ha contado el servidor y, encima, lo de
// uno que aún no ha confirmado. Se dibuja al momento, se guarda, se envía cuando se puede y se reenvía sin repetirlo.
import type { Punto } from '../../../datos/lib/tipos.ts';
import { alrededor, aplicar, avanzar, copia, type Cuadro, cuadroDe, piezasDe, type Seguido, vacio } from '../../comun/cuadros.ts';
import { idFirma, idMarca, ladoImagen, leerMarca, LIMITES, type Marca } from '../../comun/marcas.ts';
import type { DelNavegador, DelServidor } from '../../comun/protocolo.ts';
import { type Indice, posicionDe } from '../../comun/sitio.ts';
import type { Pieza, Trazo } from '../graffiti.ts';
import type { Pegatina, Poster } from '../guardado.ts';
import type { Almacen, Pendiente } from './almacen.ts';
import { type Conexion, type EstadoRed, RELOJ, type Reloj } from './conexion.ts';

/** Los ids de pósters, pegatinas y piezas son los de `idEnCalle`. `firmas`: las que ya se tienen, como data URL. */
export type Vista = {
 posters: Poster[]; pegatinas: Pegatina[]; piezas: Pieza[]; firmas: Record<string, string>;
 estado: EstadoRed; gente: number; pendientes: number; esperandoCupo: boolean;
};

/** Lo que gasta cada cosa: cada clase tiene su cupo, y va de una en una para que llegue en orden. */
type Clase = 'pegar' | 'trazos' | 'quitar' | 'firmas';
/** `de`: el póster, la pegatina o la pieza que cambia. `duda`: un borrado que aún no se sabe si hay que enviar; mientras, nada de esa cosa sale. */
type EnCola = { p: Pendiente; cuadro: string; de: string; duda?: boolean };
type EnCuadro = Pick<Vista, 'posters' | 'pegatinas' | 'piezas'> & { cuadro: Cuadro };

/** Lo pendiente va encima de todo lo del servidor. */
const N_PENDIENTE = Number.MAX_SAFE_INTEGER / 2;
const GUARDAR_MS = 2000;
const OCULTA_MS = 250;
const DIA = 86_400;
const MAX_IDS = 100;      // firmas por mensaje

const TEXTOS: Record<string, string> = {
 lleno: 'En esta zona ya no cabe nada más.',
 sitio: 'Ahí no se puede poner: se ha quitado.',
 firma: 'No se ha podido compartir tu firma: se ha quitado lo que la llevaba.',
 otro: 'No se ha podido compartir: se ha quitado.',
 quitar: 'No se ha podido borrar.',
 cupo: 'Se compartirá más tarde.',
};

/** Los ids se pueden repetir en cuadros distintos: en la calle, cada cosa se distingue por su cuadro y su id. */
export const idEnCalle = (cuadro: string, id: string): string => `${cuadro}:${id}`;
/** El que tiene en el servidor. */
export const idDeMarca = (enCalle: string): string => enCalle.slice(enCalle.indexOf(':') + 1);

const grupo = (m: Marca) => (m.tipo === 'trazo' ? m.pieza : m.id);
const todas = (c: Cuadro): Marca[] => [...c.posters, ...c.pegatinas, ...c.trazos];
const claseDe = (p: Pendiente): Clase => ('quitar' in p ? 'quitar' : p.marca.tipo === 'trazo' ? 'trazos' : 'pegar');
/** La firma que lleva, si lleva. */
const firmaDe = (p: Pendiente) => ('marca' in p && p.marca.tipo !== 'trazo' ? p.marca.firma : null);

/** La imagen de otro, en base64, como data URL; null si no es la de ese id o no es un PNG o WebP de los que se aceptan. */
export async function urlDeFirma(id: string, imagen: string): Promise<string | null> {
 if (imagen.length > Math.ceil(LIMITES.firmaBytes / 3) * 4) return null;
 let texto: string;
 try { texto = atob(imagen); } catch { return null; }
 if (texto.length > LIMITES.firmaBytes) return null;
 const bytes = Uint8Array.from(texto, c => c.charCodeAt(0)), lado = ladoImagen(bytes);
 if (lado === null || lado > LIMITES.firmaLado || await idFirma(bytes) !== id) return null;
 return `data:image/${bytes[0] === 0x89 ? 'png' : 'webp'};base64,${btoa(texto)}`;
}

/** Llama a `f` una vez, en el próximo fotograma o, si la pestaña está oculta y no los hay, un poco después. */
export function alFotograma(f: () => void, reloj: Reloj = RELOJ): void {
 let hecho = false;
 const una = () => {
  if (hecho) return;
  hecho = true;
  reloj.quitar(tarde);
  f();
 };
 const tarde = reloj.poner(una, OCULTA_MS);
 if (typeof requestAnimationFrame === 'function') requestAnimationFrame(una);
}

export class Compartido {
 alCambiar: (v: Vista) => void = () => {};
 alAvisar: (texto: string) => void = () => {};
 private almacen: Almacen;
 private conexion: Conexion;
 private zona: Indice;
 private reloj: Reloj;
 private fotograma: (f: () => void) => void;

 private estado: EstadoRed = 'apagada';
 private gente = 0;
 /** El cuadro en el que se está y los de alrededor, y los que ya se han leído del almacén. */
 private nueve: string[] = [];
 private cuadros = new Map<string, Seguido>();
 /** Los que ya se han puesto al día en esta conexión: solo a esos se les pueden aplicar novedades sin saltarse ninguna. */
 private alDia = new Set<string>();
 /** Por cuadro, la n que se dijo en cada `ver` sin contestar. */
 private pedidos = new Map<string, number[]>();
 private faltaVer = false;
 /** En esta conexión: si ya se ha mandado un `ver`, y si ya se ha mirado qué ha hecho otra pestaña. */
 private visto = false;
 private repasado = false;
 private turno = 0;
 /** De qué servidor es lo que se tiene, y si en esta conexión ya se sabe que es el mismo: hasta entonces no se pide nada. */
 private servidor: string | null = null;
 private identificado = false;

 /** Lo que está por enviar o sin contestar, por orden. */
 private cola: EnCola[] = [];
 /** Hecho, pero el cuadro que se tiene aún no lo dice: sigue a la vista hasta que llegue algo de ese cuadro. */
 private confirmadas: EnCola[] = [];
 private mias = new Set<string>();
 private orden = 0;
 private enVuelo = new Map<Clase, string>();
 /** Hasta cuándo no hay cupo. */
 private cerrado: Record<Clase, number> = { pegar: 0, trazos: 0, quitar: 0, firmas: 0 };
 private avisadoCupo = false;
 /** Marcas rechazadas una vez porque el servidor no conocía su firma. */
 private repetidas = new Set<string>();
 private despertador: unknown = null;

 private imagenes = new Map<string, string>();
 /** Firmas que se están buscando en el almacén, las que no estaban, y las pedidas al servidor en esta conexión. */
 private buscando = new Set<string>();
 private noGuardadas = new Set<string>();
 private pedidas = new Set<string>();
 private enUso = new Set<string>();

 /** Lo que se ve en cada cuadro, mientras no cambie. */
 private hechos = new Map<string, EnCuadro>();
 private porPintar = false;

 /** Lo del almacén, de uno en uno y en orden. */
 private fila: Promise<unknown> = Promise.resolve();
 private listo: Promise<void>;
 private porGuardar = new Map<string, Seguido>();
 private porSoltar: string[] = [];
 private guardado: unknown = null;

 constructor(almacen: Almacen, conexion: Conexion, zona: Indice, { reloj = RELOJ, fotograma = alFotograma }:
 { reloj?: Reloj; fotograma?: (f: () => void) => void } = {}) {
  this.almacen = almacen;
  this.conexion = conexion;
  this.zona = zona;
  this.reloj = reloj;
  this.fotograma = fotograma;
  conexion.alEstado = e => this.alEstado(e);
  conexion.alRecibir = m => this.recibir(m);
  this.listo = this.cargar();
 }

 /** Dónde se está; con null (en el aire) se sigue mirando lo último. */
 mover(p: Punto | null): void {
  if (!p) return;
  const nueve = alrededor(p);
  if (nueve[0] === this.nueve[0]) return;
  this.nueve = nueve;
  for (const k of [...this.cuadros.keys()].filter(x => !nueve.includes(x))) {
   this.cuadros.delete(k);
   this.alDia.delete(k);
  }
  this.confirmadas = this.confirmadas.filter(e => nueve.includes(e.cuadro));
  this.hechos.clear();
  this.faltaVer = true;
  void this.leerCuadros(nueve.filter(k => !this.cuadros.has(k)));
  this.cambio();
 }

 /** Se ve ya; la promesa acaba cuando está guardada. `imagen`: la firma como data URL, si es póster o pegatina. */
 async marcar(m: Marca, imagen?: string): Promise<void> {
  const e = this.enCola({ orden: this.siguiente(), id: m.id, marca: m });
  if (!e) return this.alAvisar(TEXTOS.sitio);
  if (this.cola.some(x => x.p.id === m.id)) return;
  const firma = firmaDe(e.p), mia = idEnCalle(e.cuadro, m.id);
  // aunque ya se tenga a la vista: del almacén se ha podido ir
  const suya = firma && (this.imagenes.get(firma) ?? imagen);
  if (firma && suya) {
   this.imagenes.set(firma, suya);
   this.noGuardadas.delete(firma);
  }
  this.mias.add(mia);
  this.cola.push(e);
  const guardada = this.conAlmacen(async a => {
   if (firma && suya) await a.ponerFirma(firma, suya);
   await a.ponerMia(mia);
   await a.ponerPendiente(e.p);
  });
  this.cambio(e.cuadro);
  this.enviar();
  await guardada;
 }

 /** Un póster, una pegatina o, de una pieza, los trazos propios. `id`: el de la Vista. */
 async quitar(id: string): Promise<void> {
  const cuadro = id.slice(0, Math.max(0, id.indexOf(':'))), de = idDeMarca(id);
  // entra ya en la cola, en su sitio: lo que se ponga ahí a partir de ahora va detrás, y se queda
  const q: EnCola = { p: { orden: this.siguiente(), id: 'q' + idMarca('p').slice(1), quitar: de, cuadro }, cuadro, de, duda: true };
  const anterior = (x: EnCola) => x.cuadro === cuadro && x.de === de && x.p.orden < q.p.orden;
  this.cola.push(q);
  this.cambio(cuadro);
  await this.listo;
  // lo que no ha salido no hace falta que salga
  const sinSalir = this.cola.filter(x => anterior(x) && 'marca' in x.p && !x.p.enviada);
  for (const e of sinSalir) this.dejar(e);
  const seguro = this.conAlmacen(async a => {
   let r = true;
   for (const e of sinSalir) r = await a.quitarPendiente(e.p.id) && r;
   return r;
  });
  const hay = this.propias(this.montar(cuadro, q.p.orden), cuadro, de).length > 0;
  // si no lo hay, puede haber salido de otra pestaña, o estar saliendo de esta
  if (hay || !await seguro) {
   q.duda = false;
   void this.conAlmacen(a => a.ponerPendiente(q.p));
  } else this.dejar(q);
  this.enviar();
  await this.fila;
 }

 private siguiente(): number { return this.orden = Math.max(this.orden + 1, this.reloj.ahora()); }

 /** `id`: el de la Vista. En una pieza, si tiene algún trazo mío. */
 esMia(id: string): boolean {
  if (this.mias.has(id)) return true;
  const cuadro = id.slice(0, Math.max(0, id.indexOf(':'))), de = idDeMarca(id);
  return this.nueve.includes(cuadro) && this.enCuadro(cuadro).cuadro.trazos.some(t => t.pieza === de && this.mias.has(idEnCalle(cuadro, t.id)));
 }

 /** Una pieza en la que todos los trazos son míos. `id`: el de la Vista. */
 todaMia(id: string): boolean {
  const cuadro = id.slice(0, Math.max(0, id.indexOf(':'))), de = idDeMarca(id);
  return this.nueve.includes(cuadro) && this.enCuadro(cuadro).cuadro.trazos.every(t => t.pieza !== de || this.mias.has(idEnCalle(cuadro, t.id)));
 }

 /** Mis trazos de una pieza, en orden. `id`: el de la Vista. */
 misTrazos(id: string): Trazo[] {
  const cuadro = id.slice(0, Math.max(0, id.indexOf(':'))), de = idDeMarca(id);
  return this.nueve.includes(cuadro) ? this.enCuadro(cuadro).cuadro.trazos.filter(t => t.pieza === de && this.mias.has(idEnCalle(cuadro, t.id))) : [];
 }

 /** El id que tiene en la Vista lo que lleva esta marca (de un trazo, su pieza); null si ahí no se puede poner. */
 idDe(m: Marca): string | null {
  const e = this.enCola({ orden: 0, id: m.id, marca: m });
  return e && idEnCalle(e.cuadro, e.de);
 }

 /** Las piezas de la Vista tal como están ya, con lo que se acaba de marcar, sin esperar a `alCambiar`. */
 piezas(): Pieza[] { return this.nueve.flatMap(k => this.enCuadro(k).piezas); }

 // ——— almacén ———

 private conAlmacen<T>(f: (a: Almacen) => Promise<T>): Promise<T> {
  const r = this.fila.then(() => f(this.almacen));
  this.fila = r.catch(() => {});
  return r;
 }

 private async cargar() {
  const [servidor, pendientes, mias] = await this.conAlmacen(async a => [await a.servidor(), await a.pendientes(), await a.mias()] as const);
  this.servidor = servidor;
  for (const id of mias) this.mias.add(id);
  for (const p of pendientes) {
   if (this.cola.some(e => e.p.id === p.id)) continue;
   const e = this.enCola(p);
   if (e) this.cola.push(e);
   else void this.conAlmacen(a => a.quitarPendiente(p.id)); // ya no cabe en la zona
  }
  this.cola.sort((a, b) => a.p.orden - b.p.orden);
  this.orden = Math.max(this.orden, this.cola.at(-1)?.p.orden ?? 0);
  this.hechos.clear();
  this.cambio();
 }

 private async leerCuadros(faltan: string[]) {
  // lo que aún no se ha guardado es más nuevo que lo del almacén
  for (const k of faltan) if (this.porGuardar.has(k)) this.cuadros.set(k, this.porGuardar.get(k)!);
  await this.conAlmacen(a => Promise.all(faltan.map(async k => {
   const g = await a.cuadro(k);
   if (this.nueve.includes(k) && !this.cuadros.has(k)) this.cuadros.set(k, g ?? { n: 0, cuadro: vacio() });
  })));
  this.hechos.clear();
  this.cambio();
  this.enviar();
 }

 /** Los cuadros cambiados y, después, lo que ya está en ellos y deja de estar pendiente: así nunca falta en los dos sitios. */
 private guardarPronto() {
  this.guardado ??= this.reloj.poner(() => this.volcar(), GUARDAR_MS);
 }

 private volcar() {
  this.reloj.quitar(this.guardado);
  this.guardado = null;
  const cuadros = [...this.porGuardar], ids = this.porSoltar, { servidor } = this;
  this.porGuardar = new Map();
  this.porSoltar = [];
  void this.conAlmacen(async a => {
   for (const [k, s] of cuadros) await a.ponerCuadro(k, s.n, s.cuadro, servidor!); // si hay algo que guardar, es que ha saludado
   for (const id of ids) await a.quitarPendiente(id);
  });
 }

 // ——— lo que se ve ———

 /** Con el cuadro en el que cae; null si no es válida o no cabe en la zona. */
 private enCola(p: Pendiente): EnCola | null {
  if ('quitar' in p) return { p, cuadro: p.cuadro, de: p.quitar };
  const marca = leerMarca(p.marca), sitio = marca && posicionDe(this.zona, marca);
  return sitio ? { p: { ...p, marca: marca! }, cuadro: cuadroDe(sitio), de: grupo(marca!) } : null;
 }

 /** Lo mío de `de` que hay en `c`. */
 private propias(c: Cuadro, cuadro: string, de: string): string[] {
  return todas(c).filter(m => grupo(m) === de && this.mias.has(idEnCalle(cuadro, m.id))).map(m => m.id);
 }

 /** Lo que ha contado el servidor de un cuadro y, encima, lo de uno; con `hasta`, solo lo que se pidió antes de ese orden. */
 private montar(k: string, hasta = Infinity): Cuadro {
  const c = copia(this.cuadros.get(k)?.cuadro ?? vacio());
  [...this.confirmadas, ...this.cola].forEach(({ p, cuadro, de }, i) => {
   if (cuadro === k && p.orden < hasta) aplicar(c, 'quitar' in p ? { n: N_PENDIENTE + i, quita: this.propias(c, k, de) } : { n: N_PENDIENTE + i, marca: p.marca });
  });
  return c;
 }

 private enCuadro(k: string): EnCuadro {
  const ya = this.hechos.get(k);
  if (ya) return ya;
  const c = this.montar(k);
  const hecho: EnCuadro = {
   cuadro: c,
   posters: c.posters.map(({ id, firma, edificio, tramo, s, y, giro }) => ({ id: idEnCalle(k, id), firma, edificio, tramo, s, y, giro, fecha: '' })),
   pegatinas: c.pegatinas.map(({ id, firma, objeto, parte, cara, u, v, giro }) => ({ id: idEnCalle(k, id), firma, objeto, parte, cara, u, v, giro, fecha: '' })),
   piezas: piezasDe(c.trazos).map(p => ({ ...p, id: idEnCalle(k, p.id) })),
  };
  this.hechos.set(k, hecho);
  return hecho;
 }

 /** Algo ha cambiado (si es de un cuadro, `k`): se cuenta en el próximo fotograma. */
 private cambio(k?: string) {
  if (k !== undefined) this.hechos.delete(k);
  if (this.porPintar) return;
  this.porPintar = true;
  this.fotograma(() => {
   this.porPintar = false;
   this.pintar();
  });
 }

 private pintar() {
  const vistos = this.nueve.map(k => this.enCuadro(k));
  const posters = vistos.flatMap(x => x.posters), pegatinas = vistos.flatMap(x => x.pegatinas), piezas = this.piezas();
  this.enUso = new Set([...posters, ...pegatinas].map(p => p.firma));
  for (const e of this.cola) { const f = firmaDe(e.p); if (f) this.enUso.add(f); }
  for (const f of this.imagenes.keys()) if (!this.enUso.has(f)) this.imagenes.delete(f);
  this.buscarFirmas();
  this.enviar(); // las firmas que falten se piden cuando ya se sabe cuáles son todas
  this.alCambiar({
   posters, pegatinas, piezas, firmas: Object.fromEntries(this.imagenes), estado: this.estado, gente: this.gente,
   pendientes: this.cola.length, esperandoCupo: this.esperandoCupo(),
  });
 }

 private buscarFirmas() {
  const faltan = [...this.enUso].filter(f => !this.imagenes.has(f) && !this.buscando.has(f) && !this.noGuardadas.has(f));
  if (!faltan.length) return;
  for (const f of faltan) this.buscando.add(f);
  void this.conAlmacen(a => Promise.all(faltan.map(async f => {
   const imagen = await a.firma(f);
   this.buscando.delete(f);
   if (imagen === null) this.noGuardadas.add(f);
   else if (!this.imagenes.has(f)) this.imagenes.set(f, imagen);
  }))).then(() => {
   this.cambio();
   this.enviar();
  });
 }

 // ——— lo que se envía ———

 private esperandoCupo(): boolean {
  const ahora = this.reloj.ahora();
  return this.cola.some(({ p }) => 'marca' in p && (this.cerrado[claseDe(p)] > ahora || (this.cerrado.firmas > ahora && this.porSubir(p) !== null)));
 }

 /** La firma que hay que subir antes de enviarla, o null. */
 private porSubir(p: Pendiente): string | null {
  const f = firmaDe(p);
  return f && !this.mias.has(f) ? f : null;
 }

 /** Envía todo lo que ahora se puede. Se llama tras cualquier cosa que pueda dejar paso a algo. */
 private enviar() {
  this.reloj.quitar(this.despertador);
  this.despertador = null;
  if (this.estado !== 'conectada') return;
  if (this.identificado && this.faltaVer && this.nueve.length && this.nueve.every(k => this.cuadros.has(k))) this.ver();
  if (this.visto && this.repasado && this.conexion.espera() === 0) this.enviarCola();
  this.pedirFirmas();
  const ahora = this.reloj.ahora(), esperas = Object.values(this.cerrado).map(t => t - ahora).concat(this.conexion.espera()).filter(ms => ms > 0);
  if (esperas.length) this.despertador = this.reloj.poner(() => {
   this.enviar();
   this.cambio();
  }, Math.min(...esperas));
 }

 private ver() {
  const cuadros = Object.fromEntries(this.nueve.map(k => [k, this.cuadros.get(k)!.n]));
  if (!this.conexion.enviar({ t: 'ver', cuadros })) return;
  this.faltaVer = false;
  this.visto = true;
  for (const [k, n] of Object.entries(cuadros)) this.pedidos.set(k, [...this.pedidos.get(k) ?? [], n]);
 }

 private pedirFirmas() {
  // se espera a saber todas las que faltan, para pedirlas juntas
  if (!this.visto || this.faltaVer || this.porPintar || this.buscando.size || [...this.pedidos.values()].some(l => l.length)) return;
  const faltan = [...this.enUso].filter(f => this.noGuardadas.has(f) && !this.imagenes.has(f) && !this.pedidas.has(f));
  for (let i = 0; i < faltan.length; i += MAX_IDS) {
   const ids = faltan.slice(i, i + MAX_IDS);
   if (!this.conexion.enviar({ t: 'firmas', ids })) return;
   for (const f of ids) this.pedidas.add(f);
  }
 }

 private enviarCola() {
  const ahora = this.reloj.ahora(), delante = new Set<string>();
  for (const e of this.cola) {
   const { p } = e, clase = claseDe(p), lugar = idEnCalle(e.cuadro, e.de);
   // lo de una misma cosa, en orden: si no, borrarla podría llevarse lo que se pinte después
   if (delante.has(lugar)) continue;
   delante.add(lugar);
   if (e.duda) continue;
   if (this.enVuelo.has(clase)) continue;
   // si detrás va su borrado, no espera a tener cupo ni firma: solo hace falta saber si llegó
   if (!this.condenada(e)) {
    if (this.cerrado[clase] > ahora) continue;
    const firma = this.porSubir(p), imagen = firma && this.imagenes.get(firma);
    if (firma && imagen) {
     if (!this.enVuelo.has('firmas') && this.cerrado.firmas <= ahora) void this.mandar(e, 'firmas', firma, { t: 'firma', id: firma, imagen: imagen.slice(imagen.indexOf(',') + 1) });
     continue;
    }
    // sin la imagen no se puede subir, pero puede que el servidor ya la tenga
    if (firma && !this.noGuardadas.has(firma)) continue;
   }
   void this.mandar(e, clase, p.id, 'quitar' in p ? { t: 'quitar', id: p.id, de: p.quitar, cuadro: p.cuadro } : { t: 'marca', marca: p.marca });
  }
 }

 /**
  * Envía `m`, que es `e` o la firma que le falta. Todo pasa por el almacén justo antes de salir: así ya está guardado (y se podrá
  * borrar), queda apuntado que sale, y no se envía lo que otra pestaña haya borrado mientras esperaba.
  */
 private async mandar(e: EnCola, clase: Clase, id: string, m: DelNavegador) {
  const { turno } = this, entera = clase !== 'firmas';
  this.enVuelo.set(clase, id);
  // lo ya hecho sale de pendientes antes que su borrado: si no, otra pestaña podría reenviarlo después
  if (clase === 'quitar' && this.porSoltar.length) this.volcar();
  const sigue = await this.conAlmacen(a => a.sigue(e.p.id, entera ? true : undefined));
  if (turno !== this.turno) return;
  const esta = this.cola.includes(e);
  if (esta && sigue) {
   if (entera) e.p.enviada = true;
   if (this.conexion.enviar(m)) return;
  }
  this.enVuelo.delete(clase);
  if (esta && !sigue) this.confirmar(e, null);
  // si no ha salido por ir deprisa, `enviar` espera; si la conexión está rota, ya avisará
  if (!esta || !sigue || this.conexion.espera() > 0) this.enviar();
 }

 /** El servidor ha dicho que no la tiene. */
 private noSalio(p: Pendiente) {
  p.enviada = false;
  void this.conAlmacen(a => a.sigue(p.id, false));
 }

 /** Una marca que se ha borrado después de enviarla. */
 private condenada(e: EnCola): boolean {
  return 'marca' in e.p && this.cola.some(x => 'quitar' in x.p && x.cuadro === e.cuadro && x.de === e.de && x.p.orden > e.p.orden);
 }

 // ——— lo que llega ———

 private alEstado(e: EstadoRed) {
  this.estado = e;
  this.turno++;
  this.gente = 0;
  this.visto = this.repasado = this.identificado = false;
  this.faltaVer = true;
  this.enVuelo.clear();
  this.pedidos.clear();
  this.alDia.clear();
  this.pedidas.clear();
  if (e === 'conectada') void this.repasar();
  this.enviar();
  this.cambio();
 }

 /** Lo que ya no está en el almacén lo ha enviado o borrado otra pestaña: volver a enviarlo podría resucitarlo. */
 private async repasar() {
  const { turno } = this;
  await this.listo;
  const antes = new Set(this.cola.filter(e => !e.duda).map(e => e.p.id)); // los que dudan aún no están guardados
  const [guardados, mias] = await this.conAlmacen(async a => [new Set((await a.pendientes()).map(p => p.id)), await a.mias()] as const);
  if (turno !== this.turno) return;
  for (const id of mias) this.mias.add(id);
  for (const e of [...this.cola]) if (antes.has(e.p.id) && !guardados.has(e.p.id)) this.confirmar(e, null);
  this.repasado = true;
  this.hechos.clear(); // lo mío puede ser más
  this.cambio();
  this.enviar();
 }

 /**
  * Si es otro servidor (o el mismo, con la base vacía), lo que se tenía ya no está en ninguna parte: se tira antes de preguntar
  * nada, porque su n no tiene que ver con la de este. Lo pendiente se queda, y se envía al nuevo.
  */
 private async identificar(servidor: string) {
  const { turno } = this;
  await this.listo; // hasta entonces no se sabe de quién es lo guardado
  await this.conAlmacen(a => a.esDe(servidor));
  if (turno !== this.turno) return;
  if (servidor !== this.servidor) this.olvidar();
  this.servidor = servidor;
  this.identificado = true;
  this.enviar();
 }

 private olvidar() {
  for (const k of this.cuadros.keys()) this.cuadros.set(k, { n: 0, cuadro: vacio() });
  this.porGuardar.clear();
  this.confirmadas = [];
  for (const id of this.mias) if (id[0] === 'f') this.mias.delete(id); // se vuelven a subir
  this.cerrado = { pegar: 0, trazos: 0, quitar: 0, firmas: 0 };
  this.hechos.clear();
  this.cambio();
 }

 private recibir(m: DelServidor) {
  switch (m.t) {
   case 'hola': void this.identificar(m.servidor); return;
   case 'gente': this.gente = m.cuantos; this.cambio(); return;
   case 'firma': void this.recibirFirma(m.id, m.imagen); return;
   case 'cuadro': this.recibirCuadro(m); break;
   case 'novedad': if (this.avanza(m.cuadro, m.novedad)) this.sabido(m.cuadro); break;
   case 'hecho': case 'cupo': case 'no': {
    for (const [clase, id] of this.enVuelo) if (id === m.id) this.enVuelo.delete(clase);
    const e = this.cola.find(x => x.p.id === m.id);
    if (e) this.contestada(e, m);
    else if (m.id[0] === 'f') this.contestadaFirma(m);
    if (!this.avisadoCupo && this.esperandoCupo()) {
     this.avisadoCupo = true;
     this.alAvisar(TEXTOS.cupo);
    }
   }
  }
  this.enviar();
 }

 private contestada(e: EnCola, m: Extract<DelServidor, { t: 'hecho' | 'cupo' | 'no' }>) {
  const { p } = e;
  if (m.t === 'hecho') return this.confirmar(e, m.novedad);
  // no está en el servidor, y su dueño ya no la quiere
  if (this.condenada(e)) return this.sacar(e);
  if (m.t === 'cupo') {
   this.cerrar(claseDe(p), m.espera);
   this.noSalio(p);
   return this.cambio();
  }
  if ('quitar' in p && m.motivo === 'ajena') return this.confirmar(e, null);
  const firma = firmaDe(p);
  if (m.motivo === 'firma' && firma && this.imagenes.has(firma) && !this.repetidas.has(p.id)) {
   this.repetidas.add(p.id);
   this.mias.delete(firma);
   void this.conAlmacen(a => a.quitarMia(firma));
   return this.noSalio(p);
  }
  this.sacar(e);
  this.alAvisar('quitar' in p ? TEXTOS.quitar : TEXTOS[m.motivo === 'lleno' || m.motivo === 'sitio' || m.motivo === 'firma' ? m.motivo : 'otro']);
 }

 private contestadaFirma(m: Extract<DelServidor, { t: 'hecho' | 'cupo' | 'no' }>) {
  if (m.t === 'hecho') {
   this.mias.add(m.id);
   void this.conAlmacen(a => a.ponerMia(m.id));
  } else if (m.t === 'cupo') {
   this.cerrar('firmas', m.espera);
   this.cambio();
  } else {
   const suyas = this.cola.filter(e => firmaDe(e.p) === m.id);
   for (const e of suyas) this.sacar(e);
   if (suyas.length) this.alAvisar(TEXTOS.firma);
  }
 }

 private cerrar(clase: Clase, espera: number) {
  this.cerrado[clase] = this.reloj.ahora() + Math.min(Math.max(espera, 1), DIA) * 1000;
 }

 /** Fuera de la calle y de lo pendiente. */
 private sacar(e: EnCola) {
  this.dejar(e);
  void this.conAlmacen(a => a.quitarPendiente(e.p.id));
 }

 private dejar(e: EnCola) {
  this.cola = this.cola.filter(x => x !== e);
  if (!this.cola.length) this.avisadoCupo = false;
  this.repetidas.delete(e.p.id);
  this.cambio(e.cuadro);
 }

 /** Hecho. Deja de estar pendiente en el mismo cambio en que entra en el cuadro, para que no parpadee. */
 private confirmar(e: EnCola, novedad: Extract<DelServidor, { t: 'hecho' }>['novedad']) {
  this.dejar(e);
  this.porSoltar.push(e.p.id);
  this.guardarPronto();
  // borrado, ya no hay que seguir enseñando lo que se confirmó antes
  if ('quitar' in e.p) this.confirmadas = this.confirmadas.filter(x => x.cuadro !== e.cuadro || x.de !== e.de);
  if (novedad && this.avanza(e.cuadro, novedad)) return this.sabido(e.cuadro);
  if (!this.nueve.includes(e.cuadro)) return;
  const c = this.cuadros.get(e.cuadro)?.cuadro ?? vacio();
  if ('quitar' in e.p ? !this.propias(c, e.cuadro, e.de).length : todas(c).some(m => m.id === e.p.id)) return;
  this.confirmadas.push(e);
  // si ya se estaba al día no va a llegar nada que lo aclare: se vuelve a preguntar
  if (this.alDia.has(e.cuadro)) this.faltaVer = true;
 }

 /** Aplica una novedad si no falta ninguna de las anteriores. */
 private avanza(k: string, x: Parameters<typeof avanzar>[1]): boolean {
  const s = this.cuadros.get(k);
  if (!s || !this.alDia.has(k)) return false;
  avanzar(s, x);
  this.porGuardar.set(k, s);
  this.guardarPronto();
  return true;
 }

 /** Lo que se sabe del cuadro `k` ya cuenta todo lo confirmado. */
 private sabido(k: string) {
  this.confirmadas = this.confirmadas.filter(e => e.cuadro !== k);
  this.cambio(k);
 }

 private recibirCuadro({ cuadro: k, n, completo, novedades }: Extract<DelServidor, { t: 'cuadro' }>) {
  const pedidos = this.pedidos.get(k) ?? [], desde = pedidos.shift() ?? 0;
  let s = this.cuadros.get(k);
  if (!s) return;
  if (completo) this.cuadros.set(k, s = { n, cuadro: completo });
  else if (desde > s.n) {
   // contesta a cuando se tenía más que ahora: faltaría lo de en medio
   if (!pedidos.length) this.faltaVer = true;
   return;
  } else {
   for (const x of novedades) avanzar(s, x);
   s.n = Math.max(s.n, n);
  }
  this.alDia.add(k);
  if (completo || novedades.length) {
   this.porGuardar.set(k, s);
   this.guardarPronto();
  }
  this.sabido(k);
 }

 private async recibirFirma(id: string, imagen: string) {
  if (!this.pedidas.has(id) || this.imagenes.has(id)) return;
  const url = await urlDeFirma(id, imagen);
  if (!url) return;
  this.imagenes.set(id, url);
  this.noGuardadas.delete(id);
  this.pedidas.delete(id);
  void this.conAlmacen(a => a.ponerFirma(id, url));
  this.cambio();
 }
}
