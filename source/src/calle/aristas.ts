// Aristas de los edificios (base, esquinas y tejado) como líneas de verdad, para la vista aérea.
// Desde lejos los contornos por postproceso no sirven: el salto de profundidad entre un tejado y el suelo es mínimo
// y, siendo los dos blancos y horizontales, no queda nada que detectar.
import { Color } from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import { abierto } from './geometria.ts';
import { PAPEL } from './paleta.ts';
import { LLANO, type Terreno } from './terreno.ts';
import { CAPA_TRAZOS } from './trazos.ts';

/** Grosor en píxeles CSS, de cerca; de lejos, en píxeles de la pantalla. Más fina, la línea se rompe al suavizarla. */
const GROSOR = 1.7;
/** Cuánto se acerca la línea a la cámara (parte de su distancia) para que su propia pared no tape la mitad. */
const ADELANTO = 0.0015;
/** Con la distancia (m) la línea se afina y la tinta se aclara hasta este resto: de lejos son tantas que harían una mancha. */
const LEJOS = { desde: 350, hasta: 1800, resto: 0.6 };
const lejania = (d: string) => `smoothstep(${LEJOS.desde.toFixed(1)}, ${LEJOS.hasta.toFixed(1)}, ${d})`;
/** Donde la pared gira menos de esto (15°) no hay esquina. */
const COSENO_RECTO = Math.cos((15 * Math.PI) / 180);

/**
 * Segmentos (x, y, z, x, y, z…) de los edificios. La medianera de dos edificios pegados sale dos veces: son pocas,
 * no se nota (la línea es opaca) y buscar las repetidas costaba más que dibujarlas.
 */
export function aristasEdificios(edificios: Edificio[], t: Terreno = LLANO): Float32Array {
 let paredes = 0, n = 0;
 for (const e of edificios) paredes += e.planta.length;
 const pos = new Float32Array(paredes * 18); // como mucho tres aristas por pared: base, tejado y esquina
 const poner = (a: Punto, ya: number, b: Punto, yb: number) => {
  pos[n] = a[0]; pos[n + 1] = ya; pos[n + 2] = a[1]; pos[n + 3] = b[0]; pos[n + 4] = yb; pos[n + 5] = b[1];
  n += 6;
 };
 for (const e of edificios) {
  const anillo = abierto(e.planta).filter((p, i, t) => !i || p[0] !== t[i - 1][0] || p[1] !== t[i - 1][1]);
  const l = anillo.length;
  if (l < 3) continue;
  const alto = t.base(e) + e.altura;
  for (let i = 0; i < l; i++) {
   const o = anillo[(i + l - 1) % l], a = anillo[i], b = anillo[(i + 1) % l];
   const ya = t.cota(a[0], a[1]);
   poner(a, ya, b, t.cota(b[0], b[1]));
   poner(a, alto, b, alto);
   const ux = a[0] - o[0], uz = a[1] - o[1], vx = b[0] - a[0], vz = b[1] - a[1];
   if (ux * vx + uz * vz < COSENO_RECTO * Math.hypot(ux, uz) * Math.hypot(vx, vz)) poner(a, ya, a, alto);
  }
 }
 return pos.slice(0, n);
}

export function materialAristas(tinta: string, densidad = globalThis.devicePixelRatio ?? 1): LineMaterial {
 const m = new LineMaterial({ color: tinta, linewidth: GROSOR });
 const papel = new Color(PAPEL), fina = 1 / Math.max(1, Math.min(densidad, 2)); // la escena no pasa de 2 píxeles por píxel CSS
 // z' = z·w para la misma x, y pero a (1 − ADELANTO) de la distancia: en perspectiva es sumar una constante.
 m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader
   .replace('offset *= linewidth;',
    `offset *= linewidth * mix(1., ${fina.toFixed(4)}, ${lejania('position.y < 0.5 ? clipStart.w : clipEnd.w')});`)
   .replace('gl_Position = clip;',
   `clip.z += projectionMatrix[ 3 ][ 2 ] * ${(1 / (1 - ADELANTO) - 1).toFixed(8)};\n gl_Position = clip;`);
  s.uniforms.papel = { value: papel };
  // Opaco, mezclado con el papel (no transparente): donde se cruzan dos líneas no se oscurece.
  s.fragmentShader = s.fragmentShader
   .replace('void main() {', 'uniform vec3 papel;\nvoid main() {')
   .replace('#include <tonemapping_fragment>',
    `gl_FragColor.rgb = mix(gl_FragColor.rgb, papel, ${(1 - LEJOS.resto).toFixed(3)} * ${lejania('1. / gl_FragCoord.w')});\n#include <tonemapping_fragment>`);
 };
 return m;
}

/** Un solo objeto de líneas con las aristas de los edificios dados. */
export function crearAristas(edificios: Edificio[], material: LineMaterial, t: Terreno = LLANO): LineSegments2 {
 const g = new LineSegmentsGeometry().setPositions(aristasEdificios(edificios, t));
 g.setIndex([2, 4, 3, 4, 5, 3]); // sin los remates de los extremos: a este grosor no se notan y son dos tercios de los triángulos
 const l = new LineSegments2(g, material);
 l.layers.set(CAPA_TRAZOS);
 l.matrixAutoUpdate = false;
 return l;
}
