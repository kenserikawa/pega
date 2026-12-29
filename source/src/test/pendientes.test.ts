// Las piezas a medias: su tiempo, que caduquen y que no se pierdan ni resuciten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Trazo } from '../calle/graffiti.ts';
import { alPintar, apunto, cabeOtraCapa, cerrar, conPendiente, conPiezas, dondeVa, guardarPendientes, juntarConCuenta, laDe, leerPendiente, leerPendientes, pasar, type Pendiente, SIN_PENDIENTES } from '../calle/pendientes.ts';

const CLAVE = 'estrato.v2:/pega/:pendientes';
function falso(inicial: Record<string, string> = {}): Storage {
 const m = new Map(Object.entries(inicial));
 return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as unknown as Storage;
}
const T: Trazo = { color: '#f96358', grosor: 50, puntos: [-900, -500, 900, -500] };
const P = (id: string, mas: Partial<Pendiente> = {}): Pendiente => ({ id, boceto: [T], valor: 0.3, queda: 600, p: [10, -20], calle: 'Calle de la Palma', ...mas });
const UNA = conPendiente(SIN_PENDIENTES, P('g1'));

test('pendientes: caduca a los 600 s, ni antes ni dos veces', () => {
 const a = pasar(UNA, 599, null);
 assert.deepEqual(a.caducan, []); assert.equal(a.x.lista[0].queda, 1);
 const b = pasar(a.x, 1, null);
 assert.deepEqual(b.caducan.map(p => p.id), ['g1']); assert.deepEqual([b.x.lista, b.x.cerradas], [[], ['g1']]);
 assert.deepEqual(pasar(b.x, 1, null).caducan, []);
});
test('pendientes: pintarla le devuelve su tiempo, y mientras se pinta no corre', () => {
 const x = alPintar(pasar(UNA, 500, null).x, 'g1', 0.5);
 assert.deepEqual([x.lista[0].queda, x.lista[0].valor], [600, 0.5]);
 assert.equal(pasar(x, 900, 'g1').x.lista[0].queda, 600);
});
test('pendientes: al recargar siguen, con su boceto y lo que les quedaba', () => {
 const a = falso(), x = guardarPendientes(a, CLAVE, pasar(UNA, 250, null).x).datos;
 assert.deepEqual(leerPendientes(a, CLAVE), x);
 assert.deepEqual(x.lista[0], P('g1', { queda: 350 }));
});
test('pendientes: dos pestañas no se pisan, y lo cerrado no vuelve', () => {
 const a = falso();
 guardarPendientes(a, CLAVE, UNA);
 let otra = guardarPendientes(a, CLAVE, conPendiente(SIN_PENDIENTES, P('g2'))).datos;
 assert.deepEqual(otra.lista.map(p => p.id).sort(), ['g1', 'g2']);
 guardarPendientes(a, CLAVE, cerrar(otra, 'g1'));
 otra = guardarPendientes(a, CLAVE, otra).datos; // esta todavía la cree abierta
 assert.deepEqual(otra.lista.map(p => p.id), ['g2']);
});
test('pendientes: entre dos pestañas manda la que menos tiempo le ve, salvo que se haya pintado aquí', () => {
 const a = falso();
 guardarPendientes(a, CLAVE, pasar(UNA, 100, null).x);
 assert.equal(guardarPendientes(a, CLAVE, UNA).datos.lista[0].queda, 500);
 const pintada = guardarPendientes(a, CLAVE, alPintar(leerPendientes(a, CLAVE), 'g1', 0.6), 'g1').datos;
 assert.deepEqual([pintada.lista[0].queda, pintada.lista[0].valor], [600, 0.6]);
});
test('pendientes: 20 a la vez como mucho', () => {
 let x = SIN_PENDIENTES;
 for (let i = 0; i < 20; i++) x = conPendiente(x, P(`g${i}`));
 assert.equal(x.lista.length, 20); assert.equal(conPendiente(x, P('g99')), x);
});
test('pendientes: la que se ha quedado sin pieza se cierra', () => {
 const x = conPiezas(conPendiente(UNA, P('g2')), new Set(['g2']));
 assert.deepEqual([x.lista.map(p => p.id), x.cerradas], [['g2'], ['g1']]);
 assert.equal(conPiezas(x, new Set(['g2'])), x);
});
test('pendientes: en los dos últimos minutos avisa', () => {
 assert.deepEqual([121, 120, 3].map(queda => apunto(P('g1', { queda }))), [false, true, true]);
});
test('pendientes: lo roto se descarta de una en una; sin almacén, sigue en memoria', () => {
 const malas = [P('x1'), P('g3', { queda: -1 }), P('g4', { valor: 7 }), P('g5', { boceto: [] }), { ...P('g6'), p: [1] }, null, P('g1')];
 const c = leerPendientes(falso({ [CLAVE]: JSON.stringify({ version: 1, lista: [P('g1'), ...malas], cerradas: ['g8', 3] }) }), CLAVE);
 assert.deepEqual([c.lista, c.cerradas], [[P('g1')], ['g8']]);
 for (const t of ['{', 'null', '{"version":3}']) assert.deepEqual(leerPendientes(falso({ [CLAVE]: t }), CLAVE), SIN_PENDIENTES);
 assert.deepEqual(guardarPendientes(null, CLAVE, UNA), { datos: UNA, guardado: false });
});
test('pendientes: si no cabe en el almacén, lo dice y sigue en memoria', () => {
 const lleno = { getItem: () => null, setItem() { throw new DOMException('', 'QuotaExceededError'); } } as unknown as Storage;
 assert.deepEqual(guardarPendientes(lleno, CLAVE, UNA), { datos: UNA, guardado: false });
 assert.equal(guardarPendientes(falso(), CLAVE, UNA).guardado, true);
});

// ---------- en la calle compartida ----------
const EN = (n: string) => `-1,2:g${n.padEnd(22, '0')}`, Q = (n: string, mas: Partial<Pendiente> = {}) => P(EN(n), { pintada: 100, mios: ['tuno'], capas: [], ...mas });
test('pendientes del online: cada pintada apunta sus trazos, su hora y la capa donde ha ido', () => {
 let x = conPendiente(SIN_PENDIENTES, Q('a'));
 x = alPintar(x, EN('a'), 0.4, { cuando: 200, trazos: ['tabcdefghijklmn'], pieza: EN('a') });
 x = alPintar(x, EN('a'), 0.5, { cuando: 150, trazos: ['tdos'], pieza: EN('b') });
 x = alPintar(x, EN('a'), 0.6, { cuando: 300, trazos: ['ttres'], pieza: EN('b') });
 const p = x.lista[0];
 assert.deepEqual([p.pintada, p.mios, p.capas], [300, ['tuno', 'tabcdefghi', 'tdos', 'ttres'], [EN('b')]]);
 assert.equal(laDe(x.lista, EN('b')), p); assert.equal(laDe(x.lista, EN('a')), p); assert.equal(laDe(x.lista, EN('c')), undefined);
 const a = falso(); guardarPendientes(a, CLAVE, x);
 assert.deepEqual(leerPendientes(a, CLAVE).lista, x.lista);
 assert.deepEqual(leerPendiente(JSON.stringify(p)), p);
 assert.equal(leerPendiente('{"id":1}'), null); assert.equal(leerPendiente(null), null); assert.equal(leerPendiente('{'), null);
});
test('pendientes del online: con el boceto más grande y todos sus trazos cabe en los 32 KB de la cuenta', () => {
 let boceto: Trazo[] = [];
 while (JSON.stringify([...boceto, { ...T, puntos: Array(200).fill(-900) }]).length <= 24 * 1024) boceto = [...boceto, { ...T, puntos: Array(200).fill(-900) }];
 let x = conPendiente(SIN_PENDIENTES, Q('a', { boceto, calle: 'ñ'.repeat(100) }));
 for (let i = 0; i < 500; i++) x = alPintar(x, EN('a'), 0.123456789, { cuando: i, trazos: [`t${i}`.padEnd(23, 'x')], pieza: i < 8 ? EN('c' + i) : EN('a') });
 assert.equal(x.lista[0].mios!.length, 400);
 assert.equal(cabeOtraCapa(x.lista[0]), false);
 assert.ok(new TextEncoder().encode(JSON.stringify(x.lista[0])).length <= 32_768);
});
test('pendientes: juntar con la cuenta: lo cerrado gana, y de lo abierto vale lo último que se pintó', () => {
 const aqui = [Q('a', { pintada: 5 }), Q('b', { pintada: 5, queda: 50 }), Q('c', { pintada: 9 }), Q('d')].reduce(conPendiente, { ...SIN_PENDIENTES, cerradas: [EN('e')] });
 const r = juntarConCuenta(aqui, [Q('a', { pintada: 7, valor: 0.7 }), Q('b', { pintada: 5, queda: 90 }), Q('c', { pintada: 1 }), Q('e'), Q('f')], [EN('d'), EN('z')]);
 assert.deepEqual(r.x.lista.map(p => [p.id, p.valor, p.queda]), [[EN('a'), 0.7, 600], [EN('b'), 0.3, 50], [EN('c'), 0.3, 600], [EN('f'), 0.3, 600]]);
 assert.deepEqual(r.x.cerradas, [EN('e'), EN('d')], 'las que aquí no estaban no se apuntan');
 assert.deepEqual([r.subir, r.cerrar], [[EN('c')], [EN('e')]]);
 const otra = juntarConCuenta(r.x, r.x.lista, [EN('d'), EN('e')]);
 assert.deepEqual([otra.x, otra.subir, otra.cerrar], [r.x, [], []], 'juntar lo mismo no cambia nada');
});
test('pendientes: sin cerrar, las que caducan se quedan a cero hasta saber si valen', () => {
 const { x, caducan } = pasar(UNA, 700, null, false);
 assert.deepEqual([x.lista[0].queda, x.cerradas, caducan.length], [0, [], 1]);
});
test('pendientes: si otro abre una pieza encima mientras se pinta, el trazo va a una capa nueva y se ve', () => {
 const pieza = (n: string, t: string) => ({ id: EN(n), edificio: 'e', tramo: 0, s: 2, y: 1, fecha: '', trazos: [{ ...T, id: t }] });
 const mia = pieza('a', 'tuno'), otra = pieza('b', 'tajeno'), capa = pieza('c', 'tdos'), x = Q('a');
 let pedidas = 0;
 const nueva = () => { pedidas++; return EN('c'); };
 assert.equal(dondeVa(x, EN('a'), [mia], undefined, nueva), EN('a')); assert.equal(pedidas, 0);
 assert.equal(dondeVa(x, EN('a'), [mia, otra], undefined, nueva), EN('c'));
 assert.equal(dondeVa({ ...x, capas: [EN('c')] }, EN('c'), [mia, otra, capa], undefined, nueva), EN('c'));
 assert.equal(dondeVa(x, EN('a'), [mia, otra], undefined, () => null), EN('a'), 'sin sitio para otra, sigue en la suya');
 assert.equal(dondeVa(undefined, EN('a'), [otra], undefined, nueva), EN('a'), 'aún sin ningún trazo');
});
