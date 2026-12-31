import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { crearJugador } from '../calle/fisica.ts';
import { poseEncogido, poseReposo } from '../calle/poses.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { Peaton } from '../calle/peaton.ts';
import { Policia } from '../calle/policia.ts';
import { tramos } from '../calle/pared.ts';
import { crearEscalera } from '../calle/vertical.ts';
import { caja4, edificio, ZONA_PRUEBA as ZONA } from './zonaPrueba.ts';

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
test('policía y secreta: por una escalera vertical van agarrados con las dos manos, y por una en zigzag andan; sin la porra', () => {
 const w = crearMundo({ ...ZONA, edificios: [edificio('alto', caja4(50, 50, 60, 60), 16)] }), t = tramos(w.celdas.values().next().value!.edificios[0], w.terreno).find(x => x.normal[1] < -0.9)!, e = crearEscalera(w, t, 5, 'vertical')!, zigzag = crearEscalera(w, t, 5)!;
 const a = { ...crearJugador(w, e.pie, 0), porra: 1, golpe: 0, sube: { e, sube: true, t: 5 } }, camara = new THREE.PerspectiveCamera();
 const policia = new Policia(jugador), secreta = new Peaton(jugador, 3);
 const pinta: [Policia | Peaton, (sube: boolean) => void][] = [[policia, x => policia.poner({ ...a, sube: x ? a.sube : undefined }, 1 / 60)], [secreta, x => secreta.poner({ ...a, sube: x ? a.sube : undefined }, 1 / 60, camara)]];
 for (const [q, poner] of pinta) {
  let arriba = 0;
  for (let k = 0; k < 20; k++) { a.sube.t = 4 + k / 10; poner(true); q.grupo.updateMatrixWorld(true); if (['manoI', 'manoD'].every(h => sitio(q.muneco.hueso(h)).y > sitio(q.muneco.hueso('brazoI')).y - 0.15)) arriba++; }
  assert.equal(arriba, 20, q.grupo.name);
  assert.equal(q.grupo.getObjectByName('porra')!.visible, false, q.grupo.name);
  a.sube = { ...a.sube, e: zigzag };
  for (let k = 0; k < 20; k++) { a.sube.t = 4 + k / 10; poner(true); q.grupo.updateMatrixWorld(true); assert.ok(['manoI', 'manoD'].every(h => sitio(q.muneco.hueso(h)).y < sitio(q.muneco.hueso('brazoI')).y), 'las manos, abajo'); }
  assert.equal(q.grupo.getObjectByName('porra')!.visible, false, q.grupo.name);
  a.sube = { ...a.sube, e };
  poner(false);
  assert.equal(q.grupo.getObjectByName('porra')!.visible, true, q.grupo.name);
 }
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

const ALREDEDOR = { suelo: () => 0, apartar: (_: unknown, q: [number, number]) => q };
test('transeúnte inconsciente: cae con física, se queda en el suelo y se levanta sin saltos', () => {
 const p = new Peaton(jugador, 3), camara = new THREE.PerspectiveCamera(), a = { ...crearJugador(M, [48, 48], 0), y: 0 };
 const huesos = ['pelvis', 'cabeza', 'pieI', 'pieD', 'manoI', 'manoD'], ver = () => { p.grupo.updateMatrixWorld(true); return huesos.map(h => sitio(p.muneco.hueso(h))); };
 let antes: THREE.Vector3[] | null = null, salto = 0;
 const poner = (x: object, s: number) => { for (let t = 0; t < s; t += 1 / 60) { p.poner({ ...a, ...x }, 1 / 60, camara, true, ALREDEDOR); const h = ver(); if (antes) h.forEach((v, i) => { salto = Math.max(salto, v.distanceTo(antes![i])); }); antes = h; } };
 poner({ animo: 'pasea' }, 0.3);
 poner({ animo: 'caido', empujon: [0, 4] }, 5);
 assert.ok(ver().every(v => v.y > -0.05 && v.y < 0.6), ver().map(v => v.y.toFixed(2)).join());
 const d = p.cuerpo!;
 assert.ok(d.p[1] > 48.3, 'lo lleva el golpe'); assert.equal(d.moviendose, false);
 assert.equal(p.signo, 'mareo');
 for (let k = 0; k < 1; k += 1 / 126) poner({ animo: 'caido', p: d.p, rumbo: d.rumbo, levanta: k }, 1 / 60);
 poner({ animo: 'pasea', p: d.p, rumbo: d.rumbo }, 0.5);
 assert.ok(ver()[1].y > 1.4 * p.figura.talla, 'de pie'); assert.equal(p.cuerpo, null);
 assert.ok(salto < 0.3, `da un salto de ${salto.toFixed(2)} m`);
});
test('transeúnte inconsciente sin física: también acaba en el suelo y en pie', () => {
 const p = new Peaton(jugador, 4), camara = new THREE.PerspectiveCamera(), a = { ...crearJugador(M, [48, 48], 0), y: 0 };
 const poner = (x: object, n = 60) => { for (let i = 0; i < n; i++) p.poner({ ...a, ...x }, 1 / 60, camara); p.grupo.updateMatrixWorld(true); return sitio(p.muneco.hueso('cabeza')).y; };
 assert.ok(poner({ animo: 'caido', empujon: [0, 4] }) < 0.5);
 poner({ animo: 'caido', levanta: 0.5 }); assert.ok(poner({ animo: 'pasea' }) > 1.35);
});
test('transeúnte confuso: se tambalea con las manos en la cabeza, y lo dice su signo', () => {
 const p = new Peaton(jugador, 5), a = crearJugador(M, [48, 48], 0), camara = new THREE.PerspectiveCamera();
 const mano = (x: object) => { for (let i = 0; i < 40; i++) p.poner({ ...a, ...x }, 1 / 60, camara); p.grupo.updateMatrixWorld(true); return sitio(p.muneco.hueso('manoD')).y; };
 const abajo = mano({ animo: 'pasea' });
 assert.ok(mano({ animo: 'confuso', aturdido: 3 }) > abajo + 0.4); assert.equal(p.signo, 'mareo');
 assert.ok(mano({ animo: 'pasea' }) < abajo + 0.05); assert.equal(p.signo, null);
});
test('policía tumbado: cae con física como cualquiera y se levanta', () => {
 const p = new Policia(jugador), a = { ...crearJugador(M, [48, 48], 0), y: 0, porra: 0, golpe: 0 };
 const cabeza = () => { p.grupo.updateMatrixWorld(true); return sitio(p.muneco.hueso('cabeza')).y; };
 for (let i = 0; i < 20; i++) p.poner(a, 1 / 60);
 for (let i = 0; i < 300; i++) p.poner({ ...a, aturdido: 9, tirado: true, empujon: [0, 4] }, 1 / 60, null, ALREDEDOR);
 assert.ok(cabeza() < 0.5); assert.ok(p.cuerpo!.p[1] > 48.3);
 for (let k = 0; k < 1; k += 1 / 126) p.poner({ ...a, aturdido: 1, tirado: true, levanta: k }, 1 / 60);
 for (let i = 0; i < 30; i++) p.poner(a, 1 / 60);
 assert.ok(cabeza() > 1.35); assert.equal(p.cuerpo, null);
});
test('el secreta también cae', () => {
 const p = new Peaton(jugador, 6), a = { ...crearJugador(M, [48, 48], 0), y: 0, porra: 1, golpe: 0 }, camara = new THREE.PerspectiveCamera();
 for (let i = 0; i < 300; i++) p.poner({ ...a, aturdido: 9, tirado: true, empujon: [0, 4] }, 1 / 60, camara, true, ALREDEDOR);
 p.grupo.updateMatrixWorld(true); assert.ok(sitio(p.muneco.hueso('cabeza')).y < 0.5); assert.equal(p.signo, 'mareo');
});
