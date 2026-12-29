// Las hojas del cuaderno y su guardado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cambiarHoja, conLaCuenta, CREW, type Cuaderno, CUADERNO_NUEVO, elegirHoja, guardarCuaderno, hojaParaPintar, hojasPara, leerCuaderno, usables } from '../calle/cuaderno.ts';
import type { Trazo } from '../calle/graffiti.ts';

const CLAVE = 'estrato.v2:/pega/:cuaderno';
function falso(inicial: Record<string, string> = {}): Storage {
 const m = new Map(Object.entries(inicial));
 return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as unknown as Storage;
}
const T: Trazo = { color: '#f96358', grosor: 50, puntos: [-900, -500, 900, -500, 900, 500, -900, 500] };

test('cuaderno: nuevo, cuatro hojas en blanco y ninguna que se pueda pintar', () => {
 const c = leerCuaderno(falso(), CLAVE);
 assert.equal(c.hojas.length, 4); assert.ok(c.hojas.every(h => !h.trazos.length));
 assert.deepEqual(usables(c), []); assert.equal(c.ultima, null);
});
test('cuaderno: ida y vuelta', () => {
 const a = falso(), r = cambiarHoja(a, CLAVE, CUADERNO_NUEVO, 1, [T], 5);
 assert.equal(r.guardado, true);
 assert.deepEqual(leerCuaderno(a, CLAVE), r.datos);
 assert.deepEqual(r.datos.hojas[1], { trazos: [T], cambiada: 5 });
 assert.deepEqual(usables(r.datos), [1]);
});
test('cuaderno: dos pestañas no se pisan las hojas', () => {
 const a = falso();
 cambiarHoja(a, CLAVE, CUADERNO_NUEVO, 1, [T], 1);
 const { datos } = cambiarHoja(a, CLAVE, CUADERNO_NUEVO, 2, [T, T], 2);
 assert.deepEqual(datos.hojas.map(h => h.trazos.length), [0, 1, 2, 0]);
});
test('cuaderno: lo roto se descarta hoja a hoja', () => {
 for (const x of ['{', 'null', '{"version":2}', '{"version":1,"hojas":3}']) assert.deepEqual(leerCuaderno(falso({ [CLAVE]: x }), CLAVE), CUADERNO_NUEVO);
 const hojas = [{ trazos: [T], cambiada: 1 }, { trazos: [{ ...T, color: 'rojo' }], cambiada: 1 }, { trazos: [T], cambiada: 1 }];
 const c = leerCuaderno(falso({ [CLAVE]: JSON.stringify({ version: 1, hojas, ultima: 9 }) }), CLAVE);
 assert.deepEqual(c.hojas.map(h => h.trazos.length), [0, 0, 1, 0]); // la de la crew, siempre vacía
 assert.equal(c.ultima, null);
});
test('cuaderno: la hoja de la crew no se toca, y una hoja llena no admite más', () => {
 const a = falso(), una = cambiarHoja(a, CLAVE, CUADERNO_NUEVO, 1, [T], 1).datos;
 assert.deepEqual(cambiarHoja(a, CLAVE, una, CREW, [T], 2).datos, una);
 assert.deepEqual(cambiarHoja(a, CLAVE, una, 1, Array(121).fill(T), 2).datos, una);
});
test('cuaderno: sin sitio para guardar, el cambio sigue en memoria, también el siguiente', () => {
 const a = { getItem: () => null, setItem() { throw new DOMException('', 'QuotaExceededError'); } } as unknown as Storage;
 const r = cambiarHoja(a, CLAVE, CUADERNO_NUEVO, 1, [T], 1);
 assert.equal(r.guardado, false); assert.equal(r.datos.hojas[1].trazos.length, 1);
 const s = cambiarHoja(a, CLAVE, r.datos, 2, [T], 2);
 assert.deepEqual(s.datos.hojas.map(h => h.trazos.length), [0, 1, 1, 0]);
});
test('cuaderno: solo se elige una hoja que se pueda pintar', () => {
 const c = cambiarHoja(falso(), CLAVE, CUADERNO_NUEVO, 1, [T], 1).datos;
 assert.equal(elegirHoja(c, 1).ultima, 1); assert.equal(elegirHoja(c, 2).ultima, null); assert.equal(elegirHoja(elegirHoja(c, 1), null).ultima, null);
});
test('cuaderno: se pinta con la última hoja usada; si no hay, con la primera que se pueda, aunque no se haya cerrado el cuaderno', () => {
 const a = falso();
 assert.equal(hojaParaPintar(CUADERNO_NUEVO), null);
 const una = cambiarHoja(a, CLAVE, CUADERNO_NUEVO, 1, [T], 1).datos;
 assert.equal(hojaParaPintar(leerCuaderno(a, CLAVE)), 1);
 const dos = elegirHoja(cambiarHoja(a, CLAVE, una, 3, [T], 2).datos, 1);
 assert.equal(hojaParaPintar(elegirHoja(dos, 3)), 3);
 assert.equal(hojaParaPintar(cambiarHoja(a, CLAVE, dos, 1, [], 3).datos), 3);
});

// ---------- el de la cuenta ----------
const con = (...h: [number, Trazo[], number][]): Cuaderno => ({ ...CUADERNO_NUEVO, hojas: CUADERNO_NUEVO.hojas.map((x, n) => { const y = h.find(z => z[0] === n); return y ? { trazos: y[1], cambiada: y[2] } : x; }) });
const DOS: Trazo[] = [T, T];
test('cuaderno: con la cuenta, de cada hoja vale lo que contesta, y lo dibujado mientras tanto sigue', () => {
 const mandado = con([1, [T], 5], [2, [T], 9e15]), contesta = con([1, DOS, 8], [2, [T], 20], [3, [T], 7]).hojas;
 const c = conLaCuenta({ ...mandado, ultima: 1 }, mandado, 'ana', contesta);
 assert.deepEqual([c.hojas.map(h => h.cambiada), c.cuenta, c.ultima], [[0, 8, 20, 7], 'ana', 1]);
 const dibujado = cambiarHoja(null, CLAVE, mandado, 3, DOS, 30).datos;
 assert.deepEqual(conLaCuenta(dibujado, mandado, 'ana', contesta).hojas[3], { trazos: DOS, cambiada: 30 });
 assert.equal(conLaCuenta(c, c, 'ana', null), c, 'si no contesta un cuaderno, nada cambia');
 assert.deepEqual(conLaCuenta(mandado, mandado, 'ana', [1, { trazos: 'x' }]).hojas.map(h => h.trazos.length), [0, 0, 0, 0], 'lo roto, en blanco');
});
test('cuaderno: si es de otra cuenta, manda el de la que entra, y el ajeno no se le sube', () => {
 const deAna: Cuaderno = { ...con([1, [T], 50]), cuenta: 'ana' };
 assert.deepEqual(hojasPara(deAna, 'luis'), []); assert.equal(hojasPara(deAna, 'ana'), deAna.hojas);
 assert.equal(hojasPara(con([1, [T], 5]), 'luis').length, 4, 'el que se dibujó sin sesión, sí');
 const c = conLaCuenta(deAna, deAna, 'luis', con([2, [T], 1]).hojas);
 assert.deepEqual([c.cuenta, c.hojas.map(h => h.trazos.length)], ['luis', [0, 0, 1, 0]]);
 const a = falso(); guardarCuaderno(a, CLAVE, c);
 assert.deepEqual(leerCuaderno(a, CLAVE), c);
 assert.equal(cambiarHoja(a, CLAVE, c, 1, [T], 3).datos.cuenta, 'luis', 'dibujar no lo suelta');
});
test('cuaderno: aunque el reloj vaya hacia atrás, lo último que se dibuja es lo que queda', () => {
 assert.equal(cambiarHoja(falso(), CLAVE, con([1, [T], 100]), 1, DOS, 40).datos.hojas[1].cambiada, 101);
});
