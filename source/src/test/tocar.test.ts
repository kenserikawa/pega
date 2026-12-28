// Lo que hace un toque a pie de calle: pegar en un objeto o en una pared, y elegir una pegatina o un póster.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Pegable, Punto } from '../../datos/lib/tipos.ts';
import type { Escena } from '../calle/escena.ts';
import { crearMundo } from '../calle/mundo.ts';
import type { Sitio } from '../calle/pared.ts';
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
 const escena = { modo: 'calle', volando: false, pegando: false, camara, zona, mundo: () => mundo, grafico: { ciudad, terreno: mundo.terreno }, calleActual: { p, rumbo: 0, cabeceo: 0 },
  pegatinas: { tocada: tocable('s1', pegatina) }, posteres: { tocado: tocable('p1', poster) }, piezas: { tocada: () => null } };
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
 return { c, tocar, paredes, objetos, avisos, tocados, escena };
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
 assert.deepEqual(a.avisos, ['Aquí no cabe la pegatina.']); assert.equal(a.paredes.length, 0);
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
