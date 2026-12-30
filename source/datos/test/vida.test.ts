// La vida de la calle: árboles y mobiliario de OpenStreetMap, llevados al plano del barrio sin estorbar el paso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import proj4 from 'proj4';
import { dentro } from '../lib/plano.ts';
import type { Pegable, Punto, Utm, Zona } from '../lib/tipos.ts';
import { compactarVida, type DatosVida, expandirVida, gradosARumbo, MUEBLES, TOLDO, vidaVacia } from '../lib/vida.ts';
import { type ElementoOsm, distanciaACoche, HUELLAS, montarVida, REGLAS, toldosSeTocan, validarVida } from '../lib/montarVida.ts';
import { casaDe, vanosDe } from '../../src/calle/casas.ts';
import { crearMundo } from '../../src/calle/mundo.ts';
import { crearRed } from '../../src/calle/red.ts';
import { crearCarriles } from '../../src/calle/trafico.ts';
import { fachadasACalle } from '../../src/calle/trazos.ts';
import { caja4, edificio, farola } from '../../src/test/zonaPrueba.ts';
import { zonaReal } from '../../src/test/zonaReal.ts';

const PUBLICADO = new URL('../../../assets/zonas/malasana-vida.json', import.meta.url);
const UTM30 = '+proj=utm +zone=30 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs';
const ORIGEN: Utm = [440000, 4475000];
/**
 * Una calle de 8 m a lo largo de z = 0 con acera a los dos lados, una casa de 10 × 10 m a 6 m del bordillo (x de 50 a 60, z de 10 a 20),
 * una calle peatonal a lo largo de x = 100, una farola y un patio cerrado por cuatro edificios (x de 124 a 156, z de 104 a 136).
 */
const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: ORIGEN, limite: caja4(0, -40, 200, 200),
 edificios: [edificio('casa', caja4(50, 10, 60, 20)),
  edificio('patio_n', caja4(120, 100, 160, 104)), edificio('patio_s', caja4(120, 136, 160, 140)), edificio('patio_o', caja4(120, 104, 124, 136)), edificio('patio_e', caja4(156, 104, 160, 136))],
 calles: [{ id: 'c', nombre: 'Prueba', eje: [[-50, 0], [250, 0]], ancho: 8, sentido: 'doble', peatonal: false },
  { id: 'p', nombre: 'Peatonal', eje: [[100, 4], [100, 90]], ancho: 6, sentido: 'doble', peatonal: true }],
 pegables: [farola([150, 8])], cruces: [], fuentes: [], peatonales: [],
 aceras: [[[[-90, 4], [290, 4], [290, 290], [-90, 290]]], [[[-90, -90], [290, -90], [290, -4], [-90, -4]]]],
};
let serie = 0;
const nodo = (x: number, z: number, tags: Record<string, string>): ElementoOsm => {
 const [lon, lat] = proj4(UTM30, 'EPSG:4326', [ORIGEN[0] + x, ORIGEN[1] - z]);
 return { type: 'node', id: ++serie, lat, lon, tags };
};
const arbol = (x: number, z: number) => nodo(x, z, { natural: 'tree' });
const montar = (...elements: ElementoOsm[]) => montarVida({ elements }, ZONA);
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('compactarVida y expandirVida: ida y vuelta sin perder nada', () => {
 const v: DatosVida = { ...vidaVacia(), arboles: [[12.3, -4.5], [12.3, 80], [300.1, 0]], tallas: [0, 2, 1], papeleras: [[1, 2]], metros: [[7, 7]], buses: [[0, 0]], fuentes: [[-3.2, 9.9]],
  bancos: [{ p: [10, 20], rumbo: gradosARumbo(0) }, { p: [10.5, 20.1], rumbo: gradosARumbo(271) }], bicis: [{ p: [5, 5], rumbo: gradosARumbo(180) }],
  locales: [{ p: [40, 10.1], rumbo: gradosARumbo(90), tipo: 'bar', terraza: true, ancho: 2.4 }, { p: [44.2, 10.1], rumbo: gradosARumbo(359), tipo: 'peluqueria', terraza: false, ancho: 1.8 }],
  mesas: [{ p: [40, 11], rumbo: gradosARumbo(45) }], motos: [{ p: [1, 1], rumbo: 0 }, { p: [1.9, 1], rumbo: 0 }], contenedores: [{ p: [2, 2], rumbo: gradosARumbo(90) }],
  buzones: [{ p: [3, 3], rumbo: 0 }], kioscos: [{ p: [4, 4], rumbo: gradosARumbo(12) }], marquesinas: [{ p: [5, 5], rumbo: gradosARumbo(200) }],
  coches: [{ p: [6, 6], rumbo: gradosARumbo(90), hondo: true }, { p: [12, 6], rumbo: gradosARumbo(270), hondo: false }] };
 const c = compactarVida(v);
 assert.deepEqual(expandirVida(JSON.parse(JSON.stringify(c))), v);
 for (const fila of Object.values(c)) if (Array.isArray(fila)) assert.ok(fila.every(Number.isInteger), 'solo enteros: decímetros y grados');
 assert.deepEqual(c.arboles, [123, -45, 0, 845, 2878, -800], 'cada punto, como diferencia con el anterior');
 assert.deepEqual(c.tallas, [0, 2, 1], 'la talla de cada árbol, en su orden');
 assert.deepEqual(c.locales, [400, 101, 90, 0 + 16 + 32 * 24, 42, 0, 359, 8 + 32 * 18], 'el tipo, más 16 con terraza, más 32 por cada decímetro de toldo');
 assert.deepEqual(expandirVida(compactarVida(vidaVacia())), vidaVacia());
});

test('expandirVida: lo que no es un fichero de vida no pasa', () => {
 const bueno = compactarVida({ ...vidaVacia(), arboles: [[1, 2]], tallas: [1], bancos: [{ p: [1, 2], rumbo: 0 }] });
 assert.throws(() => expandirVida(null));
 assert.throws(() => expandirVida({}));
 assert.throws(() => expandirVida('[]'));
 assert.throws(() => expandirVida({ ...bueno, version: 2 }));
 assert.throws(() => expandirVida({ ...bueno, arboles: [1] }), 'un número de menos');
 assert.throws(() => expandirVida({ ...bueno, bancos: [1, 2] }), 'un banco sin rumbo');
 assert.throws(() => expandirVida({ ...bueno, arboles: [1, 2.5] }));
 assert.throws(() => expandirVida({ ...bueno, arboles: 'no' }));
 assert.throws(() => expandirVida({ ...bueno, locales: [0, 0, 0, 15 + 32 * 24] }), 'un tipo de local que no existe');
 assert.throws(() => expandirVida({ ...bueno, locales: [0, 0, 0, 0] }), 'un toldo sin ancho');
 assert.throws(() => expandirVida({ ...bueno, locales: [0, 0, 0, 32 * 60] }), 'un toldo de seis metros');
 assert.deepEqual(expandirVida({ ...bueno, locales: [0, 0, 0, 2 + 32 * 20] }).locales, [{ p: [0, 0], rumbo: 0, tipo: 'restaurante', terraza: false, ancho: 2 }]);
 const { mesas: _, ...sinMesas } = bueno;
 assert.throws(() => expandirVida(sinMesas));
 assert.throws(() => expandirVida({ ...bueno, tallas: [] }), 'un árbol sin talla');
 assert.throws(() => expandirVida({ ...bueno, tallas: [1, 1] }), 'una talla de más');
 assert.throws(() => expandirVida({ ...bueno, tallas: [3] }), 'una talla que no existe');
 assert.throws(() => expandirVida({ ...bueno, tallas: [0.5] }));
 const { tallas: __, ...sinTallas } = bueno;
 assert.throws(() => expandirVida(sinTallas));
});

test('un árbol en la acera se queda donde está, en decímetros', () => {
 const { vida, quitados } = montar(arbol(30, 8), arbol(70.04, 7.96));
 assert.deepEqual(vida.arboles, [[30, 8], [70, 8]]);
 assert.equal(quitados.arboles, 0);
});

test('cada árbol lleva su talla según el sitio que tiene hasta la fachada: la copa no se mete en los balcones', () => {
 // La casa empieza en z = 10: a metro y medio, pequeño; a 2,8 m, mediano; sin paredes cerca, grande.
 const { vida } = montar(arbol(55, 8.5), arbol(30, 8), arbol(55, 7.2));
 assert.deepEqual(vida.arboles, [[30, 8], [55, 7.2], [55, 8.5]]);
 assert.deepEqual(vida.tallas, [2, 1, 0]);
 assert.deepEqual(REGLAS.tallas, [2, 3.5]);
 assert.deepEqual(montar(arbol(55, 8.1), arbol(55, 6.4)).vida.tallas, [2, 0], 'justo a 3,6 m y a 1,9 m');
});

test('dentro de un edificio o en un patio cerrado: se quita; lo de fuera del barrio se cuenta aparte', () => {
 const { vida, quitados, fuera } = montar(arbol(-20, 8), arbol(55, 15), arbol(140, 120), arbol(30, 8), nodo(-30, 8, { amenity: 'bench' }));
 assert.deepEqual(vida.arboles, [[30, 8]]);
 assert.equal(quitados.arboles, 2);
 assert.equal(fuera.arboles, 1);
 assert.equal(fuera.bancos, 1);
 assert.equal(quitados.bancos, 0);
});

test('en la calzada: a la acera si está a metro y medio; si no, se quita', () => {
 const { vida, quitados } = montar(arbol(30, 3), arbol(80, 1));
 assert.equal(vida.arboles.length, 1);
 assert.equal(quitados.arboles, 1);
 const [p] = vida.arboles;
 assert.ok(p[1] >= 4 && lejos(p, [30, 3]) <= REGLAS.aLaAcera + 0.05, `${p}`);
});

test('nada queda a menos de un metro de una pared: se aparta o se quita', () => {
 const { vida, quitados } = montar(arbol(55, 9.5), arbol(55, 20.3));
 assert.equal(vida.arboles.length + quitados.arboles, 2);
 for (const p of vida.arboles) assert.ok(p[1] <= 9 + 1e-9 || p[1] >= 21 - 1e-9, `${p} a menos de 1 m de la casa`);
 assert.ok(vida.arboles.length >= 1, 'hay sitio de sobra para apartarlo');
});

test('nada queda a menos de metro y medio del eje de una calle peatonal, por donde pasa el coche patrulla', () => {
 const { vida } = montar(arbol(101, 60), arbol(100, 30), arbol(96, 60));
 for (const p of vida.arboles) assert.ok(Math.abs(p[0] - 100) >= REGLAS.ejePeatonal - 1e-9, `${p}`);
 assert.ok(vida.arboles.some(p => lejos(p, [96, 60]) < 1e-9), 'a 4 m del eje no molesta');
});

test('dos árboles en el mismo sitio dejan uno, y junto a una farola no se pone nada', () => {
 const { vida, quitados } = montar(arbol(140, 8), arbol(140, 8), arbol(140.2, 8.1), arbol(150.3, 8));
 assert.deepEqual(vida.arboles.filter(p => lejos(p, [140, 8]) < 1), [[140, 8]]);
 for (const p of vida.arboles) assert.ok(lejos(p, [150, 8]) >= REGLAS.poste - 1e-9, `${p} pegado a la farola`);
 assert.ok(quitados.arboles >= 2);
});

test('cada cosa va a su lista: bancos, papeleras, bocas de metro, paradas, aparcabicis y fuentes', () => {
 const { vida } = montar(nodo(20, 8, { amenity: 'bench' }), nodo(25, 8, { amenity: 'waste_basket' }), nodo(30, 8, { railway: 'subway_entrance' }),
  nodo(35, 5, { highway: 'bus_stop' }), nodo(40, 8, { amenity: 'bicycle_parking' }), nodo(45, 8, { amenity: 'bicycle_rental' }), nodo(65, 8, { amenity: 'drinking_water' }),
  nodo(70, 8, { amenity: 'fountain' }), nodo(75, 8, { amenity: 'post_box' }), { type: 'way', id: 9, center: nodo(85, 8, {}), tags: { amenity: 'bench' } } as ElementoOsm);
 assert.deepEqual(vida.bancos.map(b => b.p), [[20, 8], [85, 8]]);
 assert.deepEqual(vida.papeleras, [[25, 8]]);
 assert.deepEqual(vida.metros, [[30, 8]]);
 assert.deepEqual(vida.buses, [[35, 5]]);
 assert.deepEqual(vida.bicis.map(b => b.p), [[40, 8], [45, 8]]);
 assert.deepEqual(vida.fuentes, [[65, 8], [70, 8]]);
 assert.equal(vida.arboles.length + vida.locales.length + vida.mesas.length, 0);
});

test('un banco mira hacia donde dice su etiqueta y, si no la tiene, a la calle más cercana', () => {
 const { vida } = montar(nodo(20, 8, { amenity: 'bench', direction: '90' }), nodo(30, 8, { amenity: 'bench' }), nodo(40, -8, { amenity: 'bench' }), nodo(70, 8, { amenity: 'bench', direction: 'N' }));
 assert.deepEqual(vida.bancos.map(b => Math.round((b.rumbo * 180) / Math.PI)), [90, 180, 0, 180]);
 assert.equal(vida.bancos[0].rumbo, gradosARumbo(90), 'al este');
});

test('el orden no depende de cómo venga el fichero de OSM', () => {
 const e = [arbol(90, 8), arbol(30, 8), arbol(30, 6), nodo(20, 8, { amenity: 'bench' }), arbol(10, 30), nodo(15, 8, { amenity: 'bench' })];
 const a = montarVida({ elements: e }, ZONA).vida, b = montarVida({ elements: [...e].reverse() }, ZONA).vida;
 assert.deepEqual(a, b);
 assert.deepEqual(a.arboles, [[10, 30], [30, 6], [30, 8], [90, 8]]);
});

test('validarVida: lo montado no tiene pegas; un árbol en una casa o fuera del barrio, sí', () => {
 const { vida } = montar(arbol(30, 8), arbol(30, 3), nodo(20, 8, { amenity: 'bench' }), nodo(35, 5, { highway: 'bus_stop' }));
 assert.deepEqual(validarVida(vida, ZONA), []);
 assert.equal(validarVida({ ...vida, arboles: [[55, 15]], tallas: [0] }, ZONA).length, 1);
 assert.equal(validarVida({ ...vida, arboles: [[-20, 8]], tallas: [0] }, ZONA).length, 1);
 assert.equal(validarVida({ ...vida, arboles: [[30, 0]], tallas: [0] }, ZONA).length, 1, 'en medio de la calzada');
 assert.equal(validarVida({ ...vida, arboles: [[55, 8.5]], tallas: [0] }, ZONA).length, 0);
 assert.equal(validarVida({ ...vida, arboles: [[55, 8.5]], tallas: [1] }, ZONA).length, 1, 'un árbol mediano a metro y medio de una fachada');
 assert.ok(validarVida({ ...vida, tallas: [] }, ZONA).length >= 1, 'árboles sin talla');
 assert.equal(validarVida({ ...vida, papeleras: [[100.5, 60]] }, ZONA).length, 1, 'en el eje de la peatonal');
 assert.ok(validarVida({ ...vida, bancos: [{ p: [30, 8], rumbo: 0.5 }] }, ZONA).length >= 1, 'un rumbo que no es de grados enteros');
});

// —— Muebles grandes: motos, contenedores, buzones, kioscos y marquesinas ——

const enSuHuella = (c: (typeof MUEBLES)[number], { p, rumbo }: { p: Punto; rumbo: number }) => HUELLAS[c].map(([x, z]): Punto => [p[0] + x * Math.cos(rumbo) + z * Math.sin(rumbo), p[1] - x * Math.sin(rumbo) + z * Math.cos(rumbo)]);

test('un fichero de vida de antes de los muebles vale, sin ellos', () => {
 const viejo = compactarVida({ ...vidaVacia(), papeleras: [[1, 2]] }) as Record<string, unknown>;
 for (const c of [...MUEBLES, 'coches']) delete viejo[c];
 assert.deepEqual(expandirVida(viejo), { ...vidaVacia(), papeleras: [[1, 2]] });
 assert.throws(() => expandirVida({ ...viejo, motos: [1, 2] }), 'pero si los trae, enteros');
});

test('cada mueble grande va a su lista, mirando a la calle; un punto limpio o una parada sin marquesina, a ninguna', () => {
 const { vida } = montar(nodo(20, 7, { amenity: 'recycling', recycling_type: 'container' }), nodo(26, 7, { amenity: 'post_box' }), nodo(34, 7, { shop: 'kiosk' }),
  nodo(70, 7, { amenity: 'recycling', recycling_type: 'centre' }), nodo(76, 7, { highway: 'bus_stop', shelter: 'no' }));
 assert.deepEqual([vida.contenedores, vida.buzones, vida.kioscos].map(l => l.map(x => x.p)), [[[20, 7]], [[26, 7]], [[34, 7]]]);
 for (const x of [...vida.contenedores, ...vida.buzones, ...vida.kioscos]) assert.equal(x.rumbo, gradosARumbo(180), 'la calle está al norte');
 assert.equal(vida.marquesinas.length, 0);
 assert.equal(vida.locales.length, 0, 'un kiosco no es además un local de la fachada');
 assert.deepEqual(validarVida(vida, ZONA), []);
});

test('un aparcamiento de motos se llena en batería: tantas como plazas, hasta seis', () => {
 const xs = (capacity?: string) => montar(nodo(30, 7, { amenity: 'motorcycle_parking', ...(capacity ? { capacity } : {}) })).vida.motos.map(m => m.p[0]);
 assert.deepEqual(xs('3'), [29.1, 30, 30.9]);
 assert.equal(xs('18').length, REGLAS.motos.max);
 assert.equal(xs().length, REGLAS.motos.max);
});

test('la marquesina va al lado del poste de su parada, que no se mueve', () => {
 const { vida } = montar(nodo(35, 6, { highway: 'bus_stop', shelter: 'yes' }));
 assert.deepEqual(vida.buses, [[35, 6]]);
 assert.equal(vida.marquesinas.length, 1);
 assert.ok(Math.abs(Math.abs(vida.marquesinas[0].p[0] - 35) - REGLAS.marquesina) < 1.6);
 assert.deepEqual(validarVida(vida, ZONA), []);
});

test('un mueble cabe entero: ni un canto en la calzada, a menos de un metro de una pared o encima de otra cosa', () => {
 // La acera empieza en z = 4 y la casa en z = 10: un contenedor pide su centro entre 4,55 y 8,45.
 const { vida } = montar(nodo(55, 9.4, { amenity: 'recycling', recycling_type: 'container' }), nodo(20, 4.1, { shop: 'kiosk' }), arbol(34, 7), nodo(34.5, 7, { amenity: 'recycling', recycling_type: 'container' }));
 assert.equal(vida.contenedores.length, 2);
 for (const c of ['contenedores', 'kioscos'] as const) for (const x of vida[c]) for (const q of enSuHuella(c, x)) {
  assert.ok(q[1] >= 4 && (q[0] < 49 || q[0] > 61 || q[1] <= 9 + 1e-9), `${c}: ${q}`);
  assert.ok(lejos(q, vida.arboles[0]) >= REGLAS.junto - 1e-9);
 }
 assert.deepEqual(validarVida(vida, ZONA), []);
 assert.equal(validarVida({ ...vidaVacia(), kioscos: [{ p: [20, 4.5], rumbo: gradosARumbo(180) }] }, ZONA).length, 1, 'con el centro en la acera y el canto en la calzada');
});

test('los muebles grandes no mueven lo que ya había', () => {
 const antes = [arbol(30, 7), nodo(33, 7, { amenity: 'bench' })];
 const a = montar(...antes).vida, b = montar(nodo(31, 7, { shop: 'kiosk' }), nodo(32, 7, { amenity: 'motorcycle_parking' }), ...antes).vida;
 assert.deepEqual([b.arboles, b.bancos], [a.arboles, a.bancos]);
});

// —— Coches aparcados, solo en las bandas de OpenStreetMap ——

/** Una banda de 40 × 2 m en la peatonal de x = 100, a 1,5 m del eje. */
const BANDA: Punto[] = [[101.5, 30], [103.5, 30], [103.5, 70], [101.5, 70]];
test('sin bandas no hay coches; en una, van en fila dentro de ella y dejan pasar', () => {
 assert.equal(montar().vida.coches.length, 0);
 const { vida } = montarVida({ elements: [] }, ZONA, [BANDA]);
 assert.ok(vida.coches.length >= 3 && vida.coches.length <= 7, `${vida.coches.length} coches`);
 for (const c of vida.coches) {
  assert.ok(c.p[0] === 102.5 && c.p[1] > 32 && c.p[1] < 68 && Math.abs(Math.sin(c.rumbo)) < 1e-9 && !c.hondo, `${c.p}`);
  assert.ok(vida.coches.every(o => o === c || lejos(o.p, c.p) >= 5.2), 'cada 5,3 m');
 }
 assert.deepEqual(validarVida(vida, ZONA), []);
 assert.deepEqual(montarVida({ elements: [] }, ZONA, [BANDA]).vida, vida, 'siempre los mismos');
});

test('en una banda ancha van en batería, y donde hay un árbol queda el hueco', () => {
 const ancha: Punto[] = [[101.5, 30], [105.9, 30], [105.9, 70], [101.5, 70]], { vida } = montarVida({ elements: [] }, ZONA, [ancha]);
 assert.ok(vida.coches.length > 8 && vida.coches.every(c => Math.abs(Math.cos(c.rumbo)) < 1e-9));
 const [x] = montarVida({ elements: [] }, ZONA, [BANDA]).vida.coches, con = montarVida({ elements: [arbol(x.p[0], x.p[1])] }, ZONA, [BANDA]).vida;
 assert.equal(con.arboles.length, 1);
 for (const c of con.coches) assert.ok(distanciaACoche(con.arboles[0], c) >= REGLAS.coches.junto - 1e-9);
 assert.ok(!con.coches.some(c => lejos(c.p, x.p) < 0.1));
 assert.ok(validarVida({ ...con, coches: [x] }, ZONA).length === 1, 'y validarVida lo sabe');
});

test('los coches publicados están en una banda real, y ni el tráfico ni la patrulla los rozan', () => {
 const zona = zonaReal(), vida = expandirVida(JSON.parse(readFileSync(PUBLICADO, 'utf8'))), bandas: Punto[][] = JSON.parse(readFileSync(new URL('../aparcamientos.json', import.meta.url), 'utf8'));
 assert.ok(vida.coches.length > 100, `${vida.coches.length} coches`);
 for (const c of vida.coches) assert.ok(bandas.some(b => dentro(c.p, b)), `${c.p} fuera de toda banda`);
 const m = crearMundo(zona), sendas = [...crearCarriles(zona, m), ...crearRed(zona, m).lados.filter(l => l.peatonal)];
 for (const c of vida.coches) for (const { a, b } of sendas) {
  const l = lejos(a, b);
  if (Math.min(lejos(a, c.p), lejos(b, c.p)) > l + 5) continue;
  for (let t = 0; t <= l; t += 0.5) assert.ok(distanciaACoche([a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l], c) >= 1, `el que pasa por ${a} roza el de ${c.p}`);
 }
});

// —— Locales y terrazas ——

/** El primer nombre de casa que sale con bajos comerciales (o de viviendas): el estilo de cada casa depende de su nombre. */
const casaCon = (comercial: boolean) => { for (let i = 0; ; i++) if (casaDe(`casa${i}`).comercial === comercial) return `casa${i}`; };
const TIENDAS = casaCon(true), VIVIENDAS = casaCon(false);
/** La calle de la prueba con una sola casa de 20 m de fachada (x de 40 a 60), que da al norte, con la acera de `acera` metros delante. */
const conCasa = (id: string, acera = 4, pegables: Pegable[] = []): Zona => ({ ...ZONA, edificios: [edificio(id, caja4(40, 4 + acera, 60, 24 + acera))], pegables });
/** Los vanos comerciales de la zona: su centro en la pared, su ancho y hacia dónde dan. */
const vanosComerciales = (zona: Zona) => fachadasACalle(zona.edificios, zona.calles).flatMap(f => {
 const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), u = [(f.b[0] - f.a[0]) / L, (f.b[1] - f.a[1]) / L];
 return vanosDe(f).filter(v => v.bajo === 'escaparate' || v.bajo === 'persiana').map(v => ({ p: [f.a[0] + u[0] * v.centro, f.a[1] + u[1] * v.centro] as Punto, ancho: v.ancho, normal: f.normal }));
});
const bar = (x: number, z: number, mas: Record<string, string> = {}) => nodo(x, z, { amenity: 'bar', ...mas });

test('un local cae en el centro del vano comercial más cercano, mirando a la calle, con el toldo que cabe en su vano', () => {
 const zona = conCasa(TIENDAS), vanos = vanosComerciales(zona);
 assert.ok(vanos.length >= 3 && vanos.every(v => Math.abs(v.p[1] - 8) < 1e-9 && v.normal[1] === -1), 'la fachada de la prueba da al norte y tiene vanos comerciales');
 // El nodo de OSM, tres metros dentro de la casa (como suelen estar).
 const { vida, quitados } = montarVida({ elements: [bar(50.4, 11)] }, zona);
 assert.equal(vida.locales.length, 1);
 const l = vida.locales[0], suyo = vanos.find(v => lejos(v.p, l.p) < 0.08);
 assert.ok(suyo, `${l.p} no es el centro de ningún vano comercial`);
 assert.ok(vanos.every(v => lejos(v.p, [50.4, 11]) >= lejos(suyo.p, [50.4, 11]) - 1e-9), 'el más cercano');
 assert.ok(Math.abs(Math.sin(l.rumbo)) < 1e-9 && Math.abs(Math.cos(l.rumbo) + 1) < 1e-9, 'hacia fuera: al norte');
 assert.equal(l.tipo, 'bar');
 assert.equal(l.terraza, false);
 assert.equal(l.ancho, Math.round(Math.min(TOLDO.ancho, suyo.ancho - TOLDO.holgura) * 10) / 10);
 assert.equal(quitados.locales, 0);
 assert.deepEqual(validarVida(vida, zona), []);
 assert.deepEqual(expandirVida(compactarVida(vida)), vida);
});

test('dos locales en el mismo sitio ocupan dos vanos distintos, y cada tipo de OSM da el suyo', () => {
 const zona = conCasa(TIENDAS);
 const { vida } = montarVida({ elements: [nodo(50, 9, { shop: 'books' }), nodo(50, 9, { amenity: 'pharmacy' })] }, zona);
 assert.equal(vida.locales.length, 2);
 assert.ok(lejos(vida.locales[0].p, vida.locales[1].p) > 2, 'dos vanos');
 assert.deepEqual(vida.locales.map(l => l.tipo).sort(), ['farmacia', 'libros']);
 assert.ok(vida.locales[0].p[0] <= vida.locales[1].p[0], 'ordenados por sitio');
 assert.deepEqual(validarVida(vida, zona), []);
});

test('sin vano comercial a 12 m, el local se quita: ni frente a una casa de viviendas ni lejos de toda fachada', () => {
 assert.equal(vanosComerciales(conCasa(VIVIENDAS)).length, 0);
 const viviendas = montarVida({ elements: [bar(50, 9)] }, conCasa(VIVIENDAS));
 assert.deepEqual([viviendas.vida.locales.length, viviendas.quitados.locales], [0, 1]);
 const lejano = montarVida({ elements: [bar(50, 9 + REGLAS.vano + 2)] }, conCasa(TIENDAS));
 assert.deepEqual([lejano.vida.locales.length, lejano.quitados.locales], [0, 1]);
 const fuera = montarVida({ elements: [bar(500, 9)] }, conCasa(TIENDAS));
 assert.deepEqual([fuera.vida.locales.length, fuera.quitados.locales, fuera.fuera.locales], [0, 0, 1]);
});

test('un local vacío no cuenta, y lo que es de otra lista (un banco) no es un local', () => {
 const { vida, quitados } = montarVida({ elements: [nodo(50, 9, { shop: 'vacant' }), nodo(50, 6, { amenity: 'bench' })] }, conCasa(TIENDAS));
 assert.deepEqual([vida.locales.length, quitados.locales, vida.bancos.length], [0, 0, 1]);
});

test('un vano con una señal de pared a menos de 1,2 m se queda sin local: la banderola la taparía', () => {
 const libre = montarVida({ elements: [bar(50.4, 11)] }, conCasa(TIENDAS)).vida.locales[0];
 const senal: Pegable = { id: 's', tipo: 'senal', p: [libre.p[0] + 0.6, libre.p[1] - 0.05], rumbo: Math.PI, placas: [], soporte: 'pared', posicion: 'real' };
 const zona = conCasa(TIENDAS, 4, [senal]), { vida } = montarVida({ elements: [bar(50.4, 11)] }, zona);
 assert.equal(vida.locales.length, 1);
 assert.ok(lejos(vida.locales[0].p, libre.p) > 2, 'se va al vano de al lado');
 assert.ok(lejos(vida.locales[0].p, senal.p) >= REGLAS.cartel);
 assert.deepEqual(validarVida(vida, zona), []);
 assert.ok(validarVida({ ...vida, locales: [libre] }, zona).length > 0, 'y validarVida lo sabe');
});

test('una pared tapada por otra casa, aunque sea un cuerpo de medio metro, no lleva locales', () => {
 // Delante de la casa de siempre (fachada en z = 8), un cuerpo bajo de 50 cm de fondo: la pared de detrás ya no da a la calle.
 const zona: Zona = { ...ZONA, edificios: [edificio(TIENDAS, caja4(40, 8, 60, 28)), edificio(VIVIENDAS, caja4(40, 7.5, 60, 8))] };
 const { vida, quitados } = montarVida({ elements: [bar(50.4, 11)] }, zona);
 assert.deepEqual([vida.locales.length, quitados.locales], [0, 1]);
});

test('una casa de una sola planta no lleva locales: la banderola va a la altura del primer piso', () => {
 const baja: Zona = { ...ZONA, edificios: [{ ...edificio(TIENDAS, caja4(40, 8, 60, 28)), plantas: 1, altura: 3.2 }] };
 assert.ok(vanosComerciales(baja).length >= 3);
 const { vida, quitados } = montarVida({ elements: [bar(50.4, 11)] }, baja);
 assert.deepEqual([vida.locales.length, quitados.locales], [0, 1]);
});

test('toldosSeTocan: dos en la misma pared no, dos en un rincón sí', () => {
 const sur = { p: [10, 0] as Punto, rumbo: 0, ancho: 2.4 };
 assert.equal(toldosSeTocan(sur, { ...sur, p: [12.8, 0] }), false, 'vanos vecinos de 2,8 m');
 assert.equal(toldosSeTocan(sur, { ...sur, p: [12.3, 0] }), true);
 // Un rincón en (8.5, 0): la otra pared mira al este y su toldo cruza por delante.
 assert.equal(toldosSeTocan(sur, { p: [8.5, 1.4], rumbo: gradosARumbo(90), ancho: 2.4 }), true);
 assert.equal(toldosSeTocan(sur, { p: [8.5, 3.5], rumbo: gradosARumbo(90), ancho: 2.4 }), false);
 // En una esquina que sale, cada toldo se va hacia su calle.
 assert.equal(toldosSeTocan(sur, { p: [11.6, -1.6], rumbo: gradosARumbo(90), ancho: 2.4 }), false);
});

test('una terraza saca hasta tres mesas junto a la pared si la acera es ancha; si es estrecha, ninguna', () => {
 const zona = conCasa(TIENDAS), { vida } = montarVida({ elements: [bar(50.4, 11, { outdoor_seating: 'yes' })] }, zona);
 const l = vida.locales[0];
 assert.equal(l.terraza, true);
 assert.ok(vida.mesas.length >= 2 && vida.mesas.length <= 3, `${vida.mesas.length} mesas`);
 for (const m of vida.mesas) {
  assert.ok(Math.abs(m.p[1] - (8 - 0.8)) < 0.051, `a 0,8 m de la pared: ${m.p}`);
  assert.ok(Math.abs(m.p[0] - l.p[0]) <= 1.8 + 0.11, 'delante del local o a un lado');
  assert.equal(m.rumbo, l.rumbo);
 }
 const xs = vida.mesas.map(m => m.p[0]);
 assert.ok(xs.every((x, i) => i === 0 || x - xs[i - 1] >= 1.7), 'cada 1,8 m, ordenadas');
 assert.deepEqual(validarVida(vida, zona), []);
 // Sin la etiqueta de terraza, o con «no», ninguna.
 assert.equal(montarVida({ elements: [bar(50.4, 11)] }, zona).vida.mesas.length, 0);
 assert.equal(montarVida({ elements: [bar(50.4, 11, { outdoor_seating: 'no' })] }, zona).vida.mesas.length, 0);
 // Una tienda no saca mesas.
 assert.equal(montarVida({ elements: [nodo(50.4, 11, { shop: 'books', outdoor_seating: 'yes' })] }, zona).vida.mesas.length, 0);
 // Con metro y medio de acera, el local se queda sin mesas: a 2,3 m de la pared ya es calzada.
 const estrecha = montarVida({ elements: [bar(50.4, 8.5, { outdoor_seating: 'yes' })] }, conCasa(TIENDAS, 1.5));
 assert.deepEqual([estrecha.vida.locales.length, estrecha.vida.mesas.length], [1, 0]);
});

test('una mesa no se pone encima de un árbol ni de un banco: se pone la vida antes y las mesas, donde quepan', () => {
 const zona = conCasa(TIENDAS), sola = montarVida({ elements: [bar(50.4, 11, { outdoor_seating: 'yes' })] }, zona).vida;
 const m = sola.mesas[0];
 const { vida } = montarVida({ elements: [bar(50.4, 11, { outdoor_seating: 'yes' }), arbol(m.p[0], m.p[1] - 0.4)] }, zona);
 assert.equal(vida.arboles.length, 1);
 assert.equal(vida.mesas.length, sola.mesas.length - 1);
 assert.ok(vida.mesas.every(x => lejos(x.p, vida.arboles[0]) >= REGLAS.junto));
});

// El fichero publicado (lo escribe `npm run datos:vida`): se comprueba contra la zona de verdad.
test('el fichero de vida publicado es válido para Malasaña y pesa poco', async () => {
 const texto = readFileSync(PUBLICADO, 'utf8'), vida = expandirVida(JSON.parse(texto)), zona = zonaReal();
 assert.deepEqual(validarVida(vida, zona), []);
 assert.ok(vida.arboles.length > 1000, `${vida.arboles.length} árboles`);
 assert.ok(vida.bancos.length > 100 && vida.papeleras.length > 100);
 assert.ok(vida.motos.length > 100 && MUEBLES.every(c => vida[c].length > 0), 'y los muebles grandes');
 for (const p of vida.arboles) assert.ok(dentro(p, zona.limite));
 assert.equal(vida.tallas.length, vida.arboles.length);
 const porTalla = [0, 1, 2].map(t => vida.tallas.filter(x => x === t).length);
 assert.ok(porTalla.every(n => n > 100), `de cada talla: ${porTalla}`);
 const { gzipSync } = await import('node:zlib');
 const peso = gzipSync(texto, { level: 9 }).length;
 console.log(`# vida: ${vida.arboles.length} árboles, ${vida.bancos.length} bancos, ${vida.papeleras.length} papeleras, ${vida.metros.length} bocas de metro, ${vida.buses.length} paradas, ${vida.bicis.length} aparcabicis, ${vida.fuentes.length} fuentes, ${vida.locales.length} locales y ${vida.mesas.length} mesas; ${peso} bytes con gzip`);
 assert.ok(peso <= 40000, `${peso} bytes con gzip`);
});

test('el fichero publicado: cada local está en el centro de un vano comercial de las fachadas de hoy, y hay terrazas', () => {
 const vida = expandirVida(JSON.parse(readFileSync(PUBLICADO, 'utf8'))), zona = zonaReal(), vanos = vanosComerciales(zona);
 // Si alguien cambia las fachadas y no regenera el fichero (npm run datos:vida), los toldos quedarían donde no hay escaparate.
 const celdas = new Map<string, typeof vanos>();
 for (const v of vanos) { const k = `${Math.round(v.p[0])},${Math.round(v.p[1])}`; celdas.set(k, [...(celdas.get(k) ?? []), v]); }
 assert.ok(vida.locales.length > 500, `${vida.locales.length} locales`);
 for (const l of vida.locales) {
  let suyo = null;
  // Una medianera tiene un vano por cada lado, en el mismo sitio: el suyo es el que mira hacia donde mira él.
  const mira = (v: (typeof vanos)[number]) => Math.abs(Math.sin(l.rumbo) - v.normal[0]) < 0.02 && Math.abs(Math.cos(l.rumbo) - v.normal[1]) < 0.02;
  for (let i = -1; i <= 1 && !suyo; i++) for (let j = -1; j <= 1 && !suyo; j++) suyo = (celdas.get(`${Math.round(l.p[0]) + i},${Math.round(l.p[1]) + j}`) ?? []).find(v => lejos(v.p, l.p) < 0.08 && mira(v)) ?? null;
  assert.ok(suyo, `el local de ${l.p} no está en ningún vano comercial que mire hacia donde mira él`);
  assert.ok(l.ancho <= suyo.ancho - TOLDO.holgura + 0.051 && l.ancho <= TOLDO.ancho, `el toldo de ${l.p} no cabe en su vano`);
 }
 const tipos = new Set(vida.locales.map(l => l.tipo));
 assert.ok(tipos.size >= 8, `tipos: ${[...tipos]}`);
 assert.ok(vida.mesas.length >= 10 && vida.mesas.length <= 3 * vida.locales.filter(l => l.terraza).length, `${vida.mesas.length} mesas`);
});
