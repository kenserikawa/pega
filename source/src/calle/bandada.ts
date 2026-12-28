// Las palomas en pantalla: una sola malla para todas. Cada paloma son cinco copias de una misma pieza (un huso de 16 triángulos): cuerpo,
// cabeza, dos alas y cola, colocadas aquí en cada fotograma. Así la pasada de contornos las ve moverse, cosa que no pasaría si las
// moviera el sombreador.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.ts';
import { dosTonos } from './estilo.ts';
import { BLANCO, CANTO, CIELO, TINTA } from './paleta.ts';
import type { Paloma } from './palomas.ts';

/** Cuerpo, cabeza, ala izquierda, ala derecha y cola, en ese orden. */
export const PIEZAS_POR_PALOMA = 5;
const COLORES = [CANTO, CIELO, BLANCO, BLANCO, TINTA];

/** La pieza: dos puntas (en z = ±1) y, entre ellas, un tramo recto de sección cuadrada, de −`tramo` a `tramo` y de radio `radio`. De lado no es un rombo, que parecería una cometa. */
const HUSO = { tramo: 0.4, radio: 0.75 };

function huso(): THREE.BufferGeometry {
 const { tramo: c, radio: r } = HUSO, anillo = [[r, 0], [0, r], [-r, 0], [0, -r]], v: number[] = [];
 const cara = (...puntos: number[][]) => { for (const q of puntos) v.push(q[0], q[1], q[2]); };
 for (let i = 0; i < 4; i++) {
  const [x0, y0] = anillo[i], [x1, y1] = anillo[(i + 1) % 4];
  cara([0, 0, 1], [x0, y0, c], [x1, y1, c]);
  cara([x0, y0, c], [x0, y0, -c], [x1, y1, -c]);
  cara([x0, y0, c], [x1, y1, -c], [x1, y1, c]);
  cara([0, 0, -1], [x1, y1, -c], [x0, y0, -c]);
 }
 const g = new THREE.BufferGeometry(), normales: number[] = [];
 // Las normales, hacia fuera desde el centro: la pieza se sombrea como un bulto redondo, y los contornos no le marcan las aristas.
 for (let i = 0; i < v.length; i += 3) { const l = Math.hypot(v[i], v[i + 1], v[i + 2]); normales.push(v[i] / l, v[i + 1] / l, v[i + 2] / l); }
 g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
 g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
 return g;
}

/**
 * En metros, mirando a +z: dónde va cada pieza (x, a un lado; y, sobre el suelo; z, hacia delante) y sus medios tamaños.
 * `pecho`: cuánto levanta la paloma posada el pecho, en radianes; la cola queda abajo.
 */
const POSADA = {
 pecho: 0.3,
 cuerpo: { en: [0, 0.105, 0], mide: [0.065, 0.06, 0.13] },
 cabeza: { en: [0, 0.19, 0.11], mide: [0.036, 0.04, 0.045] },
 ala: { en: [0.055, 0.115, -0.02], mide: [0.018, 0.042, 0.105] },
 cola: { en: [0, 0.065, -0.165], mide: [0.035, 0.012, 0.07] },
};
const EN_VUELO = {
 cuerpo: { en: [0, 0.16, 0], mide: [0.065, 0.06, 0.13] },
 cabeza: { en: [0, 0.18, 0.15], mide: [0.036, 0.04, 0.045] },
 /** El ala, abierta: sale del hombro (`en`), mide `mide` de media envergadura y bate `bate` radianes arriba y abajo. */
 ala: { en: [0.04, 0.16, 0], mide: [0.17, 0.012, 0.075], bate: 0.8 },
 cola: { en: [0, 0.15, -0.18], mide: [0.05, 0.01, 0.07] },
};
/** Al picar, cuánto baja la cabeza y cuánto se adelanta; al andar, cuánto la mueve adelante y atrás. */
const GESTO = { baja: 0.15, adelanta: 0.06, vaiven: 0.025 };
/** Los últimos segundos del vuelo, en los que la paloma mengua hasta nada: se pierde a lo lejos en vez de desaparecer de golpe. */
const SE_PIERDE = 0.5;

const ARRIBA = new THREE.Vector3(0, 1, 0), DELANTE = new THREE.Vector3(0, 0, 1), LADO = new THREE.Vector3(1, 0, 0);

export class Bandada {
 readonly malla: THREE.InstancedMesh;
 /** Una pieza sola, oculta y sin tamaño, con lo mismo que la malla: para estrenar sus programas antes de bajar a la calle. */
 readonly prueba: THREE.InstancedMesh;
 private readonly m = new THREE.Matrix4();
 private readonly giro = new THREE.Quaternion();
 private readonly alabeo = new THREE.Quaternion();
 private readonly cabeceo = new THREE.Quaternion();
 private readonly q = new THREE.Quaternion();
 private readonly donde = new THREE.Vector3();
 private readonly mide = new THREE.Vector3();
 /** La talla de la paloma que se está colocando: 1, salvo la que se pierde a lo lejos. */
 private talla = 1;

 constructor() {
  const n = AJUSTES.vida.palomas.maximo * PIEZAS_POR_PALOMA, pieza = huso();
  const material = new THREE.MeshToonMaterial({ gradientMap: dosTonos() });
  const malla = (cuantas: number) => {
   const x = new THREE.InstancedMesh(pieza, material, cuantas), color = new THREE.Color();
   for (let i = 0; i < cuantas; i++) x.setColorAt(i, color.set(COLORES[i % PIEZAS_POR_PALOMA]));
   x.count = cuantas;
   x.castShadow = false; // tan pequeñas, su sombra no se vería y costaría otro dibujo
   x.receiveShadow = true;
   x.frustumCulled = false; // se mueven: su caja no vale de un fotograma a otro
   x.visible = false;
   return x;
  };
  this.malla = malla(n);
  this.malla.count = 0;
  this.malla.name = 'palomas';
  this.prueba = malla(1);
  this.prueba.setMatrixAt(0, this.m.makeScale(0, 0, 0));
 }

 /** `alabeo`: girada sobre su eje largo (el ala que bate). `cabeceo`: con la punta de delante levantada. En radianes. */
 private pieza(i: number, p: Paloma, x: number, y: number, z: number, mide: number[], alabeo = 0, cabeceo = 0) {
  // De los ejes de la paloma a los del barrio: +z es hacia donde mira (su rumbo).
  const s = Math.sin(p.rumbo), c = Math.cos(p.rumbo), k = this.talla;
  this.donde.set(p.p[0] + (x * c + z * s) * k, p.y + y * k, p.p[1] + (-x * s + z * c) * k);
  this.q.copy(this.giro);
  if (cabeceo) this.q.multiply(this.cabeceo.setFromAxisAngle(LADO, -cabeceo));
  if (alabeo) this.q.multiply(this.alabeo.setFromAxisAngle(DELANTE, alabeo));
  this.malla.setMatrixAt(i, this.m.compose(this.donde, this.q, this.mide.set(mide[0] * k, mide[1] * k, mide[2] * k)));
 }

 /** Coloca las piezas de cada paloma según lo que hace y por dónde va su gesto (`fase`). */
 poner(palomas: Paloma[]) {
  const cuantas = Math.min(palomas.length, AJUSTES.vida.palomas.maximo);
  for (let k = 0; k < cuantas; k++) {
   const p = palomas[k], i = k * PIEZAS_POR_PALOMA;
   this.giro.setFromAxisAngle(ARRIBA, p.rumbo);
   this.talla = p.estado === 'vuela' ? Math.max(0, Math.min(1, (AJUSTES.vida.palomas.vuelo - p.t) / SE_PIERDE)) : 1;
   if (p.estado === 'vuela') {
    const { cuerpo, cabeza, ala, cola } = EN_VUELO, a = Math.sin(p.fase) * ala.bate, l = ala.mide[0];
    this.pieza(i, p, cuerpo.en[0], cuerpo.en[1], cuerpo.en[2], cuerpo.mide);
    this.pieza(i + 1, p, cabeza.en[0], cabeza.en[1], cabeza.en[2], cabeza.mide);
    this.pieza(i + 2, p, ala.en[0] + l * Math.cos(a), ala.en[1] + l * Math.sin(a), ala.en[2], ala.mide, a);
    this.pieza(i + 3, p, -ala.en[0] - l * Math.cos(a), ala.en[1] + l * Math.sin(a), ala.en[2], ala.mide, -a);
    this.pieza(i + 4, p, cola.en[0], cola.en[1], cola.en[2], cola.mide);
   } else {
    const { cuerpo, cabeza, ala, cola, pecho } = POSADA;
    // Picando, la cabeza baja al suelo y vuelve (la mitad del tiempo, arriba); andando, la lleva adelante y atrás.
    const pica = p.estado === 'pica' ? Math.max(0, Math.sin(p.fase)) ** 2 : 0, anda = p.estado === 'anda' ? Math.sin(p.fase) * GESTO.vaiven : 0;
    this.pieza(i, p, cuerpo.en[0], cuerpo.en[1], cuerpo.en[2], cuerpo.mide, 0, pecho);
    this.pieza(i + 1, p, cabeza.en[0], cabeza.en[1] - GESTO.baja * pica, cabeza.en[2] + GESTO.adelanta * pica + anda, cabeza.mide);
    this.pieza(i + 2, p, ala.en[0], ala.en[1], ala.en[2], ala.mide, 0, pecho);
    this.pieza(i + 3, p, -ala.en[0], ala.en[1], ala.en[2], ala.mide, 0, pecho);
    this.pieza(i + 4, p, cola.en[0], cola.en[1], cola.en[2], cola.mide, 0, pecho);
   }
  }
  this.malla.count = cuantas * PIEZAS_POR_PALOMA;
  this.malla.visible = cuantas > 0;
  if (cuantas) this.malla.instanceMatrix.needsUpdate = true;
 }

 destruir() {
  this.malla.geometry.dispose();
  (this.malla.material as THREE.Material).dispose();
  this.malla.dispose();
  this.prueba.dispose();
 }
}
