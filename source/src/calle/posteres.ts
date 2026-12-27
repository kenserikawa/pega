// Los pósters pegados en las fachadas: una hoja de 60 × 60 cm delante de la pared, con la firma sobre papel crema
// y un filo de la tinta del tema. Se dibuja una InstancedMesh por firma, y solo a pie de calle a 150 m o menos.
import * as THREE from 'three';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import type { Poster } from './guardado.ts';
import { dosTonos } from './estilo.ts';
import { CAPA, colocar, enMundo, LADO, SEPARACION, tramoDe } from './pared.ts';

export type Hoja = { textura: THREE.Texture; ponerTinta(tinta: string): void; dispose(): void };
export type FabricaHoja = (firma: string, tinta: string, listo: () => void) => Hoja;

const VISTA = 150;           // como los objetos y los trazos de la calle
const CAPAS_MAX = 10;
const TOLERANCIA = 0.01;     // un póster que habría que correr más de 1 cm ya no cabe donde estaba
const LIENZO = 512, FIRMA_DESDE = 32, FIRMA_HASTA = 480, FILO = 8;
export const PAPEL_POSTER = '#f4eedf';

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
  ponerTinta(t) { tinta = t; dibujar(); },
  dispose() { img.onload = null; textura.dispose(); },
 };
};

/**
 * Para cada póster, su capa: 0 si no tapa a ninguno anterior del mismo tramo; si no, una más que el más alto de los que tapa.
 * Así el más reciente queda siempre por encima, sin parpadeo. Como mucho CAPAS_MAX.
 */
export function capas(lista: Poster[]): Map<string, number> {
 const r = new Map<string, number>();
 lista.forEach((p, i) => {
  let capa = 0;
  for (let j = 0; j < i; j++) {
   const q = lista[j];
   if (q.edificio === p.edificio && q.tramo === p.tramo && Math.abs(q.s - p.s) < LADO && Math.abs(q.y - p.y) < LADO)
    capa = Math.max(capa, (r.get(q.id) ?? 0) + 1);
  }
  r.set(p.id, Math.min(CAPAS_MAX, capa));
 });
 return r;
}

type Grupo = { malla: THREE.InstancedMesh; ids: string[]; centros: Punto[] };

export class Posteres {
 private porId: Map<string, Edificio>;
 private lista: Poster[] = [];
 private firmas: Record<string, string> = {};
 private hojas = new Map<string, { hoja: Hoja; material: THREE.MeshToonMaterial }>();
 private grupos: Grupo[] = [];
 private geometria = new THREE.PlaneGeometry(LADO, LADO);
 private montado = false;
 private desde: Punto | null = null;
 private raiz: THREE.Group;
 private tinta: string;
 private fabrica: FabricaHoja;
 private alCambiar: () => void;

 constructor(raiz: THREE.Group, edificios: Edificio[], tinta: string, fabrica: FabricaHoja, alCambiar: () => void) {
  this.raiz = raiz; this.tinta = tinta; this.fabrica = fabrica; this.alCambiar = alCambiar;
  this.porId = new Map(edificios.map(e => [e.id, e]));
 }

 /** Los pósters que tiene que haber (por id); los que no caben en su pared no se muestran. */
 poner(lista: Poster[], firmas: Record<string, string>): void {
  this.lista = lista.slice();
  this.firmas = { ...firmas };
  if (this.montado) this.reconstruir();
  this.alCambiar();
 }

 /** null: desde el aire, todo oculto. Un punto: se ve cada malla con algún póster a 150 m o menos. */
 ver(desde: Punto | null): void {
  this.desde = desde ? [desde[0], desde[1]] : null;
  if (desde && !this.montado) { this.montado = true; this.reconstruir(); }
  this.aplicarVista();
 }

 ponerTinta(tinta: string): void {
  this.tinta = tinta;
  for (const { hoja } of this.hojas.values()) hoja.ponerTinta(tinta);
  this.alCambiar();
 }

 /** El póster visible más cercano que corta el rayo. */
 tocado(rayo: THREE.Raycaster): { id: string; distancia: number } | null {
  let mejor: { id: string; distancia: number } | null = null;
  for (const g of this.grupos) {
   if (!g.malla.visible) continue;
   for (const x of rayo.intersectObject(g.malla, false))
    if (x.instanceId !== undefined && (!mejor || x.distance < mejor.distancia)) mejor = { id: g.ids[x.instanceId], distancia: x.distance };
  }
  return mejor;
 }

 destruir(): void {
  this.quitarGrupos();
  for (const { hoja, material } of this.hojas.values()) { hoja.dispose(); material.dispose(); }
  this.hojas.clear();
  this.geometria.dispose();
 }

 private hoja(firma: string, imagen: string) {
  let h = this.hojas.get(firma);
  if (!h) {
   const hoja = this.fabrica(imagen, this.tinta, this.alCambiar);
   h = { hoja, material: new THREE.MeshToonMaterial({ map: hoja.textura, gradientMap: dosTonos() }) };
   this.hojas.set(firma, h);
  }
  return h;
 }

 private quitarGrupos() {
  for (const g of this.grupos) { this.raiz.remove(g.malla); g.malla.dispose(); }
  this.grupos = [];
 }

 /** Rehace las mallas a partir de la lista (cambia poco: al pegar, despegar o cargar). */
 private reconstruir() {
  this.quitarGrupos();
  const capa = capas(this.lista);
  const porFirma = new Map<string, { matrices: THREE.Matrix4[]; ids: string[]; centros: Punto[] }>();
  const giro = new THREE.Quaternion(), girarZ = new THREE.Quaternion(), eje = new THREE.Vector3(0, 0, 1), arriba = new THREE.Vector3(0, 1, 0);
  for (const p of this.lista) {
   const imagen = this.firmas[p.firma];
   const t = tramoDe(this.porId, p.edificio, p.tramo);
   const c = t && colocar(t, p.s, p.y);
   if (!imagen || !t || !c || Math.abs(c.s - p.s) > TOLERANCIA || Math.abs(c.y - p.y) > TOLERANCIA) continue;
   const { centro, normal } = enMundo(t, p.s, p.y, SEPARACION + CAPA * (capa.get(p.id) ?? 0));
   giro.setFromAxisAngle(arriba, Math.atan2(normal[0], normal[1])).multiply(girarZ.setFromAxisAngle(eje, p.giro));
   let f = porFirma.get(p.firma);
   if (!f) { f = { matrices: [], ids: [], centros: [] }; porFirma.set(p.firma, f); }
   f.matrices.push(new THREE.Matrix4().compose(new THREE.Vector3(...centro), giro, new THREE.Vector3(1, 1, 1)));
   f.ids.push(p.id);
   f.centros.push([centro[0], centro[2]]);
  }
  for (const [firma, f] of porFirma) {
   const malla = new THREE.InstancedMesh(this.geometria, this.hoja(firma, this.firmas[firma]).material, f.matrices.length);
   f.matrices.forEach((m, i) => malla.setMatrixAt(i, m));
   malla.instanceMatrix.needsUpdate = true;
   malla.computeBoundingSphere();
   malla.receiveShadow = true;
   malla.castShadow = false;
   malla.matrixAutoUpdate = false;
   malla.name = 'posteres';
   this.raiz.add(malla);
   this.grupos.push({ malla, ids: f.ids, centros: f.centros });
  }
  // Las hojas que ya no usa ningún póster se liberan.
  for (const [firma, h] of this.hojas)
   if (!porFirma.has(firma)) { h.hoja.dispose(); h.material.dispose(); this.hojas.delete(firma); }
  this.aplicarVista();
 }

 private aplicarVista() {
  const d = this.desde;
  for (const g of this.grupos) g.malla.visible = !!d && g.centros.some(c => Math.hypot(c[0] - d[0], c[1] - d[1]) <= VISTA);
 }
}
