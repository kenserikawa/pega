// Lo que hay pegado y pintado en la calle entre todos, visto desde este navegador: lo que ha contado el servidor y, encima, lo de
// uno que aún no ha confirmado. Se dibuja al momento, se guarda, se envía cuando se puede y se reenvía sin repetirlo.
import type { Punto } from '../../../datos/lib/tipos.ts';
import { alrededor, avanzar, cuadroDe, type Novedad, type Seguido, vacio } from '../../comun/cuadros.ts';
import { idMarca, leerMarca, type Marca, type MarcaTrazo } from '../../comun/marcas.ts';
import type { DeDirecto } from './directo.ts';
import { type ComoQueda, type DelNavegador, type DelServidor, JUNTAS } from '../../comun/protocolo.ts';
import { type Indice, posicionDe } from '../../comun/sitio.ts';
import type { Pieza, Trazo } from '../graffiti.ts';
import type { Pegatina, Poster } from '../guardado.ts';
import { type Dice, type Textos, textos } from '../idioma.ts';
import { type Almacen, type Pendiente, sinEnviar } from './almacen.ts';
import { type Conexion, type EstadoRed, RELOJ, type Reloj } from './conexion.ts';
import { Firmas } from './firmas.ts';
import { cuadroDeId, type EnCola, grupo, idDeMarca, idEnCalle, Mostrado, todas } from './mostrado.ts';

/** Los ids de pósters, pegatinas y piezas son los de `idEnCalle`. `firmas`: las que ya se tienen, como data URL. */
export type Vista = {
 posters: Poster[]; pegatinas: Pegatina[]; piezas: Pieza[]; firmas: Record<string, string>;
 /** De qué crew es cada calle; las que faltan, de nadie. */
 calles: Record<string, string>;
 /** Con qué crew cuenta el servidor a quien juega: manda sobre la que se leyó al abrir la web, que ha podido cambiar en otro aparato. */
 crew: string | null;
 estado: EstadoRed; gente: number; pendientes: number; esperandoCupo: boolean;
};

/** Lo que gasta cada cosa: cada clase tiene su cupo, y va de una en una para que llegue en orden; los trazos que se acumulan, juntos. */
type Clase = 'pegar' | 'trazos' | 'quitar' | 'firmas';
const GUARDAR_MS = 2000;
const OCULTA_MS = 250;
const DIA = 86_400;
const MAX_IDS = 100;      // firmas por mensaje

const claseDe = (p: Pendiente): Clase => ('quitar' in p ? 'quitar' : p.marca.tipo === 'trazo' ? 'trazos' : 'pegar');
/** La firma que lleva, si lleva. */
const firmaDe = (p: Pendiente) => ('marca' in p && p.marca.tipo !== 'trazo' ? p.marca.firma : null);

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

/** Lo que se dice al servidor de lo que ya había salido; undefined si es la primera vez. */
const otra = (antes: Pendiente | null) => (antes?.enviada || antes?.hecha ? antes.hecha ?? 0 : undefined);
const conOtra = (n: number | undefined) => (n === undefined ? {} : { otra: n });

/** Cómo queda una denuncia. `hecho`: ha dejado de verse. `apuntada`: se sigue viendo, hasta que avisen más personas o se revise. `cupo`: por hoy ya no puede más. `fallo`: no ha llegado, o no se sabe. */
export type Denuncia = 'hecho' | 'apuntada' | 'cupo' | 'revisada' | 'fallo';

export class Compartido {
 alCambiar: (v: Vista) => void = () => {};
 /** `dice`: el mismo texto, para volver a pedirlo si se cambia de idioma con él a la vista. */
 alAvisar: (texto: string, dice: Dice) => void = () => {};
 private avisar(que: keyof Textos['red']['aviso']): void { const dice: Dice = T => T.red.aviso[que]; this.alAvisar(dice(textos()), dice); }
 /** Una calle ha cambiado de dueña ('' es nadie). Al entrar no se llama. */
 alCalle: (nombre: string, antes: string, duena: string) => void = () => {};
 /** Una pieza propia ha contado: cómo queda su calle. */
 alTerminar: (x: ComoQueda) => void = () => {};
 /** Lo que llega de los demás jugadores; null al cortarse la conexión. */
 alMoverse: (m: DeDirecto | null) => void = () => {};
 /** Cuánto se tarda en enseñar las marcas ajenas que llegan (ms): a los demás se les ve por detrás, y su marca no puede salir antes que ellos. */
 retraso: () => number = () => 0;
 private esperan = new Set<string>();
 private almacen: Almacen;
 private cuenta: string;
 private conexion: Conexion;
 private zona: Indice;
 private reloj: Reloj;
 private fotograma: (f: () => void) => void;

 private estado: EstadoRed = 'apagada';
 private gente = 0;
 private calles: Record<string, string> = {};
 private crew: string | null = null;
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
 /** Trazos hechos que el servidor aún no ha guardado, por su id, con su n: siguen en el almacén y, si se corta, se reenvían. */
 private porAsegurar = new Map<string, { e: EnCola; n: number }>();
 private mias = new Set<string>();
 private orden = 0;
 private enVuelo = new Map<Clase, Set<string>>();
 /** Con poco cupo, cada cuánto salen los trazos (ms), y desde cuándo pueden salir otra vez. */
 private ahorro = 0;
 private proximos = 0;
 /** Hasta cuándo no hay cupo. */
 private cerrado: Record<Clase, number> = { pegar: 0, trazos: 0, quitar: 0, firmas: 0 };
 private avisadoCupo = false;
 /** Marcas rechazadas una vez porque el servidor no conocía su firma. */
 private repetidas = new Set<string>();
 private despertador: unknown = null;
 /** Las denuncias sin contestar, por su id. */
 private denuncias = new Map<string, { cuadro: string; fin: (x: Denuncia) => void }>();

 private firmas: Firmas;
 private mostrado: Mostrado;
 private porPintar = false;

 /** Lo del almacén, de uno en uno y en orden. */
 private fila: Promise<unknown> = Promise.resolve();
 private listo: Promise<void>;
 private porGuardar = new Map<string, Seguido>();
 private porSoltar: string[] = [];
 private guardado: unknown = null;

 /** `cuenta`: la de quien juega. Lo que dejó pendiente otra en este navegador espera a que vuelva la suya. */
 constructor(almacen: Almacen, conexion: Conexion, zona: Indice, { reloj = RELOJ, fotograma = alFotograma, cuenta = '' }:
 { reloj?: Reloj; fotograma?: (f: () => void) => void; cuenta?: string } = {}) {
  this.cuenta = cuenta;
  this.almacen = almacen;
  this.conexion = conexion;
  this.zona = zona;
  this.reloj = reloj;
  this.fotograma = fotograma;
  this.firmas = new Firmas(f => this.conAlmacen(f));
  this.mostrado = new Mostrado(k => this.cuadros.get(k)?.cuadro, () => [...this.confirmadas, ...this.cola], this.mias, this.esperan);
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
  this.mostrado.olvidar();
  this.faltaVer = true;
  void this.leerCuadros(nueve.filter(k => !this.cuadros.has(k)));
  this.cambio();
 }

 /** Se ve ya; la promesa acaba cuando está guardada. `imagen`: la firma como data URL, si es póster o pegatina. */
 async marcar(m: Marca, imagen?: string): Promise<void> {
  const e = this.enCola({ orden: this.siguiente(), id: m.id, marca: m, ...this.deMi() });
  if (!e) return this.avisar('sitio');
  if (this.cola.some(x => x.p.id === m.id)) return;
  const firma = firmaDe(e.p), mia = idEnCalle(e.cuadro, m.id);
  // aunque ya se tenga a la vista: del almacén se ha podido ir
  const suya = firma && (this.firmas.de(firma) ?? imagen);
  if (firma && suya) this.firmas.poner(firma, suya);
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

 /** Un póster, una pegatina o, de una pieza, los trazos propios. `id`: el de la Vista. `aunqueNoSeVea`: se pide también si aquí no se sabe de nada propio (está lejos, o se puso desde otro aparato). */
 async quitar(id: string, aunqueNoSeVea = false): Promise<void> {
  const cuadro = cuadroDeId(id), de = idDeMarca(id);
  // entra ya en la cola, en su sitio: lo que se ponga ahí a partir de ahora va detrás, y se queda
  const q: EnCola = { p: { orden: this.siguiente(), id: 'q' + idMarca('p').slice(1), quitar: de, cuadro, ...this.deMi() }, cuadro, de, duda: true };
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
  const hay = this.mostrado.propias(this.mostrado.montar(cuadro, q.p.orden), cuadro, de).length > 0;
  // si no lo hay, puede haber salido de otra pestaña, o estar saliendo de esta
  if (hay || aunqueNoSeVea || !await seguro) {
   q.duda = false;
   void this.conAlmacen(a => a.ponerPendiente(q.p));
  } else this.dejar(q);
  this.enviar();
  await this.fila;
 }

 /** Avisa de algo que ha puesto otra persona: si ya han avisado bastantes, deja de verse hasta que se revise. No espera a tener conexión. `id`: el de la Vista. */
 denunciar(id: string): Promise<Denuncia> {
  const p = 'd' + idMarca('p').slice(1), cuadro = cuadroDeId(id);
  if (this.estado !== 'conectada' || !this.conexion.enviar({ t: 'denunciar', id: p, de: idDeMarca(id), cuadro })) return Promise.resolve('fallo');
  return new Promise(fin => this.denuncias.set(p, { cuadro, fin }));
 }

 private denunciada(m: Extract<DelServidor, { t: 'hecho' | 'cupo' | 'no' }>): boolean {
  const d = this.denuncias.get(m.id);
  if (!d) return false;
  this.denuncias.delete(m.id);
  if (m.t === 'hecho' && m.novedad && this.avanza(d.cuadro, m.novedad)) this.sabido(d.cuadro);
  d.fin(m.t === 'no' ? (m.motivo === 'revisada' ? 'revisada' : 'fallo') : m.t === 'hecho' && !m.novedad ? 'apuntada' : m.t);
  return true;
 }

 private deMi() { return this.cuenta ? { cuenta: this.cuenta } : {}; }

 private siguiente(): number { return this.orden = Math.max(this.orden + 1, this.reloj.ahora()); }

 /** `id`: el de la Vista. En una pieza, si tiene algún trazo mío. */
 esMia(id: string): boolean { return this.mias.has(id) || this.misTrazos(id).length > 0; }

 /** Una pieza en la que todos los trazos son míos. `id`: el de la Vista. */
 todaMia(id: string): boolean {
  const trazos = this.trazosDe(id);
  return trazos !== null && trazos.every(t => this.esMio(id, t));
 }

 /** Mis trazos de una pieza, en orden. `id`: el de la Vista. */
 misTrazos(id: string): Trazo[] { return (this.trazosDe(id) ?? []).filter(t => this.esMio(id, t)); }

 /** Si se sabe lo que hay ahora mismo donde está esa pieza: mientras no, que no se vea no quiere decir que no esté. */
 sabeDe(id: string): boolean { const k = cuadroDeId(id); return this.nueve.includes(k) && this.alDia.has(k); }

 /** Da por propios los trazos de esa pieza que cumplan `es`: los pintados con la misma cuenta en otro aparato. */
 reconocer(id: string, es: (trazo: string) => boolean): void {
  const nuevos = (this.trazosDe(id) ?? []).filter(t => es(t.id) && !this.esMio(id, t)).map(t => idEnCalle(cuadroDeId(id), t.id));
  if (!nuevos.length) return;
  for (const m of nuevos) this.mias.add(m);
  void this.conAlmacen(async a => { for (const m of nuevos) await a.ponerMia(m); });
 }

 private esMio(pieza: string, t: { id: string }): boolean { return this.mias.has(idEnCalle(cuadroDeId(pieza), t.id)); }

 /** Null si no se mira ese cuadro. */
 private trazosDe(id: string) {
  const cuadro = cuadroDeId(id), de = idDeMarca(id);
  return this.nueve.includes(cuadro) ? this.mostrado.enCuadro(cuadro).cuadro.trazos.filter(t => t.pieza === de) : null;
 }

 /** El id que tiene en la Vista lo que lleva esta marca (de un trazo, su pieza); null si ahí no se puede poner. */
 idDe(m: Marca): string | null {
  const e = this.enCola({ orden: 0, id: m.id, marca: m });
  return e && idEnCalle(e.cuadro, e.de);
 }

 /** Las piezas de la Vista tal como están ya, con lo que se acaba de marcar, sin esperar a `alCambiar`. */
 piezas(): Pieza[] { return this.nueve.flatMap(k => this.mostrado.enCuadro(k).piezas); }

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
   if (this.cola.some(e => e.p.id === p.id) || (p.cuenta && p.cuenta !== this.cuenta)) continue;
   const e = this.enCola(p);
   if (e) this.cola.push(e);
   else void this.conAlmacen(a => a.quitarPendiente(p.id)); // ya no cabe en la zona
  }
  this.cola.sort((a, b) => a.p.orden - b.p.orden);
  this.orden = Math.max(this.orden, this.cola.at(-1)?.p.orden ?? 0);
  this.mostrado.olvidar();
  this.cambio();
 }

 private async leerCuadros(faltan: string[]) {
  // lo que aún no se ha guardado es más nuevo que lo del almacén
  for (const k of faltan) if (this.porGuardar.has(k)) this.cuadros.set(k, this.porGuardar.get(k)!);
  await this.conAlmacen(a => Promise.all(faltan.map(async k => {
   const g = await a.cuadro(k);
   if (this.nueve.includes(k) && !this.cuadros.has(k)) this.cuadros.set(k, g ?? { n: 0, cuadro: vacio() });
  })));
  this.mostrado.olvidar();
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

 /** Algo ha cambiado (si es de un cuadro, `k`): se cuenta en el próximo fotograma. */
 private cambio(k?: string) {
  if (k !== undefined) this.mostrado.olvidar(k);
  if (this.porPintar) return;
  this.porPintar = true;
  this.fotograma(() => {
   this.porPintar = false;
   this.pintar();
  });
 }

 private pintar() {
  const vistos = this.nueve.map(k => this.mostrado.enCuadro(k));
  const posters = vistos.flatMap(x => x.posters), pegatinas = vistos.flatMap(x => x.pegatinas), piezas = this.piezas();
  this.firmas.usar([...posters, ...pegatinas].map(p => p.firma).concat(this.cola.map(e => firmaDe(e.p)).filter(f => f !== null)));
  this.firmas.buscar(() => {
   this.cambio();
   this.enviar();
  });
  this.enviar(); // las firmas que falten se piden cuando ya se sabe cuáles son todas
  this.alCambiar({
   posters, pegatinas, piezas, firmas: this.firmas.todas(), calles: this.calles, crew: this.crew, estado: this.estado, gente: this.gente,
   pendientes: this.cola.filter(e => sinEnviar(e.p)).length, esperandoCupo: this.esperandoCupo(),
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
  const ahora = this.reloj.ahora(), esperas = Object.values(this.cerrado).map(t => t - ahora).concat(this.conexion.espera(), this.proximos - ahora).filter(ms => ms > 0);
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
  if (!this.visto || this.faltaVer || this.porPintar || this.firmas.buscando || [...this.pedidos.values()].some(l => l.length)) return;
  const faltan = this.firmas.porPedir();
  for (let i = 0; i < faltan.length; i += MAX_IDS) {
   const ids = faltan.slice(i, i + MAX_IDS);
   if (!this.conexion.enviar({ t: 'firmas', ids })) return;
   this.firmas.pedidas(ids);
  }
 }

 private enviarCola() {
  const ahora = this.reloj.ahora(), delante = new Set<string>(), juntos: EnCola[] = [], conJuntos = new Set<string>();
  let letras = 0, caben = !this.enVuelo.has('trazos') && this.proximos <= ahora;
  for (const e of this.cola) {
   const { p } = e, clase = claseDe(p), lugar = idEnCalle(e.cuadro, e.de);
   // lo de una misma cosa, en orden: si no, borrarla podría llevarse lo que se pinte después
   if (delante.has(lugar)) continue;
   if (clase === 'trazos') {
    // si lo que hay delante son trazos que salen ahora, va con ellos
    letras += JSON.stringify(p).length;
    caben &&= juntos.length < JUNTAS.trazos && (!juntos.length || letras <= JUNTAS.letras);
    if (caben && (this.condenada(e) || this.cerrado.trazos <= ahora)) { juntos.push(e); conJuntos.add(lugar); } else delante.add(lugar);
    continue;
   }
   delante.add(lugar);
   if (e.duda || conJuntos.has(lugar)) continue;
   if (this.enVuelo.has(clase)) continue;
   // si detrás va su borrado, no espera a tener cupo ni firma: solo hace falta saber si llegó
   if (!this.condenada(e)) {
    if (this.cerrado[clase] > ahora) continue;
    const firma = this.porSubir(p), imagen = firma && this.firmas.de(firma);
    if (firma && imagen) {
     if (!this.enVuelo.has('firmas') && this.cerrado.firmas <= ahora) void this.mandar(e, 'firmas', firma, { t: 'firma', id: firma, imagen: imagen.slice(imagen.indexOf(',') + 1) });
     continue;
    }
    // sin la imagen no se puede subir, pero puede que el servidor ya la tenga
    if (firma && !this.firmas.noGuardada(firma)) continue;
   }
   void this.mandar(e, clase, p.id, 'quitar' in p ? { t: 'quitar', id: p.id, de: p.quitar, cuadro: p.cuadro } : { t: 'marca', marca: p.marca });
  }
  if (juntos.length) void this.mandarTrazos(juntos);
 }

 /** Como `mandar`, con todos los trazos que esperan: uno solo casi siempre, y muchos al volver de un corte. */
 private async mandarTrazos(lista: EnCola[]) {
  const { turno } = this;
  this.enVuelo.set('trazos', new Set(lista.map(e => e.p.id)));
  const siguen = await this.conAlmacen(a => Promise.all(lista.map(e => a.sigue(e.p.id, true))));
  if (turno !== this.turno) return;
  const salen = lista.filter((e, i) => siguen[i] && this.cola.includes(e)), marcas = salen.map(e => (e.p as { marca: MarcaTrazo }).marca);
  const otras = Object.fromEntries(lista.flatMap((e, i) => { const n = otra(siguen[i]); return n === undefined ? [] : [[e.p.id, n]]; }));
  for (const e of salen) e.p.enviada = true;
  const fuera = salen.length > 0 && this.conexion.enviar(marcas.length > 1 ? { t: 'marcas', marcas, ...(Object.keys(otras).length && { otras }) } : { t: 'marca', marca: marcas[0], ...conOtra(otras[marcas[0].id]) });
  if (fuera) {
   this.enVuelo.set('trazos', new Set(salen.map(e => e.p.id)));
   this.proximos = this.ahorro && this.reloj.ahora() + this.ahorro;
  } else this.enVuelo.delete('trazos');
  lista.forEach((e, i) => { if (!siguen[i] && this.cola.includes(e)) this.confirmar(e, null); });
  if (salen.length < lista.length || (!fuera && this.conexion.espera() > 0)) this.enviar();
 }

 /**
  * Envía `m`, que es `e` o la firma que le falta. Todo pasa por el almacén justo antes de salir: así ya está guardado (y se podrá
  * borrar), queda apuntado que sale, y no se envía lo que otra pestaña haya borrado mientras esperaba.
  */
 private async mandar(e: EnCola, clase: Clase, id: string, m: DelNavegador) {
  const { turno } = this, entera = clase !== 'firmas';
  this.enVuelo.set(clase, new Set([id]));
  // lo ya hecho sale de pendientes antes que su borrado: si no, otra pestaña podría reenviarlo después
  if (clase === 'quitar' && this.porSoltar.length) this.volcar();
  const sigue = await this.conAlmacen(a => a.sigue(e.p.id, entera ? true : undefined));
  if (turno !== this.turno) return;
  const esta = this.cola.includes(e);
  if (esta && sigue) {
   if (entera) e.p.enviada = true;
   if (this.conexion.enviar(m.t === 'marca' ? { ...m, ...conOtra(otra(sigue)) } : m)) return;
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

 /** Se retrasa solo lo que se ve: el cuadro tiene que saberlo ya, o al confirmarse algo propio con una n mayor se perdería. */
 private esperar(k: string, x: Novedad) {
  const ms = 'marca' in x ? this.retraso() : 0, id = 'marca' in x ? idEnCalle(k, x.marca.id) : '';
  if (!ms || this.mias.has(id)) return;
  this.esperan.add(id);
  this.reloj.poner(() => {
   this.esperan.delete(id);
   this.cambio(k);
  }, ms);
 }

 private alEstado(e: EstadoRed) {
  if (e !== 'conectada') this.alMoverse(null);
  if (this.porAsegurar.size) {
   this.cola = [...this.cola, ...[...this.porAsegurar.values()].map(x => x.e)].sort((a, b) => a.p.orden - b.p.orden);
   this.porAsegurar.clear();
  }
  this.estado = e;
  this.turno++;
  for (const { fin } of this.denuncias.values()) fin('fallo');
  this.denuncias.clear();
  this.gente = 0;
  this.visto = this.repasado = this.identificado = false;
  this.faltaVer = true;
  this.enVuelo.clear();
  this.ahorro = this.proximos = 0;
  this.pedidos.clear();
  this.alDia.clear();
  this.firmas.otraConexion();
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
  this.mostrado.olvidar(); // lo mío puede ser más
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
  this.mostrado.olvidar();
  this.cambio();
 }

 private recibir(m: DelServidor) {
  switch (m.t) {
   case 'hola': void this.identificar(m.servidor); return;
   case 'gente': this.gente = m.cuantos; this.cambio(); return;
   case 'guardado': this.asegurados(m.hasta); return;
   case 'ahorro': this.ahorro = m.segundos * 1000; if (!this.ahorro) this.proximos = 0; break;
   case 'calles': this.recibirCalles(m); return;
   case 'firma': void this.recibirFirma(m.id, m.imagen); return;
   case 'cuadro': this.recibirCuadro(m); break;
   case 'ritmo': case 'ruta': case 'sefue': case 'lata': case 'coger': case 'dado': this.alMoverse(m); return;
   case 'novedad': this.esperar(m.cuadro, m.novedad); if (this.avanza(m.cuadro, m.novedad)) this.sabido(m.cuadro); break;
   case 'hecho': case 'cupo': case 'no': {
    if (this.denunciada(m)) break;
    for (const [clase, van] of this.enVuelo) if (van.delete(m.id) && !van.size) this.enVuelo.delete(clase);
    const e = this.cola.find(x => x.p.id === m.id);
    if (e) this.contestada(e, m);
    else if (m.id[0] === 'f') this.contestadaFirma(m);
    if (!this.avisadoCupo && this.esperandoCupo()) {
     this.avisadoCupo = true;
     this.avisar('cupo');
    }
   }
  }
  this.enviar();
 }

 private recibirCalles({ todas, duenas, crew }: Extract<DelServidor, { t: 'calles' }>) {
  if (crew) this.crew = crew;
  const antes = this.calles;
  this.calles = todas ? duenas : { ...antes, ...duenas };
  if (!todas) for (const [k, d] of Object.entries(duenas)) if ((antes[k] ?? '') !== d) this.alCalle(k, antes[k] ?? '', d);
  this.cambio();
 }

 private contestada(e: EnCola, m: Extract<DelServidor, { t: 'hecho' | 'cupo' | 'no' }>) {
  const { p } = e;
  if (m.t === 'hecho') {
   if (m.calle) this.alTerminar(m.calle);
   if (!('quitar' in p)) return this.confirmar(e, m.novedad, m.pronto);
   // lo borrado sale de pendientes ya, y antes que su borrado: si no, otra pestaña podría reenviarlo
   for (const [id, x] of this.porAsegurar) if (x.e.cuadro === e.cuadro && x.e.de === e.de && x.e.p.orden < p.orden) {
    this.porAsegurar.delete(id);
    this.porSoltar.push(id);
   }
   void this.conAlmacen(async a => {
    for (const x of await a.pendientes()) {
     const y = 'marca' in x && x.orden < p.orden && this.enCola(x);
     if (y && y.cuadro === e.cuadro && y.de === e.de) await a.quitarPendiente(x.id);
    }
   });
   this.confirmar(e, m.novedad);
   return this.volcar();
  }
  // no está en el servidor, y su dueño ya no la quiere
  if (this.condenada(e)) return this.sacar(e);
  if (m.t === 'cupo') {
   this.cerrar(claseDe(p), m.espera);
   this.noSalio(p);
   return this.cambio();
  }
  if ('quitar' in p && m.motivo === 'ajena') return this.confirmar(e, null);
  const firma = firmaDe(p);
  if (m.motivo === 'firma' && firma && this.firmas.de(firma) && !this.repetidas.has(p.id)) {
   this.repetidas.add(p.id);
   this.mias.delete(firma);
   void this.conAlmacen(a => a.quitarMia(firma));
   return this.noSalio(p);
  }
  this.sacar(e);
  this.avisar('quitar' in p ? 'quitar' : m.motivo === 'lleno' || m.motivo === 'sitio' || m.motivo === 'firma' ? m.motivo : 'otro');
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
   if (suyas.length) this.avisar('firma');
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
 private confirmar(e: EnCola, novedad: Extract<DelServidor, { t: 'hecho' }>['novedad'], pronto?: number) {
  this.dejar(e);
  if (pronto !== undefined) {
   e.p.hecha = pronto;
   this.porAsegurar.set(e.p.id, { e, n: pronto });
   void this.conAlmacen(a => a.hecha(e.p.id, pronto));
  } else this.soltar(e.p.id);
  // borrado, ya no hay que seguir enseñando lo que se confirmó antes
  if ('quitar' in e.p) this.confirmadas = this.confirmadas.filter(x => x.cuadro !== e.cuadro || x.de !== e.de);
  if (novedad && this.avanza(e.cuadro, novedad)) return this.sabido(e.cuadro);
  if (!this.nueve.includes(e.cuadro)) return;
  const c = this.cuadros.get(e.cuadro)?.cuadro ?? vacio();
  if ('quitar' in e.p ? !this.mostrado.propias(c, e.cuadro, e.de).length : todas(c).some(m => m.id === e.p.id)) return;
  this.confirmadas.push(e);
  // si ya se estaba al día no va a llegar nada que lo aclare: se vuelve a preguntar
  if (this.alDia.has(e.cuadro)) this.faltaVer = true;
 }

 /** Ya está en el servidor: deja de estar pendiente. */
 private soltar(id: string) {
  this.porSoltar.push(id);
  this.guardarPronto();
 }

 private asegurados(hasta: number) {
  for (const [id, { n }] of this.porAsegurar) {
   if (n > hasta) continue;
   this.porAsegurar.delete(id);
   this.soltar(id);
  }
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
  if (await this.firmas.recibir(id, imagen)) this.cambio();
 }
}
