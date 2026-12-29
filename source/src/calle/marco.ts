// El borde de la zona donde se pinta: línea discontinua amarilla con borde oscuro, como el área de juego de un videojuego.
import * as THREE from 'three';
import { AMARILLO, NEGRO } from './paleta.ts';
import type { Medidas } from './pared.ts';
import { CAPA_TRAZOS } from './trazos.ts';

// Fino, para que lo que se vea sea la pared: 1,8 cm de amarillo y 6 mm de borde.
const GRUESO = 0.018, RAYA = 0.16, HUECO = 0.11, BORDE = 0.006;
const DELANTE = 0.004;      // lo amarillo, por delante de su borde

/** Las rayas de un lado de `largo` metros: principio y fin. Empieza y acaba en raya, para que las esquinas queden cerradas. */
export function rayas(largo: number): [number, number][] {
 const n = Math.max(2, Math.round((largo + HUECO) / (RAYA + HUECO))), paso = (largo - RAYA) / (n - 1);
 return Array.from({ length: n }, (_, i) => [i * paso - largo / 2, i * paso - largo / 2 + RAYA]);
}

/** Por fuera de la zona, sin comerle sitio; centrado en (0, 0) y mirando hacia +z. */
export function crearMarco({ ancho, alto }: Medidas): THREE.Mesh {
 const x = ancho / 2 + GRUESO, y = alto / 2 + GRUESO, cajas: [number, number, number, number][] = [];
 for (const [a, b] of rayas(2 * x)) cajas.push([a, y - GRUESO, b, y], [a, -y, b, -y + GRUESO]);
 for (const [a, b] of rayas(2 * y)) cajas.push([-x, a, -x + GRUESO, b], [x - GRUESO, a, x, b]);
 const puntos: number[] = [], colores: number[] = [];
 for (const [color, e, z] of [[NEGRO, BORDE, 0], [AMARILLO, 0, DELANTE]] as const) {
  const c = new THREE.Color(color).toArray();
  for (const [x0, y0, x1, y1] of cajas) {
   const [a, b, d, f] = [x0 - e, y0 - e, x1 + e, y1 + e];
   puntos.push(a, b, z, d, b, z, d, f, z, a, b, z, d, f, z, a, f, z);
   for (let i = 0; i < 6; i++) colores.push(...c);
  }
 }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.Float32BufferAttribute(puntos, 3));
 g.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
 const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
 m.name = 'marco';
 m.layers.set(CAPA_TRAZOS);
 return m;
}
