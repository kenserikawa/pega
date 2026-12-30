// Pintar y pegar en Noviciado en la calle compartida: el servidor conoce los mismos muros que la web, aunque no sepa de cuestas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { idMarca } from '../comun/marcas.ts';
import { indiceDe, posicionDe } from '../comun/sitio.ts';
import { crearNoviciado } from '../calle/noviciado.ts';
import { tramos } from '../calle/pared.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { zonaReal } from './zonaReal.ts';

const ZONA_REAL = zonaReal(), INDICE = indiceDe(ZONA_REAL), N = crearNoviciado(terrenoDe(ZONA_REAL)), MUROS = N.paredes.flatMap(e => tramos(e));
const trazo = (edificio: string, tramo: number, s: number, y: number, ancho: number, alto: number) =>
 ({ tipo: 'trazo' as const, id: idMarca('t'), pieza: idMarca('g'), edificio, tramo, s, y, ancho, alto, color: '#16151c', grosor: 110, puntos: [0, 0, 100, 0] });

test('los muros en que se pinta son los mismos con las cuestas de verdad y en el servidor', () => {
 assert.ok(MUROS.length > 5);
 for (const t of MUROS) {
  const suyo = tramos(INDICE.edificios.get(t.edificio)!).find(x => x.indice === t.indice)!;
  assert.deepEqual([suyo.a, suyo.b, suyo.normal, suyo.largo], [t.a, t.b, t.normal, t.largo], t.edificio);
  assert.ok(Math.abs(suyo.altura - t.altura) < 1e-7, t.edificio);
 }
});

test('el servidor acepta en ellos una pieza que llega al techo y un póster, y los sitúa en su muro', () => {
 for (const t of MUROS.filter(t => t.largo > 3)) {
  const p = posicionDe(INDICE, trazo(t.edificio, t.indice, t.largo / 2, t.altura - 0.75, 2, 1.5));
  assert.ok(p, t.edificio);
  assert.ok(Math.hypot(p[0] - (t.a[0] + t.b[0]) / 2, p[1] - (t.a[1] + t.b[1]) / 2) < 1e-6);
  assert.ok(posicionDe(INDICE, { tipo: 'poster', id: idMarca('p'), firma: 'x', edificio: t.edificio, tramo: t.indice, s: t.largo / 2, y: 1.5, giro: 0 }));
 }
});

test('en escaleras, taquillas y vías, ni con una marca hecha a mano', () => {
 for (const w of N.paredes) if (!/:(anden|vestibulo|pasillo)/.test(w.id)) assert.equal(posicionDe(INDICE, trazo(w.id, 0, 1.1, 1, 2, 1.5)), null, w.id);
});
