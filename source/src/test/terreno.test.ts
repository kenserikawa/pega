// El relieve: todo lo que toca el suelo sale de la misma superficie, y sin datos de relieve no cambia nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type * as THREE from 'three';
import type { Punto, Relieve, Zona } from '../../datos/lib/tipos.ts';
import { ALTURA_PLANTA as LA_DE_LOS_DATOS } from '../../datos/lib/compacto.ts';
import { dentro, dentroDePoligono } from '../../datos/lib/plano.ts';
import { camaraDetras, DETRAS } from '../calle/camara.ts';
import { crearJugador, pasoJugador } from '../calle/fisica.ts';
import * as G from '../calle/geometria.ts';
import { alturaSuelo, crearMundo, puntoDeAcera, sobreCalzada } from '../calle/mundo.ts';
import { enMundo, sitioTocado, tramos } from '../calle/pared.ts';
import { ALTURA_PLANTA, crearTerreno, hundido, LLANO, partir, REALCE, tender, terrenoDe } from '../calle/terreno.ts';
import { fachadasACalle, trazosFachada } from '../calle/trazos.ts';
import { ZONA_PRUEBA, caja4, edificio } from './zonaPrueba.ts';
import { zonaReal } from './zonaReal.ts';

/** Una rejilla de 20 m que cubre de −200 a 400 y que en el juego queda con la altura dada (m), sea cual sea el realce. */
function relieve(h: (x: number, z: number) => number): Relieve {
 const cotas: number[] = [];
 for (let j = 0; j <= 30; j++) for (let i = 0; i <= 30; i++) cotas.push((h(-200 + i * 20, -200 + j * 20) * 100) / REALCE);
 return { x0: -200, z0: -200, paso: 20, columnas: 31, nivel: 650, cotas };
}
const CUESTA = relieve((x, z) => 0.1 * x - 0.05 * z);           // 10 % hacia el este y 5 % hacia el norte
const ONDAS = relieve((x, z) => 4 * Math.sin(x / 45) + 3 * Math.cos(z / 38));
const cerca = (a: number, b: number, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const real = zonaReal(), tReal = terrenoDe(real), mReal = crearMundo(real);

/** Máxima distancia vertical entre la geometría (vértices y centros de cada cara) y el terreno más `dy`. */
function separacion(g: THREE.BufferGeometry, cota: (x: number, z: number) => number, dy = 0): number {
 const p = g.getAttribute('position').array;
 let peor = 0;
 for (let k = 0; k < p.length; k += 9) {
  let x = 0, y = 0, z = 0;
  for (let v = 0; v < 9; v += 3) { peor = Math.max(peor, Math.abs(p[k + v + 1] - dy - cota(p[k + v], p[k + v + 2]))); x += p[k + v] / 3; y += p[k + v + 1] / 3; z += p[k + v + 2] / 3; }
  peor = Math.max(peor, Math.abs(y - dy - cota(x, z)));
 }
 return peor;
}
function areaPlana(g: THREE.BufferGeometry): number {
 const p = g.getAttribute('position').array;
 let a = 0;
 for (let k = 0; k < p.length; k += 9) a += Math.abs((p[k + 3] - p[k]) * (p[k + 8] - p[k + 2]) - (p[k + 5] - p[k + 2]) * (p[k + 6] - p[k])) / 2;
 return a;
}

test('sin relieve en el fichero, el terreno es llano', () => {
 assert.equal(ALTURA_PLANTA, LA_DE_LOS_DATOS);
 assert.equal(terrenoDe(ZONA_PRUEBA), LLANO);
 const trozos: Punto[][] = [];
 tender(LLANO, [0, 0], [100, 0], [0, 100], (...t) => trozos.push(t));
 assert.deepEqual(trozos, [[[0, 0], [100, 0], [0, 100]]]);
 assert.deepEqual(partir(LLANO, [0, 0], [100, 30]), [[0, 0], [100, 30]]);
 assert.ok(!('terreno' in tramos(ZONA_PRUEBA.edificios[0])[0]));
});

test('una cuesta recta sale exacta, y fuera de la rejilla se queda en el borde', () => {
 const t = crearTerreno(CUESTA);
 for (const [x, z] of [[0, 0], [13.7, 42.1], [111, -87], [250.5, 250.2]]) cerca(t.cota(x, z), 0.1 * x - 0.05 * z);
 assert.ok(Number.isFinite(t.cota(1e4, -1e4)));
});

test('con un punto por cara, el terreno pasa justo por las alturas del fichero; el realce las multiplica', () => {
 const cotas = Array.from({ length: 25 }, (_, k) => ((k * 37) % 11) * 40), r: Relieve = { x0: -20, z0: 30, paso: 10, columnas: 5, nivel: 650, cotas };
 const t = crearTerreno(r, [], 1), doble = crearTerreno(r, [], 2);
 cotas.forEach((c, k) => { const x = -20 + (k % 5) * 10, z = 30 + Math.floor(k / 5) * 10; cerca(t.cota(x, z), c / 100, 1e-9); cerca(doble.cota(x + 3, z + 2), 2 * t.cota(x + 3, z + 2), 1e-9); });
});

test('Malasaña: las calles con más cuesta conservan su pendiente', () => {
 // Medida en el modelo de 1 m del Ayuntamiento. Con el relieve anterior: 5,9 %, 9,1 % y 2,7 %.
 for (const [nombre, minima] of [['Calle del Dos de Mayo', 0.09], ['Calle de El Escorial', 0.1], ['Calle de Colón', 0.065]] as const) {
  const p: number[] = [];
  for (const c of real.calles) if (c.nombre === nombre) for (let i = 0; i + 1 < c.eje.length; i++) {
   const [a, b] = [c.eje[i], c.eje[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), en = (s: number) => tReal.cota(a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l);
   for (let s = 2; s < l; s += 5) p.push(Math.abs(en(s + 10) - en(s - 10)) / 20);
  }
  p.sort((a, b) => a - b);
  assert.ok(p[Math.floor(0.9 * p.length)] > minima, `${nombre}: ${p[Math.floor(0.9 * p.length)]}`);
 }
});

test('Malasaña: el suelo no asoma por ningún tejado', () => {
 for (const e of real.edificios) {
  const alto = tReal.base(e) + e.altura, xs = e.planta.map(p => p[0]), zs = e.planta.map(p => p[1]);
  for (let x = Math.ceil(Math.min(...xs) / 2) * 2; x <= Math.max(...xs); x += 2) for (let z = Math.ceil(Math.min(...zs) / 2) * 2; z <= Math.max(...zs); z += 2)
   if (dentro([x, z], e.planta) && tReal.cota(x, z) > alto) assert.fail(`${e.id} en ${x}, ${z}`);
 }
});

test('el terreno no tiene saltos', () => {
 for (const t of [crearTerreno(ONDAS), tReal])
  for (let k = 0; k < 4000; k++) { const x = (k * 7.31) % 200, z = (k * 3.77) % 200; assert.ok(Math.abs(t.cota(x, z) - t.cota(x + 0.01, z + 0.01)) < 0.01); }
});

test('tender: los trozos cubren lo mismo y cada uno cae en una sola cara del terreno', () => {
 const t = crearTerreno(ONDAS);
 let area = 0;
 tender(t, [3, 4], [97, 21], [38, 88], (a, b, c) => {
  area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  cerca(t.cota((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3), (t.cota(...a) + t.cota(...b) + t.cota(...c)) / 3, 1e-9);
 });
 cerca(area, Math.abs(94 * 84 - 17 * 35) / 2, 1e-6);
});

test('Malasaña: calzada, acera, peatonales y cebras van pegadas al terreno, sin huecos', () => {
 const suelo = G.geometriaSuelo(real.limite, tReal), aceras = G.geometriaPoligonos(real.aceras, tReal), peatonales = G.geometriaPoligonos(real.peatonales, tReal);
 for (const [n, g] of Object.entries({ suelo, aceras, peatonales })) assert.ok(separacion(g, tReal.cota) < 2e-3, n);
 for (const [con, sin] of [[suelo, G.geometriaSuelo(real.limite)], [aceras, G.geometriaPoligonos(real.aceras)], [peatonales, G.geometriaPoligonos(real.peatonales)]]) {
  const a = areaPlana(con), b = areaPlana(sin);
  assert.ok(Math.abs(a - b) / b < 1e-4, `${a} m² ≠ ${b} m²`);
 }
 assert.ok(separacion(G.geometriaCebras(real.pegables, () => true, tReal), tReal.cota, -G.BORDILLO) < 2e-3);
});

test('Malasaña: los bordillos llenan justo el hueco entre la calzada y la acera', () => {
 const p = G.geometriaBordillos(real.aceras, tReal).getAttribute('position').array;
 for (let k = 0; k < p.length; k += 3) { const d = p[k + 1] - tReal.cota(p[k], p[k + 2]); assert.ok(Math.abs(d) < 2e-3 || Math.abs(d + G.BORDILLO) < 2e-3, `${d}`); }
});

test('Malasaña: ninguna pared deja ver un hueco por debajo, y ningún suelo tapa la base de las plantas', () => {
 for (const e of real.edificios) {
  const base = tReal.base(e);
  for (let i = 0; i + 1 < e.planta.length; i++) {
   const a = e.planta[i], b = e.planta[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
   if (!l) continue;
   const baja = hundido(tReal, a, b);
   for (let k = 0; k <= 8; k++) {
    const s = k / 8, h = tReal.cota(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s);
    if (!(tReal.cota(...a) * (1 - s) + tReal.cota(...b) * s - baja <= h - 0.09)) assert.fail(`hueco en ${e.id}`);
    if (!(h <= base + 1e-6)) assert.fail(`suelo por encima de la base en ${e.id}`);
   }
  }
 }
});

test('las partes de un edificio que están a menos de una planta comparten base; las demás bajan plantas enteras', () => {
 const es = [edificio('catastro:A_part1', caja4(100, 0, 110, 10)), edificio('catastro:A_part2', caja4(90, 0, 100, 10)), edificio('catastro:A_part3', caja4(30, 0, 40, 10)), edificio('catastro:B_part1', caja4(90, 0, 100, 10))];
 const t = crearTerreno(CUESTA, es), [a1, a2, a3, b1] = es.map(e => t.base(e));
 cerca(a1, 11); cerca(a2, 11); cerca(b1, 10);
 cerca(a3, 11 - 2 * 3.2); // pisa hasta 4 m: a 7 m del más alto caben dos plantas
});

test('fachadas en cuesta: la puerta a la altura de la acera y otra fila de ventanas en el lado bajo', () => {
 const e = edificio('catastro:A_part1', caja4(0, 5, 60, 20)), t = crearTerreno(CUESTA, [e]), base = t.base(e);
 // Con la casa fijada (comercio abajo y balcones arriba): el dibujo de cada parcela sale de su semilla.
 const [f0] = fachadasACalle([e], ZONA_PRUEBA.calles, t), f = { ...f0, casa: { ...f0.casa, vano: 3.2, hueco: 'balcon' as const, comercial: true } }, s = trazosFachada(f);
 let filas = 0, bajos = 0;
 for (let k = 0; k < s.length; k += 6) {
  if (s[k + 1] !== s[k + 4]) continue; // solo los horizontales
  const y = s[k + 1], suelo = t.cota((s[k] + s[k + 3]) / 2, 5);
  assert.ok(y > suelo - 0.02 && y < base + e.altura, `trazo a ${y} con el suelo a ${suelo}`);
  if (y < suelo + 0.4) bajos++;
  // La losa del balcón está a 0,08 m del suelo de su planta: aquí, de una planta por debajo de la base.
  const planta = (y - 0.08 - base) / 3.2;
  if (Math.abs(planta - Math.round(planta)) < 1e-9 && planta < 0.5) { filas++; assert.ok(y >= suelo + 2.8, 'ventana encima de la puerta'); }
 }
 assert.ok(bajos >= 19, `${bajos} puertas y escaparates`);
 assert.ok(filas > 0, 'falta la fila de ventanas del lado bajo');
});

test('un póster se guarda respecto a la acera y vuelve al punto tocado', () => {
 const e = edificio('catastro:A_part1', caja4(50, 50, 60, 60));
 const z: Zona = { ...ZONA_PRUEBA, edificios: [e], relieve: CUESTA }, m = crearMundo(z), h = m.terreno.cota(55, 50);
 const r = sitioTocado(m, [55, 48], [55, h + 1.5, 50], [0, -1]);
 assert.ok(r && typeof r === 'object');
 cerca(r.y, 1.5);
 cerca(enMundo(r.tramo, r.s, r.y, 0).centro[1], h + 1.5);
});

test('correr y saltar cuesta abajo: los pies no se separan ni se hunden', () => {
 const m = crearMundo({ ...ZONA_PRUEBA, edificios: [], aceras: [], relieve: CUESTA });
 let j = crearJugador(m, [150, 100], -Math.PI / 2);
 for (let k = 0; k < 240; k++) {
  j = pasoJugador(m, j, { dir: [-1, 0], corre: true, saltar: k === 120 }, 1 / 60);
  const h = alturaSuelo(m, j.p);
  if (j.estado === 'aire') assert.ok(j.y >= h - 1e-9); else cerca(j.y, h, 1e-9);
 }
 assert.ok(j.p[0] < 135 && j.estado === 'suelo');
});

test('Malasaña: al andar, el suelo no da saltos', () => {
 let n = 0;
 for (let k = 0; k < 3000; k++) {
  const p: Punto = [((k * 97.3) % 1000) - 500, ((k * 61.7) % 900) - 450];
  if (!dentro(p, real.limite)) continue;
  assert.ok(Math.abs(alturaSuelo(mReal, p) - alturaSuelo(mReal, [p[0] + 0.02, p[1]])) < 0.05);
  assert.equal(sobreCalzada(mReal, p), !real.aceras.some(a => dentroDePoligono(p, a)));
  n++;
 }
 assert.ok(n > 500);
});

test('Malasaña: la cámara de detrás nunca queda bajo el suelo', () => {
 let n = 0;
 for (let k = 0; n < 150; k++) {
  const c = real.cruces[k % real.cruces.length].p, a = k * 2.4, p = puntoDeAcera(mReal, [c[0] + Math.cos(a) * (k % 60), c[1] + Math.sin(a) * (k % 60)]);
  if (!p) continue;
  n++;
  for (let g = 0; g < 12; g++) for (const cabeceo of [-1.05, 0, 0.4, 1.05]) {
   const { posicion: [x, y, z] } = camaraDetras(mReal, [p[0], alturaSuelo(mReal, p), p[1]], (g / 12) * 2 * Math.PI, cabeceo, DETRAS);
   assert.ok(y > alturaSuelo(mReal, [x, z]) + 0.04, `${p} ${g} ${cabeceo}: ${y}`);
  }
 }
});
