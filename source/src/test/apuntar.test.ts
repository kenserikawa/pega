// Dónde se propone pegar: el orden entre lo tocado, los objetos y las paredes, y que la propuesta no baile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pegable, Punto } from '../../datos/lib/tipos.ts';
import { type Blanco, elegirBlanco, metrosA, proponer, type Propuesta } from '../calle/apuntar.ts';
import { crearMundo } from '../calle/mundo.ts';
import { ALCANCE } from '../calle/pared.ts';
import { posterAMano } from '../calle/zonas.ts';
import { objetoAMano } from '../calle/superficies.ts';
import { ZONA_PRUEBA, caja4, edificio, farola } from './zonaPrueba.ts';

// La fachada de la manzana está en z = 50 y se está delante de ella; rumbo 0 la mira, π le da la espalda.
const M = crearMundo(ZONA_PRUEBA), GIRO = 0.1, ESPALDA = Math.PI;
const que = (p: Propuesta | null) => (!p ? 'nada' : p.blanco.tipo === 'pared' ? (p.camino ? 'pared con flecha' : 'pared') : p.blanco.sitio.superficie.objeto);
const pared = (desde: Punto): Blanco => ({ tipo: 'pared', sitio: posterAMano(M, desde)!.sitio });
const objeto = (o: Pegable, desde: Punto): Blanco => ({ tipo: 'objeto', sitio: objetoAMano(M, [o], desde, null, GIRO)! });

test('elegir: el objeto que se tiene delante gana a la pared, y con el giro que toca', () => {
 const r = elegirBlanco(M, [farola([55, 45.5])], [55, 47], ESPALDA, GIRO);
 assert.equal(que(r), 'f');
 assert.equal(r!.blanco.tipo === 'objeto' && r!.blanco.sitio.giro, GIRO);
});
test('elegir: si no se mira al objeto, la pared que está a mano', () => {
 assert.equal(que(elegirBlanco(M, [farola([55, 45.5])], [55, 47], 0, GIRO)), 'pared');
 assert.equal(que(elegirBlanco(M, [farola([55, 44.5])], [55, 47], ESPALDA, GIRO)), 'pared'); // mirándolo, pero a más de 2 m
});
test('elegir: sin pared a mano, el objeto a 4 m aunque no se mire, antes que una pared a la que hay que andar', () => {
 assert.equal(que(elegirBlanco(M, [farola([55, 37])], [55, 40], 0, GIRO)), 'f');
 const r = elegirBlanco(M, [farola([55, 35])], [55, 40], 0, GIRO)!;
 assert.equal(que(r), 'pared con flecha'); assert.ok(r.metros > 0);
 assert.equal(que(elegirBlanco(crearMundo({ ...ZONA_PRUEBA, edificios: [] }), [], [55, 40], 0, GIRO)), 'nada');
});
test('proponer: lo tocado manda mientras siga a 4 m, sea pared u objeto; tocar lo otro lo sustituye', () => {
 const f = farola([55, 45.5]), p: Punto = [55, 47], deLaPared = pared(p), delObjeto = objeto(f, p);
 const a = proponer(M, [f], p, ESPALDA, GIRO, deLaPared, null)!;
 assert.equal(a.blanco, deLaPared);
 const b = proponer(M, [f], [55, 46.2], ESPALDA, GIRO, deLaPared, a)!; // más de 0,5 m, y mirando a la farola
 assert.equal(b.blanco, deLaPared);
 const c = proponer(M, [f], p, 0, GIRO, delObjeto, b)!;
 assert.equal(c.blanco, delObjeto);
 const lejos: Punto = [55, 41]; // a 9 m de la pared y a 4,4 de la farola
 assert.ok(metrosA(delObjeto, lejos) > ALCANCE);
 assert.equal(que(proponer(M, [f], lejos, 0, GIRO, delObjeto, c)), 'pared con flecha');
});
test('proponer: el objeto tocado se suelta al quedar detrás de una esquina, aunque siga a 4 m', () => {
 const f = farola([55, 45.5]), tocado = objeto(f, [57, 45.5]), conEsquina = crearMundo({ ...ZONA_PRUEBA, edificios: [...ZONA_PRUEBA.edificios, edificio('e', caja4(54, 43, 56, 44.5))] });
 for (const [m, sigue] of [[M, true], [conEsquina, false]] as const) {
  let antes: Propuesta | null = null;
  // bordea la esquina a pasos cortos; el último es de pocos centímetros
  for (const z of [45.5, 45, 44.5, 44, 43.5, 43.1, 43]) antes = proponer(m, [f], [56.8, z], ESPALDA, GIRO, tocado, antes);
  assert.ok(metrosA(tocado, [56.8, 43]) < ALCANCE);
  assert.equal(antes?.blanco === tocado, sigue);
  assert.equal(que(antes) === 'f', sigue);
 }
});
test('proponer: sin moverse más de 0,5 m no cambia; después, se elige otra vez', () => {
 const f = farola([55, 44.6]), a = proponer(M, [f], [55, 47], ESPALDA, GIRO, null, null)!;
 assert.equal(que(a), 'pared');
 // a menos de 2 m de la farola, y mirándola, pero solo se ha andado 0,45 m
 const b = proponer(M, [f], [55, 46.55], ESPALDA, GIRO, null, a)!;
 assert.equal(b.blanco, a.blanco);
 const c = proponer(M, [f], [55, 46.4], ESPALDA, GIRO, null, b)!;
 assert.equal(que(c), 'f');
 assert.equal(proponer(M, [f], [55, 46.8], ESPALDA, GIRO, null, c)!.blanco, c.blanco); // y vuelve un poco: sigue la farola
});
test('proponer: al salir de su alcance se cambia aunque se haya andado menos de 0,5 m', () => {
 const f = farola([55, 36.1]), a = proponer(M, [f], [55, 40], 0, GIRO, null, null)!;
 assert.equal(que(a), 'f');
 assert.equal(que(proponer(M, [f], [55, 40.3], 0, GIRO, null, a)), 'pared con flecha');
});
test('proponer: girarse hacia un objeto lo propone; apartar la vista no cambia nada', () => {
 const f = farola([55, 45.5]), p: Punto = [55, 47], a = proponer(M, [f], p, 0, GIRO, null, null)!;
 assert.equal(que(a), 'pared');
 assert.equal(proponer(M, [f], p, 0.3, GIRO, null, a)!.blanco, a.blanco);
 const b = proponer(M, [f], p, ESPALDA, GIRO, null, a)!;
 assert.equal(que(b), 'f');
 // si no, al buscar otro sitio con la vista la cámara volvería sola a este
 for (const rumbo of [ESPALDA + 0.4, 0, -2]) assert.equal(proponer(M, [f], p, rumbo, GIRO, null, b)!.blanco, b.blanco, `${rumbo}`);
});
test('proponer: la pared propuesta no se corre al andar mientras siga a mano', () => {
 const a = proponer(M, [], [55, 47], 0, GIRO, null, null)!, b = proponer(M, [], [56, 47], 0, GIRO, null, a)!;
 assert.equal(b.blanco, a.blanco);
 const c = proponer(M, [], [55, 40], 0, GIRO, null, null)!, d = proponer(M, [], [55, 46.5], 0, GIRO, null, c)!;
 assert.equal(que(c), 'pared con flecha'); assert.equal(que(d), 'pared'); // con flecha sí: al llegar es la de aquí
});
test('proponer: andando junto a una farola y una pared no se alternan; al dejarla a un lado, la pared', () => {
 const f = farola([55, 47]), vistos: string[] = [];
 let antes: Propuesta | null = null;
 // pasa a 0,9 m de la farola, con la fachada siempre a mano
 for (let x = 52.5; x < 58; x += 0.1) {
  antes = proponer(M, [f], [x, 47.9], Math.PI / 2, GIRO, null, antes);
  if (vistos.at(-1) !== que(antes)) vistos.push(que(antes));
 }
 assert.deepEqual(vistos, ['pared', 'f', 'pared']);
 const a = proponer(M, [f], [55, 48.6], ESPALDA, GIRO, null, null)!, b = proponer(M, [f], [55.6, 48.6], ESPALDA + 0.8, GIRO, null, a)!;
 assert.equal(que(a), 'f'); assert.equal(que(b), 'f'); // a 57° o menos sigue
 assert.equal(que(proponer(M, [f], [55.6, 48.6], 0, GIRO, null, a)), 'pared'); // de espaldas, no
});
test('proponer: andando junto a una señal de varias placas se sigue proponiendo la placa, no el poste ni la pared', () => {
 const placas = ['R-101', 'R-101'].map(codigo => ({ codigo, descripcion: codigo, alta: '2016-10-07' }));
 const s: Pegable = { id: 's', tipo: 'senal', p: [55, 47], rumbo: -Math.PI / 2, placas, soporte: 'poste', posicion: 'real' }, vistos: string[] = [];
 let antes: Propuesta | null = null;
 // hacia ella, viéndola de frente, y con la fachada siempre a mano
 for (let x = 52.5; x < 54.5; x += 0.1) {
  antes = proponer(M, [s], [x, 47.7], Math.PI / 2, GIRO, null, antes);
  const b = antes!.blanco, q = b.tipo === 'pared' ? 'pared' : `${b.sitio.superficie.parte}/${b.sitio.superficie.cara}`;
  if (vistos.at(-1) !== q) vistos.push(q);
 }
 assert.deepEqual(vistos, ['pared', 'placa:1/0']);
});
