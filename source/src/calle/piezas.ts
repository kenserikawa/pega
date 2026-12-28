// Los graffitis en las fachadas: una hoja transparente por pieza, de lo que mida su zona, delante de los trazos de la pared y
// detrás de los pósters. Solo se ven a 150 m o menos de donde se está (o de lo que se mira desde el aire), como los pósters;
// las demás no gastan memoria: cada lienzo son de 3 a 6 MB.
import * as THREE from 'three';
import type { Obra } from './opiniones.ts';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { dosTonos } from './estilo.ts';
import { medidas, type Pieza, type Trazo } from './graffiti.ts';
import { enMundo, type Medidas, SEPARACION, type Sitio, tramoDe } from './pared.ts';
import { rociar, type Spray } from './spray.ts';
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

/** La pintada de ese sitio, para la gente que la mira. */
export function obraDe(sitio: Sitio): Obra {
 const { tramo, s } = sitio, mide = medidas(sitio), { centro, normal } = enMundo(tramo, s, 0, 0);
 return { id: lugar(tramo.edificio, tramo.indice, s, mide), p: [centro[0], centro[2]], normal, ancho: mide.ancho, pie: centro[1] };
}

/** Al revés que aZona: el punto de la pared que está a (x, y) mm del centro de la zona. */
export function deZona(sitio: Sitio, x: number, y: number): THREE.Vector3 {
 const { centro, normal } = enMundo(sitio.tramo, sitio.s, sitio.y, SEPARACION);
 return new THREE.Vector3(centro[0] + (normal[1] * x) / 1000, centro[1] + y / 1000, centro[2] - (normal[0] * x) / 1000);
}

/** Un trozo del lienzo, en píxeles enteros: x0, y0, x1, y1 (con y hacia abajo). */
type Trozo = [number, number, number, number];
const juntar = (a: Trozo, b: Trozo): Trozo => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];

/**
 * Todo lo que puede tocar un trazo al pintarlo, con dos píxeles de más por el suavizado del borde. Con `antes`, el mismo trazo
 * un momento antes: solo donde los dos difieren (al alargarlo, la punta). null si no hay nada.
 */
export function trozoDe(spray: Spray, lienzo: { width: number; height: number }, antes?: Spray): Trozo | null {
 let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; // mm, con y hacia arriba
 const punto = (x: number, y: number, r: number) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
 let l = 0, m = 0; // desde dónde difieren el recorrido y las motas
 if (antes) {
  const a = antes.linea, b = spray.linea;
  while (l < a.length && l < b.length && a[l] === b[l]) l++;
  l = a.length === b.length && l === a.length ? l : Math.max(0, l - (l % 2) - 2); // el tramo que llega al primer punto distinto
  while (m < antes.motas.length && m < spray.motas.length && antes.motas[m].every((v, k) => v === spray.motas[m][k])) m++;
 }
 for (const [q, otro] of [[spray, antes], [antes, spray]] as const) {
  if (!q) continue;
  const radio = Math.max(...q.pasadas.map(p => p.ancho)) / 2;
  for (let i = l; i < q.linea.length; i += 2) punto(q.linea[i], q.linea[i + 1], radio);
  for (let i = m; i < q.motas.length; i++) punto(...q.motas[i]);
  q.chorretones.forEach((c, i) => {
   if (otro?.chorretones[i]?.every((v, k) => v === c[k])) return;
   const [x, y, largo, ancho] = c;
   punto(x, y, ancho); punto(x, y - largo, ancho);
  });
 }
 if (x0 > x1) return null;
 const en = (v: number, max: number) => Math.max(0, Math.min(max, v)), { width: w, height: h } = lienzo;
 return [en(Math.floor(w / 2 + x0 * PX) - 2, w), en(Math.floor(h / 2 - y1 * PX) - 2, h), en(Math.ceil(w / 2 + x1 * PX) + 2, w), en(Math.ceil(h / 2 - y0 * PX) + 2, h)];
}

/** Pinta en `lienzo` un trazo de spray entero de una vez: así el borde flojo no se acumula y se ve igual al pintarlo que al recargar. */
export function pintarTrazo(c: CanvasRenderingContext2D, t: Trazo, lienzo: { width: number; height: number }, spray = rociar(t)): void {
 const px = (x: number) => lienzo.width / 2 + x * PX, py = (y: number) => lienzo.height / 2 - y * PX;
 const { linea, pasadas, motas, chorretones } = spray, punto = linea.length === 2;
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
 /** El trazo en curso tal como está pintado, y lo que ha cambiado en el lienzo desde que se subió a la tarjeta. */
 curso: Spray | null; sucio: Trozo | null;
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

 /** Las pintadas terminadas a `radio` metros o menos de p. */
 cerca(p: Punto, radio: number): Obra[] {
  const r: Obra[] = [];
  for (const s of this.sitios.values()) {
   if (!s) continue;
   const o = obraDe(s);
   if (Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) <= radio) r.push(o);
  }
  return r;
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

 /** Metros desde donde se está; infinito si no se enseña ninguna. */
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
  const h: Hoja = { id, sitio, malla, textura, lienzo, pintados: [], aMedias: false, base: null, curso: null, sucio: null };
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
 private componer(h: Hoja, t: Trazo | null, mas: Trozo | null = null) {
  const c = this.ctx(h.lienzo), spray = t && rociar(t), antes = h.curso;
  h.curso = spray;
  // Solo donde el trazo ha cambiado: lo demás ya está pintado.
  let z = spray ? trozoDe(spray, h.lienzo, antes ?? undefined) : antes && trozoDe(antes, h.lienzo);
  if (mas) z = z ? juntar(z, mas) : mas;
  if (!z || z[2] <= z[0] || z[3] <= z[1]) return;
  const [x, y] = z, w = z[2] - x, a = z[3] - y;
  c.clearRect(x, y, w, a);
  c.drawImage(h.base!, x, y, w, a, x, y, w, a);
  if (t) {
   c.save();
   c.beginPath(); c.rect(x, y, w, a); c.clip();
   pintarTrazo(c, t, h.lienzo, spray!);
   c.restore();
  }
  this.ensuciar(h, z);
 }

 private ensuciar(h: Hoja, z: Trozo) {
  h.sucio = h.sucio ? juntar(h.sucio, z) : z;
 }

 private retal: HTMLCanvasElement | null = null;

 /**
  * Sube a la tarjeta lo que ha cambiado de cada hoja que se ve, antes de dibujar. Subir la hoja entera (millón y medio de
  * píxeles) en cada movimiento del dedo costaba más que dibujar la calle. No se usa copyTextureToTexture de Three.js: pregunta
  * su estado a la tarjeta en cada llamada, y eso obliga a esperarla.
  */
 subir(renderer: Pick<THREE.WebGLRenderer, 'getContext' | 'properties' | 'state'>): void {
  for (const h of this.hojas.values()) {
   if (!h.sucio || !h.malla.visible) continue;
   const [x, y, x1, y1] = h.sucio, w = x1 - x, a = y1 - y;
   h.sucio = null;
   if (w <= 0 || a <= 0) continue;
   const { __webglTexture: suya, __version: version } = renderer.properties.get(h.textura) as { __webglTexture?: WebGLTexture; __version?: number };
   if (!suya || version !== h.textura.version) continue; // todavía no está en la tarjeta, o va a subirse entera
   const gl = renderer.getContext() as WebGL2RenderingContext, { state } = renderer, l = this.retal ??= this.crearLienzo();
   Object.assign(l, { width: w, height: a }); // cambiar el tamaño lo borra
   this.ctx(l).drawImage(h.lienzo, x, y, w, a, 0, 0, w, a);
   state.bindTexture(gl.TEXTURE_2D, suya);
   state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, h.textura.flipY);
   state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, h.textura.premultiplyAlpha);
   state.pixelStorei(gl.UNPACK_ALIGNMENT, h.textura.unpackAlignment);
   state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
   gl.texSubImage2D(gl.TEXTURE_2D, 0, x, h.lienzo.height - y1, gl.RGBA, gl.UNSIGNED_BYTE, l); // las texturas empiezan por abajo
   gl.generateMipmap(gl.TEXTURE_2D);
   state.unbindTexture();
  }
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
  const entera = !desde; // recién borrada o por estrenar: se sube toda
  let z: Trozo | null = null;
  for (const t of trazos.slice(desde)) {
   const spray = rociar(t), suyo = trozoDe(spray, h.lienzo);
   pintarTrazo(c, t, h.lienzo, spray);
   z = z && suyo ? juntar(z, suyo) : suyo ?? z;
  }
  h.pintados = firmas;
  if (h.base) {
   // Lo nuevo ya está en la base: se copia de ahí al quitar el trazo en curso.
   this.componer(h, null, entera ? [0, 0, h.lienzo.width, h.lienzo.height] : z);
  } else if (z) this.ensuciar(h, z);
  if (entera) h.textura.needsUpdate = true;
 }
}
