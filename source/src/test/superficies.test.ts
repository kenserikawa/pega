import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Farola, Pegable, Semaforo, Senal } from '../../datos/lib/tipos.ts';
import { disponerPlacas } from '../calle/objetos.ts';
import { type Cilindro, GIRO_PEGATINA, type Plana, V_MAX, dentroDe, encajar, esquinas, puntoDe, superficies } from '../calle/superficies.ts';

const placa = (codigo: string) => ({ codigo, descripcion: codigo, alta: '2016-10-07' });
const senal = (soporte: Senal['soporte'] = 'poste'): Senal => ({ id: 'senal:1', tipo: 'senal', p: [10, 0], rumbo: 0, placas: [placa('R-101'), placa('Caj')], soporte, posicion: 'real' });
const farola: Farola = { id: 'farola:1', tipo: 'farola', p: [0, 10], modelo: 'LBE002', luz: 'DESCARGA', posicion: 'real' };
const semaforo = (): Semaforo => ({ id: 'semaforo:osm1-p1', tipo: 'semaforo', p: [5, 5], coches: -Math.PI / 2, peatones: Math.PI, pulsador: true, cruce: null, posicion: 'aproximada' });

const claves = (o: Pegable) => superficies(o).map(s => `${s.parte}/${s.cara}`);
const parte = (o: Pegable, p: string, cara = 0) => superficies(o).find(s => s.parte === p && s.cara === cara)!;
const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test('superficies: las partes pegables de cada objeto', () => {
 assert.deepEqual(claves(farola), ['base/0', 'columna/0']);
 assert.deepEqual(claves(senal()), ['poste/0', 'placa:0/0', 'placa:0/1', 'placa:1/0', 'placa:1/1']);
 assert.deepEqual(claves(senal('pared')), ['placa:0/0', 'placa:1/0']); // detrás está la fachada
 assert.deepEqual(claves(semaforo()), ['poste/0', 'peatones/1', 'peatones/2', 'pulsador/0']); // sin coches ni frente con lentes
});
test('superficies: el poste de una señal acaba donde empieza la placa más baja', () => {
 const p = parte(senal(), 'poste') as Cilindro, placas = disponerPlacas(senal()), baja = placas[placas.length - 1];
 cerca(p.y1, baja.y - baja.diseno.alto / 2);
});
test('encajar: en una columna, entre 0,3 y 2,5 m y sin salirse por abajo', () => {
 const c = parte(farola, 'columna');
 cerca(encajar(c, 1, 9, 0)!.v, 2.5);
 cerca(encajar(c, 1, 0, 0)!.v, 0.55 + 0.05);
 cerca(encajar(parte(farola, 'base'), 1, 0, 0)!.v, 0.3);
});
test('encajar: en una placa se corre hacia el centro hasta caber con su giro', () => {
 const placa = parte(senal(), 'placa:0') as Plana, s = encajar(placa, 5, 0, GIRO_PEGATINA)!;
 assert.ok(s.u > 0.1 && s.u < 0.3);
 for (const [x, y] of esquinas(s)) assert.ok(dentroDe(placa.borde, x, y));
});
test('encajar: por detrás de la placa no pisa el poste', () => {
 const s = encajar(parte(senal(), 'placa:0', 1), 0.01, 0, 0)!;
 assert.ok(Math.abs(s.u) >= 0.038 + 0.05 - 1e-9);
});
test('encajar: en una placa alta el centro no pasa de 2,5 m, y si no llega, nada', () => {
 const alta: Senal = { ...senal(), placas: ['R-101', 'R-101', 'R-101', 'R-101', 'R-101'].map(placa) };
 assert.equal(encajar(parte(alta, 'placa:0'), 0, 0, 0), null); // la primera queda entera por encima
 const media = parte(alta, 'placa:2') as Plana;
 cerca(media.centro[1] + encajar(media, 0, 0.2, 0)!.v, Math.min(media.centro[1] + 0.2, V_MAX));
});
test('encajar: en el poste del semáforo, frente a la caja, baja o sube hasta librarla', () => {
 const p = parte(semaforo(), 'poste') as Cilindro, v = encajar(p, Math.PI, 1.9, 0)!.v;
 assert.ok(v <= 2.15 - 0.31 - 0.05 + 1e-9 && v >= 1.1 + 0.11 + 0.05 - 1e-9);
 cerca(encajar(p, 0, 1.9, 0)!.v, 1.9); // por el otro lado nada la tapa
});
test('encajar: en el pulsador cabe con el giro máximo', () => {
 assert.ok(encajar(parte(semaforo(), 'pulsador'), 0, 0, GIRO_PEGATINA));
});
test('puntoDe: en el cilindro y en la placa, hacia fuera', () => {
 const c = puntoDe(encajar(parte(farola, 'columna'), Math.PI / 2, 1.5, 0)!, 0.01);
 cerca(c.centro[0], 0.08); cerca(c.centro[1], 1.5); cerca(c.centro[2], 10); cerca(c.normal[0], 1);
 const p = puntoDe(encajar(parte(senal(), 'placa:0'), 0.1, 0, 0)!, 0);
 cerca(p.centro[0], 10.1); cerca(p.centro[2], 0.052); cerca(p.normal[1], 1);
});
test('puntoDe: por detrás de la placa, la derecha es la del que la mira de frente', () => {
 const p = puntoDe(encajar(parte(senal(), 'placa:0', 1), 0.1, 0, 0)!, 0);
 cerca(p.centro[0], 9.9); cerca(p.centro[2], 0.02); cerca(p.normal[1], -1);
});
test('encajar: detrás de una placa triangular se desliza en altura hasta caber, sin cambiar de lado', () => {
 for (const codigo of ['R-1', 'P-1']) {
  const detras = parte({ ...senal(), placas: [placa(codigo)] }, 'placa:0', 1) as Plana;
  for (const giro of [GIRO_PEGATINA, -GIRO_PEGATINA]) for (const lado of [1, -1]) {
   const caso = `${codigo} giro ${giro} lado ${lado}`, s = encajar(detras, lado * 0.2, 0, giro);
   assert.ok(s, caso);
   for (const [x, y] of esquinas(s)) assert.ok(dentroDe(detras.borde, x, y), `${caso}: se sale`);
   assert.ok(s.u * lado >= detras.poste + 0.05 * (Math.cos(giro) + Math.abs(Math.sin(giro))) - 1e-9, `${caso}: u = ${s.u}`);
  }
 }
});
