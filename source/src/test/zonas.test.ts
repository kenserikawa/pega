import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import type { Pieza } from '../calle/graffiti.ts';
import { idMarca, leerMarca } from '../comun/marcas.ts';
import { conSitioDetras, encuadrePara, ojoDetras } from '../calle/camara.ts';
import { crearMundo, libre, pegadoAPoste, poseCruce, puntoDeAcera, RADIO_POSTE, sobreCalzada } from '../calle/mundo.ts';
import { ALCANCE, enMundo, sitioTocado, type Sitio, tramos } from '../calle/pared.ts';
import { conParedAMano, paredParaPoster, puestoParaObjeto, puestoParaPegar, distanciaPintar, puestoParaPintar, zonaParaBoceto as bocetoEnNivel, zonaParaPintar as enNivel } from '../calle/zonas.ts';
import { FAROLA } from '../calle/objetos.ts';
import { objetoAMano, puntoDe, type SitioObjeto, superficies } from '../calle/superficies.ts';
import { farola, ZONA_PRUEBA } from './zonaPrueba.ts';
import { zonaReal } from './zonaReal.ts';

/** Todas las de este fichero son en la calle: con el nivel 0 sale exactamente lo mismo que sin él. */
const zonaParaPintar: typeof enNivel = (m, desde, piezas, pide, rumbo, fija) => {
 const r = enNivel(m, desde, piezas, pide, rumbo, fija);
 assert.deepEqual(enNivel(m, desde, piezas, pide, rumbo, fija, 0), r);
 return r;
};
const zonaParaBoceto: typeof bocetoEnNivel = (m, desde, aMedias, pide, rumbo) => {
 const r = bocetoEnNivel(m, desde, aMedias, pide, rumbo);
 assert.deepEqual(bocetoEnNivel(m, desde, aMedias, pide, rumbo, 0), r);
 return r;
};
const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [
  { id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 },
  { id: 'poste', planta: [[100, 100], [101.5, 100], [101.5, 101.5], [100, 101.5], [100, 100]], plantas: 3, altura: 9.6 },
 ],
 calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
};
const M = crearMundo(ZONA);
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pie = (s: Sitio): Punto => { const c = enMundo(s.tramo, s.s, s.y, 0).centro; return [c[0], c[2]]; };
const pieza = (s: number): Pieza => ({ id: 'g1', edificio: 'e', tramo: 0, s, y: 1.25, fecha: '2026-12-27T10:00:00.000Z', trazos: [] });
const REAL = zonaReal(), MR = crearMundo(REAL), CRUCE = REAL.cruces.find(c => c.id === AJUSTES.esquina.cruce)!.p;

test('póster: la pared más cercana a mano, sin camino', () => {
 const r = paredParaPoster(M, [55, 48])!;
 assert.equal(r.camino, null);
 assert.ok(Math.abs(r.metros - 2) < 0.05, String(r.metros));
 assert.deepEqual([r.sitio.tramo.edificio, r.sitio.tramo.indice, r.sitio.y], ['e', 0, 1.5]);
 assert.ok(Math.abs(r.sitio.s - 5) <= 0.25);
});
test('póster: lejos, con un camino libre que acaba a 4 m o menos', () => {
 const r = paredParaPoster(M, [55, 38])!;
 assert.ok(r.camino && r.camino.length > 1);
 assert.deepEqual(r.camino[0], [55, 38]);
 assert.ok(r.camino.every(p => libre(M, p)));
 assert.ok(lejos(r.camino.at(-1)!, pie(r.sitio)) <= ALCANCE);
 assert.ok(r.metros >= 8 && r.metros < 10, String(r.metros));
});
test('póster: sin paredes en 40 m, null', () => assert.equal(paredParaPoster(M, [150, 180]), null));
test('póster: no propone una pared al otro lado de un edificio', () => {
 const z: Zona = { ...ZONA, edificios: [{ id: 'fino', planta: [[50, 50], [60, 50], [60, 50.3], [50, 50.3], [50, 50]], plantas: 1, altura: 3 }] };
 assert.equal(paredParaPoster(crearMundo(z), [55, 48])!.sitio.tramo.normal[1], -1);
});
test('póster: en la esquina real, lo propuesto a mano se puede pegar tal cual', () => {
 let mirados = 0;
 for (let k = 0; k < 60; k++) {
  const a = (k / 60) * 2 * Math.PI, r = 5 + (k % 5) * 5;
  const p = puntoDeAcera(MR, [CRUCE[0] + Math.cos(a) * r, CRUCE[1] + Math.sin(a) * r]);
  const x = p && paredParaPoster(MR, p);
  assert.ok(p && x, String(p));
  if (x.camino) continue;
  mirados++;
  const t = sitioTocado(MR, p, enMundo(x.sitio.tramo, x.sitio.s, x.sitio.y, 0).centro, x.sitio.tramo.normal);
  assert.ok(t && typeof t === 'object', `${p} ${t}`);
  assert.ok(Math.abs(t.s - x.sitio.s) < 0.03 && Math.abs(t.y - x.sitio.y) < 1e-6 && t.tramo.indice === x.sitio.tramo.indice, `${t.s} ${x.sitio.s}`);
 }
 assert.ok(mirados > 30, String(mirados));
});
test('pintar: los dos motivos para no poder', () => {
 assert.equal(zonaParaPintar(M, [55, 40], []), 'lejos');
 assert.equal(zonaParaPintar(M, [100.75, 98.5], []), 'no-cabe');
});
const callejon = (ancho: number) => crearMundo({ ...ZONA, edificios: [ZONA.edificios[0], { ...ZONA.edificios[0], id: 'enfrente', planta: [[50, 40 - ancho], [60, 40 - ancho], [60, 50 - ancho], [50, 50 - ancho], [50, 40 - ancho]] }] });
test('pintar: si la cámara no cabe a su distancia, se acerca; solo se niega si no cabe ni a 1,2 m', () => {
 const m = callejon(3), r = zonaParaPintar(m, [55, 48.5], [], () => 3.77);
 assert.ok(typeof r === 'object', String(r));
 const c = puestoParaPintar(m, r.sitio, [55, 48.5], 3.77).camara, d = Math.abs(c[2] - pie(r.sitio)[1]);
 assert.ok(d > 2.5 && d <= 2.8, String(d));
 assert.equal(zonaParaPintar(callejon(1.3), [55, 49.35], [], () => 3.77), 'sin-hueco');
});
test('pintar: la zona no crece más de lo que la cámara ve entero', () => {
 const pide = (z: { ancho: number }) => z.ancho * 1.9; // como un móvil: 3,8 m para 2 m de zona y 5,7 para 3
 const ancho = (calle: number) => { const r = zonaParaPintar(callejon(calle), [55, 48.5], [], pide); assert.ok(typeof r === 'object'); return r.sitio.ancho!; };
 assert.equal(ancho(8), 3);
 assert.ok(ancho(5) > 2.3 && ancho(5) * 1.9 <= 4.8, String(ancho(5)));
 assert.equal(ancho(3), 2, 'nunca menos de la mínima');
});
test('pintar: manda la pared a la que se mira, aunque otra esté más cerca', () => {
 const m = callejon(5); // «e» al sur, en z = 50; «enfrente», en z = 45
 for (const [rumbo, id] of [[0, 'e'], [0.6, 'e'], [Math.PI, 'enfrente'], [Math.PI - 0.6, 'enfrente']] as const) for (const z of [46.5, 48.5]) {
  const r = zonaParaPintar(m, [55, z], [], () => 2, rumbo);
  assert.ok(typeof r === 'object' && r.sitio.tramo.edificio === id, `${rumbo} ${z}`);
 }
 // De lado, sin pared enfrente: la más cercana.
 const r = zonaParaPintar(M, [55, 48], [], () => 2, Math.PI);
 assert.ok(typeof r === 'object' && r.sitio.tramo.edificio === 'e');
});
test('pintar: se puede lejos de San Bernardo, en calles de todo el barrio y en peatonales', () => {
 for (const peatonal of [false, true]) {
  const sitios = REAL.calles.filter(c => c.peatonal === peatonal && lejos(c.eje[0], CRUCE) > 200)
   .flatMap(c => { const p = puntoDeAcera(MR, c.eje[c.eje.length >> 1]); return p && typeof zonaParaPintar(MR, p, []) === 'object' ? [c.nombre] : []; });
  assert.ok(new Set(sitios).size >= 5, String([...new Set(sitios)]));
 }
});
test('pintar: la zona cabe entera en la pared, aunque se esté en la esquina', () => {
 const r = zonaParaPintar(M, [50.2, 48], []);
 assert.ok(typeof r === 'object');
 assert.equal(r.pieza, null);
 assert.ok(Math.abs(r.sitio.s - 1.55) < 1e-6, String(r.sitio.s));
 assert.deepEqual([r.sitio.ancho, r.sitio.alto, r.sitio.y], [3, 1.9, 1.45]);
});
test('pintar: la zona crece hasta 3 × 1,9 m si la pared da para tanto; si no, lo que quepa', () => {
 for (const [largo, altura, ancho, alto] of [[10, 9.6, 3, 1.9], [2.6, 9.6, 2.5, 1.9], [2.1, 9.6, 2, 1.9], [10, 2.2, 3, 1.7], [10, 2, 3, 1.5]]) {
  const x = 50 + largo, m = crearMundo({ ...ZONA, edificios: [{ id: 'e', planta: [[50, 50], [x, 50], [x, 60], [50, 60], [50, 50]], plantas: 1, altura }] });
  const r = zonaParaPintar(m, [50 + largo / 2, 48], []);
  assert.ok(typeof r === 'object', `${largo} ${altura}`);
  const { s, y } = r.sitio;
  assert.ok(Math.abs(r.sitio.ancho! - ancho) < 0.011 && Math.abs(r.sitio.alto! - alto) < 0.011, `${largo} × ${altura}: ${r.sitio.ancho} × ${r.sitio.alto}`);
  assert.ok(s - r.sitio.ancho! / 2 >= 0.05 - 1e-6 && s + r.sitio.ancho! / 2 <= largo - 0.05 + 1e-6 && Math.abs(y - r.sitio.alto! / 2 - 0.5) < 1e-9);
 }
});
test('pintar: entre dos piezas crece solo hasta tocarlas, y una ya pintada conserva su tamaño', () => {
 const a = pieza(2.8), b = { ...pieza(7.5), id: 'g2', ancho: 2.6, alto: 1.9 }; // libre de 3,8 a 6,2
 const r = zonaParaPintar(M, [55, 48], [a, b]);
 assert.ok(typeof r === 'object' && !r.pieza);
 assert.ok(Math.abs(r.sitio.ancho! - 2.4) < 0.011 && Math.abs(r.sitio.s - 5) < 0.011, `${r.sitio.ancho} ${r.sitio.s}`);
 for (const [x, mide] of [[52.8, [2, 1.5]], [57.5, [2.6, 1.9]]] as const) {
  const q = zonaParaPintar(M, [x, 48], [a, b]);
  assert.ok(typeof q === 'object' && q.pieza);
  assert.deepEqual([q.sitio.ancho, q.sitio.alto], mide);
 }
});
test('pintar: si pisaría una pieza, se retoma esa; si no, zona nueva', () => {
 const g = pieza(6), r = zonaParaPintar(M, [55, 48], [g]);
 assert.ok(typeof r === 'object');
 assert.equal(r.pieza, g);
 assert.equal(r.sitio.s, 6);
 const n = zonaParaPintar(M, [55, 48], [pieza(8)]);
 assert.ok(typeof n === 'object');
 assert.equal(n.pieza, null);
 assert.ok(Math.abs(n.sitio.s - 8) >= 2);
 const otra = zonaParaPintar(M, [55, 48], [{ ...g, tramo: 2 }]);
 assert.ok(typeof otra === 'object' && otra.pieza === null);
});
test('pintar: en la esquina real hay sitio', () => {
 const r = zonaParaPintar(MR, [81.7, 225.3], []);
 assert.ok(typeof r === 'object', String(r));
});
test('llegada a San Bernardo con Luna: hay una pared a mano, en escritorio y en móvil', () => {
 const focos = REAL.pegables.flatMap(x => (x.tipo === 'semaforo' && x.cruce === AJUSTES.esquina.cruce ? [x.p] : []));
 for (const aspecto of [1280 / 800, 390 / 844]) {
  const e = encuadrePara(aspecto), semi = Math.atan(Math.tan((65 * Math.PI) / 360) * aspecto) * 0.9;
  const pose = conParedAMano(MR, poseCruce(MR, CRUCE, focos, semi, (p, r) => ojoDetras(MR, p, r, e)), e);
  assert.deepEqual(conSitioDetras(MR, pose, e), pose, 'la escena no la cambia al bajar');
  assert.equal(paredParaPoster(MR, pose.p)!.camino, null, String(aspecto));
  assert.ok(libre(MR, pose.p) && lejos(pose.p, CRUCE) < 25);
 }
});
test('pintar: entre dos piezas que pisaría, se retoma la más cercana, no la más antigua', () => {
 const lejana = { ...pieza(3.4), id: 'gl' }, cercana = { ...pieza(5.6), id: 'gc' };
 const r = zonaParaPintar(M, [55, 48], [lejana, cercana]);
 assert.ok(typeof r === 'object');
 assert.equal(r.pieza?.id, 'gc');
});

test('pegar: el muñeco se pone a un paso, a la izquierda del póster; si no cabe, a la derecha', () => {
 const t = tramos(ZONA.edificios[0])[0], x = (s: number) => puestoParaPegar(M, { tramo: t, s, y: 1.5 }, [55, 47]);
 const lado = (s: number) => { const c = enMundo(t, s, 1.5, 0).centro, p = x(s); return (p[0] - c[0]) * t.normal[1] - (p[1] - c[2]) * t.normal[0]; };
 assert.ok(lado(5) < -0.3 && libre(M, x(5)));
 assert.ok(Math.abs(x(5)[1] - 49.5) < 0.05);
});
test('pegar: en la esquina real, desde donde se propone una pared hay sitio para pegar', () => {
 let n = 0, cerca = 0;
 for (let k = 0; k < 60; k++) {
  const a = (k / 60) * 2 * Math.PI, r = 5 + (k % 5) * 5, p = puntoDeAcera(MR, [CRUCE[0] + Math.cos(a) * r, CRUCE[1] + Math.sin(a) * r])!, q = paredParaPoster(MR, p);
  if (!q || q.camino) continue;
  n++;
  const s = puestoParaPegar(MR, q.sitio, p);
  assert.ok(libre(MR, s), `${p}`);
  if (lejos(s, pie(q.sitio)) < 0.9) cerca++;
 }
 assert.ok(n > 30 && cerca / n > 0.9, `${cerca} de ${n}`);
});

/** En la columna de una farola, por el lado que mira hacia `u`, a 1,5 m. */
const enColumna = (p: Punto, u: number): SitioObjeto => ({ superficie: superficies(farola(p))[1], u, v: 1.5, giro: 0 });
const A_UN_PASO = 0.55 + FAROLA.rColumna;
test('objeto: el muñeco se pone a 0,55 m de la superficie, delante de la pegatina', () => {
 for (const u of [0, 1, -2.5]) {
  const p = puestoParaObjeto(M, enColumna([20, 20], u), [25, 25]);
  assert.ok(lejos(p, [20 + Math.sin(u) * A_UN_PASO, 20 + Math.cos(u) * A_UN_PASO]) < 0.01, `${u}: ${p}`);
 }
});
test('objeto: con un edificio justo delante, alrededor y por el lado del que se viene', () => {
 const poste: Punto = [55, 49.5], s = enColumna(poste, 0); // la fachada está en z = 50, a medio metro
 for (const x of [52, 58]) {
  const p = puestoParaObjeto(M, s, [x, 47]);
  assert.ok(libre(M, p)); assert.ok(Math.abs(lejos(p, poste) - A_UN_PASO) < 0.01);
  assert.equal(Math.sign(p[0] - 55), Math.sign(x - 55));
 }
});
test('objeto: encerrado, donde está', () => {
 assert.deepEqual(puestoParaObjeto(M, enColumna([55, 55], 0), [55, 47]), [55, 47]);
});
/** Lo que se aparta de la normal de la pegatina quien está en `p`, en grados. */
const desvio = (s: SitioObjeto, p: Punto) => {
 const { centro, normal } = puntoDe(s, 0), eje = s.superficie.tipo === 'cilindro' ? s.superficie.eje : [centro[0], centro[2]];
 const a = Math.atan2(p[0] - eje[0], p[1] - eje[1]) - Math.atan2(normal[0], normal[1]);
 return Math.round(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI);
};
test('objeto: con la acera solo detrás del poste, delante de la pegatina aunque sea la calzada', () => {
 const m = crearMundo(ZONA_PRUEBA); // la calzada acaba en z = 4
 for (const z of [2, 3.7, 4.3]) {
  const s = enColumna([20, z], Math.PI), p = puestoParaObjeto(m, s, [20, 1]);
  assert.equal(desvio(s, p), 0, `${z}`); assert.ok(sobreCalzada(m, p));
 }
});
test('objeto: con la acera a 45° y la calzada delante, en la acera', () => {
 const m = crearMundo(ZONA_PRUEBA), s = enColumna([20, 4.5], Math.PI), p = puestoParaObjeto(m, s, [20, 1]);
 assert.equal(desvio(s, p), 45); assert.ok(!sobreCalzada(m, p) && libre(m, p));
});
test('objeto: con todo tapado hasta 60°, lo menos apartado que quede libre, sea acera o calzada', () => {
 // la fachada está en z = 50; la acera llega hasta z = 49,2 y solo se pisa a partir de 105°
 const m = crearMundo({ ...ZONA_PRUEBA, aceras: [[[[0, 40], [100, 40], [100, 49.2], [0, 49.2]]], [[[0, 60], [100, 60], [100, 70], [0, 70]]]] });
 const s = enColumna([55, 49.35], 0), p = puestoParaObjeto(m, s, [55, 47]);
 assert.equal(desvio(s, p), 75); assert.ok(libre(m, p) && sobreCalzada(m, p));
});
test('objeto: ante una placa no se pone detrás de ella', () => {
 // mira a la fachada, a 40 cm: solo hay sitio por detrás
 const cara = superficies({ id: 'senal:1', tipo: 'senal', p: [55, 49.6], rumbo: 0, placas: [{ codigo: 'R-101', descripcion: '', alta: '' }], soporte: 'poste', posicion: 'real' }).find(x => x.tipo === 'plana' && x.cara === 0)!;
 assert.deepEqual(puestoParaObjeto(M, { superficie: cara, u: 0, v: 0, giro: 0 }, [55, 47]), [55, 47]);
});
test('objeto: en la zona real, desde la calzada, no se aparta más de 60° si a menos hay sitio', () => {
 let n = 0;
 for (const o of REAL.pegables.filter((_, i) => i % 20 === 0)) for (let k = 0; k < 8; k++) {
  const de: Punto = [o.p[0] + Math.sin(k * Math.PI / 4) * 1.6, o.p[1] + Math.cos(k * Math.PI / 4) * 1.6];
  const s = libre(MR, de) && sobreCalzada(MR, de) && objetoAMano(MR, [o], de, null, 0);
  if (!s) continue;
  n++;
  const { centro, normal } = puntoDe(s, 0), c = s.superficie, r = Math.atan2(normal[0], normal[1]);
  const [x, z] = c.tipo === 'cilindro' ? c.eje : [centro[0], centro[2]], d = 0.55 + (c.tipo === 'cilindro' ? c.r : 0);
  const hay = [-60, -45, -30, -15, 0, 15, 30, 45, 60].some(g => {
   const q: Punto = [x + Math.sin(r + g * Math.PI / 180) * d, z + Math.cos(r + g * Math.PI / 180) * d];
   return libre(MR, q) && !pegadoAPoste(MR, q, RADIO_POSTE);
  });
  if (hay) assert.ok(desvio(s, puestoParaObjeto(MR, s, de)) <= 60, `${o.id} desde ${de}`);
 }
 assert.ok(n > 50, `${n}`);
});
test('objeto: en la zona real, junto a casi todos hay sitio para pegar sin pisar un poste', () => {
 let n = 0, junto = 0;
 for (const o of REAL.pegables.filter((_, i) => i % 40 === 0)) {
  const de = puntoDeAcera(MR, o.p), s = de && objetoAMano(MR, [o], de, null, 0);
  if (!s) continue;
  n++;
  const p = puestoParaObjeto(MR, s, de), { centro } = puntoDe(s, 0);
  if (p[0] === de[0] && p[1] === de[1]) continue;
  assert.ok(libre(MR, p) && !pegadoAPoste(MR, p, RADIO_POSTE), o.id);
  if (lejos(p, [centro[0], centro[2]]) < 0.8) junto++;
 }
 assert.ok(n > 30 && junto / n > 0.9, `${junto} de ${n}`);
});
test('pintar: lo que se puede pintar en el barrio, con cualquier boquilla y hasta las esquinas de la zona, vale para compartirlo', () => {
 const tamanos = new Set<string>();
 REAL.calles.forEach((c, i) => {
  const p = puntoDeAcera(MR, c.eje[c.eje.length >> 1]), aspecto = [390 / 844, 1, 16 / 9][i % 3];
  const r = p && zonaParaPintar(MR, p, [], z => distanciaPintar(aspecto, 65, z));
  if (!r || typeof r !== 'object') return;
  const { tramo, s, y } = r.sitio, ancho = r.sitio.ancho!, alto = r.sitio.alto!, x = Math.round(ancho * 500), z = Math.round(alto * 500);
  tamanos.add(`${ancho}x${alto}`);
  for (const { grosor } of AJUSTES.boquillas) {
   const m = { tipo: 'trazo', id: idMarca('t'), pieza: idMarca('g'), edificio: tramo.edificio, tramo: tramo.indice, s, y, ancho, alto, color: '#16151c', grosor, puntos: [-x, -z, x, z, -x, z, x, -z] };
   assert.deepEqual(leerMarca(m), m, `${c.nombre}: ${ancho} × ${alto}`);
  }
 });
 assert.ok(tamanos.has('3x1.9') && tamanos.size >= 3, [...tamanos].join());
});

test('zonaParaBoceto: siempre 2 × 1,5 m, aunque quepa más', () => {
 const r = zonaParaBoceto(M, [55, 48], []), mano = zonaParaPintar(M, [55, 48], []);
 assert.ok(typeof r === 'object' && typeof mano === 'object');
 assert.ok(mano.sitio.ancho! > 2);
 assert.deepEqual([r.sitio.ancho, r.sitio.alto, r.sitio.y, r.pieza], [2, 1.5, 1.25, null]);
});
test('zonaParaBoceto: solo se retoma lo que está a medias', () => {
 const media = { ...pieza(5.5), id: 'media' };
 const r = zonaParaBoceto(M, [55, 48], [media]);
 assert.ok(typeof r === 'object'); assert.equal(r.pieza, media); assert.equal(r.sitio.s, 5.5);
});
test('zonaParaBoceto: donde no caben 2 m, no se proyecta', () => {
 assert.equal(zonaParaBoceto(M, [100.75, 98.5], []), 'no-cabe');
});
test('zonaParaPintar: con dos piezas en el mismo sitio, la de encima', () => {
 const r = zonaParaPintar(M, [55, 48], [{ ...pieza(5), id: 'abajo' }, { ...pieza(5), id: 'encima' }]);
 assert.ok(typeof r === 'object'); assert.equal(r.pieza?.id, 'encima');
});
