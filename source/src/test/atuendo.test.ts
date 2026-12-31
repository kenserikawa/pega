// Las skins en el muñeco: lo que pesan, que su forma se hace una vez y la comparten todos, que la ropa es solo color y que nada del macuto entra en la caja de las latas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AJUSTES } from '../calle/ajustes.ts';
import { formasDe, Puesto, ropaDe } from '../calle/atuendo.ts';
import { figurasDe, unirColor } from '../calle/figuras.ts';
import { Muneco } from '../calle/muneco.ts';
import { COLORES } from '../calle/paleta.ts';
import { escribirAspecto, SIN_ASPECTO } from '../comun/aspecto.ts';
import { PARTES, SKINS } from '../comun/skins.ts';

const material = () => new THREE.MeshToonMaterial();
function crear(): Muneco { const g = Muneco.crear(material()); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
const vertices = (g: THREE.BufferGeometry) => g.getAttribute('position').count;
const peso = (parte: (typeof PARTES)[number], n: number) => formasDe(parte, n).reduce((t, f) => t + vertices(unirColor(f.piezas())), 0);
/** La misma letra en todas las partes que la tengan. */
const lleno = Object.fromEntries(PARTES.map(p => [p, SKINS[p].length])) as typeof SIN_ASPECTO;

const POR_PIEZA = 1600, VESTIDO = 4000;
test(`ninguna skin pasa de ${POR_PIEZA} vértices, y el muñeco con la más pesada de cada parte, de ${VESTIDO} más que el cuerpo`, () => {
 let peor = 0;
 for (const p of PARTES) {
  let mas = 0;
  SKINS[p].forEach((s, i) => { const v = peso(p, i + 1); assert.ok(v <= POR_PIEZA, `${s.nombre}: ${v}`); mas = Math.max(mas, v); });
  peor += mas;
 }
 assert.ok(peor <= VESTIDO, `vestido del todo: ${peor}`);
 assert.equal(peso('gorro', 2), 1578, 'el gorro de lana, que marca el tope, pesa lo de siempre');
 assert.equal(PARTES.slice(0, 3).reduce((t, p) => t + SKINS[p].slice(0, p === 'gorro' ? 5 : 3).reduce((u, _, i) => u + peso(p, i + 1), 0), 0), 6252, 'las once de antes no han cambiado de peso');
});

test('la ropa no añade malla: torso y piernas son colores sobre la de todos, con la piel blanca', () => {
 for (const n of [1, 2]) assert.deepEqual(formasDe('piernas', n), []);
 assert.equal(ropaDe({ torso: 0, piernas: 0 }), null);
 for (let t = 0; t <= SKINS.torso.length; t++) for (let p = 0; p <= SKINS.piernas.length; p++) {
  const r = ropaDe({ torso: t, piernas: p });
  if (!t && !p) continue;
  assert.equal(r!.piel, '#ffffff');
  assert.equal(r!.manga > 0, t > 0); assert.equal(r!.pernera > 0, p > 0);
 }
 const calzones = ropaDe({ torso: 0, piernas: 3 })!;
 assert.equal(calzones.abajo, COLORES[1], 'claros: crema, que el blanco es la piel'); assert.ok(calzones.pernera <= 0.3, 'cortos');
 assert.deepEqual(formasDe('piernas', 3).map(f => f.hueso), ['musloI', 'musloD', 'pelvis']);
 const corazones = formasDe('piernas', 3).flatMap(f => f.piezas());
 assert.equal(corazones.length, 11, 'sembrados de corazones, y uno detrás en medio'); assert.ok(corazones.every(([, color]) => color === COLORES[3]), 'rojos');
});

const jugador = crear(), f = figurasDe(jugador);
const vestir = (m: Muneco, texto: string) => { const p = new Puesto(m, f, f.cosas, false); p.poner(texto); return p; };

test('dos muñecos con lo mismo comparten cada forma y la malla vestida; solo los colores son de la ropa', () => {
 const texto = escribirAspecto(lleno), a = jugador.gemelo(material()), b = jugador.gemelo(material());
 const antes = f.formas, pa = vestir(a, texto), hechas = f.formas, pb = vestir(b, texto);
 assert.ok(hechas > antes);
 assert.equal(f.formas, hechas, 'el segundo no hace ninguna forma');
 assert.equal(pa.mallas.length, pb.mallas.length);
 pa.mallas.forEach((m, i) => assert.equal(m.geometry, pb.mallas[i].geometry));
 assert.equal(a.puesta, b.puesta);
 assert.notEqual(a.puesta, jugador.geometria);
 for (const n of ['position', 'normal', 'skinIndex', 'skinWeight']) assert.equal(a.puesta.getAttribute(n), jugador.geometria.getAttribute(n), n);
 assert.notEqual(a.puesta.getAttribute('color'), jugador.geometria.getAttribute('color'));
 assert.equal(a.puesta.getIndex(), jugador.geometria.getIndex());
});

test('al vestirse el jugador, sus gemelos (los demás, la policía, el retrato) siguen saliendo sin su ropa', () => {
 const propio = new Puesto(jugador, f, f.cosas.clone(), true);
 propio.poner(escribirAspecto({ ...SIN_ASPECTO, torso: 1, piernas: 3 }));
 assert.notEqual(jugador.puesta, jugador.geometria, 'el jugador va vestido');
 const otro = jugador.gemelo(material());
 assert.equal(otro.puesta, jugador.geometria, 'el gemelo sale de la lisa');
 assert.equal(figurasDe(jugador), f);
 propio.poner('');
 assert.equal(jugador.puesta, jugador.geometria, 'sin nada, vuelve a la lisa');
 assert.equal(propio.mallas.length, 0);
 propio.poner('no vale');
 assert.equal(jugador.puesta, jugador.geometria);
});

test('lo de antes, con tres letras, se sigue poniendo', () => {
 const m = jugador.gemelo(material()), p = vestir(m, '213');
 assert.equal(p.mallas.length, 3);
 assert.equal(m.puesta, jugador.geometria);
});

test('nada del macuto entra en la caja de las latas, que no cambia', () => {
 const { caja: [fondo, alto, ancho], sitio: [x, y] } = AJUSTES.mochila;
 assert.deepEqual(AJUSTES.mochila.caja, [0.1115, 0.319, 0.248]); assert.deepEqual(AJUSTES.mochila.sitio, [-0.1863, -0.144]);
 const latas = new THREE.Box3(new THREE.Vector3(x - fondo / 2, y, -ancho / 2), new THREE.Vector3(x + fondo / 2, y + alto, ancho / 2));
 SKINS.macuto.forEach((s, i) => {
  const formas = formasDe('macuto', i + 1);
  assert.ok(formas.length > 0, s.nombre);
  for (const forma of formas) {
   assert.equal(forma.hueso, 'pecho', 'cuelga del pecho, como la mochila: vale igual para ti y para los demás');
   for (const [g] of forma.piezas()) { g.computeBoundingBox(); assert.equal(g.boundingBox!.intersectsBox(latas), false, s.nombre); }
  }
 });
});
