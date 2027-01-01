// La noche: los mismos materiales y las dos mismas luces con otros colores, las ventanas encendidas y los charcos de luz de las farolas.
// Ni una luz de verdad: con diez farolas cerca, cada píxel tendría que sumar diez luces, y los dos tonos harían anillos.
import * as THREE from 'three';
import type { Pegable } from '../../datos/lib/tipos.ts';
import { AJUSTES } from './ajustes.ts';
import { LUZ_PINTADA, type Materiales } from './estilo.ts';
import { FAROLA } from './formas.ts';
import { DIA, FAROL, NOCHE } from './paleta.ts';
import { TONO_PAPEL } from './posteres.ts';
import type { Terreno } from './terreno.ts';
import { CAPA_TRAZOS } from './trazos.ts';

type Tono = keyof typeof DIA;
export type Luces = { ambiente: THREE.AmbientLight; sol: THREE.DirectionalLight; niebla: THREE.Fog; /** La de los contornos. */ tinta: THREE.Color };
const color = (x: string) => new THREE.Color(x);
const PARES = Object.fromEntries((Object.keys(DIA) as Tono[]).map(k => [k, [color(DIA[k]), color(NOCHE[k])]])) as Record<Tono, [THREE.Color, THREE.Color]>;

/** El papel de día. */
const PAPEL_DIA = TONO_PAPEL.clone();
/** Lo pintado y lo pegado, que comparten su color: se aclaran para compensar que hay menos luz. */
function alumbrarPintado(f: number): void {
 LUZ_PINTADA.setRGB(...AJUSTES.atmosfera.noche.pintado.map(x => 1 + (x - 1) * f) as [number, number, number]);
 TONO_PAPEL.copy(PAPEL_DIA).multiply(LUZ_PINTADA);
}

/** Lleva la escena del día (0) a la noche (1). De vuelta en 0, todo queda exactamente como estaba. */
export class Cielo {
 /** Los de ahora, para quien mezcla con ellos: la escena pone el papel del fondo, y el blanco y la pintura según se mire desde la calle o desde el aire. */
 readonly papel = color(DIA.papel);
 readonly blanco = color(DIA.blanco);
 readonly tinta = color(DIA.tinta);
 readonly cebra = color(DIA.cebra);
 private f = 0;
 private readonly van: [THREE.Color, Tono][];
 private readonly dia: { cielo: number; sol: number };

 private readonly m: Materiales;
 private readonly l: Luces;

 constructor(m: Materiales, l: Luces) {
  this.m = m;
  this.l = l;
  const c = m.cristal.uniforms;
  this.van = [
   [this.papel, 'papel'], [this.blanco, 'blanco'], [this.tinta, 'tinta'], [this.cebra, 'cebra'], [l.niebla.color, 'papel'], [l.tinta, 'tinta'], [l.ambiente.color, 'sombra'], [l.sol.color, 'sol'],
   [m.edificio.color, 'edificio'], [m.calzada.color, 'calzada'], [m.suelo.color, 'suelo'], [m.peatonal.color, 'peatonal'], [m.privado.color, 'privado'], [m.caras.color, 'caras'],
   ...[m.tinta, m.trazos, m.aristas, m.trazosAire].map((x): [THREE.Color, Tono] => [x.color, 'tinta']),
   [c.oscuro.value, 'cristal'], [c.cielo.value, 'cielo'], [c.destello.value, 'destello'],
  ];
  alumbrarPintado(0); // son de todas las escenas: la de antes pudo cerrarse de noche
  this.dia = { cielo: l.ambiente.intensity, sol: l.sol.intensity };
 }

 get noche(): number { return this.f; }

 /** Devuelve si ha cambiado algo. */
 poner(f: number): boolean {
  if (f === this.f) return false;
  this.f = f;
  for (const [c, k] of this.van) c.lerpColors(...PARES[k], f);
  alumbrarPintado(f);
  const { cielo, luna } = AJUSTES.atmosfera.noche;
  this.l.ambiente.intensity = THREE.MathUtils.lerp(this.dia.cielo, cielo * Math.PI, f);
  this.l.sol.intensity = THREE.MathUtils.lerp(this.dia.sol, luna * Math.PI, f);
  this.m.cristal.uniforms.noche.value = f;
  return true;
 }
}

/** Lo que sube un charco sobre la acera, para no pelearse con ella. */
const ALZA = 0.03;

/**
 * La luz de las farolas: de cada una, un charco en el suelo (tendido en su cuesta) y un resplandor en el farol que mira a la cámara. Todo en un
 * dibujo; lo que queda lejos se descarta en el vértice, sin pintar un píxel. Va en la capa de los trazos: sin contorno.
 */
export class Farolas {
 readonly malla: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

 constructor(pegables: readonly Pegable[], t: Terreno) {
  const l = pegables.filter(p => p.tipo === 'farola'), sitio = new Float32Array(l.length * 3), cuesta = new Float32Array(l.length * 2);
  const { charco, resplandor, lejos } = AJUSTES.atmosfera.noche, R = charco.radio;
  l.forEach(({ p: [x, z] }, i) => {
   sitio.set([x, t.cota(x, z), z], 3 * i);
   cuesta.set([(t.cota(x + R, z) - t.cota(x - R, z)) / (2 * R), (t.cota(x, z + R) - t.cota(x, z - R)) / (2 * R)], 2 * i);
  });
  // Dos cuadrados de −1 a 1: con z = 0, el charco (x y z del mundo); con z = 1, el resplandor.
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1].flatMap(k => [-1, -1, k, 1, -1, k, 1, 1, k, -1, 1, k])), 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]);
  g.setAttribute('sitio', new THREE.InstancedBufferAttribute(sitio, 3));
  g.setAttribute('cuesta', new THREE.InstancedBufferAttribute(cuesta, 2));
  g.instanceCount = l.length;
  const n = (x: number) => x.toFixed(3);
  this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({
   uniforms: { luz: { value: color(FAROL) }, noche: { value: 0 } },
   vertexShader: `
    attribute vec3 sitio; attribute vec2 cuesta; uniform float noche; varying vec2 vEn; varying float vFuerza;
    void main() {
     vEn = position.xy;
     float d = distance( cameraPosition, sitio ), se = noche * ( 1. - smoothstep( ${n(lejos[0])}, ${n(lejos[1])}, d ) );
     vec4 v;
     if ( position.z < .5 ) {
      vec2 q = position.xy * ${n(R)};
      v = viewMatrix * vec4( sitio + vec3( q.x, ${n(ALZA)} + dot( q, cuesta ), q.y ), 1. );
      vFuerza = se * ${n(charco.fuerza)};
     } else {
      v = viewMatrix * vec4( sitio + vec3( 0., ${n(FAROLA.yFarol)}, 0. ), 1. );
      // Un poco por delante del farol, que si no lo tapa; y muy de cerca se apaga, para no cubrir lo que se pinta.
      v.xyz += vec3( position.xy * ${n(resplandor.radio)}, .3 );
      vFuerza = se * ${n(resplandor.fuerza)} * smoothstep( 1., 4., - v.z );
     }
     gl_Position = se > 0. ? projectionMatrix * v : vec4( 2., 2., 2., 1. );
    }`,
   fragmentShader: `
    uniform vec3 luz; varying vec2 vEn; varying float vFuerza;
    void main() {
     float k = max( 0., 1. - dot( vEn, vEn ) );
     gl_FragColor = vec4( luz * ( k * k * vFuerza ), 1. );
     #include <colorspace_fragment>
    }`,
   transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  }));
  this.malla.name = 'farolas de noche';
  this.malla.layers.set(CAPA_TRAZOS);
  this.malla.frustumCulled = false; // están por todo el barrio
  this.malla.renderOrder = 0.5;     // después de las pintadas, que no escriben profundidad
  this.malla.matrixAutoUpdate = false;
  this.malla.visible = false;
 }

 poner(f: number): void {
  this.malla.material.uniforms.noche.value = f;
  this.malla.visible = f > 0;
 }

 dispose(): void { this.malla.geometry.dispose(); this.malla.material.dispose(); }
}
