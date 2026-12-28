import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camaraDetras, encuadreCaida, miradaCaida } from '../calle/camara.ts';
import { alturaSuelo, apartar, crearMundo } from '../calle/mundo.ts';
import type { Punto } from '../../datos/lib/tipos.ts';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(zonaReal()), E = encuadreCaida(1.6);
const pies = (p: Punto): [number, number, number] => [p[0], alturaSuelo(M, p), p[1]];

test('la cámara de la caída siempre encuentra sitio, también pegado a una fachada y al doblar una esquina', () => {
 // En la calle de Antonio Grilo, el cuerpo cruza la calzada, dobla la esquina y se queda contra la pared.
 const camino: Punto[] = [[75.5, 215], [71.7, 215.1], [69, 213.1], [67.5, 212.1], [66.5, 211.5]];
 for (let r = 0; r < 6.2; r += 0.7) {
  let meta = { rumbo: r, cabeceo: -0.35 };
  for (let k = 0; k < camino.length; k++) {
   const p = apartar(M, camino[k], camino[k], 0.3), q = camino[Math.min(k + 1, camino.length - 1)], luego = apartar(M, q, q, 0.3);
   meta = miradaCaida(M, pies(p), pies(luego), meta, meta, E);
   const { distancia } = camaraDetras(M, pies(p), meta.rumbo, meta.cabeceo, E);
   assert.ok(distancia > 2.5, `desde ${r.toFixed(1)}, en ${p.map(x => x.toFixed(1))}: ${distancia.toFixed(1)} m`);
  }
 }
});
test('la cámara de la caída no se mueve si ya tiene sitio', () => {
 const p = pies([75.6, 215]), meta = { rumbo: 0.3, cabeceo: -0.35 };
 assert.equal(miradaCaida(M, p, p, meta, meta, E), meta);
});
