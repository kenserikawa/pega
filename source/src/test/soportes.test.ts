// Pintar y pegar en los monumentos: en las bases, como en una pared; en las esculturas, solo pegatinas, amoldadas a su forma. Y la valla del Dos de Mayo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { indiceDe, posicionDe } from '../comun/sitio.ts';
import type { Marca } from '../comun/marcas.ts';
import { elegirBlanco } from '../calle/apuntar.ts';
import { esSitioPegatina, esSitioPoster } from '../calle/guardado.ts';
import { esSitioPieza } from '../calle/graffiti.ts';
import { geometriaMonumento, MONUMENTOS } from '../calle/monumentos.ts';
import { crearMundo, cruzaValla, moverCuerpo, recintoEn } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { enMundo, sitioTocado, tramos } from '../calle/pared.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { enLugar, ESCULTURAS, esMuro, LUGARES, MUROS } from '../calle/soportes.ts';
import { encajar, superficies } from '../calle/superficies.ts';
import { amoldar, asentar, type Cuerpo } from '../calle/tallado.ts';
import { vallaDelante } from '../calle/trepar.ts';
import { distanciaPintar, puestoParaPintar, rejaDelante, zonaParaPintar } from '../calle/zonas.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS, MUROS), PEGABLES = [...Z.pegables, ...ESCULTURAS], INDICE = indiceDe(Z);
const muneco = (() => { const g = Muneco.crear(new THREE.MeshToonMaterial()); let r = g.next(); while (!r.done) r = g.next(); return r.value; })();
const cuerpos = new Map<string, Cuerpo>();
function cuerpo(id: string): Cuerpo {
 if (!cuerpos.has(id)) { const m = MONUMENTOS.find(x => x.id === id)!, g = geometriaMonumento(m, muneco.gemelo(new THREE.MeshToonMaterial())); cuerpos.set(id, { pos: g.getAttribute('position').array, indice: g.index!.array, p: m.p, y: M.terreno.cota(...m.p), rumbo: m.rumbo }); }
 return cuerpos.get(id)!;
}
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const PLAZA = LUGARES['daoiz-velarde'], enPlaza = (x: number, z: number) => enLugar(PLAZA, x, z);
const marca = (x: object) => ({ id: 'x', firma: 'f', fecha: '2026-12-29T00:00:00Z', ...x }) as unknown as Marca;

test('soportes: en cada cara de las bases se pinta y se pega un póster, y el servidor lo acepta', () => {
 for (const e of MUROS) {
  assert.ok(esMuro(e.id));
  for (const t of tramos(e, M.terreno)) {
   const medio: Punto = [(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2], ante: Punto = [medio[0] + t.normal[0] * 1.3, medio[1] + t.normal[1] * 1.3], rumbo = Math.atan2(-t.normal[0], -t.normal[1]);
   const z = zonaParaPintar(M, ante, [], () => 1.2, rumbo);
   assert.ok(typeof z !== 'string', `${e.id} ${t.indice}: ${z}`);
   assert.equal(z.sitio.tramo.edificio, e.id); assert.equal(z.sitio.tramo.indice, t.indice);
   assert.ok(z.sitio.ancho! >= 1.55 && z.sitio.alto! >= 1.5, `${z.sitio.ancho} × ${z.sitio.alto}`);
   const pieza = { edificio: e.id, tramo: t.indice, s: z.sitio.s, y: z.sitio.y, ancho: z.sitio.ancho, alto: z.sitio.alto };
   assert.ok(esSitioPieza(pieza));
   assert.ok(posicionDe(INDICE, marca({ tipo: 'pieza', trazos: [], ...pieza })), `${e.id} ${t.indice}: el servidor no la acepta`);
   assert.ok(!cruzaValla(M, ante, puestoParaPintar(M, z.sitio, ante, 1.2).pies), 'sin cruzar la valla');
   const p = sitioTocado(M, ante, [medio[0], M.terreno.cota(...medio) + 1.5, medio[1]], t.normal);
   assert.ok(p && typeof p !== 'string', `${e.id} ${t.indice}: ${p}`);
   const poster = { edificio: e.id, tramo: t.indice, s: p.s, y: p.y, giro: 0 };
   assert.ok(esSitioPoster(poster) && posicionDe(INDICE, marca({ tipo: 'poster', ...poster })));
  }
 }
});
test('soportes: la forma esculpida no asoma por delante de la pintura, que va a 6 cm', () => {
 for (const e of MUROS) {
  const c = cuerpo(e.id.split(':')[1]);
  for (const t of tramos(e, M.terreno)) for (const s of [0.15, 0.5, 0.85]) for (const y of [0.55, 1.2, 2]) {
   const x = t.a[0] + (t.b[0] - t.a[0]) * s, z = t.a[1] + (t.b[1] - t.a[1]) * s, cs = Math.cos(c.rumbo), sn = Math.sin(c.rumbo);
   const dx = x + t.normal[0] * 0.9 - c.p[0], dz = z + t.normal[1] * 0.9 - c.p[1], g = new THREE.BufferGeometry();
   g.setAttribute('position', new THREE.BufferAttribute(c.pos as Float32Array, 3)); g.setIndex(Array.from(c.indice));
   const rayo = new THREE.Raycaster(new THREE.Vector3(dx * cs - dz * sn, y, dx * sn + dz * cs), new THREE.Vector3(-(t.normal[0] * cs - t.normal[1] * sn), 0, -(t.normal[0] * sn + t.normal[1] * cs)));
   const [i] = rayo.intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
   assert.ok(i && i.distance > 0.9 - 0.045 && i.distance < 0.92, `${e.id} ${t.indice} a ${y} m: ${i?.distance}`);
  }
 }
});
test('soportes: en cada escultura se propone una pegatina a quien se acerca, y queda sobre ella', () => {
 for (const o of ESCULTURAS) {
  const { rumbo } = LUGARES[o.de as keyof typeof LUGARES], frente: Punto = [o.p[0] + Math.sin(rumbo) * (o.r + 0.9), o.p[1] + Math.cos(rumbo) * (o.r + 0.9)];
  const x = elegirBlanco(M, PEGABLES, frente, rumbo + Math.PI, 0);
  assert.ok(x?.blanco.tipo === 'objeto', `${o.id}: ${JSON.stringify(x)?.slice(0, 200)}`);
  const s = x.blanco.sitio;
  assert.equal(s.superficie.objeto, o.id);
  const donde = { objeto: o.id, parte: s.superficie.parte, cara: s.superficie.cara, u: s.u, v: s.v, giro: 0 };
  assert.ok(esSitioPegatina(donde) && posicionDe(INDICE, marca({ tipo: 'pegatina', ...donde })), `${o.id}: el servidor no la acepta`);
 }
});
test('soportes: alrededor de cada escultura la pegatina se amolda, sin puntos sueltos y con el papel hacia fuera', () => {
 for (const o of ESCULTURAS) for (let k = 0; k < 8; k++) for (const v of [0.45, 1, 1.5]) {
  const s = encajar(superficies(o)[0], (k * Math.PI) / 4, v, 0.1)!, c = cuerpo(o.de), a = asentar(c, o.p, M.terreno.cota(...o.p), s.u, s.v);
  assert.ok(a, `${o.id} a ${k * 45}° y ${v} m`);
  const h = amoldar(c, a, s.giro, 0.1, 0.004, [0, 0, 1, 1]), P = (i: number) => new THREE.Vector3(h.pos[i * 3], h.pos[i * 3 + 1], h.pos[i * 3 + 2]), centro = P(40);
  assert.ok(h.pos.every(Number.isFinite));
  for (let i = 0; i < 81; i++) assert.ok(P(i).distanceTo(centro) < 0.13, `${o.id}: ${P(i).distanceTo(centro)}`);
  const n = new THREE.Vector3(h.nor[0], h.nor[1], h.nor[2]), cara = P(8).sub(P(0)).cross(P(72).sub(P(0)));
  assert.ok(Math.abs(n.length() - 1) < 1e-6 && cara.dot(n) > 0, 'se ve por delante');
 }
});
test('en una escultura no se pinta', () => {
 for (const o of ESCULTURAS) assert.ok(!MUROS.some(e => e.id.includes(o.de)), o.id);
});
test('la valla del Dos de Mayo rodea las estatuas y el arco: no se entra andando y se salta por cualquier lado', () => {
 const dentro = recintoEn(M, enPlaza(0, 2));
 assert.notEqual(dentro, null);
 for (const [x, z] of [[0, 2], [2.6, 0], [0, -2.5], [0, -5.3], [5.3, -5], [0, -8]]) assert.equal(recintoEn(M, enPlaza(x, z)), dentro, `${x}, ${z}`);
 for (const [x, z, a] of [[0, 4.2, Math.PI], [7.4, -5, -Math.PI / 2], [-7.4, -5, Math.PI / 2], [0, -9.8, 0]]) {
  const fuera = enPlaza(x, z);
  assert.equal(recintoEn(M, fuera), null, `${x}, ${z}`);
  const centro = enPlaza(0, x ? -5 : z > 0 ? 1 : -8), n = 60; let p = fuera;
  for (let i = 0; i < n; i++) p = moverCuerpo(M, p, [(centro[0] - p[0]) / 20, (centro[1] - p[1]) / 20]);
  assert.equal(recintoEn(M, p), null, 'andando no se pasa');
  const t = vallaDelante(M, p, PLAZA.rumbo + a);
  assert.ok(t, `desde ${x}, ${z} se puede saltar`);
  assert.equal(recintoEn(M, t.a), dentro);
 }
 assert.ok(M.recintos[dentro!].salidas.length >= 6);
 assert.ok(lejos(PLAZA.p, LUGARES['arco-monteleon'].p) < 6);
});
test('al pintar en el pedestal, la valla que queda entre la cámara y la pared se quita de en medio; en la calle no hay ninguna', () => {
 for (const [x, z, a, tapa] of [[0, 2.2, Math.PI, true], [2.6, 0, -Math.PI / 2, true], [0, -2.2, 0, false]] as const) {
  const p = enPlaza(x, z), r = zonaParaPintar(M, p, [], q => distanciaPintar(1.8, 65, q), PLAZA.rumbo + a);
  assert.ok(typeof r !== 'string');
  const { camara } = puestoParaPintar(M, r.sitio, p, distanciaPintar(1.8, 65, { ancho: r.sitio.ancho!, alto: r.sitio.alto! })), { centro } = enMundo(r.sitio.tramo, r.sitio.s, r.sitio.y, 0.06);
  assert.equal(rejaDelante(M, [camara[0], camara[2]], [centro[0], centro[2]], r.sitio.ancho! / 2), tapa, `${x}, ${z}`);
 }
});
