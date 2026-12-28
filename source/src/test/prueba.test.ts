import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Farola, Punto, Senal } from '../../datos/lib/tipos.ts';
import { pegatinasDePrueba } from '../calle/prueba.ts';

const farola = (id: string, p: Punto): Farola => ({ id, tipo: 'farola', p, modelo: 'LBE002', luz: 'DESCARGA', posicion: 'real' });
const senal: Senal = { id: 'senal:1', tipo: 'senal', p: [10, 0], rumbo: 0.4, placas: [{ codigo: 'R-101', descripcion: 'R-101', alta: '2016-10-07' }], soporte: 'poste', posicion: 'real' };

test('pegatinas de prueba: las pedidas, con 20 firmas, solo en los objetos a menos de 60 m y siempre las mismas', () => {
 const pegables = [farola('farola:1', [0, 10]), senal, farola('farola:lejos', [0, 61])];
 const { pegatinas, firmas } = pegatinasDePrueba(pegables, [0, 0], 2000);
 assert.equal(pegatinas.length, 2000);
 assert.equal(new Set(pegatinas.map(p => p.id)).size, 2000);
 assert.equal(new Set(pegatinas.map(p => p.firma)).size, 20);
 assert.ok(pegatinas.every(p => p.firma in firmas));
 assert.deepEqual([...new Set(pegatinas.map(p => p.objeto))].sort(), ['farola:1', 'senal:1']);
 assert.deepEqual(pegatinasDePrueba(pegables, [0, 0], 2000).pegatinas, pegatinas);
});
test('pegatinas de prueba: sin objetos cerca no hay ninguna', () => {
 assert.deepEqual(pegatinasDePrueba([farola('farola:lejos', [0, 61])], [0, 0], 2000).pegatinas, []);
});
