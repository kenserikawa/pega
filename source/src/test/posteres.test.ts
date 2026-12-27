import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Zona } from '../../datos/lib/tipos.ts';
import type { Poster } from '../calle/guardado.ts';
import { CAPA, SEPARACION, tramos } from '../calle/pared.ts';
import { Brazo } from '../calle/brazo.ts';
import { poseReposo } from '../calle/poses.ts';
import { capas, type FabricaHoja, Posteres } from '../calle/posteres.ts';

const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [
  { id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 },
  { id: 'corto', planta: [[100, 100], [100.5, 100], [100.5, 110], [100, 110], [100, 100]], plantas: 3, altura: 9.6 },
 ],
 calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
};
const PNG = 'data:image/png;base64,AAAA';

function nuevo() {
 const raiz = new THREE.Group();
 const fabrica: FabricaHoja = () => ({ textura: new THREE.Texture(), dispose() {} });
 const p = new Posteres(raiz, ZONA.edificios, '#1f3fae', fabrica, () => {});
 return { raiz, p };
}

const A: Poster = { id: 'pa', firma: 'f1', edificio: 'e', tramo: 0, s: 5, y: 1.5, giro: 0, fecha: '2026-12-27T10:00:00.000Z' };
const B: Poster = { ...A, id: 'pb', s: 5.2 }; // solapa con A
const instancias = (raiz: THREE.Group) => raiz.children.filter((x): x is THREE.InstancedMesh => x instanceof THREE.InstancedMesh);
test('capas: el que se solapa con uno anterior va una capa más fuera', () => {
 assert.deepEqual([...capas([A, B, { ...A, id: 'pc', s: 8 }])], [['pa', 0], ['pb', 1], ['pc', 0]]);
});
test('capas: en una cadena de solapes cada uno queda por encima del anterior que tapa', () => {
 // C solo toca a B, pero B ya está en la capa 1: C tiene que ir a la 2 para no parpadear con B.
 const r = capas([A, { ...A, id: 'pb', s: 5.4 }, { ...A, id: 'pc', s: 5.8 }]);
 assert.deepEqual([...r], [['pa', 0], ['pb', 1], ['pc', 2]]);
});
test('capas: con el giro de ±3°, a 62 cm todavía se tocan; a 64 cm ya no', () => {
 assert.deepEqual([...capas([{ ...A, giro: 0.05 }, { ...A, id: 'pb', s: 5.62, giro: -0.05 }])], [['pa', 0], ['pb', 1]]);
 assert.deepEqual([...capas([A, { ...A, id: 'pb', s: 5.64 }])], [['pa', 0], ['pb', 0]]);
});
test('capas: en otro tramo no se solapan', () => {
 assert.deepEqual([...capas([A, { ...A, id: 'pb', tramo: 1 }])], [['pa', 0], ['pb', 0]]);
});
test('sin bajar a la calle no se monta nada', () => {
 const { raiz, p } = nuevo(); p.poner([A], { f1: PNG });
 assert.equal(raiz.children.length, 0);
});
test('una malla por firma, cada póster en su sitio y el solapado más fuera', () => {
 const { raiz, p } = nuevo(); p.poner([A, B], { f1: PNG }); p.ver([55, 48]);
 const [m] = instancias(raiz);
 assert.equal(instancias(raiz).length, 1); assert.equal(m.count, 2);
 const pos = (i: number) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(m.instanceMatrix.array, i * 16));
 // instanceMatrix es Float32Array: a 50 m del origen la precisión es de unos 4e-6 m.
 assert.ok(pos(0).distanceTo(new THREE.Vector3(55, 1.5, 50 - SEPARACION)) < 1e-5);
 assert.ok(Math.abs(pos(1).z - (50 - SEPARACION - CAPA)) < 1e-5);
});
test('el póster mira hacia fuera de la pared', () => {
 const { raiz, p } = nuevo(); p.poner([{ ...A, tramo: 1 }], { f1: PNG }); p.ver([62, 55]);
 const [m] = instancias(raiz);
 const giro = new THREE.Matrix4().fromArray(m.instanceMatrix.array, 0);
 const n = new THREE.Vector3(0, 0, 1).transformDirection(giro);
 assert.ok(n.distanceTo(new THREE.Vector3(1, 0, 0)) < 1e-6, `${n.toArray()}`);
});
test('desde el aire o a más de 150 m no se ven', () => {
 const { raiz, p } = nuevo(); p.poner([A], { f1: PNG }); p.ver([55, 48]);
 p.ver(null); assert.equal(instancias(raiz)[0].visible, false);
 p.ver([55, 48]); assert.equal(instancias(raiz)[0].visible, true);
 p.ver([55, 250]); assert.equal(instancias(raiz)[0].visible, false);
});
test('un póster sin pared, o que ya no cabe, no se muestra', () => {
 const { raiz, p } = nuevo();
 p.poner([A, { ...B, id: 'px', edificio: 'nadie' }, { ...B, id: 'py', s: 9.9 }], { f1: PNG }); p.ver([55, 48]);
 assert.equal(instancias(raiz)[0].count, 1);
});
test('quitar uno y quitarlos todos', () => {
 const { raiz, p } = nuevo(); p.poner([A, B], { f1: PNG }); p.ver([55, 48]);
 p.poner([A], { f1: PNG }); assert.equal(instancias(raiz)[0].count, 1);
 p.poner([], {}); assert.equal(instancias(raiz).length, 0);
});
test('tocado: el de encima', () => {
 const { p } = nuevo(); p.poner([A, B], { f1: PNG }); p.ver([55, 48]);
 const r = new THREE.Raycaster(new THREE.Vector3(55.1, 1.5, 47), new THREE.Vector3(0, 0, 1));
 assert.equal(p.tocado(r)?.id, 'pb');
});
test('tocado: sin póster delante, nada; oculto desde el aire, nada', () => {
 const { p } = nuevo(); p.poner([A], { f1: PNG }); p.ver([55, 48]);
 assert.equal(p.tocado(new THREE.Raycaster(new THREE.Vector3(58, 1.5, 47), new THREE.Vector3(0, 0, 1))), null);
 p.ver(null);
 assert.equal(p.tocado(new THREE.Raycaster(new THREE.Vector3(55, 1.5, 47), new THREE.Vector3(0, 0, 1))), null);
});
test('pegar animado: bloquea 2 s y a los 6 s queda en su malla', () => {
 const { raiz, p } = nuevo(); p.poner([], { f1: PNG }); p.ver([55, 48]);
 p.pegar(A, PNG, true);
 assert.equal(p.animar(1000), true); assert.equal(p.bloquea, true);
 p.animar(3100); assert.equal(p.bloquea, false);
 assert.equal(p.animar(7000), false);
 assert.equal(instancias(raiz)[0].count, 1);
 p.poner([A], { f1: PNG }); assert.equal(instancias(raiz)[0].count, 1);
});
test('subir al aire en mitad de la animación deja el póster pegado y seco', () => {
 const { raiz, p } = nuevo(); p.poner([], { f1: PNG }); p.ver([55, 48]);
 p.pegar(A, PNG, true); p.animar(1000); p.ver(null);
 assert.equal(p.bloquea, false); assert.equal(p.animar(1100), false);
 p.ver([55, 48]); assert.equal(instancias(raiz)[0].count, 1);
});
test('pegar sin animar va directo a su malla', () => {
 const { raiz, p } = nuevo(); p.poner([], { f1: PNG }); p.ver([55, 48]);
 p.pegar(A, PNG, false); assert.equal(p.bloquea, false); assert.equal(instancias(raiz)[0].count, 1);
});
test('mientras se anima, poner() con su id no lo duplica, y sin él lo quita', () => {
 const { raiz, p } = nuevo(); p.poner([], { f1: PNG }); p.ver([55, 48]);
 p.pegar(A, PNG, true); p.animar(0);
 p.poner([A], { f1: PNG }); assert.equal(instancias(raiz).length, 0);
 p.poner([], { f1: PNG }); assert.equal(p.animar(100), false); assert.equal(instancias(raiz).length, 0);
});
test('pegar otro mientras el anterior se seca deja los dos', () => {
 const { raiz, p } = nuevo(); p.poner([], { f1: PNG }); p.ver([55, 48]);
 p.pegar(A, PNG, true); p.animar(0); p.animar(2500);
 p.pegar({ ...A, id: 'pc', s: 8 }, PNG, true); p.animar(2600); p.animar(8600);
 assert.equal(instancias(raiz)[0].count, 2);
});
test('el póster que se seca también se puede tocar', () => {
 const { p } = nuevo(); p.poner([], { f1: PNG }); p.ver([55, 48]);
 p.pegar(A, PNG, true); p.animar(0); p.animar(3000);
 const r = new THREE.Raycaster(new THREE.Vector3(55, 1.5, 47), new THREE.Vector3(0, 0, 1));
 assert.equal(p.tocado(r)?.id, 'pa');
});
test('previa: se ve en su sitio sin ser un póster, y null la quita', () => {
 const { raiz, p } = nuevo(); p.poner([A], { f1: PNG }); p.ver([55, 48]);
 const antes = raiz.children.length, tramo = tramos(ZONA.edificios[0])[0];
 p.previa({ sitio: { tramo, s: 8, y: 1.5 }, firma: 'f2', imagen: PNG });
 assert.equal(raiz.children.length, antes + 1);
 const v = raiz.getObjectByName('previa')!;
 assert.ok(Math.abs(v.position.x - 58) < 1e-6 && v.position.z < 50 - SEPARACION);
 const rayo = new THREE.Raycaster(new THREE.Vector3(58, 1.5, 48), new THREE.Vector3(0, 0, 1));
 assert.equal(p.tocado(rayo), null);
 p.poner([A, { ...A, id: 'pz', s: 2 }], { f1: PNG });
 assert.ok(raiz.getObjectByName('previa'), 'sigue al cambiar la lista');
 p.previa(null);
 assert.equal(raiz.getObjectByName('previa'), undefined);
});
test('previa: al subir al aire se quita', () => {
 const { raiz, p } = nuevo(); p.ver([55, 48]);
 p.previa({ sitio: { tramo: tramos(ZONA.edificios[0])[0], s: 5, y: 1.5 }, firma: 'f1', imagen: PNG });
 p.ver(null);
 assert.equal(raiz.getObjectByName('previa'), undefined);
});

// ---------- la mano que lo pega ----------
const A_MANO: [number, number, number] = [55.5, 0, 49.5]; // junto al póster A, a su izquierda, mirando a la pared z = 50
test('pegar con espera: bloquea, pero no se ve nada ni corre el tiempo hasta empezar', () => {
 const { raiz, p } = nuevo(); p.poner([], { f1: PNG }); p.ver([55, 48]);
 p.pegar(A, PNG, true, true); p.poner([A], { f1: PNG });
 const grupo = raiz.getObjectByName('pegando')!;
 assert.equal(p.animar(1000), false); p.animar(9000);
 assert.deepEqual([p.bloquea, grupo.visible, p.mano, instancias(raiz).length], [true, false, null, 0]);
 p.empezar();
 assert.equal(p.animar(10000), true);
 assert.deepEqual([p.bloquea, grupo.visible], [true, true]);
 assert.ok(p.mano);
 p.animar(12100);
 assert.deepEqual([p.bloquea, p.mano], [false, null]);
});
test('la mano lleva la brocha y luego baja el papel: el brazo no se queda atrás', () => {
 const { raiz, p } = nuevo(); p.poner([], { f1: PNG }); p.ver([55, 48]);
 p.pegar(A, PNG, true);
 const brazo = new Brazo(), grupo = raiz.getObjectByName('pegando')!, dt = 1 / 60;
 const brocha = grupo.children.find(x => x instanceof THREE.Group && x.children.length === 2 && x.children[0] instanceof THREE.Mesh && x.children[1] instanceof THREE.Group)!;
 let rumbo = 0, conBrocha = 0, peor = 0, suma = 0;
 for (let ms = 0; ms < 2000; ms += dt * 1000) {
  if (ms) brazo.apuntar(p.mano);
  const b = brazo.avanzar(poseReposo(0), { pies: A_MANO, rumbo, libre: false }, dt);
  rumbo = b.rumbo;
  p.animar(ms);
  const enCola = ms > 150 && ms < 700, alisando = ms > 1550;
  if (!brocha.visible || !(enCola || alisando)) continue;
  conBrocha++;
  const d = new THREE.Vector3(...b.punto).distanceTo(brocha.localToWorld(new THREE.Vector3(0, -0.115, 0.079)));
  peor = Math.max(peor, d); suma += d;
 }
 assert.ok(conBrocha > 40, String(conBrocha));
 // Al acabar cada banda de cola la brocha salta a la siguiente, 20 cm más abajo: ahí la mano tarda un instante.
 assert.ok(peor < 0.2 && suma / conBrocha < 0.05, `la mano se separa del mango ${peor} m, y de media ${suma / conBrocha}`);
});
