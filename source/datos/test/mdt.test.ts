// El terreno del Ayuntamiento: de los grises del WMS a alturas, con un servicio de mentira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ajustar, bajarMdt, LADO, leerGris } from '../lib/mdt.ts';
import { leerAsc } from '../lib/relieve.ts';

/** Un GeoTIFF gris de 8 bits sin comprimir, en una o varias tiras. */
function tiff(datos: Uint8Array, lado: number, le: boolean, filasTira: number, bits = 8): Uint8Array {
 const tiras = Math.ceil(lado / filasTira), campos: [number, number, number[]][] = [[256, 3, [lado]], [257, 3, [lado]], [258, 3, [bits]], [259, 3, [1]], [277, 3, [1]],
  [273, 4, Array.from({ length: tiras }, (_, i) => i * filasTira * lado)], [279, 4, Array.from({ length: tiras }, (_, i) => Math.min(filasTira, lado - i * filasTira) * lado)]];
 const ifd = 8, extra = ifd + 2 + campos.length * 12 + 4, inicio = extra + 8 * tiras, b = new Uint8Array(inicio + datos.length), v = new DataView(b.buffer);
 v.setUint16(0, le ? 0x4949 : 0x4d4d); v.setUint16(2, 42, le); v.setUint32(4, ifd, le); v.setUint16(ifd, campos.length, le);
 let libre = extra;
 campos.forEach(([t, tipo, x], k) => {
  const p = ifd + 2 + 12 * k, val = t === 273 ? x.map(o => o + inicio) : x;
  v.setUint16(p, t, le); v.setUint16(p + 2, tipo, le); v.setUint32(p + 4, x.length, le);
  if (tipo === 3) v.setUint16(p + 8, val[0], le);
  else if (val.length === 1) v.setUint32(p + 8, val[0], le);
  else { v.setUint32(p + 8, libre, le); for (const q of val) { v.setUint32(libre, q, le); libre += 4; } }
 });
 b.set(datos, inicio);
 return b;
}

test('leerGris: los dos órdenes de bytes, con una o varias tiras; otra cosa no pasa', () => {
 const datos = Uint8Array.from({ length: 100 }, (_, k) => k);
 for (const le of [true, false]) for (const filas of [10, 3]) assert.deepEqual(leerGris(tiff(datos, 10, le, filas), 10), datos);
 assert.throws(() => leerGris(new TextEncoder().encode('<ServiceExceptionReport/>'), 10), /no devolvió un TIFF/);
 assert.throws(() => leerGris(tiff(datos, 10, true, 10, 16), 10), /no es gris/);
});

test('ajustar: la recta de los niveles a las alturas; si no es una recta, falla', () => {
 const [a, b] = ajustar([[1, 640.02], [100, 645], [255, 652.7]]);
 assert.ok(Math.abs(a + b * 100 - 645) < 0.05);
 assert.ok(ajustar([[255, 600], [255, 600]])[1] === 0);
 assert.throws(() => ajustar([[1, 640], [128, 649], [255, 652]]), /no son proporcionales/);
});

test('bajarMdt: junta las ventanas, de norte a sur, en una rejilla de 2 m con las alturas de verdad', async () => {
 const e0 = 1000, n0 = 2000, altura = (e: number, n: number) => 640 + (e - e0) * 0.03 + (n - n0) * 0.05;
 const asc = await bajarMdt([e0, n0], [e0 + 2 * LADO, n0 + LADO], async url => {
  const q = new URL(url).searchParams, [e, n] = q.get('bbox')!.split(',').map(Number), en = (i: number, j: number) => altura(e + i + 0.5, n + LADO - j - 0.5);
  if (q.get('request') === 'GetFeatureInfo') return new TextEncoder().encode(JSON.stringify({ features: [{ properties: { ALTITUD: en(Number(q.get('i')), Number(q.get('j'))) } }] }));
  const h = Float64Array.from({ length: LADO * LADO }, (_, k) => en(k % LADO, Math.floor(k / LADO))), min = h.reduce((a, b) => Math.min(a, b)), max = h.reduce((a, b) => Math.max(a, b));
  return tiff(Uint8Array.from(h, x => 1 + Math.round((254 * (x - min)) / (max - min))), LADO, false, 16);
 });
 const r = leerAsc(asc);
 assert.deepEqual([r.columnas, r.filas, r.celda, r.e0, r.n0], [LADO, LADO / 2, 2, e0, n0]);
 for (let j = 0; j < r.filas; j += 7) for (let i = 0; i < r.columnas; i += 7) assert.ok(Math.abs(r.alturas[j * r.columnas + i] - altura(e0 + 2 * i + 1, n0 + LADO - 2 * j - 1)) < 0.06);
});
