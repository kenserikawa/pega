// Reflejos en los escaparates: cada persona que está cerca se dibuja otra vez, como en un espejo, al otro lado del
// escaparate que tiene al lado, en un tono claro y translúcido. No se vuelve a dibujar la ciudad: solo a la gente.
// El sombreador busca dónde corta la mirada el plano de la fachada y descarta lo que cae fuera de sus escaparates. Se
// dibuja a la profundidad de ese plano, así que lo que haya delante del cristal (otra persona, una farola) lo tapa.
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { SOMBRA } from './paleta.ts';
import { CAPA_TRAZOS, type Cristal, cristalesFachada, FUERA, FUERA_CRISTAL, type Fachada } from './trazos.ts';

/**
 * Quién se refleja: quien está a `distancia` metros o menos de ti (se va apagando en los últimos `desvanece`) y tiene
 * delante, a `pared` metros o menos, una fachada con escaparates. `opacidad`, la de la silueta sobre el cristal.
 */
export const REFLEJO = { distancia: 10, desvanece: 2, pared: 6, opacidad: 0.4 };
export const COLOR_REFLEJO = SOMBRA;
/** Escaparates que se pasan al sombreador: los más cercanos a la persona. */
export const MAX_CRISTALES = 12;
/** El reflejo se pone entre el cristal y los trazos: el marco lo tapa y él tapa el cristal. */
const FUERA_REFLEJO = (FUERA_CRISTAL + FUERA) / 2;
const CELDA = 20;

/** Una fachada con escaparates, lista para reflejar: su eje (`a` y la dirección `u`), su normal y sus escaparates. */
export type Escaparate = { fachada: Fachada; u: Punto; largo: number; cristales: Cristal[] };

/** La simetría respecto al plano vertical n·(x, z) = d (n horizontal y unitario). */
export function matrizEspejo(n: Punto, d: number, m = new THREE.Matrix4()): THREE.Matrix4 {
 const [x, z] = n;
 return m.set(
  1 - 2 * x * x, 0, -2 * x * z, 2 * d * x,
  0, 1, 0, 0,
  -2 * x * z, 0, 1 - 2 * z * z, 2 * d * z,
  0, 0, 0, 1);
}

const enRecorte = new THREE.Vector4(), aRecorte = new THREE.Matrix4();
/**
 * La profundidad del plano n·(x, z) = d vista desde esa cámara, en un visor de ancho × alto píxeles: (a, b, c) tales que
 * z = a·x + b·y + c·w, todo en coordenadas de recorte. En pantalla, la profundidad de un plano cambia siempre lo mismo de un
 * píxel al siguiente, así que se puede dar en los vértices. Escribirla en cada píxel (gl_FragDepth) quitaba a la tarjeta su
 * descarte rápido por profundidad y costaba más que todo lo demás del fotograma junto.
 *
 * De canto, la profundidad del cristal cambia dentro del píxel (y el antialiasing la mira en varios puntos): se adelanta lo
 * que cambia de un píxel al siguiente, para quedar siempre por delante de su cristal.
 */
export function profundidadPlano(n: Punto, d: number, camara: THREE.Camera, ancho: number, alto: number, v = new THREE.Vector3()): THREE.Vector3 {
 aRecorte.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse).invert().transpose();
 const p = enRecorte.set(n[0], 0, n[1], -d).applyMatrix4(aRecorte), z = Math.abs(p.z) < 1e-12 ? 1e-12 : p.z;
 const a = -p.x / z, b = -p.y / z;
 return v.set(a, b, -p.w / z - 2 * (Math.abs(a) / ancho + Math.abs(b) / alto));
}

/** Las fachadas por celdas de 20 m, para buscar deprisa la que tiene alguien al lado. Los escaparates se calculan al pedirlos. */
export class Escaparates {
 private celdas = new Map<string, Fachada[]>();
 private hechos = new Map<Fachada, Escaparate | null>();
 private alcance: number;

 constructor(fachadas: Fachada[], alcance: number) {
  this.alcance = alcance;
  for (const f of fachadas) {
   const x0 = Math.floor((Math.min(f.a[0], f.b[0]) - alcance) / CELDA), x1 = Math.floor((Math.max(f.a[0], f.b[0]) + alcance) / CELDA);
   const z0 = Math.floor((Math.min(f.a[1], f.b[1]) - alcance) / CELDA), z1 = Math.floor((Math.max(f.a[1], f.b[1]) + alcance) / CELDA);
   for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const k = `${x},${z}`, l = this.celdas.get(k);
    if (l) l.push(f); else this.celdas.set(k, [f]);
   }
  }
 }

 private escaparate(f: Fachada): Escaparate | null {
  let e = this.hechos.get(f);
  if (e !== undefined) return e;
  const cristales = cristalesFachada(f).filter(c => c.bajo), largo = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  e = cristales.length ? { fachada: f, u: [(f.b[0] - f.a[0]) / largo, (f.b[1] - f.a[1]) / largo], largo, cristales } : null;
  this.hechos.set(f, e);
  return e;
 }

 /** La fachada con escaparates más cercana que tiene p delante (a `alcance` metros o menos), o null. */
 cercana(p: Punto): Escaparate | null {
  let mejor: Escaparate | null = null, dMejor = Infinity;
  for (const f of this.celdas.get(`${Math.floor(p[0] / CELDA)},${Math.floor(p[1] / CELDA)}`) ?? []) {
   const d = (p[0] - f.a[0]) * f.normal[0] + (p[1] - f.a[1]) * f.normal[1];
   if (d <= 0 || d > this.alcance || d >= dMejor) continue;
   const e = this.escaparate(f);
   if (!e) continue;
   const s = (p[0] - f.a[0]) * e.u[0] + (p[1] - f.a[1]) * e.u[1];
   if (s < -1 || s > e.largo + 1) continue;
   mejor = e; dMejor = d;
  }
  return mejor;
 }
}

/** Los escaparates más cercanos a s (a lo largo de la fachada), como mucho MAX_CRISTALES. */
export function cristalesCerca(e: Escaparate, s: number): Cristal[] {
 const lejos = (c: Cristal) => Math.max(0, c.s0 - s, s - c.s1);
 return e.cristales.length <= MAX_CRISTALES ? e.cristales : [...e.cristales].sort((a, b) => lejos(a) - lejos(b)).slice(0, MAX_CRISTALES);
}

const VERTICES = `
 #include <common>
 #include <skinning_pars_vertex>
 uniform mat4 espejo;
 uniform vec3 profundidad; // la del plano del cristal: ver profundidadPlano
 varying vec3 vMundo;
 void main() {
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = espejo * modelMatrix * vec4(transformed, 1.0);
  vMundo = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
  gl_Position.z = dot(profundidad, gl_Position.xyw);
 }`;

const FRAGMENTOS = `
 uniform vec3 plano; // n.x, n.z y d del plano n·X = d donde se pone el reflejo
 uniform vec4 eje;   // a.x, a.z, u.x, u.z de la fachada
 uniform vec4 cristales[${MAX_CRISTALES}]; // s0, s1, y0, y1
 uniform int cuantos;
 uniform vec3 color;
 uniform float opacidad;
 varying vec3 vMundo;
 void main() {
  vec3 n = vec3(plano.x, 0.0, plano.y), d = vMundo - cameraPosition;
  float den = dot(n, d);
  float t = (plano.z - dot(n, cameraPosition)) / min(den, -1e-5);
  vec3 p = cameraPosition + t * d;
  if (den > -1e-5 || t <= 0.0 || t >= 1.0) discard; // la fachada tiene que estar entre la cámara y el reflejo
  float s = dot(p.xz - eje.xy, eje.zw);
  bool dentro = false;
  for (int i = 0; i < ${MAX_CRISTALES}; i++) {
   if (i >= cuantos) break;
   vec4 c = cristales[i];
   if (s > c.x && s < c.y && p.y > c.z && p.y < c.w) { dentro = true; break; }
  }
  if (!dentro) discard;
  gl_FragColor = vec4(color, opacidad);
  #include <colorspace_fragment>
 }`;

/**
 * El material del reflejo de una persona. Se pone a la profundidad del cristal, y cada píxel se pinta una sola vez
 * (stencil a 0 y, al pintarlo, sube a 1): así las partes del cuerpo que se solapan, o dos reflejos que se cruzan, no
 * se suman y la silueta sale de un solo tono. Necesita stencil en el destino (Contornos lo tiene).
 */
export function materialReflejo(color: string): THREE.ShaderMaterial {
 return new THREE.ShaderMaterial({
  uniforms: {
   espejo: { value: new THREE.Matrix4() },
   plano: { value: new THREE.Vector3() },
   profundidad: { value: new THREE.Vector3() },
   eje: { value: new THREE.Vector4() },
   cristales: { value: Array.from({ length: MAX_CRISTALES }, () => new THREE.Vector4()) },
   cuantos: { value: 0 },
   color: { value: new THREE.Color(color) },
   opacidad: { value: 0 },
  },
  vertexShader: VERTICES, fragmentShader: FRAGMENTOS,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  stencilWrite: true, stencilRef: 0, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.IncrementStencilOp,
 });
}

const visor = new THREE.Vector4();
/** Justo antes de dibujar una copia: la profundidad del cristal desde esta cámara. */
function alDibujar(this: THREE.Mesh, renderer: THREE.WebGLRenderer, _escena: THREE.Scene, camara: THREE.Camera) {
 const { plano: { value: p }, profundidad } = (this.material as THREE.ShaderMaterial).uniforms;
 renderer.getCurrentViewport(visor);
 profundidadPlano([p.x, p.y], p.z, camara, visor.z, visor.w, profundidad.value);
}

/**
 * El reflejo de una persona: una copia de cada malla que lleva (cuerpo, gorra, porra…), colgada de ella y con sus
 * mismos huesos, que se dibuja con el material del reflejo. Solo en la pasada de color (capa de los trazos) y sin sombra.
 */
export class Reflejo {
 readonly material: THREE.ShaderMaterial;
 readonly copias: THREE.Mesh[] = [];

 constructor(raiz: THREE.Object3D, color: string) {
  this.material = materialReflejo(color);
  const mallas: THREE.Mesh[] = [];
  raiz.traverse(o => { if (o instanceof THREE.Mesh && o.name !== 'reflejo') mallas.push(o); });
  for (const m of mallas) {
   const c = m instanceof THREE.SkinnedMesh ? new THREE.SkinnedMesh(m.geometry, this.material) : new THREE.Mesh(m.geometry, this.material);
   if (m instanceof THREE.SkinnedMesh) (c as THREE.SkinnedMesh).bind(m.skeleton, m.bindMatrix);
   c.name = 'reflejo';
   c.layers.set(CAPA_TRAZOS);
   c.frustumCulled = false; // está al otro lado de la fachada, no donde dice su caja
   c.onBeforeRender = alDibujar as THREE.Mesh['onBeforeRender'];
   c.renderOrder = -1;      // antes que lo demás transparente: si el muñeco se desvanece, el reflejo se ve a través
   m.add(c);
   this.copias.push(c);
  }
 }

 /** En el escaparate e, para alguien en p (x, z), con esa opacidad; sin escaparate (o sin opacidad), no se dibuja. */
 poner(e: Escaparate | null, p: Punto, opacidad: number): void {
  const ver = !!e && opacidad > 0;
  for (const c of this.copias) c.visible = ver;
  if (!e || !ver) return;
  const u = this.material.uniforms, { a, normal: n } = e.fachada;
  const d = a[0] * n[0] + a[1] * n[1];
  matrizEspejo(n, d + FUERA_CRISTAL, u.espejo.value);
  u.plano.value.set(n[0], n[1], d + FUERA_REFLEJO);
  u.eje.value.set(a[0], a[1], e.u[0], e.u[1]);
  const s = (p[0] - a[0]) * e.u[0] + (p[1] - a[1]) * e.u[1], cerca = cristalesCerca(e, s);
  cerca.forEach((c, i) => u.cristales.value[i].set(c.s0, c.s1, c.y0, c.y1));
  u.cuantos.value = cerca.length;
  u.opacidad.value = opacidad;
 }

 dispose(): void {
  for (const c of this.copias) c.removeFromParent();
  this.copias.length = 0;
  this.material.dispose();
 }
}
