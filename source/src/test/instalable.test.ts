// La web se puede instalar como app: el manifiesto está enlazado y sus rutas e iconos son de verdad.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const RAIZ = new URL('../../../', import.meta.url);
const html = readFileSync(new URL('index.html', RAIZ), 'utf8');
const href = /<link rel="manifest" href="([^"]+)">/.exec(html)?.[1] ?? '';
const urlManifiesto = new URL(href, RAIZ);
const manifiesto = JSON.parse(readFileSync(urlManifiesto, 'utf8')) as {
 start_url: string; scope: string; display: string; icons: { src: string; sizes: string; purpose: string }[];
};
/** Ancho × alto de un PNG, leídos de su cabecera. */
const medidas = (url: URL) => { const b = readFileSync(url); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };

test('la app arranca en la portada, también en una subcarpeta como /pega/', () => {
 const base = 'https://ejemplo.es/pega/';
 const m = new URL(href, base);
 assert.equal(new URL(manifiesto.start_url, m).href, base);
 assert.equal(new URL(manifiesto.scope, m).href, base);
 assert.equal(manifiesto.display, 'standalone');
});
test('los iconos existen y miden lo que dicen', () => {
 for (const i of manifiesto.icons) assert.equal(medidas(new URL(i.src, urlManifiesto)), i.sizes, i.src);
});
test('están los tamaños que pide Chrome y uno recortable', () => {
 const hay = manifiesto.icons.map(i => `${i.sizes} ${i.purpose}`);
 for (const n of ['192x192 any', '512x512 any', '512x512 maskable']) assert.ok(hay.includes(n), n);
});
