// Lleva a la cuenta el cuaderno y las piezas a medias del online, y trae lo que haya de otros aparatos. Aquí manda siempre lo del navegador:
// se juega con ello, y lo que no se haya podido subir se sube después. De una en una y en orden: un cierre no puede adelantar a su pieza.
import { conLaCuenta, type Cuaderno, hojasPara } from '../calle/cuaderno.ts';
import { cerrar, juntarConCuenta, type Pendientes } from '../calle/pendientes.ts';
import { RELOJ, type Reloj } from '../calle/red/conexion.ts';
import type { BocetosDeCuenta } from './bocetos.ts';

/** Lo del navegador. `juntar` cambia las pendientes sin volver a avisar aquí. */
export type Local = { cuaderno(): Cuaderno; ponerCuaderno(c: Cuaderno): void; pendientes(): Pendientes; juntar(f: (x: Pendientes) => Pendientes): void };

/** Se espera un poco tras cada cambio, para no subir trazo a trazo, pero sin dejar de subir si no se para; y si falla, se vuelve a probar. */
const ESPERA_MS = 4000, COMO_MUCHO_MS = 15_000, OTRA_VEZ_MS = 60_000;

export class Sincro {
 private vivo = true;
 private fila: Promise<unknown> = Promise.resolve();
 private esperas = new Map<string, unknown>();
 /** Desde cuándo espera cada cosa. */
 private desde = new Map<string, number>();
 private sucias = new Set<string>();
 private cierres = new Map<string, Promise<boolean | null>>();
 private conPendientes = false;
 private cuenta: string;
 private b: Pick<BocetosDeCuenta, 'cuaderno' | 'intentos' | 'guardar' | 'cerrar'>;
 private l: Local;
 private reloj: Reloj;

 constructor(cuenta: string, b: Sincro['b'], l: Local, reloj: Reloj = RELOJ) { this.cuenta = cuenta; this.b = b; this.l = l; this.reloj = reloj; }

 /** `online`: también las piezas a medias, que son solo de la calle compartida. */
 encender(online: boolean): void {
  const antes = this.conPendientes;
  this.conPendientes = online;
  if (online && !antes) void this.traerPendientes();
 }
 /** Al salir de la cuenta: lo que esté en camino ya no toca nada de aquí. */
 soltar(): void { this.vivo = false; for (const t of this.esperas.values()) this.reloj.quitar(t); this.esperas.clear(); }
 /** Ha vuelto la red, o la pestaña: se pone todo al día. */
 deNuevo(): void { void this.llevarCuaderno(); if (this.conPendientes) void this.traerPendientes(); }

 // ---------- el cuaderno ----------
 alDibujar(): void { this.pronto('cuaderno', () => this.llevarCuaderno()); }
 llevarCuaderno(): Promise<boolean> {
  return this.enFila(async () => {
   if (!this.vivo) return false;
   const mandado = this.l.cuaderno(), r = await this.b.cuaderno(hojasPara(mandado, this.cuenta));
   if (!this.vivo) return false;
   if (!r) { this.luego('cuaderno', OTRA_VEZ_MS, () => this.llevarCuaderno()); return false; }
   const queda = conLaCuenta(this.l.cuaderno(), mandado, this.cuenta, r);
   if (JSON.stringify(queda) !== JSON.stringify(this.l.cuaderno())) this.l.ponerCuaderno(queda);
   return true;
  });
 }

 // ---------- las piezas a medias ----------
 /** Tras cada cambio: lo recién cerrado se cierra en la cuenta, y lo recién pintado se sube dentro de un poco. */
 alCambiar(antes: Pendientes, ahora: Pendientes): void {
  if (!this.conPendientes || antes === ahora) return;
  const ya = new Set(antes.cerradas), era = new Map(antes.lista.map(p => [p.id, p.pintada]));
  for (const id of ahora.cerradas) if (!ya.has(id)) void this.cerrar(id);
  for (const p of ahora.lista) if (era.get(p.id) !== p.pintada || !era.has(p.id)) this.sucias.add(p.id);
  if (this.sucias.size) this.pronto('pendientes', () => this.subir());
 }
 /** true si la ha cerrado este aparato, y entonces cuenta; false si ya lo estaba; null si no se ha podido saber. */
 cerrar(id: string): Promise<boolean | null> {
  const ya = this.cierres.get(id);
  if (ya) return ya;
  this.sucias.delete(id);
  const r = this.enFila(() => this.b.cerrar(id));
  this.cierres.set(id, r);
  // Sin red queda apuntada como cerrada en el navegador: al volver a juntar se cierra también allí.
  void r.then(x => { if (x === null && this.vivo) { this.cierres.delete(id); this.luego('juntar', OTRA_VEZ_MS, () => this.traerPendientes()); } });
  return r;
 }
 /** Sube ya lo que esperaba: al dejar de pintar. */
 subir(): Promise<void> {
  return this.enFila(async () => {
   if (!this.vivo) return;
   for (const id of [...this.sucias]) {
    const p = this.l.pendientes().lista.find(q => q.id === id);
    this.sucias.delete(id);
    if (!p) continue;
    const r = await this.b.guardar(p);
    if (!this.vivo) return;
    if (r === 'cerrada') this.l.juntar(x => cerrar(x, id));
    if (r === null) { this.sucias.add(id); this.luego('pendientes', OTRA_VEZ_MS, () => this.subir()); return; }
   }
  });
 }
 /** Junta las de aquí con las de la cuenta. false si no se ha podido. */
 traerPendientes(): Promise<boolean> {
  return this.enFila(async () => {
   if (!this.vivo) return false;
   const r = await this.b.intentos();
   if (!this.vivo || !this.conPendientes) return false;
   if (!r) { this.luego('juntar', OTRA_VEZ_MS, () => this.traerPendientes()); return false; }
   const { x, subir, cerrar: faltan } = juntarConCuenta(this.l.pendientes(), r.abiertas, r.cerradas);
   if (JSON.stringify(x) !== JSON.stringify(this.l.pendientes())) this.l.juntar(() => x);
   for (const id of subir) this.sucias.add(id);
   if (subir.length) void this.subir();
   for (const id of faltan) void this.cerrar(id);
   return true;
  });
 }

 private enFila<T>(f: () => Promise<T>): Promise<T> {
  const r = this.fila.then(f);
  this.fila = r.catch(() => {});
  return r;
 }
 private pronto(cual: string, f: () => unknown) {
  const ahora = this.reloj.ahora(), desde = this.desde.get(cual) ?? ahora;
  this.luego(cual, Math.max(0, Math.min(ESPERA_MS, desde + COMO_MUCHO_MS - ahora)), f);
  this.desde.set(cual, desde);
 }
 private luego(cual: string, ms: number, f: () => unknown) {
  if (!this.vivo) return;
  this.reloj.quitar(this.esperas.get(cual));
  this.esperas.set(cual, this.reloj.poner(() => { this.esperas.delete(cual); this.desde.delete(cual); void f(); }, ms));
 }
}
