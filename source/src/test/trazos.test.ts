import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Calle, Edificio, Punto } from '../../datos/lib/tipos.ts';
import * as THREE from 'three';
import { materialAristas, materialTrazosAire } from '../calle/aristas.ts';
import { type Casa, casaDe, vanosDe } from '../calle/casas.ts';
import { CAPA_TRAZOS, crearCristales, crearTrazos, cristalesFachada, type Fachada, FUERA_CRISTAL, fachadasACalle, trazosDesdeElAire, trazosFachada } from '../calle/trazos.ts';

const cuadrado = (l: number): Punto[] => [[0, 0], [l, 0], [l, l], [0, l], [0, 0]];
const edificio = (l: number): Edificio => ({ id: 'catastro:e1', planta: cuadrado(l), plantas: 3, altura: 9.6 });
const CALLE: Calle = { id: 'osm:1', nombre: 'Prueba', eje: [[-50, -8], [60, -8]], ancho: 6, sentido: 'doble', peatonal: false };

/** La fachada de 9,6 m (de x = 0 a x = 9,6, mirando a −z) con la casa que se diga: tres vanos de 3,2 m y el portal en el de en medio. */
const CASA: Casa = { ...casaDe('x'), vano: 3.2, hueco: 'balcon', alta: 'ventanal', comercial: true, cornisa: 1, arco: false };
const fachada = (casa: Partial<Casa> = {}, mas: Partial<Fachada> = {}): Fachada =>
 ({ ...fachadasACalle([edificio(9.6)], [CALLE])[0], casa: { ...CASA, ...casa }, portales: 1, ...mas });
type Linea = { s0: number; y0: number; s1: number; y1: number };
/** Los trazos de una fachada como líneas sobre la pared: de s0 a s1 metros desde `a` y de y0 a y1 de altura (de menor a mayor). */
function lineas(f: Fachada): Linea[] {
 const t = trazosFachada(f), l: Linea[] = [];
 for (let i = 0; i < t.length; i += 6) l.push({ s0: Math.min(t[i], t[i + 3]), y0: Math.min(t[i + 1], t[i + 4]), s1: Math.max(t[i], t[i + 3]), y1: Math.max(t[i + 1], t[i + 4]) });
 return l;
}
const es = (a: number, b: number) => Math.abs(a - b) < 1e-9;
/** Las líneas horizontales a la altura y que van de s0 a s1. */
const horizontal = (f: Fachada, y: number, s0: number, s1: number) => lineas(f).filter(l => es(l.y0, y) && es(l.y1, y) && es(l.s0, s0) && es(l.s1, s1)).length;
const vertical = (f: Fachada, s: number, y0: number, y1: number) => lineas(f).filter(l => es(l.s0, s) && es(l.s1, s) && es(l.y0, y0) && es(l.y1, y1)).length;
const CENTROS = [1.6, 4.8, 8], SEMILLAS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

test('fachadasACalle: solo la pared que mira a la calle', () => {
 const f = fachadasACalle([edificio(9.6)], [CALLE]);
 assert.equal(f.length, 1);
 assert.ok(Math.abs(f[0].normal[0]) < 1e-9 && Math.abs(f[0].normal[1] + 1) < 1e-9, `normal ${f[0].normal}`);
 assert.ok(Math.abs(f[0].a[1]) < 1e-9 && Math.abs(f[0].b[1]) < 1e-9);
 assert.equal(f[0].plantas, 3);
});
test('fachadasACalle: cada fachada lleva su casa (la de su parcela) y los portales que le tocan', () => {
 const partes = [{ ...edificio(9.6), id: 'catastro:P_part1' }, { ...edificio(9.6), id: 'catastro:P_part2', planta: cuadrado(9.6).map(([x, z]): Punto => [x + 9.6, z]) }];
 const f = fachadasACalle(partes, [CALLE]);
 assert.equal(f.length, 2);
 assert.deepEqual(f[0].casa, casaDe('catastro:P'));
 assert.equal(f[1].casa, f[0].casa, 'dos partes de la misma parcela: la misma casa');
 assert.equal(f[0].portales + f[1].portales, 1, 'un portal para los 19,2 m de la casa');
 assert.notEqual(f[0].semilla, f[1].semilla);
 assert.notDeepEqual(fachadasACalle([{ ...edificio(9.6), id: 'catastro:Q' }], [CALLE])[0].casa, f[0].casa);
});
test('trazosFachada: a 3 cm por fuera de la pared', () => {
 const t = trazosFachada(fachada());
 assert.ok(t.length >= 6 * 30, `${t.length / 6} segmentos`);
 for (let i = 2; i < t.length; i += 3) assert.ok(Math.abs(t[i] + 0.03) < 1e-9);
});
test('planta baja: un portal en el vano de en medio y, a los lados, escaparate o persiana echada', () => {
 for (const semilla of SEMILLAS.slice(0, 40)) {
  const f = fachada({}, { semilla }), v = vanosDe(f);
  assert.deepEqual(v.map(x => x.bajo === 'portal'), [false, true, false]);
  // El portal: 1,5 m de ancho y 2,8 de alto, con su montante y las dos hojas.
  assert.equal(vertical(f, 4.8 - 0.75, 0, 2.8), 1); assert.equal(vertical(f, 4.8 + 0.75, 0, 2.8), 1);
  assert.equal(horizontal(f, 2.8, 4.05, 5.55), 1); assert.equal(horizontal(f, 2.25, 4.05, 5.55), 1); assert.equal(vertical(f, 4.8, 0, 2.25), 1);
  const bajos = cristalesFachada(f).filter(c => c.bajo);
  assert.equal(bajos.length, v.filter(x => x.bajo === 'escaparate').length, 'solo los escaparates llevan cristal bajo');
  for (const c of bajos) assert.ok(es(c.s1 - c.s0, 2.2) && es(c.y0, 0.15) && es(c.y1, 2.6) && v.some(x => x.bajo === 'escaparate' && es(x.centro, (c.s0 + c.s1) / 2)));
  for (const x of v) if (x.bajo !== 'portal') {
   assert.equal(horizontal(f, 0.15, x.centro - 1.1, x.centro + 1.1), 1); assert.equal(horizontal(f, 2.6, x.centro - 1.1, x.centro + 1.1), 1);
   // El escaparate lleva una línea (el rótulo); la persiana echada, dos lamas y ningún cristal.
   assert.equal(lineas(f).filter(l => es(l.s0, x.centro - 1.1) && es(l.s1, x.centro + 1.1) && l.y0 > 0.2 && l.y1 < 2.5).length, x.bajo === 'escaparate' ? 1 : 2);
  }
 }
});
test('portal con arco: el dintel sube en tres tramos', () => {
 const f = fachada({ arco: true });
 assert.equal(horizontal(f, 2.8, 4.05, 5.55), 0);
 assert.equal(horizontal(f, 2.8, 4.8 - 0.375, 4.8 + 0.375), 1);
 assert.equal(lineas(f).filter(l => es(l.y0, 2.45) && es(l.y1, 2.8) && !es(l.s0, l.s1)).length, 2);
});
test('casa de viviendas: ventanas con reja y zócalo en la planta baja, sin escaparates', () => {
 const f = fachada({ comercial: false }), c = cristalesFachada(f);
 assert.equal(c.filter(x => x.bajo).length, 0);
 for (const centro of [1.6, 8]) {
  assert.equal(c.filter(x => es(x.s0, centro - 0.5) && es(x.s1, centro + 0.5) && es(x.y0, 1) && es(x.y1, 2.4)).length, 1, 'el cristal de la ventana');
  assert.equal(lineas(f).filter(l => es(l.s0, l.s1) && l.s0 > centro - 0.49 && l.s0 < centro + 0.49 && es(l.y0, 1) && es(l.y1, 2.4)).length, 2, 'dos barrotes');
  assert.equal(horizontal(f, 0.9, centro - 1.6, centro + 1.6), 1, 'el zócalo');
 }
});
test('balcones: cada hueco baja hasta su losa y lleva su barandilla', () => {
 const f = fachada({ hueco: 'balcon' });
 for (const planta of [1, 2]) for (const c of CENTROS) {
  const y = planta * 3.2;
  assert.equal(horizontal(f, y + 0.08, c - 0.72, c + 0.72), 1, 'la losa'); assert.equal(horizontal(f, y + 1.05, c - 0.72, c + 0.72), 1, 'la barandilla');
  assert.equal(vertical(f, c - 0.5, y + 0.08, y + 2.6), 1); assert.equal(vertical(f, c + 0.5, y + 0.08, y + 2.6), 1); assert.equal(horizontal(f, y + 2.6, c - 0.5, c + 0.5), 1);
 }
});
test('balcón corrido: una sola losa y una sola barandilla por planta, de punta a punta', () => {
 const f = fachada({ hueco: 'corrido' });
 for (const planta of [1, 2]) {
  const y = planta * 3.2;
  assert.equal(horizontal(f, y + 0.08, 1.6 - 0.72, 8 + 0.72), 1); assert.equal(horizontal(f, y + 1.05, 1.6 - 0.72, 8 + 0.72), 1);
  for (const c of CENTROS) { assert.equal(horizontal(f, y + 1.05, c - 0.72, c + 0.72), 0); assert.equal(vertical(f, c - 0.5, y + 0.08, y + 2.6), 1); }
 }
 assert.ok(trazosFachada(f).length < trazosFachada(fachada({ hueco: 'balcon' })).length, 'gasta menos tinta que los balcones sueltos');
});
test('ventanas: de 1 × 1,5 m con su alféizar, sin losa ni barandilla', () => {
 const f = fachada({ hueco: 'ventana' });
 for (const planta of [1, 2]) for (const c of CENTROS) {
  const y = planta * 3.2;
  assert.equal(horizontal(f, y + 1, c - 0.62, c + 0.62), 1, 'el alféizar'); assert.equal(vertical(f, c - 0.5, y + 1, y + 2.5), 1); assert.equal(horizontal(f, y + 2.5, c - 0.5, c + 0.5), 1);
  assert.equal(horizontal(f, y + 0.08, c - 0.72, c + 0.72), 0);
 }
 for (const c of cristalesFachada(f)) if (!c.bajo) assert.ok(es(c.s1 - c.s0, 1) && c.y1 - c.y0 <= 1.5 + 1e-9);
});
test('mixto: balcones abajo y ventanas en la última planta', () => {
 const f = fachada({ hueco: 'mixto' });
 for (const c of CENTROS) {
  assert.equal(horizontal(f, 3.2 + 1.05, c - 0.72, c + 0.72), 1); assert.equal(horizontal(f, 6.4 + 1.05, c - 0.72, c + 0.72), 0);
  assert.equal(horizontal(f, 6.4 + 1, c - 0.62, c + 0.62), 1);
 }
});
test('cornisa e imposta: de punta a punta, bajo el tejado y entre el bajo y el primero', () => {
 const una = fachada({ cornisa: 1 }), dos = fachada({ cornisa: 2 });
 assert.equal(horizontal(una, 9.6 - 0.2, 0, 9.6), 1); assert.equal(horizontal(una, 9.6 - 0.45, 0, 9.6), 0);
 assert.equal(horizontal(dos, 9.6 - 0.2, 0, 9.6), 1); assert.equal(horizontal(dos, 9.6 - 0.45, 0, 9.6), 1);
 assert.equal(horizontal(una, 3, 0, 9.6), 1, 'la imposta');
 const baja = fachada({ cornisa: 2 }, { plantas: 1 });
 assert.equal(horizontal(baja, 3.2 - 0.2, 0, 9.6), 1); assert.equal(horizontal(baja, 3.2 - 0.45, 0, 9.6), 0, 'en una casa baja no cabe la segunda');
 assert.equal(lineas(baja).filter(l => es(l.y0, l.y1) && es(l.s0, 0) && es(l.s1, 9.6)).length, 1, 'en una casa baja la cornisa es la única línea: no hay imposta');
});
test('persianas: una de cada siete ventanas la tiene a medio bajar (el cristal acaba en ella) y alguna, bajada del todo', () => {
 let ventanas = 0, medias = 0, cerradas = 0;
 for (const semilla of SEMILLAS) {
  const f = fachada({ hueco: 'ventana' }, { semilla }), altos = cristalesFachada(f).filter(c => !c.bajo);
  ventanas += 6; cerradas += 6 - altos.length;
  for (const c of altos) {
   const y = Math.floor(c.y0 / 3.2) * 3.2;
   assert.ok(es(c.y0, y + 1), 'la persiana baja desde arriba: el cristal empieza en el alféizar');
   if (es(c.y1, y + 2.5) || horizontal(f, c.y1, c.s0 - 0.12, c.s1 + 0.12)) continue; // abierta del todo, o con toldo
   medias++;
   assert.ok(c.y1 > y + 1.5 && c.y1 < y + 2.1, `persiana a ${c.y1 - y}`);
   assert.equal(horizontal(f, c.y1, c.s0, c.s1), 1, 'la línea de la persiana');
  }
 }
 assert.ok(medias / ventanas > 0.11 && medias / ventanas < 0.19, `${medias} de ${ventanas} a medio bajar`);
 assert.ok(cerradas / ventanas > 0.05 && cerradas / ventanas < 0.09, `${cerradas} de ${ventanas} bajadas`);
});
test('balcones con vida, en ventanas: algún toldo (el cristal acaba donde empieza), ropa tendida hacia el vano siguiente y algún aparato de aire', () => {
 let huecos = 0, toldos = 0, cuerdas = 0, aires = 0;
 for (const semilla of SEMILLAS) {
  const f = fachada({ hueco: 'ventana' }, { semilla }), cristales = cristalesFachada(f);
  for (const planta of [1, 2]) for (const [i, c] of CENTROS.entries()) {
   const y = planta * 3.2;
   huecos++;
   if (horizontal(f, y + 1.75, c - 0.62, c + 0.62)) {
    toldos++;
    assert.equal(horizontal(f, y + 2.5, c - 0.5, c + 0.5), 1, 'el toldo arranca en el dintel');
    assert.equal(lineas(f).filter(l => es(l.y0, y + 1.75) && es(l.y1, y + 2.5) && !es(l.s0, l.s1) && l.s0 > c - 0.7 && l.s1 < c + 0.7).length, 2, 'sus dos lados, abiertos hacia abajo');
    assert.equal(vertical(f, c - 0.5, y + 1, y + 2.5), 0, 'el marco no se ve a través del toldo');
    assert.equal(vertical(f, c - 0.5, y + 1, y + 1.75), 1);
    assert.ok(cristales.some(x => es(x.y0, y + 1) && es(x.y1, y + 1.75) && es(x.s0, c - 0.5)), 'el cristal acaba en el toldo');
   }
   if (horizontal(f, y + 0.8, c + 0.72, c + 3.2 - 0.72)) {
    cuerdas++;
    assert.ok(i < 2, 'en el último vano no hay a dónde tender');
    const prendas = lineas(f).filter(l => es(l.s0, l.s1) && es(l.y1, y + 0.8) && l.s0 > c + 0.72 && l.s0 < c + 3.2 - 0.72);
    assert.equal(prendas.length, 4, 'dos prendas colgando: dos lados cada una');
    for (const l of prendas) assert.ok(l.y0 > y + 0.2 && l.y0 < y + 0.6);
   }
   if (horizontal(f, y + 0.45, c - 0.35, c + 0.35) && horizontal(f, y + 0.9, c - 0.35, c + 0.35)) { aires++; assert.equal(vertical(f, c - 0.35, y + 0.45, y + 0.9), 1); }
  }
  assert.equal(lineas(f).filter(l => !es(l.s0, l.s1) && !es(l.y0, l.y1) && l.y0 > 3.2 && l.y1 - l.y0 < 0.5).length, 0, 'macetas en una ventana sin barandilla');
 }
 const parte = (n: number) => n / huecos;
 assert.ok(parte(toldos) > 0.015 && parte(toldos) < 0.05, `${toldos} toldos en ${huecos} huecos`);
 assert.ok(cuerdas > 0 && parte(cuerdas) < 0.02, `${cuerdas} cuerdas`);
 assert.ok(aires > 0 && parte(aires) < 0.03, `${aires} aparatos de aire`);
});
test('balcones con vida, en balcones: macetas sobre la barandilla y el toldo sobre la puerta', () => {
 let huecos = 0, macetas = 0, toldos = 0;
 for (const semilla of SEMILLAS) {
  const f = fachada({ hueco: 'balcon' }, { semilla });
  for (const planta of [1, 2]) for (const c of CENTROS) {
   const y = planta * 3.2;
   huecos++;
   // La mata: cuatro trazos en zigzag que salen de la barandilla, dentro del ancho del balcón.
   const mata = lineas(f).filter(l => !es(l.s0, l.s1) && !es(l.y0, l.y1) && l.y0 >= y + 1.05 - 1e-9 && l.y1 < y + 1.45 && l.s0 > c - 0.72 && l.s1 < c + 0.72);
   assert.ok(mata.length === 0 || mata.length === 4, `${mata.length} trazos de mata`);
   if (mata.length) macetas++;
   if (horizontal(f, y + 1.85, c - 0.62, c + 0.62)) toldos++;
  }
 }
 assert.ok(macetas / huecos > 0.012 && macetas / huecos < 0.045, `${macetas} balcones con macetas de ${huecos}`);
 assert.ok(toldos > 0);
});
test('partes altas (10 plantas o más): ventanal ancho con parteluz, o una franja con un solo cristal por planta', () => {
 const ventanal = fachada({ alta: 'ventanal' }, { plantas: 12 }), franja = fachada({ alta: 'franja' }, { plantas: 12 });
 const altos = (f: Fachada) => cristalesFachada(f).filter(c => !c.bajo);
 assert.equal(altos(ventanal).length, 3 * 11);
 for (const c of altos(ventanal)) assert.ok(es(c.s1 - c.s0, 3.2 - 0.9) && es(c.y1 - c.y0, 1.6));
 for (const c of CENTROS) assert.equal(vertical(ventanal, c, 3.2 + 0.9, 3.2 + 2.5), 1, 'el parteluz');
 assert.equal(altos(franja).length, 11, 'un cristal por planta');
 for (const c of altos(franja)) assert.ok(es(c.s0, 0.3) && es(c.s1, 9.3) && es(c.y1 - c.y0, 1.5));
 assert.equal(horizontal(franja, 3.2 + 0.95, 0.3, 9.3), 1); assert.equal(horizontal(franja, 3.2 + 2.45, 0.3, 9.3), 1);
 for (const s of [0.3, 3.2, 6.4, 9.3]) assert.equal(vertical(franja, s, 3.2 + 0.95, 3.2 + 2.45), 1, 'un montante en cada borde de vano');
 // Con nueve plantas manda el hueco de la casa, no el de las partes altas.
 assert.equal(horizontal(fachada({ hueco: 'balcon', alta: 'franja' }, { plantas: 9 }), 3.2 + 1.05, 1.6 - 0.72, 1.6 + 0.72), 1);
 assert.ok(trazosFachada(franja).length < trazosFachada(ventanal).length);
});
test('trazosFachada: misma fachada, mismos trazos', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 assert.deepEqual(trazosFachada(f), trazosFachada(f));
});
test('fachadasACalle: paredes de menos de 2,5 m no cuentan', () => assert.equal(fachadasACalle([edificio(2)], [CALLE]).length, 0));

test('cristalesFachada: un cristal por hueco abierto, de un metro de ancho, y ninguno en el portal', () => {
 for (const semilla of SEMILLAS.slice(0, 60)) {
  const f = fachada({ hueco: 'balcon' }, { semilla }), c = cristalesFachada(f), altos = c.filter(x => !x.bajo);
  assert.ok(altos.length <= 3 * 2, 'tres vanos y dos plantas');
  for (const x of altos) {
   const planta = Math.floor(x.y0 / 3.2);
   assert.ok(planta >= 1 && planta <= 2 && es(x.y0, planta * 3.2 + 0.08) && x.y1 <= planta * 3.2 + 2.6 + 1e-9);
   assert.ok(es(x.s1 - x.s0, 1) && CENTROS.some(k => es(k, (x.s0 + x.s1) / 2)));
  }
  for (const x of c) assert.ok(x.s0 >= 0 && x.s1 <= 9.6 + 1e-9 && !(x.y0 < 2.8 && x.s0 < 5.55 && x.s1 > 4.05), 'un cristal en el portal');
 }
});
test('cristalesFachada: no cambia los trazos (ni el azar de cada vano)', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 const antes = trazosFachada(f);
 cristalesFachada(f);
 assert.deepEqual(trazosFachada(f), antes);
});
test('crearCristales: rectángulos entre la pared y los trazos, en la capa que no entra en los contornos', () => {
 const [f] = fachadasACalle([edificio(9.6)], [CALLE]);
 const m = crearCristales([f], new THREE.MeshBasicMaterial()), c = cristalesFachada(f);
 const pos = m.geometry.getAttribute('position');
 assert.equal(pos.count, 4 * c.length);
 assert.equal(m.geometry.index!.count, 6 * c.length);
 assert.deepEqual(Object.keys(m.geometry.attributes), ['position'], 'la normal y el brillo los saca el sombreador');
 assert.ok(FUERA_CRISTAL > 0 && FUERA_CRISTAL < 0.03, 'por delante de la pared y por detrás de los trazos');
 for (let i = 0; i < pos.count; i++) assert.ok(Math.abs(pos.getZ(i) + FUERA_CRISTAL) < 1e-6, `vértice ${i} a ${pos.getZ(i)}`);
 // Las esquinas de cada cristal, en orden: abajo a un lado, abajo al otro, arriba al otro, arriba al primero.
 const caja = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute);
 assert.ok(Math.abs(caja.min.y - Math.min(...c.map(x => x.y0))) < 1e-6 && Math.abs(caja.max.y - Math.max(...c.map(x => x.y1))) < 1e-6);
 c.forEach((x, k) => {
  assert.ok(Math.abs(pos.getY(4 * k) - x.y0) < 1e-6 && Math.abs(pos.getY(4 * k + 2) - x.y1) < 1e-6);
  assert.ok(Math.abs(Math.abs(pos.getX(4 * k + 1) - pos.getX(4 * k)) - (x.s1 - x.s0)) < 1e-5);
 });
 assert.ok(m.geometry.index!.array instanceof Uint16Array, 'pocos vértices: índices de 16 bits');
 assert.ok(m.layers.isEnabled(CAPA_TRAZOS) && !m.layers.isEnabled(0));
 assert.equal(m.castShadow, false);
});
test('crearCristales: sin cristales, sin malla vacía que dibujar', () => {
 const m = crearCristales([], new THREE.MeshBasicMaterial());
 assert.equal(m.geometry.getAttribute('position').count, 0);
 assert.equal(m.visible, false);
});
test('crearCristales: cada cara mira a la calle, vaya la planta en un sentido o en el otro', () => {
 const giros: Punto[][] = [cuadrado(9.6), [...cuadrado(9.6)].reverse()];
 for (const planta of giros) {
  const [f] = fachadasACalle([{ ...edificio(9.6), planta }], [CALLE]);
  const g = crearCristales([f], new THREE.MeshBasicMaterial()).geometry, p = g.getAttribute('position'), ix = g.index!;
  const v = (k: number) => new THREE.Vector3().fromBufferAttribute(p, ix.getX(k));
  for (let t = 0; t < ix.count; t += 3) {
   const cara = v(t + 1).sub(v(t)).cross(v(t + 2).sub(v(t)));
   assert.ok(cara.z < 0, `triángulo ${t / 3}: ${cara.toArray()}`); // la calle está en −z
  }
 }
});
test('trazosDesdeElAire: comparte los datos con los de la calle, en su capa', () => {
 const f = fachadasACalle([edificio(9.6)], [CALLE]), calle = crearTrazos(f, materialAristas('#1f3fae')), aire = trazosDesdeElAire(calle, materialTrazosAire('#1f3fae'));
 assert.equal(aire.geometry.getAttribute('instanceStart'), calle.geometry.getAttribute('instanceStart'));
 assert.equal(aire.geometry.instanceCount, calle.geometry.instanceCount);
 assert.ok(aire.layers.isEnabled(CAPA_TRAZOS) && !aire.layers.isEnabled(0));
 assert.ok(aire.geometry.boundingSphere!.radius > 0);
});
test('materialTrazosAire: los cambios al sombreador de Three.js entran todos', () => {
 const m = materialTrazosAire('#1f3fae', 2), s = { vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: {} };
 m.onBeforeCompile(s as never, null as never);
 assert.ok(/offset \*= max\( ancho/.test(s.vertexShader) && /varying float vTinta/.test(s.vertexShader) && /clipEnd\.w \) > \d/.test(s.vertexShader));
 assert.ok(/varying float vTinta/.test(s.fragmentShader) && /opacity \* vTinta/.test(s.fragmentShader));
});
