// Una sola pestaña juega, y otra se lo puede quitar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type DeQuien, Turno } from '../calle/red/turno.ts';

/** Los candados del navegador, con un solo nombre. */
class Candados {
 private dueno: { echar: () => void } | null = null;
 request = (async (_: string, como: LockOptions, f: (l: Lock | null) => unknown) => {
  await null;
  if (this.dueno && !como.steal) return f(null);
  this.dueno?.echar();
  const yo = { echar: () => {} }, echado = new Promise((_, no) => { yo.echar = () => no(new Error('robado')); });
  this.dueno = yo;
  try { return await Promise.race([f({ name: 'x', mode: 'exclusive' }), echado]); } finally { if (this.dueno === yo) this.dueno = null; }
 }) as LockManager['request'];
}
const pasa = () => new Promise(r => setImmediate(r));
function pestana(c: Candados | undefined) {
 const t = new Turno(c), dice: DeQuien[] = [];
 t.alCambiar = d => dice.push(d);
 return { t, dice };
}

test('la segunda pestaña no juega hasta que lo pide, y entonces deja de hacerlo la primera', async () => {
 const c = new Candados(), a = pestana(c), b = pestana(c);
 a.t.pedir(); await pasa();
 b.t.pedir(); await pasa();
 assert.deepEqual([a.dice, b.dice], [['mio'], ['otra']]);
 b.t.quitar(); await pasa();
 assert.deepEqual([a.dice, b.dice], [['mio', 'otra'], ['otra', 'mio']]);
 a.t.quitar(); await pasa();
 assert.deepEqual([a.dice.at(-1), b.dice.at(-1)], ['mio', 'otra']);
});

test('al dejar la calle queda libre para otra', async () => {
 const c = new Candados(), a = pestana(c), b = pestana(c);
 a.t.pedir(); await pasa();
 a.t.soltar(); await pasa();
 b.t.pedir(); await pasa();
 assert.deepEqual([a.dice, b.dice], [['mio', 'libre'], ['mio']]);
});

test('soltar antes de que contesten no deja el turno cogido', async () => {
 const c = new Candados(), a = pestana(c), b = pestana(c);
 a.t.pedir(); a.t.soltar(); await pasa();
 b.t.pedir(); await pasa();
 assert.deepEqual([a.dice, b.dice], [[], ['mio']]);
});

test('sin candados en el navegador juegan todas', () => {
 const a = pestana(undefined);
 a.t.pedir();
 assert.deepEqual(a.dice, globalThis.navigator?.locks ? [] : ['mio']);
});

test('soltar y volver a pedir enseguida (se cambia de crew o de cuenta) no es otra pestaña', async () => {
 const c = new Candados(), a = pestana(c), b = pestana(c);
 a.t.pedir(); await pasa();
 a.t.soltar(); a.t.pedir(); await pasa();
 assert.deepEqual(a.dice, ['mio', 'libre', 'mio']);
 a.t.soltar(); a.t.pedir(); a.t.soltar(); await pasa();
 b.t.pedir(); await pasa();
 assert.deepEqual(b.dice, ['mio'], 'y no se queda cogido');
});
