// Los graffitis en las fachadas: una hoja transparente por pieza, de lo que mida su zona, delante de los trazos de la pared y
// detrás de los pósters. Solo se ven a pie de calle, a 150 m o menos, como los pósters;
// las demás no gastan memoria: cada lienzo son de 3 a 6 MB.
import * as THREE from 'three';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { dosTonos } from './estilo.ts';
import { medidas, type Pieza, type Trazo } from './graffiti.ts';
import { enMundo, type Medidas, SEPARACION, type Sitio, tramoDe } from './pared.ts';
import { rociar } from './spray.ts';
import { LLANO, type Terreno } from './terreno.ts';
import { CAPA_TRAZOS } from './trazos.ts';

const VISTA = 150;
const SOLTAR = 190;         // más lejos se suelta el lienzo (con margen, para no soltar y preparar en el borde)
const DETRAS = 0.005;       // por detrás de los pósters
const PX = 0.512;           // píxeles por milímetro: 2 m son 1024
const PREPARAR_MS = 4;      // de cada fotograma, lo que se dedica a pintar piezas guardadas
const MOTA = 0.8;           // lo opaco de las salpicaduras

/** El lienzo de una zona, en píxeles. */
const lienzoDe = ({ ancho, alto }: Medidas) => ({ width: Math.round(ancho * 1000 * PX), height: Math.round(alto * 1000 * PX) });

/** Dónde cae en la zona un punto de su pared: mm desde el centro (x a la derecha mirando de frente); null si queda fuera. */
export function aZona(sitio: Sitio, p: THREE.Vector3): [number, number] | null {
 const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, 0);
 const x = (p.x - centro[0]) * normal[1] - (p.z - centro[2]) * normal[0], y = p.y - centro[1], { ancho, alto } = medidas(sitio);
 return Math.abs(x) <= ancho / 2 && Math.abs(y) <= alto / 2 ? [x * 1000, y * 1000] : null;
}

/** Al revés que aZona: el punto de la pared que está a (x, y) mm del centro de la zona. */
export function deZona(sitio: Sitio, x: number, y: number): THREE.Vector3 {
 const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, SEPARACION);
 return new THREE.Vector3(centro[0] + (normal[1] * x) / 1000, centro[1] + y / 1000, centro[2] - (normal[0] * x) / 1000);
}

/** Pinta en `lienzo` un trazo de spray entero de una vez: así el borde flojo no se acumula y se ve igual al pintarlo que al recargar. */
export function pintarTrazo(c: CanvasRenderingContext2D, t: Trazo, lienzo: { width: number; height: number }): void {
 const px = (x: number) => lienzo.width / 2 + x * PX, py = (y: number) => lienzo.height / 2 - y * PX;
 const { linea, pasadas, motas, chorretones } = rociar(t), punto = linea.length === 2;
 c.fillStyle = c.strokeStyle = t.color;
 c.lineCap = c.lineJoin = 'round';
 c.beginPath();
 if (!punto) c.moveTo(px(linea[0]), py(linea[1]));
 for (let i = 2; i < linea.length; i += 2) c.lineTo(px(linea[i]), py(linea[i + 1]));
 for (const { ancho, alfa } of pasadas) {
  c.globalAlpha = alfa;
  if (punto) { c.beginPath(); c.arc(px(linea[0]), py(linea[1]), (ancho * PX) / 2, 0, Math.PI * 2); c.fill(); continue; }
  c.lineWidth = ancho * PX;
  c.stroke();
 }
 c.globalAlpha = MOTA;
 c.beginPath();
 for (const [x, y, r] of motas) {
  const X = px(x), Y = py(y), R = r * PX;
  if (R < 1.4) { c.rect(X - R * 0.9, Y - R * 0.9, R * 1.8, R * 1.8); continue; } // tan pequeñas no se distinguen y cuestan mucho menos
  c.moveTo(X + R, Y); c.arc(X, Y, R, 0, Math.PI * 2);
 }
 c.fill();
 c.globalAlpha = 1;
 for (const [x, y, largo, ancho] of chorretones) {
  const r = (ancho * PX) / 2, X = px(x), Y = py(y), fin = py(y - largo);
  c.beginPath();
  c.moveTo(X - r * 0.7, Y); c.lineTo(X + r * 0.7, Y); c.lineTo(X + r * 0.6, fin); c.lineTo(X - r * 0.6, fin);
  c.moveTo(X + r, fin); c.arc(X, fin, r, 0, Math.PI * 2); // la gota
  c.fill();
 }
}

type Hoja = {
 id: string | null; sitio: Sitio; malla: THREE.Mesh; textura: THREE.CanvasTexture;
 lienzo: HTMLCanvasElement; pintados: string[];
 /** Le faltan trazos por pintar: no se ve hasta que esté entera. */
 aMedias: boolean;
 /** Con un trazo en curso: lo terminado, para volver a pintarlo debajo en cada movimiento. */
 base: HTMLCanvasElement | null;
};

const firmas = new WeakMap<Trazo, string>();
function firma(t: Trazo): string {
 let f = firmas.get(t);
 if (!f) firmas.set(t, f = `${t.color}|${t.grosor}|${t.puntos.join()}`);
 return f;
}
const lugar = (edificio: string, tramo: number, s: number, { ancho, alto }: Medidas) => `${edificio}:${tramo}:${s}:${ancho}x${alto}`;
const lienzoNuevo = () => document.createElement('canvas');

export class Piezas {
 private raiz: THREE.Group;
 private porId: Map<string, Edificio>;
 private alCambiar: () => void;
 private crearLienzo: () => HTMLCanvasElement;
 private lista: Pieza[] = [];
 private hojas = new Map<string, Hoja>();
 private desde: Punto | null = null;
 /** Dónde va cada pieza de la lista, por lugar; null si su pared ya no existe o ahí no cabe. */
 private sitios = new Map<string, Sitio | null>();
 private terreno: Terreno;

 constructor(raiz: THREE.Group, edificios: Edificio[], alCambiar: () => void, lienzo: () => HTMLCanvasElement = lienzoNuevo, terreno: Terreno = LLANO) {
  this.terreno = terreno;
  this.raiz = raiz; this.alCambiar = alCambiar; this.crearLienzo = lienzo;
  this.porId = new Map(edificios.map(e => [e.id, e]));
 }

 /** Las piezas que tiene que haber. Las de una pared que ya no existe, o donde ya no caben, no se muestran. */
 poner(lista: Pieza[]): void {
  this.lista = lista.slice();
  this.actualizar();
  this.alCambiar();
 }

 /** Se ha pintado algo desde la última vez que se miró (lo apaga quien lo mira). */
 pintando = false;

 /** El trazo que se está pintando (sin guardar); null lo quita. */
 enCurso(sitio: Sitio, t: Trazo | null): void {
  if (t) this.pintando = true;
  const k = lugar(sitio.tramo.edificio, sitio.tramo.indice, sitio.s, medidas(sitio));
  let h = this.hojas.get(k);
  if (!t) {
   if (h?.base) { this.componer(h, null); h.base = null; }
   if (h && h.id === null) this.quitar(k, h);
   this.alCambiar();
   return;
  }
  if (!h) {
   const suya = this.enLugar(k);
   h = suya ? this.montar(suya, sitio) : this.crear(null, sitio);
   this.hojas.set(k, h);
  } else if (h.aMedias) this.terminar(h, this.enLugar(k)!);
  if (!h.base) { h.base = this.nuevoLienzo(h.sitio); this.ctx(h.base).drawImage(h.lienzo, 0, 0); }
  this.componer(h, t);
  this.alCambiar();
 }

 private enLugar(k: string): Pieza | undefined { return this.lista.find(p => lugar(p.edificio, p.tramo, p.s, medidas(p)) === k); }

 ver(desde: Punto | null): void {
  this.desde = desde ? [desde[0], desde[1]] : null;
  for (const [k, h] of this.hojas) {
   h.malla.visible = this.seVe(h);
   if (desde && !h.base && this.aDistancia(h.sitio) > SOLTAR) this.quitar(k, h);
  }
 }

 /**
  * Prepara la pieza a la vista más cercana que falte, trazo a trazo y como mucho PREPARAR_MS por fotograma: una muy pintada
  * tarda más que un fotograma entero. Se ve cuando está acabada. Devuelve si queda algo por hacer.
  */
 preparar(): boolean {
  if (!this.desde) return false;
  let mejor: { k: string; p: Pieza; sitio: Sitio; d: number } | null = null, faltan = 0;
  for (const p of this.lista) {
   const k = lugar(p.edificio, p.tramo, p.s, medidas(p)), h = this.hojas.get(k), sitio = h && !h.aMedias ? null : this.sitios.get(k);
   if (!sitio) continue;
   const d = this.aDistancia(sitio);
   if (d > VISTA) continue;
   faltan++;
   if (!mejor || d < mejor.d) mejor = { k, p, sitio, d };
  }
  if (!mejor) return false;
  const t0 = performance.now(), { trazos } = mejor.p;
  let h = this.hojas.get(mejor.k);
  if (!h) { this.hojas.set(mejor.k, h = this.crear(mejor.p.id, mejor.sitio)); h.aMedias = true; h.malla.visible = false; }
  const c = this.ctx(h.lienzo);
  while (h.pintados.length < trazos.length) {
   const t = trazos[h.pintados.length];
   pintarTrazo(c, t, h.lienzo);
   h.pintados.push(firma(t));
   if (h.pintados.length < trazos.length && performance.now() - t0 >= PREPARAR_MS) return true;
  }
  this.terminar(h, mejor.p);
  return faltan > 1;
 }

 /** La pieza visible más cercana que corta el rayo, de frente. */
 tocada(rayo: THREE.Raycaster): { id: string; distancia: number } | null {
  let mejor: { id: string; distancia: number } | null = null;
  for (const h of this.hojas.values()) {
   if (!h.id || !h.malla.visible) continue;
   const n = h.sitio.tramo.normal, normal = new THREE.Vector3(n[0], 0, n[1]);
   if (rayo.ray.direction.dot(normal) >= 0) continue;
   const p = rayo.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, h.malla.position), new THREE.Vector3());
   if (!p || !aZona(h.sitio, p)) continue;
   const distancia = p.distanceTo(rayo.ray.origin);
   if (!mejor || distancia < mejor.distancia) mejor = { id: h.id, distancia };
  }
  return mejor;
 }

 destruir(): void {
  for (const [k, h] of this.hojas) this.quitar(k, h);
 }

 private seVe(h: Hoja): boolean {
  return !h.aMedias && this.aDistancia(h.sitio) <= VISTA;
 }

 /** Metros desde donde se está; infinito desde el aire. */
 private aDistancia({ tramo, s, y }: Sitio): number {
  const d = this.desde;
  if (!d) return Infinity;
  const { centro } = enMundo(tramo, s, y, 0);
  return Math.hypot(centro[0] - d[0], centro[2] - d[1]);
 }

 private montar(p: Pieza, sitio: Sitio): Hoja {
  const h = this.crear(p.id, sitio);
  this.pintar(h, p.trazos);
  return h;
 }

 /** Pinta de una vez lo que le falte y la enseña. */
 private terminar(h: Hoja, p: Pieza) {
  h.aMedias = false;
  this.pintar(h, p.trazos);
  h.textura.needsUpdate = true;
  h.malla.visible = this.seVe(h);
 }

 private ctx(l: HTMLCanvasElement) { return l.getContext('2d')!; }

 private nuevoLienzo(sitio: Sitio): HTMLCanvasElement {
  return Object.assign(this.crearLienzo(), lienzoDe(medidas(sitio)));
 }

 private crear(id: string | null, sitio: Sitio): Hoja {
  const lienzo = this.nuevoLienzo(sitio), { ancho, alto } = medidas(sitio), textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  const material = new THREE.MeshToonMaterial({ map: textura, gradientMap: dosTonos(), transparent: true, depthWrite: false });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), material);
  const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, SEPARACION - DETRAS);
  malla.position.set(...centro);
  malla.rotation.y = Math.atan2(normal[0], normal[1]);
  malla.receiveShadow = true;
  malla.layers.set(CAPA_TRAZOS); // sin contorno de cómic alrededor de la hoja
  malla.name = 'graffiti';
  const h: Hoja = { id, sitio, malla, textura, lienzo, pintados: [], aMedias: false, base: null };
  malla.visible = this.seVe(h);
  this.raiz.add(malla);
  return h;
 }

 private quitar(k: string, h: Hoja) {
  this.raiz.remove(h.malla);
  h.textura.dispose();
  h.malla.geometry.dispose();
  (h.malla.material as THREE.Material).dispose();
  this.hojas.delete(k);
 }

 /** Lo que se ve = lo terminado (`base`) y, encima, el trazo en curso. */
 private componer(h: Hoja, t: Trazo | null) {
  const c = this.ctx(h.lienzo);
  c.clearRect(0, 0, h.lienzo.width, h.lienzo.height);
  c.drawImage(h.base!, 0, 0);
  if (t) pintarTrazo(c, t, h.lienzo);
  h.textura.needsUpdate = true;
 }

 private actualizar() {
  const quedan = new Set<string>();
  for (const p of this.lista) {
   const mide = medidas(p), k = lugar(p.edificio, p.tramo, p.s, mide);
   quedan.add(k);
   if (!this.sitios.has(k)) {
    const t = tramoDe(this.porId, p.edificio, p.tramo, this.terreno);
    this.sitios.set(k, t && p.s >= mide.ancho / 2 && p.s <= t.largo - mide.ancho / 2 ? { tramo: t, s: p.s, y: p.y, ...mide } : null);
   }
   const h = this.hojas.get(k);
   if (!h) continue; // la prepara preparar() cuando toque
   h.id = p.id;
   if (!h.aMedias) this.pintar(h, p.trazos);
   else if (h.pintados.some((f, i) => !p.trazos[i] || f !== firma(p.trazos[i]))) this.quitar(k, h); // ha cambiado a medio preparar: se empieza otra vez
  }
  // La hoja con un trazo en curso y aún sin pieza se queda hasta que se termine o se descarte.
  for (const k of this.sitios.keys()) if (!quedan.has(k)) this.sitios.delete(k);
  for (const [k, h] of this.hojas) if (!quedan.has(k) && !(h.id === null && h.base)) this.quitar(k, h);
 }

 /** Pinta solo los trazos nuevos; si alguno de los anteriores ha cambiado, todos. */
 private pintar(h: Hoja, trazos: Trazo[]) {
  const firmas = trazos.map(firma), c = this.ctx(h.base ?? h.lienzo);
  let desde = h.pintados.length;
  if (desde > firmas.length || h.pintados.some((f, i) => f !== firmas[i])) { c.clearRect(0, 0, h.lienzo.width, h.lienzo.height); desde = 0; }
  if (desde === firmas.length && desde === h.pintados.length) return;
  for (const t of trazos.slice(desde)) pintarTrazo(c, t, h.lienzo);
  h.pintados = firmas;
  if (h.base) this.componer(h, null);
  h.textura.needsUpdate = true;
 }
}
