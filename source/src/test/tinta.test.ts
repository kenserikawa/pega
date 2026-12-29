// El presupuesto de tinta: las fachadas no gastan más trazos ni más cristales que el dibujo anterior, en el barrio entero,
// y nada de lo que dibujan se sale de su pared.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { METROS_POR_PORTAL, vanosDe } from '../calle/casas.ts';
import { agrupar } from '../calle/geometria.ts';
import { ALTURA_PLANTA, terrenoDe } from '../calle/terreno.ts';
import { crearCristales, crearTrazos, cristalesFachada, type Fachada, fachadasACalle, FUERA, trazosFachada } from '../calle/trazos.ts';
import { zonaReal } from './zonaReal.ts';

const zona = zonaReal();
/** Lo que gastaba el dibujo anterior (b2d80ff) con esta misma zona: de ahí no se pasa. */
const ANTES = { llano: { trazos: 798866, cristales: 124533 }, relieve: { trazos: 803096, cristales: 125238 } };
const CASOS = {
 llano: fachadasACalle(zona.edificios, zona.calles),
 relieve: fachadasACalle(zona.edificios, zona.calles, terrenoDe(zona)),
};
const largo = (f: Fachada) => Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);

for (const caso of ['llano', 'relieve'] as const)
 test(`presupuesto de tinta (${caso}): ni un trazo ni un cristal más que antes en todo el barrio`, () => {
  let trazos = 0, cristales = 0;
  for (const f of CASOS[caso]) { trazos += trazosFachada(f).length / 6; cristales += cristalesFachada(f).length; }
  const cambio = (ahora: number, antes: number) => `${ahora} (${((ahora / antes - 1) * 100).toFixed(1)} %)`;
  console.log(`# tinta (${caso}): ${cambio(trazos, ANTES[caso].trazos)} trazos y ${cambio(cristales, ANTES[caso].cristales)} cristales`);
  assert.ok(trazos <= ANTES[caso].trazos, `${trazos} trazos: antes eran ${ANTES[caso].trazos}`);
  assert.ok(cristales <= ANTES[caso].cristales, `${cristales} cristales: antes eran ${ANTES[caso].cristales}`);
 });

test('cada casa con fachada a la calle tiene su portal, y uno más por cada 35 m', () => {
 const casas = new Map<number, Fachada[]>();
 for (const f of CASOS.llano) casas.set(f.casa.semilla, [...(casas.get(f.casa.semilla) ?? []), f]);
 assert.ok(casas.size > 1500, `${casas.size} casas`);
 let portales = 0;
 for (const fachadas of casas.values()) {
  const metros = fachadas.reduce((a, f) => a + largo(f), 0), tocan = fachadas.reduce((a, f) => a + f.portales, 0);
  assert.equal(tocan, Math.max(1, Math.round(metros / METROS_POR_PORTAL)));
  const hay = fachadas.reduce((a, f) => a + vanosDe(f).filter(v => v.bajo === 'portal').length, 0);
  assert.ok(hay >= 1, 'una casa sin portal');
  portales += hay;
  for (const f of fachadas) assert.equal(f.casa, fachadas[0].casa, 'las fachadas de una casa comparten estilo');
 }
 const vanos = CASOS.llano.reduce((a, f) => a + vanosDe(f).length, 0);
 assert.ok(portales < vanos * 0.2, `${portales} portales en ${vanos} vanos: ya no hay una puerta en cada vano`);
});

for (const caso of ['llano', 'relieve'] as const)
 test(`nada se sale de su pared (${caso}): ni por los lados, ni bajo la acera, ni por encima del tejado`, () => {
  for (const f of CASOS[caso]) {
   const L = largo(f), u0 = (f.b[0] - f.a[0]) / L, u1 = (f.b[1] - f.a[1]) / L, base = f.cuesta?.base ?? 0, techo = base + f.plantas * ALTURA_PLANTA;
   let suelo = 0;
   if (f.cuesta) { suelo = Infinity; for (let s = 0; s <= L; s += 0.25) suelo = Math.min(suelo, f.cuesta.terreno.cota(f.a[0] + u0 * s, f.a[1] + u1 * s)); suelo = Math.min(suelo, f.cuesta.terreno.cota(f.b[0], f.b[1])); }
   const donde = () => `fachada de ${L.toFixed(1)} m y ${f.plantas} plantas en ${f.a}`;
   const t = trazosFachada(f);
   assert.ok(t.length > 0, `sin trazos: ${donde()}`);
   for (let i = 0; i < t.length; i += 3) {
    const x = t[i] - f.a[0], z = t[i + 2] - f.a[1], s = x * u0 + z * u1, y = t[i + 1];
    assert.ok(Number.isFinite(s) && Number.isFinite(y), `trazo no finito: ${donde()}`);
    assert.ok(Math.abs(x * f.normal[0] + z * f.normal[1] - FUERA) < 1e-6, `trazo fuera del plano: ${donde()}`);
    assert.ok(s >= -0.01 && s <= L + 0.01, `trazo en s = ${s}: ${donde()}`);
    assert.ok(y >= suelo - 0.05 && y <= techo + 1e-6, `trazo a ${y} m (suelo ${suelo}, tejado ${techo}): ${donde()}`);
   }
   for (const c of cristalesFachada(f)) {
    assert.ok([c.s0, c.s1, c.y0, c.y1].every(Number.isFinite) && c.s1 - c.s0 > 0.3 && c.y1 - c.y0 > 0.3, `cristal sin tamaño: ${donde()}`);
    assert.ok(c.s0 >= -0.01 && c.s1 <= L + 0.01 && c.y0 >= suelo - 0.05 && c.y1 <= techo + 1e-6, `cristal fuera: ${donde()}`);
   }
  }
 });

test('planta baja: a la altura del spray (0,5 a 2,4 m) los machones llevan zócalo y, según la casa, junta, ladrillo o azulejo', () => {
 const cerca = (x: number, y: number) => Math.abs(x - y) < 1e-6;
 let conZocalo = 0, comerciales = 0, largas = 0;
 const estilos = { junta: 0, ladrillo: 0, azulejo: 0, liso: 0 };
 for (const f of CASOS.llano) {
  const t = trazosFachada(f), n = vanosDe(f).length;
  let zocalo = false, junta = false, ladrillo = false, azulejo = false;
  for (let i = 0; i < t.length; i += 6) {
   const y0 = t[i + 1], y1 = t[i + 4], horizontal = cerca(y0, y1), l = Math.hypot(t[i + 3] - t[i], t[i + 5] - t[i + 2]);
   if (horizontal && cerca(y0, 0.5)) zocalo = true;
   if (!horizontal && l < 1e-6 && cerca(Math.max(y0, y1), 2.6) && (cerca(Math.min(y0, y1), 0.5) || cerca(Math.min(y0, y1), 0.9))) junta = true;
   if (horizontal && cerca(y0, 1.4) && cerca(l, 0.3)) ladrillo = true;
   if (horizontal && cerca(y0, 1.3)) azulejo = true;
  }
  if (f.casa.comercial) { comerciales++; if (zocalo) conZocalo++; } else assert.ok(!zocalo, 'las viviendas ya llevan su zócalo en cada ventana');
  if (n < 3) continue;
  largas++;
  estilos[junta ? 'junta' : ladrillo ? 'ladrillo' : azulejo ? 'azulejo' : 'liso']++;
 }
 assert.ok(conZocalo > comerciales * 0.9, `${conZocalo} de ${comerciales} fachadas comerciales con zócalo`);
 for (const [k, v] of Object.entries(estilos)) assert.ok(v > largas * 0.08, `${k}: ${v} de ${largas}`);
});

test('misma zona, mismos trazos', () => {
 const otra = fachadasACalle(zona.edificios, zona.calles);
 assert.equal(otra.length, CASOS.llano.length);
 for (let i = 0; i < otra.length; i += 37) assert.deepEqual(trazosFachada(otra[i]), trazosFachada(CASOS.llano[i]));
});

test('crearTrazos y crearCristales llevan lo mismo que trazosFachada y cristalesFachada, trozo a trozo', () => {
 const material = new LineMaterial();
 let trozos = 0;
 for (const [k, g] of agrupar(CASOS.llano, f => [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2], 200)) {
  const lineas = crearTrazos(g, material), puntos = (lineas.geometry.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute).data.array;
  const esperado = Float32Array.from(g.flatMap(trazosFachada));
  assert.equal(lineas.geometry.instanceCount, esperado.length / 6, `trazos ${k}`);
  assert.ok(Buffer.from(puntos.buffer, puntos.byteOffset, puntos.byteLength).equals(Buffer.from(esperado.buffer)), `trazos ${k}`);
  assert.equal(crearCristales(g, new THREE.MeshBasicMaterial()).geometry.getAttribute('position').count, 4 * g.reduce((a, f) => a + cristalesFachada(f).length, 0), `cristales ${k}`);
  trozos++;
 }
 assert.ok(trozos > 10);
});
