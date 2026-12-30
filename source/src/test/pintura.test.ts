import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { type Banda, repartir } from '../../datos/lib/bandas.ts';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { BORDILLO, dentro, dentroDePoligono } from '../../datos/lib/plano.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { BANDAS } from '../calle/bandasMalasana.ts';
import { huecoDe } from '../calle/bocas.ts';
import { LARGO_FRANJA, Malla, geometriaCebras, pasosDeCebra } from '../calle/geometria.ts';
import { BOCAS } from '../calle/metro.ts';
import { crearMundo, sobreCalzada } from '../calle/mundo.ts';
import { type Pintura, type Raya, calcularPintura, pasosPintura } from '../calle/pintura.ts';
import { PRIVADO, RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { MEDIO_LARGO, Trafico, crearCarriles } from '../calle/trafico.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';
import { zonaReal } from './zonaReal.ts';

const { borde, eje, detencion, flecha } = AJUSTES.calzada;
function hacer(z: Zona, ...resto: [vallas?: typeof VALLAS, privado?: typeof PRIVADO, huecos?: Punto[][], bandas?: Banda[]]): Pintura {
 const g = calcularPintura(z, ...resto);
 for (;;) { const r = g.next(); if (r.done) return r.value; }
}
const HUECOS = BOCAS.map(huecoDe), Z = zonaReal(), P = hacer(Z, VALLAS, PRIVADO, HUECOS, BANDAS), de = (p: Pintura, tipo: Raya['tipo']) => p.rayas.filter(r => r.tipo === tipo);
/** Puntos de una raya: sus esquinas, un pelo hacia dentro, y varios por el medio. */
const muestras = (r: Raya): Punto[] => r.trozos.flatMap(t => {
 const c: Punto = [t.reduce((s, p) => s + p[0], 0) / t.length, t.reduce((s, p) => s + p[1], 0) / t.length], hacia = (p: Punto, q: Punto, k: number): Punto => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
 return [c, ...t.map(p => hacia(p, c, 0.02)), ...t.flatMap((p, i) => [0.1, 0.3, 0.5, 0.7, 0.9].map(k => hacia(hacia(p, t[(i + 1) % t.length], k), c, 0.02)))];
});
test('pintura: en la zona de pruebas, los dos bordes y el eje, y nada más', () => {
 const p = hacer(ZONA_PRUEBA), m = crearMundo(ZONA_PRUEBA);
 assert.deepEqual([...new Set(p.rayas.map(r => r.tipo))].sort(), ['borde', 'eje']);
 assert.equal(de(p, 'borde').length, 2);
 assert.equal(de(p, 'eje').length, 60); // 300 m, una cada 5
 for (const r of p.rayas) for (const q of muestras(r)) assert.ok(sobreCalzada(m, q));
 const zs = de(p, 'borde').flatMap(r => r.trozos.flat().map(q => Math.abs(q[1])));
 assert.ok(Math.abs(Math.max(...zs) - (4 - borde.margen)) < 1e-6 && Math.abs(Math.min(...zs) - (4 - borde.margen - borde.ancho)) < 1e-6);
});
test('pintura: las plazas van en su banda, y la raya de borde se corta ahí', () => {
 const banda = (x: number, largo: number, ancho: number): Banda => ({ contorno: [[x, 2], [x + largo, 2], [x + largo, 2 + ancho], [x, 2 + ancho]], eje: [x + largo / 2, 0], hondo: true });
 const ancha: Zona = { ...ZONA_PRUEBA, aceras: [[[[-90, 7], [290, 7], [290, 290], [-90, 290]]], [[[-90, -90], [290, -90], [290, -4], [-90, -4]]]] };
 const p = hacer(ancha, [], null, [], [banda(20, 53, 2), banda(100, 25, 4.4)]), [fila, bateria] = de(p, 'plaza');
 assert.equal(fila.trozos.length, 1 + 11, 'la larga y las de diez plazas');
 assert.equal(bateria.trozos.length, 1 + 11);
 for (const [r, b] of [[fila, banda(20, 53, 2)], [bateria, banda(100, 25, 4.4)]] as const) for (const q of muestras(r)) assert.ok(dentro(q, b.contorno), `${q}`);
 assert.ok(fila.trozos[0].every(q => q[1] < 2.13), 'la larga, del lado de los que circulan');
 for (const q of de(p, 'borde').flatMap(muestras)) assert.ok(q[1] < 0 || !((q[0] > 20 && q[0] < 73) || (q[0] > 100 && q[0] < 125)), `borde en ${q}`);
 assert.equal(de(hacer(ancha), 'plaza').length, 0, 'sin bandas, ninguna');
});
test('pintura: ejes en doble sentido y en las de 12 m', () => {
 const con = (ancho: number, sentido: 'unico' | 'doble') => de(hacer({ ...ZONA_PRUEBA, calles: [{ ...ZONA_PRUEBA.calles[0], ancho, sentido }],
  aceras: [[[[-90, ancho / 2], [290, ancho / 2], [290, 290], [-90, 290]]], [[[-90, -90], [290, -90], [290, -ancho / 2], [-90, -ancho / 2]]]] }), 'eje').length;
 assert.deepEqual([con(6, 'unico'), con(6, 'doble'), con(12, 'unico')], [0, 60, 60]);
});
test('pintura: sin aceras no hay calzada, ni pintura, ni error', () => {
 assert.equal(hacer({ ...Z, aceras: [], peatonales: [] }, VALLAS, PRIVADO, HUECOS).rayas.length, 0);
 assert.equal(hacer({ ...ZONA_PRUEBA, calles: [] }).rayas.length, 0);
});
test('pintura: en Malasaña, toda raya cae en la calzada, o las plazas de una peatonal en ella: ni en una acera, ni en un edificio, ni en un recinto, ni en una boca de metro', () => {
 const m = crearMundo(Z), mal: string[] = [], LADO = 30, casillas = new Map<string, Punto[][]>();
 for (const { planta } of Z.edificios) {
  const [x, z] = [0, 1].map(k => planta.map(p => p[k]));
  for (let i = Math.floor(Math.min(...x) / LADO); i <= Math.max(...x) / LADO; i++) for (let j = Math.floor(Math.min(...z) / LADO); j <= Math.max(...z) / LADO; j++) casillas.set(`${i},${j}`, [...casillas.get(`${i},${j}`) ?? [], planta]);
 }
 for (const r of P.rayas) for (const p of muestras(r)) {
  if (r.aRas ? !Z.peatonales.some(a => dentroDePoligono(p, a)) : !sobreCalzada(m, p)) mal.push(`${r.tipo} fuera de su suelo, en ${p}`);
  if (PRIVADO.calzada.some(x => dentroDePoligono(p, x))) mal.push(`${r.tipo} en un recinto, en ${p}`);
  if (HUECOS.some(h => dentro(p, h))) mal.push(`${r.tipo} en una boca, en ${p}`);
  if (casillas.get(`${Math.floor(p[0] / LADO)},${Math.floor(p[1] / LADO)}`)?.some(e => dentro(p, e))) mal.push(`${r.tipo} en un edificio, en ${p}`);
 }
 assert.deepEqual(mal.slice(0, 5), [], `${mal.length} puntos`);
});
test('pintura: ninguna raya pisa una cebra', () => {
 for (const { centro, u, largo } of pasosDeCebra(Z.pegables)) for (const r of P.rayas) for (const p of muestras(r)) {
  const dx = p[0] - centro[0], dz = p[1] - centro[1];
  assert.ok(Math.abs(dx * u[0] + dz * u[1]) > largo / 2 || Math.abs(dz * u[0] - dx * u[1]) > LARGO_FRANJA / 2, `${r.tipo} en ${p}`);
 }
});
test('pintura: hay plazas en las bandas de Malasaña, y cada coche aparcado está centrado en la suya', () => {
 const v = expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8'))), repartos = BANDAS.map(b => repartir(b.contorno));
 assert.equal(de(P, 'plaza').length, repartos.filter(r => r.cuantas).length);
 for (const c of v.coches) assert.ok(repartos.some(({ a, u, n, ancho, desde, paso, cuantas }) => {
  const w = [c.p[0] - a[0], c.p[1] - a[1]], s = (w[0] * u[0] + w[1] * u[1] - desde) / paso - 0.5, d = w[0] * n[0] + w[1] * n[1];
  return Math.abs(d - ancho / 2) < 0.1 && Math.abs(s - Math.round(s)) * paso < 0.1 && s > -0.1 && s < cuantas - 0.9;
 }), `${c.p}`);
});
test('pintura: líneas de detención y flechas, una por sentido y a su distancia', () => {
 const lineas = de(P, 'detencion'), flechas = de(P, 'flecha'), cebras = pasosDeCebra(Z.pegables);
 assert.ok(lineas.length >= 25 && lineas.length <= cebras.length, `${lineas.length} líneas`);
 assert.ok(flechas.length >= 35 && flechas.length <= 70, `${flechas.length} flechas`);
 for (const l of lineas) {
  const c = l.trozos[0].reduce((s, p): Punto => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0] as Punto);
  const d = Math.min(...cebras.map(({ centro, u }) => Math.abs(Math.abs((c[1] - centro[1]) * u[0] - (c[0] - centro[0]) * u[1]) - LARGO_FRANJA / 2 - detencion.antes - detencion.ancho / 2) + (Math.hypot(c[0] - centro[0], c[1] - centro[1]) > 9 ? 9 : 0)));
  assert.ok(d < 1e-6, `a ${d} m de su sitio`);
 }
 for (const f of flechas) assert.ok(Math.min(...Z.cruces.map(c => Math.hypot(f.trozos[0][0][0] - c.p[0], f.trozos[0][0][1] - c.p[1]))) < 45);
 assert.ok(flecha.ancho < 1 && eje.ancho < 0.2);
});
test('pintura: hundida con la calzada, siguiendo la cuesta, y en menos de 30.000 triángulos', () => {
 const m = new Malla(), t = terrenoDe(Z);
 for (const _ of pasosPintura(m, Z, t, VALLAS, PRIVADO, HUECOS, BANDAS));
 const p = m.geometria().getAttribute('position'), n = p.count / 3;
 assert.ok(n > 10_000 && n < 30_000, `${n} triángulos`);
 for (let i = 0; i < p.count; i++) assert.ok([BORDILLO, 0].some(h => Math.abs(p.getY(i) - t.cota(p.getX(i), p.getZ(i)) + h) < 2e-3));
 console.log(`# pintura: ${n} triángulos y ${geometriaCebras(Z.pegables, () => true, t).getAttribute('position').count / 3} de cebras`);
});
test('pintura: los coches no pisan la raya de las plazas, tampoco al torcer', () => {
 const m = crearMundo(Z, VALLAS, RECINTOS), carriles = crearCarriles(Z, m), ANCHO = 0.95;
 // La raya larga de cada fila, en segmentos: su lado de fuera.
 const rayas = de(P, 'plaza').filter(r => !r.aRas).flatMap(r => r.trozos).filter(t => Math.hypot(t[1][0] - t[0][0], t[1][1] - t[0][1]) > 1.5).map(t => [t[0], t[1]] as const);
 let peor = 0, donde = '';
 for (const c of carriles) {
  if (c.lado.ancho > 8) continue;
  const t = new Trafico(m, [c], () => 0.37), coche = t.poner(c, 0);
  const cerca = rayas.filter(([a]) => Math.hypot(a[0] - c.b[0], a[1] - c.b[1]) < c.largo + 60);
  for (let k = 0; k < 400 && t.coches.includes(coche) && Math.hypot(coche.p[0] - c.b[0], coche.p[1] - c.b[1]) < c.largo + 20; k++) {
   t.avanzar(0.05, { p: coche.p, segundos: 0 });
   const s = Math.sin(coche.rumbo), q = Math.cos(coche.rumbo);
   for (const [a, b] of cerca) for (const w of [0, 0.25, 0.5, 0.75, 1]) {
    const dx = a[0] + (b[0] - a[0]) * w - coche.p[0], dz = a[1] + (b[1] - a[1]) * w - coche.p[1];
    if (Math.abs(s * dx + q * dz) > MEDIO_LARGO) continue;
    const mete = ANCHO - Math.abs(q * dx - s * dz);
    if (mete > peor) { peor = mete; donde = `${coche.p}`; }
   }
  }
 }
 assert.ok(peor < 0.01, `se mete ${peor.toFixed(2)} m en ${donde}`);
});
