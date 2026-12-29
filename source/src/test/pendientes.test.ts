// Las piezas a medias: su tiempo, que caduquen y que no se pierdan ni resuciten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Trazo } from '../calle/graffiti.ts';
import { alPintar, apunto, cerrar, conPendiente, conPiezas, guardarPendientes, leerPendientes, pasar, type Pendiente, SIN_PENDIENTES } from '../calle/pendientes.ts';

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
