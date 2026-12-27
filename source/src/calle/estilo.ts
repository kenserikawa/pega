// Estilo de viñeta: materiales toon de dos tonos, tinta del tema, luces de semáforo y contornos por postproceso.
import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { materialAristas } from './aristas.ts';
import type { Atlas } from './caras.ts';
import type { EstadoLuces } from './luces.ts';
import { BLANCO, type NombreTema, SUELO, TEMAS } from './temas.ts';
import { ANCHO_TRAZO, CAPA_TRAZOS } from './trazos.ts';

export type Materiales = {
 edificio: THREE.MeshToonMaterial;
 blanco: THREE.MeshToonMaterial;
 muneco: THREE.MeshToonMaterial;
 calzada: THREE.MeshToonMaterial;
 peatonal: THREE.MeshToonMaterial;
 suelo: THREE.MeshToonMaterial;
 cebra: THREE.MeshToonMaterial;
 tinta: THREE.MeshBasicMaterial;
 caras: THREE.MeshBasicMaterial;
 luces: THREE.ShaderMaterial;
 trazos: LineMaterial;
 aristas: LineMaterial;
};

let gradiente: THREE.DataTexture | null = null;
export function dosTonos(): THREE.DataTexture {
 if (gradiente) return gradiente;
 gradiente = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1, THREE.RGBAFormat);
 gradiente.minFilter = gradiente.magFilter = THREE.NearestFilter;
 gradiente.needsUpdate = true;
 return gradiente;
}

const toon = (color: string, desplazar = 0) => new THREE.MeshToonMaterial({
 color, gradientMap: dosTonos(),
 ...(desplazar ? { polygonOffset: true, polygonOffsetFactor: desplazar, polygonOffsetUnits: desplazar } : {}),
});

const ENCENDIDO = ['#ff3b2f', '#f6c453', '#2fd15a', '#ff3b2f', '#38e06a'];
const APAGADO = ['#4a1f1c', '#f7e2b0', '#c4ead0', '#4a1f1c', '#1f4a2c'];

function materialLuces(mascara: THREE.Texture | null): THREE.ShaderMaterial {
 return new THREE.ShaderMaterial({
  uniforms: {
   colores: { value: APAGADO.map(c => new THREE.Color(c)) },
   oscuro: { value: new THREE.Color('#0e0e10') },
   mascara: { value: mascara },
  },
  vertexShader: `
   attribute float canal; varying float vCanal; varying vec2 vUv;
   void main() { vCanal = canal; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
   uniform vec3 colores[5]; uniform vec3 oscuro; uniform sampler2D mascara; varying float vCanal; varying vec2 vUv;
   void main() {
    int i = int(vCanal + 0.5);
    vec3 c = colores[0];
    if (i == 1) c = colores[1]; else if (i == 2) c = colores[2]; else if (i == 3) c = colores[3]; else if (i == 4) c = colores[4];
    gl_FragColor = vec4(mix(oscuro, c, texture2D(mascara, vUv).r), 1.0);
    #include <colorspace_fragment>
   }`,
 });
}

export function crearMateriales(tema: NombreTema, atlas: Atlas): Materiales {
 const t = TEMAS[tema];
 return {
  // El desplazamiento solo se activa desde el aire (Escena.ponerModo), para que no tape media arista.
  edificio: Object.assign(toon(BLANCO), { polygonOffsetFactor: 1.5, polygonOffsetUnits: 1 }),
  blanco: toon(BLANCO),
  muneco: toon('#e2e2e2'), // un punto más oscuro que las fachadas, para que no se pierda delante de una
  calzada: toon(t.calzada), // sin adelantarla: de lejos se vería a través de la acera
  peatonal: toon(t.peatonal, -1),
  suelo: toon(SUELO),
  cebra: toon(BLANCO, -2),
  tinta: new THREE.MeshBasicMaterial({ color: t.tinta }),
  caras: new THREE.MeshBasicMaterial({ map: atlas.textura }),
  luces: materialLuces(atlas.mascaraLuces),
  trazos: new LineMaterial({ color: t.tinta, linewidth: ANCHO_TRAZO, worldUnits: true, fog: true }),
  aristas: materialAristas(t.tinta),
 };
}

/** Cambia de tema tocando solo los colores de los materiales, la luz ambiente y los contornos. */
export function aplicarTema(m: Materiales, tema: NombreTema, extra: { ambiente: THREE.AmbientLight; contornos?: { tinta: THREE.Color } }): void {
 const t = TEMAS[tema];
 m.tinta.color.set(t.tinta);
 m.trazos.color.set(t.tinta);
 m.aristas.color.set(t.tinta);
 extra.contornos?.tinta.set(t.tinta);
 extra.ambiente.color.set(t.sombra);
 m.calzada.color.set(t.calzada);
 m.peatonal.color.set(t.peatonal);
}

export function encenderLuces(m: Materiales, estado: EstadoLuces): void {
 const on = [estado.coches === 'rojo', estado.coches === 'ambar', estado.coches === 'verde', estado.peatones === 'rojo', estado.peatones === 'verde'];
 const colores = m.luces.uniforms.colores.value as THREE.Color[];
 on.forEach((encendida, i) => colores[i].set(encendida ? ENCENDIDO[i] : APAGADO[i]));
}

/**
 * Contornos de viñeta (maqueta v2): una pasada de color, otra de normales con profundidad,
 * y una composición que pinta tinta donde salta la profundidad o la normal. Solo a pie de calle: desde el aire los
 * contornos son las aristas de los edificios (aristas.ts), que ya van en la pasada de color.
 */
export class Contornos {
 tinta: THREE.Color;
 private rtColor: THREE.WebGLRenderTarget | null = null;
 private rtNormal: THREE.WebGLRenderTarget | null = null;
 private normales = new THREE.MeshNormalMaterial();
 private composicion: THREE.ShaderMaterial;
 private plano: THREE.Scene;
 private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
 private tam = new THREE.Vector2();
 /** Una malla normal y otra con huesos (la del muñeco): la pasada de normales usa un programa distinto para cada una. */
 private pruebaNormales = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.normales).add(new THREE.SkinnedMesh(new THREE.PlaneGeometry(1, 1), this.normales));
 /** Cámara que no ve nada (muy por debajo del suelo, mirando hacia abajo): para ensayar solo la sombra. */
 private ciega = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2);

 constructor(tinta: string) {
  this.tinta = new THREE.Color(tinta);
  this.composicion = new THREE.ShaderMaterial({
   uniforms: {
    tColor: { value: null }, tNormal: { value: null }, tDepth: { value: null },
    texel: { value: new THREE.Vector2() }, near: { value: 0.2 }, far: { value: 600 },
    ink: { value: this.tinta }, thick: { value: 1.6 }, fadeNear: { value: 40 }, fadeFar: { value: 200 }, detectar: { value: true },
   },
   vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
   fragmentShader: `
    uniform sampler2D tColor, tNormal, tDepth; uniform vec2 texel; uniform float near, far, thick, fadeNear, fadeFar; uniform vec3 ink; uniform bool detectar; varying vec2 vUv;
    float lin(vec2 uv){ float d = texture2D(tDepth, uv).x; float z = d * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
    vec3 nrm(vec2 uv){ return normalize(texture2D(tNormal, uv).xyz * 2. - 1.); }
    void main(){
     vec4 col = texture2D(tColor, vUv);
     if (!detectar) {
      gl_FragColor = vec4(col.rgb, 1.);
      #include <colorspace_fragment>
      return;
     }
     float z0 = lin(vUv); float w0 = 1. / z0; vec3 n0 = nrm(vUv);
     float e = 0.;
     vec2 o[4]; o[0] = vec2(1., 0.); o[1] = vec2(0., 1.); o[2] = vec2(.7071, .7071); o[3] = vec2(.7071, -.7071);
     for (int i = 0; i < 4; i++) {
      vec2 d = o[i] * texel * thick;
      float za = lin(vUv + d), zb = lin(vUv - d);
      float lap = abs(1. / za + 1. / zb - 2. * w0) / w0;
      e = max(e, smoothstep(.035, .08, lap));
      vec3 na = nrm(vUv + d), nb = nrm(vUv - d);
      e = max(e, smoothstep(.18, .32, 1. - min(dot(na, n0), dot(nb, n0))));
     }
     float fade = 1. - smoothstep(fadeNear, fadeFar, z0);
     gl_FragColor = vec4(mix(col.rgb, ink, e * fade), 1.);
     #include <colorspace_fragment>
    }`,
   depthTest: false, depthWrite: false,
  });
  this.ciega.position.set(0, -1e5, 0);
  this.ciega.lookAt(0, -2e5, 0);
  this.plano = new THREE.Scene();
  this.plano.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.composicion));
 }

 private preparar(w: number, h: number) {
  if (this.rtColor && this.rtColor.width === w && this.rtColor.height === h) return;
  this.rtColor?.dispose(); this.rtNormal?.dispose();
  this.rtColor = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType });
  this.rtNormal = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h) });
 }

 /**
  * Con KHR_parallel_shader_compile, empieza a compilar (sin parar la página) los programas que usará render:
  * la escena en su destino de color y la pasada de normales en el suyo, porque el programa depende del destino.
  * Sin la extensión no hace nada: los compila ensayar, de golpe, como haría el primer dibujo.
  */
 compilar(renderer: THREE.WebGLRenderer, escena: THREE.Scene, camara: THREE.PerspectiveCamera): Promise<unknown> {
  if (!renderer.extensions.has('KHR_parallel_shader_compile')) return Promise.resolve();
  renderer.getDrawingBufferSize(this.tam);
  this.preparar(this.tam.x, this.tam.y);
  const antes = renderer.getRenderTarget();
  try {
   renderer.setRenderTarget(this.rtColor);
   const color = renderer.compileAsync(escena, camara);
   renderer.setRenderTarget(this.rtNormal);
   const normales = renderer.compileAsync(this.pruebaNormales, camara, escena);
   return Promise.all([color, normales]);
  } finally {
   renderer.setRenderTarget(antes);
  }
 }

 /**
  * Ensaya una pasada de render en un destino de 1 × 1 píxel del mismo tipo que el suyo: estrena sus programas
  * sin cambiar lo que se ve en pantalla. «sombra» dibuja solo el mapa de sombras (la escena, con una cámara que no ve nada).
  */
 ensayar(renderer: THREE.WebGLRenderer, escena: THREE.Scene, camara: THREE.PerspectiveCamera, pasada: 'sombra' | 'color' | 'normales') {
  const destino = pasada === 'normales'
   ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1) })
   : new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
  const antes = renderer.getRenderTarget(), fondo = escena.overrideMaterial;
  try {
   renderer.setRenderTarget(destino);
   if (pasada === 'sombra') renderer.render(escena, this.ciega);
   else if (pasada === 'color') renderer.render(escena, camara);
   else {
    camara.layers.disable(CAPA_TRAZOS);
    escena.overrideMaterial = this.normales;
    renderer.render(escena, camara);
   }
  } finally {
   escena.overrideMaterial = fondo;
   camara.layers.enable(CAPA_TRAZOS);
   renderer.setRenderTarget(antes);
   destino.depthTexture?.dispose();
   destino.dispose();
  }
 }

 render(renderer: THREE.WebGLRenderer, escena: THREE.Scene, camara: THREE.PerspectiveCamera, enAire: boolean) {
  renderer.getDrawingBufferSize(this.tam);
  this.preparar(this.tam.x, this.tam.y);
  camara.layers.enable(CAPA_TRAZOS);
  renderer.setRenderTarget(this.rtColor);
  renderer.render(escena, camara);
  if (!enAire) {
   camara.layers.disable(CAPA_TRAZOS);
   const fondo = escena.overrideMaterial;
   escena.overrideMaterial = this.normales;
   renderer.setRenderTarget(this.rtNormal);
   renderer.render(escena, camara);
   escena.overrideMaterial = fondo;
   camara.layers.enable(CAPA_TRAZOS);
  }
  const u = this.composicion.uniforms;
  u.tColor.value = this.rtColor!.texture;
  u.tNormal.value = this.rtNormal!.texture;
  u.tDepth.value = this.rtNormal!.depthTexture;
  u.texel.value.set(1 / this.tam.x, 1 / this.tam.y);
  u.near.value = camara.near; u.far.value = camara.far;
  u.thick.value = 0.8 * renderer.getPixelRatio();
  u.detectar.value = !enAire;
  renderer.setRenderTarget(null);
  renderer.render(this.plano, this.ortho);
 }

 dispose() {
  this.rtColor?.dispose(); this.rtNormal?.dispose();
  this.normales.dispose(); this.composicion.dispose(); this.pruebaNormales.traverse(o => (o as THREE.Mesh).geometry.dispose());
 }
}
