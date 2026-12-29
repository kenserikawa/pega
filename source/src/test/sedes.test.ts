// Las comisarías y los hospitales: el sorteo, la puerta de cada uno contra el barrio de verdad, y las latas que no vuelven solas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { expandirVida } from '../../datos/lib/vida.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { distanciaASegmento } from '../../datos/lib/plano.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { obstaculosVida } from '../calle/mobiliario.ts';
import { crearMundo, edificiosAlrededor, estorbo, libre, ponerObstaculos, recintoEn, sobreCalzada, vistaLibre } from '../calle/mundo.ts';
import { FUENTES } from '../calle/fuentes.ts';
import { MONUMENTOS, obstaculosMonumentos } from '../calle/monumentos.ts';
import { tramos } from '../calle/pared.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { sitiosCarteles } from '../calle/rotulos.ts';
import { fachadasACalle } from '../calle/trazos.ts';
import { Patrulla } from '../calle/patrulla.ts';
import { puertaDe, rellenarLatas, SEDES, sortearSede } from '../calle/sedes.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS);
const VIDA = expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8')));
ponerObstaculos(M, obstaculosVida(VIDA));
ponerObstaculos(M, obstaculosMonumentos([...MONUMENTOS, ...FUENTES]));
const azar = (x = 7) => () => (x = (x * 16807) % 2147483647) / 2147483647;
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('el sorteo: a medias entre comisaría y hospital, y salen los cuatro sitios', () => {
 const f = azar(), n: Record<string, number> = {};
 for (let i = 0; i < 4000; i++) { const s = sortearSede([-400, 0], f); n[s.id] = (n[s.id] ?? 0) + 1; }
 const comisarias = (n.luna + n.tudescos) / 4000;
 assert.ok(comisarias > 0.45 && comisarias < 0.55, `${comisarias}`);
 for (const s of SEDES) assert.ok(n[s.id] > 400, `${s.id}: ${n[s.id]}`);
});

test('el sorteo: nunca el sitio de al lado, y el tipo se puede pedir', () => {
 const f = azar();
 for (const s of SEDES) for (let i = 0; i < 200; i++) {
  const r = sortearSede(s.p, f, s.tipo);
  assert.notEqual(r.id, s.id);
  assert.equal(r.tipo, s.tipo);
 }
});

test('el sorteo: con todos cerca, el más lejano, y no uno al azar', () => {
 const f = azar(), hospitales = SEDES.filter(s => s.tipo === 'hospital'), [a, b] = hospitales.map(s => s.p);
 const desde: Punto = [a[0] + (b[0] - a[0]) * 0.45, a[1] + (b[1] - a[1]) * 0.45];
 assert.ok(hospitales.every(s => lejos(s.p, desde) <= AJUSTES.sedes.lejos));
 for (let i = 0; i < 50; i++) assert.equal(sortearSede(desde, f, 'hospital').id, hospitales[1].id);
});

const FACHADAS = fachadasACalle(Z.edificios, Z.calles);
const CARTELES = (() => { const g = sitiosCarteles(Z, M); for (;;) { const r = g.next(); if (r.done) return r.value; } })();
for (const sede of SEDES) test(`la puerta de ${sede.id}: en una fachada a la vista, y se sale a la acera`, () => {
 const x = puertaDe(M, sede)!, { rotulo } = AJUSTES.sedes;
 assert.ok(x);
 const pared: Punto = [x.centro[0], x.centro[2]], d = lejos(pared, x.sale);
 assert.ok(libre(M, x.sale) && !sobreCalzada(M, x.sale) && recintoEn(M, x.sale) === null);
 assert.ok(!estorbo(M, x.sale, 0.35), 'encima de un árbol, un banco o una fuente');
 assert.ok(d >= 0.9 && d <= 4, `a ${d} m de la pared`);
 assert.ok(lejos(x.sale, sede.p) < 15, `a ${lejos(x.sale, sede.p)} m de su sitio`);
 assert.ok(vistaLibre(M, x.sale, pared) > d - 0.5); // la vista se mide cada medio metro
 assert.ok(Math.hypot(Math.sin(x.rumbo) - x.normal[0], Math.cos(x.rumbo) - x.normal[1]) < 1e-9);
 // Entero en su pared.
 const t = [...edificiosAlrededor(M, pared, 1)].flatMap(e => tramos(e)).find(t => distanciaASegmento(pared, t.a, t.b) < 0.12 && t.normal[0] * x.normal[0] + t.normal[1] * x.normal[1] > 0.999)!;
 assert.ok(t && Math.min(lejos(pared, t.a), lejos(pared, t.b)) >= rotulo.ancho / 2);
 assert.ok(t.largo >= 5, `una pared de ${t.largo} m`);
 assert.ok(vistaLibre(M, x.sale, [x.sale[0] + x.normal[0], x.sale[1] + x.normal[1]]) >= 4, 'no da a un rincón');
 assert.ok(FACHADAS.some(f => distanciaASegmento(pared, f.a, f.b) < 0.12), 'en una fachada a la calle, con sus ventanas');
 for (const c of CARTELES) assert.ok(lejos(pared, [c.centro[0], c.centro[2]]) > 2, `encima del cartel de ${c.nombre}`);
 for (const l of VIDA.locales) assert.ok(lejos(pared, l.p) > 2.5, `encima de un local (${l.tipo})`);
});

test('con un estorbo delante de la puerta se sale por otro lado', () => {
 const m = crearMundo(Z, VALLAS, RECINTOS), antes = puertaDe(m, SEDES[0])!;
 ponerObstaculos(m, [{ p: antes.sale, r: 0.5 }]);
 const x = puertaDe(m, SEDES[0])!;
 assert.ok(x && !estorbo(m, x.sale, 0.35));
});

test('las latas quitadas no vuelven solas: hasta juntar tres o escapar', () => {
 assert.deepEqual(rellenarLatas(0, true, 'calma', [], false), { latas: 0, castigado: true });
 assert.deepEqual(rellenarLatas(3, true, 'calma', [], false), { latas: 3, castigado: false });
 assert.deepEqual(rellenarLatas(1, true, 'calma', ['escapas'], false), { latas: 3, castigado: false });
 assert.deepEqual(rellenarLatas(1, false, 'calma', [], false), { latas: 3, castigado: false });
 assert.deepEqual(rellenarLatas(5, false, 'calma', [], false), { latas: 5, castigado: false });
 assert.deepEqual(rellenarLatas(0, false, 'policias', [], false), { latas: 0, castigado: false });
});

test('si te cogen sin latas, no te las rellena justo antes de quitártelas', () => {
 const p = puertaDe(M, SEDES[0])!.sale, x = new Patrulla(M, () => null);
 x.secreta({ p, y: 0, v: [0, 0], rumbo: 0, estado: 'suelo' } as Parameters<Patrulla['secreta']>[0], p);
 let latas = 0, castigado = false, cogido = false;
 for (let k = 0; k < 4000 && !cogido; k++) {
  const sucesos = x.avanzar(1 / 60, { p, v: [0, 0], creando: false });
  ({ latas, castigado } = rellenarLatas(latas, castigado, x.estado.fase, sucesos, false));
  cogido = sucesos.includes('pillado');
 }
 assert.ok(cogido);
 assert.equal(latas, 0);
});
test('ni mientras el cuerpo está en el suelo, si te mata un coche en plena persecución', () => {
 assert.deepEqual(rellenarLatas(0, false, 'calma', [], true), { latas: 0, castigado: false });
});

test('ayudando a otro no se rellenan, y ayudar no devuelve las que te han quitado', () => {
 assert.deepEqual(rellenarLatas(1, false, 'calma', [], false, true), { latas: 1, castigado: false });
 assert.deepEqual(rellenarLatas(1, true, 'calma', ['escapas'], false, true), { latas: 1, castigado: false });
 assert.deepEqual(rellenarLatas(1, true, 'calma', [], false, false), { latas: 1, castigado: true });
 assert.deepEqual(rellenarLatas(1, false, 'calma', [], false, false), { latas: 3, castigado: false });
});
