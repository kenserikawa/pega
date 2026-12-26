// El import map de index.html: cada módulo de esm.sh con su huella y la CSP al día.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
const bloque = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
const mapa = JSON.parse(bloque) as { imports: Record<string, string>; integrity: Record<string, string> };

test('la CSP lleva el sha256 exacto del import map', () => {
 const huella = createHash('sha256').update(bloque).digest('base64');
 assert.ok(html.includes(`'sha256-${huella}'`), `falta 'sha256-${huella}' en la CSP`);
});
test('cada URL de imports tiene su integrity', () => {
 for (const url of Object.values(mapa.imports)) assert.ok(mapa.integrity[url], `sin integrity: ${url}`);
});
test('integrity solo para módulos de esm.sh', () => {
 for (const url of Object.keys(mapa.integrity)) assert.ok(url.startsWith('https://esm.sh/'), url);
});
test('three y sus addons están en el import map', () => {
 assert.ok(mapa.imports.three);
 assert.ok(mapa.imports['three/addons/lines/LineMaterial.js']);
});
test('una sola copia de Three.js 0.188.0', () => {
 const nucleos = Object.keys(mapa.integrity).filter(u => u.endsWith('/three@0.188.0/es2022/three.mjs'));
 assert.equal(nucleos.length, 1);
 for (const u of Object.keys(mapa.integrity)) assert.ok(!/three@(?!0\.188\.0[/?])/.test(u), `otra versión de three: ${u}`);
});
