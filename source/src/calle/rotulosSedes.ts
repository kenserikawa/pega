// Los rótulos de las comisarías y los hospitales (el letrero sobre la puerta y la banderola) y las placas de los vados, en una sola malla con
// una textura dibujada aquí.
import * as THREE from 'three';
import type { Punto, Vado } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { dosTonos } from './estilo.ts';
import { LLANO, type Terreno } from './terreno.ts';
import { COLOR_SEDE, DIBUJO_SEDE, type Puerta, type TipoSede } from './sedes.ts';

const VISTA = 150, GRUESO = 0.06;                                    // m: como los carteles de calle
const BANDEROLA = { lado: 0.6, sube: 0.75, pared: 0.08 };            // m: sobre el centro del letrero, y entre ella y la pared
/** La textura, en píxeles: un letrero por fila y, debajo, las dos banderolas. */
const W = 512, H = 512, FILA = 107, PICTO = 128;
const TIPOS: TipoSede[] = ['comisaria', 'hospital'], NOMBRE: Record<TipoSede, string> = { comisaria: 'COMISARÍA', hospital: 'HOSPITAL' };
/** La placa de un vado, en el portón: cabe en uno de sus paños (`sube`, su centro sobre la acera). Va pegada a la chapa, para que un graffiti la tape. */
const VADO = { ancho: 0.66, alto: 0.36, sube: 1.875, fuera: 0.034, grueso: 0.02 };
type Caja = [x: number, y: number, ancho: number, alto: number];
const letrero = (t: TipoSede): Caja => [0, TIPOS.indexOf(t) * (FILA + 6), W, FILA], picto = (t: TipoSede): Caja => [TIPOS.indexOf(t) * (PICTO + 6), 2 * (FILA + 6), PICTO, PICTO];

const CAJA_VADO: Caja = [0, 362, 264, 145];
/** Prohibido aparcar y el texto, sobre blanco con el filo rojo. */
function dibujarVado(g: CanvasRenderingContext2D) {
 const [x, y, w, h] = CAJA_VADO, rojo = '#d3122c', cx = x + 62, cy = y + h / 2;
 g.fillStyle = '#ffffff'; g.fillRect(x, y, w + 3, h + 3);
 g.strokeStyle = rojo; g.lineWidth = 6; g.strokeRect(x + 7, y + 7, w - 14, h - 14);
 g.beginPath(); g.arc(cx, cy, 36, 0, 2 * Math.PI); g.fillStyle = '#2039b8'; g.fill(); g.lineWidth = 10; g.stroke();
 g.beginPath(); g.moveTo(cx - 25, cy - 25); g.lineTo(cx + 25, cy + 25); g.stroke();
 g.fillStyle = '#10163a'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
 g.font = '700 46px Arial, Helvetica, "Liberation Sans", sans-serif'; g.fillText('VADO', x + 180, cy + 4, 140);
 g.font = '700 21px Arial, Helvetica, "Liberation Sans", sans-serif'; g.fillText('PERMANENTE', x + 180, cy + 34, 140);
}

/** Solo en el navegador. */
export function dibujarRotulos(): THREE.Texture {
 const lienzo = document.createElement('canvas');
 lienzo.width = W; lienzo.height = H;
 const g = lienzo.getContext('2d')!;
 for (const t of TIPOS) {
  const figura = (x: number, y: number, escala: number) => { g.save(); g.translate(x, y); g.scale(escala, escala); g.fill(new Path2D(DIBUJO_SEDE[t])); g.restore(); };
  const [x, y, w, h] = letrero(t), [px, py, l] = picto(t);
  g.fillStyle = COLOR_SEDE[t];
  g.fillRect(x, y, w, h + 3); g.fillRect(px, py, l + 3, l + 3);
  g.fillStyle = '#ffffff';
  figura(x + 56, y + h / 2, 3.1); figura(px + l / 2, py + l / 2, 4.2);
  g.font = '700 62px Arial, Helvetica, "Liberation Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillText(NOMBRE[t], x + (w + 90) / 2, y + h / 2 + 22, w - 120);
 }
 dibujarVado(g);
 const t = new THREE.CanvasTexture(lienzo);
 t.colorSpace = THREE.SRGBColorSpace;
 t.anisotropy = 8;
 return t;
}

/** Una placa con el dibujo en las caras `con` (4: la de delante; 5: la de detrás) y el resto de su color. */
function placa(ancho: number, alto: number, [x, y, w, h]: Caja, con: number[], grueso = GRUESO): THREE.BufferGeometry {
 const g = new THREE.BoxGeometry(ancho, alto, grueso), uv = g.getAttribute('uv');
 for (let i = 0; i < uv.count; i++) {
  const dibujo = con.includes(Math.floor(i / 4));
  uv.setXY(i, (x + (dibujo ? uv.getX(i) * w : 3)) / W, 1 - (y + (dibujo ? (1 - uv.getY(i)) * h : 3)) / H);
 }
 return g;
}

/** Todas las placas en una geometría. (`BufferGeometryUtils` no está en el import map.) */
function unir(piezas: THREE.BufferGeometry[]): THREE.BufferGeometry {
 const r = new THREE.BufferGeometry(), sueltas = piezas.map(g => g.toNonIndexed());
 for (const n of ['position', 'normal', 'uv']) r.setAttribute(n, new THREE.BufferAttribute(new Float32Array(sueltas.flatMap(g => [...g.getAttribute(n).array])), n === 'uv' ? 2 : 3));
 for (const g of [...piezas, ...sueltas]) g.dispose();
 return r;
}

export class RotulosSedes {
 readonly malla: THREE.Mesh<THREE.BufferGeometry, THREE.MeshToonMaterial>;
 private sitios: Punto[];

 constructor(puertas: Puerta[], textura: THREE.Texture, vados: readonly Vado[] = [], t: Terreno = LLANO) {
  const { ancho, alto } = AJUSTES.sedes.rotulo;
  this.sitios = [...puertas.map(x => x.sale), ...vados.map(v => v.p)];
  this.malla = new THREE.Mesh(unir([...puertas.flatMap(({ sede: { tipo }, centro, rumbo }) => [
   placa(ancho, alto, letrero(tipo), [4]),
   // De canto a la pared, para que se vea desde los dos lados de la calle.
   placa(BANDEROLA.lado, BANDEROLA.lado, picto(tipo), [4, 5]).rotateY(Math.PI / 2).translate(0, BANDEROLA.sube, BANDEROLA.lado / 2 + BANDEROLA.pared - 0.02),
  ].map(g => g.rotateY(rumbo).translate(...centro))), ...vados.map(v => {
   const s = Math.sin(v.rumbo), c = Math.cos(v.rumbo), suelo = Math.max(...[-1.1, 1.1].map(x => t.cota(v.p[0] + c * x, v.p[1] - s * x)));
   return placa(VADO.ancho, VADO.alto, CAJA_VADO, [4], VADO.grueso).rotateY(v.rumbo).translate(v.p[0] + s * VADO.fuera, suelo + VADO.sube, v.p[1] + c * VADO.fuera);
  })]), new THREE.MeshToonMaterial({ map: textura, gradientMap: dosTonos(), color: '#dcdcdc' }));
  this.malla.name = 'rotulosSedes';
  this.malla.receiveShadow = true;
  this.malla.frustumCulled = false; // están repartidos por el barrio
  this.malla.matrixAutoUpdate = false;
  this.malla.visible = false;
 }

 /** null: desde el aire, ocultos. Un punto: a la vista si hay alguno a 150 m o menos. */
 ver(desde: Punto | null): void { this.malla.visible = !!desde && this.sitios.some(p => Math.hypot(p[0] - desde[0], p[1] - desde[1]) <= VISTA); }

 dispose(): void {
  this.malla.removeFromParent();
  this.malla.geometry.dispose();
  this.malla.material.map?.dispose();
  this.malla.material.dispose();
 }
}
