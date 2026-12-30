// La POC en cuesta: el coche, los graffitis, la pared que se propone y la cámara de pintar siguen al terreno.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Pegable, Punto, Relieve, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import type { Atlas } from '../calle/caras.ts';
import { Coche } from '../calle/coche.ts';
import { crearMundo, hondoEn, libre } from '../calle/mundo.ts';
import { construirObjetos } from '../calle/objetos.ts';
import { enMundo, pieDe, type Sitio, tramos } from '../calle/pared.ts';
import { enRuta, ve } from '../calle/patrulla.ts';
import { Piezas } from '../calle/piezas.ts';
import { crearTerreno, REALCE, terrenoDe } from '../calle/terreno.ts';
import { distanciaPintar, paredParaPoster, puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { ZONA_PRUEBA, caja4, edificio } from './zonaPrueba.ts';
import { nivelesDe } from '../calle/vertical.ts';
import { posicionDe, indiceDe } from '../comun/sitio.ts';
import { idMarca, leerMarca } from '../comun/marcas.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { zonaReal } from './zonaReal.ts';

/** 10 % hacia el este y 5 % hacia el norte, a 20 m sobre el cero. */
const cuesta = (x: number, z: number) => 20 + 0.1 * x - 0.05 * z;
const cotas: number[] = [];
for (let j = 0; j <= 30; j++) for (let i = 0; i <= 30; i++) cotas.push((cuesta(-200 + i * 20, -200 + j * 20) * 100) / REALCE); // en el juego, la cuesta que dice, sea cual sea el realce
const RELIEVE: Relieve = { x0: -200, z0: -200, paso: 20, columnas: 31, nivel: 650, cotas };
const E = edificio('e', caja4(50, 50, 60, 60));
const LLANA: Zona = { ...ZONA_PRUEBA, limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]], edificios: [E], calles: [], pegables: [], aceras: [], peatonales: [] };
const M = crearMundo({ ...LLANA, relieve: RELIEVE }), PLANO = crearMundo(LLANA);
const cerca = (a: number, b: number, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('coche: las cuatro ruedas tocan la calzada, hacia donde vaya', () => {
 const t = crearTerreno(RELIEVE);
 for (const rumbo of [0, 0.7, Math.PI / 2, Math.PI, -2]) {
  const c = new Coche(t);
  c.poner({ p: [30, 70], rumbo }, 0, true);
  c.grupo.updateMatrixWorld(true);
  const ruedas = c.grupo.children.filter(o => o.name === 'rueda');
  assert.equal(ruedas.length, 4);
  for (const r of ruedas) {
   const q = r.localToWorld(new THREE.Vector3(0, -0.32, 0));
   cerca(q.y, cuesta(q.x, q.z) - 0.14, 0.01);
  }
  const d = c.grupo.getWorldDirection(new THREE.Vector3());
  cerca(Math.atan2(d.x, d.z), Math.atan2(Math.sin(rumbo), Math.cos(rumbo)), 0.01);
  c.dispose();
 }
});

test('coche: en una calle peatonal, a ras de acera, no se hunde; en la calzada baja el bordillo', () => {
 // Acera (o peatonal) hasta x = 100; de ahí en adelante, calzada.
 const m = crearMundo({ ...LLANA, edificios: [], relieve: RELIEVE, aceras: [[[[0, 0], [100, 0], [100, 200], [0, 200]]], [[[190, 0], [200, 0], [200, 200], [190, 200]]]] });
 const c = new Coche(m.terreno, p => hondoEn(m, p));
 for (const [x, baja] of [[50, 0], [150, 0.14]]) {
  c.poner({ p: [x, 70], rumbo: 0.4 }, 0, true);
  c.grupo.updateMatrixWorld(true);
  for (const r of c.grupo.children.filter(o => o.name === 'rueda')) { const q = r.localToWorld(new THREE.Vector3(0, -0.32, 0)); cerca(q.y, cuesta(q.x, q.z) - baja, 0.01); }
 }
 c.dispose();
});

test('postes: en cuesta, la base no deja hueco por su lado bajo', () => {
 const farola: Pegable = { id: 'farola:1', tipo: 'farola', p: [30, 30], modelo: '', luz: '' } as Pegable;
 const g = construirObjetos([farola], { celda: () => [0, 0, 1, 1] } as unknown as Atlas, M.terreno).cuerpo.getAttribute('position');
 let bajo = Infinity;
 for (let k = 0; k < g.count; k++) bajo = Math.min(bajo, g.getY(k));
 assert.ok(bajo < cuesta(30, 30) - 0.1);
});

test('graffiti: guardado, sale a su altura sobre la acera', () => {
 const lienzo = () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) as unknown as HTMLCanvasElement;
 const raiz = new THREE.Group(), p = new Piezas(raiz, [E], () => {}, lienzo, M.terreno), t = tramos(E, M.terreno)[0];
 p.ver([55, 48]);
 p.poner([{ id: 'g1', edificio: 'e', tramo: 0, s: 5, y: 1.25, fecha: '2026-12-27T10:00:00.000Z', trazos: [] }]);
 p.preparar();
 cerca(raiz.children[0].position.y, pieDe(t, 5) + 1.25);
 cerca(raiz.children[0].position.y, cuesta(55, 50) + 1.25, 0.02);
});

test('póster propuesto: el mismo sitio que en llano, a su altura sobre la acera', () => {
 const r = paredParaPoster(M, [55, 48]), l = paredParaPoster(PLANO, [55, 48]);
 assert.ok(r && l);
 cerca(r.sitio.y, 1.5); cerca(r.sitio.s, l.sitio.s);
 cerca(enMundo(r.sitio.tramo, r.sitio.s, r.sitio.y, 0).centro[1], cuesta(55, 50) + 1.5, 0.03);
});

test('zona de pintar: el marco sube con la acera, y la cámara sube con él, con el mismo puesto que en llano', () => {
 const [z, l] = [M, PLANO].map(m => zonaParaPintar(m, [55, 48], []));
 assert.ok(typeof z === 'object' && typeof l === 'object');
 const { centro } = enMundo(z.sitio.tramo, z.sitio.s, z.sitio.y, 0);
 cerca(centro[1], cuesta(centro[0], centro[2]) + 1.45, 0.01);
 const e = distanciaPintar(16 / 10, 65, { ancho: 3, alto: 1.9 }), a = puestoParaPintar(M, z.sitio, [55, 48], e), b = puestoParaPintar(PLANO, l.sitio, [55, 48], e);
 cerca(a.camara[1] - centro[1], b.camara[1] - l.sitio.y);
 assert.ok(a.camara[1] - centro[1] >= 0 && a.camara[1] - centro[1] < 1);
 cerca(a.mira[1], centro[1]);
 assert.deepEqual([a.pies, a.rumbo, a.camara[0], a.camara[2]], [b.pies, b.rumbo, b.camara[0], b.camara[2]]);
});

test('los tramos guardados en memoria no se mezclan entre un mundo en cuesta y otro llano', () => {
 paredParaPoster(M, [55, 48]);
 assert.equal(zonaParaPintar(PLANO, [55, 48], []) instanceof Object && 'terreno' in (zonaParaPintar(PLANO, [55, 48], []) as { sitio: { tramo: object } }).sitio.tramo, false);
});

// Por esto `ve` mira solo los edificios. Si cambian los datos o la esquina y esto falla, habrá que mirar también el suelo.
test('Malasaña: en la esquina, la cuesta no tapa a nadie de la patrulla', () => {
 const zona = zonaReal(), m = crearMundo(zona), t = terrenoDe(zona), c = zona.cruces.find(x => x.id === AJUSTES.esquina.cruce)!.p, r = rutaHasta(crearRed(zona), m, c)!;
 let n = 0;
 for (let x = -60; x <= 60; x += 6) for (let z = -60; z <= 60; z += 6) {
  const p: Punto = [c[0] + x, c[1] + z];
  if (!libre(m, p)) continue;
  for (let d = 0; d <= r.largo; d += 6) {
   const q = enRuta(r, d).p;
   if (!ve(m, q, p)) continue;
   n++;
   const a = t.cota(...q) + 1.1, b = t.cota(...p) + 1.6;
   for (let k = 0.05; k < 1; k += 0.05) assert.ok(a + (b - a) * k > t.cota(q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k), `${p} desde ${q}`);
  }
 }
 assert.ok(n > 300, String(n));
});

/** El servidor, con las mismas cuentas que la web. */
const laAcepta = (i: ReturnType<typeof indiceDe>, { tramo, s, y, ancho = 2, alto = 1.5 }: Sitio) => {
 const m = leerMarca({ tipo: 'trazo', id: idMarca('t'), pieza: idMarca('g'), edificio: tramo.edificio, tramo: tramo.indice, s, y, ancho, alto, color: '#16151c', grosor: 20, puntos: [0, 0] });
 return !!m && !!posicionDe(i, m);
};
test('niveles en cuesta: ninguno pasa del tejado, y donde la acera sube caben menos', () => {
 const tejado = M.terreno.base(E) + E.altura, indice = indiceDe({ edificios: [E], pegables: [], relieve: RELIEVE });
 let zonas = 0;
 for (const t of tramos(E, M.terreno)) {
  for (let s = 0; s <= t.largo; s += 0.25) {
   const n = nivelesDe(t, s), hueco = tejado - pieDe(t, s);
   assert.ok(n >= 1 && 0.5 + (n - 1) * 3.2 + 1.5 <= hueco + 1e-6 && 0.5 + n * 3.2 + 1.5 > hueco, `${t.indice} a ${s}: ${n}`);
   const p: Punto = [t.a[0] + ((t.b[0] - t.a[0]) / t.largo) * s + t.normal[0] * 1.5, t.a[1] + ((t.b[1] - t.a[1]) / t.largo) * s + t.normal[1] * 1.5];
   for (let nivel = 0; nivel <= n; nivel++) for (const fija of [false, true]) {
    const r = zonaParaPintar(M, p, [], undefined, Math.atan2(-t.normal[0], -t.normal[1]), fija, nivel);
    if (typeof r === 'string') continue;
    zonas++;
    assert.ok(pieDe(r.sitio.tramo, r.sitio.s) + r.sitio.y + r.sitio.alto! / 2 <= tejado + 1e-6, `${t.indice} a ${s}, nivel ${nivel}`);
    assert.ok(laAcepta(indice, r.sitio), `el servidor no la acepta: ${t.indice} a ${s}, nivel ${nivel}`);
   }
  }
 }
 assert.ok(zonas > 500, `${zonas}`);
 // Una pared cuesta arriba: de punta a punta la acera sube 5 m, y arriba caben menos.
 const larga = edificio('l', caja4(50, 50, 100, 60)), t = tramos(larga, M.terreno).find(x => x.normal[1] < -0.9)!, alto = t.a[0] > t.b[0] ? 0 : t.largo;
 assert.ok(pieDe(t, alto) > pieDe(t, t.largo - alto) + 4);
 assert.equal(nivelesDe(t, alto), 3); assert.equal(nivelesDe(t, t.largo - alto), 4);
});
test('niveles en Malasaña: el servidor acepta lo que propone la web en lo más alto, y nada por encima del tejado', () => {
 const zona = zonaReal(), m = crearMundo(zona), indice = indiceDe(zona);
 let miradas = 0, porCuesta = 0;
 for (let k = 0; k < zona.edificios.length; k += 23) for (const t of tramos(zona.edificios[k], m.terreno)) {
  if (t.largo < 3) continue;
  const s = t.largo / 2, nivel = nivelesDe(t, s) - 1, p: Punto = [(t.a[0] + t.b[0]) / 2 + t.normal[0] * 1.2, (t.a[1] + t.b[1]) / 2 + t.normal[1] * 1.2];
  const r = nivel < 1 ? 'lejos' : zonaParaPintar(m, p, [], undefined, Math.atan2(-t.normal[0], -t.normal[1]), false, nivel);
  if (typeof r === 'string') continue;
  const { sitio } = r, techo = m.terreno.base(zona.edificios.find(e => e.id === sitio.tramo.edificio)!) + sitio.tramo.altura, falta = techo - pieDe(sitio.tramo, sitio.s) - sitio.y - sitio.alto! / 2;
  miradas++;
  if (sitio.y + sitio.alto! / 2 > sitio.tramo.altura) porCuesta++;
  assert.ok(falta >= -1e-6, `${sitio.tramo.edificio}: ${falta}`);
  assert.ok(laAcepta(indice, sitio), `${sitio.tramo.edificio} ${sitio.tramo.indice} a ${sitio.y}`);
  assert.ok(!laAcepta(indice, { ...sitio, y: sitio.y + falta + 0.01 }), `${sitio.tramo.edificio}: por encima del tejado`);
 }
 assert.ok(miradas > 200 && porCuesta > 10, `${miradas}, ${porCuesta} por la cuesta`);
});
