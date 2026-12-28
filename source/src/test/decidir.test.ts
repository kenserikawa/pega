// Lo que decide la interfaz de la calle compartida, sin React: de quién es lo tocado, si aún se puede pegar y dónde va el foco.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deQuien, paraQuitar, trasPreparar } from '../calle/red/decidir.ts';
import { recordarFoco, siguienteFoco } from '../calle/red/foco.ts';

const red = (mias: string[], enteras = mias) => ({ esMia: (id: string) => mias.includes(id), todaMia: (id: string) => enteras.includes(id) });

test('de quién es lo que se toca', () => {
 for (const tipo of ['poster', 'pegatina', 'pieza'] as const) {
  const x = { tipo, id: '0,0:a' };
  assert.equal(deQuien(x, false, undefined), 'de-antes', 'sin servidor');
  assert.equal(deQuien(x, false, red([])), 'de-antes', 'lo guardado aquí antes de compartir');
  assert.equal(deQuien(x, true, red([])), 'ajena');
  assert.equal(deQuien(x, true, red(['0,0:a'])), 'mia');
 }
 assert.equal(deQuien({ tipo: 'pieza', id: 'g' }, true, red(['g'], [])), 'en-parte');
 // solo una pieza puede ser de varios
 assert.equal(deQuien({ tipo: 'poster', id: 'p' }, true, red(['p'], [])), 'mia');
});

test('qué se puede hacer con ello', () => {
 for (const tipo of ['poster', 'pegatina'] as const) {
  assert.equal(paraQuitar(tipo, 'de-antes'), 'Despegar');
  assert.equal(paraQuitar(tipo, 'mia'), 'Despegar');
  assert.equal(paraQuitar(tipo, 'ajena'), null);
 }
 assert.deepEqual((['de-antes', 'mia', 'en-parte', 'ajena'] as const).map(q => paraQuitar('pieza', q)), ['Borrar pieza', 'Borrar pieza', 'Borrar lo mío', null]);
});

test('al estar la firma se pega solo si aún se puede, y un fallo al pegar no se le achaca a la firma', async () => {
 const pasa: string[] = [];
 const con = (sigue: boolean) => trasPreparar(async () => 'firma', () => sigue, f => { pasa.push('pega ' + f); }, () => pasa.push('falla'));
 await con(true);
 assert.deepEqual(pasa.splice(0), ['pega firma']);
 await con(false);
 assert.deepEqual(pasa.splice(0), []);
 await trasPreparar(async () => { throw new Error('rota'); }, () => true, () => { pasa.push('pega'); }, () => pasa.push('falla'));
 assert.deepEqual(pasa.splice(0), ['falla']);
 await assert.rejects(trasPreparar(async () => 1, () => true, () => { throw new Error('de la escena'); }, () => pasa.push('falla')), /de la escena/);
 assert.equal(pasa.length, 0);
 // se mira después de esperar, no antes
 let sigue = true;
 const va = trasPreparar(async () => 1, () => sigue, () => { pasa.push('pega'); }, () => {});
 sigue = false;
 await va;
 assert.equal(pasa.length, 0);
});

test('el tabulador da vueltas dentro del diálogo, también si el foco se había perdido', () => {
 assert.deepEqual([siguienteFoco(2, 0, false), siguienteFoco(2, 1, false), siguienteFoco(2, -1, false)], [1, 0, 0]);
 assert.deepEqual([siguienteFoco(2, 0, true), siguienteFoco(2, 1, true), siguienteFoco(2, -1, true)], [1, 0, 1]);
});

test('el foco vuelve a quien abrió, aunque el botón sea otro, y no tras un clic', () => {
 const g = globalThis as { document?: unknown }, antes = g.document;
 let enfocado = '';
 const boton = (nombre: string, texto: string, conTeclado = true, isConnected = true) =>
  ({ textContent: texto, isConnected, matches: (s: string) => s === ':focus-visible' && conTeclado, focus() { enfocado = nombre; } });
 const nuevos = [boton('otro', 'FPintar'), boton('nuevo', 'EPegar')];
 try {
  for (const [activo, sale] of [[boton('viejo', 'EPegar', true, false), 'nuevo'], [boton('mismo', 'x'), 'mismo'], [boton('clic', 'EPegar', false, false), ''], [boton('ido', 'zz', true, false), ''], [null, '']] as const) {
   enfocado = '';
   g.document = { activeElement: activo, querySelectorAll: () => nuevos };
   recordarFoco()();
   assert.equal(enfocado, sale);
  }
 } finally { g.document = antes; }
});
