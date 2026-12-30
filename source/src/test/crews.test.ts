import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acierto, centroDeCelda, faltaEnHoja, rejillaDe, terminada } from '../calle/boceto.ts';
import { esTrazo } from '../calle/graffiti.ts';
import { metrosDePieza } from '../calle/obra.ts';
import { AMARILLO, COLORES, NOMBRES } from '../calle/paleta.ts';
import { activas, CREWS, crewActiva, inicial } from '../comun/crews.ts';
import { ALTO_FIRMA, ANCHO_FIRMA, firmaDe, piezaDe, SITIO_FIRMA } from '../comun/piezasCrew.ts';

test('crews: cada una con su id, su inicial y su color, que es uno de los botes y no el amarillo de lo jugable', () => {
 assert.equal(new Set(CREWS.map(c => c.id)).size, CREWS.length);
 for (const c of CREWS) assert.match(c.id, /^[a-z]{2,8}$/);
 assert.equal(new Set(activas().map(inicial)).size, activas().length);
 assert.equal(new Set(activas().map(c => c.color)).size, activas().length);
 for (const c of activas()) { assert.ok(COLORES.includes(c.color), c.siglas); assert.notEqual(c.color, AMARILLO); }
 assert.equal(NOMBRES.length, COLORES.length);
});

test('crews: las siglas salen del significado', () => {
 for (const c of CREWS) assert.equal(c.significado.split(/[ ,]+/).filter(p => p !== 'de').map(p => p[0].normalize('NFD')[0].toUpperCase()).join(''), c.siglas);
});

test('crews: la que no existe o está retirada no vale', () => {
 for (const x of ['nada', '', null, undefined, 3, 'constructor']) assert.equal(crewActiva(x), null);
 const [una] = CREWS;
 assert.equal(crewActiva(una.id), una);
 assert.equal(crewActiva(una.id, [{ ...una, activa: false }]), null);
});

test('crews: la pieza de cada una es un boceto que se puede pintar y terminar, y ninguna cuesta mucho más que otra', () => {
 const metros = CREWS.map(({ id }) => {
  const p = piezaDe(id), r = rejillaDe(p);
  assert.ok(p.every(esTrazo), id);
  assert.equal(faltaEnHoja(p), null, id);
  assert.ok(p.length <= 25, `${id}: ${p.length} trazos`);
  assert.ok(new Set(p.map(t => t.color)).size <= 2, id);
  assert.ok(p.every(t => COLORES.includes(t.color)), id);
  for (const { puntos, grosor } of p) puntos.forEach((v, i) => assert.ok(Math.abs(v) + grosor / 2 <= (i % 2 ? 750 : 1000), `${id} se sale: ${v}`));
  assert.ok(terminada(acierto(r, r)), id);
  const tapada = [...r.celdas].some((v, i) => { const [x, y] = centroDeCelda(i); return v && Math.abs(x - SITIO_FIRMA[0]) <= ANCHO_FIRMA / 2 && Math.abs(y - SITIO_FIRMA[1]) <= ALTO_FIRMA / 2; });
  assert.ok(!tapada, `${id} no deja sitio a la firma`);
  return metrosDePieza({ trazos: p });
 });
 assert.ok(Math.max(...metros) / Math.min(...metros) <= 1.25, metros.map(m => m.toFixed(1)).join(' '));
});

test('crews: la firma es un solo trazo pequeño, distinto en cada una', () => {
 for (const { id, color } of CREWS) {
  const puntos = firmaDe(id);
  assert.ok(esTrazo({ color, grosor: 20, puntos }), id);
  puntos.forEach((v, i) => assert.ok(Math.abs(v) <= (i % 2 ? ALTO_FIRMA : ANCHO_FIRMA) / 2, id));
 }
 assert.equal(new Set(CREWS.map(c => firmaDe(c.id).join())).size, CREWS.length);
});
