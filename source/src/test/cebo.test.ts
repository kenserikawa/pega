// El cebo: qué policía de otro te ve pintar, cuándo se pide y qué se hace con la contestación.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { Cebo, quienMeVe } from '../calle/cebo.ts';
import type { PoliciaVista, Visto } from '../calle/red/reproductor.ts';
import { HACE, type Hace } from '../comun/policia.ts';

const YO: Punto = [0, 0], SI = () => true, NO = () => false, DT = 0.1;
const huye = (quien: number, polis: [number, number, Hace?][], mas: Partial<PoliciaVista> = {}): Visto => ({
 quien, t: 0, x: 60, y: 0, z: 0, rumbo: 0, gesto: 'pie', velocidad: 0,
 policia: { fase: 'persecucion', secreta: false, polis: polis.map(([id, x, gesto = 'corre']) => ({ id, x, y: 0, z: 0, rumbo: 0, gesto, velocidad: 7 })), vehiculos: [], ...mas },
});
const vehiculo = (clase: 'coche' | 'moto') => ({ id: 0, x: 9, y: 0, z: 0, rumbo: 0, gesto: 'sin' as const, velocidad: 0, clase });
const ve = (v: Visto[], { seVe = SI, retraso = 800, vetado = NO }: { seVe?: (p: Punto) => boolean; retraso?: number; vetado?: (q: number) => boolean } = {}) => quienMeVe(YO, v, seVe, () => 0, () => retraso, vetado);

test('me ve el más cercano de los que persiguen a otro', () => {
 assert.deepEqual(ve([huye(1, [[7, 30], [8, 20]]), huye(2, [[9, 25], [10, 34]])]), { quien: 1, poli: 8 });
 assert.deepEqual(ve([huye(1, [[7, 34.9], [8, 90]], { vehiculos: [vehiculo('coche')] })]), { quien: 1, poli: 7 });
});

test('no viene si falta cualquiera de las condiciones', () => {
 const dos: [number, number][] = [[7, 20], [8, 90]];
 for (const fase of ['aviso', 'detenido', 'vuelta'] as const) assert.equal(ve([huye(1, dos, { fase })]), null, fase);
 assert.equal(ve([huye(1, dos, { secreta: true })]), null, 'secreta');
 assert.equal(ve([huye(1, [[7, 20]])]), null, 'el último');
 assert.equal(ve([huye(1, dos, { vehiculos: [vehiculo('moto')] })]), null, 'en moto');
 assert.equal(ve([huye(1, [[7, 35.1], [8, 90]])]), null, 'lejos');
 assert.equal(ve([huye(1, dos)], { seVe: NO }), null, 'tapado');
 assert.equal(ve([huye(1, dos)], { retraso: 1001 }), null, 'con retraso');
 assert.equal(ve([huye(1, dos)], { vetado: q => q === 1 }), null, 'vetado');
 for (const h of HACE) assert.equal(!!ve([huye(1, [[7, 20, h], [8, 90]])]), h === 'corre' || h === 'porra' || h === 'golpea', h);
 assert.equal(ve([{ ...huye(1, dos), policia: undefined }]), null);
});

test('a quien está en alto no se le pide: ni subiendo por una escalera ni en una azotea; al de la calle, sí, también en cuesta', () => {
 const alto = (y0: number, y1: number, suelo = 0) => { const v = huye(1, [[1, 5], [2, 12]]); v.policia!.polis[0].y = y0; v.policia!.polis[1].y = y1; return quienMeVe(YO, [v], SI, () => suelo, () => 800, NO); };
 assert.deepEqual(alto(4, 0), { quien: 1, poli: 2 }, 'uno sube a 5 m y otro está en la calle a 12');
 assert.deepEqual(alto(1, 0), { quien: 1, poli: 2 }, 'recién empezada la escalera');
 assert.equal(alto(16, 4), null, 'los dos en alto');
 assert.deepEqual(alto(0.15, 0), { quien: 1, poli: 1 }, 'un bordillo no es estar en alto');
 assert.deepEqual(alto(20, 20, 20), { quien: 1, poli: 1 }, 'cuenta desde el suelo que pisa');
});

/** Pasan `s` segundos; devuelve cuándo ha pedido. */
const pasar = (c: Cebo, s: number, puedo = true, quien = 1) => { const r: number[] = []; for (let i = 1; i <= Math.round(s / DT); i++) if (c.avanzar(DT, puedo, () => (c.vetado(quien) ? null : { quien, poli: 7 }))) r.push(Math.round(i * DT * 10) / 10); return r; };

test('se pide una vez y se espera; con un no, otra vez a los 2 s', () => {
 const c = new Cebo();
 assert.deepEqual(pasar(c, 1), [0.1]);
 assert.equal(c.esperando, true);
 assert.equal(c.contesta(1, 7, false), null);
 assert.equal(c.esperando, false);
 assert.deepEqual(pasar(c, 3), [2]);
});

test('con un sí es mío; de quien no se ha pedido, no', () => {
 const c = new Cebo();
 pasar(c, 0.5);
 assert.deepEqual([c.contesta(2, 7, true), c.contesta(1, 8, true), c.esperando], [null, null, true]);
 pasar(c, 0.5, false);
 assert.equal(c.contesta(1, 7, true), 'mio', 'aunque ya no se esté pintando');
 assert.deepEqual([c.esperando, c.contesta(1, 7, true)], [false, null]);
});

test('sin respuesta se deja de esperar a los 5 s y a ese no se le pide en 30; a otro, sí', () => {
 const c = new Cebo();
 pasar(c, 4.9);
 assert.equal(c.esperando, true);
 pasar(c, 0.3, false);
 assert.deepEqual([c.esperando, c.vetado(1), c.vetado(2)], [false, true, false]);
 assert.equal(c.contesta(1, 7, true), 'tarde');
 assert.deepEqual(pasar(c, 29), []);
 assert.equal(pasar(c, 2).length, 1);
 const d = new Cebo();
 pasar(d, 5.2);
 assert.equal(pasar(d, 1, true, 2).length, 1);
});

test('sin poder no se pide, y al cortarse la conexión se olvida', () => {
 const c = new Cebo();
 assert.deepEqual(pasar(c, 3, false), []);
 pasar(c, 0.2);
 c.vaciar();
 assert.deepEqual([c.esperando, c.contesta(1, 7, true)], [false, null]);
});
