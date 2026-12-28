import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Calle, Edificio, Punto } from '../../datos/lib/tipos.ts';
import { Escaparates, MAX_CRISTALES, matrizEspejo, Reflejo, cristalesCerca } from '../calle/reflejos.ts';
import { CAPA_TRAZOS, cristalesFachada, FUERA_CRISTAL, fachadasACalle } from '../calle/trazos.ts';

const cuadrado = (l: number): Punto[] => [[0, 0], [l, 0], [l, l], [0, l], [0, 0]];
const edificio = (id: string, l = 9.6): Edificio => ({ id, planta: cuadrado(l), plantas: 3, altura: 9.6 });
// La calle va por z = −8: la fachada que da a ella está en z = 0 y mira a −z.
const CALLE: Calle = { id: 'osm:1', nombre: 'Prueba', eje: [[-50, -8], [60, -8]], ancho: 6, sentido: 'doble', peatonal: false };
/** El primer edificio (por id) cuya fachada tiene escaparates, o no tiene ninguno. */
const conEscaparates = (si: boolean, l = 9.6) => {
 const calle = { ...CALLE, eje: [[-50, -8], [l + 50, -8]] as Punto[] };
 for (let i = 0; ; i++) {
  const [f] = fachadasACalle([edificio(`catastro:e${i}`, l)], [calle]);
  if (cristalesFachada(f).some(c => c.bajo) === si) return f;
 }
};

test('matrizEspejo: lleva cada punto a su simétrico respecto al plano, y dos veces lo deja donde estaba', () => {
 const n: Punto = [0.6, 0.8], d = 5, m = matrizEspejo(n, d);
 const p = new THREE.Vector3(1, 2, 3), q = p.clone().applyMatrix4(m);
 const lado = (v: THREE.Vector3) => v.x * n[0] + v.z * n[1] - d;
 assert.ok(Math.abs(lado(p) + lado(q)) < 1e-9, 'a la misma distancia, al otro lado');
 assert.equal(q.y, 2);
 assert.ok(q.clone().applyMatrix4(m).distanceTo(p) < 1e-9);
 const enPlano = new THREE.Vector3(5 * 0.6, 7, 5 * 0.8);
 assert.ok(enPlano.clone().applyMatrix4(m).distanceTo(enPlano) < 1e-9, 'lo que está en el plano no se mueve');
});

test('Escaparates: la fachada con escaparates que tiene a alguien delante, a 6 m o menos', () => {
 const f = conEscaparates(true), e = new Escaparates([f], 6);
 assert.equal(e.cercana([4, -2])?.fachada, f);
 assert.equal(e.cercana([4, 2]), null, 'detrás de la fachada, dentro del edificio');
 assert.equal(e.cercana([4, -7]), null, 'a más de 6 m');
 assert.equal(e.cercana([30, -2]), null, 'más allá de donde acaba la fachada');
});

test('Escaparates: una fachada solo con puertas no refleja; se busca la siguiente', () => {
 const puertas = conEscaparates(false), e = new Escaparates([puertas], 6);
 assert.equal(e.cercana([4, -2]), null);
 // Otra fachada con escaparates más lejos: es la que vale.
 const [lejos] = fachadasACalle([{ ...edificio('catastro:x'), planta: cuadrado(9.6).map(([x, z]): Punto => [x, z - 3]) }], [CALLE]);
 if (!cristalesFachada(lejos).some(c => c.bajo)) return; // depende del azar del id: entonces no hay nada que probar
 assert.equal(new Escaparates([puertas, lejos], 6).cercana([4, -5])?.fachada, lejos);
});

test('cristalesCerca: como mucho MAX_CRISTALES, los más cercanos a donde está la persona', () => {
 const f = conEscaparates(true, 200), e = new Escaparates([f], 6).cercana([100, -2])!;
 assert.ok(e.cristales.length > MAX_CRISTALES, `${e.cristales.length} escaparates`);
 const cerca = cristalesCerca(e, 100), lejos = (c: { s0: number; s1: number }) => Math.max(0, c.s0 - 100, 100 - c.s1);
 assert.equal(cerca.length, MAX_CRISTALES);
 const peorDentro = Math.max(...cerca.map(lejos));
 for (const c of e.cristales) if (!cerca.includes(c)) assert.ok(lejos(c) >= peorDentro);
});

/** Una persona de prueba: una malla con hueso y algo colgado de él. */
function persona() {
 const hueso = new THREE.Bone(), cuerpo = new THREE.SkinnedMesh(new THREE.BoxGeometry(0.4, 1.7, 0.3), new THREE.MeshBasicMaterial());
 cuerpo.add(hueso);
 cuerpo.bind(new THREE.Skeleton([hueso]));
 const gorra = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05), new THREE.MeshBasicMaterial());
 hueso.add(gorra);
 return { cuerpo, hueso, gorra };
}

test('Reflejo: una copia de cada malla, con los mismos huesos, solo en la pasada de color y sin sombra', () => {
 const { cuerpo, gorra } = persona(), r = new Reflejo(cuerpo, '#dfe6f6');
 assert.equal(r.copias.length, 2);
 const [c, g] = r.copias as [THREE.SkinnedMesh, THREE.Mesh];
 assert.ok(c instanceof THREE.SkinnedMesh && c.skeleton === cuerpo.skeleton && c.geometry === cuerpo.geometry);
 assert.equal(c.parent, cuerpo); assert.equal(g.parent, gorra);
 for (const x of r.copias) {
  assert.equal(x.material, r.material);
  assert.ok(x.layers.isEnabled(CAPA_TRAZOS) && !x.layers.isEnabled(0), 'fuera de la pasada de normales');
  assert.equal(x.castShadow, false);
 }
 assert.equal(new Reflejo(cuerpo, '#fff').copias.length, 2, 'no copia las copias');
});

test('Reflejo: sin escaparate no se dibuja; con él, se pone al otro lado del cristal, con los escaparates de al lado', () => {
 const { cuerpo } = persona(), r = new Reflejo(cuerpo, '#dfe6f6'), f = conEscaparates(true);
 const e = new Escaparates([f], 6).cercana([4, -2])!;
 r.poner(null, [4, -2], 0.5);
 assert.ok(r.copias.every(c => !c.visible));
 r.poner(e, [4, -2], 0);
 assert.ok(r.copias.every(c => !c.visible), 'sin opacidad, tampoco');
 r.poner(e, [4, -2], 0.5);
 assert.ok(r.copias.every(c => c.visible));
 const u = r.material.uniforms;
 assert.equal(u.cuantos.value, e.cristales.length);
 assert.equal(u.opacidad.value, 0.5);
 // A 2 m por delante del cristal → 2 m por detrás.
 const q = new THREE.Vector3(4, 1, -2).applyMatrix4(u.espejo.value);
 assert.ok(Math.abs(q.z - (2 - 2 * FUERA_CRISTAL)) < 1e-9 && Math.abs(q.x - 4) < 1e-9, `${q.toArray()}`);
 // El plano donde se dibuja va por delante del cristal.
 const plano = u.plano.value as THREE.Vector3;
 assert.ok(Math.abs(plano.x) < 1e-9 && Math.abs(plano.y + 1) < 1e-9);
 assert.ok(plano.z > FUERA_CRISTAL && plano.z < 0.03, `a ${plano.z} m de la pared`);
 r.dispose();
 assert.equal(cuerpo.children.filter(x => x.name === 'reflejo').length, 0);
});

test('materialReflejo: cada píxel una sola vez (stencil), sin escribir profundidad, por las dos caras (el espejo da la vuelta a las caras)', () => {
 const { cuerpo } = persona(), m = new Reflejo(cuerpo, '#dfe6f6').material;
 assert.ok(m.transparent && !m.depthWrite && m.depthTest);
 assert.ok(m.stencilWrite && m.stencilRef === 0 && m.stencilFunc === THREE.EqualStencilFunc && m.stencilZPass === THREE.IncrementStencilOp);
 assert.equal(m.side, THREE.DoubleSide);
 assert.match(m.fragmentShader, /gl_FragDepth/);
});
