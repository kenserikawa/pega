// Ratón, dedo y teclado: mirar, andar y saltar a pie de calle (y pegar pósters); girar, acercar y bajar desde el aire.
import { sinMovimiento } from './movimiento.ts';
import { UMBRAL_PX } from './arrastre.ts';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Escena } from './escena.ts';
import { acercarHacia, arrastrarMapa } from './aire.ts';
import { dentro } from '../../datos/lib/plano.ts';
import { CABECEO } from './camara.ts';
import { Entrada, queHaceElClic } from './entrada.ts';
import { QUIETO } from './fisica.ts';
import { Mirada } from './mirada.ts';
import { llegadaA } from './metro.ts';
import { bajadaHacia } from './mundo.ts';
import { Corte } from '../comun/marcas.ts';
import { chorrear, cobrar, daParaEmpezar } from './extintor.ts';
import { medidas, simplificarTrazo, type Trazo } from './graffiti.ts';
import { type Dice, textos } from './idioma.ts';
import { ALCANCE, enMundo, type Golpe, paredEnRayo, SEPARACION, type Sitio, sitioTocado } from './pared.ts';
import { aZona, deZona } from './piezas.ts';
import { esDelMetro } from './noviciado.ts';
import { ESCULTURAS, esMuro } from './soportes.ts';
import { aLaVista, encajar, objetoTocado, type Rayo, type SitioObjeto, superficies, superficieTocada, trasReja } from './superficies.ts';
import type { Tam } from './tamano.ts';
import { normal, Pincel } from './teclado.ts';
import { enElBorde } from './zonas.ts';

const GRADO = Math.PI / 180;
const MIRAR = 0.25 * GRADO;          // por píxel arrastrado
const MIRAR_CAPTURADO = 0.12 * GRADO; // por píxel con el ratón capturado
/** El navegador a veces manda un salto falso de cientos de píxeles con el ratón capturado: de cada evento no cuenta más que esto. */
const PICO_PX = 120;
const GIRAR_TECLA = 90 * GRADO;      // rad/s con ← y →
const TOQUE = { px: UMBRAL_PX, ms: 300 };
/** Un poste es más fino que el dedo: vale fallar por esto. */
const MARGEN_DEDO_PX = 24;
/** Tras soltar el ratón con Esc, el navegador no deja capturarlo otra vez durante algo más de un segundo: no es una negativa. */
const RECIEN_SUELTO_MS = 2000;
/** Sin tocar nada durante esto, la cámara se pone detrás del muñeco. */
const CENTRAR_S = 2;
/** El trazo que se pinta con el teclado, frente a los de un puntero. */
const TECLADO = -1000;
const PASO_RUEDA = 50;

/** `mapa`: el botón central del ratón, que mueve el mapa en vez de girarlo. */
type Puntero = { x: number; y: number; x0: number; y0: number; t0: number; mapa: boolean };
const BOTON_CENTRAL = 1, NORTE_MS = 350;

const SEGUIR_S = 0.03;
const ESCULTURA_CERCA = 14; // m: más lejos no se mira si se toca

type Elegible = { objeto: SitioObjeto; pared?: undefined } | { pared: Sitio; objeto?: undefined };
/** Si la vista previa quedaría en el mismo sitio, al medio milímetro. */
function mismoSitio(a: Elegible, b: Elegible): boolean {
 const cerca = (x: number, y: number) => Math.abs(x - y) < 5e-4;
 if (a.objeto && b.objeto) {
  const p = a.objeto.superficie, q = b.objeto.superficie;
  return a.objeto.tam === b.objeto.tam && p.objeto === q.objeto && p.parte === q.parte && p.cara === q.cara && cerca(a.objeto.u, b.objeto.u) && cerca(a.objeto.v, b.objeto.v);
 }
 return !!a.pared && !!b.pared && a.pared.tam === b.pared.tam && a.pared.tramo.edificio === b.pared.tramo.edificio && a.pared.tramo.indice === b.pared.tramo.indice && cerca(a.pared.s, b.pared.s) && cerca(a.pared.y, b.pared.y);
}

/**
 * Pintar con el extintor: si la pieza `admite` otro trazo (si no, lo dice), los mm que le `queda`n, lo que se `gasta` y qué hacer cuando se
 * `agota`. El trazo se corta solo cada pocos metros y el encuadre se mueve por la pieza.
 */
export type Chorro = { admite: () => boolean; queda: () => number; gasta: (mm: number) => void; agota: () => void };
const DEL_ENCUADRE = ['w', 'a', 's', 'd'];

export class Controles {
 /** Se llama la primera vez que alguien mira, anda o toca (para ocultar la pista del aire). */
 alInteractuar: (() => void) | null = null;
 /** Avisos breves para el visitante (por ejemplo, al tocar un sitio sin calle). */
 /** `dice`: el mismo texto, para volver a pedirlo si se cambia de idioma con él a la vista. */
 alAvisar: ((texto: string, dice: Dice) => void) | null = null;
 private avisar(dice: Dice) { this.alAvisar?.(dice(textos()), dice); }
 private _modoPegar = false;
 /** Modo pegar: un toque en una pared o un objeto cercano lleva allí la vista previa y, con ratón, la vista previa sigue a la mirada. */
 get modoPegar() { return this._modoPegar; }
 set modoPegar(si: boolean) { this._modoPegar = si; this.cursor = this.seguido = null; }
 /** El giro con el que se pega la pegatina (rad). */
 giro = 0;
 /** El tamaño con el que se pega. */
 tam: Tam = undefined;
 /** Con el Paint o el mapa abiertos: ni las teclas ni los punteros hacen nada. */
 pausado = false;
 alElegirPared: ((s: Sitio) => void) | null = null;
 /** En modo pegar, un toque en una señal, una farola o un semáforo; si nadie lo recoge, solo se pega en las paredes. */
 alElegirObjeto: ((s: SitioObjeto) => void) | null = null;
 /** Un toque fuera del modo pegar: el id del póster tocado, o null si no se tocó ninguno. */
 alTocarPoster: ((id: string | null) => void) | null = null;
 /** Un toque en una pegatina fuera del modo pegar: su id. */
 alTocarPegatina: ((id: string) => void) | null = null;
 /** Un toque en un graffiti fuera del modo pegar: su id. */
 alTocarPieza: ((id: string) => void) | null = null;
 /** Pintando en una pared: arrastrar pinta, y ni la cámara ni el muñeco se mueven. */
 modoCrear: { id: string; sitio: Sitio; color: string; grosor: number; chorro?: Chorro } | null = null;
 alTrazo: ((t: Trazo) => void) | null = null;
 /** Con la calle compartida, un trazo largo se corta mientras se pinta en los que se van a guardar: se ve ya como quedará. */
 porMarcas = false;
 /** La rueda al pintar: 1, más grueso; −1, más fino. */
 alBoquilla: ((pasos: number) => void) | null = null;
 /** En modo pegar, dónde está el ratón desde que se movió por primera vez; con él capturado cuenta el centro. */
 private cursor: [number, number] | null = null;
 private seguido: Elegible | null = null; // lo último a lo que se llevó la vista previa
 private sinSeguir = 0; // s
 /** Si la vista previa sigue ya al ratón: entonces la cámara no debe girarse sola. */
 get siguiendo(): boolean { return this.cursor !== null; }
 private trazo: { puntero: number; id: string; sitio: Sitio; color: string; grosor: number; puntos: number[] | null; corte?: Corte; chorro?: Chorro; llevado: number; pagado: number } | null = null;
 /** Dónde está el puntero que pinta. Con el extintor, aunque no se mueva, el encuadre se mueve debajo. */
 private pintaEn: [number, number] = [0, 0];
 private pincelPuesto = false; // el del teclado, en el centro del encuadre
 private pincelVisto = false;
 private tiraElPincel = false; // el encuadre se mueve porque el pincel ha llegado al borde
 /** Hasta qué altura (px de la ventana) se ve la pared en esa columna: lo demás lo tapan la paleta y los mandos. */
 libreHasta: ((x: number) => number) | null = null;
 /** El ratón se ha capturado (true) o soltado (false). */
 alCapturar: ((si: boolean) => void) | null = null;
 private punteros = new Map<number, Puntero>();
 private pellizco = 0;
 private entrada = new Entrada();
 private mirada = new Mirada(); // lo que falta por girar para alcanzar al ratón
 private capturado = false;
 private capturaNegada = false;
 private pidiendoCaptura: { x: number; y: number } | null = null;
 private soltadoEn = -Infinity;
 private rayo = new THREE.Raycaster();
 private pincel = new Pincel();
 private toqueEspacio = false; // Espacio pulsado desde el último fotograma: así un toque corto también pinta
 private giroRueda = 0;
 private suelo = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

 private escena: Escena;
 private lienzo: HTMLCanvasElement;

 constructor(escena: Escena, lienzo: HTMLCanvasElement) {
  // El spray suena y la lata apunta mientras hay un trazo en la pared.
  escena.rocia = () => (this.trazo?.puntos ? this.trazo.grosor : 0);
  this.escena = escena; this.lienzo = lienzo;
  escena.alDejarDePintar = () => this.guardarTrazo();
  lienzo.addEventListener('pointerdown', this.abajo);
  lienzo.addEventListener('mousedown', this.sinDesplazar);
  lienzo.addEventListener('pointermove', this.mueve);
  lienzo.addEventListener('pointerup', this.arriba);
  lienzo.addEventListener('pointercancel', this.cancela);
  lienzo.addEventListener('wheel', this.rueda, { passive: false });
  addEventListener('keydown', this.tecla);
  addEventListener('keyup', this.suelta);
  addEventListener('blur', this.sueltaTodo);
  document.addEventListener('visibilitychange', this.sueltaTodo);
  document.addEventListener('pointerlockchange', this.cambiaCaptura);
  document.addEventListener('pointerlockerror', this.fallaCaptura);
  escena.alPaso = this.paso;
 }

 destruir() {
  this.guardarTrazo();
  this.soltarRaton();
  this.dejarElNorte();
  this.lienzo.removeEventListener('mousedown', this.sinDesplazar);
  this.escena.alPaso = this.escena.alDejarDePintar = null;
  this.lienzo.removeEventListener('pointerdown', this.abajo);
  this.lienzo.removeEventListener('pointermove', this.mueve);
  this.lienzo.removeEventListener('pointerup', this.arriba);
  this.lienzo.removeEventListener('pointercancel', this.cancela);
  this.lienzo.removeEventListener('wheel', this.rueda);
  removeEventListener('keydown', this.tecla);
  removeEventListener('keyup', this.suelta);
  removeEventListener('blur', this.sueltaTodo);
  document.removeEventListener('visibilitychange', this.sueltaTodo);
  document.removeEventListener('pointerlockchange', this.cambiaCaptura);
  document.removeEventListener('pointerlockerror', this.fallaCaptura);
 }

 private interaccion() { if (this.centrada) this.escena.dejarDeCentrar(); this.sinTocar = 0; this.centrada = false; const f = this.alInteractuar; this.alInteractuar = null; f?.(); }

 private sinTocar = 0;     // s
 private centrada = false; // ya se ha centrado sola desde la última vez que se tocó algo
 /** Lleva la cuenta de cuánto se lleva sin tocar nada y centra la cámara una vez. Devuelve si sigue contando. */
 private centrarSola(dt: number): boolean {
  const e = this.escena, toca = this.entrada.activa || this.mirada.activa || this.punteros.size > 0;
  if (toca || this.pausado || this.modoCrear || this.modoPegar || e.pegando || !e.enReposo) {
   if (this.centrada && toca) e.dejarDeCentrar();
   this.sinTocar = 0; this.centrada = false;
   return false;
  }
  if (this.centrada) return false;
  this.sinTocar += dt;
  if (this.sinTocar < CENTRAR_S) return true;
  this.centrada = true;
  e.centrarCamara();
  return false;
 }

 // ---------- pintar ----------

 private empezarTrazo(e: PointerEvent) {
  if (this.trazo) return; // el segundo dedo no pinta
  const { id, sitio, color, grosor, chorro } = this.modoCrear!;
  this.trazo = { puntero: e.pointerId, id, sitio, color, grosor, puntos: null, chorro, llevado: 0, pagado: 0 };
  this.pincelVisto = false;
  this.escena.ponerPincel(null);
  this.pintarHasta(e.clientX, e.clientY);
 }

 /** El pincel del teclado sigue desde donde se dejó el ratón. */
 private llevarPincel(p: THREE.Vector3) {
  [this.pincel.x, this.pincel.y] = aZona(this.modoCrear!.sitio, p)!;
  this.pincelPuesto = true;
  this.pincelVisto = false;
  this.escena.ponerPincel(null);
 }

 private seguirTrazo(e: PointerEvent) {
  if (!this.trazo) {
   // Sin pintar, la mano acompaña al ratón.
   const p = e.pointerType === 'mouse' && this.enLaZona(this.modoCrear!.sitio, e.clientX, e.clientY);
   if (p) { this.escena.apuntarMano([p.x, p.y, p.z]); this.llevarPincel(p); }
   return;
  }
  if (e.pointerId !== this.trazo.puntero) return;
  const juntos = e.getCoalescedEvents?.() ?? [];
  for (const x of juntos.length ? juntos : [e]) this.pintarHasta(x.clientX, x.clientY, !this.trazo?.chorro);
  this.verChorro();
 }

 /** El punto de la zona bajo (x, y); null si queda fuera. */
 private enLaZona(sitio: Sitio, x: number, y: number): THREE.Vector3 | null {
  this.lanzarRayo(x, y);
  const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, SEPARACION), n = new THREE.Vector3(normal[0], 0, normal[1]);
  const p = this.rayo.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(...centro)), new THREE.Vector3());
  return p && aZona(sitio, p) ? p : null;
 }

 private pintarHasta(x: number, y: number, dibuja = true) {
  if (!this.trazo) return; // se acabó la pintura entre dos puntos
  this.pintaEn = [x, y];
  const p = this.enLaZona(this.trazo!.sitio, x, y);
  // Al salirse de la zona el trazo se acaba; si el dedo vuelve, empieza otro.
  if (p) this.pintarEn(p, dibuja); else this.terminarTrazo();
 }

 private pintarEn(p: THREE.Vector3, dibuja = true) {
  const t = this.trazo!, punto = aZona(t.sitio, p)!;
  if (t.chorro) { this.chorrearEn(t, t.chorro, punto); if (dibuja) this.verChorro(); return; }
  if (!t.puntos) this.empezarEn(t, []);
  if (t.corte && !t.corte.cabe(t.puntos!, ...punto)) {
   const ultimo = t.puntos!.slice(-2);
   this.terminarTrazo();
   this.empezarEn(t, ultimo);
   t.corte.cabe(ultimo, ...punto);
  }
  t.puntos!.push(...punto);
  this.escena.piezas.enCurso(t.id, t.sitio, { color: t.color, grosor: t.grosor, puntos: t.puntos! });
  this.escena.apuntarMano([p.x, p.y, p.z]);
 }

 /** Lo mismo con el extintor: gasta lo que anda, se corta cada `trozo` metros y se para donde se acaba la pintura. */
 private chorrearEn(t: NonNullable<Controles['trazo']>, c: Chorro, punto: [number, number]) {
  if (!t.puntos) {
   if (!c.admite()) { this.trazo = null; return; }
   if (!daParaEmpezar(c.queda())) { this.trazo = null; c.agota(); return; }
   t.puntos = [...punto]; t.llevado = 0; t.pagado = t.grosor;
   c.gasta(t.grosor);
   return;
  }
  const { puntos, acaba } = chorrear(t.puntos.slice(-2) as [number, number], punto, t.llevado, t.pagado + c.queda());
  for (const x of puntos) {
   t.puntos!.push(...x.p); t.llevado += x.mm;
   const { gasta, pagado } = cobrar(x.mm, t.pagado);
   t.pagado = pagado;
   if (gasta) c.gasta(gasta);
   if (!x.corta) continue;
   this.terminarTrazo();
   if (this.trazo !== t) return;
   if (!c.admite()) { this.trazo = null; return; }
   t.puntos = [...x.p]; t.llevado = 0;
  }
  if (acaba) { this.terminarTrazo(); this.trazo = null; c.agota(); }
 }

 /** Dibuja lo que lleva el chorro, una vez por fotograma como mucho: salpica tanto que hacerlo en cada punto costaría. */
 private verChorro() {
  const t = this.trazo;
  if (!t?.chorro || !t.puntos) return;
  this.escena.piezas.enCurso(t.id, t.sitio, { color: t.color, grosor: t.grosor, puntos: t.puntos });
  const p = deZona(t.sitio, t.puntos.at(-2)!, t.puntos.at(-1)!);
  this.escena.apuntarMano([p.x, p.y, p.z]);
 }

 /** Con el extintor: W, A, S, D (o el joystick) corren el encuadre, y también pintar cerca del borde de la pantalla. Devuelve si se ha movido. */
 private correrEncuadre(dt: number, pincel: boolean): boolean {
  const r = this.lienzo.getBoundingClientRect(), [x, y] = this.entrada.empuje, t = this.trazo;
  let en: [number, number] | null = null;
  if (t?.puntos && t.puntero !== TECLADO) en = [(this.pintaEn[0] - r.left) / r.width, (this.pintaEn[1] - r.top) / (Math.min(r.top + r.height, this.libreHasta?.(this.pintaEn[0]) ?? Infinity) - r.top)];
  else if (pincel) { const p = deZona(this.modoCrear!.sitio, this.pincel.x, this.pincel.y).project(this.escena.camara); en = [(p.x + 1) / 2, (1 - p.y) / 2]; }
  const [bx, by] = en && !x && !y ? enElBorde(...en) : [0, 0];
  const conTeclado = t?.puntero === TECLADO, empuja = !!(x || y);
  if (empuja || bx || by) this.tiraElPincel = !empuja && pincel;
  const [x0, y0] = this.escena.centroEncuadre();
  if (!this.escena.moverEncuadre(x || bx, y || by, dt)) return false;
  // El pincel va con la vista, salvo si es él quien tira de ella; si está pintando se queda, y el trazo siguiente sale del centro.
  if (conTeclado) { if (empuja) this.pincelPuesto = false; } else if (!this.tiraElPincel) this.correrPincel(x0, y0);
  return true;
 }

 /** Lleva el pincel lo que se ha movido el encuadre desde (x0, y0). */
 private correrPincel(x0: number, y0: number) {
  const q = this.pincel, { sitio, grosor } = this.modoCrear!, [x1, y1] = this.escena.centroEncuadre(), mide = medidas(sitio);
  if (!this.pincelPuesto || (x1 === x0 && y1 === y0)) return;
  q.x = Math.max(1 - mide.ancho * 500, Math.min(mide.ancho * 500 - 1, q.x + x1 - x0));
  q.y = Math.max(1 - mide.alto * 500, Math.min(mide.alto * 500 - 1, q.y + y1 - y0));
  if (this.pincelVisto) this.escena.ponerPincel(deZona(sitio, q.x, q.y), grosor);
 }

 private empezarEn(t: NonNullable<Controles['trazo']>, puntos: number[]) {
  t.puntos = puntos;
  t.corte = this.porMarcas ? new Corte() : undefined;
 }

 /** El pincel del teclado: se mueve por la zona y, con Espacio, pinta. */
 private avanzarPincel(dt: number): boolean {
  const q = this.pincel, { id, sitio, color, grosor, chorro } = this.modoCrear!, conTeclado = this.trazo?.puntero === TECLADO;
  if (this.trazo && !conTeclado) return false; // se está pintando con el ratón o el dedo
  if (chorro && !this.pincelPuesto && !conTeclado) { [q.x, q.y] = this.escena.centroEncuadre(); this.pincelPuesto = true; }
  const movido = q.avanzar(dt, medidas(sitio)), empieza = this.toqueEspacio && !conTeclado;
  this.toqueEspacio = false;
  if (movido || empieza || conTeclado) {
   const p = deZona(sitio, q.x, q.y);
   if (empieza) this.trazo = { puntero: TECLADO, id, sitio, color, grosor, puntos: null, chorro, llevado: 0, pagado: 0 };
   if (this.trazo && (movido || empieza)) this.pintarEn(p); else this.escena.apuntarMano([p.x, p.y, p.z]);
   this.escena.ponerPincel(p, grosor);
   this.pincelVisto = true;
  }
  if (this.trazo && !q.pinta) { this.terminarTrazo(); this.trazo = null; }
  return movido;
 }

 /** Lo pintado hasta aquí es un trazo: se entrega (para guardarlo) antes de quitar el provisional, y así no parpadea. */
 private terminarTrazo() {
  const t = this.trazo;
  if (!t?.puntos) return;
  const puntos = simplificarTrazo(t.puntos);
  t.puntos = null;
  this.alTrazo?.({ color: t.color, grosor: t.grosor, puntos });
  this.escena.piezas.enCurso(t.id, t.sitio, null);
 }

 /** Se deja de pintar a medio trazo (te cogen, te caes, se cierra la web): lo pintado hasta ahí se guarda como al levantar el dedo. */
 guardarTrazo() { this.terminarTrazo(); this.soltarTrazo(); }

 /** Descarta el trazo a medias. */
 soltarTrazo() {
  const t = this.trazo;
  this.trazo = null;
  this.toqueEspacio = false;
  this.pincel = new Pincel();
  this.pincelPuesto = this.pincelVisto = false;
  if (t?.puntos) this.escena.piezas.enCurso(t.id, t.sitio, null);
 }

 // ---------- punteros ----------

 /** El botón central, en Windows, pone el desplazamiento automático del navegador: aquí mueve el mapa. */
 private sinDesplazar = (e: MouseEvent) => { if (e.button === BOTON_CENTRAL) e.preventDefault(); };

 private abajo = (e: PointerEvent) => {
  const mapa = e.pointerType === 'mouse' && e.button === BOTON_CENTRAL && this.escena.modo === 'aire';
  if (this.escena.volando || this.pausado || (e.pointerType === 'mouse' && e.button !== 0 && !mapa)) return;
  this.dejarElNorte();
  try { this.lienzo.setPointerCapture(e.pointerId); } catch { /* puntero sintético, ya suelto o ratón capturado: funciona igual */ }
  if (this.modoCrear) { this.empezarTrazo(e); return; }
  this.punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, mapa });
  this.pellizco = this.distanciaPellizco();
 };

 private mueve = (e: PointerEvent) => {
  if (this.escena.volando || this.pausado) return;
  if (this.modoCrear) { this.seguirTrazo(e); return; }
  if (this.modoPegar && e.pointerType === 'mouse' && this.escena.modo === 'calle') { this.cursor = [e.clientX, e.clientY]; this.escena.despertar(); }
  if (this.capturado) { this.mirarConRaton(e.movementX, e.movementY, MIRAR_CAPTURADO); return; }
  const p = this.punteros.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  // Dos dedos: el mapa sigue a su punto medio y, al separarlos o juntarlos, se acerca o se aleja hacia él.
  const antes = this.punteros.size === 2 ? this.puntoMedio() : null;
  p.x = e.clientX; p.y = e.clientY;
  if (this.punteros.size === 2 && this.escena.modo === 'aire') {
   const d = this.distanciaPellizco(), ahora = this.puntoMedio();
   this.moverMapa(antes!, ahora);
   if (this.pellizco > 0 && d > 0) this.acercar(this.pellizco / d, ...ahora);
   this.pellizco = d;
   return;
  }
  if (this.punteros.size !== 1 || Math.hypot(p.x - p.x0, p.y - p.y0) < TOQUE.px) return;
  // En la calle la vista va hacia donde va el dedo o el ratón: a la derecha, a la derecha; hacia abajo, abajo.
  if (this.escena.modo === 'calle') { if (e.pointerType === 'mouse') this.mirarConRaton(dx, dy, MIRAR); else this.mirar(dx, dy); }
  else if (p.mapa) this.moverMapa([p.x - dx, p.y - dy], [p.x, p.y]);
  else {
   this.interaccion();
   this.escena.aireActual.giro -= dx * MIRAR;
   this.escena.aerea();
  }
 };

 /** Lo que se mueve el ratón se va girando en `paso`, suavizado. */
 private mirarConRaton(dx: number, dy: number, porPixel: number) {
  if (this.escena.modo !== 'calle') return;
  const k = -porPixel * Math.min(1, PICO_PX / (Math.hypot(dx, dy) || 1));
  this.interaccion();
  this.escena.dejarDeMirar();
  this.mirada.pedir(dx * k, dy * k);
  this.escena.despertar();
 }

 /** Lo que se mueve el dedo (px) gira la cámara alrededor del muñeco, al momento. */
 private mirar(dx: number, dy: number) {
  if (this.escena.modo !== 'calle') return;
  this.interaccion();
  const c = this.escena.calleActual;
  this.escena.dejarDeMirar();
  this.girar(c, -dx * MIRAR, -dy * MIRAR);
  this.escena.despertar();
 }

 private girar(c: { rumbo: number; cabeceo: number }, rumbo: number, cabeceo: number) {
  c.rumbo += rumbo;
  c.cabeceo = Math.max(CABECEO.min, Math.min(CABECEO.max, c.cabeceo + cabeceo));
 }

 private arriba = (e: PointerEvent) => {
  if (e.pointerId === this.trazo?.puntero) { this.terminarTrazo(); this.trazo = null; return; }
  const p = this.punteros.get(e.pointerId);
  this.punteros.delete(e.pointerId);
  this.pellizco = this.distanciaPellizco();
  if (!p || p.mapa || this.punteros.size > 0 || this.escena.volando || this.pausado) return;
  if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) >= TOQUE.px || e.timeStamp - p.t0 >= TOQUE.ms) return;
  if (this.capturado) this.toque(...this.centro());
  else if (this.escena.modo === 'calle' && queHaceElClic({ tactil: e.pointerType !== 'mouse', capturado: false, capturaNegada: this.capturaNegada, modoPegar: this.modoPegar }) === 'capturar') this.capturar(e.clientX, e.clientY);
  else this.toque(e.clientX, e.clientY);
 };

 private cancela = (e: PointerEvent) => {
  if (e.pointerId === this.trazo?.puntero) { this.terminarTrazo(); this.trazo = null; return; }
  this.punteros.delete(e.pointerId); this.pellizco = this.distanciaPellizco();
 };

 private puntoMedio(): [number, number] {
  const [a, b] = [...this.punteros.values()];
  return [(a.x + b.x) / 2, (a.y + b.y) / 2];
 }

 private distanciaPellizco(): number {
  if (this.punteros.size !== 2) return 0;
  const [a, b] = [...this.punteros.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
 }

 private rueda = (e: WheelEvent) => {
  if (this.modoCrear) {
   // Hacia arriba, más grueso. Un panel táctil manda muchos pasos pequeños: se juntan.
   e.preventDefault();
   if (Math.sign(e.deltaY) !== Math.sign(this.giroRueda)) this.giroRueda = 0;
   this.giroRueda += e.deltaY;
   if (Math.abs(this.giroRueda) >= PASO_RUEDA) { this.alBoquilla?.(this.giroRueda < 0 ? 1 : -1); this.giroRueda = 0; }
   return;
  }
  if (this.escena.modo !== 'aire' || this.escena.volando || this.pausado) return;
  e.preventDefault();
  this.acercar(Math.exp(e.deltaY * 0.001), e.clientX, e.clientY);
 };

 // ---------- ratón capturado ----------

 private capturar(x: number, y: number) {
  this.interaccion();
  this.pidiendoCaptura = { x, y };
  // Según el navegador, el fallo llega por la promesa, por pointerlockerror o por los dos.
  try { (this.lienzo.requestPointerLock() as Promise<void> | undefined)?.catch?.(this.fallaCaptura); } catch { this.fallaCaptura(); }
 }

 /** Vuelve a capturar el ratón tras soltarlo la página (al cerrar el mapa). Si no se puede, un clic lo captura, como siempre. */
 recapturar() {
  try { (this.lienzo.requestPointerLock() as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* como arriba */ }
 }

 /** El navegador no deja capturar el ratón: ese clic vale como toque, y los siguientes también (salvo si se acaba de soltar). */
 private fallaCaptura = () => {
  const p = this.pidiendoCaptura;
  if (!p) return;
  this.pidiendoCaptura = null;
  if (performance.now() - this.soltadoEn > RECIEN_SUELTO_MS) this.capturaNegada = true;
  if (this.escena.modo === 'calle' && !this.escena.volando && !this.pausado) this.toque(p.x, p.y);
 };

 private cambiaCaptura = () => {
  const si = document.pointerLockElement === this.lienzo;
  this.pidiendoCaptura = null;
  if (si === this.capturado) return;
  this.capturado = si;
  this.punteros.clear();
  if (!si) { this.soltadoEn = performance.now(); this.entrada.soltar(); }
  this.alCapturar?.(si);
  // Llegó tarde: mientras se concedía se abrió el Paint o se subió.
  if (si && (this.pausado || this.escena.modo !== 'calle')) this.soltarRaton();
 };

 soltarRaton() { if (document.pointerLockElement === this.lienzo) document.exitPointerLock(); }

 // ---------- tocar ----------

 /** Acerca o aleja hacia el punto del suelo bajo (x, y): el ratón o el punto medio entre los dos dedos. */
 private acercar(factor: number, x: number, y: number) {
  const e = this.escena;
  e.aireActual = acercarHacia(e.aireActual, factor, this.puntoDelSuelo(x, y), e.barrio, e.distanciaAerea());
  this.interaccion();
  e.aerea();
 }

 /** Lleva lo que había en el punto `de` de la pantalla al punto `a`. */
 private moverMapa(de: [number, number], a: [number, number]) {
  const e = this.escena, p = this.puntoDelSuelo(...de), q = this.puntoDelSuelo(...a);
  if (!p || !q) return;
  e.aireActual = arrastrarMapa(e.aireActual, p, q, e.barrio, e.distanciaAerea());
  this.interaccion();
  e.aerea();
 }

 private haciaElNorte = 0;
 private dejarElNorte() { if (this.haciaElNorte) cancelAnimationFrame(this.haciaElNorte); this.haciaElNorte = 0; }
 /** Gira el mapa, por el camino más corto, hasta poner el norte arriba. */
 alNorte() {
  const e = this.escena;
  if (e.modo !== 'aire' || e.volando || this.pausado) return;
  this.dejarElNorte();
  const de = Math.atan2(Math.sin(e.aireActual.giro), Math.cos(e.aireActual.giro)), t0 = performance.now();
  const ms = sinMovimiento() ? 0 : NORTE_MS;
  const paso = () => {
   if (e.modo !== 'aire' || e.volando) return;
   const t = ms ? Math.min(1, (performance.now() - t0) / ms) : 1;
   e.aireActual.giro = t < 1 ? de * (1 - t) ** 3 : 0;
   e.aerea();
   if (t < 1) this.haciaElNorte = requestAnimationFrame(paso);
  };
  paso();
 }

 /** Dónde corta el suelo (a la altura de lo que se mira) el rayo que sale de la cámara por (x, y); null si apunta al cielo. */
 private puntoDelSuelo(x: number, y: number): Punto | null {
  this.lanzarRayo(x, y);
  this.suelo.constant = -this.escena.grafico.terreno.cota(...this.escena.aireActual.centro);
  const p = this.rayo.ray.intersectPlane(this.suelo, new THREE.Vector3());
  return p ? [p.x, p.z] : null;
 }

 private lanzarRayo(x: number, y: number) {
  const r = this.lienzo.getBoundingClientRect();
  this.escena.camara.updateMatrixWorld(); // por si la cámara giró en este mismo fotograma (arrastrar y rueda a la vez)
  this.rayo.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.escena.camara);
 }

 /** Qué hay bajo el dedo: el primer impacto contra el suelo, las calles o los edificios (el muñeco no estorba). */
 private impacto(x: number, y: number): THREE.Intersection | null {
  this.lanzarRayo(x, y);
  return this.rayo.intersectObjects(this.escena.grafico.ciudad, false)[0] ?? null;
 }

 private centro(): [number, number] {
  const r = this.lienzo.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
 }

 private elRayo(): Rayo { const { origin: o, direction: d } = this.rayo.ray; return { origen: [o.x, o.y, o.z], dir: [d.x, d.y, d.z] }; }

 /** Dónde se pegaría con el rayo ya lanzado; `pared`, la pared en la que da, y `tope`, a cuántos metros da en algo; por qué no si no se puede, y null si ahí no hay nada. */
 private dondePegar(pared: Golpe | null, tope: number): Elegible | Dice | null {
  const { grafico: { terreno }, camara, calleActual: { p }, bajoTierra } = this.escena, m = this.escena.aqui();
  const lejos = (metros: number): Dice => T => T.noPega.lejos(Math.ceil(metros), ALCANCE);
  const pegables = this.escena.zona.pegables;
  if (this.alElegirObjeto && !bajoTierra) {
   const rayo = this.elRayo();
   const radianes = (MARGEN_DEDO_PX / this.lienzo.getBoundingClientRect().height) * camara.fov * GRADO;
   const r = objetoTocado(m, pegables, rayo, radianes, tope, p, this.giro, this.tam);
   const talla = this.enEscultura(Math.min(tope, r && typeof r !== 'string' ? r.distancia : Infinity));
   if (talla) return talla;
   if (r === 'lejos') return lejos(superficieTocada(pegables, terreno, rayo, radianes, tope, p)!.metros);
   if (r === 'no-cabe') return this.noCabe('Pegatina');
   if (r === 'tapada') return T => T.noPega.tapada;
   if (r === 'reja') return T => T.noPega.reja;
   if (r) return { objeto: r.sitio };
  }
  // Por encima de la acera: la cara del bordillo también es vertical, pero queda por debajo.
  // En el metro el suelo se mira un poco por delante: el muro es justo el borde.
  const suelo = pared && (bajoTierra ? m.terreno.cota(pared.punto[0] + pared.normal[0] * 0.05, pared.punto[2] + pared.normal[1] * 0.05) : terreno.cota(pared.punto[0], pared.punto[2]));
  if (!pared || pared.punto[1] < suelo! - 1e-4) return null;
  const r = sitioTocado(m, p, pared.punto, pared.normal, this.tam);
  if (r === 'lejos') return lejos(Math.hypot(pared.punto[0] - p[0], pared.punto[2] - p[1]));
  if (r === 'tapada') return T => T.noPega.paredTapada;
  if (r === 'reja') return T => T.noPega.reja;
  if (r === 'no-cabe') return this.noCabe('Poster');
  return r && { pared: r };
 }

 private noCabe(que: 'Pegatina' | 'Poster'): Dice { const asi = this.tam === 'p' ? '' : 'Asi'; return T => T.noPega[`noCabe${que}${asi}`]; }

 /** La escultura en la que da el rayo ya lanzado, si no hay nada antes de `tope`. */
 private enEscultura(tope: number): Elegible | Dice | null {
  const { p } = this.escena.calleActual, m = this.escena.mundo(), t = this.escena.monumentos.tocada(this.rayo, p, ESCULTURA_CERCA);
  if (!t || t.distancia >= tope) return null;
  const lejos = (o: { p: Punto }) => Math.hypot(o.p[0] - t.punto.x, o.p[1] - t.punto.z), o = ESCULTURAS.filter(e => e.de === t.de).reduce((a, b) => (lejos(b) < lejos(a) ? b : a));
  const metros = Math.hypot(t.punto.x - p[0], t.punto.z - p[1]);
  if (metros > ALCANCE) return T => T.noPega.lejos(Math.ceil(metros), ALCANCE);
  const sitio = encajar(superficies(o)[0], Math.atan2(t.punto.x - o.p[0], t.punto.z - o.p[1]), t.punto.y - m.terreno.cota(...o.p), this.giro, this.tam);
  if (!sitio) return this.noCabe('Pegatina');
  if (!aLaVista(m, p, sitio)) return T => T.noPega.tapada;
  return trasReja(m, p, sitio) ? T => T.noPega.reja : { objeto: sitio };
 }

 private elegir(x: Elegible) {
  this.seguido = x;
  if (x.objeto) this.alElegirObjeto?.(x.objeto); else this.alElegirPared?.(x.pared);
 }

 /** Lleva la vista previa a donde se mira. Donde no se puede pegar se queda como estaba, sin avisar: el aviso lo da el clic. */
 private seguirMirada() {
  this.lanzarRayo(...(this.capturado ? this.centro() : this.cursor!));
  const pared = paredEnRayo(this.escena.aqui(), this.escena.calleActual.p, this.elRayo());
  const x = this.dondePegar(pared, pared?.distancia ?? Infinity);
  if (x && typeof x !== 'function' && !(this.seguido && mismoSitio(x, this.seguido))) this.elegir(x);
 }

 private toque(x: number, y: number) {
  // Lo de la calle no se toca desde debajo: allí solo cuentan los muros de la estación.
  const abajo = this.escena.modo === 'calle' && this.escena.bajoTierra;
  if (abajo) this.lanzarRayo(x, y);
  const i = abajo ? null : this.impacto(x, y); // null: el cielo
  if (this.escena.modo === 'aire' && this.escena.revision) {
   // Revisando los huecos, tocar uno lo elige en vez de bajar.
   const x = this.escena.revision.tocado(this.rayo, i?.distance);
   if (x) { this.interaccion(); this.escena.alRevisar?.(x); return; }
  }
  if (this.escena.modo === 'aire') {
   // Una boca de metro no es del suelo, que ahí está abierto: se baja a su entrada.
   const b = this.escena.bocas?.tocada(this.rayo);
   if (b && b.distancia < (i?.distance ?? Infinity)) { this.interaccion(); this.escena.bajarA(llegadaA(this.escena.mundo(), b.boca)); return; }
  }
  if (!i && this.escena.modo === 'aire') return;
  this.interaccion();
  if (i && this.escena.modo === 'aire') {
   if (!dentro([i.point.x, i.point.z], this.escena.contorno)) return; // la mesa
   // Desde el aire vale tocar un tejado: se baja a la acera más cercana desde la que se llega a una calle.
   const pose = bajadaHacia(this.escena.mundo(), [i.point.x, i.point.z], this.escena.rumboCamara());
   if (!pose) { this.avisar(T => T.noPega.sinCalle); return; }
   this.escena.bajarA(pose);
   return;
  }
  // Mientras se pega un póster no se pega otro ni se elige ninguno (mirar sí).
  if (this.escena.pegando) return;
  const muro = abajo ? paredEnRayo(this.escena.aqui(), this.escena.calleActual.p, this.elRayo()) : null, tope = i?.distance ?? muro?.distancia ?? Infinity;
  if (this.modoPegar) {
   const n = i?.face?.normal, ante = muro ?? paredEnRayo(this.escena.aqui(), this.escena.calleActual.p, this.elRayo(), esMuro);
   // La base de un monumento no es de la ciudad: si está delante de lo tocado, es ella.
   const pared: Golpe | null = muro ? muro : ante && ante.distancia < tope - 0.05 ? ante : i && n && Math.abs(n.y) < 0.1 ? { distancia: i.distance, punto: [i.point.x, i.point.y, i.point.z], normal: [n.x, n.z] } : null;
   const x = this.dondePegar(pared, Math.min(tope, pared?.distancia ?? Infinity));
   if (typeof x === 'function') this.avisar(x); else if (x) this.elegir(x);
   return;
  }
  // El rayo ya está lanzado: una pegatina o un póster delante de la pared tocada (o casi en ella) se elige.
  if (abajo && !muro) { this.alTocarPoster?.(null); return; }
  const pegatina = abajo ? null : this.escena.pegatinas.tocada(this.rayo);
  if (pegatina && pegatina.distancia <= tope + 0.05) { this.alTocarPegatina?.(pegatina.id); return; }
  const tocado = this.escena.posteres.tocado(this.rayo);
  if (tocado && tocado.distancia <= tope + 0.05) { this.alTocarPoster?.(tocado.id); return; }
  const pieza = this.escena.piezas.tocada(this.rayo);
  if (pieza && pieza.distancia <= tope + 0.05) this.alTocarPieza?.(pieza.id);
  else this.alTocarPoster?.(null);
 }

 // ---------- moverse ----------

 private tecla = (e: KeyboardEvent) => {
  if (e.ctrlKey || e.metaKey || e.altKey || this.escena.modo !== 'calle' || this.escena.volando || this.pausado) return;
  const t = e.target instanceof Element ? e.target : null;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  // Espacio salta, salvo sobre un botón al que se ha llegado con el teclado: ahí lo pulsa.
  if (e.key === ' ' && t?.matches('button:focus-visible, a:focus-visible')) return;
  if (this.modoCrear?.chorro && DEL_ENCUADRE.includes(normal(e.key))) {
   this.entrada.tecla(normal(e.key), true, e.shiftKey);
   e.preventDefault();
   this.escena.despertar();
   return;
  }
  if (this.modoCrear) {
   if (!this.pincel.tecla(e.key, true, e.shiftKey)) return;
   if (e.key === ' ' && !e.repeat) this.toqueEspacio = true;
   e.preventDefault();
   this.escena.despertar();
   return;
  }
  if (!this.entrada.tecla(e.key.length === 1 ? e.key.toLowerCase() : e.key, true, e.shiftKey)) return;
  e.preventDefault();
  this.interaccion();
  this.escena.despertar();
 };

 private suelta = (e: KeyboardEvent) => { this.pincel.tecla(e.key, false, e.shiftKey); this.entrada.tecla(e.key.length === 1 ? e.key.toLowerCase() : e.key, false, e.shiftKey); };
 private sueltaTodo = () => { this.entrada.soltar(); this.pincel.soltar(); };

 /** El joystick de la pantalla táctil, de −1 a 1 (`y`, hacia delante). */
 joystick(x: number, y: number) {
  this.entrada.joystick(x, y);
  if (!x && !y) return;
  this.interaccion();
  this.escena.despertar();
 }

 saltar() { this.entrada.saltar(); this.interaccion(); this.escena.despertar(); }

 /** Un arrastre del dedo que empezó en un botón de los mandos (Graffiti, Sticker): mira igual que arrastrando por el lienzo. */
 arrastrar(dx: number, dy: number) {
  if (this.escena.volando || this.pausado || this.modoCrear) return;
  this.mirar(dx, dy);
 }

 /** Un fotograma a pie de calle. Mientras se pega un póster (o con el Paint abierto) no se anda, pero quien esté en el aire cae. */
 private paso = (dt: number): boolean => {
  if (this.escena.modo !== 'calle' || this.escena.volando) { this.entrada.soltar(); this.mirada.soltar(); return false; }
  const c = this.escena.calleActual;
  if (!this.pausado && !this.modoCrear) c.rumbo += this.entrada.giro * GIRAR_TECLA * dt;
  if (this.pausado || this.modoCrear) this.mirada.soltar();
  else if (this.mirada.activa) this.girar(c, ...this.mirada.avanzar(dt));
  const pincel = !!this.modoCrear && this.avanzarPincel(dt), corre = !!this.modoCrear?.chorro && this.correrEncuadre(dt, pincel);
  const cuenta = this.centrarSola(dt); // antes de dar la orden, que gasta el salto
  const orden = this.entrada.orden(c.rumbo);
  const sigue = this.escena.avanzarCalle(this.escena.pegando || this.pausado || this.modoCrear ? QUIETO : orden, dt);
  // El encuadre se ha movido con el puntero quieto: el chorro da ya en otro sitio.
  if (corre && this.trazo?.puntos && this.trazo.puntero !== TECLADO) this.pintarHasta(...this.pintaEn);
  // Ya con la cámara en su sitio, y no en todos los fotogramas: buscar qué se mira cuesta.
  this.sinSeguir += dt;
  const sigueMirada = this.siguiendo && !this.pausado && !this.escena.pegando, toca = this.sinSeguir >= SEGUIR_S;
  if (sigueMirada && toca) { this.sinSeguir = 0; this.seguirMirada(); }
  return sigue || cuenta || this.entrada.activa || this.mirada.activa || (sigueMirada && !toca);
 };
}
