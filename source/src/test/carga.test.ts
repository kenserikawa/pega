import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { LimiteDeError } from '../LimiteDeError.ts';
import { esZona } from '../calle/validar.ts';
import { esFalloDeWebgl } from '../calle/webgl.ts';

const texto = (n: unknown): string => {
 if (n === null || n === undefined || typeof n === 'boolean') return '';
 if (typeof n === 'string' || typeof n === 'number') return String(n);
 if (Array.isArray(n)) return n.map(texto).join('');
 const e = n as React.ReactElement<{ children?: unknown }>;
 return texto(e.props?.children);
};
const buscar = (n: unknown, f: (e: React.ReactElement<Record<string, unknown>>) => boolean): React.ReactElement<Record<string, unknown>>[] => {
 if (!n || typeof n !== 'object') return [];
 if (Array.isArray(n)) return n.flatMap(x => buscar(x, f));
 const e = n as React.ReactElement<Record<string, unknown>>;
 return [...(f(e) ? [e] : []), ...buscar(e.props?.children, f)];
};

test('LimiteDeError: sin fallo muestra lo de dentro', () => {
 const l = new LimiteDeError({ children: 'calle' });
 assert.equal(l.render(), 'calle');
});
test('LimiteDeError: si falla la carga de la calle 3D lo dice, con Reintentar', () => {
 assert.deepEqual(LimiteDeError.getDerivedStateFromError(new Error('import fallido')), { fallo: true });
 const l = new LimiteDeError({ children: 'calle' });
 l.state = { fallo: true };
 const r = l.render();
 assert.match(texto(r), /No se pudo cargar la calle 3D/);
 assert.equal(buscar(r, e => e.type === 'button' && /Reintentar/.test(texto(e))).length, 1);
 assert.equal(buscar(r, e => e.type === 'a').length, 0);
});
test('nada remite al mapa 2D', () => {
 for (const f of ['../calle/VistaCalle.tsx', '../LimiteDeError.ts']) {
  const codigo = readFileSync(new URL(f, import.meta.url), 'utf8');
  assert.ok(!/href[=:]\s*["'{]*#\/["'}]/.test(codigo), `${f}: enlace a #/`);
  assert.ok(!codigo.includes('Volver al mapa'), `${f}: «Volver al mapa»`);
  assert.ok(!codigo.includes('← Mapa'), `${f}: «← Mapa»`);
 }
});

test('esZona: acepta el fichero real', () => {
 assert.equal(esZona(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8'))), true);
});
test('esZona: rechaza una zona sin fuentes, calles o límite', () => {
 const z = JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8'));
 for (const campo of ['fuentes', 'calles', 'limite', 'edificios', 'pegables', 'cruces']) assert.equal(esZona({ ...z, [campo]: undefined }), false, campo);
 assert.equal(esZona({ ...z, version: 3 }), false);
 assert.equal(esZona(null), false);
});

test('esFalloDeWebgl: reconoce el error de Three.js al no poder crear el contexto', () => {
 assert.equal(esFalloDeWebgl(new Error('Error creating WebGL context.')), true);
 assert.equal(esFalloDeWebgl(new Error('Error creating WebGL context with your selected attributes.')), true);
 assert.equal(esFalloDeWebgl(new Error('El fichero de la zona no es válido.')), false);
 assert.equal(esFalloDeWebgl('Error creating WebGL context.'), false);
});
