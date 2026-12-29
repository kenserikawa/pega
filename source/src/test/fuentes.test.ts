// Las fuentes ornamentales: en su sitio, sin pisar la calzada ni las casas, y pegadas al suelo aunque haya cuesta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { BICIS } from '../calle/bicisMalasana.ts';
import { CHORROS, FUENTES } from '../calle/fuentes.ts';
import { filtrarVida } from '../calle/mobiliario.ts';
import { geometriaMonumento, type Monumento, MONUMENTOS, obstaculosMonumentos, pisaMonumento } from '../calle/monumentos.ts';
import { crearMundo, estorbo, libre, moverCuerpo, ponerObstaculos, sobreCalzada } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { zonaReal } from './zonaReal.ts';

const M = crearMundo(zonaReal(), VALLAS, RECINTOS), OBSTACULOS = obstaculosMonumentos(FUENTES);
const VIDA = expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8')));
const muneco = (() => { const g = Muneco.crear(new THREE.MeshToonMaterial()); let r = g.next(); while (!r.done) r = g.next(); return r.value; })();
const en = (m: Monumento, x: number, z: number): Punto => [m.p[0] + x * Math.cos(m.rumbo) + z * Math.sin(m.rumbo), m.p[1] - x * Math.sin(m.rumbo) + z * Math.cos(m.rumbo)];
const forma = (m: Monumento, cota?: (x: number, z: number) => number) => geometriaMonumento(m, muneco.gemelo(new THREE.MeshToonMaterial()), cota);

test('fuentes: toda su planta está fuera de las casas y de la calzada', () => {
 assert.equal(new Set([...MONUMENTOS, ...FUENTES].map(m => m.id)).size, MONUMENTOS.length + FUENTES.length);
 for (const m of FUENTES) {
  const pos = forma(m).getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
   const p = en(m, pos.getX(i), pos.getZ(i));
   assert.ok(libre(M, p) && !sobreCalzada(M, p), `${m.id}: ${p}`);
  }
 }
});
test('fuentes: la forma está entera, con normales de 1 y pocos triángulos', () => {
 for (const m of FUENTES) {
  const g = forma(m), pos = g.getAttribute('position'), nor = g.getAttribute('normal');
  assert.ok(g.index!.count / 3 < 40_000, `${m.id}: ${g.index!.count / 3} triángulos`);
  for (let i = 0; i < pos.count; i++) assert.ok(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i)) && Math.abs(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) - 1) < 1e-3, `${m.id}: ${i}`);
 }
});
test('fuentes: en cuesta el pilón queda por encima del suelo y sin huecos debajo', () => {
 const cuesta = (x: number) => x * 0.05;
 for (const m of FUENTES.filter(f => f.id !== 'torres-acosta')) {
  const g = forma(m, cuesta);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  assert.ok(min.y < cuesta(min.x) && max.y > cuesta(max.x) + 0.4, m.id);
 }
 const pos = forma(FUENTES.find(f => f.id === 'torres-acosta')!, cuesta).getAttribute('position');
 for (const [x, z] of CHORROS) {
  const ys = Array.from({ length: pos.count }, (_, i) => i).filter(i => Math.hypot(pos.getX(i) - x, pos.getZ(i) - z) < 0.25).map(i => pos.getY(i));
  assert.ok(Math.min(...ys) < cuesta(x) && Math.max(...ys) > cuesta(x) + 1, `chorro ${x}, ${z}`);
 }
});
test('fuentes: se choca con los pilones, y por los chorros de Torres Acosta se pasa', () => {
 const v = filtrarVida(VIDA, p => !pisaMonumento(OBSTACULOS, p));
 assert.equal(v.fuentes.length, VIDA.fuentes.length - 2, 'las de Bauer y San Vicente Ferrer ya no salen como fuentes de beber');
 assert.deepEqual([v.arboles, v.bancos, v.bicis].map(x => x.length), [VIDA.arboles, VIDA.bancos, VIDA.bicis].map(x => x.length));
 const mundo = crearMundo(zonaReal(), VALLAS, RECINTOS);
 ponerObstaculos(mundo, OBSTACULOS);
 for (const m of FUENTES) {
  for (const [x, z] of BICIS) assert.ok(!pisaMonumento(OBSTACULOS, [x, z], 1), `${m.id}: con una bici`);
  if (m.id !== 'torres-acosta') { assert.ok(estorbo(mundo, m.p, 0), m.id); continue; }
  let p = en(m, -2, -8);
  for (let i = 0; i < 100; i++) p = moverCuerpo(mundo, p, [0.02, 0.1]);
  assert.ok(Math.hypot(p[0] - m.p[0], p[1] - m.p[1] - 2) < 0.3, `${p}`);
 }
});
