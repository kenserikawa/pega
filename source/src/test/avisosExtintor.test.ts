import test from 'node:test';
import assert from 'node:assert/strict';
import { noPinta, noRueda, sinChorro, yaMontado } from '../calle/avisosExtintor.ts';

test('con el extintor, una pared en la que no cabe la pieza es pequeña y no «estrecha»; con la lata, como siempre', () => {
 assert.equal(noPinta('no-cabe', true), 'Esta pared se queda pequeña para el extintor.');
 assert.equal(noPinta('no-cabe', false), 'Esta pared es demasiado estrecha.');
 for (const chorro of [true, false]) {
  assert.equal(noPinta('lejos', chorro), 'Acércate a una pared.');
  assert.equal(noPinta('sin-hueco', chorro), 'Aquí no hay sitio para pintar.');
 }
 assert.equal(noPinta('alto', true), 'Ahí no llega el chorro.');
});
test('en el móvil los avisos dicen el botón y no la tecla', () => {
 const dice = (tactil: boolean) => [noRueda(tactil), sinChorro('vacio', tactil), yaMontado(tactil)];
 for (const x of dice(true)) assert.doesNotMatch(x, /\([A-Z]\)/);
 assert.match(noRueda(true), /«Dejar extintor»/);
 assert.match(sinChorro('vacio', true), /«Recargar»/);
 assert.deepEqual(dice(false).map(x => x.match(/\(([A-Z])\)/)?.[1]), ['G', 'R', 'R']);
 assert.equal(sinChorro('sin-valvula', true), 'Le falta la válvula.');
});
