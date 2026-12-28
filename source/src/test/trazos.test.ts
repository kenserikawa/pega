import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Edificio, Punto } from '../../datos/lib/tipos.ts';
import * as THREE from 'three';
import { materialAristas, materialTrazosAire } from '../calle/aristas.ts';
import { CAPA_TRAZOS, crearCristales, crearTrazos, cristalesFachada, FUERA_CRISTAL, fachadasACalle, trazosDesdeElAire, trazosFachada } from '../calle/trazos.ts';

const cuadrado = (l: number): Punto[] => [[0, 0], [l, 0], [l, l], [0, l], [0, 0]];
const edificio = (l: number): Edificio => ({ id: 'catastro:e1', planta: cuadrado(l), plantas: 3, altura: 9.6 });
const CALLE: Calle = { id: 'osm:1', nombre: 'Prueba', eje: [[-50, -8], [60, -8]], ancho: 6, sentido: 'doble', peatonal: false };

test('fachadasACalle: solo la pared que mira a la calle', () => {
 const f = fachadasACalle([edificio(9.6)], [CALLE]);
 assert.equal(f.length, 1);
 assert.ok(Math.abs(f[0].normal[0]) < 1e-9 && Math.abs(f[0].normal[1] + 1) < 1e-9, `normal ${f[0].normal}`);
 assert.ok(Math.abs(f[0].a[1]) < 1e-9 && Math.abs(f[0].b[1]) < 1e-9);
 assert.equal(f[0].plantas, 3);
});
test('trazosFachada: 3 vanos con puerta o escaparate y dos plantas de ventanas y balcones', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 const segmentos = trazosFachada(f).length / 6;
 assert.ok(segmentos >= 48 && segmentos <= 51, `${segmentos} segmentos`);
 for (let i = 2; i < trazosFachada(f).length; i += 3) assert.ok(Math.abs(trazosFachada(f)[i] + 0.03) < 1e-9, 'a 3 cm por fuera de la pared');
});
test('trazosFachada: misma fachada, mismos trazos', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 assert.deepEqual(trazosFachada(f), trazosFachada(f));
});
test('fachadasACalle: paredes de menos de 2,5 m no cuentan', () => assert.equal(fachadasACalle([edificio(2)], [CALLE]).length, 0));

test('cristalesFachada: un cristal por ventana y uno por escaparate; las puertas no llevan', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 const c = cristalesFachada(f), altos = c.filter(x => !x.bajo), bajos = c.filter(x => x.bajo);
 assert.equal(altos.length, 3 * 2, 'tres vanos y dos plantas de ventanas');
 // Cada vano de abajo es puerta (4 segmentos) o escaparate (5); las ventanas llevan 6: los que sobran son escaparates.
 assert.equal(bajos.length, trazosFachada(f).length / 6 - 3 * 4 - altos.length * 6);
 for (const x of altos) {
  const planta = Math.round((x.y0 - 0.45) / 3.2);
  assert.ok(planta >= 1 && planta <= 2 && Math.abs(x.y0 - (planta * 3.2 + 0.45)) < 1e-9 && Math.abs(x.y1 - (planta * 3.2 + 2.6)) < 1e-9);
  assert.ok(Math.abs(x.s1 - x.s0 - 1) < 1e-9, 'un metro de ancho');
 }
 for (const x of bajos) assert.ok(Math.abs(x.s1 - x.s0 - 2.2) < 1e-9 && Math.abs(x.y0 - 0.15) < 1e-9 && Math.abs(x.y1 - 2.6) < 1e-9);
 for (const x of c) assert.ok(x.s0 >= 0 && x.s1 <= 9.6 + 1e-9);
});
test('cristalesFachada: no cambia los trazos (ni el azar de cada vano)', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 const antes = trazosFachada(f);
 cristalesFachada(f);
 assert.deepEqual(trazosFachada(f), antes);
});
test('crearCristales: rectángulos entre la pared y los trazos, en la capa que no entra en los contornos', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 const m = crearCristales([f], new THREE.MeshBasicMaterial()), c = cristalesFachada(f);
 const pos = m.geometry.getAttribute('position');
 assert.equal(pos.count, 4 * c.length);
 assert.equal(m.geometry.index!.count, 6 * c.length);
 assert.deepEqual(Object.keys(m.geometry.attributes), ['position'], 'la normal y el brillo los saca el sombreador');
 assert.ok(FUERA_CRISTAL > 0 && FUERA_CRISTAL < 0.03, 'por delante de la pared y por detrás de los trazos');
 for (let i = 0; i < pos.count; i++) assert.ok(Math.abs(pos.getZ(i) + FUERA_CRISTAL) < 1e-6, `vértice ${i} a ${pos.getZ(i)}`);
 // Las esquinas de cada cristal, en orden: abajo a un lado, abajo al otro, arriba al otro, arriba al primero.
 const caja = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute);
 assert.ok(Math.abs(caja.min.y - Math.min(...c.map(x => x.y0))) < 1e-6 && Math.abs(caja.max.y - Math.max(...c.map(x => x.y1))) < 1e-6);
 c.forEach((x, k) => {
  assert.ok(Math.abs(pos.getY(4 * k) - x.y0) < 1e-6 && Math.abs(pos.getY(4 * k + 2) - x.y1) < 1e-6);
  assert.ok(Math.abs(Math.abs(pos.getX(4 * k + 1) - pos.getX(4 * k)) - (x.s1 - x.s0)) < 1e-5);
 });
 assert.ok(m.geometry.index!.array instanceof Uint16Array, 'pocos vértices: índices de 16 bits');
 assert.ok(m.layers.isEnabled(CAPA_TRAZOS) && !m.layers.isEnabled(0));
 assert.equal(m.castShadow, false);
});
test('crearCristales: sin cristales, sin malla vacía que dibujar', () => {
 const m = crearCristales([], new THREE.MeshBasicMaterial());
 assert.equal(m.geometry.getAttribute('position').count, 0);
 assert.equal(m.visible, false);
});
test('crearCristales: cada cara mira a la calle, vaya la planta en un sentido o en el otro', () => {
 const giros: Punto[][] = [cuadrado(9.6), [...cuadrado(9.6)].reverse()];
 for (const planta of giros) {
  const [f] = fachadasACalle([{ ...edificio(9.6), planta }], [CALLE]);
  const g = crearCristales([f], new THREE.MeshBasicMaterial()).geometry, p = g.getAttribute('position'), ix = g.index!;
  const v = (k: number) => new THREE.Vector3().fromBufferAttribute(p, ix.getX(k));
  for (let t = 0; t < ix.count; t += 3) {
   const cara = v(t + 1).sub(v(t)).cross(v(t + 2).sub(v(t)));
   assert.ok(cara.z < 0, `triángulo ${t / 3}: ${cara.toArray()}`); // la calle está en −z
  }
 }
});
test('trazosDesdeElAire: comparte los datos con los de la calle, en su capa', () => {
 const f = fachadasACalle([edificio(9.6)], [CALLE]), calle = crearTrazos(f, materialAristas('#1f3fae')), aire = trazosDesdeElAire(calle, materialTrazosAire('#1f3fae'));
 assert.equal(aire.geometry.getAttribute('instanceStart'), calle.geometry.getAttribute('instanceStart'));
 assert.equal(aire.geometry.instanceCount, calle.geometry.instanceCount);
 assert.ok(aire.layers.isEnabled(CAPA_TRAZOS) && !aire.layers.isEnabled(0));
 assert.ok(aire.geometry.boundingSphere!.radius > 0);
});
test('materialTrazosAire: los cambios al sombreador de Three.js entran todos', () => {
 const m = materialTrazosAire('#1f3fae', 2), s = { vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: {} };
 m.onBeforeCompile(s as never, null as never);
 assert.ok(/offset \*= max\( ancho/.test(s.vertexShader) && /varying float vTinta/.test(s.vertexShader) && /clipEnd\.w \) > \d/.test(s.vertexShader));
 assert.ok(/varying float vTinta/.test(s.fragmentShader) && /opacity \* vTinta/.test(s.fragmentShader));
});
