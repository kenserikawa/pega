import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Farola, Pegable, Punto, Semaforo, Senal } from '../../datos/lib/tipos.ts';
import { crearMundo } from '../calle/mundo.ts';
import { COCHES, PEATONES, PULSADOR, disponerPlacas } from '../calle/objetos.ts';
import { type Cilindro, GIRO_PEGATINA, type Impacto, type Plana, type Rayo, V_MAX, dentroDe, encajar, esquinas, objetoAMano, objetoTocado, puntoDe, superficies, superficieTocada } from '../calle/superficies.ts';
import { LLANO, type Terreno } from '../calle/terreno.ts';
import { ZONA_PRUEBA, caja4, edificio } from './zonaPrueba.ts';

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

type V3 = [number, number, number];
const VACIO = crearMundo({ ...ZONA_PRUEBA, edificios: [] });
const R = 0.02;
const hacia = (o: V3, a: V3): Rayo => {
 const d = a.map((x, i) => x - o[i]), l = Math.hypot(...d);
 return { origen: o, dir: d.map(x => x / l) as V3 };
};
const tocar = (pegables: Pegable[], o: V3, a: V3, desde: Punto = [o[0], o[2]], tope = Infinity, radianes = R, m = VACIO) => objetoTocado(m, pegables, hacia(o, a), radianes, tope, desde, 0);
const donde = (r: ReturnType<typeof objetoTocado>) => { assert.ok(r && typeof r === 'object', String(r)); return `${r.sitio.superficie.objeto} ${r.sitio.superficie.parte}/${r.sitio.superficie.cara}`; };

test('objetoTocado: en la columna, donde se toca', () => {
 const x = tocar([farola], [0, 1.6, 13], [0, 1.5, 10.07]) as Impacto;
 cerca(x.sitio.u, 0); cerca(x.sitio.v, 1.5); assert.equal(x.sitio.superficie.parte, 'columna');
 cerca(x.distancia, Math.hypot(0.1, 2.93));
});
test('objetoTocado: fallar por poco vale; por mucho, no', () => {
 // a 3 m y 0,02 rad, la tolerancia son 6 cm: la columna (r = 7 cm) se acierta hasta 13 cm del eje
 const x = tocar([farola], [0, 1.5, 13], [0.11, 1.5, 10]) as Impacto;
 assert.equal(donde(x), 'farola:1 columna/0');
 cerca(x.sitio.v, 1.5);
 assert.ok(x.sitio.u > 0); // por el lado que se rozó
 assert.equal(tocar([farola], [0, 1.5, 13], [0.3, 1.5, 10]), null);
});
test('objetoTocado: al rozar un poste, la esquina de fuera queda a 75° o menos de quien toca, con su giro; si no cabe, centrada', () => {
 const senalA: Senal = { ...senal(), p: [0, 10] }, tope = 75 * Math.PI / 180;
 for (const giro of [0, GIRO_PEGATINA, -GIRO_PEGATINA]) for (const lado of [1, -1]) for (const [o, r, y] of [[farola, 0.07, 1.5], [farola, 0.15, 0.4], [senalA, 0.038, 1]] as [Pegable, number, number][]) {
  const caso = `r ${r} giro ${giro} lado ${lado}`, x = objetoTocado(VACIO, [o], hacia([0, y, 13], [lado * (r + 0.03), y, 10]), R, Infinity, [0, 13], giro) as Impacto;
  assert.ok(x && typeof x === 'object', caso);
  const fuera = Math.max(...esquinas(x.sitio).map(([a]) => a * lado / r));
  if (r === 0.038) cerca(x.sitio.u, 0); // la pegatina da casi la vuelta: no hay lado que elegir
  else { assert.ok(x.sitio.u * lado > 0, caso); cerca(fuera, tope); }
 }
 // de lleno, justo donde se toca, aunque sea cerca del canto
 const u = 1.2, x = objetoTocado(VACIO, [farola], hacia([0, 1.5, 13], [Math.sin(u) * 0.07, 1.5, 10 + Math.cos(u) * 0.07]), R, Infinity, [0, 13], GIRO_PEGATINA) as Impacto;
 cerca(x.sitio.u, u);
});
test('objetoTocado: rozar la columna justo por encima de la base es la columna; la base se acierta por su tapa', () => {
 assert.equal(donde(tocar([farola], [0, 0.65, 13], [0.1, 0.65, 10])), 'farola:1 columna/0');
 assert.equal(donde(tocar([farola], [0, 1.6, 13], [0.12, 0.55, 10])), 'farola:1 base/0');
});
test('objetoTocado: acertar de lleno gana a rozar uno más cercano', () => {
 const delante: Farola = { ...farola, id: 'farola:2', p: [0.09, 11.5] };
 assert.equal(donde(tocar([delante, farola], [0, 1.5, 13], [0, 1.5, 10])), 'farola:1 columna/0');
 assert.equal(donde(tocar([delante], [0, 1.5, 13], [0, 1.5, 10])), 'farola:2 columna/0'); // sola, sí se roza
});
test('objetoTocado: de lleno en dos, el más cercano; rozando dos, el de menos ángulo', () => {
 const otra = (x: number, z: number): Farola => ({ ...farola, id: 'farola:2', p: [x, z] });
 assert.equal(donde(tocar([farola, otra(0, 11.5)], [0, 1.5, 13], [0, 1.5, 10])), 'farola:2 columna/0');
 assert.equal(donde(tocar([farola, otra(-0.12, 10)], [0, 1.5, 13], [0.02, 1.5, 10])), 'farola:1 columna/0');
 assert.equal(donde(tocar([{ ...farola, p: [0.12, 10] }, otra(-0.1, 10)], [0, 1.5, 13], [0, 1.5, 10])), 'farola:2 columna/0');
});
test('objetoTocado: detrás de un edificio, nada', () => {
 assert.equal(tocar([farola], [0, 1.5, 13], [0, 1.5, 10], [0, 13], 2), null);
 assert.equal(tocar([farola], [0, 1.5, 13], [0.11, 1.5, 10], [0, 13], 2), null); // ni rozándola
 assert.ok(tocar([farola], [0, 1.5, 13], [0, 1.5, 10], [0, 13], 3.5));
});
test('objetoTocado: a más de 4 m, «lejos», y se sabe a cuántos', () => {
 assert.equal(tocar([farola], [0, 1.6, 13], [0, 1.5, 10.07], [0, 16]), 'lejos');
 cerca(superficieTocada([farola], LLANO, hacia([0, 1.6, 13], [0, 1.5, 10.07]), R, Infinity, [0, 16])!.metros, 5.93);
 // se mide desde quien pega, no desde la cámara
 assert.equal(donde(tocar([farola], [0, 2, 16], [0, 1.5, 10], [0, 13])), 'farola:1 columna/0');
 assert.equal(tocar([farola], [0, 1.6, 73], [0, 1.5, 10]), null); // a más de 60 m ni se mira
});
test('objetoTocado: donde no cabe, «no-cabe»', () => {
 const alta: Senal = { ...senal(), placas: Array.from({ length: 5 }, () => placa('R-101')) }, y = disponerPlacas(alta)[0].y;
 assert.equal(tocar([alta], [10, 1.6, 3], [10, y, 0.052]), 'no-cabe');
});
test('objetoTocado: la caja de coches y las lentes no se pueden tocar, y no se pega en el poste a través de ellas', () => {
 const s = semaforo(); // peatones hacia −z y coches hacia −x
 assert.equal(tocar([s], [5, 1.6, 2], [5, PEATONES.y, 5 - PEATONES.fuera - 0.1]), null);
 assert.equal(tocar([s], [2, 1.6, 5], [5 - COCHES.fuera - 0.12, COCHES.y, 5]), null);
 // rozar el poste tampoco vale si el dedo da en la caja
 assert.equal(tocar([s], [5, 1.6, 2], [5.08, PEATONES.y, 5 - PEATONES.fuera - 0.1]), null);
 // por detrás no hay caja delante del poste
 assert.equal(donde(tocar([s], [5, 1.6, 8], [5, PEATONES.y, 5])), `${s.id} poste/0`);
});
test('objetoTocado: la caja de peatones tapa también por arriba y por abajo', () => {
 const s: Semaforo = { ...semaforo(), coches: null, pulsador: false }, z = 5 - PEATONES.fuera;
 assert.equal(tocar([s], [5, 3.2, z - 0.5], [5, PEATONES.y + 0.31, z]), null);
 assert.equal(tocar([s], [5, 1, z - 0.5], [5, PEATONES.y - 0.31, z]), null);
});
test('objetoTocado: los lados de la caja de peatones sí se tocan', () => {
 assert.equal(donde(tocar([semaforo()], [2, 1.6, 4.86], [4.85, PEATONES.y, 4.86])), 'semaforo:osm1-p1 peatones/1');
 assert.equal(donde(tocar([semaforo()], [8, 1.6, 4.86], [5.15, PEATONES.y, 4.86])), 'semaforo:osm1-p1 peatones/2');
});
test('objetoTocado: al tocar las luces de peatones de lado se propone, como mucho, el lado de la caja', () => {
 const s = semaforo(), z = 5 - PEATONES.fuera - PEATONES.delante, vistas = new Set<string>();
 for (let grados = -80; grados <= 80; grados += 5)
  for (const dy of [-PEATONES.dy, 0, PEATONES.dy]) for (const dx of [-0.1, 0, 0.1]) for (const giro of [-GIRO_PEGATINA, 0, GIRO_PEGATINA]) {
   const a = grados * Math.PI / 180, ojo: V3 = [5 + Math.sin(a) * 3, 1.6, z - Math.cos(a) * 3];
   const r = objetoTocado(VACIO, [s], hacia(ojo, [5 + dx, PEATONES.y + dy, z]), 0.034, Infinity, [ojo[0], ojo[2]], giro);
   vistas.add(r && typeof r === 'object' ? donde(r) : String(r));
  }
 assert.deepEqual([...vistas].sort(), ['null', `${s.id} peatones/1`, `${s.id} peatones/2`]);
});
test('objetoTocado: el pulsador se toca de frente; por el lado tapa lo de detrás', () => {
 const s = semaforo(), z = 5 - PULSADOR.fuera, detras: Farola = { ...farola, p: [7, z] };
 assert.equal(donde(tocar([s], [5, 1.6, 2], [5, PULSADOR.y, z - 0.05])), `${s.id} pulsador/0`);
 assert.equal(donde(tocar([detras], [3, PULSADOR.y, z], [5, PULSADOR.y, z])), 'farola:1 columna/0');
 assert.equal(tocar([s, detras], [3, PULSADOR.y, z], [5, PULSADOR.y, z], undefined, Infinity, 1e-4), null);
 // y por arriba y por abajo
 for (const y of [PULSADOR.y + 0.5, PULSADOR.y - 0.5])
  assert.equal(tocar([s], [5, y, z - 0.01], [5, PULSADOR.y, z - 0.01], undefined, Infinity, 1e-4), null, `${y}`);
});
test('objetoTocado: una placa tapa lo de detrás por las dos caras', () => {
 const pared = senal('pared'), y = disponerPlacas(pared)[0].y, poste = (z: number): Farola => ({ ...farola, p: [10, z] });
 assert.equal(donde(tocar([pared, poste(-1)], [10, y, 2], [10, y, 0])), 'senal:1 placa:0/0');
 // la de pared no se pega por detrás, pero tampoco deja tocar a través
 assert.equal(donde(tocar([poste(1)], [10, y, -2], [10, y, 0])), 'farola:1 columna/0');
 assert.equal(tocar([pared, poste(1)], [10, y, -2], [10, y, 0]), null);
 assert.equal(donde(tocar([senal()], [10.1, y, -2], [10.1, y, 0])), 'senal:1 placa:0/1');
});
test('objetoTocado: rozar una placa vale, y se pega en el borde rozado', () => {
 const y = disponerPlacas(senal())[0].y, x = tocar([senal()], [10, y, 3], [10.33, y, 0.052]) as Impacto;
 assert.equal(donde(x), 'senal:1 placa:0/0');
 assert.ok(x.sitio.u > 0.15, `${x.sitio.u}`);
 assert.equal(tocar([senal()], [10, y, 3], [10.45, y, 0.052]), null);
});
test('objetoTocado: en cuesta', () => {
 const cuesta: Terreno = { ...LLANO, llano: false, cota: () => 7 };
 const x = objetoTocado({ ...VACIO, terreno: cuesta }, [farola], hacia([0, 8.6, 13], [0, 8.5, 10.07]), R, Infinity, [0, 13], 0) as Impacto;
 cerca(x.sitio.v, 1.5); assert.equal(x.sitio.superficie.parte, 'columna');
 assert.equal(objetoTocado({ ...VACIO, terreno: cuesta }, [farola], hacia([0, 1.6, 13], [0, 1.5, 10.07]), R, Infinity, [0, 13], 0), null);
});

test('objetoTocado: con la esquina de un edificio entre quien toca y el objeto, «tapada», aunque la cámara lo vea', () => {
 const m = crearMundo({ ...ZONA_PRUEBA, edificios: [edificio('e', caja4(-5, 11, 0.5, 12))] }), ojo: V3 = [3, 1.6, 13], a: V3 = [0, 1.5, 10.07];
 assert.equal(tocar([farola], ojo, a, [0, 13], Infinity, R, m), 'tapada');
 assert.equal(donde(tocar([farola], ojo, a, [0, 13])), 'farola:1 columna/0');
 assert.equal(donde(tocar([farola], ojo, a, [2, 12], Infinity, R, m)), 'farola:1 columna/0'); // ya la ve
});
test('objetoTocado: una señal de pared, con su fachada a 5 cm, se toca igual', () => {
 const m = crearMundo({ ...ZONA_PRUEBA, edificios: [edificio('e', caja4(5, -10, 15, -0.05))] }), { y } = disponerPlacas(senal('pared'))[0];
 for (const p of [[10, 1.5], [11.4, 0.6], [10, 1], [8.7, 0.5], [12, 3]] as Punto[])
  assert.equal(donde(tocar([senal('pared')], [p[0], y, p[1]], [10, y, 0.05], p, Infinity, R, m)), 'senal:1 placa:0/0', `${p}`);
});
test('objetoAMano: de cara a la farola se propone a 1,5 m, por el lado de quien mira', () => {
 const s = objetoAMano(VACIO, [farola], [0, 11.5], Math.PI, 0.1)!;
 assert.equal(s.superficie.parte, 'columna');
 cerca(s.u, 0); cerca(s.v, 1.5); assert.equal(s.giro, 0.1);
});
test('objetoAMano: de espaldas, solo si no se pide mirar', () => {
 assert.equal(objetoAMano(VACIO, [farola], [0, 11.5], 0, 0), null);
 assert.ok(objetoAMano(VACIO, [farola], [0, 11.5], null, 0));
});
test('objetoAMano: hasta 35° y 2 m mirando; sin mirar, hasta 4 m', () => {
 const grados = (g: number) => objetoAMano(VACIO, [farola], [0, 11.5], -Math.PI + g * Math.PI / 180, 0);
 assert.ok(grados(34) && grados(-34)); assert.equal(grados(36), null); assert.equal(grados(-36), null);
 assert.equal(objetoAMano(VACIO, [farola], [0, 12.1], Math.PI, 0), null);
 assert.ok(objetoAMano(VACIO, [farola], [0, 13.9], null, 0)); assert.equal(objetoAMano(VACIO, [farola], [0, 14.1], null, 0), null);
});
test('objetoAMano: el más cercano', () => {
 const otra: Farola = { ...farola, id: 'farola:2', p: [0.3, 10.5] };
 for (const rumbo of [Math.PI, null]) assert.equal(objetoAMano(VACIO, [farola, otra], [0, 11.5], rumbo, 0)!.superficie.objeto, 'farola:2');
});
test('objetoAMano: con un edificio en medio, no', () => {
 const m = crearMundo({ ...ZONA_PRUEBA, edificios: [edificio('e', caja4(-5, 11, 5, 12))] });
 assert.equal(objetoAMano(m, [farola], [0, 13], null, 0), null);
 assert.ok(objetoAMano(VACIO, [farola], [0, 13], null, 0));
});
test('objetoAMano: en una señal o un semáforo, el poste; en una de pared, la placa, si se ve de frente', () => {
 assert.equal(objetoAMano(VACIO, [senal()], [10, 1.5], Math.PI, 0)!.superficie.parte, 'poste');
 const s = objetoAMano(VACIO, [semaforo()], [5, 3.5], 0, 0)!;
 assert.equal(s.superficie.parte, 'poste'); cerca(s.v, 1.5); cerca(Math.abs(s.u), Math.PI);
 // la fachada queda 5 cm por detrás de la señal
 const m = crearMundo({ ...ZONA_PRUEBA, edificios: [edificio('e', caja4(5, -10, 15, -0.05))] });
 for (const p of [[10, 1.5], [11.4, 0.6], [10, 1], [8.7, 0.5]] as Punto[])
  assert.match(objetoAMano(m, [senal('pared')], p, null, 0)?.superficie.parte ?? 'nada', /^placa:/, `${p}`);
 assert.equal(objetoAMano(VACIO, [senal('pared')], [10, -1.5], null, 0), null); // por detrás no hay cara
});
test('objetoAMano: en una señal con el poste tapado por varias placas, la cara de la placa que se ve; si ninguna vale, el poste', () => {
 const varias: Senal = { ...senal(), placas: ['R-101', 'R-101'].map(placa) }, una: Senal = { ...senal(), placas: [placa('R-101')] };
 const que = (o: Pegable, p: Punto, m = VACIO) => { const s = objetoAMano(m, [o], p, null, 0.1); return s && `${s.superficie.parte}/${s.superficie.cara}`; };
 assert.ok(puntoDe(encajar(parte(varias, 'poste'), 0, 1.5, 0.1)!, 0).centro[1] < 1.2);
 for (const [p, cara] of [[[10, 1.5], 0], [[11, 0.8], 0], [[10, -1.5], 1], [[9, -0.8], 1]] as [Punto, number][]) assert.equal(que(varias, p), `placa:1/${cara}`, `${p}`);
 assert.equal(que(una, [10, 1.5]), 'poste/0'); assert.equal(que(una, [10, -1.5]), 'poste/0');
 assert.equal(que(varias, [11.5, 0.035]), 'poste/0');  // de canto: entre las dos caras
 // a más de 75° de la cara se vería aplastada: el poste
 for (const [g, sitio] of [[70, 'placa:1/0'], [80, 'poste/0'], [100, 'poste/0'], [110, 'placa:1/1']] as [number, string][])
  assert.equal(que(varias, [10 + 1.5 * Math.sin(g * Math.PI / 180), 0.035 + 1.5 * Math.cos(g * Math.PI / 180)]), sitio, `${g}°`);
 // en una de pared no hay poste: vale la placa, también de lado
 assert.match(que({ ...varias, soporte: 'pared' }, [11.5, 0.3])!, /^placa:/);
 assert.equal(que(varias, [10, -3.99]), 'poste/0');    // el poste, a 3,99 m; la cara de atrás, a más de 4
 assert.equal(que(varias, [10, -3.9]), 'placa:1/1');
});
