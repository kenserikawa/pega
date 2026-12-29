// El import map de index.html: cada módulo de esm.sh con su huella y la CSP al día.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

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

const enlaces = (rel: string) => [...html.matchAll(/<link\b[^>]*>/g)].map(m => m[0]).filter(l => l.includes(`rel="${rel}"`));
const atributo = (enlace: string, nombre: string) => new RegExp(`\\b${nombre}="([^"]*)"`).exec(enlace)?.[1] ?? '';

test('react, react-dom y three apuntan al módulo final de esm.sh, no al que solo lo reexporta', () => {
 for (const [nombre, url] of Object.entries(mapa.imports)) assert.match(url, /^https:\/\/esm\.sh\/[^?]+\/es2022\/[^?]+\.mjs$/, nombre);
});
test('cada modulepreload lleva la misma integrity que el import map', () => {
 const lista = enlaces('modulepreload');
 assert.ok(lista.length > 0, 'sin modulepreload');
 for (const l of lista) assert.equal(atributo(l, 'integrity'), mapa.integrity[atributo(l, 'href')], atributo(l, 'href'));
});
test('se precargan todos los módulos de React', () => {
 const precargados = new Set(enlaces('modulepreload').map(l => atributo(l, 'href')));
 const react = Object.keys(mapa.integrity).filter(u => /\/(react|react-dom|scheduler)@/.test(u));
 assert.ok(react.length >= 4, react.join(' '));
 for (const u of react) assert.ok(precargados.has(u), u);
});
test('ningún modulepreload estático de three: Three.js lo precarga la web al arrancar', () => {
 for (const l of enlaces('modulepreload')) assert.ok(!atributo(l, 'href').includes('three@'), atributo(l, 'href'));
});
test('hay preconnect a esm.sh, sin credenciales, y ninguno al portal de datos', () => {
 const lista = enlaces('preconnect');
 assert.ok(lista.some(l => atributo(l, 'href') === 'https://esm.sh' && /\bcrossorigin\b/.test(l)), 'https://esm.sh');
 assert.ok(!lista.some(l => atributo(l, 'href').includes('datos.madrid.es')), 'preconnect al portal de datos');
});
test('el import map solo lleva los addons de three que importa la web', () => {
 const codigo = readdirSync(new URL('../', import.meta.url), { recursive: true, encoding: 'utf8' })
  .filter(f => /\.tsx?$/.test(f) && !f.startsWith('test'))
  .map(f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
 for (const nombre of Object.keys(mapa.imports).filter(n => n.startsWith('three/addons/'))) assert.ok(codigo.includes(`'${nombre}'`), nombre);
});
test('el paquete principal no importa de forma estática ningún trozo: la calle 3D va en su propio trozo', () => {
 const principal = readFileSync(new URL('../../../assets/estrato.js', import.meta.url), 'utf8');
 assert.ok(!/(?:^|[;\n])import[^;(]*from\s*["']\.\/estrato-/.test(principal), 'estrato.js importa un trozo compartido');
 assert.ok(principal.includes('import("./estrato-VistaCalle.js")'), 'la calle 3D ya no se carga aparte');
});

test('todo lo que el juego importa de fuera está en el import map: si falta algo, la calle no carga', () => {
 const src = new URL('../', import.meta.url), codigo = readdirSync(src, { recursive: true }).map(String).filter(f => /\.tsx?$/.test(f) && !/^test[\\/]/.test(f));
 assert.ok(codigo.length > 50);
 for (const f of codigo) for (const [, que] of readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8').matchAll(/^import (?!type)[^'"]*?from '((?:three|react)[^']*)'/gm)) assert.ok(mapa.imports[que], `${f}: ${que}`);
});
