// Cómo se ganan las skins: de lo que ya está guardado, sin apuntar nada nuevo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES } from '../calle/ajustes.ts';
import { rachaNueva, sumarPieza } from '../calle/racha.ts';
import { avisoEstreno, estrenos, falta, ganada, guardarPuesto, leerPuesto, logros, logrosDe, SIN_COMPRAR, SIN_LOGROS, tiene } from '../calle/skins.ts';
import { PARTES, RAREZAS, SKINS } from '../comun/skins.ts';

const con = (x: Partial<typeof SIN_LOGROS>) => ({ ...SIN_LOGROS, ...x });

test('los cinco escalones: 1 y 5 piezas, racha de 5 y de 10, y una obra cerrada', () => {
 assert.deepEqual(AJUSTES.skins, { toy: { de: 'piezas', hace: 1 }, biter: { de: 'piezas', hace: 5 }, clean: { de: 'racha', hace: 5 }, fresh: { de: 'racha', hace: 10 }, king: { de: 'obras', hace: 1 } });
 assert.deepEqual(Object.keys(AJUSTES.skins), [...RAREZAS]);
 for (const r of RAREZAS) assert.equal(ganada(r, SIN_LOGROS), false, r);
 const justo = { toy: con({ piezas: 1 }), biter: con({ piezas: 5 }), clean: con({ racha: 5 }), fresh: con({ racha: 10 }), king: con({ obras: 1 }) };
 const casi = { toy: con({ piezas: 0 }), biter: con({ piezas: 4 }), clean: con({ racha: 4 }), fresh: con({ racha: 9 }), king: con({ obras: 0, piezas: 200, racha: 99 }) };
 for (const r of RAREZAS) { assert.equal(ganada(r, justo[r]), true, r); assert.equal(ganada(r, casi[r]), false, r); }
 assert.equal(ganada('toy', con({ piezas: 5 })), true, 'con cinco piezas siguen las de una');
});

test('lo hecho sale de la racha guardada, y del récord vale el mayor: el local o el de la cuenta', () => {
 let r = rachaNueva([]);
 for (const id of ['a', 'b', 'c']) r = sumarPieza(r, { id, vale: true });
 assert.deepEqual(logrosDe(r, undefined, 0), { piezas: 3, racha: 3, obras: 0 });
 assert.equal(logrosDe(r, 12, 0).racha, 12);
 assert.equal(logrosDe({ ...r, record: 20 }, 12, 0).racha, 20);
 assert.equal(logrosDe(r, 12, 2).obras, 2);
 assert.equal(logros({ record: 4, cuenta: 9 }).racha, 9);
});

test('una racha rota o sin leer no desbloquea nada ni revienta', () => {
 for (const mala of [null, undefined, 'x', 7, [], {}, { record: 'mucho', contadas: 'todas' }, { record: -3, contadas: null }, { record: 2.5 }, { record: NaN }])
  assert.deepEqual(logrosDe(mala, NaN, 'dos'), SIN_LOGROS, JSON.stringify(mala));
 assert.deepEqual(logros({}), SIN_LOGROS);
 for (const p of PARTES) SKINS[p].forEach((_, i) => assert.equal(tiene(p, i + 1, logrosDe(null, null, null)), false));
});

test('«nada» se puede siempre; lo que no existe, nunca; y lo comprado vale aunque no se haya ganado', () => {
 const todo = { piezas: 200, racha: 50, obras: 3 };
 for (const p of PARTES) { assert.equal(tiene(p, 0, SIN_LOGROS), true); assert.equal(tiene(p, SKINS[p].length + 1, todo), false); SKINS[p].forEach((_, i) => assert.equal(tiene(p, i + 1, todo), true)); }
 assert.deepEqual(SIN_COMPRAR, []);
 assert.equal(tiene('gorro', 7, SIN_LOGROS), false);
 assert.equal(tiene('gorro', 7, SIN_LOGROS, ['gorro:7']), true);
});

test('lo que falta se dice con lo que se lleva y lo que hace falta', () => {
 assert.equal(falta('fresh', con({ racha: 4 })), 'Racha 4 de 10');
 assert.equal(falta('biter', con({ piezas: 2 })), 'Piezas 2 de 5');
 assert.equal(falta('king', SIN_LOGROS), 'Obras 0 de 1');
});

test('el aviso: al cruzar un escalón se dice lo nuevo; si no se cruza, nada', () => {
 assert.deepEqual(estrenos(con({ piezas: 1 }), con({ piezas: 2 })), []);
 assert.equal(avisoEstreno([]), null);
 const toy = estrenos(SIN_LOGROS, con({ piezas: 1, racha: 1 }));
 assert.deepEqual(toy, PARTES.flatMap(p => SKINS[p].filter(s => s.rareza === 'toy').map(s => s.nombre)));
 assert.equal(avisoEstreno(toy), `Nuevo en el armario: Gorra, Banderín y ${toy.length - 2} más.`);
 assert.deepEqual(estrenos(con({ piezas: 9, racha: 4 }), con({ piezas: 10, racha: 5 })), ['Cono de obra', 'Pañuelo', 'Alas de cartón', 'Roll-top']);
 assert.equal(avisoEstreno(estrenos(con({ obras: 0 }), con({ obras: 1 }))), 'Nuevo en el armario: Pasamontañas, Paloma al hombro y 1 más.');
 assert.equal(avisoEstreno(['Capa']), 'Nuevo en el armario: Capa.');
 assert.equal(avisoEstreno(['Capa', 'Chándal', 'Chándal']), 'Nuevo en el armario: Capa y Chándal.');
});

test('lo puesto va en su clave: se guarda limpio y lo que no se entiende es nada', () => {
 const datos = new Map<string, string>(), a = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) };
 assert.equal(leerPuesto(a, 'k'), '');
 assert.equal(guardarPuesto(a, 'k', '1000130'), true); assert.equal(leerPuesto(a, 'k'), '1000130');
 datos.set('k', 'zzzzzzz'); assert.equal(leerPuesto(a, 'k'), '');
 assert.equal(leerPuesto(null, 'k'), ''); assert.equal(guardarPuesto(null, 'k', '1000130'), false);
 assert.equal(leerPuesto({ getItem() { throw new Error('no'); } }, 'k'), '');
 assert.equal(guardarPuesto({ setItem() { throw new Error('lleno'); } }, 'k', '1000130'), false);
});
