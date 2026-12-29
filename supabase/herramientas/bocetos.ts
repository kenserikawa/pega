// Comprueba en la base el cuaderno y las piezas a medias de cada cuenta (migración 0002). Lo llama comprobar.ts con el proyecto de verdad, y
// vale igual contra una base local. Los ids son nuevos cada vez, y al acabar no queda ninguna pieza abierta.
import assert from 'node:assert/strict';

export type Contesta = { estado: number; datos: any };
/** Una llamada a /rest/v1/ con la sesión de `quien`; null, sin ella. */
export type Llamar = (quien: 'a' | 'b' | null, ruta: string, init?: { method?: string; body?: unknown }) => Promise<Contesta>;

export async function comprobarBocetos(llamar: Llamar, idA: string, paso: (texto: string) => void) {
 const rpc = (quien: 'a' | 'b' | null, f: string, body: unknown) => llamar(quien, 'rpc/' + f, { method: 'POST', body });
 const id = () => `-1,2:g${crypto.randomUUID().replaceAll('-', '').slice(0, 22)}`;
 const ahora = Date.now(), hoja = (color: string, cambiada: number) => ({ trazos: [{ color, grosor: 50, puntos: [0, 0, 9, 9] }], cambiada }), blanco = { trazos: [], cambiada: 0 };

 const una = await rpc('a', 'cuaderno_guardar', { nuevas: [blanco, hoja('#111111', ahora - 5000), blanco, blanco] });
 assert.equal(una.estado, 200, JSON.stringify(una.datos));
 const dos = (await rpc('a', 'cuaderno_guardar', { nuevas: [blanco, hoja('#222222', ahora - 9000), hoja('#333333', ahora - 4000), blanco] })).datos;
 assert.deepEqual([dos[1].trazos[0].color, dos[2].trazos[0].color], ['#111111', '#333333'], 'de cada hoja, la última');
 assert.deepEqual((await rpc('a', 'cuaderno_guardar', { nuevas: [] })).datos, dos, 'sin nada nuevo, solo se lee');
 const mañana = (await rpc('a', 'cuaderno_guardar', { nuevas: [blanco, blanco, blanco, hoja('#444444', ahora + 9e8)] })).datos;
 assert.ok(mañana[3].cambiada < ahora + 6e5, 'un reloj adelantado no gana para siempre');
 assert.equal((await rpc('a', 'cuaderno_guardar', { nuevas: [blanco, { trazos: [], cambiada: ahora + 5e5 }, { trazos: [], cambiada: ahora + 5e5 }, blanco] })).datos[1].trazos.length, 0, 'borrar una hoja también es cambiarla');
 for (const malo of [{}, [1], [{ trazos: 1, cambiada: 1 }], Array(9).fill(blanco), [{ trazos: ['x'.repeat(140_000)], cambiada: ahora + 5e5 }]])
  assert.equal((await rpc('a', 'cuaderno_guardar', { nuevas: malo })).estado, 400, JSON.stringify(malo).slice(0, 60));
 paso('el cuaderno se junta hoja a hoja, y ni crece sin fin ni admite cualquier cosa');

 const x = id(), guarda = (quien: 'a' | 'b' | null, cual: string, que: string, cuando: number) => rpc(quien, 'intento_guardar', { cual, que, cuando }), lee = async (quien: 'a' | 'b', cual: string) => (await llamar(quien, `intentos?select=datos,cerrada&id=eq.${encodeURIComponent(cual)}`)).datos;
 assert.equal((await guarda('a', x, 'dos', 2)).datos, 'abierta');
 assert.equal((await guarda('a', x, 'uno', 1)).datos, 'abierta');
 assert.equal((await lee('a', x))[0].datos, 'dos', 'lo más viejo no pisa');
 assert.deepEqual(await lee('b', x), [], 'nadie lee las de otro');
 assert.equal((await rpc('b', 'intento_cerrar', { cual: x })).datos, true, 'cerrar la de otro solo apunta una propia');
 assert.equal((await lee('a', x))[0].datos, 'dos', 'y no toca la suya');
 assert.equal((await rpc('a', 'intento_cerrar', { cual: x })).datos, true);
 assert.equal((await rpc('a', 'intento_cerrar', { cual: x })).datos, false, 'solo cuenta una vez');
 assert.equal((await guarda('a', x, 'tres', 3)).datos, 'cerrada');
 assert.deepEqual((await lee('a', x)).map((f: any) => [f.datos, typeof f.cerrada]), [[null, 'string']], 'cerrada, sin su boceto');
 paso('lo cerrado gana a lo abierto, una sola vez, y cada cual con lo suyo');

 assert.equal((await guarda('a', id(), 'x'.repeat(32_769), 1)).estado, 400, 'más de 32 KB');
 for (const malo of ['g1', '1,2:gcorto', `1,2:g${'a'.repeat(23)}`]) assert.equal((await guarda('a', malo, 'x', 1)).estado, 400, malo);
 const muchas = Array.from({ length: 24 }, id), van = await Promise.all(muchas.map(i => guarda('a', i, 'x', 1)));
 const abiertas = (await llamar('a', 'intentos?select=id&cerrada=is.null')).datos.length;
 assert.equal(abiertas, 20, 'ni a la vez pasan de 20');
 assert.ok(van.filter(r => r.datos === 'lleno').length >= 4);
 for (const { id: i } of (await llamar('a', 'intentos?select=id&cerrada=is.null')).datos) await rpc('a', 'intento_cerrar', { cual: i });
 paso('como mucho 20 abiertas por cuenta y 32 KB cada una');

 for (const [tabla, fila] of [['cuadernos', { cuenta: idA, hojas: [] }], ['intentos', { cuenta: idA, id: id(), datos: 'x' }]] as const) {
  assert.equal((await llamar('a', tabla, { method: 'POST', body: fila })).estado, 403, tabla);
  assert.equal((await llamar('a', `${tabla}?cuenta=eq.${idA}`, { method: 'PATCH', body: fila })).estado, 403, tabla);
  assert.equal((await llamar('a', `${tabla}?cuenta=eq.${idA}`, { method: 'DELETE' })).estado, 403, tabla);
  assert.deepEqual((await llamar('b', `${tabla}?select=cuenta&cuenta=eq.${idA}`)).datos, [], `${tabla} de otro`);
  assert.ok([401, 403].includes((await llamar(null, tabla)).estado), `${tabla} sin sesión`);
 }
 for (const [f, body] of [['cuaderno_guardar', { nuevas: [] }], ['intento_guardar', { cual: x, que: 'x', cuando: 1 }], ['intento_cerrar', { cual: x }]] as const)
  assert.ok([401, 403, 404].includes((await rpc(null, f, body)).estado), `${f} sin sesión`);
 paso('las tablas solo se escriben por sus funciones, y sin sesión nada');
}
