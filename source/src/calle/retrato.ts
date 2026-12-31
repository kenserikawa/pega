// El retrato del expediente: el muñeco del jugador, con lo que lleva puesto, de frente y algo de tres cuartos. Se hace una vez, con el mismo
// renderer de la calle y en un destino aparte: otro contexto de WebGL, en el móvil, puede dejar sin el primero.
import * as THREE from 'three';
import { Puesto } from './atuendo.ts';
import { Contornos } from './estilo.ts';
import { FOTO, recortar } from './expediente.ts';
import { figurasDe } from './figuras.ts';
import type { Muneco } from './muneco.ts';
import { PAPEL, SOMBRA, TINTA } from './paleta.ts';
import { poseReposo } from './poses.ts';

const GIRO = 0.55;      // rad que se vuelve hacia su izquierda
/** De cuerpo entero, para probarse la ropa: de los pies al banderín, con la misma proporción que la foto. */
const ENTERO = { desde: -0.08, hasta: 2.52 };
const LEJOS = 9;        // m a la cámara: de lejos y con poco ángulo, para que las líneas de medir valgan
const TRAZO = 2.4;      // px del contorno

export function retratar(renderer: THREE.WebGLRenderer, jugador: Muneco, material: THREE.MeshToonMaterial, aspecto: string): HTMLCanvasElement {
 const { ancho, alto, desde, hasta } = FOTO, figuras = figurasDe(jugador), escena = new THREE.Scene();
 const cuerpo = material.clone(), cosas = figuras.cosas.clone(), muneco = jugador.gemelo(cuerpo);
 cuerpo.opacity = 1;
 muneco.hueso('pecho').add(new THREE.Mesh(figuras.complemento(1)!.geometria, cosas));
 new Puesto(muneco, figuras, cosas, false).poner(aspecto);
 muneco.poner(poseReposo(10));
 muneco.colocar([0, 0, 0], GIRO);
 const luz = new THREE.DirectionalLight('#ffffff', 0.55 * Math.PI);
 luz.position.set(-6, 3, 2.5);
 // el tono de la sombra es el de la calle
 escena.add(muneco.grupo, luz, new THREE.AmbientLight(SOMBRA, Math.PI));
 const medio = (desde + hasta) / 2, camara = new THREE.PerspectiveCamera(2 * Math.atan((hasta - desde) / 2 / LEJOS) * THREE.MathUtils.RAD2DEG, ancho / alto, LEJOS - 2, LEJOS + 2);
 camara.position.set(0, medio, LEJOS);
 camara.lookAt(0, medio, 0);

 // En sRGB los codifica la tarjeta al escribir: se leen ya como se ven.
 const destino = new THREE.WebGLRenderTarget(ancho, alto, { colorSpace: THREE.SRGBColorSpace, samples: 4 }), contornos = new Contornos(TINTA);
 const antes = renderer.getRenderTarget(), opaco = renderer.getClearAlpha(), color = new Uint8Array(ancho * alto * 4), mascara = new Uint8Array(ancho * alto * 4);
 try {
  escena.background = new THREE.Color(PAPEL);
  contornos.render(renderer, escena, camara, false, { a: destino, trazo: TRAZO });
  renderer.readRenderTargetPixels(destino, 0, 0, ancho, alto, color);
  escena.background = null;
  renderer.setClearAlpha(0);
  renderer.setRenderTarget(destino);
  renderer.clear();
  renderer.render(escena, camara);
  renderer.readRenderTargetPixels(destino, 0, 0, ancho, alto, mascara);
 } finally {
  renderer.setClearAlpha(opaco);
  renderer.setRenderTarget(antes);
  contornos.dispose(); destino.dispose(); muneco.dispose(); cuerpo.dispose(); cosas.dispose();
 }
 const lienzo = document.createElement('canvas');
 lienzo.width = ancho; lienzo.height = alto;
 lienzo.getContext('2d')!.putImageData(new ImageData(recortar(color, mascara, ancho, alto), ancho, alto), 0, 0);
 return lienzo;
}

/** El muñeco de cuerpo entero, para probarse la ropa y darle la vuelta: se monta una vez y al girarlo solo se dibuja (un pase y una lectura), sobre el mismo lienzo. */
export class Probador {
 static readonly ANCHO = 376;
 static readonly ALTO = 640;
 readonly lienzo = document.createElement('canvas');
 private escena = new THREE.Scene();
 private camara: THREE.PerspectiveCamera;
 private cuerpo: THREE.MeshToonMaterial;
 private cosas: THREE.Material;
 private muneco: Muneco;
 private puesto: Puesto;
 private destino = new THREE.WebGLRenderTarget(Probador.ANCHO, Probador.ALTO, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
 private contornos = new Contornos(TINTA);
 private leido = new Uint8Array(Probador.ANCHO * Probador.ALTO * 4);
 private imagen = new ImageData(Probador.ANCHO, Probador.ALTO);

 constructor(jugador: Muneco, material: THREE.MeshToonMaterial) {
  const figuras = figurasDe(jugador), { desde, hasta } = ENTERO, medio = (desde + hasta) / 2;
  this.cuerpo = material.clone(); this.cosas = figuras.cosas.clone(); this.muneco = jugador.gemelo(this.cuerpo);
  this.cuerpo.opacity = 1;
  this.muneco.hueso('pecho').add(new THREE.Mesh(figuras.complemento(1)!.geometria, this.cosas));
  this.puesto = new Puesto(this.muneco, figuras, this.cosas, false);
  this.muneco.poner(poseReposo(10));
  const luz = new THREE.DirectionalLight('#ffffff', 0.55 * Math.PI);
  luz.position.set(-6, 3, 2.5);
  this.escena.add(this.muneco.grupo, luz, new THREE.AmbientLight(SOMBRA, Math.PI));
  this.escena.background = new THREE.Color(PAPEL);
  this.camara = new THREE.PerspectiveCamera(2 * Math.atan((hasta - desde) / 2 / LEJOS) * THREE.MathUtils.RAD2DEG, Probador.ANCHO / Probador.ALTO, LEJOS - 2, LEJOS + 2);
  this.camara.position.set(0, medio, LEJOS);
  this.camara.lookAt(0, medio, 0);
  this.lienzo.width = Probador.ANCHO; this.lienzo.height = Probador.ALTO;
 }

 /** Lo dibuja con `aspecto` y vuelto `giro` rad. La luz no gira con él. */
 pintar(renderer: THREE.WebGLRenderer, aspecto: string, giro: number): HTMLCanvasElement {
  const { ANCHO: w, ALTO: h } = Probador, antes = renderer.getRenderTarget();
  this.puesto.poner(aspecto);
  this.muneco.colocar([0, 0, 0], giro);
  try {
   this.contornos.render(renderer, this.escena, this.camara, false, { a: this.destino, trazo: TRAZO });
   renderer.readRenderTargetPixels(this.destino, 0, 0, w, h, this.leido);
  } finally { renderer.setRenderTarget(antes); }
  // La tarjeta lo da de abajo arriba.
  for (let y = 0; y < h; y++) this.imagen.data.set(this.leido.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  this.lienzo.getContext('2d')!.putImageData(this.imagen, 0, 0);
  return this.lienzo;
 }

 dispose() { this.contornos.dispose(); this.destino.dispose(); this.muneco.dispose(); this.cuerpo.dispose(); this.cosas.dispose(); }
}
