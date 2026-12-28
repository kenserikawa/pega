import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { crearJugador } from '../calle/fisica.ts';
import { poseEncogido, poseReposo } from '../calle/poses.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { Peaton } from '../calle/peaton.ts';
import { Policia } from '../calle/policia.ts';
import { ZONA_PRUEBA as ZONA } from './zonaPrueba.ts';

const g = Muneco.crear(new THREE.MeshToonMaterial());
let r = g.next(); while (!r.done) r = g.next();
const jugador = r.value;
const M = crearMundo(ZONA);
const sitio = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

test('policía: mismo esqueleto y misma malla que el jugador, con gorra en la cabeza y porra en la mano', () => {
 const p = new Policia(jugador), a = { ...crearJugador(M, [48, 48], 0), porra: 0, golpe: 0 };
 p.poner(a, 1 / 60); p.grupo.updateMatrixWorld(true);
 const mallas: THREE.SkinnedMesh[] = [];
 for (const m of [jugador, p.muneco]) m.grupo.traverse(o => { if (o instanceof THREE.SkinnedMesh) mallas.push(o); });
 assert.equal(mallas[0].geometry, mallas[1].geometry);
 assert.notEqual(mallas[0].material, mallas[1].material, 'cada uno se desvanece por su cuenta');
 assert.notEqual(mallas[0].skeleton, mallas[1].skeleton);
 const gorra = p.grupo.getObjectByName('gorra')!, porra = p.grupo.getObjectByName('porra')!;
 assert.equal(gorra.parent!.name, 'cabeza'); assert.equal(porra.parent!.name, 'manoD');
 const alto = new THREE.Box3().setFromObject(gorra);
 assert.ok(alto.min.y > 1.6 && alto.max.y > 1.75 && alto.max.y < 1.95, `${alto.min.y}–${alto.max.y}`);
 assert.ok(sitio(porra).distanceTo(sitio(p.muneco.hueso('manoD'))) < 0.3);
});
test('policía: al llegar levanta la porra por encima del hombro', () => {
 const p = new Policia(jugador), a = crearJugador(M, [48, 48], 0);
 for (let i = 0; i < 30; i++) p.poner({ ...a, porra: 1, golpe: 0 }, 1 / 60);
 p.grupo.updateMatrixWorld(true);
 assert.ok(sitio(p.muneco.hueso('manoD')).y > sitio(p.muneco.hueso('brazoD')).y + 0.1);
});
test('policía: el porrazo baja la mano hasta la altura de quien está en el suelo', () => {
 const p = new Policia(jugador), a = crearJugador(M, [48, 48], 0), alto = (golpe: number) => {
  p.poner({ ...a, porra: 1, golpe }, 1 / 60); p.grupo.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(p.grupo.getObjectByName('porra')!).min.y;
 };
 for (let i = 0; i < 30; i++) alto(0);
 assert.ok(alto(0) > 1.3); assert.ok(alto(1) < 0.9 && alto(1) > 0.05, String(alto(1)));
});
test('jugador: cae y se queda recogido en el suelo, sin hundirse; al recolocarlo está de pie', () => {
 const huesos = ['pelvis', 'pecho', 'cabeza', 'piernaI', 'piernaD', 'pieI', 'pieD', 'manoI', 'manoD'];
 const ver = (k: number) => { jugador.poner(poseEncogido(poseReposo(0), k, 0)); jugador.colocar([0, 0, 0], 0.7, k); jugador.grupo.updateMatrixWorld(true); return huesos.map(h => sitio(jugador.hueso(h))); };
 const suelo = ver(1);
 assert.ok(suelo.every(v => v.y > 0.03 && v.y < 0.5), suelo.map(v => v.y.toFixed(2)).join());
 assert.ok(suelo.every(v => Math.hypot(v.x, v.z) < 0.75), 'hecho un ovillo');
 assert.ok(suelo[7].distanceTo(suelo[2]) < 0.4 && suelo[8].distanceTo(suelo[2]) < 0.4, 'las manos cubren la cabeza');
 assert.ok(ver(0)[2].y > 1.4);
});
test('transeúnte: el mismo cuerpo, con el móvil en la oreja al llamar, y la porra solo si es secreta', () => {
 const p = new Peaton(jugador, 1), a = crearJugador(M, [48, 48], 0);
 const ver = (x: object) => { for (let i = 0; i < 30; i++) p.poner({ ...a, ...x }, 1 / 60, new THREE.PerspectiveCamera()); p.grupo.updateMatrixWorld(true); };
 const visible = (n: string) => p.grupo.getObjectByName(n)!.visible;
 ver({ animo: 'pasea', telefono: 0 });
 assert.deepEqual(['marca', 'movil', 'porra'].map(visible), [false, false, false]);
 ver({ animo: 'visto', telefono: 0 }); assert.equal(visible('marca'), true);
 ver({ animo: 'llama', telefono: 1 }); assert.equal(visible('movil'), true);
 assert.ok(sitio(p.muneco.hueso('manoD')).distanceTo(sitio(p.muneco.hueso('cabeza'))) < 0.3, 'la mano, en la oreja');
 ver({ porra: 1, golpe: 0 }); assert.deepEqual(['marca', 'movil', 'porra'].map(visible), [true, false, true]);
});
test('signos: sobre la cabeza se lee lo que piensa cada uno', () => {
 const p = new Peaton(jugador, 0), a = crearJugador(M, [48, 48], 0), camara = new THREE.PerspectiveCamera();
 camara.position.set(48, 1.7, 62); camara.lookAt(48, 1.7, 48);
 const ver = (x: object, s = 0.5) => { for (let t = 0; t < s; t += 1 / 60) p.poner({ ...a, ...x }, 1 / 60, camara); return p.signo; };
 assert.equal(ver({ animo: 'pasea', nota: 0 }), null);
 assert.equal(ver({ animo: 'pasea', nota: 0.4 }), '?', 'sospecha');
 assert.equal(ver({ animo: 'visto', nota: 1 }, 0.05), '!');
 const marca = p.grupo.getObjectByName('marca')!, alto = () => marca.scale.y;
 const salto = alto(); ver({ animo: 'visto', nota: 1 });
 assert.ok(salto > alto() * 1.1, 'aparece de golpe, más grande');
 assert.ok(alto() > 1.8, 'a 14 m se agranda para que se lea');
 p.grupo.updateMatrixWorld(true);
 const mira = new THREE.Vector3(0, 0, 1).applyQuaternion(marca.getWorldQuaternion(new THREE.Quaternion()));
 assert.ok(mira.dot(camara.getWorldDirection(new THREE.Vector3())) < -0.99, 'siempre de frente a la cámara');
 assert.equal(ver({ animo: 'llama', nota: 1, telefono: 1 }), 'telefono');
 assert.equal(ver({ animo: 'pasa', nota: 1 }), '…');
 assert.equal(ver({ animo: 'pasa', nota: 1 }, 2), null, 'y se va');
 assert.equal(ver({ porra: 0.5, golpe: 0 }), '!', 'el secreta');
});

test('la figura de quien se fue sirve para cualquier otro: se viste de él y empieza de cero', () => {
 const camara = new THREE.PerspectiveCamera(), a = crearJugador(M, [48, 48], 0), p = new Peaton(jugador, 1);
 void p.muneco.reflejo;
 p.poner({ ...a, animo: 'visto' }, 0.1, camara);
 assert.equal(p.signo, '!');
 /** Lo que se dibuja: cada malla visible, su forma y de qué hueso cuelga; con su reflejo. */
 const visto = (x: Peaton) => { const r: string[] = []; x.grupo.traverseVisible(o => { if (o instanceof THREE.Mesh) r.push(`${o.name} ${o.geometry.uuid} ${o.parent!.name}`); }); return r.sort(); };
 for (let n = 2; n < 60; n++) {
  p.estrenar(n);
  const nuevo = new Peaton(jugador, n);
  void nuevo.muneco.reflejo;
  assert.equal(p.numero, n);
  assert.equal(p.signo, null);
  assert.deepEqual(p.figura, nuevo.figura);
  assert.equal(p.grupo.getObjectByName('marca')!.visible, false);
  for (const x of [p, nuevo]) x.poner({ ...a, animo: 'pasea' }, 0.1, camara);
  assert.deepEqual([p.muneco.talla, p.muneco.fondo], [nuevo.muneco.talla, nuevo.muneco.fondo]);
  assert.deepEqual(visto(p), visto(nuevo), `la figura ${n}`);
 }
});
