// Los pósters pegados en las fachadas: una hoja de 60 × 60 cm delante de la pared, con la firma sobre papel crema
// y un filo de tinta. Los de todos van en una sola InstancedMesh, con las firmas en las casillas de un atlas: si hay más firmas que
// casillas, las de los pósters más cercanos, y los demás se ven en papel sin firma. Desaparece si no hay ninguno a 150 m o menos de
// donde se está (o de lo que se mira desde el aire acercado).
// Mientras se pega, el póster va aparte, con la cola, el rollo, la brocha y el brillo de mojado (pegado.ts).
import * as THREE from 'three';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { Casillas, type FabricaAtlas, type Papel, type Tarjeta } from './atlas.ts';
import type { Poster } from './guardado.ts';
import { dosTonos } from './estilo.ts';
import { alcanceSolape, type ConTam, ladoPoster } from './tamano.ts';
import { CAPA, colocar, enMundo, LADO, pieDe, SEPARACION, type Sitio, type Tramo, tramoDe } from './pared.ts';
import { type Fase, fase } from './pegado.ts';
import { LLANO, type Terreno } from './terreno.ts';
import { CAPA_TRAZOS } from './trazos.ts';

export type Hoja = { textura: THREE.Texture; dispose(): void };
export type FabricaHoja = (firma: string, tinta: string, listo: () => void) => Hoja;

const VISTA = 150;           // como los objetos y los trazos de la calle
const CAPAS_MAX = 10;
const TOLERANCIA = 0.01;     // un póster que habría que correr más de 1 cm ya no cabe donde estaba
const LIENZO = 512, FIRMA_DESDE = 32, FIRMA_HASTA = 480, FILO = 8;
export const PAPEL_POSTER = '#f4eedf';
/** El atlas de las firmas: 64 casillas, a la mitad de tamaño que la hoja. */
const LADO_ATLAS = 2048, CASILLA = 256, POR_FILA = LADO_ATLAS / CASILLA, A_ESCALA = CASILLA / LIENZO;
const papelDe = (tinta: string): Papel => ({ fondo: PAPEL_POSTER, tinta, margen: FIRMA_DESDE * A_ESCALA, filo: FILO * A_ESCALA, margenFilo: 0 });
const SIN_CASILLA = -1;
const REPARTIR = 5;          // metros que hay que andar para volver a elegir qué firmas llevan casilla
const YA_TIENE = 0.6;        // la que ya la tiene cuenta como más cercana: así ir y venir unos pasos no las cambia
const HUECOS = 64;           // los pósters para los que se hace sitio en la malla, al menos
/** El papel, algo más oscuro que la pared: al sol la luz de viñeta satura a blanco, y así el crema se sigue leyendo. */
/** Lo comparten los pósters y las pegatinas: de noche se aclara (noche.ts). */
export const TONO_PAPEL = new THREE.Color('#dcdcdc');
const MOJADO = new THREE.Color('#cfc8b8').multiply(TONO_PAPEL), SECO = TONO_PAPEL;
const COLA = '#c9d0dc';
/** La vista previa: algo transparente y con un marco de tinta más ancho que el filo del póster. */
const PREVIA = { opacidad: 0.82, marco: 0.05 };
const ANCHO_COLA = LADO + 0.04, ALTO_BANDA = ANCHO_COLA / 3;
const RADIO_ROLLO = 0.02;
const BROCHA = { fuera: 0.06, cabeza: [0.14, 0.04, 0.03], mango: 0.22, radioMango: 0.01, inclinacion: -0.6, agarre: 0.14 };
/** La mano va detrás del punto que se le pide: se le pide el de dentro de un momento, y así coincide con la brocha. */
const ADELANTO_MS = 65;

/** La hoja en el navegador: papel, la firma inscrita entre 32 y 480 px y el filo de tinta (que no se graba en lo guardado). */
export const hojaDeLienzo: FabricaHoja = (firma, tinta, listo) => {
 const lienzo = document.createElement('canvas');
 lienzo.width = lienzo.height = LIENZO;
 const c = lienzo.getContext('2d')!;
 const textura = new THREE.CanvasTexture(lienzo);
 textura.colorSpace = THREE.SRGBColorSpace;
 textura.anisotropy = 8; // Three lo limita a lo que dé la tarjeta: se lee mejor al mirar la pared de lado
 const img = new Image();
 let cargada = false;
 const dibujar = () => {
  c.fillStyle = PAPEL_POSTER;
  c.fillRect(0, 0, LIENZO, LIENZO);
  if (cargada && img.naturalWidth && img.naturalHeight) {
   const lado = FIRMA_HASTA - FIRMA_DESDE, k = Math.min(lado / img.naturalWidth, lado / img.naturalHeight);
   const w = img.naturalWidth * k, h = img.naturalHeight * k;
   c.drawImage(img, FIRMA_DESDE + (lado - w) / 2, FIRMA_DESDE + (lado - h) / 2, w, h);
  }
  c.strokeStyle = tinta;
  c.lineWidth = FILO;
  c.strokeRect(FILO / 2, FILO / 2, LIENZO - FILO, LIENZO - FILO);
  textura.needsUpdate = true;
 };
 img.onload = () => { cargada = true; dibujar(); listo(); };
 img.src = firma;
 dibujar();
 return {
  textura,
  dispose() { img.onload = null; textura.dispose(); },
 };
};

/**
 * El material de la malla de pósters: cada uno coge del atlas la casilla que dice su atributo `casilla`. El que no tiene coge un
 * solo punto, entre el filo y la firma de la primera: papel liso.
 */
export function materialPoster(map: THREE.Texture | null): THREE.MeshToonMaterial {
 const m = new THREE.MeshToonMaterial({ map, gradientMap: dosTonos() });
 m.color = TONO_PAPEL;
 const n = POR_FILA.toFixed(1), papel = ((FILO + FIRMA_DESDE) / 2 * A_ESCALA / LADO_ATLAS).toFixed(6);
 m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader
   .replace('#include <common>', '#include <common>\nattribute float casilla;')
   .replace('#include <uv_vertex>', `#include <uv_vertex>
    vMapUv = casilla < 0.0 ? vec2(${papel}, 1.0 - ${papel}) : (vec2(mod(casilla, ${n}), ${n} - 1.0 - floor(casilla / ${n})) + uv) / ${n};`);
 };
 return m;
}

/** Cambia en un atributo por instancia solo lo que no sea igual, y a la tarjeta solo sube ese tramo. */
function escribir(a: THREE.InstancedBufferAttribute, valores: ArrayLike<number>): void {
 let desde = 0, hasta = valores.length;
 while (desde < hasta && a.array[desde] === valores[desde]) desde++;
 while (hasta > desde && a.array[hasta - 1] === valores[hasta - 1]) hasta--;
 if (desde === hasta) return;
 const n = a.itemSize;
 desde = Math.floor(desde / n) * n; hasta = Math.ceil(hasta / n) * n;
 for (let i = desde; i < hasta; i++) a.array[i] = valores[i];
 a.addUpdateRange(desde, hasta - desde);
 a.needsUpdate = true;
}

/** Cuántas veces el mediano, que es lo que miden las mallas. */
const escalaDe = (p: ConTam) => ladoPoster(p) / LADO;

/**
 * Para cada póster, su capa: 0 si no tapa a ninguno anterior del mismo tramo; si no, una más que el más alto de los que tapa.
 * `alto`: la altura real de su centro (en cuesta, dos pósters con la misma `y` no están a la misma altura).
 * Así el más reciente queda siempre por encima, sin parpadeo. Como mucho CAPAS_MAX.
 */
export function capas(lista: Poster[], alto: (p: Poster) => number = p => p.y): Map<string, number> {
 const r = new Map<string, number>(), porPared = new Map<string, { p: Poster; alto: number }[]>();
 for (const p of lista) {
  const clave = `${p.edificio}|${p.tramo}`, suyo = { p, alto: alto(p) };
  let anteriores = porPared.get(clave), capa = 0;
  if (!anteriores) porPared.set(clave, anteriores = []);
  for (const q of anteriores) {
   const alcance = alcanceSolape(ladoPoster(p), ladoPoster(q.p));
   if (Math.abs(q.p.s - p.s) < alcance && Math.abs(q.alto - suyo.alto) < alcance) capa = Math.max(capa, (r.get(q.p.id) ?? 0) + 1);
  }
  r.set(p.id, Math.min(CAPAS_MAX, capa));
  anteriores.push(suyo);
 }
 return r;
}

/** Un póster en su pared: dónde está y su matriz en la malla. */
type Puesto = { id: string; firma: string; centro: Punto; matriz: THREE.Matrix4 };
type Animacion = {
 p: Poster; imagen: string; inicio: number; ms: number; espera: boolean; fase: Fase;
 grupo: THREE.Group; papel: THREE.Mesh; geometria: THREE.PlaneGeometry; uv: THREE.BufferAttribute; material: THREE.MeshToonMaterial;
 rollo: THREE.Mesh; brillo: THREE.Mesh; cola: THREE.Mesh[]; brocha: THREE.Group;
};
type Piezas = {
 plano: THREE.PlaneGeometry; franja: THREE.PlaneGeometry; rollo: THREE.CylinderGeometry; cabeza: THREE.BoxGeometry; mango: THREE.CylinderGeometry;
 cola: THREE.MeshBasicMaterial; brillo: THREE.MeshBasicMaterial; papel: THREE.MeshToonMaterial; blanco: THREE.MeshToonMaterial; tinta: THREE.MeshBasicMaterial;
};

export class Posteres {
 private porId: Map<string, Edificio>;
 private lista: Poster[] = [];
 private firmas: Record<string, string> = {};
 /** Los que se ven, en el orden de la lista: a igual profundidad gana el último, que es el de encima. */
 private puestos: Puesto[] = [];
 private malla: THREE.InstancedMesh | null = null;
 private material: THREE.MeshToonMaterial | null = null;
 private casillas: Casillas;
 private repartidoEn: Punto | null = null;
 /** Las de la vista previa y la animación, más finas que las del atlas. */
 private hojas = new Map<string, Hoja>();
 private tramos = new Map<string, Tramo | null>();
 private geometria = new THREE.PlaneGeometry(LADO, LADO);
 private montado = false;
 private desde: Punto | null = null;
 private raiz: THREE.Group;
 private tinta: string;
 private fabrica: FabricaHoja;
 private alCambiar: () => void;
 private animado: Animacion | null = null;
 private piezas: Piezas | null = null;
 private vista: { grupo: THREE.Group; firma: string; imagen: string; materiales: THREE.Material[]; marco: THREE.PlaneGeometry } | null = null;
 /** La firma de la última vista previa: su hoja se guarda aunque se quite. */
 private ultima: string | null = null;
 private terreno: Terreno;

 constructor(raiz: THREE.Group, edificios: Edificio[], tinta: string, fabrica: FabricaHoja, fabricaAtlas: FabricaAtlas, alCambiar: () => void, terreno: Terreno = LLANO) {
  this.terreno = terreno;
  this.raiz = raiz; this.tinta = tinta; this.fabrica = fabrica; this.alCambiar = alCambiar;
  this.porId = new Map(edificios.map(e => [e.id, e]));
  this.casillas = new Casillas([LADO_ATLAS], CASILLA, papelDe(tinta), fabricaAtlas, alCambiar);
 }

 private tramo(p: Poster): Tramo | null {
  const clave = `${p.edificio}|${p.tramo}`;
  let t = this.tramos.get(clave);
  if (t === undefined) this.tramos.set(clave, t = tramoDe(this.porId, p.edificio, p.tramo, this.terreno));
  return t;
 }
 private alto = (p: Poster): number => { const t = this.tramo(p); return t ? pieDe(t, p.s) + p.y : p.y; };

 /** Los pósters que tiene que haber (por id); los que no caben en su pared no se muestran. */
 poner(lista: Poster[], firmas: Record<string, string>): void {
  this.lista = lista.slice();
  this.firmas = { ...firmas };
  const a = this.animado;
  // El que se está pegando sigue aparte (sin duplicarlo); si ya no está en la lista, se quita.
  if (a && !this.lista.some(p => p.id === a.p.id)) this.quitarAnimacion();
  else if (a) this.firmas[a.p.firma] ??= a.imagen;
  if (this.montado) this.reconstruir();
  this.alCambiar();
 }

 /** Pega un póster nuevo; con `animar`, se ve cómo se pega (con `espera`, al llamar a `empezar`). El anterior, si aún se estaba secando, queda pegado y seco. */
 pegar(p: Poster, imagen: string, animar: boolean, espera = false): void {
  if (this.animado) this.terminar();
  this.firmas = { ...this.firmas, [p.firma]: imagen };
  if (!this.lista.some(q => q.id === p.id)) this.lista = [...this.lista, p];
  const t = this.tramo(p);
  if (animar && this.montado && this.desde && t) {
   this.animado = this.crearAnimacion(p, imagen, t);
   this.animado.espera = espera;
   this.animado.grupo.visible = !espera;
  }
  if (this.montado) this.reconstruir();
  this.alCambiar();
 }

 /** Dónde quedaría el póster, antes de pegarlo (no se puede tocar ni se guarda); null lo quita. */
 previa(v: { sitio: Sitio; firma: string; imagen: string } | null): void {
  this.quitarPrevia();
  if (v) {
   const antes = this.ultima;
   this.ultima = v.firma;
   if (antes !== null && antes !== v.firma && antes !== this.animado?.p.firma) this.soltarHoja(antes);
   const grupo = new THREE.Group(), k = escalaDe(v.sitio), lado = ladoPoster(v.sitio) + 2 * PREVIA.marco, marco = new THREE.PlaneGeometry(lado, lado);
   const { centro, normal } = enMundo(v.sitio.tramo, v.sitio.s, v.sitio.y, SEPARACION + CAPA * (CAPAS_MAX + 1));
   grupo.name = 'previa';
   grupo.position.set(...centro);
   grupo.rotation.y = Math.atan2(normal[0], normal[1]);
   const tinta = new THREE.MeshBasicMaterial({ color: this.tinta });
   const papel = new THREE.MeshToonMaterial({ map: this.hoja(v.firma, v.imagen).textura, gradientMap: dosTonos(), color: TONO_PAPEL, transparent: true, opacity: PREVIA.opacidad });
   const hoja = new THREE.Mesh(this.geometria, papel);
   hoja.position.z = 0.004;
   hoja.scale.set(k, k, 1);
   grupo.add(new THREE.Mesh(marco, tinta), hoja);
   this.vista = { grupo, firma: v.firma, imagen: v.imagen, materiales: [tinta, papel], marco };
   this.raiz.add(grupo);
   if (this.montado && this.casillas.de(v.firma) === undefined) this.repartir(); // para que al pegarlo ya esté cargada
  }
  this.alCambiar();
 }

 private quitarPrevia() {
  const v = this.vista;
  if (!v) return;
  this.raiz.remove(v.grupo);
  v.marco.dispose();
  for (const m of v.materiales) m.dispose();
  this.vista = null;
 }

 /** Quien lo pega ya está en su sitio: empieza la animación que esperaba. */
 empezar(): void {
  if (!this.animado?.espera) return;
  this.animado.espera = false;
  this.animado.grupo.visible = true;
  this.alCambiar();
 }

 /** Dónde va la mano derecha: en el mango de la brocha o en el rollo del papel; null si no se está pegando. */
 get mano(): [number, number, number] | null {
  const a = this.animado;
  if (!a || a.espera || !a.fase.bloquea) return null;
  // Al cambiar la brocha por el papel (o al revés) no se adelanta: soltaría antes de tiempo.
  const luego = fase(a.ms + ADELANTO_MS), f = !luego.brocha === !a.fase.brocha ? luego : a.fase, { inclinacion, fuera } = BROCHA;
  const agarre = BROCHA.agarre, k = a.grupo.scale.y; // el grupo va a escala, pero la brocha mide siempre lo mismo
  const p = f.brocha ? new THREE.Vector3(f.brocha[0] * LADO, f.brocha[1] * LADO - (agarre * Math.cos(inclinacion)) / k, fuera - agarre * Math.sin(inclinacion))
   : new THREE.Vector3(LADO / 5, LADO / 2 - LADO * f.papel, SEPARACION + 2 * RADIO_ROLLO);
  return a.grupo.localToWorld(p).toArray();
 }

 /** Avanza la animación (el inicio es el primer `ahora`). Devuelve true mientras quede animación. */
 animar(ahora: number): boolean {
  const a = this.animado;
  if (!a || a.espera) return false;
  if (a.inicio < 0) a.inicio = ahora;
  a.ms = ahora - a.inicio;
  a.fase = fase(a.ms);
  if (a.fase.fin) { this.terminar(); return false; }
  this.aplicarFase(a);
  return true;
 }

 /** Se está pegando (cola, papel, alisado): no se anda ni se pega otro. El brillo que se seca no bloquea. */
 get bloquea(): boolean { return !!this.animado && this.animado.fase.bloquea; }

 /** null: desde el aire, todo oculto. Un punto: se ven si hay alguno a 150 m o menos. */
 ver(desde: Punto | null): void {
  this.desde = desde ? [desde[0], desde[1]] : null;
  if (!desde) this.quitarPrevia();
  if (!desde && this.animado) this.terminar(); // al subir, el póster queda pegado y seco
  const r = this.repartidoEn;
  if (desde && !this.montado) { this.montado = true; this.reconstruir(); }
  else if (desde && (!r || Math.hypot(desde[0] - r[0], desde[1] - r[1]) > REPARTIR)) this.repartir();
  this.aplicarVista();
 }

 /** El póster visible más cercano que corta el rayo. */
 tocado(rayo: THREE.Raycaster): { id: string; distancia: number } | null {
  let mejor: { id: string; distancia: number } | null = null;
  if (this.malla?.visible) {
   // En la última capa puede haber varios a la misma distancia: el de encima es el último.
   const toques = rayo.intersectObject(this.malla, false).filter((x, _, l) => x.distance - l[0].distance < CAPA / 2);
   if (toques.length) mejor = { id: this.puestos[Math.max(...toques.map(x => x.instanceId!))].id, distancia: toques[0].distance };
  }
  const a = this.animado;
  if (a && a.papel.visible) {
   const [x] = rayo.intersectObject(a.papel, false);
   if (x && (!mejor || x.distance < mejor.distancia)) mejor = { id: a.p.id, distancia: x.distance };
  }
  return mejor;
 }

 /** Antes de dibujar: lleva a la tarjeta las firmas nuevas. */
 subir(tarjeta: Tarjeta): void { this.casillas.subir(tarjeta); }

 destruir(): void {
  this.quitarAnimacion();
  this.quitarPrevia();
  this.quitarMalla();
  this.casillas.soltar();
  this.material?.dispose();
  this.material = null;
  for (const h of this.hojas.values()) h.dispose();
  this.hojas.clear();
  this.geometria.dispose();
  if (this.piezas) for (const x of Object.values(this.piezas)) x.dispose();
  this.piezas = null;
 }

 private terminar() {
  this.quitarAnimacion();
  if (this.montado) this.reconstruir();
  this.alCambiar();
 }

 private quitarAnimacion() {
  const a = this.animado;
  if (!a) return;
  this.raiz.remove(a.grupo);
  a.geometria.dispose();
  a.material.dispose();
  this.animado = null;
 }

 private piezasAnimacion(): Piezas {
  return this.piezas ??= {
   plano: new THREE.PlaneGeometry(1, 1),
   franja: new THREE.PlaneGeometry(LADO, 0.1), // girada 45° cabe entera dentro del póster
   rollo: new THREE.CylinderGeometry(RADIO_ROLLO, RADIO_ROLLO, LADO, 12).rotateZ(Math.PI / 2),
   cabeza: new THREE.BoxGeometry(...(BROCHA.cabeza as [number, number, number])),
   mango: new THREE.CylinderGeometry(BROCHA.radioMango, BROCHA.radioMango, BROCHA.mango, 8),
   cola: new THREE.MeshBasicMaterial({ color: COLA, transparent: true, depthWrite: false }),
   brillo: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
   papel: new THREE.MeshToonMaterial({ color: PAPEL_POSTER, gradientMap: dosTonos() }),
   blanco: new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: dosTonos() }),
   tinta: new THREE.MeshBasicMaterial({ color: this.tinta }),
  };
 }

 /** Lo que se dibuja mientras se pega, en el sitio exacto donde quedará el póster (x a lo largo de la pared, z hacia fuera). */
 private crearAnimacion(p: Poster, imagen: string, t: Tramo): Animacion {
  const pz = this.piezasAnimacion();
  const capa = capas(this.lista, this.alto).get(p.id) ?? 0;
  const { centro, normal } = enMundo(t, p.s, p.y, 0);
  const grupo = new THREE.Group();
  grupo.name = 'pegando';
  grupo.position.set(...centro);
  grupo.rotation.y = Math.atan2(normal[0], normal[1]);
  const k = escalaDe(p);
  grupo.scale.set(k, k, 1); // todo crece con el póster, menos la brocha
  // La cola, en la capa de los trazos: se ve en color pero no entra en la pasada de normales (no le salen contornos).
  const cola = [0, 1, 2].map(k => {
   const m = new THREE.Mesh(pz.plano, pz.cola);
   m.position.set(0, ALTO_BANDA * (1 - k), SEPARACION - 0.001);
   m.layers.set(CAPA_TRAZOS);
   grupo.add(m);
   return m;
  });
  // El papel se desenrolla desde su borde de arriba, girado como quedará.
  const pivote = new THREE.Group();
  pivote.position.z = SEPARACION + CAPA * capa;
  pivote.rotation.z = p.giro;
  grupo.add(pivote);
  const geometria = new THREE.PlaneGeometry(LADO, LADO).translate(0, -LADO / 2, 0);
  const material = new THREE.MeshToonMaterial({ map: this.hoja(p.firma, imagen).textura, gradientMap: dosTonos(), color: MOJADO });
  const papel = new THREE.Mesh(geometria, material);
  papel.position.y = LADO / 2;
  papel.receiveShadow = true;
  const rollo = new THREE.Mesh(pz.rollo, pz.papel);
  rollo.position.z = RADIO_ROLLO;
  const brillo = new THREE.Mesh(pz.franja, pz.brillo);
  brillo.position.z = 0.001;
  brillo.rotation.z = Math.PI / 4;
  brillo.layers.set(CAPA_TRAZOS);
  pivote.add(papel, rollo, brillo);
  // La brocha: cabeza de tinta y mango blanco que sale hacia fuera.
  const brocha = new THREE.Group();
  brocha.scale.set(1 / k, 1 / k, 1);
  const cabeza = new THREE.Mesh(pz.cabeza, pz.tinta);
  const inclinado = new THREE.Group();
  inclinado.rotation.x = BROCHA.inclinacion;
  const mango = new THREE.Mesh(pz.mango, pz.blanco);
  mango.position.y = -BROCHA.cabeza[1] / 2 - BROCHA.mango / 2;
  inclinado.add(mango);
  brocha.add(cabeza, inclinado);
  grupo.add(brocha);
  this.raiz.add(grupo);
  const a: Animacion = { p, imagen, inicio: -1, ms: 0, espera: false, fase: fase(0), grupo, papel, geometria, uv: geometria.getAttribute('uv') as THREE.BufferAttribute, material, rollo, brillo, cola, brocha };
  this.aplicarFase(a);
  return a;
 }

 private aplicarFase(a: Animacion) {
  const f = a.fase, pz = this.piezasAnimacion();
  a.cola.forEach((m, k) => {
   const ancho = ANCHO_COLA * f.cola[k];
   m.visible = f.cola[k] > 0 && f.brillo > 0;
   m.scale.set(Math.max(ancho, 1e-4), ALTO_BANDA, 1);
   // Cada banda crece desde su lado de salida: la del medio, de derecha a izquierda.
   m.position.x = k % 2 === 0 ? -ANCHO_COLA / 2 + ancho / 2 : ANCHO_COLA / 2 - ancho / 2;
  });
  pz.cola.opacity = 0.55 * f.brillo;
  a.papel.visible = f.papel > 0;
  a.papel.scale.y = Math.max(f.papel, 1e-4);
  // Se ve la parte de arriba de la imagen: el borde de abajo de lo desenrollado muestra v = 1 − papel.
  a.uv.setY(2, 1 - f.papel); a.uv.setY(3, 1 - f.papel); a.uv.needsUpdate = true;
  a.rollo.visible = f.papel > 0 && f.papel < 1;
  a.rollo.position.y = LADO / 2 - LADO * f.papel;
  a.material.color.lerpColors(MOJADO, SECO, 1 - f.brillo);
  a.brillo.visible = f.papel >= 1 && f.brillo > 0;
  pz.brillo.opacity = 0.5 * f.brillo;
  a.brocha.visible = !!f.brocha;
  if (f.brocha) a.brocha.position.set(f.brocha[0] * LADO, f.brocha[1] * LADO, BROCHA.fuera);
  a.grupo.updateMatrixWorld(true); // para tocarlo antes de que se dibuje
 }

 private soltarHoja(firma: string) {
  this.hojas.get(firma)?.dispose();
  this.hojas.delete(firma);
 }

 private hoja(firma: string, imagen: string): Hoja {
  let h = this.hojas.get(firma);
  if (!h) this.hojas.set(firma, h = this.fabrica(imagen, this.tinta, this.alCambiar));
  return h;
 }

 private quitarMalla() {
  if (!this.malla) return;
  this.raiz.remove(this.malla);
  this.malla.geometry.dispose();
  this.malla.dispose();
  this.malla = null;
 }

 /** Pone la malla al día con la lista (cambia poco: al pegar, despegar o cargar). Los que siguen en su sitio no se tocan. */
 private reconstruir() {
  const capa = capas(this.lista, this.alto);
  const giro = new THREE.Quaternion(), girarZ = new THREE.Quaternion(), eje = new THREE.Vector3(0, 0, 1), arriba = new THREE.Vector3(0, 1, 0);
  this.puestos = [];
  for (const p of this.lista) {
   if (p.id === this.animado?.p.id) continue; // va aparte hasta que se seque
   const t = this.tramo(p);
   const c = t && colocar(t, p.s, p.y, ladoPoster(p));
   if (!this.firmas[p.firma] || !t || !c || Math.abs(c.s - p.s) > TOLERANCIA || Math.abs(c.y - p.y) > TOLERANCIA) continue;
   const k = escalaDe(p), { centro, normal } = enMundo(t, p.s, p.y, SEPARACION + CAPA * (capa.get(p.id) ?? 0));
   giro.setFromAxisAngle(arriba, Math.atan2(normal[0], normal[1])).multiply(girarZ.setFromAxisAngle(eje, p.giro));
   this.puestos.push({ id: p.id, firma: p.firma, centro: [centro[0], centro[2]], matriz: new THREE.Matrix4().compose(new THREE.Vector3(...centro), giro, new THREE.Vector3(k, k, 1)) });
  }
  const cuantos = this.puestos.length, caben = this.malla?.instanceMatrix.count ?? 0;
  if (!cuantos || cuantos > caben) this.quitarMalla();
  if (cuantos) {
   this.malla ??= this.crearMalla(Math.max(HUECOS, 2 * cuantos));
   const matrices = new Float32Array(cuantos * 16);
   this.puestos.forEach((x, i) => x.matriz.toArray(matrices, i * 16));
   escribir(this.malla.instanceMatrix, matrices);
   this.malla.count = cuantos;
   this.malla.computeBoundingSphere(); // de ella dependen que se dibuje y que se pueda tocar
  }
  this.repartir();
  // Se liberan las hojas que no son ni de la animación ni de la última vista previa: si vuelve, se ve al momento.
  for (const firma of this.hojas.keys()) if (firma !== this.animado?.p.firma && firma !== this.ultima) this.soltarHoja(firma);
  this.aplicarVista();
 }

 private crearMalla(caben: number): THREE.InstancedMesh {
  const geometria = new THREE.PlaneGeometry(LADO, LADO);
  geometria.setAttribute('casilla', new THREE.InstancedBufferAttribute(new Float32Array(caben).fill(SIN_CASILLA), 1));
  const malla = new THREE.InstancedMesh(geometria, this.material ??= materialPoster(null), caben);
  malla.receiveShadow = true;
  malla.castShadow = false;
  malla.matrixAutoUpdate = false;
  malla.name = 'posteres';
  this.raiz.add(malla);
  return malla;
 }

 /** Elige qué firmas llevan casilla: la que se está pegando o a punto, y las de los pósters más cercanos. El resto se queda sin ella. */
 private repartir() {
  const desde = this.desde ?? this.repartidoEn, { casillas, vista } = this;
  if (!desde) return;
  this.repartidoEn = desde;
  if (!this.puestos.length && !this.animado) { casillas.soltar(); return; } // la vista previa sola tiene su hoja: no gasta un atlas
  const lejos = new Map<string, number>();
  for (const { firma, centro } of this.puestos)
   lejos.set(firma, Math.min(lejos.get(firma) ?? Infinity, Math.hypot(centro[0] - desde[0], centro[1] - desde[1]) * (casillas.de(firma) === undefined ? 1 : YA_TIENE)));
  for (const firma of [this.animado?.p.firma, vista?.firma]) if (firma) lejos.set(firma, -1);
  const cercanas = [...lejos].sort((a, b) => a[1] - b[1]).slice(0, casillas.tope).map(([firma]) => firma);
  casillas.repartir(new Set(cercanas), vista ? { ...this.firmas, [vista.firma]: vista.imagen } : this.firmas);
  if (!this.malla) return;
  this.material!.map = casillas.textura;
  escribir(this.malla.geometry.getAttribute('casilla') as THREE.InstancedBufferAttribute, this.puestos.map(x => casillas.de(x.firma) ?? SIN_CASILLA));
 }

 private aplicarVista() {
  const d = this.desde;
  if (this.malla) this.malla.visible = !!d && this.puestos.some(({ centro }) => Math.hypot(centro[0] - d[0], centro[1] - d[1]) <= VISTA);
 }
}
