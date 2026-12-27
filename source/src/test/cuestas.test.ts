// La POC en cuesta: el coche, los graffitis, la pared que se propone y la cámara de pintar siguen al terreno.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto, Relieve, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { Coche } from '../calle/coche.ts';
import { crearMundo, libre } from '../calle/mundo.ts';
import { enMundo, pieDe, tramos } from '../calle/pared.ts';
import { enRuta, type Ruta, ve } from '../calle/patrulla.ts';
import { Piezas } from '../calle/piezas.ts';
import { crearTerreno, terrenoDe } from '../calle/terreno.ts';
import { distanciaPintar, paredParaPoster, puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { ZONA_PRUEBA, caja4, edificio } from './zonaPrueba.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { zonaReal } from './zonaReal.ts';

/** 10 % hacia el este y 5 % hacia el norte, a 20 m sobre el cero. */
const cuesta = (x: number, z: number) => 20 + 0.1 * x - 0.05 * z;
const cotas: number[] = [];
for (let j = 0; j <= 30; j++) for (let i = 0; i <= 30; i++) cotas.push(Math.round(cuesta(-200 + i * 20, -200 + j * 20) * 100));
const RELIEVE: Relieve = { x0: -200, z0: -200, paso: 20, columnas: 31, nivel: 650, cotas };
const E = edificio('e', caja4(50, 50, 60, 60));
const LLANA: Zona = { ...ZONA_PRUEBA, limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]], edificios: [E], calles: [], pegables: [], aceras: [], peatonales: [] };
const M = crearMundo({ ...LLANA, relieve: RELIEVE }), PLANO = crearMundo(LLANA);
const RUTA: Ruta = { puntos: [[0, 45], [200, 45]], largo: 200, cruce: 55 };
const cerca = (a: number, b: number, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('coche: las cuatro ruedas tocan la calzada, hacia donde vaya', () => {
 const t = crearTerreno(RELIEVE);
 for (const rumbo of [0, 0.7, Math.PI / 2, Math.PI, -2]) {
  const c = new Coche('#1f3fae', t);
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

test('graffiti: guardado, sale a su altura sobre la acera', () => {
 const lienzo = () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) as unknown as HTMLCanvasElement;
 const raiz = new THREE.Group(), p = new Piezas(raiz, [E], () => {}, lienzo, M.terreno), t = tramos(E, M.terreno)[0];
 p.ver([55, 48]);
 p.poner([{ id: 'g1', edificio: 'e', tramo: 0, s: 5, y: 1.25, fecha: '2026-12-27T10:00:00.000Z', trazos: [] }]);
 cerca(raiz.children[0].position.y, pieDe(t, 5) + 1.25);
 cerca(raiz.children[0].position.y, cuesta(55, 50) + 1.25, 0.02);
});

test('póster propuesto: el mismo sitio que en llano, a su altura sobre la acera', () => {
 const r = paredParaPoster(M, [55, 48]), l = paredParaPoster(PLANO, [55, 48]);
 assert.ok(r && l);
 cerca(r.sitio.y, 1.5); cerca(r.sitio.s, l.sitio.s);
 cerca(enMundo(r.sitio.tramo, r.sitio.s, r.sitio.y, 0).centro[1], cuesta(55, 50) + 1.5, 0.03);
});

test('zona de pintar: el marco sube con la acera, y la cámara queda a su altura con el mismo puesto que en llano', () => {
 const [z, l] = [M, PLANO].map(m => zonaParaPintar(m, { ...RUTA }, [55, 45], [55, 48], []));
 assert.ok(typeof z === 'object' && typeof l === 'object');
 const { centro } = enMundo(z.sitio.tramo, z.sitio.s, z.sitio.y, 0);
 cerca(centro[1], cuesta(centro[0], centro[2]) + 1.25, 0.01);
 const e = distanciaPintar(16 / 10, 65), a = puestoParaPintar(M, RUTA, z.sitio, [55, 48], e), b = puestoParaPintar(PLANO, RUTA, l.sitio, [55, 48], e);
 cerca(a.camara[1], centro[1]);
 assert.deepEqual([a.pies, a.rumbo, a.camara[0], a.camara[2]], [b.pies, b.rumbo, b.camara[0], b.camara[2]]);
});

test('los tramos guardados en memoria no se mezclan entre un mundo en cuesta y otro llano', () => {
 paredParaPoster(M, [55, 48]);
 assert.equal(zonaParaPintar(PLANO, { ...RUTA }, [55, 45], [55, 48], []) instanceof Object && 'terreno' in (zonaParaPintar(PLANO, { ...RUTA }, [55, 45], [55, 48], []) as { sitio: { tramo: object } }).sitio.tramo, false);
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
