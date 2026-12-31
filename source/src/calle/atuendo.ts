// Las skins del muñeco: gorros, cosas en la mochila, cadenas, ropa y alguna tontería. Solo se dibujan: no chocan ni tapan nada del
// juego. Qué hay está en comun/skins.ts; aquí, la forma de cada cosa y de qué hueso cuelga, y los colores de la ropa.
import * as THREE from 'three';
import { type Aspecto, leerAspecto, type Parte, PARTES } from '../comun/aspecto.ts';
import type { Atuendo, Figuras } from './figuras.ts';
import type { Muneco } from './muneco.ts';
import { AMARILLO, BLANCO, CANTO, CIELO, COLORES, CRISTAL, TINTA } from './paleta.ts';

type V3 = [number, number, number];
type Piezas = [THREE.BufferGeometry, string][];
/** Un trozo de una skin: de qué hueso cuelga y sus piezas. */
export type Colgado = { hueso: string; piezas: () => Piezas };
const ROJO = '#d7263d', NARANJA = '#ff7a1a', CARTON = '#c9a26b', GRIS = '#9aa3ad';
// Las skins nuevas, solo con la paleta y los botes.
const [NEGRO, CREMA, , CORAL, , MENTA, AZUL, VERDE] = COLORES;
const esfera = (r: number, p: V3, escala: V3 = [1, 1, 1], hasta = Math.PI) => new THREE.SphereGeometry(r, 14, 9, 0, 2 * Math.PI, 0, hasta).scale(...escala).translate(...p);
const caja = (x: number, y: number, z: number, p: V3) => new THREE.BoxGeometry(x, y, z).translate(...p);
const tubo = (arriba: number, abajo: number, alto: number, p: V3, lados = 16) => new THREE.CylinderGeometry(arriba, abajo, alto, lados).translate(...p);
// Lo nuevo, con pocos lados: vestido del todo, el muñeco no puede pesar mucho más que desnudo.
const bola = (r: number, p: V3, escala: V3 = [1, 1, 1], lados = 8, pisos = 5) => new THREE.SphereGeometry(r, lados, pisos).scale(...escala).translate(...p);
const aro = (arriba: number, abajo: number, alto: number, p: V3, lados = 8) => new THREE.CylinderGeometry(arriba, abajo, alto, lados, 1, true).translate(...p);
const ARRIBA = new THREE.Vector3(0, 1, 0);
/** Un cordón de a a b: un prisma de tres caras. */
function cordon(a: V3, b: V3, r: number): THREE.BufferGeometry {
 const de = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(de), l = d.length();
 return new THREE.CylinderGeometry(r, r, l, 3, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ARRIBA, d.normalize())).translate(a[0] + (b[0] - a[0]) / 2, a[1] + (b[1] - a[1]) / 2, a[2] + (b[2] - a[2]) / 2);
}
/** Lo que cuelga del cuello, desde el hueso del pecho: por la nuca, sobre los hombros y hasta el esternón, donde va el colgante. */
const CUELLO: V3[] = [[-0.062, 0.248, 0], [-0.03, 0.25, 0.062], [0.03, 0.245, 0.06], [0.092, 0.2, 0.045], [0.136, 0.1, 0]];
const collar = (r: number, color: string): Piezas => CUELLO.slice(1).flatMap((b, i): Piezas => {
 const a = CUELLO[i], otro = (p: V3): V3 => [p[0], p[1], -p[2]];
 return [[cordon(a, b, r), color], [cordon(otro(a), otro(b), r), color]];
});
/** Un corazón plano de `m` metros, mirando a +z. Con seis puntas: van muchos. */
function corazon(m: number): THREE.BufferGeometry {
 const f = new THREE.Shape();
 const [primero, ...resto] = [[0, -0.5], [0.5, 0.12], [0.27, 0.5], [0, 0.3], [-0.27, 0.5], [-0.5, 0.12]];
 f.moveTo(primero[0] * m, primero[1] * m);
 for (const [x, y] of resto) f.lineTo(x * m, y * m);
 return new THREE.ShapeGeometry(f);
}

// Desde el hueso de la cabeza (a 1,47 m): el cráneo es una bola de 10 cm con el centro en (0,01, 0,18), y mira a +x.
// Desde el del pecho (a 1,2 m): los hombros quedan a 0,185 de alto y ±0,165 de lado, y la mochila, detrás, de −0,095 a −0,245.
// Y del de un muslo (a 0,9 m y a ±0,09 de lado): a 10 cm por debajo, la pierna tiene unos 7 cm de radio.
const CORAZONES: [number, number][] = [[90, -0.055], [15, -0.13], [-55, -0.055], [-115, -0.13], [150, -0.13]];
const FORMAS: Record<Parte, (Colgado | Colgado[] | null)[]> = {
 gorro: [
  null,
  { hueso: 'cabeza', piezas: () => [[esfera(0.108, [0.004, 0.192, 0], [1, 0.95, 1], Math.PI / 2), ROJO], [tubo(0.075, 0.075, 0.012, [0, 0, 0], 14).scale(1.25, 1, 1).translate(0.108, 0.198, 0), ROJO]] },
  { hueso: 'cabeza', piezas: () => [[esfera(0.112, [0.004, 0.195, 0], [1, 1, 1], Math.PI / 2), CIELO], [tubo(0.115, 0.115, 0.03, [0.004, 0.2, 0]), BLANCO], [esfera(0.03, [0.004, 0.325, 0]), BLANCO]] },
  { hueso: 'cabeza', piezas: () => [[tubo(0.15, 0.15, 0.012, [0.004, 0.262, 0], 20), TINTA], [tubo(0.092, 0.086, 0.2, [0.004, 0.365, 0]), TINTA], [tubo(0.089, 0.089, 0.03, [0.004, 0.285, 0]), ROJO]] },
  { hueso: 'cabeza', piezas: () => [[caja(0.25, 0.016, 0.25, [0.004, 0.268, 0]), NARANJA], [tubo(0.02, 0.1, 0.32, [0.004, 0.436, 0]), NARANJA], [tubo(0.052, 0.072, 0.07, [0.004, 0.42, 0]), BLANCO]] },
  { hueso: 'cabeza', piezas: () => [[caja(0.34, 0.04, 0.34, [0.004, 0.298, 0]), BLANCO], [tubo(0.09, 0.09, 0.006, [0.004, 0.321, 0], 18), ROJO], [caja(0.345, 0.012, 0.345, [0.004, 0.284, 0]), CARTON]] },
  // el pañuelo tapa la boca y la nariz, con el pico por delante y el nudo en la nuca
  { hueso: 'cabeza', piezas: () => [[aro(0.108, 0.102, 0.075, [0, 0, 0], 12).scale(1.12, 1, 1).translate(0.019, 0.128, 0), CORAL], [new THREE.ConeGeometry(0.075, 0.085, 4).rotateX(Math.PI).scale(0.4, 1, 1).translate(0.118, 0.05, 0), CORAL], [caja(0.03, 0.035, 0.05, [-0.108, 0.13, 0]), CORAL]] },
  // el pasamontañas, hasta el cuello; la raja de los ojos es un gajo de la misma bola, un pelo por fuera
  { hueso: 'cabeza', piezas: () => [[bola(0.106, [0.02, 0.165, 0], [1.15, 1.16, 1.02], 12, 8), NEGRO], [aro(0.07, 0.058, 0.07, [0.004, 0.035, 0]), NEGRO], [new THREE.SphereGeometry(0.1075, 6, 2, Math.PI - 0.62, 1.24, 1.25, 0.24).scale(1.15, 1.16, 1.02).translate(0.02, 0.165, 0), BLANCO]] },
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
 // La ropa es color (ROPA, más abajo); aquí, solo lo que le cuelga.
 torso: [
  null,
  // la capucha caída sobre la nuca, sus dos cordones y el bolsillo de canguro
  [{ hueso: 'pecho', piezas: () => [[bola(0.075, [-0.078, 0.262, 0], [0.85, 0.6, 1.3]), NEGRO], ...[-1, 1].map((s): Piezas[number] => [cordon([0.07, 0.215, s * 0.03], [0.118, 0.1, s * 0.035], 0.006), BLANCO])] },
   { hueso: 'lumbar', piezas: () => [[caja(0.014, 0.07, 0.15, [0.1, 0.055, 0]), NEGRO]] }],
  // la cremallera y el cuello subido
  { hueso: 'pecho', piezas: () => [[caja(0.008, 0.17, 0.012, [0.117, 0.03, 0]), BLANCO], [aro(0.06, 0.066, 0.045, [0.004, 0.25, 0]), BLANCO]] },
  // las solapas y dos botones
  { hueso: 'pecho', piezas: () => [...[-1, 1].map((s): Piezas[number] => [new THREE.BoxGeometry(0.012, 0.13, 0.045).rotateX(s * 0.38).translate(0.108, 0.14, s * 0.045), CREMA]), ...[0.03, -0.03].map((y): Piezas[number] => [caja(0.01, 0.018, 0.018, [0.117, y, 0.012]), CREMA])] },
 ],
 piernas: [
  null,
  null,
  null,
  // calzoncillos de tela clara (crema: el blanco es la piel) sembrados de corazones rojos: cinco alrededor de cada muslo, a dos alturas (el ángulo, desde fuera hacia delante)
  [...[-1, 1].map((s): Colgado => ({ hueso: s < 0 ? 'musloI' : 'musloD', piezas: () => CORAZONES.map(([grados, y]): Piezas[number] => { const a = (s < 0 ? 180 - grados : grados) * Math.PI / 180; return [corazon(0.058).rotateY(a).translate(Math.sin(a) * 0.092, y, Math.cos(a) * 0.092), CORAL]; }) })),
   // y uno más detrás, en medio
   { hueso: 'pelvis', piezas: () => [[corazon(0.058).rotateY(-Math.PI / 2).translate(-0.128, 0.03, 0), CORAL]] }],
 ],
 cadena: [
  null,
  { hueso: 'pecho', piezas: () => [...collar(0.005, CORAL), [caja(0.006, 0.06, 0.042, [0.139, 0.068, 0]), BLANCO], [caja(0.008, 0.014, 0.044, [0.14, 0.09, 0]), CIELO]] },
  // eslabones de anilla de lata, y una lata pequeña de colgante
  { hueso: 'pecho', piezas: () => [...collar(0.008, CANTO), [tubo(0.02, 0.02, 0.05, [0.142, 0.072, 0], 8), MENTA], [tubo(0.012, 0.016, 0.014, [0.142, 0.104, 0], 6), CANTO]] },
  { hueso: 'pecho', piezas: () => [...collar(0.012, AMARILLO), [new THREE.CylinderGeometry(0.036, 0.036, 0.012, 10).rotateZ(Math.PI / 2).translate(0.142, 0.07, 0), AMARILLO]] },
 ],
 // Por fuera de la mochila de las latas (figuras.ts): de −0,095 a −0,245 de fondo, de −0,15 a 0,225 de alto y ±0,13 de ancho. Nada entra en ella.
 macuto: [
  null,
  { hueso: 'pecho', piezas: () => [-1, 1].flatMap((s): Piezas => [[caja(0.1, 0.16, 0.04, [-0.17, -0.06, s * 0.151]), CIELO], [caja(0.106, 0.045, 0.046, [-0.17, 0.02, s * 0.154]), CRISTAL]]) },
  { hueso: 'pecho', piezas: () => [[new THREE.CylinderGeometry(0.036, 0.036, 0.27, 8).rotateX(Math.PI / 2).translate(-0.17, 0.262, 0), CIELO], [caja(0.012, 0.09, 0.03, [-0.253, 0.215, 0]), AMARILLO], [caja(0.016, 0.03, 0.045, [-0.255, 0.2, 0]), CRISTAL]] },
 ],
};

/** Los trozos de la cosa `n` de una parte; ninguno si es «nada» o solo es color. */
export function formasDe(parte: Parte, n: number): Colgado[] {
 const f = FORMAS[parte][n];
 return !f ? [] : Array.isArray(f) ? f : [f];
}

// La ropa no añade malla: son colores sobre la de todos (colorDeAtuendo), como la gente de la calle. La piel sigue blanca.
const TORSOS: ({ arriba: string; manga: number; largo?: number } | null)[] = [null, { arriba: NEGRO, manga: 1 }, { arriba: MENTA, manga: 1 }, { arriba: VERDE, manga: 1, largo: 0.9 }];
const PIERNAS: ({ abajo: string; pernera: number } | null)[] = [null, { abajo: AZUL, pernera: 1 }, { abajo: MENTA, pernera: 1 }, { abajo: CREMA, pernera: 0.3 }];
/** Cómo va vestido con ese torso y esas piernas; null si no lleva ropa. */
export function ropaDe(a: Pick<Aspecto, 'torso' | 'piernas'>): Atuendo | null {
 const t = TORSOS[a.torso] ?? null, p = PIERNAS[a.piernas] ?? null;
 if (!t && !p) return null;
 return { piel: BLANCO, zapato: BLANCO, arriba: BLANCO, manga: 0, abajo: BLANCO, pernera: 0, ...t, ...p };
}

/** Lo que lleva puesto un muñeco: lo que cuelga de sus huesos y la ropa, que cambia los colores de su malla. `material`: el de las cosas; si el muñeco se desvanece con lo que lleva, uno solo suyo y transparente. */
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
  const a: Aspecto | null = leerAspecto(texto), ropa = a && ropaDe(a);
  // La ropa: la malla de todos con otros colores, una por cada par de torso y piernas.
  this.muneco.cambiarMalla(ropa ? this.figuras.ropa(`${a!.torso}:${a!.piernas}`, () => ropa) : this.figuras.lisa);
  if (!a) return true;
  for (const parte of PARTES) for (const [i, forma] of formasDe(parte, a[parte]).entries()) {
   const m = new THREE.Mesh(this.figuras.suelta(`atuendo:${parte}:${a[parte]}${i ? `:${i}` : ''}`, forma.piezas), this.material);
   m.name = 'atuendo'; m.castShadow = true;
   if (this.propio) this.muneco.llevar(forma.hueso, m); else this.muneco.hueso(forma.hueso).add(m);
   this.mallas.push(m);
  }
  return true;
 }
}
