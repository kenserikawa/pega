// Qué enseña la vista aérea de cada trozo y qué marcas se adelgazan al alejarse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { DISTANCIA_MINIMA } from '../calle/aire.ts';
import { FACHADA_LEJOS } from '../calle/aristas.ts';
import { type Caja, crearGrafico } from '../calle/grafico.ts';
import { contornoMaqueta } from '../calle/maqueta.ts';
import { conDetalle, distanciaATrozo, FACHADAS_AIRE, geometriaMarcas, Marcas, OBJETOS_AIRE, rangos, separacionMarcas } from '../calle/marcas.ts';
import { dentro } from '../../datos/lib/plano.ts';
import { zonaReal } from './zonaReal.ts';

const zona = zonaReal(), CAJA: Caja = [[0, 0], [200, 200]];
const separados = (p: Punto[], s: number) => p.every((a, i) => p.every((b, j) => i >= j || Math.hypot(a[0] - b[0], a[1] - b[1]) >= s - 1e-3));

test('distanciaATrozo: en línea recta de la cámara al punto más cercano del suelo del trozo', () => {
 assert.equal(distanciaATrozo([100, 120, 100], CAJA, 20), 100, 'encima');
 assert.equal(distanciaATrozo([230, 40, 100], CAJA, 0), 50, 'a un lado');
 assert.equal(distanciaATrozo([230, -5, 100], CAJA, 0), 30, 'por debajo del suelo no resta');
});

test('conDetalle: entre los dos umbrales se queda como estaba, para que no parpadee', () => {
 for (const u of [OBJETOS_AIRE, FACHADAS_AIRE]) {
  assert.ok(u.sale > u.entra);
  const medio = (u.entra + u.sale) / 2;
  assert.equal(conDetalle(false, medio, u), false);
  assert.equal(conDetalle(true, medio, u), true);
  assert.equal(conDetalle(false, u.entra, u), true);
  assert.equal(conDetalle(true, u.sale + 1, u), false);
  // Temblando alrededor de un umbral solo cambia una vez.
  let ver = false, cambios = 0;
  for (let i = 0; i < 50; i++) { const ahora = conDetalle(ver, u.entra + (i % 2 ? 5 : -5), u); if (ahora !== ver) cambios++; ver = ahora; }
  assert.equal(cambios, 1);
 }
});

test('acercado del todo, lo que se mira va siempre con sus objetos y sus fachadas', () => {
 assert.ok(OBJETOS_AIRE.entra > DISTANCIA_MINIMA && FACHADAS_AIRE.entra > DISTANCIA_MINIMA);
});

test('una fachada deja de dibujarse cuando ya se ha desvanecido', () => {
 assert.ok(FACHADAS_AIRE.sale >= FACHADA_LEJOS.hasta);
});

test('separacionMarcas: a 150 m no se quita ninguna; al alejarse, cada vez más separadas y con tope', () => {
 assert.equal(separacionMarcas(DISTANCIA_MINIMA), 0);
 let antes = 0;
 for (let d = 150; d < 2500; d += 50) { const s = separacionMarcas(d); assert.ok(s >= antes); antes = s; }
 assert.ok(antes >= 8 && antes <= 20, `${antes} px`);
});

test('rangos: los que salen a una separación dada distan entre sí al menos eso, y no queda un hueco sin marca', () => {
 const p = zona.pegables.map(o => o.p), pesos = zona.pegables.map(o => (o.tipo === 'semaforo' ? 2 : 1)), r = rangos(p, pesos);
 assert.equal(r.length, p.length);
 for (const s of [5, 15, 40]) {
  const salen = p.filter((_, i) => r[i] >= s);
  assert.ok(separados(salen, s), `a ${s} m`);
  // El peso puede retrasar a una farola frente a un semáforo: como mucho, al doble de distancia.
  assert.ok(p.every(a => salen.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) <= 2 * s + 1e-3)), `huecos a ${s} m`);
 }
});

test('rangos: al alejarse solo desaparecen (los de una separación mayor están entre los de una menor) y es siempre igual', () => {
 const p: Punto[] = [[0, 0], [10, 0], [11, 0], [30, 0], [30, 0]], r = rangos(p);
 assert.deepEqual([...r], [...rangos(p)]);
 assert.equal(r[0], Infinity, 'el primero sale siempre');
 assert.equal(r.filter(x => x === 0).length, 1, 'de dos en el mismo sitio, uno solo sin separación');
 assert.equal(rangos([]).length, 0);
});

test('geometriaMarcas: una marca por objeto, en su sitio, sobre el suelo y con su trozo', () => {
 const g = crearGrafico(zona), geo = geometriaMarcas(g.objetos, g.terreno), pos = geo.getAttribute('position'), datos = geo.getAttribute('datos');
 assert.equal(pos.count, zona.pegables.length);
 let i = 0;
 g.objetos.forEach((t, k) => {
  for (const o of t.pegables) {
   assert.ok(Math.abs(pos.getX(i) - o.p[0]) < 1e-3 && Math.abs(pos.getZ(i) - o.p[1]) < 1e-3);
   assert.equal(pos.getY(i), Math.fround(g.terreno.cota(...o.p)));
   assert.equal(datos.getX(i), ['farola', 'senal', 'semaforo'].indexOf(o.tipo));
   assert.equal(datos.getZ(i), k);
   i++;
  }
 });
});

test('ningún objeto queda fuera del corte de la maqueta', () => {
 const c = contornoMaqueta(zona);
 assert.deepEqual(zona.pegables.filter(o => !dentro(o.p, c)).map(o => o.id), []);
});

test('Marcas: el trozo que enseña sus objetos apaga sus marcas, y a ras de calle no hay ninguna', () => {
 const g = crearGrafico(zona), m = new Marcas(g.objetos, g.terreno), u = m.puntos.material.uniforms;
 assert.equal(m.puntos.visible, false, 'hasta que se coloca');
 m.poner(g.objetos.map((_, i) => i === 3), 1000, 1, 844, 2);
 assert.ok(m.puntos.visible);
 assert.deepEqual([...u.cerca.value].flatMap((x, i) => (x ? [i] : [])), [3]);
 m.poner(g.objetos.map(() => false), 0, 0, 844, 2);
 assert.equal(m.puntos.visible, false);
});
