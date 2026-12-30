import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guardarPartida, leerPartida, type Situacion } from '../calle/partida.ts';

function almacen(): Storage {
 const x = new Map<string, string>();
 return { getItem: (k: string) => x.get(k) ?? null, setItem: (k: string, v: string) => { x.set(k, v); } } as unknown as Storage;
}
const T0 = 1_800_000_000_000;
const EN: Situacion = { p: [77, 44], rumbo: 1.2, abajo: true, estado: 'libre', latas: 2, castigado: true, cojera: 3, stamina: 0.4, llamando: [77, 40] };

test('partida: se vuelve con todo igual, desde cualquier pestaña y por mucho que se tarde', () => {
 const a = almacen();
 for (const estado of ['libre', 'cogido', 'hospital'] as const) {
  guardarPartida(a, 'k', { ...EN, estado }, 7, T0);
  assert.deepEqual(leerPartida(a, 'k'), { ...EN, estado, cruce: 7, t: T0 });
 }
});
test('partida: sin almacén, vacío, roto o manipulado no rompe nada', () => {
 const roto = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } } as unknown as Storage;
 for (const a of [null, roto, almacen()]) assert.equal(leerPartida(a, 'k'), null);
 guardarPartida(roto, 'k', EN, null, T0);
 const l = almacen();
 const base = { version: 1, ...EN, t: T0, cruce: null };
 for (const x of ['{', '[]', 'null', JSON.stringify({ ...base, p: [1] }), JSON.stringify({ ...base, p: [1e9, 0] }), JSON.stringify({ ...base, estado: 'rey' }), JSON.stringify({ ...base, rumbo: 'x' }), JSON.stringify({ ...base, version: 2 })]) {
  l.setItem('k', x);
  assert.equal(leerPartida(l, 'k'), null, x);
 }
 l.setItem('k', JSON.stringify({ ...base, latas: 999, cojera: -4, stamina: 8, llamando: 3 }));
 const x = leerPartida(l, 'k')!;
 assert.deepEqual([x.latas, x.cojera, x.stamina, x.llamando], [0, 0, 1, null]);
});
test('partida: la altura se guarda solo si la hay; sin ella, todo como antes', () => {
 const a = almacen(), viejo = { version: 1, ...EN, t: T0, cruce: null };
 a.setItem('k', JSON.stringify(viejo));
 const { version: _, ...antes } = viejo;
 assert.deepStrictEqual(leerPartida(a, 'k'), antes, 'una partida sin «y» no la gana');
 guardarPartida(a, 'k', { ...EN, y: undefined }, null, T0);
 assert.equal(a.getItem('k'), JSON.stringify(viejo));
 for (const y of [13, 0, -2.5]) {
  guardarPartida(a, 'k', { ...EN, y }, null, T0);
  assert.equal(leerPartida(a, 'k')!.y, y);
 }
 for (const y of ['x', '13', null, {}]) {
  a.setItem('k', JSON.stringify({ ...viejo, y }));
  assert.deepStrictEqual(leerPartida(a, 'k'), antes, JSON.stringify(y));
 }
 a.setItem('k', JSON.stringify(viejo).replace('"version":1', '"version":1,"y":1e999'));
 assert.deepStrictEqual(leerPartida(a, 'k'), antes, 'infinito');
});
