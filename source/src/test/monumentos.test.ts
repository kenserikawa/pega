// Los monumentos del barrio: cada uno en su sitio, esculpido entero, sin cerrar el paso y con latas en vez de espadas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { expandirVida } from '../../datos/lib/vida.ts';
import { BICIS } from '../calle/bicisMalasana.ts';
import { filtrarVida, obstaculosVida } from '../calle/mobiliario.ts';
import { geometriaMonumento, type Monumento, MONUMENTOS, Monumentos, obstaculosMonumentos, pisaMonumento } from '../calle/monumentos.ts';
import { crearMundo, estorbo, libre, moverCuerpo, ponerObstaculos, sobreCalzada } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { enLugar, ESCULTURAS, LUGARES, MUROS } from '../calle/soportes.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { LLANO } from '../calle/terreno.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS, MUROS), OBSTACULOS = obstaculosMonumentos(MONUMENTOS);
ponerObstaculos(M, OBSTACULOS);
const SIN_MUROS = crearMundo(Z, VALLAS, RECINTOS);
const VIDA = expandirVida(JSON.parse(readFileSync(new URL('../../../assets/zonas/malasana-vida.json', import.meta.url), 'utf8')));
const muneco = (() => { const g = Muneco.crear(new THREE.MeshToonMaterial()); let r = g.next(); while (!r.done) r = g.next(); return r.value; })();
const el = (id: string) => MONUMENTOS.find(m => m.id === id)!;
/** Un punto de las medidas del monumento, en el mundo. */
const en = (m: Monumento, x: number, z: number): Punto => [m.p[0] + x * Math.cos(m.rumbo) + z * Math.sin(m.rumbo), m.p[1] - x * Math.sin(m.rumbo) + z * Math.cos(m.rumbo)];
const formas = new Map(MONUMENTOS.map(m => [m.id, geometriaMonumento(m, muneco.gemelo(new THREE.MeshToonMaterial()))]));

test('monumentos: cada uno en la acera, dentro del barrio y lejos de las bicis', () => {
 assert.equal(new Set(MONUMENTOS.map(m => m.id)).size, MONUMENTOS.length);
 for (const m of MONUMENTOS) {
  // Julia se apoya en su muro: ahí no cabe quien anda, pero delante sí.
  const p = m.id === 'tras-julia' ? en(m, 0, 0.8) : m.p;
  assert.ok(libre(SIN_MUROS, p), `${m.id}: dentro de un edificio`);
  assert.ok(!sobreCalzada(M, m.p), `${m.id}: en la calzada`);
  for (const [x, z] of BICIS) assert.ok(!pisaMonumento(OBSTACULOS, [x, z], 1), `${m.id}: con una bici`);
 }
});
test('monumentos: la forma está entera, apoya en el suelo y sus normales miden 1', () => {
 for (const [id, g] of formas) {
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), n = pos.count;
  assert.equal(g.getAttribute('color').count, n, id);
  assert.ok(g.index!.count / 3 < 90_000, `${id}: ${g.index!.count / 3} triángulos`);
  for (let i = 0; i < g.index!.count; i++) assert.ok(g.index!.getX(i) < n, id);
  for (let i = 0; i < n; i++) {
   assert.ok(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i)), id);
   assert.ok(Math.abs(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) - 1) < 1e-3, `${id}: normal ${i}`);
  }
  g.computeBoundingBox();
  assert.ok(g.boundingBox!.min.y < 0.03 && g.boundingBox!.min.y > -0.7 && g.boundingBox!.max.y > 1.4, `${id}: de ${g.boundingBox!.min.y} a ${g.boundingBox!.max.y}`);
 }
});
test('Daoíz y Velarde llevan una lata cada uno, y una en alto', () => {
 const g = formas.get('daoiz-velarde')!, pos = g.getAttribute('position'), col = g.getAttribute('color'), rojo = new THREE.Color('#e0245e'), altos: number[] = [], lados: number[] = [];
 for (let i = 0; i < pos.count; i++) if (Math.abs(col.getX(i) - rojo.r) + Math.abs(col.getY(i) - rojo.g) + Math.abs(col.getZ(i) - rojo.b) < 1e-3) { altos.push(pos.getY(i)); lados.push(pos.getX(i)); }
 assert.ok(Math.max(...altos) > 4.6, `la de Velarde, a ${Math.max(...altos)} m`);
 assert.ok(Math.min(...altos) < 3.8 && Math.min(...lados) < -0.8, 'la de Daoíz, baja y a su derecha');
});
test('monumentos: se choca con ellos, se pasa por debajo del arco y Julia deja libre la acera', () => {
 const andar = (desde: Punto, hasta: Punto) => { let p = desde; for (let i = 0; i < 200; i++) { const d = Math.hypot(hasta[0] - p[0], hasta[1] - p[1]); if (d < 0.1) break; const k = Math.min(0.1, d) / d; p = moverCuerpo(M, p, [(hasta[0] - p[0]) * k, (hasta[1] - p[1]) * k]); } return p; };
 const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
 const arco = el('arco-monteleon'), d = el('daoiz-velarde');
 assert.ok(lejos(andar(en(arco, 0, 2.6), en(arco, 0, -3)), en(arco, 0, -3)) < 0.2, 'el hueco del arco está abierto');
 assert.ok(lejos(andar(en(arco, 3.1, 3), en(arco, 3.1, 0)), en(arco, 3.1, 0)) > 1, 'la pata, no');
 assert.ok(estorbo(M, d.p, 0) && lejos(andar(en(d, 0, 2.5), d.p), d.p) > 1);
 const j = el('tras-julia');
 assert.ok(!estorbo(M, en(j, 0, 0.8), 0.3));
});
test('monumentos: lo que OpenStreetMap pone encima se quita, y es muy poco', () => {
 const v = filtrarVida(VIDA, p => !pisaMonumento(OBSTACULOS, p)), n = obstaculosVida(VIDA).length - obstaculosVida(v).length;
 assert.equal(v.fuentes.length, VIDA.fuentes.length - 1, 'la de los Afligidos ya es una fuente entera');
 assert.ok(n <= 3, `${n} de menos`);
});
test('Monumentos: se esculpen de uno en uno al acercarse y desde el aire no se ven', () => {
 const x = new Monumentos(MONUMENTOS, LLANO), p = en(el('daoiz-velarde'), 0, 6);
 assert.equal(x.trabajar(p, null), false);
 assert.equal(x.listaEn(p), false);
 let n = 0;
 while (x.trabajar(p, muneco)) assert.ok(++n < 12);
 assert.ok(n >= 3 && n < MONUMENTOS.length, `${n} alrededor de la plaza`);
 assert.equal(x.raiz.children.length, n);
 assert.ok(x.listaEn(p));
 x.ver(p);
 assert.ok(x.raiz.visible && x.raiz.getObjectByName('daoiz-velarde')!.visible);
 x.ver(null);
 assert.equal(x.raiz.visible, false);
 while (x.trabajar(null, muneco)) assert.ok(++n < 12);
 assert.equal(x.raiz.children.length, MONUMENTOS.length, 'desde el aire, poco a poco, todos');
 x.destruir();
});
