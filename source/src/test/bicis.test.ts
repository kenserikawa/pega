import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Punto } from '../../datos/lib/tipos.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { alLado, biciCerca, CLASES } from '../calle/bici.ts';
import { BICIS } from '../calle/bicisMalasana.ts';
import { obstaculosVida } from '../calle/mobiliario.ts';
import { crearMundo, estorbo, libre, ponerObstaculos, recintoEn, sobreCalzada } from '../calle/mundo.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { accionDe } from '../calle/teclado.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS);
ponerObstaculos(M, obstaculosVida(expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8')))));
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const SITIOS = BICIS.map(([x, z, rumbo], k) => ({ p: [x, z] as Punto, rumbo, clase: CLASES[k % 2] }));

test('bicis: 30, en la acera, enteras y fuera de recintos, árboles y terrazas', () => {
 assert.equal(SITIOS.length, 30);
 for (const { p, rumbo } of SITIOS) {
  for (const f of [-0.8, 0, 0.8]) { const q: Punto = [p[0] + Math.sin(rumbo) * f, p[1] + Math.cos(rumbo) * f]; assert.ok(libre(M, q) && !estorbo(M, q, 0.4), `${p}`); }
  assert.ok(!sobreCalzada(M, p) && recintoEn(M, p) === null, `${p}`);
  assert.ok(libre(M, alLado(M, p, rumbo)), `${p}: no hay por dónde bajarse`);
 }
});
test('bicis: repartidas, varias a la salida de los recintos y una junto al principio', () => {
 SITIOS.forEach((a, i) => SITIOS.forEach((b, j) => { if (i < j) assert.ok(lejos(a.p, b.p) > 35, `${a.p} y ${b.p}`); }));
 assert.ok(SITIOS.filter(b => RECINTOS.some(r => r.salidas.some(q => lejos(q, b.p) < 15))).length >= 10);
 assert.ok(lejos(SITIOS[0].p, Z.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p) < 45);
});
test('bicis: a mano solo la más cercana, y con la B', () => {
 const b = SITIOS[4].p;
 assert.equal(biciCerca(SITIOS, [b[0] + 1, b[1]]), 4);
 assert.equal(biciCerca(SITIOS, [b[0] + AJUSTES.bici.alcance + 0.1, b[1]]), null);
 assert.equal(accionDe('b', 'calle'), 'bici');
});
