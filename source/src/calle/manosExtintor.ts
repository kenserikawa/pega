// Lo que tiene entre manos mientras le monta la válvula al extintor o le echa un bote: el extintor deja la cadera y va delante, y la válvula o el
// bote, a la mano que trabaja. Lo usan la escena y la página de herramientas/animaciones: una sola manera de colocarlo.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.ts';
import type { Labor } from './extintor.ts';
import { formaBote, formaValvula } from './extintorForma.ts';
import type { Muneco } from './muneco.ts';
import { faseMontar, faseRecargar, pesoLabor } from './poses.ts';

const { cadera: CADERA, tamanoValvula, botesCalle: { tamano: tamanoBote }, animacion: { giro: GIRO, rodea: RODEA, montar: M, recargar: R } } = AJUSTES.extintor;
const G = Math.PI / 180, Y = new THREE.Vector3(0, 1, 0), DERECHO = new THREE.Quaternion();
const cadera = new THREE.Vector3(), sitio = new THREE.Vector3(), puno = new THREE.Vector3(), giro = new THREE.Quaternion(), euler = new THREE.Euler();

/** Hacia dónde mira el cuerpo, que iba a `rumbo`: se pone de perfil a la cámara, por su derecha (`lado` 1) o su izquierda, para que la espalda no tape las manos. */
export function rumboLabor(k: number, rumbo: number, camara: number, lado: 1 | -1 = 1): number {
 const falta = camara - lado * GIRO * G - rumbo;
 return rumbo + Math.atan2(Math.sin(falta), Math.cos(falta)) * pesoLabor(k);
}
/** Con «reducir movimiento», la postura del medio y nada más; sin haber empezado (se está moviendo), ninguna. */
export const avanceVisto = (hecho: number, quieto: boolean): number => (quieto && hecho > 0 ? 0.5 : hecho);

export class ManosExtintor {
 /** La válvula o el bote: una malla, que cambia de forma. Comparte el material del extintor, que ya se desvanece con el muñeco. */
 readonly cosa: THREE.Mesh;
 private muneco: Muneco;
 private extintor: THREE.Mesh;
 private formas = { montar: formaValvula(), recargar: formaBote() };

 constructor(muneco: Muneco, extintor: THREE.Mesh) {
  this.muneco = muneco; this.extintor = extintor;
  this.cosa = new THREE.Mesh(this.formas.montar, extintor.material);
  this.cosa.name = 'enMano'; this.cosa.castShadow = true; this.cosa.visible = false;
  muneco.llevar('manoD', this.cosa);
  muneco.grupo.add(this.cosa);
 }

 /** Los coloca con `k` (de 0 a 1) de la labor hecho. `lado`, como en `poseLabor`. Después de `muneco.poner` y `colocar`. */
 poner(que: Labor['que'], k: number, lado: 1 | -1 = 1): void {
  const { extintor: x, cosa: c } = this, { grupo } = this.muneco, peso = pesoLabor(k), [sujeta, trabaja] = lado === 1 ? (['I', 'D'] as const) : (['D', 'I'] as const);
  const de = (v: THREE.Vector3, [a, b, c]: readonly number[]) => v.set(a, b, lado * c);
  grupo.add(x);
  grupo.updateMatrixWorld(true);
  // De la cadera, que se mueve con el cuerpo, a su sitio.
  const pelvis = this.muneco.hueso('pelvis');
  cadera.set(...CADERA).applyQuaternion(pelvis.quaternion).add(pelvis.position);
  if (que === 'montar') de(sitio, M.suelo);
  else this.muneco.puno(sujeta, sitio).add(de(puno, R.agarre));
  x.position.lerpVectors(cadera, sitio, peso).addScaledVector(puno.fromArray(RODEA), Math.sin(Math.PI * peso)); // sin cruzar la pierna
  x.quaternion.slerpQuaternions(pelvis.quaternion, DERECHO, peso);

  c.geometry = this.formas[que];
  this.muneco.puno(trabaja, puno);
  let tamano: number;
  if (que === 'montar') {
   const f = faseMontar(k);
   tamano = tamanoValvula * f.fuera;
   // De la mano a la boca; ahí se enrosca, baja lo que mide la rosca y se queda puesta.
   c.position.fromArray(M.valvula).add(puno);
   sitio.set(0, M.alto - M.rosca * f.enroscada, 0).applyQuaternion(x.quaternion).add(x.position);
   c.position.lerp(sitio, f.puesta);
   c.quaternion.copy(x.quaternion).multiply(giro.setFromAxisAngle(Y, -lado * f.angulo));
  } else {
   const f = faseRecargar(k);
   tamano = tamanoBote * f.fuera;
   // Agarrado por el medio, y boca abajo hacia el extintor.
   c.quaternion.setFromEuler(euler.set(0, lado * R.haciaDentro * G * f.vuelca, -(R.vuelca * f.vuelca + R.vaivenBote * f.vaiven) * G, 'YXZ'));
   c.position.set(0, -R.asido * tamano, 0).applyQuaternion(c.quaternion).add(puno);
  }
  c.visible = tamano > 0;
  c.scale.setScalar(tamano || 1);
 }

 /** Fuera de las manos. El extintor lo recoge quien lo lleva. */
 quitar(): void { this.cosa.visible = false; }

 dispose(): void { this.muneco.soltar(this.cosa); for (const g of Object.values(this.formas)) g.dispose(); }
}
