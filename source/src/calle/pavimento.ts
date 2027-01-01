// El dibujo del suelo: adoquín en las calles peatonales, losas en las aceras y unas motas en la calzada y en su pintura. Sin texturas ni
// geometría: lo calcula el sombreador con la posición en el mundo. Todos los suelos comparten programa; lo que es de cada uno va en uniformes.
import * as THREE from 'three';
import { AJUSTES, type Suelo } from './ajustes.ts';
import { AZUL_GRIS } from './paleta.ts';

/** Cuánto se ve el dibujo: 0 desde el aire (el suelo queda liso, como si no existiera) y 1 a pie de calle. Es de todos los suelos. */
const U = { pavimento: { value: 0 } };
export const ponerPavimento = (f: number): void => { U.pavimento.value = AJUSTES.atmosfera.pavimento ? f : 0; };
export const pavimento = (): number => U.pavimento.value;

const GIRO = (AJUSTES.atmosfera.giro * Math.PI) / 180;
/** Lo más oscuro que puede ponerse el suelo es este tono, no negro: sigue siendo tinta aguada. */
const TONO = new THREE.Color(AZUL_GRIS);

/** La pieza que pisa (x, z) y los metros que hay hasta el borde de la pieza, a lo largo y a lo ancho. La misma cuenta que el sombreador (GLSL, abajo): si cambia una, cambia la otra. */
export function piezaEn(x: number, z: number, { pieza: [a, b] }: Pick<Suelo, 'pieza'>, giro = GIRO): { pieza: [number, number]; borde: [number, number] } {
 const c = Math.cos(giro), s = Math.sin(giro), v = (z * c - x * s) / b, fila = Math.floor(v);
 const u = (x * c + z * s) / a + 0.5 * (((fila % 2) + 2) % 2), col = Math.floor(u);
 return { pieza: [col, fila], borde: [Math.min(u - col, 1 - u + col) * a, Math.min(v - fila, 1 - v + fila) * b] };
}

const f = (x: number) => x.toFixed(6);
export function pavimentar<M extends THREE.Material>(m: M, tipo: keyof typeof AJUSTES.atmosfera.suelos): M {
 const s = AJUSTES.atmosfera.suelos[tipo], [empieza, acaba] = AJUSTES.atmosfera.seVe;
 const propios = { losa: { value: new THREE.Vector4(...s.pieza, s.junta, 1 - s.salteado) }, tonos: { value: new THREE.Vector4(s.cara, s.varia, s.oscuraJunta, s.canto) }, tonoSuelo: { value: TONO } };
 m.customProgramCacheKey = () => 'pavimento';
 m.onBeforeCompile = x => {
  Object.assign(x.uniforms, U, propios);
  // vSuelo: la posición girada, en metros, y si la cara es vertical (el canto del bordillo).
  x.vertexShader = x.vertexShader.replace('void main() {', 'varying vec3 vSuelo;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
 vec2 enSuelo = ( modelMatrix * vec4( transformed, 1. ) ).xz;
 vSuelo = vec3( enSuelo.x * ${f(Math.cos(GIRO))} + enSuelo.y * ${f(Math.sin(GIRO))}, enSuelo.y * ${f(Math.cos(GIRO))} - enSuelo.x * ${f(Math.sin(GIRO))}, step( abs( normal.y ), .5 ) );`);
  // Después de la luz: al sol suma más de 1, y un dibujo puesto en el color se quemaría hasta no verse. Antes de la niebla.
  x.fragmentShader = x.fragmentShader.replace('void main() {', `uniform float pavimento; uniform vec4 losa, tonos; uniform vec3 tonoSuelo;
varying vec3 vSuelo;
void main() {`).replace('#include <opaque_fragment>', `if ( pavimento > 0. ) {
  vec2 pixel = max( fwidth( vSuelo.xy ), 1e-5 );
  float seVe = pavimento * ( 1. - smoothstep( ${f(1 / empieza)}, ${f(1 / acaba)}, max( pixel.x, pixel.y ) / losa.y ) );
  if ( seVe > 0. ) {
   float oscuro = tonos.w;
   if ( vSuelo.z < .5 ) {
    vec2 q = vSuelo.xy / losa.xy;
    q.x += .5 * mod( floor( q.y ), 2. );
    vec2 n = floor( q ), r = q - n;
    // Cuánto del píxel es junta: con más píxel que junta, se aclara en vez de parpadear.
    vec2 j = clamp( ( .5 * losa.z - min( r, 1. - r ) * losa.xy ) / pixel + .5, 0., 1. ) * min( vec2( 1. ), losa.z / pixel );
    vec2 h = fract( n * vec2( .1031, .11369 ) );
    h += dot( h, h.yx + 19.19 );
    float azar = fract( ( h.x + h.y ) * h.x );
    oscuro = mix( tonos.x + tonos.y * azar * step( losa.w, azar ), tonos.z, max( j.x, j.y ) );
   }
   outgoingLight = min( outgoingLight, vec3( 1. ) ) * mix( vec3( 1. ), tonoSuelo, oscuro * seVe );
  }
 }
 #include <opaque_fragment>`);
 };
 return m;
}
