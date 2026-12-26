// Los cruces del mapa 2D se guardan en el navegador un día: el portal responde no-store y el CSV pesa 140 KB.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLAVE_CRUCES, loadCrossings, type Crossing } from '../crossings.ts';
import { Memoria } from './memoria.ts';

const CSV = 'id;distrito;descripcion;longitud;latitud\n1;1;Gran Vía con Montera;-3.70;40.42\n2;1;Sol;-3.703;40.4168\n';
const LISTA: Crossing[] = [[1, 1, 'Gran Vía con Montera', -3.7, 40.42], [2, 1, 'Sol', -3.703, 40.4168]];
const OTRA: Crossing[] = [[3, 2, 'Bilbao', -3.702, 40.428]];
const CSV_OTRA = 'id;distrito;descripcion;longitud;latitud\n3;2;Bilbao;-3.702;40.428\n';
const DIA = 24 * 60 * 60 * 1000;
const red = (respuesta: string | number | null) => {
 const f = Object.assign(async () => {
  f.veces++;
  if (respuesta === null) throw new TypeError('Failed to fetch');
  return typeof respuesta === 'number' ? new Response('', { status: respuesta }) : new Response(respuesta);
 }, { veces: 0 });
 return f;
};
const copia = (fecha: number, lista: unknown) => { const a = new Memoria(); a.setItem(CLAVE_CRUCES, JSON.stringify({ fecha, lista })); return a; };

test('sin copia: descarga y guarda la lista con la fecha', async () => {
 const almacen = new Memoria(), descargar = red(CSV);
 assert.deepEqual(await loadCrossings({ almacen, ahora: () => 1000, descargar }), LISTA);
 assert.equal(descargar.veces, 1);
 assert.deepEqual(JSON.parse(almacen.getItem(CLAVE_CRUCES)!), { fecha: 1000, lista: LISTA });
});
test('con copia de menos de un día: no descarga', async () => {
 const descargar = red(CSV_OTRA);
 assert.deepEqual(await loadCrossings({ almacen: copia(0, LISTA), ahora: () => DIA - 1, descargar }), LISTA);
 assert.equal(descargar.veces, 0);
});
test('con copia de un día o más (o con fecha futura): descarga y guarda la nueva', async () => {
 for (const [fecha, ahora] of [[0, DIA], [5 * DIA, DIA]]) {
  const almacen = copia(fecha, LISTA), descargar = red(CSV_OTRA);
  assert.deepEqual(await loadCrossings({ almacen, ahora: () => ahora, descargar }), OTRA);
  assert.equal(descargar.veces, 1);
  assert.deepEqual(JSON.parse(almacen.getItem(CLAVE_CRUCES)!), { fecha: ahora, lista: OTRA });
 }
});
test('si la descarga falla, usa la copia aunque sea vieja', async () => {
 for (const r of [null, 503, 'sin;columnas\n1;2\n']) assert.deepEqual(await loadCrossings({ almacen: copia(0, LISTA), ahora: () => 10 * DIA, descargar: red(r) }), LISTA, String(r));
});
test('copia corrupta o almacén que lanza: descarga sin romper', async () => {
 const rotas = ['{', 'null', JSON.stringify({ fecha: 'ayer', lista: LISTA }), JSON.stringify({ fecha: 0, lista: [] }), JSON.stringify({ fecha: 0, lista: [[1, 1, 'x', 'a', 2]] })];
 for (const texto of rotas) {
  const almacen = new Memoria(); almacen.setItem(CLAVE_CRUCES, texto);
  const descargar = red(CSV);
  assert.deepEqual(await loadCrossings({ almacen, ahora: () => 1, descargar }), LISTA, texto);
  assert.equal(descargar.veces, 1, texto);
 }
 const lanza = Object.assign(new Memoria(), { getItem() { throw new DOMException('no', 'SecurityError'); }, setItem() { throw new DOMException('no', 'SecurityError'); } });
 assert.deepEqual(await loadCrossings({ almacen: lanza, descargar: red(CSV) }), LISTA);
 assert.deepEqual(await loadCrossings({ almacen: new Memoria(10), descargar: red(CSV) }), LISTA, 'almacén lleno');
 assert.deepEqual(await loadCrossings({ almacen: null, descargar: red(CSV) }), LISTA, 'sin almacén');
});
test('sin copia y sin red: el error de siempre', async () => {
 await assert.rejects(loadCrossings({ almacen: new Memoria(), descargar: red(null) }), TypeError);
 await assert.rejects(loadCrossings({ almacen: new Memoria(), descargar: red(500) }), /El portal respondió 500/);
});
