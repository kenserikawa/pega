// La lata de spray que el muñeco lleva en la mano al pintar. Es un grupo aparte del cuerpo: sale de la mochila, se agita dos veces y apunta
// a la pared; al cambiar de boquilla se levanta y cambia el tapón, y al cambiar de color baja y sube otra. Aquí van sus formas, en qué
// momento del gesto está y qué suena; el brazo lo mueve la escena con lo que esto le dice.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.ts';
import { dosTonos } from './estilo.ts';
import { unirColor } from './figuras.ts';
import { CANTO, TINTA } from './paleta.ts';
import type { Sonido } from './sonido.ts';

const { lata: L } = AJUSTES;
export type Fase = 'guardada' | 'saca' | 'agita' | 'lista' | 'guarda';
/**
 * Lo que hace el brazo: `peso` (de 0 a 1), cuánto manda el gesto sobre el apuntar a la pared; `saca`, la mano a la mochila; `agita`, la
 * sacudida (de −1 a 1); `baja`, la lata hacia la cadera (el cambio de color), y `sube`, hacia la cara (el cambio de boquilla).
 */
export type Gesto = { peso: number; saca: number; agita: number; baja: number; sube: number };
const QUIETO: Gesto = { peso: 0, saca: 0, agita: 0, baja: 0, sube: 0 };
const RADIO = 0.033, ALTO = 0.17;
/** Lo ancho del tapón con cada boquilla, de la más fina a la más ancha. */
const tapon = (grosor: number) => { const g = AJUSTES.boquillas.map(b => b.grosor); return 0.78 + 0.44 * Math.max(0, g.indexOf(grosor)) / (g.length - 1); };
const suave = (x: number) => x * x * (3 - 2 * x);

export class Lata {
 readonly grupo = new THREE.Group();
 fase: Fase = 'guardada';
 /** Lo que suena, para quien lo quiera oír. */
 alSonar: ((s: Sonido, n: number) => void) | null = null;
 private t = 0;
 private suelta = 0;          // lo que le queda al gesto para dejar el brazo, de 1 a 0
 private color = '';
 private grosor = 0;
 private cambio: { que: 'color' | 'tapon'; t: number; color: string; grosor: number; hecho: boolean } | null = null;
 private bolitas = 0;
 private pintura = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: dosTonos(), vertexColors: true });
 private tapa: THREE.Mesh;

 /** `cosas`: el material de lo que lleva la gente (colores por vértice), que es el del cuerpo de la lata. */
 constructor(cosas: THREE.Material) {
  this.grupo.name = 'lata';
  this.grupo.visible = false;
  const cil = (r: number, h: number, y: number, r2 = r) => new THREE.CylinderGeometry(r2, r, h, 14).translate(0, y, 0);
  // El bote, con su fondo y su hombro de tinta; la etiqueta y el tapón, del color que se pinta. Echa hacia +z.
  const bote = new THREE.Mesh(unirColor([[cil(RADIO, ALTO, 0), '#ffffff'], [cil(RADIO + 0.001, 0.012, -ALTO / 2 + 0.006), TINTA], [cil(RADIO, 0.018, ALTO / 2 + 0.009, RADIO * 0.62), CANTO]]), cosas);
  const etiqueta = new THREE.Mesh(unirColor([[cil(RADIO + 0.0015, 0.085, -0.012), '#ffffff']]), this.pintura);
  this.tapa = new THREE.Mesh(unirColor([[cil(RADIO * 0.6, 0.034, 0), '#ffffff'], [new THREE.BoxGeometry(0.012, 0.01, 0.014).translate(0, 0.004, RADIO * 0.6), '#555555']]), this.pintura);
  for (const m of [bote, etiqueta, this.tapa]) { m.castShadow = true; this.grupo.add(m); }
 }

 get lista(): boolean { return this.fase === 'lista' && !this.cambio; }
 /** Con la lata en la mano o de camino. */
 get fuera(): boolean { return this.fase !== 'guardada'; }

 private vestir(color: string, grosor: number): void {
  this.color = color; this.grosor = grosor;
  this.pintura.color.set(color);
  const a = tapon(grosor);
  this.tapa.scale.set(a, 1, a);
 }
 private suena(s: Sonido, n = 0): void { this.alSonar?.(s, n); }

 /** Al entrar a pintar: sale de la mochila y se agita. Con `quieto` («reducir movimiento»), ya está en la mano. */
 sacar(color: string, grosor: number, quieto: boolean): void {
  this.vestir(color, grosor);
  this.cambio = null; this.t = 0; this.bolitas = 0; this.suelta = quieto ? 0 : 1;
  this.fase = quieto ? 'lista' : 'saca';
  this.suena('sacar');
 }
 /** Al salir: vuelve a la mochila. */
 guardar(quieto: boolean): void {
  if (this.fase === 'guardada' || this.fase === 'guarda') return;
  this.cambio = null; this.t = 0; this.suelta = quieto ? 0 : 1;
  this.fase = quieto ? 'guardada' : 'guarda';
  this.suena('guardar');
 }
 /** Sin gesto: se acabó de golpe (un atropello, subir al mapa). */
 quitar(): void { this.fase = 'guardada'; this.cambio = null; this.suelta = 0; this.grupo.visible = false; }
 /** Ya se está pintando: lo que quede de sacarla y agitarla se salta. */
 apurar(): void { if (this.fase === 'saca' || this.fase === 'agita') { this.fase = 'lista'; this.t = 0; } }

 /** El color y la boquilla elegidos: si cambian con la lata fuera, se ve (y se oye) el cambio. */
 poner(color: string, grosor: number, quieto: boolean): void {
  const pide = this.cambio ?? this;
  if (!this.fuera || (pide.color === color && pide.grosor === grosor)) return;
  if (quieto || this.fase !== 'lista') { this.vestir(color, grosor); this.cambio = null; if (grosor !== pide.grosor) this.suena('clic'); return; }
  // Otro color es otra lata (con el tapón que toque); la misma con otra boquilla, solo el tapón.
  this.cambio = { que: color !== this.color ? 'color' : 'tapon', t: 0, color, grosor, hecho: false };
  if (this.cambio.que === 'color') this.suena('guardar');
 }

 /** Un fotograma. Devuelve lo que tiene que hacer el brazo. */
 avanzar(dt: number): Gesto {
  if (this.fase === 'guardada') return QUIETO;
  const g: Gesto = { ...QUIETO };
  this.t += dt;
  if (this.fase === 'saca') {
   const u = Math.min(1, this.t / L.saca);
   g.saca = Math.sin(Math.PI * u);
   if (u >= 1) { this.fase = 'agita'; this.t = 0; }
  } else if (this.fase === 'agita') {
   const u = Math.min(1, this.t / L.agita), n = Math.floor(u * 4 + 0.5);
   g.agita = Math.sin(4 * Math.PI * u);
   // La bolita da en cada extremo: dos veces por sacudida.
   if (n > this.bolitas && n <= 4) { this.bolitas = n; this.suena('bolita', n); }
   if (u >= 1) { this.fase = 'lista'; this.t = 0; }
  } else if (this.fase === 'guarda') {
   const u = Math.min(1, this.t / L.guarda);
   g.saca = u < 0.6 ? suave(u / 0.6) : suave((1 - u) / 0.4);
   if (u >= 1) { this.fase = 'guardada'; this.grupo.visible = false; return QUIETO; }
  } else if (this.suelta > 0) this.suelta = Math.max(0, this.suelta - dt / 0.14);
  const c = this.cambio;
  if (c) {
   c.t += dt;
   const u = Math.min(1, c.t / (c.que === 'color' ? L.cambio : L.tapon)), k = Math.sin(Math.PI * u);
   if (c.que === 'color') g.baja = k; else g.sube = k;
   if (u >= 0.5 && !c.hecho) { c.hecho = true; this.vestir(c.color, c.grosor); this.suena(c.que === 'color' ? 'sacar' : 'clic'); }
   // El tapón sale hacia arriba y vuelve a entrar.
   this.tapa.position.y = ALTO / 2 + 0.035 + (c.que === 'tapon' ? 0.05 * k : 0);
   if (u >= 1) this.cambio = null;
  } else this.tapa.position.y = ALTO / 2 + 0.035;
  g.peso = this.fase === 'lista' ? suave(this.suelta) : 1;
  // En la mochila no se ve: aparece cuando la mano llega a ella y desaparece cuando la deja.
  this.grupo.visible = this.fase === 'saca' ? this.t / L.saca >= 0.5 : this.fase === 'guarda' ? this.t / L.guarda < 0.6 : true;
  return g;
 }

 /** La pone en la mano: `mano`, el centro del puño, y `hacia`, adónde echa (x, z), en el mundo. `agita`, la sacudida de este fotograma. */
 colocar(mano: THREE.Vector3, hacia: [number, number], agita: number): void {
  const yaw = Math.atan2(hacia[0], hacia[1]);
  this.grupo.position.copy(mano);
  // De pie en el puño, algo echada hacia la pared; al agitarla cabecea adelante y atrás.
  this.grupo.rotation.set(0.18 + 0.75 * agita, yaw, 0, 'YXZ');
 }

 dispose(): void {
  for (const m of this.grupo.children as THREE.Mesh[]) m.geometry.dispose();
  this.pintura.dispose();
 }
}
