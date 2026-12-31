// El mapa de revisión de la regla de la calle (`?huecos=1`, herramienta de desarrollo): sobre la vista aérea, los patios sin salida en ámbar
// translúcido y los tejados de los que no se vuelve en rojo. Tocar uno lo elige, y con él se decide una excepción (RevisionHuecos.tsx).
import * as THREE from 'three';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { type Excepcion, type Hueco, claveHueco, plantaDe, PREFIJO } from './huecos.ts';
import { AMARILLO, AMBAR, ROJO, TINTA } from './paleta.ts';

/** Algo que se revisa. `clave`: la de su excepción (la del hueco, o el id del edificio). `y`: a qué altura se dibuja. `m`: sus m², o los metros de alto del tejado. */
export type Revisado = { tipo: 'hueco' | 'tejado'; n: number; clave: string; c: Punto; m: number; y: number; deja: boolean };

const ALZA = 0.3;        // m por encima de lo que cubre
const OPACIDAD = 0.85;  // translúcido: debajo se sigue viendo la claraboya; y hacia la cámara (polygonOffset), que de lejos 30 cm no bastan para ganarle al tejado

export class Revision {
 readonly grupo = new THREE.Group();
 readonly cosas: Revisado[] = [];
 private malla: THREE.Mesh;
 /** De qué cosa es cada triángulo. */
 private duenos: number[] = [];

 /** `alto`: la altura del tejado de ese edificio (o de esa tapa), o null si no está en el barrio; `cota`: la del suelo. */
 constructor(huecos: readonly Hueco[], tejados: readonly { e: Edificio; alto: number }[], alto: (id: string) => number | null, cota: (p: Punto) => number) {
  const pos: number[] = [];
  const poner = (planta: Punto[], y: number, dueno: number) => {
   const borde = planta.map(p => new THREE.Vector2(p[0], p[1]));
   for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(borde, [])) {
    // Mirando hacia arriba, vaya como vaya la planta.
    const [u, v] = (planta[b][1] - planta[a][1]) * (planta[c][0] - planta[a][0]) - (planta[b][0] - planta[a][0]) * (planta[c][1] - planta[a][1]) >= 0 ? [b, c] : [c, b];
    for (const k of [a, u, v]) pos.push(planta[k][0], y, planta[k][1]);
    this.duenos.push(dueno);
   }
  };
  huecos.forEach((h, n) => {
   const clave = claveHueco(h), ys = h.tapas.map((_, k) => (alto(`${PREFIJO}${clave}/${k + 1}`) ?? cota(h.c)) + ALZA);
   this.cosas.push({ tipo: 'hueco', n: n + 1, clave, c: h.c, m: h.m2, y: Math.max(...ys), deja: !!h.deja });
   h.tapas.forEach((t, k) => poner(plantaDe(t), ys[k], this.cosas.length - 1));
  });
  tejados.forEach(({ e, alto: metros }, n) => {
   const planta = e.planta.slice(0, -1), y = (alto(e.id) ?? cota(planta[0])) + ALZA;
   this.cosas.push({ tipo: 'tejado', n: n + 1, clave: e.id, c: [planta.reduce((s, p) => s + p[0], 0) / planta.length, planta.reduce((s, p) => s + p[1], 0) / planta.length], m: metros, y, deja: false });
   poner(planta, y, this.cosas.length - 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  this.malla = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: OPACIDAD, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -200 }));
  this.malla.renderOrder = 5;
  this.malla.matrixAutoUpdate = false;
  this.grupo.name = 'revision';
  this.grupo.add(this.malla);
  this.pintar({}, null);
 }

 /** Cada cosa, de su color: ámbar el hueco, rojo el tejado, azul lo que se deja como está y amarillo lo elegido. */
 pintar(marcas: Readonly<Record<string, Excepcion>>, elegida: string | null): void {
  const c = this.malla.geometry.getAttribute('color') as THREE.BufferAttribute, color = new THREE.Color();
  this.duenos.forEach((d, t) => {
   const x = this.cosas[d], marca = marcas[x.clave];
   color.set(x.clave === elegida ? AMARILLO : marca === 'dejar' || (x.deja && marca === undefined) ? TINTA : x.tipo === 'tejado' ? ROJO : AMBAR);
   for (let k = 0; k < 3; k++) c.setXYZ(t * 3 + k, color.r, color.g, color.b);
  });
  c.needsUpdate = true;
 }

 /** Lo que toca ese rayo, si no hay nada de la ciudad delante (`tope`: a cuánto está lo primero que toca de ella). */
 tocado(rayo: THREE.Raycaster, tope = Infinity): Revisado | null {
  const i = rayo.intersectObject(this.malla, false)[0];
  return i && i.faceIndex != null && i.distance <= tope + 2 * ALZA + 1 ? this.cosas[this.duenos[i.faceIndex]] : null;
 }

 dispose(): void { this.malla.geometry.dispose(); (this.malla.material as THREE.Material).dispose(); }
}
