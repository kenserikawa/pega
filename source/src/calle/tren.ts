// Los trenes de Noviciado dibujados: cada uno, el cuerpo y dos juegos de hojas que corren hacia los lados. Cómo se mueven, en trenes.ts.
import * as THREE from 'three';
import { Caras } from './estacion.ts';
import { BLANCO, CALZADA, CRISTAL, NEGRO, PEATONAL, SOMBRA, TINTA } from './paleta.ts';
import { centroDe, COCHES, rumboDe, TREN, type Trenes } from './trenes.ts';

type V = [number, number, number];
const AZUL = '#1a3fd6', ROJO = '#d3122c', LUZ = '#fff6d0';
const { medio: M, alto: H, coche: C, puerta: P } = TREN, ALERO = 1.95, HOMBRO = 0.9, FALDON = -0.75, GRUESO = 0.12;
const DINTEL = 1.9, VENTANA = [0.85, 1.65] as const, RAYA = [0.5, 0.7] as const, BANCO = 0.42;

/**
 * El cuerpo, mirando a +z, con el suelo del andén en y = 0 y las puertas en +x: por ahí se ve el interior. Por el otro lado van pintadas.
 * `via`: a qué altura quedan los raíles.
 */
export function geometriaTren(via: number): THREE.BufferGeometry {
 const o = new Caras();
 for (const c of COCHES) {
  const a = c - C / 2, b = c + C / 2, puertas = TREN.puertas.map(z => c + z);
  const lado = (s: 1 | -1, color: string, z0: number, z1: number, y0: number, y1: number, sale = 0) => o.cara(color, [[s * (M + sale), y0, z0], [s * (M + sale), y0, z1], [s * (M + sale), y1, z1], [s * (M + sale), y1, z0]], [s, 0, 0]);
  // Los paños, entre puerta y puerta.
  const cortes = [a, ...puertas.flatMap(z => [z - P / 2, z + P / 2]), b];
  for (const s of [1, -1] as const) {
   lado(s, BLANCO, a, b, DINTEL, ALERO);
   lado(s, SOMBRA, a, b, FALDON, 0);
   for (let k = 0; k < cortes.length; k += 2) {
    const [z0, z1] = [cortes[k], cortes[k + 1]];
    lado(s, BLANCO, z0, z1, 0, DINTEL);
    lado(s, AZUL, z0, z1, ...RAYA, 0.008);
    if (z1 - z0 > 1.2) lado(s, CRISTAL, z0 + 0.35, z1 - 0.35, ...VENTANA, 0.008);
   }
   // El tejado, achaflanado.
   o.cara(SOMBRA, [[s * M, ALERO, a], [s * M, ALERO, b], [s * HOMBRO, H, b], [s * HOMBRO, H, a]], [s, 1, 0]);
  }
  o.cara(PEATONAL, [[-HOMBRO, H, a], [HOMBRO, H, a], [HOMBRO, H, b], [-HOMBRO, H, b]], [0, 1, 0]);
  for (const z of puertas) {
   lado(-1, PEATONAL, z - P / 2, z + P / 2, 0, DINTEL);
   for (const k of [-1, 1]) lado(-1, CRISTAL, z + k * 0.35 - 0.22, z + k * 0.35 + 0.22, ...VENTANA, 0.008);
   // El canto del hueco.
   for (const k of [-1, 1]) o.cara(SOMBRA, [[M, 0, z + (k * P) / 2], [M - GRUESO, 0, z + (k * P) / 2], [M - GRUESO, DINTEL, z + (k * P) / 2], [M, DINTEL, z + (k * P) / 2]], [0, 0, -k]);
   o.cara(TINTA, [[M, 0.004, z - P / 2], [M - GRUESO, 0.004, z - P / 2], [M - GRUESO, 0.004, z + P / 2], [M, 0.004, z + P / 2]], [0, 1, 0]);
   o.cara(SOMBRA, [[M, DINTEL, z - P / 2], [M - GRUESO, DINTEL, z - P / 2], [M - GRUESO, DINTEL, z + P / 2], [M, DINTEL, z + P / 2]], [0, -1, 0]);
  }
  // Por dentro: suelo, techo con su luz, paredes, bancos corridos y barras.
  const i = M - GRUESO, a1 = a + 0.1, b1 = b - 0.1;
  o.cara(CALZADA, [[-i, 0, a1], [M, 0, a1], [M, 0, b1], [-i, 0, b1]], [0, 1, 0]);
  o.cara(PEATONAL, [[-i, 2.1, a1], [i, 2.1, a1], [i, 2.1, b1], [-i, 2.1, b1]], [0, -1, 0]);
  o.cara('#ffffff', [[-0.15, 2.09, a1], [0.15, 2.09, a1], [0.15, 2.09, b1], [-0.15, 2.09, b1]], [0, -1, 0]);
  o.cara(BLANCO, [[-i, 0, a1], [-i, 0, b1], [-i, 2.1, b1], [-i, 2.1, a1]], [1, 0, 0]);
  for (const [z, n] of [[a1, 1], [b1, -1]]) o.cara(BLANCO, [[-i, 0, z], [i, 0, z], [i, 2.1, z], [-i, 2.1, z]], [0, 0, n]);
  for (let k = 0; k < cortes.length; k += 2) {
   const [z0, z1] = [Math.max(a1, cortes[k]), Math.min(b1, cortes[k + 1])];
   o.cara(BLANCO, [[i, 0, z0], [i, 0, z1], [i, 2.1, z1], [i, 2.1, z0]], [-1, 0, 0]);
   if (z1 - z0 < 1.2) continue;
   o.cara(CRISTAL, [[-i + 0.01, VENTANA[0], z0 + 0.35], [-i + 0.01, VENTANA[0], z1 - 0.35], [-i + 0.01, VENTANA[1], z1 - 0.35], [-i + 0.01, VENTANA[1], z0 + 0.35]], [1, 0, 0]);
   for (const s of [-1, 1]) {
    const x0 = s * i, x1 = s * (i - 0.42);
    o.bloque(AZUL, [Math.min(x0, x1), BANCO - 0.08, z0 + 0.1], [Math.max(x0, x1), BANCO, z1 - 0.1], TINTA);
   }
  }
  for (const z of puertas) o.barra(ROJO, 0.02, [-0.2, 0, z], [-0.2, 2.1, z]);
  // Los bogies.
  for (const z of [a + 2.4, b - 2.4]) o.bloque(NEGRO, [-0.9, via + 0.24, z - 1.1], [0.9, FALDON + 0.1, z + 1.1], '#2a3150');
 }
 // Los testeros de cada coche y el fuelle entre uno y otro.
 const testa = (z: number, n: 1 | -1, color: string) => o.cara(color, [[-M, FALDON, z], [M, FALDON, z], [M, ALERO, z], [HOMBRO, H, z], [-HOMBRO, H, z], [-M, ALERO, z]], [0, 0, n]);
 COCHES.forEach((c, k) => { testa(c - C / 2, -1, k ? SOMBRA : BLANCO); testa(c + C / 2, 1, k < COCHES.length - 1 ? SOMBRA : BLANCO); if (k) o.bloque(NEGRO, [-0.75, 0, c - C / 2 - TREN.junta], [0.75, 2.05, c - C / 2], '#2a3150'); });
 // Las dos cabinas: luna, raya y faros, blancos delante y rojos detrás.
 for (const n of [1, -1] as const) {
  const z = n * (COCHES[COCHES.length - 1] + C / 2), pon = (color: string, x0: number, y0: number, x1: number, y1: number, sale: number) => o.cara(color, [[x0, y0, z + n * sale], [x1, y0, z + n * sale], [x1, y1, z + n * sale], [x0, y1, z + n * sale]], [0, 0, n]);
  pon(CRISTAL, -1.05, 0.8, 1.05, 1.75, 0.012);
  pon(AZUL, -M, -0.2, M, 0.55, 0.012);
  pon(NEGRO, -M, FALDON, M, -0.45, 0.012);
  for (const s of [-1, 1]) pon(n > 0 ? LUZ : ROJO, s * 0.95 - 0.17, 0.05, s * 0.95 + 0.17, 0.3, 0.02);
 }
 return o.geometria();
}

/** Las hojas de un lado de cada puerta (`k`: −1, la de atrás; 1, la de delante), cerradas. */
export function geometriaHojas(k: 1 | -1): THREE.BufferGeometry {
 const o = new Caras(), x = M + 0.015;
 for (const c of COCHES) for (const p of TREN.puertas) {
  const z0 = c + p + Math.min(0, (k * P) / 2), z1 = z0 + P / 2, en = (color: string, y0: number, y1: number, m: number, sale: number) => o.cara(color, [[x + sale, y0, z0 + m], [x + sale, y0, z1 - m], [x + sale, y1, z1 - m], [x + sale, y1, z0 + m]], [1, 0, 0]);
  o.bloque(PEATONAL, [x, 0.01, z0 + 0.006] as V, [x + 0.05, DINTEL + 0.03, z1 - 0.006] as V, SOMBRA);
  en(CRISTAL, ...VENTANA, 0.13, 0.056);
  en(AZUL, ...RAYA, 0.006, 0.056);
 }
 return o.geometria();
}

/** Los dos trenes en la escena. Comparten la geometría: el que va al otro lado es el mismo, girado. */
export class DibujoTrenes {
 readonly grupo = new THREE.Group();
 private material = new THREE.MeshBasicMaterial({ vertexColors: true });
 private geometrias: THREE.BufferGeometry[];
 private trenes: { grupo: THREE.Group; hojas: THREE.Mesh[] }[];
 private x: Trenes;

 constructor(x: Trenes, anden: number, via: number) {
  this.x = x;
  this.grupo.name = 'trenes';
  this.geometrias = [geometriaTren(via - anden), geometriaHojas(-1), geometriaHojas(1)];
  this.trenes = x.lista.map(() => {
   const [cuerpo, ...hojas] = this.geometrias.map(g => new THREE.Mesh(g, this.material)), grupo = new THREE.Group();
   grupo.position.y = anden;
   grupo.add(cuerpo, ...hojas);
   this.grupo.add(grupo);
   return { grupo, hojas };
  });
  this.poner();
 }

 poner(): void {
  this.trenes.forEach(({ grupo, hojas }, k) => {
   const t = this.x.lista[k], [x, z] = centroDe(t), abre = t.puertas * t.puertas * (3 - 2 * t.puertas) * (P / 2 - 0.04);
   grupo.visible = t.fase !== 'fuera';
   grupo.position.x = x; grupo.position.z = z;
   grupo.rotation.y = rumboDe(t);
   hojas[0].position.z = -abre; hojas[1].position.z = abre;
  });
 }

 dispose(): void { this.grupo.removeFromParent(); for (const g of this.geometrias) g.dispose(); this.material.dispose(); }
}
