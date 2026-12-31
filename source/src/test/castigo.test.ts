import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { alVolver, Castigo } from '../calle/castigo.ts';

/** Un almacén como localStorage, compartido entre pestañas. */
function almacen(): Storage {
 const x = new Map<string, string>();
 return { getItem: (k: string) => x.get(k) ?? null, setItem: (k: string, v: string) => { x.set(k, v); }, removeItem: (k: string) => { x.delete(k); } } as unknown as Storage;
}
const T0 = 1_800_000_000_000;
/** Dos pestañas (o la misma, recargada) sobre el mismo almacén, con un reloj que se adelanta a mano. */
function pestanas() {
 const reloj = { t: T0 }, a = almacen(), abrir = () => new Castigo(a, 'k', () => reloj.t);
 return { reloj, a, abrir, pasan: (s: number) => { reloj.t += s * 1000; } };
}

test('castigo: la zona vigilada sigue tras recargar, con lo que le quede, y caduca', () => {
 const { abrir, pasan } = pestanas();
 abrir().vigilar([10, 20], 45);
 pasan(15);
 assert.deepEqual(abrir().alCargar().vigilada, { p: [10, 20], cuenta: 30 });
 pasan(30);
 assert.equal(abrir().alCargar().vigilada, null);
});
test('castigo: recargar con la patrulla encima cuenta como que te cojan', () => {
 const { abrir, pasan } = pestanas();
 abrir().alerta([1, 2]);
 pasan(10);
 assert.deepEqual(abrir().alCargar().vigilada, { p: [1, 2], cuenta: AJUSTES.vigilada });
 pasan(20);
 assert.deepEqual(abrir().alCargar().vigilada, { p: [1, 2], cuenta: AJUSTES.vigilada - 20 }, 'recargar otra vez no lo alarga');
});
test('castigo: si escapas, no queda nada; y no borra una zona vigilada de antes', () => {
 const { abrir } = pestanas(), x = abrir();
 x.alerta([1, 2]);
 x.alerta(null);
 assert.equal(abrir().alCargar().vigilada, null);
 x.vigilar([5, 5], 45);
 x.alerta([300, 2]);
 x.alerta(null);
 assert.deepEqual(abrir().alCargar().vigilada, { p: [5, 5], cuenta: 45 });
});
test('castigo: volver mucho después de cerrar a media persecución no castiga', () => {
 const { abrir, pasan } = pestanas();
 abrir().alerta([1, 2]);
 pasan(600);
 assert.equal(abrir().alCargar().vigilada, null);
});
test('castigo: otra pestaña abierta ve la alerta y, si escapas, deja de verla', () => {
 const { abrir } = pestanas(), una = abrir(), otra = abrir();
 una.alerta([1, 2]);
 assert.deepEqual(otra.ahora().vigilada, { p: [1, 2], cuenta: AJUSTES.vigilada });
 una.alerta(null);
 assert.equal(otra.ahora().vigilada, null);
});
test('castigo: la espera de la patrulla no vuelve a empezar al recargar, pero se olvida a los 10 minutos', () => {
 const { abrir, pasan } = pestanas();
 abrir().esperar(4.2);
 pasan(60);
 assert.equal(abrir().alCargar().espera, 4.2);
 pasan(600);
 assert.equal(abrir().alCargar().espera, null);
});
test('castigo: sin almacén, o con él roto, vale lo de esta pestaña', () => {
 const roto = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } } as unknown as Storage;
 for (const a of [null, roto]) {
  const x = new Castigo(a, 'k', () => T0);
  assert.deepEqual(x.alCargar(), { vigilada: null, espera: null, cogido: false });
  x.vigilar([1, 2], 45);
  assert.deepEqual(x.ahora().vigilada, { p: [1, 2], cuenta: 45 });
 }
});
test('castigo: un dato manipulado no rompe nada ni castiga más de la cuenta', () => {
 const { a, abrir } = pestanas();
 for (const v of ['', '{', '[]', 'null', '{"version":1,"vigilada":{"p":[1],"hasta":9e15}}', '{"version":1,"vigilada":{"p":["a",2],"hasta":1}}', '{"version":1,"espera":{"quedan":-3,"hasta":9e15}}']) {
  a.setItem('k', v);
  assert.deepEqual(abrir().alCargar(), { vigilada: null, espera: null, cogido: false }, v);
 }
 a.setItem('k', JSON.stringify({ version: 1, vigilada: { p: [1, 2], hasta: T0 + 9e9 } }));
 assert.equal(abrir().alCargar().vigilada!.cuenta, AJUSTES.vigilada);
});
test('castigo: dice si se cerró con la patrulla encima, y una sola vez', () => {
 const { abrir, pasan } = pestanas();
 abrir().alerta([1, 2]);
 pasan(5);
 assert.equal(abrir().alCargar().cogido, true);
 assert.equal(abrir().alCargar().cogido, false, 'la segunda vez, ya estaba contado');
 abrir().alerta([1, 2]);
 pasan(600);
 assert.equal(abrir().alCargar().cogido, false, 'caducada');
 abrir().vigilar([1, 2], 45);
 assert.equal(abrir().alCargar().cogido, false, 'solo hay zona vigilada');
});

test('castigo: el radio de la zona vigilada se guarda con ella; al recargar con la patrulla encima, el que se diga', () => {
 const { reloj, abrir } = pestanas();
 abrir().vigilar([1, 2], 40, 90);
 assert.deepEqual(abrir().ahora().vigilada, { p: [1, 2], cuenta: 40, radio: 90 });
 abrir().alerta([3, 4], 80);
 reloj.t += 1000;
 assert.equal(abrir().alCargar().cogido, true);
 assert.deepEqual(abrir().ahora().vigilada, { p: [3, 4], cuenta: AJUSTES.vigilada, radio: 80 });
});
test('castigo: tras una pausa larga a media persecución se sabe que era la patrulla; si escapas o te cogen, no queda', () => {
 const { reloj, abrir } = pestanas();
 assert.equal(abrir().enAlerta, null);
 abrir().alerta([1, 2]);
 reloj.t += 300_000;
 assert.deepEqual([abrir().enAlerta, abrir().alCargar().cogido], [{ quien: 'patrulla' }, false]);
 abrir().alerta(null);
 assert.equal(abrir().enAlerta, null);
 abrir().alerta([1, 2]); abrir().vigilar([1, 2], 45);
 assert.equal(abrir().enAlerta, null);
});
test('castigo: un radio que no lo es no vale', () => {
 const { a, abrir } = pestanas();
 for (const radio of ['90', -1, 0, 1e6]) {
  a.setItem('k', JSON.stringify({ version: 1, vigilada: { p: [1, 2], hasta: T0 + 9000, radio } }));
  assert.deepEqual(abrir().ahora().vigilada, { p: [1, 2], cuenta: 9 }, String(radio));
 }
});

const calor3 = { version: 1 as const, nivel: 3, frio: 20 }, FRIO = { version: 1, nivel: 0, frio: 0 };
const cogido = (t: number) => ({ estado: 'cogido' as const, p: [7, 8] as [number, number], t });
test('al volver: perseguido por la patrulla, calor a 0 y la zona del nivel con el que corría; también si la alerta caducó en pausa', () => {
 for (const s of [1, 300]) {
  const { reloj, abrir, pasan } = pestanas();
  abrir().alerta([1, 2], 80); pasan(s); // corría con calor 2, y al verte subió a 3
  assert.deepEqual(alVolver(abrir(), calor3, cogido(reloj.t), reloj.t), { cogido: s === 1, calor: FRIO });
  assert.equal(abrir().ahora().vigilada!.radio, 80);
  assert.equal(abrir().enAlerta, null, 'ya está cobrada');
  assert.deepEqual(alVolver(abrir(), calor3, cogido(reloj.t), reloj.t).calor, calor3, 'recargar otra vez no la cobra de nuevo');
  assert.equal(abrir().ahora().vigilada!.radio, 80);
 }
});
test('al volver: perseguido por el secreta, un vigilante o un guardia, el calor no cambia y la zona es la de siempre', () => {
 for (const s of [1, 300]) {
  const { reloj, abrir, pasan } = pestanas();
  abrir().alerta([1, 2], undefined, true); pasan(s);
  assert.deepEqual(alVolver(abrir(), calor3, cogido(reloj.t), reloj.t), { cogido: s === 1, calor: calor3 });
  assert.ok(abrir().ahora().vigilada);
  assert.equal(abrir().ahora().vigilada!.radio, undefined);
  assert.equal(abrir().enAlerta, null);
 }
 const { reloj, abrir } = pestanas();
 assert.deepEqual(alVolver(abrir(), calor3, cogido(reloj.t), reloj.t), { cogido: false, calor: calor3 });
 assert.deepEqual(abrir().ahora().vigilada, { p: [7, 8], cuenta: AJUSTES.vigilada });
});
test('al volver: en calma no cambia nada', () => {
 const { reloj, abrir } = pestanas();
 for (const p of [null, { ...cogido(reloj.t), estado: 'libre' as const }]) assert.deepEqual(alVolver(abrir(), calor3, p, reloj.t), { cogido: false, calor: calor3 });
 assert.equal(abrir().ahora().vigilada, null);
});
