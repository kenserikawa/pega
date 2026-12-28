// Los mandos táctiles: un arrastre que empieza en Graffiti o Sticker mira como en el resto de la pantalla, y el
// hueco que queda entre los botones de la derecha no se queda con el dedo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Arrastre } from '../calle/arrastre.ts';
import type { Escena } from '../calle/escena.ts';

const GRADO = Math.PI / 180;
Object.assign(globalThis, { document: Object.assign(new EventTarget(), { pointerLockElement: null, exitPointerLock() {} }) });
for (const k of ['addEventListener', 'removeEventListener'] as const) (globalThis as Record<string, unknown>)[k] ??= () => {};
const { Controles } = await import('../calle/controles.ts');

test('Arrastre: un toque sin moverse (o casi) es un toque: no mira y deja pulsar el botón', () => {
 const miradas: number[][] = [], a = new Arrastre((dx, dy) => miradas.push([dx, dy]));
 a.abajo(1, 100, 100); a.mueve(1, 104, 103);
 assert.equal(a.arriba(1), false);
 assert.deepEqual(miradas, []);
});
test('Arrastre: pasado el umbral del lienzo (8 px), lo que se mueve el dedo mira, y al soltar no se pulsa el botón', () => {
 const miradas: number[][] = [], a = new Arrastre((dx, dy) => miradas.push([dx, dy]));
 a.abajo(1, 100, 100); a.mueve(1, 105, 100); a.mueve(1, 150, 90); a.mueve(1, 170, 90);
 assert.deepEqual(miradas, [[45, -10], [20, 0]], 'como en el lienzo: lo de antes del umbral no cuenta');
 assert.equal(a.arriba(1), true);
});
test('Arrastre: solo sigue a su dedo, y uno cancelado no deja el siguiente toque sin pulsar', () => {
 const miradas: number[][] = [], a = new Arrastre((dx, dy) => miradas.push([dx, dy]));
 a.abajo(1, 100, 100); a.abajo(2, 0, 0); a.mueve(2, 80, 0);
 assert.deepEqual(miradas, []);
 assert.equal(a.arriba(2), false);
 a.mueve(1, 160, 100); a.cancela(1);
 a.abajo(3, 10, 10);
 assert.equal(a.arriba(3), false);
});
test('Controles.arrastrar: mira igual que arrastrar el dedo por el lienzo', () => {
 const escena = { modo: 'calle', volando: false, pegando: false, alPaso: null, calleActual: { p: [0, 0], rumbo: 0, cabeceo: 0 }, dejarDeMirar() {}, despertar() {}, avanzarCalle: () => false };
 const c = new Controles(escena as unknown as Escena, Object.assign(new EventTarget(), { setPointerCapture() {} }) as unknown as HTMLCanvasElement);
 c.arrastrar(50, 0);
 assert.ok(Math.abs(escena.calleActual.rumbo + 12.5 * GRADO) < 1e-9, `${escena.calleActual.rumbo / GRADO}°`);
 escena.volando = true; c.arrastrar(50, 0);
 assert.ok(Math.abs(escena.calleActual.rumbo + 12.5 * GRADO) < 1e-9, 'volando no mira');
});
test('el bloque de botones de la derecha no se queda con el dedo: solo sus botones', () => {
 const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
 assert.match(css, /\.calle-mandos \.calle-mandos-derecha\{pointer-events:none\}/);
 assert.match(css, /\.calle-mandos-derecha>\*\{pointer-events:auto;touch-action:none\}/);
});
