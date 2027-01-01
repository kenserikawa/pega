// Las dos formas de las escaleras de incendios: en zigzag con rellanos y vertical, de gato. Por dónde se sube, lo que ocupan en la fachada y su dibujo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { camaraDetras, encuadrePara, hombroEscalera } from '../calle/camara.ts';
import { Escaleras } from '../calle/dibujoVertical.ts';
import { medidas } from '../calle/graffiti.ts';
import { alturaSuelo, crearMundo, type Mundo } from '../calle/mundo.ts';
import { franjasDe, sitioTocado, enMundo, type Tramo, tramos } from '../calle/pared.ts';
import { poseEscalera, poseEscalones, poseReposo, poseSubida } from '../calle/poses.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { fotoPolicia } from '../calle/red/fotoPolicia.ts';
import { MUROS } from '../calle/soportes.ts';
import { alturasRellano, anclajeAMano, crearEscalera, darMediaVuelta, EN_ESCALERA, enEscalera, enTramo, type Escalera, nivelesDe, pasoSubida, ponerEscaleras, posturaSubida, type Subida } from '../calle/vertical.ts';
import { puestoParaPintar, zonaParaPintar } from '../calle/zonas.ts';
import { zonaReal } from './zonaReal.ts';

const V = AJUSTES.vertical, { fondo, ancho, libre: LIBRE, canto } = V.rellano, REAL = zonaReal(), BARRIO = crearMundo(REAL, VALLAS, RECINTOS, MUROS);
const EDIFICIO = new Map(REAL.edificios.map(e => [e.id, e]));
ponerEscaleras(BARRIO, V.escaleras.flatMap(x => tramos(EDIFICIO.get(x.edificio)!, BARRIO.terreno)));
const TODAS = BARRIO.escaleras!, ZIGZAG = TODAS.filter(e => e.tipo === 'zigzag'), GATO = TODAS.filter(e => e.tipo === 'vertical');
/** Dónde queda un punto respecto a la escalera: a lo largo de la pared desde su centro, y hacia fuera. */
function respecto(e: Escalera, [x, z]: Punto): { x: number; fuera: number } {
 const { a, b, largo, normal: n } = e.tramo, dx = x - a[0], dz = z - a[1];
 return { x: (dx * (b[0] - a[0]) + dz * (b[1] - a[1])) / largo - e.s, fuera: dx * n[0] + dz * n[1] };
}
const DT = 1 / 60;
function recorrer(e: Escalera, sube: boolean) {
 const x: Subida = { e, sube, t: 0 }, pasos: { p: Punto; y: number; acaba: boolean; x: number; fuera: number; rumbo: number }[] = [];
 while (!pasos.at(-1)?.acaba && pasos.length < 6000) { const q = pasoSubida(x, DT); pasos.push({ ...q, ...respecto(e, q.p), rumbo: posturaSubida(x).rumbo }); }
 return pasos;
}
const giro = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('Reparto por defecto: hasta tres plantas, vertical; más altos, en zigzag', () => {
 for (const x of V.escaleras) assert.equal(x.tipo, EDIFICIO.get(x.edificio)!.plantas <= 3 ? 'vertical' : 'zigzag', x.edificio);
 assert.deepEqual(TODAS.map(e => e.tipo), V.escaleras.map(x => x.tipo));
 assert.ok(ZIGZAG.length && GATO.length);
});
test('Rellanos: uno por planta contando desde el tejado, y el de abajo deja pasar por la acera', () => {
 assert.deepEqual(alturasRellano(16).map(y => Math.round(y * 10) / 10), [3.2, 6.4, 9.6, 12.8, 16]);
 for (const e of ZIGZAG) {
  const alto = e.yArriba - e.yPie, l = alturasRellano(alto);
  assert.equal(l.at(-1), alto);
  for (let k = 2; k < l.length; k++) assert.ok(Math.abs(l[k] - l[k - 1] - V.planta) < 1e-9, `${l}`);
  if (l[0] !== V.rellano.minimo) assert.ok(Math.abs(l[1] - l[0] - V.planta) < 1e-9);
  // Lo que queda libre debajo, en todo su ancho: la acera va en cuesta.
  for (let x = -ancho / 2; x <= ancho / 2; x += 0.25) for (const f of [0.1, fondo]) assert.ok(e.yPie + l[0] - canto - alturaSuelo(BARRIO, enTramo(e.tramo, e.s + x, f)) >= LIBRE, `${e.tramo.edificio} en ${x}`);
 }
});
test('Subida: del pie al tejado y vuelta, sin saltos, en lo que tardaba', () => {
 for (const e of TODAS) for (const sube of [true, false]) {
  const pasos = recorrer(e, sube), fin = pasos.at(-1)!;
  assert.ok(Math.abs(pasos.length * DT - (e.yArriba - e.yPie) / V.sube) <= 1.01 * DT, `${pasos.length * DT} s`);
  assert.deepEqual([fin.p, fin.y], sube ? [e.arriba, e.yArriba] : [e.pie, e.yPie]);
  let antes = { p: sube ? e.pie : e.arriba, y: sube ? e.yPie : e.yArriba };
  for (const q of pasos) {
   assert.ok(sube ? q.y >= antes.y - 1e-9 : q.y <= antes.y + 1e-9);
   assert.ok(Math.hypot(q.p[0] - antes.p[0], q.p[1] - antes.p[1], q.y - antes.y) < 0.08, 'un salto');
   if (q.fuera < 0) assert.ok(q.y >= e.yArriba - 1e-9, 'por dentro del edificio');
   antes = q;
  }
 }
});
test('Zigzag: va y vuelve entre rellanos, los cruza todos andando y no se sale de ellos', () => {
 for (const e of ZIGZAG) {
  const pasos = recorrer(e, true), rellanos = alturasRellano(e.yArriba - e.yPie);
  const llano = (alto: number) => pasos.filter(q => Math.abs(q.y - e.yPie - alto) < 1e-6 && q.fuera > 0);
  for (const alto of rellanos) assert.ok(llano(alto).length >= 5, `rellano a ${alto}`);
  // De un rellano al siguiente cambia de lado.
  const lados = rellanos.map(alto => Math.sign(llano(alto)[0].x));
  lados.reduce((a, b) => (assert.equal(b, -a), b));
  for (const q of pasos) {
   assert.ok(Math.abs(q.x) <= ancho / 2 - 0.2, `a ${q.x} del centro`);
   if (q.y < e.yArriba - 1e-6) assert.ok(q.fuera > 0.2 && q.fuera < fondo - 0.2, `a ${q.fuera} de la pared`);
  }
 }
});
test('Zigzag: mira hacia donde va, también bajando', () => {
 for (const sube of [true, false]) {
  const pasos = recorrer(ZIGZAG[0], sube);
  for (let k = 1; k < pasos.length - 1; k++) {
   const v: Punto = [pasos[k].p[0] - pasos[k - 1].p[0], pasos[k].p[1] - pasos[k - 1].p[1]];
   if (Math.hypot(...v) > 1e-3 && giro(pasos[k].rumbo, pasos[k - 1].rumbo) < 1e-9) assert.ok(giro(pasos[k].rumbo, Math.atan2(v[0], v[1])) < 1e-6);
  }
 }
});
test('Vertical: recta, sin apartarse del centro y de cara a la pared', () => {
 for (const e of GATO) for (const sube of [true, false]) {
  const en = recorrer(e, sube).filter(q => q.y > e.yPie + 1e-6 && q.y < e.yArriba - 1e-6);
  assert.ok(en.length > 100);
  for (const q of en) { assert.ok(Math.abs(q.x) < 1e-9 && Math.abs(q.fuera - en[0].fuera) < 1e-9); assert.ok(giro(q.rumbo, e.rumbo) < 1e-9); }
 }
});
test('Media vuelta a medio camino: se queda en el sitio, en los dos tipos', () => {
 for (const e of [ZIGZAG[0], GATO[0]]) for (let t = 0.6; t < 6; t += 0.37) {
  const x: Subida = { e, sube: true, t }, a = pasoSubida(x, 0);
  darMediaVuelta(x);
  const b = pasoSubida(x, 0);
  assert.ok(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.y - b.y) < 1e-9);
 }
});
test('En todo el recorrido se sabe que está en su escalera', () => {
 for (const e of TODAS) for (const q of recorrer(e, true)) if (q.y > e.yPie + V.apoyo && q.y < e.yArriba - 1e-6) assert.equal(enEscalera(BARRIO, q.p, q.y), e);
});

// ---------- la franja de fachada ----------

const solapa = (t: Tramo, s: number, mide: number) => franjasDe(BARRIO, t).some(([a, b]) => s + mide / 2 > a + 1e-6 && s - mide / 2 < b - 1e-6);
test('La franja cubre el rellano entero con margen, y cabe en la fachada', () => {
 for (const e of TODAS) {
  const [[a, b]] = franjasDe(BARRIO, e.tramo);
  assert.ok(a >= 0 && b <= e.tramo.largo);
  if (e.tipo === 'zigzag') assert.ok(b - a >= ancho + 0.4);
 }
});
test('En las dieciocho hay dónde colgarse y pintar a los dos lados, y nada pisa la franja', () => {
 for (const e of TODAS) {
  const t = e.tramo, fuera = Math.atan2(t.normal[0], t.normal[1]), lados = [0, 0];
  for (let s = 0.25; s < t.largo; s += 0.5) {
   const a = anclajeAMano(BARRIO, enTramo(t, s, -0.6), e.yArriba, fuera);
   if (a && a.tramo.indice === t.indice && a.tramo.edificio === t.edificio) {
    assert.ok(!solapa(t, a.s, 0) && Math.abs(a.s - e.s) - 0.25 >= (e.tipo === 'zigzag' ? ancho / 2 : 0.3), `anclaje a ${a.s}`);
    const n = nivelesDe(t, a.s), cerca = Math.abs(a.s - e.s) < 5;
    let pinta = 0;
    for (let k = 0; k < n; k++) {
     const z = zonaParaPintar(BARRIO, enTramo(t, a.s, 0.45), [], undefined, e.rumbo, false, k);
     if (typeof z === 'string') continue;
     pinta++;
     assert.ok(z.sitio.tramo.indice !== t.indice || !solapa(t, z.sitio.s, medidas(z.sitio).ancho), `nivel ${k}, zona a ${z.sitio.s}`);
     // Y el cuerpo, al pintar colgado, no se mete entre los hierros.
     if (cerca) assert.ok(!solapa(t, respecto(e, puestoParaPintar(BARRIO, z.sitio, enTramo(t, a.s, 0.45), 4, e.yPie + k * V.planta + 0.01).pies).x + e.s, 0.4), `nivel ${k}: el cuerpo`);
    }
    if (n && pinta === n) lados[a.s > e.s ? 1 : 0]++;
   }
   const calle = zonaParaPintar(BARRIO, enTramo(t, s, 2), [], undefined, e.rumbo);
   if (typeof calle !== 'string' && calle.sitio.tramo.indice === t.indice) assert.ok(!solapa(t, calle.sitio.s, medidas(calle.sitio).ancho));
  }
  assert.ok(lados[0] && lados[1], `${t.edificio}: ${lados}`);
 }
});
test('Pósters: tocando en la franja, se corren al lado', () => {
 for (const e of TODAS) for (const x of [-1, -0.3, 0, 0.3, 1]) for (const tam of [undefined, 'p', 'g'] as const) {
  const t = e.tramo, r = sitioTocado(BARRIO, enTramo(t, e.s + x, 2), enMundo(t, e.s + x, 1.5, 0).centro, t.normal, tam);
  assert.ok(r && typeof r !== 'string', `${r}`);
  assert.ok(r.tramo.indice === t.indice && !solapa(t, r.s, tam === 'g' ? 1.2 : tam ? 0.3 : 0.6), `a ${r.s - e.s}`);
 }
});

// ---------- el dibujo ----------

const caras = (m: THREE.InstancedMesh) => m.geometry.getAttribute('position').count / 3;
/** Los triángulos de una escalera ya puestos en su sitio, en x (a lo largo), fuera y alto. */
function puestos(e: Escalera): { x: number; fuera: number; alto: number }[][] {
 const d = new Escaleras([e]), r: { x: number; fuera: number; alto: number }[][] = [], mat = new THREE.Matrix4(), v = new THREE.Vector3();
 for (const m of d.mallas) for (let k = 0; k < m.count; k++) {
  m.getMatrixAt(k, mat);
  const g = m.geometry.getAttribute('position');
  for (let i = 0; i < g.count; i += 3) r.push([0, 1, 2].map(j => { v.fromBufferAttribute(g, i + j).applyMatrix4(mat); return { ...respecto(e, [v.x, v.z]), alto: v.y - e.yPie }; }));
 }
 d.dispose();
 return r;
}
test('El dibujo: instanciado, un dibujo más por tipo como mucho, y menos de 1.200 triángulos', () => {
 const d = new Escaleras(TODAS);
 assert.ok(d.mallas.length <= 3, `${d.mallas.length} dibujos`);
 assert.ok(d.mallas.every(m => m.isInstancedMesh && caras(m) > 0));
 for (const e of TODAS) assert.ok(puestos(e).length < 1200, `${puestos(e).length} triángulos`);
 d.dispose();
});
test('El dibujo: suelo de 1 × 2,5 m en cada rellano, menos el hueco por el que se sube', () => {
 const area = (t: { x: number; fuera: number }[]) => Math.abs((t[1].x - t[0].x) * (t[2].fuera - t[0].fuera) - (t[2].x - t[0].x) * (t[1].fuera - t[0].fuera)) / 2;
 for (const e of ZIGZAG) {
  const l = puestos(e);
  assert.ok(Math.min(...l.flat().map(v => v.alto)) > -1e-3);
  for (const alto of alturasRellano(e.yArriba - e.yPie)) {
   const suelo = l.filter(t => t.every(v => Math.abs(v.alto - alto) < 1e-3) && area(t) > 0.05), todos = suelo.flat();
   assert.ok(suelo.reduce((a, t) => a + area(t), 0) > 1.7, `a ${alto}`);
   const mide = (k: 'x' | 'fuera') => Math.max(...todos.map(v => v[k])) - Math.min(...todos.map(v => v[k]));
   assert.ok(Math.abs(mide('x') - ancho) < 1e-3 && Math.abs(mide('fuera') - fondo) < 1e-3);
   // Por arriba y por abajo: el suelo tiene canto.
   assert.ok(l.some(t => t.every(v => v.alto < alto - 0.05 && v.alto > alto - 0.25) && area(t) > 0.05));
  }
 }
});
test('El dibujo: el cuerpo no atraviesa el suelo de ningún rellano', () => {
 for (const e of ZIGZAG) {
  const suelos = puestos(e).filter(t => Math.max(...t.map(v => v.alto)) - Math.min(...t.map(v => v.alto)) < 1e-6 && Math.max(...t.map(v => v.x)) - Math.min(...t.map(v => v.x)) > 0.28);
  const dentro = (t: { x: number; fuera: number }[], x: number, f: number) => { const s = t.map((a, i) => { const b = t[(i + 1) % 3]; return (b.x - a.x) * (f - a.fuera) - (b.fuera - a.fuera) * (x - a.x); }); return s.every(v => v > 1e-9) || s.every(v => v < -1e-9); };
  for (const q of recorrer(e, true)) for (const t of suelos) { const d = t[0].alto - (q.y - e.yPie); if (d > 0.3 && d < 1.5) assert.ok(!dentro(t, q.x, q.fuera), `a ${q.x}, ${q.y - e.yPie}: suelo a ${d}`); }
 }
});
test('El dibujo: por debajo de 2,2 m sobre la acera solo está el tramo que llega a ella', () => {
 for (const e of TODAS) for (const v of puestos(e).flat()) {
  if (e.tipo === 'vertical' || (Math.abs(v.x) < EN_ESCALERA.lado + 0.01 && v.fuera < fondo / 2 + 0.02)) continue; // los peldaños de abajo y su pasamanos
  const libre = e.yPie + v.alto - alturaSuelo(BARRIO, enTramo(e.tramo, e.s + v.x, Math.max(0.05, v.fuera)));
  assert.ok(libre >= LIBRE - 1e-3, `${e.tramo.edificio}: a ${libre} m de la acera, en ${v.x}, ${v.fuera}`);
 }
});
test('El dibujo: en los rellanos los pies van siempre por el suelo, no por el hueco, también al pasar al tejado', () => {
 for (const e of ZIGZAG) {
  const l = puestos(e), altos = alturasRellano(e.yArriba - e.yPie);
  const pisa = (t: { x: number; fuera: number }[], x: number, f: number) => { const s = t.map((a, i) => { const b = t[(i + 1) % 3], dx = b.x - a.x, df = b.fuera - a.fuera; return (dx * (f - a.fuera) - df * (x - a.x)) / Math.hypot(dx, df); }); return s.every(v => v > -5e-3) || s.every(v => v < 5e-3); };
  for (const sube of [true, false]) for (const q of recorrer(e, sube)) {
   const alto = altos.find(a => Math.abs(q.y - e.yPie - a) < 1e-6);
   if (alto === undefined || q.fuera <= 0) continue;
   assert.ok(l.some(t => t.every(v => Math.abs(v.alto - alto) < 1e-3) && Math.max(...t.map(v => v.fuera)) - Math.min(...t.map(v => v.fuera)) > 0.2 && pisa(t, q.x, q.fuera)), `${sube ? 'subiendo' : 'bajando'}, a ${alto}: sin suelo en ${q.x}, ${q.fuera}`);
  }
 }
});
test('El dibujo: la vertical, pegada a la pared, de la acera al tejado', () => {
 for (const e of GATO) {
  const l = puestos(e).flat(), alto = e.yArriba - e.yPie;
  assert.ok(Math.abs(Math.min(...l.map(v => v.alto))) < 0.02 && Math.abs(Math.max(...l.map(v => v.alto)) - alto) < 0.02);
  assert.ok(l.every(v => Math.abs(v.x) < 0.35 && v.fuera > -1e-3 && v.fuera < 0.3));
 }
});

// ---------- cómo se ve ----------

test('Postura: en los peldaños se anda; en la vertical se va agarrado', () => {
 const p = poseReposo(0), en = (e: Escalera) => posturaSubida({ e, sube: true, t: 3 });
 assert.deepEqual(poseSubida(p, en(ZIGZAG[0])), poseEscalones(p, en(ZIGZAG[0]).alto, 1));
 assert.deepEqual(poseSubida(p, en(GATO[0])), poseEscalera(p, en(GATO[0]).alto, 1));
 assert.ok(poseSubida(p, en(ZIGZAG[0])).brazoD < 1.2 && poseSubida(p, en(GATO[0])).brazoD > 1.5);
});
test('Los demás ven a la policía correr por el zigzag y trepar por la vertical', () => {
 const gesto = (e: Escalera) => fotoPolicia({ fase: 'persecucion', secreta: false, coche: null, polis: [1], agentes: [{ poli: 1, p: e.pie, y: e.yPie + 4, rumbo: 0, porra: 0, golpe: 0, sube: { e, sube: true, t: 3 } }] } as never, () => 0)!.polis[0].gesto;
 assert.deepEqual([gesto(ZIGZAG[0]), gesto(GATO[0])], ['corre', 'trepa']);
});
test('Cámara en el zigzag: por fuera de los rellanos, se mire a donde se mire', () => {
 const m: Mundo = BARRIO;
 for (const e of ZIGZAG) for (const aspecto of [1.6, 0.5]) for (const q of recorrer(e, true).filter((q, k) => !(k % 20) && q.y < e.yArriba - 0.1)) for (let g = 0; g < 12; g++) for (const cabeceo of [-0.8, 0, 0.8]) {
  const base = encuadrePara(aspecto), h = hombroEscalera(e, q.p)!;
  const { posicion: [x, , z] } = camaraDetras(m, [q.p[0], q.y, q.p[1]], (g * Math.PI) / 6, cabeceo, { ...base, ...h }), r = respecto(e, [x, z]);
  assert.ok(r.fuera >= fondo + 0.15 || Math.abs(r.x) > ancho / 2 + 0.15, `a ${r.fuera} de la pared y ${r.x} del centro`);
 }
 assert.equal(hombroEscalera(GATO[0], GATO[0].pie), null);
});
