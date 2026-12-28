import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Farola, Punto } from '../../datos/lib/tipos.ts';
import { proponer } from '../calle/apuntar.ts';
import { crearMundo, cruzaValla } from '../calle/mundo.ts';
import { encajar, objetoAMano, objetoTocado, type Rayo, superficies } from '../calle/superficies.ts';
import { puestoParaObjeto } from '../calle/zonas.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const farola: Farola = { id: 'farola:1', tipo: 'farola', p: [0, 10], modelo: 'LBE002', luz: 'DESCARGA', posicion: 'real' };
const zona = { ...ZONA_PRUEBA, edificios: [] };
const SIN = crearMundo(zona), CON = crearMundo(zona, [[[-5, 11], [5, 11]]]); // la reja, 1 m al sur de la farola
const FUERA: Punto = [0, 12], DENTRO: Punto = [0, 8];
const mirando = ([x, z]: Punto): Rayo => ({ origen: [x, 1.5, z], dir: [0, 0, Math.sign(10 - z)] });
const tocar = (m: typeof CON, p: Punto) => objetoTocado(m, [farola], mirando(p), 0.02, Infinity, p, 0);

test('pegatinas: a través de una reja no se pega, aunque se vea', () => {
 assert.equal(typeof tocar(SIN, FUERA), 'object');
 assert.equal(tocar(CON, FUERA), 'reja');
 assert.equal(typeof tocar(CON, DENTRO), 'object'); // de su lado, sí
});
test('pegatinas: tampoco se propone lo que queda tras la reja', () => {
 assert.ok(objetoAMano(SIN, [farola], FUERA, null, 0));
 assert.equal(objetoAMano(CON, [farola], FUERA, null, 0), null);
 assert.ok(objetoAMano(CON, [farola], DENTRO, null, 0));
});
test('pegatinas: lo tocado deja de valer al quedar al otro lado de la reja', () => {
 const sitio = objetoAMano(CON, [farola], DENTRO, null, 0)!, tocado = { tipo: 'objeto' as const, sitio };
 assert.equal(proponer(CON, [farola], DENTRO, 0, 0, tocado, null)?.blanco, tocado);
 assert.notEqual(proponer(CON, [farola], FUERA, Math.PI, 0, tocado, null)?.blanco, tocado);
});
test('pegatinas: para pegar no se cruza la reja', () => {
 const cerca = crearMundo(zona, [[[-5, 10.4], [5, 10.4]]]), columna = superficies(farola).find(s => s.parte === 'columna')!;
 for (let a = 0; a < 12; a++) {
  const q = puestoParaObjeto(cerca, encajar(columna, (a * Math.PI) / 6, 1.5, 0)!, DENTRO);
  assert.equal(cruzaValla(cerca, DENTRO, q), false, String(a));
 }
});
