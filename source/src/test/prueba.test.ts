import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Farola, Punto, Senal } from '../../datos/lib/tipos.ts';
import { esTrazo, medidas } from '../calle/graffiti.ts';
import { ALCANCE_SOLAPE, esSitioPoster } from '../calle/guardado.ts';
import { aLaVista, LADO, tramos } from '../calle/pared.ts';
import { crearMundo } from '../calle/mundo.ts';
import { marcasDePrueba, pegatinasDePrueba } from '../calle/prueba.ts';
import { zonaReal } from './zonaReal.ts';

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

test('marcas de prueba: las pedidas, cada póster de un autor, en sitios donde se puede y siempre las mismas', () => {
 const zona = zonaReal(), desde: Punto = [-11.5, -519.83], { posters, piezas, firmas } = marcasDePrueba(zona, desde, 200, 100);
 assert.equal(posters.length, 200); assert.equal(piezas.length, 100);
 assert.equal(new Set([...posters, ...piezas].map(p => p.id)).size, 300);
 assert.equal(new Set(posters.map(p => p.firma)).size, 200); assert.equal(new Set(Object.values(firmas)).size, 200);
 assert.ok(posters.every(p => p.firma in firmas && esSitioPoster(p)));
 const m = crearMundo(zona), pared = (p: { edificio: string; tramo: number }) => tramos(zona.edificios.find(e => e.id === p.edificio)!, m.terreno).find(t => t.indice === p.tramo)!;
 for (const p of posters) {
  const v = aLaVista(m, pared(p), p.s, LADO)!;
  assert.ok(v && p.s - v[0] >= LADO / 2 - 0.02 && v[1] - p.s >= LADO / 2 - 0.02, `${p.id}: tapado`);
  assert.ok(posters.filter(q => q.edificio === p.edificio && q.tramo === p.tramo && Math.abs(q.s - p.s) < ALCANCE_SOLAPE).length <= 10);
 }
 for (const [i, p] of piezas.entries()) {
  const { ancho } = medidas(p), t = pared(p);
  assert.ok(p.s - ancho / 2 >= 0 && p.s + ancho / 2 <= t.largo && p.trazos.length > 0 && p.trazos.every(esTrazo));
  assert.ok(!piezas.slice(0, i).some(q => q.edificio === p.edificio && q.tramo === p.tramo && Math.abs(q.s - p.s) < (ancho + medidas(q).ancho) / 2 - 0.11), `${p.id}: pisa otra`);
 }
 assert.deepEqual(marcasDePrueba(zona, desde, 200, 100), { posters, piezas, firmas });
});
test('marcas de prueba: sin paredes cerca no hay ninguna', () => {
 const { posters, piezas } = marcasDePrueba({ ...zonaReal(), edificios: [] }, [0, 0], 200, 100);
 assert.deepEqual([posters, piezas], [[], []]);
});
