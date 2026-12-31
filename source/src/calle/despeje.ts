// Mientras se pinta, lo que queda entre la cámara y la zona se aclara, para que nada tape lo que se hace. Casi todo lo de la calle va
// fundido en mallas grandes y no se puede desvanecer un árbol suelto: lo decide cada fragmento, según adónde llega la mirada que pasa por él.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { medidas } from './graffiti.ts';
import { enMundo, SEPARACION, type Sitio } from './pared.ts';

type Vec = readonly [number, number, number];
/** El plano de lo que se pinta (su centro y hacia dónde mira la pared) y media zona a lo ancho y a lo alto. */
export type Corte = { centro: Vec; normal: Punto; medio: readonly [number, number] };

export function corteDe(sitio: Sitio): Corte {
 const { ancho, alto } = medidas(sitio);
 return { ...enMundo(sitio.tramo, sitio.s, sitio.y, SEPARACION), medio: [ancho / 2, alto / 2] };
}

/** Cuánto se ve de lo que hay en `p` (1, entero), en un material que se aclara hasta `queda`. La misma cuenta que hace el sombreador (GLSL, abajo): si cambia una, cambia la otra. */
export function despejeEn(p: Vec, camara: Vec, { centro: c, normal: n, medio }: Corte, fuerza = 1, queda = AJUSTES.despeje.queda): number {
 const { margen, borde } = AJUSTES.despeje, q = p.map((x, i) => x - c[i]), o = camara.map((x, i) => x - c[i]);
 const delante = q[0] * n[0] + q[2] * n[1], lejos = o[0] * n[0] + o[2] * n[1];
 if (!(fuerza > 0 && delante > 0 && delante < lejos)) return 1;
 const t = lejos / (lejos - delante), [x, y, z] = o.map((a, i) => a + (q[i] - a) * t);
 const fuera = Math.max(Math.abs(x * n[1] - z * n[0]) - medio[0], Math.abs(y) - medio[1]);
 const s = Math.max(0, Math.min(1, (fuera - margen + borde) / borde));
 const quita = fuerza * (1 - s * s * (3 - 2 * s));
 return quita * queda + (1 - quita);
}

const U = { corteCentro: { value: new THREE.Vector3() }, corteNormal: { value: new THREE.Vector2(0, 1) }, corteMedio: { value: new THREE.Vector2() }, corteFuerza: { value: 0 } };
const MATERIALES = new Set<THREE.Material>();

function cortar(s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }, queda: number): void {
 const { margen, borde } = AJUSTES.despeje, f = (x: number) => x.toFixed(4);
 // Todos los materiales comparten programa: lo que es de cada uno va en un uniforme, no escrito en el sombreador.
 Object.assign(s.uniforms, U, { corteQueda: { value: queda } });
 s.vertexShader = s.vertexShader.replace('void main() {', `uniform vec3 corteCentro;
varying vec3 vCorte;
void main() {
 vec4 enCorte = vec4( position, 1. );
 #ifdef USE_INSTANCING
  enCorte = instanceMatrix * enCorte;
 #endif
 vCorte = ( modelMatrix * enCorte ).xyz - corteCentro;`);
 // Al final, sobre la opacidad ya calculada: vale igual para un programa compilado como opaco.
 s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 corteCentro; uniform vec2 corteNormal, corteMedio; uniform float corteFuerza, corteQueda;
varying vec3 vCorte;
void main() {`).replace('#include <colorspace_fragment>', `if ( corteFuerza > 0. ) {
  vec3 ojo = cameraPosition - corteCentro;
  float delante = dot( vCorte.xz, corteNormal ), lejos = dot( ojo.xz, corteNormal );
  if ( delante > 0. && delante < lejos ) {
   vec3 q = ojo + ( vCorte - ojo ) * lejos / ( lejos - delante );
   vec2 r = abs( vec2( q.x * corteNormal.y - q.z * corteNormal.x, q.y ) ) - corteMedio;
   gl_FragColor.a *= 1. - corteFuerza * ( 1. - corteQueda ) * ( 1. - smoothstep( ${f(margen - borde)}, ${f(margen)}, max( r.x, r.y ) ) );
  }
 }
 #include <colorspace_fragment>`);
}

/**
 * Three.js compila otro programa si un material pasa de opaco a transparente, y sería un tirón al pintar. Sin mezcla (NoBlending) lo da ya
 * por no opaco: el programa es siempre el mismo y, fuera de pintar, se dibuja igual que antes.
 */
function ajustar(m: THREE.Material): void {
 m.transparent = U.corteFuerza.value > 0;
 m.blending = m.transparent ? THREE.NormalBlending : THREE.NoBlending;
}

/** Lo que lleve este material se aclara donde tape la zona, hasta `queda` (tanto por uno). Sus mallas, con `renderOrder` ORDEN_DESPEJE: después de las pintadas. */
export function despejable<M extends THREE.Material>(m: M, queda = AJUSTES.despeje.queda): M {
 m.onBeforeCompile = s => cortar(s, queda);
 ajustar(m);
 MATERIALES.add(m);
 m.addEventListener('dispose', () => MATERIALES.delete(m));
 return m;
}
/** Las pintadas van entre −1 y 0 y no escriben profundidad: lo que se aclara tiene que ir detrás o las taparía entero. */
export const ORDEN_DESPEJE = 1;

export function ponerCorte({ centro, normal, medio }: Corte): void {
 U.corteCentro.value.set(...centro); U.corteNormal.value.set(...normal); U.corteMedio.value.set(...medio);
}

/** `fuerza`: de 0 (la calle, como siempre) a 1. Fuera de pintar vuelven a ser opacos. */
export function despejar(fuerza: number): void {
 if (U.corteFuerza.value === fuerza) return;
 U.corteFuerza.value = fuerza;
 for (const m of MATERIALES) ajustar(m);
}
