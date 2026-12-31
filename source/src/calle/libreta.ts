// El cuaderno que lleva en las rodillas quien se sienta a dibujar: un bloc de espiral con su tapa, el taco de hojas y la de encima, que se dobla al
// pasarla. Es el mismo que luego se ve en primera persona. En su sitio, +x es hacia arriba del papel, +z hacia la derecha e +y sale de él.
import * as THREE from 'three';
import { doblarHoja, ESQUINAS, esquina, PAPEL_M } from './bloc.ts';
import { unirColor } from './figuras.ts';
import { CANTO, NEGRO, PAPEL, SOMBRA, TINTA } from './paleta.ts';

const { ancho: W, alto: H } = PAPEL_M, COLUMNAS = 28, FILAS = 10, ANILLAS = 13, TAPA = '#d3122c';

/** Lo que no se mueve: la tapa vuelta por detrás, el taco, las anillas y el rotulador, enganchado en ellas. */
export function formaLibreta(): THREE.BufferGeometry {
 const piezas: [THREE.BufferGeometry, string][] = [[new THREE.BoxGeometry(H + 0.044, 0.008, W + 0.03).translate(0, -0.027, 0.008), TAPA]];
 // El taco: hojas sueltas, cada una un poco corrida, para que se vean los cantos.
 for (let i = 0; i < 6; i++) piezas.push([new THREE.BoxGeometry(H + (i % 2 ? 0.004 : 0), 0.003, W + (i % 2 ? 0 : 0.004)).translate(i % 3 ? -0.0015 : 0.001, -0.021 + i * 0.0036, i % 2 ? 0.003 : 0), i % 2 ? SOMBRA : PAPEL]);
 for (let i = 0; i < ANILLAS; i++) piezas.push([new THREE.TorusGeometry(0.0165, 0.0026, 5, 14).rotateY(Math.PI / 2).translate((i / (ANILLAS - 1) - 0.5) * (H - 0.04), -0.009, -W / 2), NEGRO]);
 piezas.push([new THREE.CylinderGeometry(0.0085, 0.0085, 0.13, 10).rotateZ(Math.PI / 2).translate(0.03, 0.004, -W / 2 - 0.027), NEGRO]);
 piezas.push([new THREE.CylinderGeometry(0.0095, 0.0095, 0.045, 10).rotateZ(Math.PI / 2).translate(0.115, 0.004, -W / 2 - 0.027), '#f96358']);
 return unirColor(piezas);
}

const PX_M = 1024 / PAPEL_M.dibujo[0], LIENZO = [Math.round(W * PX_M), Math.round(H * PX_M)] as const;
/** Lo que va impreso en cada hoja. `antes` y `despues`: si hay otra a cada lado. */
export type Impreso = { nombre: string; antes: boolean; despues: boolean };

/** Una hoja: las dos caras, para que al darle la vuelta el dorso también salga en los contornos. */
class Hoja {
 readonly malla: THREE.Mesh;
 readonly lienzo: HTMLCanvasElement;
 private textura: THREE.CanvasTexture;
 constructor() {
  this.lienzo = document.createElement('canvas');
  [this.lienzo.width, this.lienzo.height] = LIENZO;
  this.textura = new THREE.CanvasTexture(this.lienzo);
  this.textura.colorSpace = THREE.SRGBColorSpace; this.textura.anisotropy = 4;
  const g = new THREE.BufferGeometry(), uv: number[] = [], cara: number[] = [], dorso: number[] = [], ancho = COLUMNAS + 1;
  for (let f = 0; f <= FILAS; f++) for (let c = 0; c <= COLUMNAS; c++) uv.push(c / COLUMNAS, f / FILAS);
  for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLUMNAS; c++) { const p = f * ancho + c, q = p + ancho; cara.push(p, p + 1, q, p + 1, q + 1, q); }
  // El dorso lleva sus propios vértices: comparte sitio, pero mira al otro lado.
  const n = ancho * (FILAS + 1);
  for (let i = 0; i < cara.length; i += 3) dorso.push(cara[i] + n, cara[i + 2] + n, cara[i + 1] + n);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([...uv, ...uv], 2));
  g.setIndex([...cara, ...dorso]);
  g.addGroup(0, cara.length, 0); g.addGroup(cara.length, dorso.length, 1);
  this.malla = new THREE.Mesh(g, [new THREE.MeshBasicMaterial({ map: this.textura }), new THREE.MeshBasicMaterial({ color: SOMBRA })]);
  this.malla.frustumCulled = false;
 }
 /** `puntos`: como los da doblarHoja. */
 poner(puntos: Float32Array): void {
  const p = this.malla.geometry.getAttribute('position') as THREE.BufferAttribute, n = puntos.length / 3;
  for (let i = 0; i < n; i++) for (const k of [i, i + n]) p.setXYZ(k, puntos[i * 3 + 2], puntos[i * 3 + 1], puntos[i * 3]);
  p.needsUpdate = true;
  this.malla.geometry.computeVertexNormals();
 }
 imprimir(dibujo: HTMLCanvasElement | null, x: Impreso): void {
  const c = this.lienzo.getContext('2d')!, [w, h] = LIENZO, [[d, a]] = ESQUINAS.dibujo, x0 = (d + W / 2) * PX_M, y0 = (H / 2 - a) * PX_M, dw = 1024, dh = 768;
  c.fillStyle = PAPEL; c.fillRect(0, 0, w, h);
  // La franja de la espiral, y los agujeros.
  c.fillStyle = SOMBRA; c.fillRect(0, 0, 0.026 * PX_M, h);
  c.fillStyle = CANTO;
  for (let i = 0; i < ANILLAS; i++) { c.beginPath(); c.arc(0.013 * PX_M, h / 2 + (i / (ANILLAS - 1) - 0.5) * (H - 0.04) * PX_M, 9, 0, 7); c.fill(); }
  c.strokeStyle = CANTO; c.lineWidth = 3; c.setLineDash([4, 14]); c.strokeRect(x0 - 6, y0 - 6, dw + 12, dh + 12); c.setLineDash([]);
  if (dibujo) c.drawImage(dibujo, x0, y0, dw, dh);
  c.fillStyle = TINTA; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 30px ui-monospace,SFMono-Regular,Consolas,monospace';
  const pie = (y0 + dh + h) / 2 + 3;
  c.fillText(x.nombre.toUpperCase(), x0 + dw / 2, pie);
  c.font = '800 84px ui-monospace,SFMono-Regular,Consolas,monospace';
  if (x.antes) c.fillText('‹', x0 + 30, pie - 10);
  if (x.despues) { // el pico, levantado: su sombra y la flecha
   const s = 0.065 * PX_M;
   c.fillStyle = SOMBRA; c.beginPath(); c.moveTo(w, h - s); c.lineTo(w, h); c.lineTo(w - s, h); c.fill();
   c.fillStyle = TINTA; c.fillText('›', w - 50, h - 62);
  }
  this.textura.needsUpdate = true;
 }
 copiar(o: Hoja): void { this.lienzo.getContext('2d')!.drawImage(o.lienzo, 0, 0); this.textura.needsUpdate = true; }
 destruir(): void { this.textura.dispose(); this.malla.geometry.dispose(); for (const m of this.malla.material as THREE.Material[]) m.dispose(); }
}

const plana = (pico: boolean): Float32Array => { const p = doblarHoja(0, COLUMNAS, FILAS); if (pico) for (let i = 0; i < p.length; i += 3) p[i + 1] = esquina(p[i], p[i + 2]); return p; };

/** El bloc entero. `malla` es lo que lleva en las rodillas. */
export class Bloc {
 readonly malla: THREE.Mesh;
 private encima = new Hoja();
 private vuela = new Hoja();
 private pasa: { t: number; dir: 1 | -1; fin: () => void } | null = null;
 constructor(material: THREE.Material) {
  this.malla = new THREE.Mesh(formaLibreta(), material);
  this.malla.name = 'libreta'; this.malla.castShadow = true; this.malla.visible = false;
  this.vuela.malla.visible = false;
  this.malla.add(this.encima.malla, this.vuela.malla);
  this.encima.imprimir(null, { nombre: '', antes: false, despues: true }); this.encima.poner(plana(true));
 }
 get pasando(): boolean { return !!this.pasa; }
 /** Enseña `dibujo`. `dir`: 1, pasando a la siguiente; -1, volviendo a la anterior; 0, sin pasar hoja. */
 ensenar(dibujo: HTMLCanvasElement, x: Impreso, dir: 0 | 1 | -1): void {
  this.acabar();
  const poner = () => { this.encima.imprimir(dibujo, x); this.encima.poner(plana(x.despues)); };
  if (!dir) { poner(); return; }
  // Al ir hacia delante se va la que había; al volver, la que llega cae encima.
  if (dir > 0) { this.vuela.copiar(this.encima); poner(); } else this.vuela.imprimir(dibujo, x);
  this.vuela.poner(doblarHoja(dir > 0 ? 0 : 1, COLUMNAS, FILAS));
  this.vuela.malla.visible = true;
  this.pasa = { t: 0, dir, fin: dir > 0 ? () => {} : poner };
 }
 /** `s`: lo que tarda una hoja (s). Devuelve si aún se está pasando. */
 avanzar(dt: number, s: number): boolean {
  const p = this.pasa;
  if (!p) return false;
  p.t = Math.min(1, p.t + dt / s);
  if (p.t >= 1) { this.acabar(); return false; }
  this.vuela.poner(doblarHoja(p.dir > 0 ? p.t : 1 - p.t, COLUMNAS, FILAS));
  return true;
 }
 private acabar(): void { const p = this.pasa; this.pasa = null; this.vuela.malla.visible = false; p?.fin(); }
 destruir(): void { this.encima.destruir(); this.vuela.destruir(); this.malla.geometry.dispose(); }
}
