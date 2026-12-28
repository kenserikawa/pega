// La vida de la calle: árboles y mobiliario de OpenStreetMap, llevados al plano del barrio sin estorbar el paso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import proj4 from 'proj4';
import { dentro } from '../lib/plano.ts';
import type { Punto, Utm, Zona } from '../lib/tipos.ts';
import { compactarVida, type DatosVida, expandirVida, gradosARumbo, vidaVacia } from '../lib/vida.ts';
import { type ElementoOsm, montarVida, REGLAS, validarVida } from '../lib/montarVida.ts';
import { caja4, edificio, farola } from '../../src/test/zonaPrueba.ts';
import { zonaReal } from '../../src/test/zonaReal.ts';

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
  locales: [{ p: [40, 10.1], rumbo: gradosARumbo(90), tipo: 'bar', terraza: true }, { p: [44.2, 10.1], rumbo: gradosARumbo(359), tipo: 'peluqueria', terraza: false }],
  mesas: [{ p: [40, 11], rumbo: gradosARumbo(45) }] };
 const c = compactarVida(v);
 assert.deepEqual(expandirVida(JSON.parse(JSON.stringify(c))), v);
 for (const fila of Object.values(c)) if (Array.isArray(fila)) assert.ok(fila.every(Number.isInteger), 'solo enteros: decímetros y grados');
 assert.deepEqual(c.arboles, [123, -45, 0, 845, 2878, -800], 'cada punto, como diferencia con el anterior');
 assert.deepEqual(c.tallas, [0, 2, 1], 'la talla de cada árbol, en su orden');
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
 assert.throws(() => expandirVida({ ...bueno, locales: [0, 0, 0, 99] }), 'un tipo de local que no existe');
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

// El fichero publicado (lo escribe `npm run datos:vida`): se comprueba contra la zona de verdad.
const PUBLICADO = new URL('../../../assets/zonas/malasana-vida.json', import.meta.url);
test('el fichero de vida publicado es válido para Malasaña y pesa poco', { skip: !existsSync(PUBLICADO) && 'aún no se ha generado' }, async () => {
 const texto = readFileSync(PUBLICADO, 'utf8'), vida = expandirVida(JSON.parse(texto)), zona = zonaReal();
 assert.deepEqual(validarVida(vida, zona), []);
 assert.ok(vida.arboles.length > 1000, `${vida.arboles.length} árboles`);
 assert.ok(vida.bancos.length > 100 && vida.papeleras.length > 100);
 for (const p of vida.arboles) assert.ok(dentro(p, zona.limite));
 assert.equal(vida.tallas.length, vida.arboles.length);
 const porTalla = [0, 1, 2].map(t => vida.tallas.filter(x => x === t).length);
 assert.ok(porTalla.every(n => n > 100), `de cada talla: ${porTalla}`);
 const { gzipSync } = await import('node:zlib');
 const peso = gzipSync(texto, { level: 9 }).length;
 console.log(`# vida: ${vida.arboles.length} árboles, ${vida.bancos.length} bancos, ${vida.papeleras.length} papeleras, ${vida.metros.length} bocas de metro, ${vida.buses.length} paradas, ${vida.bicis.length} aparcabicis, ${vida.fuentes.length} fuentes, ${vida.locales.length} locales y ${vida.mesas.length} mesas; ${peso} bytes con gzip`);
 assert.ok(peso <= 40000, `${peso} bytes con gzip`);
});
