import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import type { Poster } from '../calle/guardado.ts';
import { CAPA, SEPARACION, tramos } from '../calle/pared.ts';
import { Brazo } from '../calle/brazo.ts';
import { poseReposo } from '../calle/poses.ts';
import type { FabricaAtlas, Tarjeta } from '../calle/atlas.ts';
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

type Hecho = { lado: number; casilla: number; pedidas: { casilla: number; firma: string; listo: () => void }[]; subidas: unknown[]; libre: boolean; textura: THREE.Texture };
function nuevo(edificios = ZONA.edificios) {
 const raiz = new THREE.Group(), atlas: Hecho[] = [], hojas: { firma: string; libre: boolean }[] = [], cambios = { n: 0 };
 const fabrica: FabricaHoja = firma => {
  const h = { firma, libre: false };
  hojas.push(h);
  return { textura: new THREE.Texture(), dispose() { h.libre = true; } };
 };
 const fabricaAtlas: FabricaAtlas = (lado, casilla) => {
  const a: Hecho = { lado, casilla, pedidas: [], subidas: [], libre: false, textura: new THREE.Texture() };
  atlas.push(a);
  return { textura: a.textura, pintar(casilla, firma, listo) { a.pedidas.push({ casilla, firma, listo }); }, subir(t) { a.subidas.push(t); }, dispose() { a.libre = true; } };
 };
 const p = new Posteres(raiz, edificios, '#1f3fae', fabrica, fabricaAtlas, () => { cambios.n++; });
 return { raiz, p, atlas, hojas, cambios };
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
test('cada póster en su sitio y el solapado más fuera', () => {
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

const previaDe = (firma: string) => ({ sitio: { tramo: tramos(ZONA.edificios[0])[0], s: 8, y: 1.5 }, firma, imagen: `${PNG}${firma}` });
test('previa: la hoja de la última firma aguanta aunque llegue un póster de otro; se suelta al cambiar de firma y al destruir', () => {
 const { p, hojas } = nuevo(); p.poner([A], { f1: PNG }); p.ver([55, 48]);
 p.previa(previaDe('f2')); p.previa(null);
 p.poner([A, { ...A, id: 'pz', s: 2 }], { f1: PNG });
 p.previa(previaDe('f2'));
 assert.deepEqual(hojas.map(h => h.libre), [false], 'la misma, sin cargarla otra vez');
 p.previa(previaDe('f3'));
 assert.deepEqual(hojas.map(h => h.libre), [true, false]);
 p.destruir();
 assert.deepEqual(hojas.map(h => h.libre), [true, true]);
});
test('previa: al cambiar de firma no se suelta la hoja del que se está pegando', () => {
 const { p, hojas } = nuevo(); p.poner([], {}); p.ver([55, 48]);
 p.previa(previaDe('f2')); p.previa(null);
 p.pegar({ ...A, firma: 'f2' }, `${PNG}f2`, true); p.animar(0);
 p.previa(previaDe('f3'));
 assert.deepEqual(hojas.map(h => h.libre), [false, false]);
 p.animar(7000);
 assert.deepEqual(hojas.map(h => h.libre), [true, false], 'al secarse ya no hace falta');
});
test('previa: sin ningún póster puesto no se reserva el atlas; al pegarlo, sí', () => {
 const { p, atlas } = nuevo(); p.poner([], {}); p.ver([55, 48]);
 p.previa(previaDe('f2')); p.ver([45, 48]);
 assert.equal(atlas.length, 0);
 p.previa(null); p.pegar({ ...A, firma: 'f2' }, `${PNG}f2`, true);
 assert.deepEqual(atlas.map(a => a.pedidas.length), [1]);
});
test('subir: lo pintado en el atlas llega a la tarjeta', () => {
 const { p, atlas } = nuevo(), tarjeta = {} as Tarjeta;
 p.subir(tarjeta); // sin atlas, nada
 p.poner([A], { f1: PNG }); p.ver([55, 48]); p.subir(tarjeta);
 assert.ok(atlas[0].subidas.length === 1 && atlas[0].subidas[0] === tarjeta);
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

// ---------- los de mucha gente ----------
/** Una pared de 1 km en z = 50, con un póster cada metro: el 0 en x = 50,5. */
const LARGA = [{ id: 'l', planta: [[50, 50], [1050, 50], [1050, 60], [50, 60], [50, 50]] as Punto[], plantas: 3, altura: 9.6 }];
const enLarga = (i: number, firma = i): Poster => ({ ...A, id: `0,0:p${i}`, firma: `f${firma}`, edificio: 'l', s: i + 0.5 });
const lista = (n: number, firmas = n) => Array.from({ length: n }, (_, i) => enLarga(i, i % firmas));
const imagenes = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}`, `${PNG}${i}`]));
const frenteA = (i: number): Punto => [50.5 + i, 48];
const rayoA = (i: number) => new THREE.Raycaster(new THREE.Vector3(50.5 + i, 1.5, 47), new THREE.Vector3(0, 0, 1));
const casillas = (m: THREE.InstancedMesh) => Array.from(m.geometry.getAttribute('casilla').array).slice(0, m.count);
/** Qué firma hay pintada en cada casilla. */
const pintadas = (a: Hecho) => new Map(a.pedidas.map(x => [x.casilla, x.firma]));

test('200 pósters con 60 firmas son una sola malla', () => {
 const { raiz, p, atlas } = nuevo(LARGA);
 p.poner(lista(200, 60), imagenes(60)); p.ver(frenteA(0));
 const [m] = instancias(raiz);
 assert.equal(raiz.children.length, 1); assert.equal(m.count, 200);
 assert.deepEqual(atlas.map(a => [a.lado, a.casilla, a.pedidas.length]), [[2048, 256, 60]]);
 const hay = pintadas(atlas[0]);
 casillas(m).forEach((c, i) => assert.equal(hay.get(c), `${PNG}${i % 60}`, `póster ${i}`));
});
test('con 80 firmas se dibujan las 64 más cercanas; los demás, papel sin firma', () => {
 const { raiz, p, atlas } = nuevo(LARGA);
 p.poner(lista(80).reverse(), imagenes(80)); p.ver(frenteA(0));
 const [m] = instancias(raiz), hay = pintadas(atlas[0]);
 assert.equal(m.count, 80); assert.equal(hay.size, 64);
 casillas(m).reverse().forEach((c, i) => assert.equal(i < 64 ? hay.get(c) : c, i < 64 ? `${PNG}${i}` : -1, `póster ${i}`));
});
test('con más firmas que casillas, al andar entran las cercanas, y solo se pintan esas', () => {
 const { raiz, p, atlas } = nuevo(LARGA);
 p.poner(lista(200), imagenes(200)); p.ver(frenteA(0));
 const [m] = instancias(raiz), { version } = m.instanceMatrix;
 p.ver(frenteA(4)); assert.equal(atlas[0].pedidas.length, 64, 'por unos pasos no se vuelve a repartir');
 p.ver(frenteA(100));
 assert.equal(atlas.length, 1); assert.ok(instancias(raiz)[0] === m, 'otra malla'); assert.equal(m.instanceMatrix.version, version);
 const hay = pintadas(atlas[0]), c = casillas(m);
 for (let i = 80; i < 120; i++) assert.equal(hay.get(c[i]), `${PNG}${i}`);
 c.forEach((k, i) => assert.ok(k === -1 || hay.get(k) === `${PNG}${i}`, `el póster ${i} lleva la firma de otro`));
 assert.equal(new Set(c.filter(k => k >= 0)).size, 64);
});
test('en el límite no van y vienen: dar unos pasos y volver no pinta nada', () => {
 const { p, atlas } = nuevo(LARGA);
 p.poner(lista(200), imagenes(200)); p.ver(frenteA(100));
 for (const i of [106, 100, 94, 100, 106, 100]) p.ver(frenteA(i));
 assert.equal(atlas[0].pedidas.length, 64);
});
test('añadir uno solo escribe su instancia', () => {
 const { raiz, p, atlas } = nuevo(LARGA), todas = imagenes(60);
 p.poner(lista(100, 60), todas); p.ver(frenteA(0));
 const [m] = instancias(raiz), antes = m.instanceMatrix.array.slice(0, 1600), c = m.geometry.getAttribute('casilla') as THREE.InstancedBufferAttribute;
 m.instanceMatrix.clearUpdateRanges(); c.clearUpdateRanges(); // como si ya se hubiera dibujado
 p.poner([...lista(100, 60), enLarga(100, 7)], todas);
 assert.ok(instancias(raiz)[0] === m, 'otra malla'); assert.equal(raiz.children.length, 1); assert.equal(m.count, 101);
 assert.deepEqual(m.instanceMatrix.updateRanges, [{ start: 1600, count: 16 }]);
 assert.deepEqual(c.updateRanges, [{ start: 100, count: 1 }]);
 assert.deepEqual(m.instanceMatrix.array.slice(0, 1600), antes);
 assert.equal(atlas[0].pedidas.length, 60);
});
test('al no caber se hace una malla mayor y se libera la anterior', () => {
 const { raiz, p, atlas } = nuevo(LARGA), libres: string[] = [];
 p.poner(lista(3), imagenes(3)); p.ver(frenteA(0));
 const [m] = instancias(raiz);
 m.addEventListener('dispose', () => { libres.push('malla'); }); m.geometry.addEventListener('dispose', () => { libres.push('geometría'); });
 p.poner(lista(500, 3), imagenes(3));
 const [n] = instancias(raiz);
 assert.equal(raiz.children.length, 1); assert.ok(n !== m); assert.equal(n.count, 500); assert.deepEqual(libres.sort(), ['geometría', 'malla']);
 assert.ok(n.material === m.material); assert.deepEqual(atlas.map(a => a.pedidas.length), [3]);
 assert.equal(p.tocado(rayoA(499))?.id, '0,0:p499');
});
test('tocar devuelve el póster correcto tras quitar otro', () => {
 const { raiz, p } = nuevo(LARGA);
 p.poner(lista(50), imagenes(50)); p.ver(frenteA(0));
 const [m] = instancias(raiz);
 p.poner(lista(50).filter((_, i) => i !== 10), imagenes(50));
 assert.ok(instancias(raiz)[0] === m, 'otra malla'); assert.equal(m.count, 49);
 assert.equal(p.tocado(rayoA(10)), null);
 for (const i of [0, 9, 11, 49]) assert.equal(p.tocado(rayoA(i))?.id, `0,0:p${i}`);
});
test('tocar y ver uno añadido muy lejos del primero', () => {
 const { raiz, p } = nuevo(LARGA);
 p.poner([enLarga(0)], imagenes(1)); p.ver(frenteA(0));
 assert.equal(p.tocado(rayoA(900)), null); // la esfera ya está calculada
 p.poner([enLarga(0), enLarga(900, 0)], imagenes(1));
 assert.equal(p.tocado(rayoA(900))?.id, '0,0:p900');
 const camara = new THREE.PerspectiveCamera(50, 1, 0.2, 600);
 camara.position.set(950.5, 1.5, 40); camara.lookAt(950.5, 1.5, 50); camara.updateMatrixWorld();
 const cono = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
 assert.ok(cono.intersectsObject(instancias(raiz)[0]));
});
test('en un montón, cada póster va detrás en la malla de los que tapa, aunque llegue en medio de la lista', () => {
 const { raiz, p } = nuevo(), C = { ...A, id: 'pc', s: 5.1 };
 const zs = () => { const [m] = instancias(raiz); return Array.from({ length: m.count }, (_, i) => m.instanceMatrix.array[i * 16 + 14]); };
 p.poner([A, B], { f1: PNG }); p.ver([55, 48]);
 p.poner([A, C, B], { f1: PNG });
 assert.deepEqual(zs(), zs().slice().sort((a, b) => b - a)); assert.equal(new Set(zs()).size, 3);
 assert.equal(p.tocado(new THREE.Raycaster(new THREE.Vector3(55.1, 1.5, 47), new THREE.Vector3(0, 0, 1)))?.id, 'pb');
});
test('el que se está pegando ya tiene su casilla: al secarse no parpadea', () => {
 const { raiz, p, atlas } = nuevo(LARGA);
 p.poner(lista(80), imagenes(80)); p.ver(frenteA(0));
 const mio = { ...enLarga(2), id: 'pmio', firma: 'mia' };
 p.pegar(mio, `${PNG}mia`, true); p.animar(0);
 const k = atlas[0].pedidas.at(-1)!;
 assert.equal(k.firma, `${PNG}mia`);
 p.animar(7000);
 const [m] = instancias(raiz);
 assert.equal(casillas(m).at(-1), k.casilla); assert.equal(atlas[0].pedidas.filter(x => x.firma === k.firma).length, 1);
});
test('una firma que carga tarde avisa, salvo con todo destruido; y al destruir se libera todo', () => {
 const { raiz, p, atlas, hojas, cambios } = nuevo();
 p.poner([A], { f1: PNG }); p.ver([55, 48]);
 let n = cambios.n;
 atlas[0].pedidas[0].listo(); assert.equal(cambios.n, n + 1);
 p.previa({ sitio: { tramo: tramos(ZONA.edificios[0])[0], s: 8, y: 1.5 }, firma: 'f2', imagen: `${PNG}2` });
 let libres = 0;
 const [m] = instancias(raiz);
 for (const x of [m, m.geometry, m.material as THREE.Material]) (x as THREE.EventDispatcher<{ dispose: object }>).addEventListener('dispose', () => { libres++; });
 p.destruir();
 n = cambios.n;
 for (const x of atlas[0].pedidas) x.listo();
 assert.deepEqual([cambios.n, libres, raiz.children.length], [n, 3, 0]);
 assert.ok(atlas.every(a => a.libre) && hojas.length === 1 && hojas[0].libre);
});
test('al quedarse sin pósters se libera el atlas', () => {
 const { p, atlas } = nuevo(); p.poner([A], { f1: PNG }); p.ver([55, 48]);
 p.poner([], {}); assert.deepEqual(atlas.map(a => a.libre), [true]);
 p.poner([A], { f1: PNG }); assert.deepEqual(atlas.map(a => a.libre), [true, false]);
});
