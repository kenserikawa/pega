// La cámara de pintar con el extintor: de lejos, con el muñeco delante, o por sus ojos, según el sitio que haya detrás.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { medidas } from '../calle/graffiti.ts';
import { aLaPantalla, encuadreLejos, huecoDetras, llevarVista, modoPara, moverVista, puestoDelChorro, type Pantalla } from '../calle/lejos.ts';
import { cabeCamara, crearMundo, type Mundo } from '../calle/mundo.ts';
import { pieDe, type Sitio } from '../calle/pared.ts';
import { impactoDe, zonaParaExtintor } from '../calle/zonas.ts';

const E = AJUSTES.extintor, ANCHA: Pantalla = { aspecto: 1.6, fov: 65 }, DE_PIE: Pantalla = { aspecto: 390 / 844, fov: 65 };
/** La pared, en z = 50 mirando a −z; enfrente, si se pide, otra a `calle` metros. */
const mundo = (calle?: number): Mundo => {
 const z: Zona = {
  version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0], limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
  edificios: [{ id: 'e', planta: [[50, 50], [80, 50], [80, 60], [50, 60], [50, 50]], plantas: 3, altura: 12 }, ...(calle ? [{ id: 'f', planta: [[30, 40 - calle], [100, 40 - calle], [100, 50 - calle], [30, 50 - calle], [30, 40 - calle]] as Punto[], plantas: 3, altura: 12 }] : [])],
  calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [],
 };
 return crearMundo(z);
};
const zona = (m: Mundo, p: Punto, impacto = 3): Sitio => { const r = zonaParaExtintor(m, p, [], impacto, 0); assert.ok(typeof r === 'object', String(r)); return r.sitio; };
/** La cámara de verdad de ese puesto. */
const camara = (p: { camara: [number, number, number]; mira: [number, number, number] }, { aspecto, fov }: Pantalla) => { const c = new THREE.PerspectiveCamera(fov, aspecto, 0.1, 100); c.position.set(...p.camara); c.lookAt(...p.mira); c.updateMatrixWorld(); return c; };
/** El punto de la pieza a (`u`, `v`) metros de su centro, en el mundo. */
const dePieza = (s: Sitio, u: number, v: number) => new THREE.Vector3(50 + s.s - u, pieDe(s.tramo, s.s) + s.y + v, 50);

test('F se ofrece a 1, 4 y 8 m de la pared a la que se mira; a 8,5 m no llega el chorro, y de espaldas o sin pared, tampoco', () => {
 const m = mundo(), que = (d: number, rumbo = 0) => zonaParaExtintor(m, [65, 50 - d], [], 2, rumbo);
 for (const d of [1, 4, 8]) assert.equal(typeof que(d), 'object', `${d} m`);
 assert.equal(que(8.5), 'alto'); assert.equal(que(19), 'alto');
 assert.equal(que(30), 'lejos'); assert.equal(que(6, Math.PI), 'lejos', 'una pared a la espalda, solo de cerca'); assert.equal(typeof que(2, Math.PI), 'object', 'como hasta ahora');
 assert.equal(que(6, Math.PI * 0.75), 'lejos', 'de lado');
});
test('de lejos, el impacto sigue siendo donde da la mirada', () => {
 const d = [0, 0.3, 0.954], y = impactoDe(mundo(), [65, 43], { origen: [65, 1.6, 40], dir: d as [number, number, number] }, 0);
 assert.ok(Math.abs(y - (1.6 + (10 * 0.3) / 0.954)) < 1e-6, String(y));
});

test('el modo, según el hueco de detrás: con el justo, de lejos; con menos, por los ojos', () => {
 assert.equal(modoPara(E.camara.hueco), 'lejos'); assert.equal(modoPara(E.camara.hueco - 0.01), 'ojos'); assert.equal(modoPara(0), 'ojos');
 // En una calle de 4 m, en medio; en una de 15, y sin nada detrás.
 const h = (calle: number | undefined, d: number) => huecoDetras(mundo(calle), zona(mundo(calle), [65, 50 - d]), [65, 50 - d]);
 assert.ok(h(4, 2) < 2.01, String(h(4, 2))); assert.equal(modoPara(h(4, 2)), 'ojos');
 assert.equal(modoPara(h(15, 4)), 'lejos'); assert.ok(Math.abs(h(undefined, 4) - E.camara.aleja) < 0.3);
});

test('de lejos: el muñeco sale entero, la pieza también si cabe, y la cámara está detrás de él, dentro del hueco y por encima de los ojos', () => {
 for (const [pantalla, calle, d, minimo] of [[ANCHA, undefined, 4, 0.95], [ANCHA, 15, 6, 0.95], [ANCHA, 15, 2, 0.6], [DE_PIE, undefined, 4, 0.55], [DE_PIE, 15, 7, 0.55]] as const) {
  const m = mundo(calle), p: Punto = [65, 50 - d], s = zona(m, p), x = puestoDelChorro(m, s, p, 0, 'lejos', pantalla, 3), que = JSON.stringify([pantalla.aspecto, calle, d]);
  const [cx, cy, cz] = x.camara, lejos = Math.hypot(cx - p[0], cz - p[1]);
  assert.ok(cz < p[1] - 1.5 && lejos <= E.camara.aleja + 1e-6 && cy > E.camara.ojos, `${que} ${x.camara}`);
  assert.ok(cabeCamara(m, [cx, cz], cy, 0.2), que);
  const c = camara(x, pantalla);
  for (const v of [0, 1.75]) for (const u of [-0.25, 0.25]) { const q = new THREE.Vector3(p[0] + u, v, p[1]).project(c); assert.ok(Math.abs(q.x) < 0.95 && q.y < 0.95 && q.y > -E.camara.abajo - 0.02, `${que}: el muñeco en ${q.x}, ${q.y}`); }
  let dentro = 0; const { ancho, alto } = medidas(s);
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const q = dePieza(s, (i / 10 - 0.5) * ancho, (j / 10 - 0.5) * alto).project(c); if (Math.abs(q.x) < 1 && Math.abs(q.y) < 1) dentro++; }
  assert.ok(dentro / 121 >= minimo, `${que}: se ve ${dentro / 121} de la pieza`);
  assert.deepEqual(x.pies, p, 'él no se mueve');
 }
});
test('el encuadre de lejos no se sale del hueco que se le da', () => {
 const r = encuadreLejos({ ancho: 6, alto: 6, v: 3.5 }, [0, 0, 3], ANCHA, () => 3.5);
 assert.ok(Math.hypot(r.camara[0], r.camara[2] - 3) <= 3.5 + 1e-9);
});

test('por los ojos: la cámara, en los suyos, y el centro de la pantalla da en el punto de la pared al que se apunta', () => {
 const m = mundo(4), p: Punto = [65, 48], s = zona(m, p);
 const x = puestoDelChorro(m, s, p, 0, 'ojos', ANCHA, 2);
 assert.deepEqual(x.camara, [65, E.camara.ojos, 48]);
 // Al centro, arriba del todo, abajo y a un lado: la mirada pasa por el píxel y llega al punto que se ve en él.
 for (const [u, v] of [[0, 0], [0, 2.4], [0, -2], [1.4, 1]]) {
  const y = llevarVista(s, x, x.vista, moverVista({ u, v: s.y + v }, s, x.cabe, 0, 0)), c = camara(y, ANCHA);
  for (const [px, py] of [[0, 0], [0.5, 0.4], [-0.6, -0.5]]) {
   const rayo = new THREE.Raycaster(); rayo.setFromCamera(new THREE.Vector2(px, py), c);
   const q = rayo.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, -1), 50), new THREE.Vector3())!;
   assert.ok(q, 'da en la pared'); const w = q.clone().project(c); assert.ok(Math.abs(w.x - px) < 1e-6 && Math.abs(w.y - py) < 1e-6);
  }
  assert.deepEqual(y.camara, x.camara, 'gira, no se mueve');
 }
});
test('llevando la vista hasta el tope se llega a toda la pieza, en los dos modos y en las dos pantallas', () => {
 for (const pantalla of [ANCHA, DE_PIE]) for (const [modo, calle, d] of [['ojos', 4, 2], ['ojos', 4, 3], ['lejos', 15, 2], ['lejos', undefined, 6]] as const) {
  const m = mundo(calle), p: Punto = [65, 50 - d], s = zona(m, p, 4), x = puestoDelChorro(m, s, p, 0, modo, pantalla, 4), { ancho, alto } = medidas(s);
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
   const a = moverVista(x.vista, s, x.cabe, i * 99, j * 99), q = dePieza(s, (i * ancho) / 2, (j * alto) / 2).project(camara(llevarVista(s, x, x.vista, a), pantalla));
   assert.ok(Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.98, `${modo} ${pantalla.aspecto} ${d}: la esquina ${i}, ${j} en ${q.x}, ${q.y}`);
  }
  assert.deepEqual(moverVista(x.vista, s, x.cabe, 0, 0), x.vista, 'empieza dentro de su tope: no salta');
 }
});
test('aLaPantalla es la cuenta de la cámara de three', () => {
 const c = new THREE.PerspectiveCamera(65, 1.6, 0.1, 100), ojo = [1, 3, 9] as const, yaw = -0.2, pitch = 0.15;
 c.position.set(...ojo); c.lookAt(1 + Math.sin(yaw) * Math.cos(pitch), 3 + Math.sin(pitch), 9 - Math.cos(yaw) * Math.cos(pitch)); c.updateMatrixWorld();
 const q = new THREE.Vector3(2, 4, 0).project(c), r = aLaPantalla([...ojo], yaw, pitch, [2, 4, 0], ANCHA)!;
 assert.ok(Math.abs(q.x - r[0]) < 1e-9 && Math.abs(q.y - r[1]) < 1e-9);
});
