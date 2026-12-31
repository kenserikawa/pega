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
import { ANCHO_TRAZO, CAPA_TRAZOS } from './trazos.ts';

/** Grosor en píxeles CSS, de cerca; de lejos, en píxeles de la pantalla. Más fina, la línea se rompe al suavizarla. */
const GROSOR = 1.7;
/** Cuánto se acerca la línea a la cámara (parte de su distancia) para que su propia pared no tape la mitad. */
const ADELANTO = 0.0015;
/** Con la distancia (m) la línea se afina y la tinta se aclara hasta este resto: de lejos son tantas que harían una mancha. */
const LEJOS = { desde: 350, hasta: 1800, resto: 0.6 };
const lejania = (d: string, { desde, hasta } = LEJOS) => `smoothstep(${desde.toFixed(1)}, ${hasta.toFixed(1)}, ${d})`;
/**
 * Lo mismo para puertas, ventanas y escaparates, pero hasta desaparecer y mucho antes: son 800.000 trazos y, con el
 * desvanecido de las aristas, el barrio entero queda rayado.
 */
export const FACHADA_LEJOS = { desde: 180, hasta: 340 };
/** Los trazos de fachada son más finos que un píxel: no bajan de este grosor (px de la pantalla) y se aclaran, como mucho, hasta `minimo`. */
const TRAZO_AIRE = { px: 1, minimo: 0.55 };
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

/**
 * Los trazos de las fachadas desde el aire: del mismo ancho en metros que a pie de calle hasta que miden menos de un píxel;
 * desde ahí, de un píxel y más claros. Con la distancia se desvanecen del todo.
 */
export function materialTrazosAire(tinta: string, densidad = globalThis.devicePixelRatio ?? 1): LineMaterial {
 const m = new LineMaterial({ color: tinta, linewidth: ANCHO_TRAZO, transparent: true, depthWrite: false });
 const minimo = TRAZO_AIRE.px / Math.max(1, Math.min(densidad, 2));
 m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader
   .replace('void main() {', 'varying float vTinta;\nvoid main() {')
   .replace('offset *= linewidth;', `float hondo = position.y < 0.5 ? clipStart.w : clipEnd.w;
    float ancho = linewidth * projectionMatrix[ 1 ][ 1 ] * resolution.y / max( 2. * hondo, 1e-3 );
    vTinta = clamp( ancho / ${minimo.toFixed(4)}, ${TRAZO_AIRE.minimo}, 1. ) * ( 1. - ${lejania('hondo', FACHADA_LEJOS)} );
    offset *= max( ancho, ${minimo.toFixed(4)} );`)
   .replace('gl_Position = clip;', 'gl_Position = min( clipStart.w, clipEnd.w ) > ' + FACHADA_LEJOS.hasta.toFixed(1) + ' ? vec4( 2., 2., 2., 1. ) : clip;');
  s.fragmentShader = s.fragmentShader
   .replace('void main() {', 'varying float vTinta;\nvoid main() {')
   .replace('float alpha = opacity;', 'float alpha = opacity * vTinta;');
 };
 return m;
}

/** Un solo objeto de líneas con las aristas de los edificios dados. */
export const crearAristas = (edificios: Edificio[], material: LineMaterial, t: Terreno = LLANO): LineSegments2 => crearLineas(aristasEdificios(edificios, t), material);

/** Lo que mide la raya de brillo de un cristal, de su diagonal. */
const BRILLO = 0.3;
/** Segmentos de las claraboyas de los patios tapados: el marco de cada cristal y una raya de brillo en diagonal. `alto`: la altura a la que va cada una. */
export function aristasClaraboyas(l: readonly { esquinas: readonly Punto[]; alto: number }[]): Float32Array {
 const pos = new Float32Array(l.length * 30);
 let n = 0;
 const poner = (a: Punto, b: Punto, y: number) => { pos[n] = a[0]; pos[n + 1] = y; pos[n + 2] = a[1]; pos[n + 3] = b[0]; pos[n + 4] = y; pos[n + 5] = b[1]; n += 6; };
 for (const { esquinas: q, alto } of l) {
  for (let i = 0; i < 4; i++) poner(q[i], q[(i + 1) % 4], alto);
  const en = (k: number): Punto => [q[1][0] + (q[3][0] - q[1][0]) * k, q[1][1] + (q[3][1] - q[1][1]) * k];
  poner(en(0.5 - BRILLO / 2), en(0.5 + BRILLO / 2), alto);
 }
 return pos;
}

/** Un solo objeto de líneas con esos segmentos (x, y, z, x, y, z…). */
export function crearLineas(segmentos: Float32Array, material: LineMaterial): LineSegments2 {
 const g = new LineSegmentsGeometry().setPositions(segmentos);
 g.setIndex([2, 4, 3, 4, 5, 3]); // sin los remates de los extremos: a este grosor no se notan y son dos tercios de los triángulos
 const l = new LineSegments2(g, material);
 l.layers.set(CAPA_TRAZOS);
 l.matrixAutoUpdate = false;
 return l;
}
