// Lo que lleva puesto el muñeco de quien ha pagado: gorros, cosas en la mochila y alguna tontería. Solo se dibuja: no choca ni
// tapa nada del juego. Qué hay está en comun/aspecto.ts; aquí, la forma de cada cosa y de qué hueso cuelga.
import * as THREE from 'three';
import { type Aspecto, leerAspecto, type Parte, PARTES } from '../comun/aspecto.ts';
import type { Figuras } from './figuras.ts';
import type { Muneco } from './muneco.ts';
import { AMARILLO, BLANCO, CANTO, CIELO, TINTA } from './paleta.ts';

type V3 = [number, number, number];
type Piezas = [THREE.BufferGeometry, string][];
const ROJO = '#d7263d', NARANJA = '#ff7a1a', CARTON = '#c9a26b', GRIS = '#9aa3ad';
const esfera = (r: number, p: V3, escala: V3 = [1, 1, 1], hasta = Math.PI) => new THREE.SphereGeometry(r, 14, 9, 0, 2 * Math.PI, 0, hasta).scale(...escala).translate(...p);
const caja = (x: number, y: number, z: number, p: V3) => new THREE.BoxGeometry(x, y, z).translate(...p);
const tubo = (arriba: number, abajo: number, alto: number, p: V3, lados = 16) => new THREE.CylinderGeometry(arriba, abajo, alto, lados).translate(...p);

// Desde el hueso de la cabeza (a 1,47 m): el cráneo es una bola de 10 cm con el centro en (0,01, 0,18), y mira a +x.
// Desde el del pecho (a 1,2 m): los hombros quedan a 0,185 de alto y ±0,165 de lado, y la mochila, detrás, de −0,095 a −0,245.
const FORMAS: Record<Parte, ({ hueso: string; piezas: () => Piezas } | null)[]> = {
 gorro: [
  null,
  { hueso: 'cabeza', piezas: () => [[esfera(0.108, [0.004, 0.192, 0], [1, 0.95, 1], Math.PI / 2), ROJO], [tubo(0.075, 0.075, 0.012, [0, 0, 0], 14).scale(1.25, 1, 1).translate(0.108, 0.198, 0), ROJO]] },
  { hueso: 'cabeza', piezas: () => [[esfera(0.112, [0.004, 0.195, 0], [1, 1, 1], Math.PI / 2), CIELO], [tubo(0.115, 0.115, 0.03, [0.004, 0.2, 0]), BLANCO], [esfera(0.03, [0.004, 0.325, 0]), BLANCO]] },
  { hueso: 'cabeza', piezas: () => [[tubo(0.15, 0.15, 0.012, [0.004, 0.262, 0], 20), TINTA], [tubo(0.092, 0.086, 0.2, [0.004, 0.365, 0]), TINTA], [tubo(0.089, 0.089, 0.03, [0.004, 0.285, 0]), ROJO]] },
  { hueso: 'cabeza', piezas: () => [[caja(0.25, 0.016, 0.25, [0.004, 0.268, 0]), NARANJA], [tubo(0.02, 0.1, 0.32, [0.004, 0.436, 0]), NARANJA], [tubo(0.052, 0.072, 0.07, [0.004, 0.42, 0]), BLANCO]] },
  { hueso: 'cabeza', piezas: () => [[caja(0.34, 0.04, 0.34, [0.004, 0.298, 0]), BLANCO], [tubo(0.09, 0.09, 0.006, [0.004, 0.321, 0], 18), ROJO], [caja(0.345, 0.012, 0.345, [0.004, 0.284, 0]), CARTON]] },
 ],
 mochila: [
  null,
  { hueso: 'pecho', piezas: () => [[tubo(0.008, 0.008, 0.72, [-0.2, 0.5, 0.1], 6), TINTA], [caja(0.008, 0.14, 0.24, [-0.2, 0.78, 0.225]), AMARILLO]] },
  { hueso: 'pecho', piezas: () => [-1, 1].map((s): Piezas[number] => [new THREE.BoxGeometry(0.015, 0.44, 0.34).rotateX(s * 0.4).rotateY(s * -0.25).translate(-0.262, 0.14, s * 0.3), CARTON]) },
  { hueso: 'pecho', piezas: () => [[caja(0.012, 0.78, 0.46, [-0.262, -0.22, 0]), ROJO], [caja(0.03, 0.05, 0.34, [-0.05, 0.215, 0]), ROJO]] },
 ],
 extra: [
  null,
  { hueso: 'cabeza', piezas: () => [[caja(0.012, 0.034, 0.165, [0.104, 0.186, 0]), TINTA], ...[-1, 1].map((s): Piezas[number] => [caja(0.1, 0.008, 0.008, [0.055, 0.19, s * 0.084]), TINTA])] },
  { hueso: 'cabeza', piezas: () => [[esfera(0.026, [0.12, 0.148, 0]), ROJO]] },
  { hueso: 'pecho', piezas: () => [[esfera(0.05, [0, 0.255, 0.17], [1.5, 1, 1]), GRIS], [esfera(0.03, [0.075, 0.315, 0.17]), GRIS], [new THREE.ConeGeometry(0.012, 0.04, 8).rotateZ(-Math.PI / 2).translate(0.118, 0.312, 0.17), NARANJA], [caja(0.08, 0.012, 0.05, [-0.1, 0.25, 0.17]), CANTO]] },
 ],
};

/** Lo que lleva puesto un muñeco. `material`: el de las cosas; si el muñeco se desvanece con lo que lleva, uno solo suyo y transparente. */
export class Puesto {
 private muneco: Muneco;
 private figuras: Figuras;
 private material: THREE.Material;
 private propio: boolean;
 private texto = '';
 readonly mallas: THREE.Mesh[] = [];

 /** `propio`: es el del jugador, que se desvanece al acercarse la cámara. */
 constructor(muneco: Muneco, figuras: Figuras, material: THREE.Material, propio: boolean) {
  this.muneco = muneco; this.figuras = figuras; this.material = material; this.propio = propio;
 }

 /** `texto`: como viaja y se guarda; lo que no se entienda, nada. Devuelve si ha cambiado. */
 poner(texto: string): boolean {
  if (texto === this.texto) return false;
  this.texto = texto;
  for (const m of this.mallas.splice(0)) { if (this.propio) this.muneco.soltar(m); else m.removeFromParent(); }
  const a: Aspecto | null = leerAspecto(texto);
  if (!a) return true;
  for (const parte of PARTES) {
   const forma = FORMAS[parte][a[parte]];
   if (!forma) continue;
   const m = new THREE.Mesh(this.figuras.suelta(`atuendo:${parte}:${a[parte]}`, forma.piezas), this.material);
   m.name = 'atuendo'; m.castShadow = true;
   if (this.propio) this.muneco.llevar(forma.hueso, m); else this.muneco.hueso(forma.hueso).add(m);
   this.mallas.push(m);
  }
  return true;
 }
}
