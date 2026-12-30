// Lo que hace un toque a pie de calle: pegar en un objeto o en una pared, y elegir una pegatina o un póster.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Pegable, Punto } from '../../datos/lib/tipos.ts';
import type { Escena } from '../calle/escena.ts';
import { crearMundo } from '../calle/mundo.ts';
import { crearNoviciado } from '../calle/noviciado.ts';
import type { Sitio } from '../calle/pared.ts';
import { ESCULTURAS } from '../calle/soportes.ts';
import type { SitioObjeto } from '../calle/superficies.ts';
import { ZONA_PRUEBA, caja4, edificio, farola } from './zonaPrueba.ts';

Object.assign(globalThis, { document: Object.assign(new EventTarget(), { pointerLockElement: null }) });
for (const k of ['addEventListener', 'removeEventListener'] as const) (globalThis as Record<string, unknown>)[k] ??= () => {};
const { Controles } = await import('../calle/controles.ts');

/** En [55, z] y mirando a la manzana (su fachada está en z = 50), con un lienzo de 800 × 800 y el toque en el centro. */
function montar({ z = 47, y = 1.5, pegables = [] as Pegable[], pared = true, pegatina = null as number | null, poster = null as number | null, esquina = false } = {}) {
 const zona = { ...ZONA_PRUEBA, pegables, edificios: [...ZONA_PRUEBA.edificios, ...(esquina ? [edificio('esquina', caja4(50, 47.8, 55.2, 48.2))] : [])] }, mundo = crearMundo(zona), p: Punto = [55, z];
 const camara = new THREE.PerspectiveCamera(65, 1, 0.1, 600);
 camara.position.set(55, y, z); camara.lookAt(55, y, 50);
 const ciudad = pared ? [new THREE.Mesh(new THREE.BoxGeometry(10, 9.6, 10).translate(55, 4.8, 55))] : [];
 const tocable = (id: string, d: number | null) => () => (d === null ? null : { id, distancia: d });
 const escena = { modo: 'calle', volando: false, pegando: false, camara, zona, mundo: () => mundo, aqui: () => mundo, bajoTierra: false, grafico: { ciudad, terreno: mundo.terreno }, calleActual: { p, rumbo: 0, cabeceo: 0 },
  pegatinas: { tocada: tocable('s1', pegatina) }, posteres: { tocado: tocable('p1', poster) }, piezas: { tocada: () => null }, monumentos: { tocada: () => null as { de: string; punto: THREE.Vector3; distancia: number } | null },
  alPaso: null as ((dt: number) => boolean) | null, avanzarCalle: () => false, despertar() {}, dejarDeMirar() {} };
 const lienzo = Object.assign(new EventTarget(), { setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 800 }) });
 const c = new Controles(escena as unknown as Escena, lienzo as unknown as HTMLCanvasElement);
 const paredes: Sitio[] = [], objetos: SitioObjeto[] = [], avisos: string[] = [], tocados: (string | null)[] = [];
 c.alElegirPared = s => { paredes.push(s); };
 c.alElegirObjeto = s => { objetos.push(s); };
 c.alAvisar = t => { avisos.push(t); };
 c.alTocarPoster = id => { tocados.push(id); };
 c.alTocarPegatina = id => { tocados.push(id); };
 const tocar = (x = 400) => {
  for (const tipo of ['pointerdown', 'pointerup']) lienzo.dispatchEvent(Object.assign(new Event(tipo), { clientX: x, clientY: 400, pointerId: 1, pointerType: 'touch', button: 0 }));
 };
 /** Mueve el ratón (sin pulsar) hasta x y deja pasar un fotograma largo. */
 const raton = (x: number, tipo = 'mouse') => {
  lienzo.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: x, clientY: 400, movementX: 5, movementY: 0, pointerId: 1, pointerType: tipo, button: -1 }));
  escena.alPaso!(0.05);
 };
 const capturar = (si: boolean) => { Object.assign(document, { pointerLockElement: si ? lienzo : null }); document.dispatchEvent(new Event('pointerlockchange')); };
 return { c, tocar, raton, capturar, paredes, objetos, avisos, tocados, escena };
}

test('pegar: en la farola, con una pared o con el cielo detrás, y con el giro que toca', () => {
 for (const pared of [true, false]) {
  const a = montar({ pegables: [farola([55, 49])], pared });
  a.c.modoPegar = true; a.c.giro = 0.1; a.tocar();
  assert.equal(a.objetos.length, 1); assert.equal(a.paredes.length, 0);
  assert.equal(a.objetos[0].superficie.parte, 'columna'); assert.equal(a.objetos[0].giro, 0.1);
  assert.ok(Math.abs(a.objetos[0].v - 1.5) < 1e-6);
 }
});
test('pegar: 24 px de margen para el dedo', () => {
 // a 1,93 m, la columna acaba a 2,08° del centro; con 65° en 800 px, en la pantalla son unos 23 px
 const px = (Math.atan(0.07 / 2) / (32.5 * Math.PI / 180)) * 400;
 for (const [mas, vale] of [[14, true], [40, false]] as const) {
  const a = montar({ pegables: [farola([55, 49])], pared: false });
  a.c.modoPegar = true; a.tocar(400 + px + mas);
  assert.equal(a.objetos.length, vale ? 1 : 0, `${mas} px`);
 }
});
test('pegar: detrás de un edificio, en la pared', () => {
 const a = montar({ pegables: [farola([55, 50.5])] });
 a.c.modoPegar = true; a.tocar();
 assert.equal(a.objetos.length, 0); assert.equal(a.paredes.length, 1);
});
test('pegar: con la esquina de un edificio entre el muñeco y la farola se dice, y no se elige nada', () => {
 for (const pared of [true, false]) {
  const a = montar({ pegables: [farola([55, 49])], esquina: true, pared }); // la cámara la ve: la esquina no está en `ciudad`
  a.c.modoPegar = true; a.tocar();
  assert.deepEqual(a.avisos, ['Eso lo tapa un edificio.']); assert.equal(a.objetos.length + a.paredes.length, 0);
 }
});
test('pegar: mientras nadie recoja los objetos, solo en las paredes, como antes', () => {
 const a = montar({ pegables: [farola([55, 49])] });
 a.c.alElegirObjeto = null; a.c.modoPegar = true; a.tocar();
 assert.equal(a.paredes.length, 1);
 const b = montar({ pegables: [farola([55, 49])], pared: false });
 b.c.alElegirObjeto = null; b.c.modoPegar = true; b.tocar();
 assert.deepEqual([b.paredes, b.avisos], [[], []]);
});
test('pegar: lejos, los metros son los del objeto, no los de la pared de detrás', () => {
 for (const pared of [true, false]) {
  const a = montar({ z: 40, pegables: [farola([55, 45.5])], pared });
  a.c.modoPegar = true; a.tocar();
  assert.deepEqual(a.avisos, ['Estás a 6 m: acércate a 4 m o menos.']);
  assert.equal(a.objetos.length + a.paredes.length, 0);
 }
});
test('pegar: donde no cabe la pegatina se dice, y no se pega en la pared de detrás', () => {
 const placa = { codigo: 'R-101', descripcion: '', alta: '2016-10-07' };
 const alta: Pegable = { id: 's', tipo: 'senal', p: [55, 49.95], rumbo: Math.PI, placas: Array.from({ length: 5 }, () => placa), soporte: 'pared', posicion: 'real' };
 const a = montar({ y: 3.7, pegables: [alta] });
 a.c.modoPegar = true; a.tocar();
 assert.deepEqual(a.avisos, ['Aquí no cabe la pegatina en este tamaño.']); assert.equal(a.paredes.length, 0);
});
test('elegir: la pegatina antes que el póster, también con el cielo detrás', () => {
 const a = montar({ pegatina: 2, poster: 2.9 }); a.tocar(); assert.deepEqual(a.tocados, ['s1']);
 const b = montar({ pegatina: 2, pared: false }); b.tocar(); assert.deepEqual(b.tocados, ['s1']);
});
test('elegir: una pegatina detrás de un edificio, no', () => {
 const a = montar({ pegatina: 3.5, poster: 2.95 }); a.tocar(); assert.deepEqual(a.tocados, ['p1']);
 const b = montar({ pegatina: 3.5 }); b.tocar(); assert.deepEqual(b.tocados, [null]);
});
test('tocar el cielo desde el aire no hace nada', () => {
 const a = montar({ pared: false }); a.escena.modo = 'aire'; a.tocar();
 assert.deepEqual([a.tocados, a.avisos], [[], []]);
});
test('la vista previa sigue a la mirada: con el ratón capturado, lo que hay en el centro', () => {
 const a = montar({ pegables: [farola([55, 49])] });
 a.c.modoPegar = true; a.capturar(true);
 a.escena.alPaso!(0.05);
 assert.equal(a.objetos.length, 0); assert.equal(a.c.siguiendo, false); // sin mover el ratón, manda la propuesta
 a.raton(0); // capturado, dónde esté el cursor da igual
 assert.equal(a.c.siguiendo, true); assert.equal(a.objetos.length, 1);
 assert.ok(Math.abs(a.objetos[0].v - 1.5) < 1e-6);
 a.escena.camara.position.y = 1.2; a.escena.camara.lookAt(55, 1.2, 50); a.escena.alPaso!(0.05); // también al andar
 assert.equal(a.objetos.length, 2); assert.ok(Math.abs(a.objetos[1].v - 1.2) < 1e-6);
 a.escena.alPaso!(0.05);
 assert.equal(a.objetos.length, 2, 'si no cambia, no se repite');
 a.capturar(false);
});
test('la vista previa sigue al cursor con el ratón sin capturar: de la farola a la pared y vuelta', () => {
 const a = montar({ pegables: [farola([55, 49])] });
 a.c.modoPegar = true;
 a.raton(400); a.raton(650); a.raton(400);
 assert.equal(a.objetos.length, 2); assert.equal(a.paredes.length, 1);
});
test('seguir a la mirada no avisa ni quita lo que había al mirar donde no se puede pegar', () => {
 const lejos = montar({ z: 40, pegables: [farola([55, 45.5])] }), esquina = montar({ pegables: [farola([55, 49])], esquina: true }), cielo = montar();
 cielo.escena.camara.lookAt(55, 9, 46);
 for (const a of [lejos, cielo, esquina]) {
  a.c.modoPegar = true; a.raton(400);
  assert.deepEqual([a.avisos, a.objetos], [[], []]);
  if (a !== esquina) assert.deepEqual(a.paredes, []); // la esquina es también una pared, y ahí sí se puede
 }
});
test('con el dedo, sin apuntar o a medio pegar, la vista previa no sigue nada', () => {
 for (const x of ['dedo', 'sin apuntar', 'pegando', 'pausado'] as const) {
  const a = montar({ pegables: [farola([55, 49])] });
  a.c.modoPegar = x !== 'sin apuntar'; a.escena.pegando = x === 'pegando'; a.c.pausado = x === 'pausado';
  a.raton(400, x === 'dedo' ? 'touch' : 'mouse');
  assert.equal(a.objetos.length + a.paredes.length, 0, x);
 }
});
test('al volver a apuntar manda otra vez la propuesta hasta que se mueva el ratón', () => {
 const a = montar({ pegables: [farola([55, 49])] });
 a.c.modoPegar = true; a.raton(400); assert.equal(a.c.siguiendo, true);
 a.c.modoPegar = false; a.c.modoPegar = true;
 assert.equal(a.c.siguiendo, false); a.escena.alPaso!(0.05); assert.equal(a.objetos.length, 1);
});
test('pegar: en una escultura, donde da el dedo; con algo delante, no; y de lejos se avisa', () => {
 const o = ESCULTURAS.find(x => x.id === 'escultura:paseante')!, m = montar({ pared: false });
 m.escena.calleActual.p = [o.p[0], o.p[1] + 1.5];
 m.escena.monumentos.tocada = () => ({ de: 'paseante', punto: new THREE.Vector3(o.p[0] + 0.1, 1.3, o.p[1] + 0.2), distancia: 1.3 });
 m.c.modoPegar = true;
 m.tocar();
 assert.equal(m.objetos[0]?.superficie.objeto, o.id);
 assert.ok(Math.abs(m.objetos[0].u - Math.atan2(0.1, 0.2)) < 1e-6 && Math.abs(m.objetos[0].v - 1.3) < 1e-6);
 m.escena.calleActual.p = [o.p[0], o.p[1] + 9];
 m.tocar();
 assert.equal(m.objetos.length, 1);
 assert.match(m.avisos[0], /acércate/);
});
test('en el metro: se pega en el muro del andén, y lo de la calle, que está encima, no se toca', () => {
 for (const [poster, espera] of [[1.5, 'p1'], [9, null]] as const) {
  const a = montar({ pegables: [farola([76, 40])], pegatina: 1, poster }), n = crearNoviciado(a.escena.grafico.terreno), y = n.y.anden + 1.5;
  Object.assign(a.escena, { aqui: () => n.mundo, bajoTierra: true, calleActual: { p: [77, 40], rumbo: -Math.PI / 2, cabeceo: 0 } });
  a.escena.camara.position.set(78, y, 40); a.escena.camara.lookAt(75, y, 40);
  a.tocar();
  assert.deepEqual(a.tocados, [espera]); // el póster de delante del muro, sí; el que queda detrás, no
  a.c.modoPegar = true; a.tocar();
  assert.equal(a.objetos.length, 0);
  assert.equal(a.paredes[0].tramo.edificio.split(':')[2], 'anden-oeste');
  assert.ok(Math.abs(a.paredes[0].y - 1.5) < 1e-6);
 }
});
