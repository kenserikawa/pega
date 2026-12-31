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
