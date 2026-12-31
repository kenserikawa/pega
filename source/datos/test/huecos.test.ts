// La regla de la calle: de donde puedes acabar, puedes volver. El detector, sobre barrios de juguete y sobre Malasaña entera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CALLE, escribir, montar } from '../huecos.ts';
import { expandirZona } from '../lib/compacto.ts';
import { alcanzables, conVuelta, contornos, escalerasDeMano, rejillaDe, type Tejados } from '../lib/huecos.ts';
import { montarHuecos } from '../lib/montarHuecos.ts';
import { recintoDe } from '../lib/recintos.ts';
import type { Edificio, Punto, Zona } from '../lib/tipos.ts';
import { esTapa, huecoDeTapa, plantaDe, tapar, tapasDe } from '../../src/calle/huecos.ts';
import { HUECOS, MANOS } from '../../src/calle/huecosMalasana.ts';
import { crearMundo, edificioBajo, libre } from '../../src/calle/mundo.ts';
import { RECINTOS } from '../../src/calle/recintosMalasana.ts';

const caja = (id: string, x0: number, z0: number, x1: number, z1: number, plantas: number): Edificio =>
 ({ id, planta: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], plantas, altura: plantas * 3.2 });
const zona = (edificios: Edificio[]): Zona => ({
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0], limite: [[0, 0], [120, 0], [120, 120], [0, 120], [0, 0]], edificios,
 calles: [{ id: 'c', nombre: 'Prueba', eje: [[-50, 40], [170, 40]], ancho: 6, sentido: 'doble', peatonal: false }], pegables: [], cruces: [], fuentes: [], peatonales: [], aceras: [],
});
const FUERA: Punto = [20, 40];
/** Una manzana de 14 × 14 m con cuatro casas alrededor de un patio (o de lo que haya en medio) de 4 × 4 m. */
const manzana = (n: number, s: number, o: number, e: number): Edificio[] => [caja('norte', 50, 50, 64, 55, n), caja('sur', 50, 59, 64, 64, s), caja('oeste', 50, 55, 55, 59, o), caja('este', 59, 55, 64, 59, e)];

test('rejilla: lo que no se alcanza desde la calle es un hueco, y los números van de mayor a menor', () => {
 const m = crearMundo(zona([...manzana(4, 3, 5, 2), caja('a', 80, 50, 90, 52, 3), caja('b', 80, 58, 90, 60, 3), caja('c', 80, 52, 82, 58, 3), caja('d', 88, 52, 90, 58, 3)]));
 const r = rejillaDe(p => libre(m, p, false), [[-26, -26], [146, 146]], FUERA);
 // El patio de 4 × 4 deja 3,2 × 3,2 m al cuerpo: 7 × 7 casillas. El otro, de 6 × 6: 11 × 11.
 assert.deepEqual(r.huecos.map(l => l.length), [121, 49]);
 assert.equal(r.grupo[r.huecos[0][0]], 1);
 assert.equal(r.grupo[r.huecos[1][0]], 2);
});

test('rejilla: un paso de menos de 0,8 m cuenta como cerrado; con sitio para el cuerpo, el patio es calle', () => {
 const con = (hueco: number) => { const m = crearMundo(zona([caja('norte', 50, 50, 64, 55, 4), caja('sur', 50, 59, 64, 64, 3), caja('oeste', 50, 55, 55, 59, 5), caja('este', 59, 55 + hueco, 64, 59, 2)])); return rejillaDe(p => libre(m, p, false), [[-26, -26], [146, 146]], FUERA).huecos.length; };
 assert.equal(con(0.7), 1);
 assert.equal(con(1.5), 0);
});

test('contornos: el suelo del patio llega hasta las cuatro fachadas, y un paso estrecho queda taponado', () => {
 const z = zona(manzana(4, 3, 5, 2)), m = crearMundo(z), r = rejillaDe(p => libre(m, p, false), [[-26, -26], [146, 146]], FUERA);
 assert.deepEqual(contornos(z, r, 25).map(x => x.anillos.map(a => [...a].sort((p, q) => p[0] - q[0] || p[1] - q[1]))), [[[[55, 55], [55, 55], [55, 59], [59, 55], [59, 59]]]]);
 const abierta = zona([caja('norte', 50, 50, 64, 55, 4), caja('sur', 50, 59, 64, 64, 3), caja('oeste', 50, 55, 55, 59, 5), caja('este', 59, 55.6, 64, 59, 2)]), ma = crearMundo(abierta);
 const [{ anillos }] = contornos(abierta, rejillaDe(p => libre(ma, p, false), [[-26, -26], [146, 146]], FUERA), 25);
 const xs = anillos.flat().map(p => p[0]);
 assert.ok(Math.max(...xs) > 59 && Math.max(...xs) <= 60.1, `la tapa se mete un metro, como mucho, en el paso: ${Math.max(...xs)}`);
});

test('un patio de 4 × 4 m se tapa a la altura del tejado más bajo del que se vuelve, y el detector deja de verlo', () => {
 const z = zona(manzana(4, 3, 5, 2)), x = montarHuecos(z, { calle: FUERA, escaleras: [], aleros: [] });
 assert.equal(x.informe.antes.huecos, 1);
 assert.equal(x.huecos.length, 1);
 assert.deepEqual(x.huecos[0].c, [57, 57]);
 assert.equal(x.huecos[0].m2, 12);
 // La casa del este, de dos plantas: 6,4 m.
 assert.equal(x.huecos[0].tapas.length, 1);
 assert.equal(x.huecos[0].tapas[0][0], 640);
 assert.deepEqual(x.informe.quedan, { huecos: 0, m2: 0, tejados: [], sinSitio: [] });
 const [tapa] = tapasDe(x.huecos);
 assert.ok(esTapa(tapa.id) && !esTapa('catastro:0049801VK4704G_part1'));
 assert.equal(huecoDeTapa(tapa.id), '57,57');
 assert.equal(tapa.altura, 6.4);
 assert.equal(tapa.plantas, 2);
 // El barrio tapado es otra zona: la de siempre sigue viendo el patio (datos/recintos.ts la usa sin tapar).
 const tapada = tapar(z, x.huecos), m = crearMundo(tapada);
 assert.equal(tapar(z, x.huecos), tapada);
 assert.equal(z.edificios.length, 4);
 assert.equal(libre(crearMundo(z), [57, 57], false), true);
 assert.equal(libre(m, [57, 57], false), false);
 assert.equal(edificioBajo(m, [57, 57], 6.4), tapada.edificios[4]);
 assert.equal(libre(m, [57, 57], true, 6.4), true);
});

test('si de ninguno de los que lo rodean se vuelve, el patio se tapa a la altura del más bajo; con la excepción «dejar», se queda abierto', () => {
 // Sin calle alrededor no hay por dónde bajar: otra manzana pegada por fuera lo impide.
 const z = zona([...manzana(4, 3, 5, 6), caja('n2', 46, 46, 68, 50, 9), caja('s2', 46, 64, 68, 68, 9), caja('o2', 46, 50, 50, 64, 9), caja('e2', 64, 50, 68, 64, 9)]);
 const x = montarHuecos(z, { calle: FUERA, escaleras: [], aleros: [] });
 assert.equal(x.huecos[0].tapas[0][0], 960);
 assert.equal(x.informe.sinVecinoConVuelta, 1);
 const y = montarHuecos(z, { calle: FUERA, escaleras: [], aleros: [], excepciones: { '57,57': 'dejar' } });
 assert.equal(y.huecos[0].deja, true);
 assert.equal(y.informe.dejados, 1);
 assert.equal(y.zona.edificios.length, 8);
 assert.deepEqual(y.informe.quedan, { huecos: 0, m2: 0, tejados: [], sinSitio: [] });
});

test('un tejado bajo rodeado de altos, al que se llega desde una escalera, recibe una de mano y deja de estar sin vuelta', () => {
 // En medio, una casa de una planta; alrededor, de tres: se cae a ella (6,4 m) y no se trepa de vuelta (2 m como mucho).
 const z = zona([...manzana(3, 3, 3, 3), caja('medio', 55, 55, 59, 59, 1)]), escaleras = [{ edificio: 'norte' }];
 const x = montarHuecos(z, { calle: FUERA, escaleras, aleros: [] });
 assert.equal(x.informe.antes.huecos, 0);
 assert.equal(x.informe.antes.alcanzables, 5);
 assert.equal(x.informe.antes.sinVuelta, 1);
 assert.equal(x.manos.length, 1);
 assert.deepEqual(x.informe.quedan, { huecos: 0, m2: 0, tejados: [], sinSitio: [] });
 // Se apoya en una de las cuatro casas, en el lado que da a la del medio y sin salirse de ella.
 const [mano] = x.manos, alta = z.edificios.find(e => e.id === mano.edificio)!, a = alta.planta[mano.tramo], b = alta.planta[mano.tramo + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
 const p: Punto = [a[0] + ((b[0] - a[0]) * mano.s) / l, a[1] + ((b[1] - a[1]) * mano.s) / l];
 assert.ok(p[0] >= 55 && p[0] <= 59 && p[1] >= 55 && p[1] <= 59, String(p));
 // Sin escalera por la que subir, nadie llega: no hace falta nada. Y con la excepción «dejar», tampoco se le pone.
 assert.equal(montarHuecos(z, { calle: FUERA, escaleras: [], aleros: [] }).manos.length, 0);
 const dejado = montarHuecos(z, { calle: FUERA, escaleras, aleros: [], excepciones: { medio: 'dejar' } });
 assert.equal(dejado.manos.length, 0);
 assert.deepEqual(dejado.informe.quedan.tejados, []);
});

test('la excepción «salida» abre un tejado al que hoy no se llega: el generador le busca vuelta', () => {
 // La del medio, de una planta entre casas de cinco: caer a ella mata (12,8 m), así que hoy nadie llega y no hay nada que arreglar.
 const z = zona([...manzana(5, 5, 5, 5), caja('medio', 55, 55, 59, 59, 1)]), escaleras = [{ edificio: 'norte' }];
 const hoy = montarHuecos(z, { calle: FUERA, escaleras, aleros: [] });
 assert.deepEqual([hoy.manos.length, hoy.sinVuelta.length], [0, 0]);
 // Si se abre (un puente, una madera, una escalera nueva), tiene que poder volverse: una de mano a una de las de al lado.
 const abierto = montarHuecos(z, { calle: FUERA, escaleras, aleros: [], excepciones: { medio: 'salida' } });
 assert.deepEqual(abierto.sinVuelta, [{ id: 'medio', alto: 3.2 }]);
 assert.equal(abierto.manos.length, 1);
 assert.deepEqual(abierto.informe.quedan.tejados, []);
 assert.deepEqual(abierto.excepciones, { medio: 'salida' });
});

test('grafo de tejados: se trepan 2 m, no se cae lo que mata, y con cada escalera de mano se vuelve a mirar', () => {
 // 0 baja a la calle. 1, pegado, 1,5 m más bajo: trepa. 2, pegado a 1 y 5 m más bajo: encerrado. 3, pegado a 2 y 1 m más bajo: sale con él.
 const t: Tejados = { e: Array.from({ length: 4 }, (_, n) => ({ id: `t${n}` }) as Edificio), alto: [20, 18.5, 13.5, 12.5], junto: [new Set([1]), new Set([0, 2]), new Set([1, 3]), new Set([2])], baja: [true, false, false, false], patio: [new Set(), new Set(), new Set(), new Set()] };
 const reglas = { sube: 2, mata: 9.6 };
 assert.deepEqual([...conVuelta(t, reglas, [])], [1, 1, 0, 0]);
 assert.deepEqual([...alcanzables(t, reglas, [0])], [1, 1, 1, 1]);
 assert.deepEqual(escalerasDeMano(t, reglas, [0], []), { manos: [{ de: 2, a: 1, sube: 5 }], sinArreglo: [] });
 // Con 12 m de caída, a 2 y a 3 no se llega vivo: no hay nada que arreglar.
 assert.deepEqual(escalerasDeMano({ ...t, alto: [20, 18.5, 6.5, 5.5] }, reglas, [0], []), { manos: [], sinArreglo: [] });
});

// ---------- Malasaña ----------

const real = expandirZona(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana.json', import.meta.url), 'utf8')));
const excepciones = JSON.parse(readFileSync(new URL('../huecos.json', import.meta.url), 'utf8'));
let montado: ReturnType<typeof montar> | null = null;
const malasana = () => (montado ??= montar(real, excepciones));

test('Malasaña: el módulo generado coincide con lo que calcula el generador (si falla: npm run datos:huecos)', () => {
 assert.equal(readFileSync(new URL('../../src/calle/huecosMalasana.ts', import.meta.url), 'utf8'), escribir(malasana()));
});

test('Malasaña: después de los arreglos el detector no encuentra nada, ni huecos ni tejados sin vuelta', () => {
 const { informe } = malasana();
 assert.deepEqual(informe.quedan, { huecos: 0, m2: 0, tejados: [], sinSitio: [] });
 assert.ok(informe.antes.huecos > 1000, String(informe.antes.huecos));
 assert.equal(informe.tapados + informe.dejados, informe.antes.huecos);
});

test('Malasaña: cada tapa es un anillo cerrado en decímetros, fuera de la calle y de los recintos vallados (se sale trepando: no son huecos)', () => {
 const m = crearMundo(real);
 assert.equal(libre(m, CALLE, false), true);
 for (const h of HUECOS) {
  assert.equal(libre(m, h.c, false), true, `en ${h.c} se cabe`);
  assert.equal(recintoDe(RECINTOS, h.c), null, String(h.c));
  for (const t of h.tapas) { const p = plantaDe(t); assert.ok(p.length >= 4 && p[0] === p[p.length - 1] && t.every(Number.isInteger), String(h.c)); }
 }
 const tapada = crearMundo(tapar(real, HUECOS));
 for (const h of HUECOS) if (!h.deja) assert.equal(libre(tapada, h.c, false), false, `${h.c} sigue abierto`);
 assert.equal(libre(tapada, CALLE, false), true);
 assert.ok(Array.isArray(MANOS));
});
