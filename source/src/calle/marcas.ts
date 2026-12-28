// Lo que la vista aérea enseña de farolas, señales y semáforos: de lejos, una marca de tamaño mínimo en píxeles; de cerca,
// el objeto de verdad. Y qué trozos de la ciudad se enseñan con detalle desde cada altura.
import * as THREE from 'three';
import type { Pegable, Punto } from '../../datos/lib/tipos.ts';
import { distanciaACaja, type Caja } from './grafico.ts';
import { PAPEL, TINTA } from './paleta.ts';
import type { Terreno } from './terreno.ts';

/** Las dos maneras de dibujar una marca: una bola sobre su sombra o la silueta del objeto. Con `?marcas=` se prueba la otra. */
export type Variante = 'punto' | 'silueta';
export const VARIANTE: Variante = 'silueta';

/** Un trozo se enseña con detalle por debajo de `entra` metros y deja de enseñarse por encima de `sale`: así no parpadea al acercarse. */
export type Umbral = { entra: number; sale: number };
/** Los objetos de verdad: a esta distancia una farola mide en pantalla lo mismo que su marca. */
export const OBJETOS_AIRE: Umbral = { entra: 240, sale: 280 };
/** Los trazos y los cristales, que ya llegan desvanecidos a su umbral (FACHADA_LEJOS, en aristas.ts). */
export const FACHADAS_AIRE: Umbral = { entra: 330, sale: 340 };
/** Entre estas dos distancias a lo mirado (m) las marcas se van separando en la pantalla: a 150 m salen todas. */
const SEPARAR = { desde: 200, hasta: 600, px: 10 };
/** Un semáforo cuenta como si estuviera más lejos de los demás: hay pocos y son los que sitúan un cruce. */
const PESO = { farola: 1, senal: 1, semaforo: 2 };
/** De la cabeza del objeto al suelo (m) y lo que mide como poco su marca (px CSS). */
const ALTO = { farola: 4.6, senal: 2.5, semaforo: 3.45 }, MINIMO_PX = { farola: 11, senal: 10, semaforo: 11 };
const TIPO = { farola: 0, senal: 1, semaforo: 2 };

/** De la cámara al punto más cercano del suelo de un trozo (m), con el suelo a la altura `cota`. */
export function distanciaATrozo([x, y, z]: readonly [number, number, number], caja: Caja, cota: number): number {
 return Math.hypot(distanciaACaja([x, z], caja), Math.max(0, y - cota));
}

/** ¿Se enseña con detalle un trozo a esa distancia? Depende de si ya se enseñaba. */
export function conDetalle(antes: boolean, distancia: number, u: Umbral): boolean {
 return distancia <= (antes ? u.sale : u.entra);
}

/** La separación mínima entre marcas (px CSS) con la cámara a esa distancia de lo mirado. */
export function separacionMarcas(distancia: number): number {
 const t = Math.max(0, Math.min(1, (distancia - SEPARAR.desde) / (SEPARAR.hasta - SEPARAR.desde)));
 return SEPARAR.px * t;
}

/**
 * Para adelgazar sin mirar cada objeto en cada fotograma: el rango de un punto es la separación (m) hasta la que sigue
 * saliendo. Los que tienen rango s o más distan entre sí s o más, sea cual sea s, así que al alejarse solo desaparecen puntos.
 * Se ponen de uno en uno, siempre el que queda más lejos de los puestos (con su peso).
 */
export function rangos(puntos: Punto[], pesos: number[] = puntos.map(() => 1)): Float32Array {
 const n = puntos.length, r = new Float32Array(n), x = new Float64Array(n), z = new Float64Array(n), p = new Float64Array(n);
 const d = new Float64Array(n).fill(Infinity), quedan = new Uint32Array(n);
 let k = 0;
 for (let i = 0; i < n; i++) { x[i] = puntos[i][0]; z[i] = puntos[i][1]; p[i] = pesos[i] ** 2; quedan[i] = i; if (pesos[i] > pesos[k]) k = i; }
 let techo = Infinity;
 for (let m = n; m > 0;) {
  const i = quedan[k];
  techo = Math.min(techo, d[i]); // distancias al cuadrado
  r[i] = Math.sqrt(techo);
  quedan[k] = quedan[--m];
  let mejor = -1;
  for (let j = 0; j < m; j++) {
   const q = quedan[j], c = (x[q] - x[i]) ** 2 + (z[q] - z[i]) ** 2;
   if (c < d[q]) d[q] = c;
   if (d[q] * p[q] > mejor) { mejor = d[q] * p[q]; k = j; }
  }
 }
 return r;
}

/** Un punto por objeto, en su sitio, con su tipo, su rango y el número de su trozo. */
export function geometriaMarcas(trozos: { pegables: Pegable[] }[], t: Terreno): THREE.BufferGeometry {
 const todos = trozos.flatMap(x => x.pegables), n = todos.length;
 const pos = new Float32Array(n * 3), datos = new Float32Array(n * 4), rango = rangos(todos.map(o => o.p), todos.map(o => PESO[o.tipo]));
 let i = 0;
 trozos.forEach(({ pegables }, trozo) => {
  for (const o of pegables) {
   pos.set([o.p[0], t.cota(...o.p), o.p[1]], i * 3);
   datos.set([TIPO[o.tipo], Math.min(rango[i], 1e6), trozo, 0], i * 4);
   i++;
  }
 });
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
 g.setAttribute('datos', new THREE.BufferAttribute(datos, 4));
 g.computeBoundingSphere();
 return g;
}

// Las formas, en px CSS desde el pie, con `u` px por unidad y 1 de alto. Distancia al borde: negativa dentro.
const FORMAS: Record<Variante, string> = {
 // Poste y cabeza: el farol, macizo y con su remate; la placa, un aro; el semáforo, una caja alta con sus luces.
 silueta: `
  float palo = caja(p - vec2(0., .4 * u), vec2(max(.6, .035 * u), .4 * u));
  if (vTipo < .5) d = min(palo, max(caja(p - vec2(0., .82 * u), vec2(.2 * u, .18 * u)), (abs(p.x) * .9 + abs(p.y - .8 * u)) - .22 * u));
  else if (vTipo < 1.5) { float c = length(p - vec2(0., .74 * u)) - .25 * u; d = min(palo, c); hueco = c + max(1.1, .08 * u); }
  else { vec2 q = p - vec2(0., .68 * u); d = min(palo, caja(q, vec2(.17, .32) * u)); q.y = abs(q.y); hueco = min(length(q), length(q - vec2(0., .19 * u))) - .07 * u; }`,
 // Una bola en el aire y, en el suelo, la sombra donde está el objeto: maciza la farola, aro la señal, píldora el semáforo.
 punto: `
  sombra = (length(p / vec2(1., .45)) - .26 * u) * .45;
  vec2 q = p - vec2(0., .72 * u);
  if (vTipo < .5) d = length(q) - .23 * u;
  else if (vTipo < 1.5) { d = length(q) - .26 * u; hueco = d + max(1.2, .1 * u); }
  else { q.y -= clamp(q.y, -.17 * u, .1 * u); d = length(q) - .19 * u; hueco = length(p - vec2(0., .72 * u)) - .07 * u; }`,
};

export function materialMarcas(trozos: number, variante: Variante = VARIANTE): THREE.ShaderMaterial {
 const vec = (o: typeof ALTO) => `vec3(${[o.farola, o.senal, o.semaforo].map(x => x.toFixed(2)).join(', ')})`;
 return new THREE.ShaderMaterial({
  uniforms: {
   cerca: { value: new Float32Array(trozos) }, separacion: { value: 0 }, fuerza: { value: 1 },
   alto: { value: 1 }, densidad: { value: 1 }, tinta: { value: new THREE.Color(TINTA) }, papel: { value: new THREE.Color(PAPEL) },
  },
  vertexShader: `
   attribute vec4 datos;
   uniform float cerca[${trozos}]; uniform float separacion, fuerza, alto, densidad;
   varying float vTipo, vAlto, vLado;
   void main() {
    vec4 v = modelViewMatrix * vec4(position, 1.);
    int tipo = int(datos.x + .5);
    float metrosPorPx = -2. * v.z / (projectionMatrix[1][1] * alto), s = separacion * metrosPorPx;
    float t = fuerza * (1. - cerca[int(datos.z + .5)]) * (s > 0. ? smoothstep(1., 1.2, datos.y / s) : 1.);
    if (t < .02 || v.z > 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
    vec4 pie = projectionMatrix * v, cabeza = projectionMatrix * modelViewMatrix * vec4(position + vec3(0., ${vec(ALTO)}[tipo], 0.), 1.);
    // Lo que mediría el objeto en pantalla o, si es menos, el tamaño mínimo: al acercarse crece hasta ser el de verdad.
    vTipo = datos.x;
    vAlto = max(${vec(MINIMO_PX)}[tipo], .5 * alto * (cabeza.y / cabeza.w - pie.y / pie.w)) * t;
    vLado = vAlto + 4.;
    pie.y += vAlto / alto * pie.w;
    pie.z += projectionMatrix[3][2] * .0015; // un poco hacia la cámara, como las aristas, para no pelearse con el suelo
    gl_Position = pie;
    gl_PointSize = vLado * densidad;
   }`,
  fragmentShader: `
   uniform float densidad; uniform vec3 tinta, papel;
   varying float vTipo, vAlto, vLado;
   float caja(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
   float dentro(float d) { return clamp(.5 - d * densidad, 0., 1.); }
   void main() {
    float u = vAlto, d = 1e3, hueco = 1e3, sombra = 1e3;
    vec2 p = vec2(gl_PointCoord.x - .5, .5 - gl_PointCoord.y) * vLado + vec2(0., .5 * vAlto);
    ${FORMAS[variante]}
    // Un filo de papel alrededor, para que se lea encima de las aristas.
    float marca = dentro(d - 1.), a = max(marca, .45 * dentro(sombra));
    if (a < .01) discard;
    vec3 c = mix(papel, tinta, dentro(d) * (1. - dentro(hueco)));
    gl_FragColor = vec4(mix(tinta, c, marca), a);
    #include <colorspace_fragment>
   }`,
  transparent: true, depthWrite: false,
 });
}

/** Las marcas de todos los objetos, en un solo dibujo. No se recorren: qué sale lo decide el sombreador con unos pocos números. */
export class Marcas {
 readonly puntos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

 constructor(trozos: { pegables: Pegable[] }[], t: Terreno, variante?: Variante) {
  this.puntos = new THREE.Points(geometriaMarcas(trozos, t), materialMarcas(trozos.length, variante));
  this.puntos.name = 'marcas';
  this.puntos.renderOrder = 1; // sobre los trazos de las fachadas
  this.puntos.matrixAutoUpdate = false;
  this.puntos.visible = false;
 }

 /** `cerca`, los trozos que ya enseñan sus objetos; `fuerza`, de 0 (a ras de calle, no se ven) a 1; `alto`, el de la pantalla en px CSS. */
 poner(cerca: boolean[], distancia: number, fuerza: number, alto: number, densidad: number) {
  const u = this.puntos.material.uniforms;
  cerca.forEach((si, i) => { u.cerca.value[i] = si ? 1 : 0; });
  u.separacion.value = separacionMarcas(distancia);
  u.fuerza.value = fuerza;
  u.alto.value = alto;
  u.densidad.value = densidad;
  this.puntos.visible = fuerza > 0;
 }

 destruir() { this.puntos.geometry.dispose(); this.puntos.material.dispose(); }
}
