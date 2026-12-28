// Ejecutar: node --test --experimental-strip-types src/test/bandada.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AJUSTES } from '../calle/ajustes.ts';
import { Bandada, PIEZAS_POR_PALOMA } from '../calle/bandada.ts';
import type { Paloma } from '../calle/palomas.ts';

const paloma = (mas: Partial<Paloma> = {}): Paloma => ({ id: 1, p: [10, 20], y: 0.5, rumbo: 0, estado: 'pica', t: 0, fase: 0, ...mas });
/** Las cinco piezas de la paloma número `i`: cuerpo, cabeza, ala izquierda, ala derecha y cola. Cada una, su matriz y dónde queda su centro. */
function piezas(b: Bandada, i = 0) {
 return [0, 1, 2, 3, 4].map(k => { const m = new THREE.Matrix4(); b.malla.getMatrixAt(i * PIEZAS_POR_PALOMA + k, m); return { m, p: new THREE.Vector3().setFromMatrixPosition(m) }; });
}

test('Bandada: una sola malla de una pieza repetida, con sitio para todas las palomas, de dos tonos y sin dar sombra', () => {
 const b = new Bandada(), m = b.malla;
 assert.equal(PIEZAS_POR_PALOMA, 5);
 assert.ok(m.isInstancedMesh);
 assert.equal(m.instanceMatrix.count, AJUSTES.vida.palomas.maximo * 5);
 const mat = m.material as THREE.MeshToonMaterial;
 assert.ok(mat.isMeshToonMaterial && mat.gradientMap);
 assert.deepEqual([m.count, m.visible, m.castShadow, m.receiveShadow, m.frustumCulled], [0, false, false, true, false]);
 assert.ok(m.instanceColor && m.instanceColor.count === m.instanceMatrix.count, 'cada pieza, de su color');
 // La de prueba (para estrenar sus programas antes de bajar a la calle): una pieza, oculta, con lo mismo.
 assert.ok(b.prueba.isInstancedMesh && b.prueba.count === 1 && !b.prueba.visible && !b.prueba.frustumCulled);
 assert.equal(b.prueba.material, m.material);
 assert.equal(b.prueba.geometry, m.geometry);
 b.destruir();
});

test('la pieza es un huso cerrado de 16 triángulos (dos puntas y un tramo recto entre ellas), con todas las caras hacia fuera', () => {
 const b = new Bandada(), pos = b.malla.geometry.getAttribute('position'), normal = b.malla.geometry.getAttribute('normal');
 assert.equal(pos.count / 3, 16);
 assert.equal(normal.count, pos.count);
 const v = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, i), caja = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute);
 // Cabe en el cubo de lado 2, de punta a punta en z: sus medidas son las de la pieza.
 assert.deepEqual([caja.min.z, caja.max.z], [-1, 1]);
 assert.ok(caja.max.x <= 1 && caja.max.y <= 1 && caja.max.x >= 0.6 && caja.max.y >= 0.6 && caja.min.x === -caja.max.x && caja.min.y === -caja.max.y);
 const aristas = new Map<string, number>();
 for (let t = 0; t < pos.count; t += 3) {
  const [a, c, d] = [v(t), v(t + 1), v(t + 2)], n = new THREE.Vector3().crossVectors(c.clone().sub(a), d.clone().sub(a)), centro = a.clone().add(c).add(d).divideScalar(3);
  assert.ok(n.length() > 1e-6, 'un triángulo sin área');
  assert.ok(n.dot(centro) > 0, `el triángulo ${t / 3} mira hacia dentro`);
  for (const [x, y] of [[a, c], [c, d], [d, a]]) { const k = [x, y].map(q => q.toArray().map(u => u.toFixed(4)).join()).sort().join(' '); aristas.set(k, (aristas.get(k) ?? 0) + 1); }
 }
 assert.ok([...aristas.values()].every(n => n === 2), 'cerrado: cada arista, de dos triángulos');
 // De lado no es un rombo: arriba tiene un tramo recto.
 const arriba = Array.from({ length: pos.count }, (_, i) => v(i)).filter(q => Math.abs(q.y - caja.max.y) < 1e-9).map(q => q.z);
 assert.ok(Math.max(...arriba) - Math.min(...arriba) >= 0.5);
 // Las normales, hacia fuera desde el centro (un bulto redondo, sin aristas para los contornos).
 for (let i = 0; i < pos.count; i++) { const n = new THREE.Vector3().fromBufferAttribute(normal, i); assert.ok(Math.abs(n.length() - 1) < 1e-6 && n.dot(v(i)) > 0); }
});

test('poner: cinco piezas por paloma; sin palomas no se dibuja', () => {
 const b = new Bandada(), v = b.malla.instanceMatrix.version;
 b.poner([paloma(), paloma({ id: 2, p: [12, 20] })]);
 assert.deepEqual([b.malla.count, b.malla.visible], [10, true]);
 assert.ok(b.malla.instanceMatrix.version > v, 'las matrices se suben a la tarjeta');
 b.poner([]);
 assert.deepEqual([b.malla.count, b.malla.visible], [0, false]);
 // Más de las que caben: se dibujan las que caben.
 b.poner(Array.from({ length: AJUSTES.vida.palomas.maximo + 4 }, (_, i) => paloma({ id: i })));
 assert.equal(b.malla.count, AJUSTES.vida.palomas.maximo * 5);
});

test('cada paloma queda en su sitio, pequeña, sobre su suelo y mirando a su rumbo', () => {
 const b = new Bandada();
 for (const estado of ['pica', 'anda', 'vuela'] as const)
  for (const fase of [0, 1, 2.5, 4]) {
   b.poner([paloma({ estado, fase })]);
   for (const { m, p } of piezas(b)) {
    assert.ok(m.elements.every(Number.isFinite));
    assert.ok(Math.hypot(p.x - 10, p.z - 20) <= (estado === 'vuela' ? 0.35 : 0.25), `${estado}: una pieza a ${Math.hypot(p.x - 10, p.z - 20)} m`);
    assert.ok(p.y >= 0.5 + 0.02 && p.y <= 0.5 + 0.4, `${estado}: una pieza a ${p.y - 0.5} m del suelo`);
    const escala = new THREE.Vector3().setFromMatrixScale(m);
    assert.ok(Math.max(escala.x, escala.y, escala.z) <= 0.2 && Math.min(escala.x, escala.y, escala.z) >= 0.008);
   }
  }
 // Mirando al sur (rumbo 0, +z): la cabeza por delante y la cola por detrás; las alas, una a cada lado.
 b.poner([paloma()]);
 const [cuerpo, cabeza, izquierda, derecha, cola] = piezas(b).map(x => x.p);
 assert.ok(cabeza.z > cuerpo.z + 0.05 && cola.z < cuerpo.z - 0.05);
 assert.ok(cabeza.y > cuerpo.y + 0.05 && cola.y < cuerpo.y, 'posada, el pecho arriba y la cola abajo');
 // El cuerpo, inclinado: su eje largo sube hacia delante.
 const eje = new THREE.Vector3().setFromMatrixColumn(piezas(b)[0].m, 2).normalize();
 assert.ok(eje.z > 0.9 && eje.y > 0.15 && eje.y < 0.5 && Math.abs(eje.x) < 1e-9, `el eje del cuerpo: ${eje.toArray()}`);
 assert.ok(Math.abs(izquierda.x + derecha.x - 2 * cuerpo.x) < 1e-6 && Math.abs(izquierda.x - derecha.x) > 0.05);
 // Mirando al este (+x), lo mismo girado.
 b.poner([paloma({ rumbo: Math.PI / 2 })]);
 const este = piezas(b).map(x => x.p);
 assert.ok(este[1].x > este[0].x + 0.05 && este[4].x < este[0].x - 0.05 && Math.abs(este[1].z - 20) < 1e-6);
 // Una paloma en otro sitio y a otra altura: todas sus piezas se van con ella.
 b.poner([paloma(), paloma({ p: [30, -4], y: 7 })]);
 const otra = piezas(b, 1).map(x => x.p), una = piezas(b, 0).map(x => x.p);
 otra.forEach((p, k) => assert.ok(Math.abs(p.x - una[k].x - 20) < 1e-6 && Math.abs(p.y - una[k].y - 6.5) < 1e-6 && Math.abs(p.z - una[k].z + 24) < 1e-6));
});

test('la que vuela bate las alas con la fase y la que picotea baja y sube la cabeza; el cuerpo no se menea', () => {
 const b = new Bandada();
 const con = (estado: Paloma['estado'], fase: number) => { b.poner([paloma({ estado, fase })]); return piezas(b).map(x => x.m.elements.slice()); };
 const distintas = (a: number[], c: number[]) => a.some((v, i) => Math.abs(v - c[i]) > 1e-4);
 const arriba = con('vuela', Math.PI / 2), abajo = con('vuela', -Math.PI / 2), medio = con('vuela', 0);
 assert.ok(distintas(arriba[2], abajo[2]) && distintas(arriba[3], abajo[3]) && distintas(arriba[2], medio[2]));
 assert.ok(!distintas(arriba[0], abajo[0]), 'el cuerpo');
 assert.ok(arriba[2][13] > abajo[2][13] + 0.05, 'el ala sube y baja');
 // En vuelo las alas van abiertas: más separadas que posada.
 const posada = con('pica', 0);
 assert.ok(Math.abs(medio[2][12] - medio[3][12]) > Math.abs(posada[2][12] - posada[3][12]) + 0.1);
 const alta = con('pica', 0), baja = con('pica', Math.PI / 2);
 assert.ok(alta[1][13] > baja[1][13] + 0.05, 'la cabeza baja al suelo a picar');
 assert.ok(!distintas(alta[0], baja[0]));
});

test('la que vuela no desaparece de golpe: en el último medio segundo se va haciendo pequeña, como quien se pierde a lo lejos', () => {
 const b = new Bandada(), V = AJUSTES.vida.palomas.vuelo;
 const talla = (t: number) => { b.poner([paloma({ estado: 'vuela', t })]); return piezas(b).map(x => new THREE.Vector3().setFromMatrixScale(x.m).length()); };
 const entera = talla(0), casi = talla(V - 0.5), menguando = talla(V - 0.25), alFinal = talla(V);
 entera.forEach((e, k) => {
  assert.ok(Math.abs(casi[k] - e) < 1e-9, 'hasta medio segundo antes, entera');
  assert.ok(Math.abs(menguando[k] - e * 0.5) < 1e-6, 'a la mitad del último medio segundo, la mitad');
  assert.ok(alFinal[k] < e * 0.01);
 });
 // Menguando, cada pieza sigue en su sitio respecto a las demás, a escala: las alas no se quedan atrás.
 b.poner([paloma({ estado: 'vuela', t: V - 0.25 })]);
 const [cuerpo, , ala] = piezas(b).map(x => x.p);
 b.poner([paloma({ estado: 'vuela', t: 0 })]);
 const [cuerpo0, , ala0] = piezas(b).map(x => x.p);
 assert.ok(Math.abs(ala.distanceTo(cuerpo) - ala0.distanceTo(cuerpo0) * 0.5) < 1e-6);
 // Posada, el tiempo no la encoge.
 b.poner([paloma({ t: V })]);
 const posada = piezas(b).map(x => new THREE.Vector3().setFromMatrixScale(x.m).length());
 b.poner([paloma({ t: 0 })]);
 piezas(b).forEach((x, k) => assert.ok(Math.abs(new THREE.Vector3().setFromMatrixScale(x.m).length() - posada[k]) < 1e-9));
});
