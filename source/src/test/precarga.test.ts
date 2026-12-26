// Precarga de la calle 3D: la zona empieza a bajar al entrar en #/3d y Three.js se precarga con su integrity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compactarZona, expandirZona } from '../../datos/lib/compacto.ts';
import { crearCargaDeZona, modulosDeThree, precargarModulos } from '../calle/precarga.ts';
import { zonaReal } from './zonaReal.ts';

const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
const mapa = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)![1]) as { imports: Record<string, string>; integrity: Record<string, string> };

test('modulosDeThree: el núcleo, el renderizador y los addons finales, con la integrity del import map', () => {
 const lista = modulosDeThree(mapa);
 const T = 'https://esm.sh/three@0.188.0/es2022/';
 assert.deepEqual(lista.map(m => m.href).sort(), [
  `${T}build/three.core.mjs`, `${T}examples/jsm/lines/LineMaterial.mjs`, `${T}examples/jsm/lines/LineSegments2.mjs`,
  `${T}examples/jsm/lines/LineSegmentsGeometry.mjs`, `${T}three.mjs`,
 ]);
 for (const m of lista) assert.equal(m.integrity, mapa.integrity[m.href]);
});
test('modulosDeThree: sin import map, o con uno sin integrity, ninguno', () => {
 assert.deepEqual(modulosDeThree(null), []);
 assert.deepEqual(modulosDeThree({ imports: {} }), []);
 assert.deepEqual(modulosDeThree('roto'), []);
});
test('precargarModulos: un modulepreload con integrity por módulo, una sola vez', () => {
 const puestos: Record<string, string>[] = [];
 const doc = { createElement: () => ({}) as Record<string, string>, head: { append: (l: Record<string, string>) => { puestos.push(l); } } };
 const lista = modulosDeThree(mapa);
 precargarModulos(doc, lista);
 precargarModulos(doc, lista);
 assert.equal(puestos.length, lista.length);
 for (const [i, l] of puestos.entries()) assert.deepEqual({ ...l }, { rel: 'modulepreload', href: lista[i].href, integrity: lista[i].integrity });
});

const v2 = JSON.parse(JSON.stringify(compactarZona(zonaReal())));
const respuesta = (cuerpo: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => cuerpo }) as Response;

test('crearCargaDeZona: la primera llamada empieza la descarga y las siguientes reciben la misma zona', async () => {
 let n = 0;
 const cargar = crearCargaDeZona(async () => { n++; return respuesta(v2); });
 const a = cargar();
 assert.equal(cargar(), a);
 assert.deepEqual(await a, expandirZona(v2));
 assert.equal(await cargar(), await a);
 assert.equal(n, 1);
});
test('crearCargaDeZona: una respuesta de error o un fichero que no es una zona fallan con un mensaje', async () => {
 await assert.rejects(crearCargaDeZona(async () => respuesta(null, 404))(), /404/);
 await assert.rejects(crearCargaDeZona(async () => respuesta({ version: 3 }))(), /no es válido/);
});
test('crearCargaDeZona: tras un fallo, la siguiente llamada descarga otra vez (Reintentar)', async () => {
 let n = 0;
 const cargar = crearCargaDeZona(async () => { n++; if (n === 1) throw new TypeError('Failed to fetch'); return respuesta(v2); });
 await assert.rejects(cargar(), TypeError);
 assert.deepEqual(await cargar(), expandirZona(v2));
 assert.equal(n, 2);
});
