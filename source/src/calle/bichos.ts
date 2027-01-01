// Los gatos y los perros en pantalla: una sola malla para todos, como las palomas (bandada.ts), pero de una pieza redonda. Cada uno son PIEZAS copias,
// colocadas aquí en cada fotograma; la última es la correa, que en los gatos no tiene tamaño.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.ts';
import { dosTonos } from './estilo.ts';
import type { Gato } from './gatos.ts';
import { BLANCO, CANTO, CIELO, CRISTAL, TINTA } from './paleta.ts';
import type { Perro } from './perro.ts';

/** Cuerpo, cabeza, hocico, dos orejas, cuatro patas, cola y correa, en ese orden. */
export const PIEZAS = 11;
type V3 = [number, number, number];
/** Dónde va una pieza (x, a un lado; y, sobre el suelo; z, hacia delante), sus medios tamaños y su giro: `sube`, la punta de delante levantada; `tuerce`, hacia un lado (rad). */
export type Pieza = { en: V3; mide: V3; sube?: number; tuerce?: number };
const NADA: Pieza = { en: [0, 0, 0], mide: [0, 0, 0] };
const PI2 = Math.PI / 2;

/** Una pata: de la cadera en `alto` al suelo; `da`, lo que se adelanta (rad). */
const pata = (x: number, z: number, alto: number, r: number, da: number): Pieza => ({ en: [x, alto / 2 + 0.01, z + Math.sin(da) * alto * 0.5], mide: [r, r, alto * 0.54], sube: PI2 - da });

/** Las piezas de un perro. `k`: lo deprisa que va (de 0 a 1). */
export function piezasPerro({ estado, fase, t, v }: Pick<Perro, 'estado' | 'fase' | 't' | 'v'>): Pieza[] {
 const k = Math.min(1, v / 1.2), da = 0.5 * k, s = Math.sin(fase), huele = estado === 'olfatea', tira = estado === 'tira', cabeza = huele ? 0.2 + 0.02 * Math.sin(t * 9) : 0.6, z = huele ? 0.44 : 0.36, colea = Math.sin(t * (tira ? 16 : 7)) * (huele ? 0.15 : 0.4);
 const baja = huele ? -0.6 : 0;
 return [
  { en: [0, 0.42, 0], mide: [0.14, 0.15, 0.35], sube: huele ? -0.12 : tira ? 0.1 : 0 },
  { en: [0, cabeza, z], mide: [0.105, 0.11, 0.14], sube: baja },
  { en: [0, cabeza - 0.03 + baja * 0.08, z + 0.12], mide: [0.055, 0.055, 0.1], sube: baja },
  { en: [-0.085, cabeza + 0.04, z - 0.03], mide: [0.022, 0.045, 0.085], sube: 1.1 }, { en: [0.085, cabeza + 0.04, z - 0.03], mide: [0.022, 0.045, 0.085], sube: 1.1 },
  pata(-0.08, 0.2, 0.36, 0.042, da * s), pata(0.08, 0.2, 0.36, 0.042, -da * s), pata(-0.08, -0.2, 0.36, 0.046, -da * s), pata(0.08, -0.2, 0.36, 0.046, da * s),
  { en: [Math.sin(colea) * 0.1, 0.55, -0.38], mide: [0.03, 0.03, 0.15], sube: -0.8, tuerce: colea },
  NADA,
 ];
}

/** Las de un gato. */
export function piezasGato({ estado, fase, t, v }: Pick<Gato, 'estado' | 'fase' | 't' | 'v'>): Pieza[] {
 const k = Math.min(1, v / 1), da = 0.55 * k, s = Math.sin(fase);
 if (estado === 'se-sienta') {
  // Sentado: el lomo de pie, las patas de delante juntas y la cola alrededor, con la punta inquieta. Mira a un lado y a otro.
  const mira = 0.05 * Math.sin(t * 0.9), cola = 0.5 + 0.25 * Math.sin(t * 2.2);
  return [
   { en: [0, 0.16, -0.03], mide: [0.085, 0.09, 0.19], sube: 1.05 },
   { en: [mira, 0.34, 0.06], mide: [0.07, 0.066, 0.075] }, { en: [mira * 1.5, 0.325, 0.12], mide: [0.03, 0.025, 0.03] },
   { en: [mira - 0.04, 0.41, 0.055], mide: [0.022, 0.022, 0.05], sube: PI2 }, { en: [mira + 0.04, 0.41, 0.055], mide: [0.022, 0.022, 0.05], sube: PI2 },
   pata(-0.03, 0.08, 0.2, 0.024, 0), pata(0.03, 0.08, 0.2, 0.024, 0),
   { en: [-0.07, 0.05, 0.01], mide: [0.035, 0.05, 0.1] }, { en: [0.07, 0.05, 0.01], mide: [0.035, 0.05, 0.1] },
   { en: [0.13, 0.03, -0.06], mide: [0.022, 0.022, 0.15], tuerce: cola }, NADA,
  ];
 }
 const cola = Math.sin(t * 3) * 0.2, alerta = estado === 'mira' ? 0.03 : 0;
 return [
  { en: [0, 0.22, 0], mide: [0.075, 0.08, 0.22] },
  { en: [0, 0.3 + alerta, 0.21], mide: [0.07, 0.066, 0.075] }, { en: [0, 0.285 + alerta, 0.27], mide: [0.03, 0.025, 0.03] },
  { en: [-0.04, 0.37 + alerta, 0.205], mide: [0.022, 0.022, 0.05], sube: PI2 }, { en: [0.04, 0.37 + alerta, 0.205], mide: [0.022, 0.022, 0.05], sube: PI2 },
  pata(-0.045, 0.13, 0.19, 0.024, da * s), pata(0.045, 0.13, 0.19, 0.024, -da * s), pata(-0.045, -0.13, 0.19, 0.027, -da * s), pata(0.045, -0.13, 0.19, 0.027, da * s),
  { en: [cola * 0.1, 0.36, -0.24], mide: [0.022, 0.022, 0.17], sube: -1.15, tuerce: cola }, NADA,
 ];
}

/** Los colores de cada capa: cuerpo, hocico y orejas. */
const PERROS = [[CANTO, BLANCO, TINTA], ['#e3bd9c', BLANCO, '#b98a68'], [BLANCO, CANTO, CRISTAL]], GATOS = [[CRISTAL, CIELO, CRISTAL], ['#e3bd9c', BLANCO, '#e3bd9c'], [CANTO, BLANCO, TINTA]];
const CORREA = '#d3122c';
const colorDe = (c: string[], i: number) => (i === 2 ? c[1] : i === 3 || i === 4 ? c[2] : i === PIEZAS - 1 ? CORREA : c[0]);

/** La pieza: un bulto de medio lado 1 con las puntas romas, a lo largo de z. Vale para un lomo, una pata o la cola según se estire. */
function bulto(): THREE.BufferGeometry {
 const g = new THREE.SphereGeometry(1, 9, 8).rotateX(PI2), p = g.getAttribute('position');
 for (let i = 0; i < p.count; i++) { const z = p.getZ(i), r = Math.hypot(p.getX(i), p.getY(i)), k = r > 1e-6 ? Math.sqrt(1 - Math.abs(z) ** 3) / r : 0; p.setXY(i, p.getX(i) * k, p.getY(i) * k); }
 g.deleteAttribute('uv');
 return g;
}

const ARRIBA = new THREE.Vector3(0, 1, 0), LADO = new THREE.Vector3(1, 0, 0), DELANTE = new THREE.Vector3(0, 0, 1);

export class Bichos {
 readonly malla: THREE.InstancedMesh;
 private m = new THREE.Matrix4(); private giro = new THREE.Quaternion(); private q = new THREE.Quaternion(); private x = new THREE.Quaternion();
 private donde = new THREE.Vector3(); private mide = new THREE.Vector3(); private dir = new THREE.Vector3(); private color = new THREE.Color();
 private antes = '';

 constructor() {
  this.malla = new THREE.InstancedMesh(bulto(), new THREE.MeshToonMaterial({ gradientMap: dosTonos() }), (AJUSTES.gatos.aLaVez + AJUSTES.perros.maximo) * PIEZAS);
  this.malla.name = 'bichos';
  this.malla.castShadow = false; this.malla.receiveShadow = true;
  this.malla.frustumCulled = false; // se mueven: solo se ponen los que se ven
  for (let i = 0; i < this.malla.count; i++) this.malla.setColorAt(i, this.color.set(BLANCO));
  this.malla.count = 0; this.malla.visible = false;
 }

 /** `mano`: la de quien lleva al perro, de donde sale la correa. */
 poner(gatos: readonly Gato[], perros: readonly { perro: Perro; mano: V3 }[]): void {
  const quienes = [...gatos.slice(0, AJUSTES.gatos.aLaVez).map(g => ({ b: g, mano: null as V3 | null, piezas: piezasGato(g), colores: GATOS[g.id % GATOS.length], clave: `g${g.id % GATOS.length}` })),
   ...perros.slice(0, AJUSTES.perros.maximo).map(({ perro: b, mano }) => ({ b, mano, piezas: piezasPerro(b), colores: PERROS[b.capa], clave: `p${b.capa}` }))];
  const clave = quienes.map(x => x.clave).join();
  if (clave !== this.antes) {
   this.antes = clave;
   quienes.forEach(({ colores }, k) => { for (let i = 0; i < PIEZAS; i++) this.malla.setColorAt(k * PIEZAS + i, this.color.set(colorDe(colores, i))); });
   if (this.malla.instanceColor) this.malla.instanceColor.needsUpdate = true;
  }
  quienes.forEach(({ b, mano, piezas }, k) => {
   const s = Math.sin(b.rumbo), c = Math.cos(b.rumbo);
   this.giro.setFromAxisAngle(ARRIBA, b.rumbo);
   piezas.forEach(({ en: [x, y, z], mide, sube = 0, tuerce = 0 }, i) => {
    this.donde.set(b.p[0] + x * c + z * s, b.y + y, b.p[1] - x * s + z * c);
    this.q.copy(this.giro);
    if (tuerce) this.q.multiply(this.x.setFromAxisAngle(ARRIBA, tuerce));
    if (sube) this.q.multiply(this.x.setFromAxisAngle(LADO, -sube));
    this.malla.setMatrixAt(k * PIEZAS + i, this.m.compose(this.donde, this.q, this.mide.set(...mide)));
   });
   if (!mano) return;
   const [, cabeza] = piezas, cuello: V3 = [b.p[0] + s * (cabeza.en[2] - 0.1), b.y + Math.max(0.4, cabeza.en[1] - 0.1), b.p[1] + c * (cabeza.en[2] - 0.1)];
   this.dir.set(cuello[0] - mano[0], cuello[1] - mano[1], cuello[2] - mano[2]);
   const l = this.dir.length() || 1;
   this.donde.set((cuello[0] + mano[0]) / 2, (cuello[1] + mano[1]) / 2, (cuello[2] + mano[2]) / 2);
   this.malla.setMatrixAt(k * PIEZAS + PIEZAS - 1, this.m.compose(this.donde, this.q.setFromUnitVectors(DELANTE, this.dir.divideScalar(l)), this.mide.set(0.012, 0.012, l / 2)));
  });
  this.malla.count = quienes.length * PIEZAS;
  this.malla.visible = quienes.length > 0;
  if (quienes.length) this.malla.instanceMatrix.needsUpdate = true;
 }

 dispose(): void { this.malla.geometry.dispose(); (this.malla.material as THREE.Material).dispose(); this.malla.dispose(); }
}
