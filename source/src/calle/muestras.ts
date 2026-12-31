// Un objeto escondido con cada clase de material que solo aparece jugando (graffiti, póster, marco, signos…). Three.js compila
// un programa por clase de material: teniéndolos en la escena al preparar la calle, ninguno se compila a mitad de partida.
import * as THREE from 'three';
import { despejable } from './despeje.ts';
import { LineaBorde } from './dibujoVertical.ts';
import { dosTonos } from './estilo.ts';
import { crearMarco } from './marco.ts';
import { materialPoster } from './posteres.ts';
import { CAPA_TRAZOS } from './trazos.ts';

export function crearMuestras(): THREE.Group {
 const g = new THREE.Group(), plano = new THREE.PlaneGeometry(0.01, 0.01);
 g.name = 'muestras';
 g.visible = false;
 const map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
 map.needsUpdate = true;
 const gradientMap = dosTonos();
 for (const m of [
  new THREE.MeshToonMaterial({ map, gradientMap, transparent: true, depthWrite: false }), // el graffiti y la vista previa del póster
  new THREE.MeshToonMaterial({ map, gradientMap }),                                       // el póster mientras se pega
  despejable(new THREE.MeshToonMaterial({ map, gradientMap })),                           // las pegatinas en postes y señales
  new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),                  // la cola y su brillo
  new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),                                // los signos sobre la gente
 ]) {
  const x = new THREE.Mesh(plano, m);
  x.layers.set(CAPA_TRAZOS);
  x.receiveShadow = true;
  g.add(x);
 }
 const posteres = new THREE.InstancedMesh(plano, materialPoster(map), 1); // los pósters pegados: si no había ninguno, el primero puede llegar de otro
 posteres.receiveShadow = true;
 const borde = new LineaBorde().malla;
 borde.visible = true;
 g.add(posteres, crearMarco({ ancho: 1, alto: 1 }), borde);
 return g;
}

export function soltarMuestras(g: THREE.Group): void {
 g.removeFromParent();
 for (const x of g.children as THREE.Mesh[]) {
  x.geometry.dispose();
  if (x instanceof THREE.InstancedMesh) x.dispose();
  const m = x.material as THREE.MeshBasicMaterial;
  m.map?.dispose();
  m.dispose();
 }
}
