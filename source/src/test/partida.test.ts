import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guardarPartida, leerPartida, type Situacion } from '../calle/partida.ts';

function almacen(): Storage {
 const x = new Map<string, string>();
 return { getItem: (k: string) => x.get(k) ?? null, setItem: (k: string, v: string) => { x.set(k, v); } } as unknown as Storage;
}
const T0 = 1_800_000_000_000;
const EN: Situacion = { p: [77, 44], rumbo: 1.2, abajo: true, estado: 'libre', latas: 2, castigado: true, cojera: 3, stamina: 0.4, llamando: [77, 40] };

test('partida: al recargar se vuelve con todo igual, por mucho que se tarde', () => {
 const s = almacen(), l = almacen();
 guardarPartida(s, l, 'k', EN, 7, T0);
 for (const t of [T0 + 100, T0 + 9e8]) assert.deepEqual(leerPartida(s, l, 'k', t), { ...EN, cruce: 7, t: T0 });
});
test('partida: recargar mientras te persiguen se recuerda, también si se cierra la pestaña y se abre otra', () => {
 const s = almacen(), l = almacen();
 guardarPartida(s, l, 'k', { ...EN, estado: 'cogido' }, null, T0);
 assert.equal(leerPartida(s, l, 'k', T0 + 100)!.estado, 'cogido', 'la misma pestaña, enseguida');
 assert.equal(leerPartida(almacen(), l, 'k', T0 + 20_000)!.estado, 'cogido', 'otra, un rato después');
});
test('partida: abrir otra pestaña mientras se juega en la primera no castiga', () => {
 const s = almacen(), l = almacen();
 guardarPartida(s, l, 'k', { ...EN, estado: 'cogido' }, null, T0);
 const x = leerPartida(almacen(), l, 'k', T0 + 500)!;
 assert.deepEqual([x.estado, x.llamando, x.p], ['libre', null, EN.p]);
});
test('partida: cada pestaña recuerda la suya', () => {
 const a = almacen(), b = almacen(), l = almacen();
 guardarPartida(a, l, 'k', EN, null, T0);
 guardarPartida(b, l, 'k', { ...EN, p: [1, 2] }, null, T0 + 10);
 assert.deepEqual(leerPartida(a, l, 'k', T0 + 20)!.p, EN.p);
});
test('partida: sin almacén, vacío, roto o manipulado no rompe nada', () => {
 const roto = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } } as unknown as Storage;
 for (const a of [null, roto, almacen()]) assert.equal(leerPartida(a, a, 'k', T0), null);
 guardarPartida(roto, null, 'k', EN, null, T0);
 const l = almacen();
 const base = { version: 1, ...EN, t: T0, cruce: null };
 for (const x of ['{', '[]', 'null', JSON.stringify({ ...base, p: [1] }), JSON.stringify({ ...base, p: [1e9, 0] }), JSON.stringify({ ...base, estado: 'rey' }), JSON.stringify({ ...base, rumbo: 'x' }), JSON.stringify({ ...base, version: 2 })]) {
  l.setItem('k', x);
  assert.equal(leerPartida(null, l, 'k', T0 + 9000), null, x);
 }
 l.setItem('k', JSON.stringify({ ...base, latas: 999, cojera: -4, stamina: 8, llamando: 3 }));
 const x = leerPartida(null, l, 'k', T0 + 9000)!;
 assert.deepEqual([x.latas, x.cojera, x.stamina, x.llamando], [0, 0, 1, null]);
});
