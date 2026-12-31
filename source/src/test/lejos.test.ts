// La cámara de pintar con el extintor: de lejos, con el muñeco delante, o por sus ojos, según el sitio que haya detrás.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { medidas } from '../calle/graffiti.ts';
import { aLaPantalla, apuntando, encuadreLejos, huecoDetras, llevarVista, modoPara, moverVista, puestoDelChorro, type Pantalla } from '../calle/lejos.ts';
import { cabeCamara, crearMundo, cruzaValla, type Mundo, vistaLibre } from '../calle/mundo.ts';
import { pieDe, type Sitio } from '../calle/pared.ts';
import { impactoDe, zonaParaExtintor } from '../calle/zonas.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { MUROS } from '../calle/soportes.ts';
import { zonaReal } from './zonaReal.ts';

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

test('el modo, según el hueco de detrás y el ancho libre: en una calle estrecha, siempre por los ojos, esté donde esté', () => {
 const { hueco, calle } = E.camara;
 assert.equal(modoPara(hueco, calle - hueco), 'lejos'); assert.equal(modoPara(hueco - 0.01, 9), 'ojos'); assert.equal(modoPara(calle - 0.6, 0.5), 'ojos', 'pegado a la pared de una estrecha');
 const que = (ancho: number | undefined, d: number) => modoPara(...huecoDetras(mundo(ancho), zona(mundo(ancho), [65, 50 - d]), [65, 50 - d]));
 for (const ancho of [3, 4, 5]) for (let d = 0.4; d < ancho - 0.3; d += 0.1) assert.equal(que(ancho, d), 'ojos', `calle de ${ancho} m, a ${d}`);
 // En las demás cambia una sola vez: de lejos mientras quede sitio detrás.
 for (const ancho of [6, 8, 15]) { let l = ''; for (let d = 0.4; d < Math.min(8, ancho - 0.3); d += 0.1) l += que(ancho, d)[0]; assert.match(l, /^l+o*$/, `${ancho}: ${l}`); }
 assert.equal(que(undefined, 4), 'lejos');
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

test('por los ojos: la vista retrocede lo que deja el hueco, y en la misma calle se ve lo mismo pegado a la pared que lejos de ella', () => {
 for (const [ancho, d, alto, grados] of [[4, 0.5, 1.9, 58], [4, 1, 1.9, 58], [4, 2, 1.9, 58], [3, 0.6, 1.3, 66]] as const) {
  const m = mundo(ancho), p: Punto = [65, 50 - d], s = zona(m, p, 4), x = puestoDelChorro(m, s, p, 0, 'ojos', ANCHA, 4), que = `calle de ${ancho} m, a ${d}`, pared = 50 - x.camara[2];
  assert.ok(pared > ancho - 0.4 && pared <= E.camara.pared, `${que}: la cámara, a ${pared}`); assert.ok(cabeCamara(m, [x.camara[0], x.camara[2]], x.camara[1], 0.2), que);
  assert.equal(x.camara[1], E.camara.ojos); assert.ok(x.cabe.alto >= alto, `${que}: se ven ${x.cabe.alto} m`);
  const arriba = llevarVista(s, x, x.vista, moverVista(x.vista, s, x.cabe, 0, 99)), sube = (Math.atan2(arriba.mira[1] - x.camara[1], pared) * 180) / Math.PI;
  assert.ok(sube < grados, `${que}: sube a ${sube}°`);
  assert.deepEqual(x.pies, p);
 }
 // Lejos ya de la pared, no retrocede.
 const m = mundo(), p: Punto = [65, 44], x = puestoDelChorro(m, zona(m, p), p, 0, 'ojos', ANCHA, 3); assert.equal(x.camara[2], 44);
});
test('por los ojos, el centro de la pantalla y los demás píxeles dan en el punto de la pared que toca, calculado a mano', () => {
 const m = mundo(4), p: Punto = [65.7, 48], s = zona(m, p), x = puestoDelChorro(m, s, p, 0, 'ojos', ANCHA, 2), T = Math.tan((65 * Math.PI) / 360), pie = 0;
 for (const [u, v] of [[0, s.y], [0.5, s.y + 2.4], [0, s.y - 2], [1.2, s.y + 1]]) {
  const y = llevarVista(s, x, x.vista, moverVista({ u, v }, s, x.cabe, 0, 0)), c = camara(y, ANCHA), a = moverVista({ u, v }, s, x.cabe, 0, 0);
  // Mirando a +z la derecha es −x: a mano, sin las cuentas de lejos.ts.
  const wx = 50 + s.s - a.u, wy = pie + a.v, dx = wx - x.camara[0], dy = wy - x.camara[1], dz = 50 - x.camara[2], q = new THREE.Vector3(wx, wy, 50).project(c);
  assert.ok(Math.abs(q.x) < 1e-6 && Math.abs(q.y) < 1e-6, `el centro, en ${q.x}, ${q.y}`);
  const l = Math.hypot(dx, dy, dz), f = [dx / l, dy / l, dz / l], h = Math.hypot(f[0], f[2]), r = [-f[2] / h, 0, f[0] / h], arr = [-f[1] * f[0] / h, h, -f[1] * f[2] / h];
  for (const [px, py] of [[0.5, 0.4], [-0.6, -0.5]]) {
   const d = f.map((k, i) => k + px * T * 1.6 * r[i] + py * T * arr[i]), t = dz / d[2], rayo = new THREE.Raycaster(); rayo.setFromCamera(new THREE.Vector2(px, py), c);
   const w = rayo.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, -1), 50), new THREE.Vector3())!;
   assert.ok(Math.hypot(w.x - x.camara[0] - d[0] * t, w.y - x.camara[1] - d[1] * t) < 1e-6, `${px}, ${py}: ${w.toArray()}`);
  }
  assert.deepEqual(y.camara, x.camara, 'gira, no se mueve');
 }
});
test('por los ojos se empieza a la altura del chorro y delante de quien pinta, dentro de la pieza', () => {
 const m = mundo(4), p: Punto = [65, 48], s: Sitio = { ...zona(m, p), s: 16 }, v = (q: Punto, impacto: number) => puestoDelChorro(m, s, q, 0, 'ojos', ANCHA, impacto).vista;
 assert.ok(Math.abs(v(p, 4).v - 4) < 1e-9); assert.ok(v(p, 0.5).v > s.y - s.alto! / 2 && v(p, 0.5).v < 2);
 const estrecha = puestoDelChorro(m, s, p, 0, 'ojos', DE_PIE, 4).vista; assert.ok(Math.abs(estrecha.u - 1) < 1e-9, String(estrecha.u)); // s = 16 queda a la izquierda de quien está en 15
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

/** Los bordes de la zona, en el mundo y a 5 cm de la pared, y todo lo de en medio. */
const alo = (s: Sitio): Punto[] => { const { a, b, largo, normal: n } = s.tramo, { ancho } = medidas(s); return Array.from({ length: 25 }, (_, i) => { const q = s.s + (i / 24 - 0.5) * ancho; return [a[0] + ((b[0] - a[0]) * q) / largo + n[0] * 0.05, a[1] + ((b[1] - a[1]) * q) / largo + n[1] * 0.05]; }); };
const aTiro = (m: Mundo, p: Punto, s: Sitio) => alo(s).every(q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return !cruzaValla(m, p, q) && vistaLibre(m, p, q, d) === d; });
test('la zona no pasa detrás de una reja ni de una esquina: se estrecha, y si no queda la mínima no se ofrece', () => {
 // Una reja perpendicular a la pared, en x = 66.
 const reja = (x: number, quiosco?: Punto[]) => { const base = { version: 1 as const, id: 'p', nombre: 'P', origen: [0, 0] as Punto, limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]] as Punto[], edificios: [{ id: 'e', planta: [[50, 50], [80, 50], [80, 60], [50, 60], [50, 50]] as Punto[], plantas: 3, altura: 12 }, ...(quiosco ? [{ id: 'q', planta: quiosco, plantas: 1, altura: 3 }] : [])], calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [] }; return crearMundo(base, [[[x, 38], [x, 50]]]); };
 const p: Punto = [65, 46], m = reja(66), r = zonaParaExtintor(m, p, [], 3, 0);
 assert.ok(typeof r === 'object', String(r)); assert.ok(aTiro(m, p, r.sitio)); assert.ok(50 + r.sitio.s + r.sitio.ancho! / 2 <= 66.01 && r.sitio.ancho! >= 2);
 const libre = zonaParaExtintor(mundo(), p, [], 3, 0); assert.ok(typeof libre === 'object'); assert.equal(libre.sitio.ancho, 6, 'sin reja, entera');
 // Metido en el rincón de 1,5 m que deja la reja con el final de la pared, no cabe la mínima.
 assert.equal(zonaParaExtintor(reja(78.5), [79.3, 48], [], 3, 0), 'sin-hueco');
 // Un quiosco a un lado: lo que tapa de la pared, tampoco.
 const q = reja(200, [[66, 47], [67, 47], [67, 48], [66, 48], [66, 47]]), tras = zonaParaExtintor(q, p, [], 3, 0);
 assert.ok(typeof tras === 'object', String(tras)); assert.ok(aTiro(q, p, tras.sitio) && tras.sitio.ancho! >= 2 && 50 + tras.sitio.s < 65.5, `${tras.sitio.s}, ${tras.sitio.ancho}`);
 // Y la alta que ya está al otro lado no se retoma a través de ella.
 const alta = { id: 'g', edificio: 'e', tramo: r.sitio.tramo.indice, s: 17.5, y: 3.5, ancho: 6, alto: 6, fecha: '2026-12-31T10:00:00.000Z', trazos: [] };
 const otra = zonaParaExtintor(m, p, [alta], 3, 0); assert.ok(typeof otra === 'string' || !otra.pieza);
});
test('una pieza alta ya pintada no se retoma si la esquina de un edificio, aunque sea pequeño, tapa parte de ella; sin nada en medio, sí', () => {
 const con = (quiosco?: Punto[]) => crearMundo({ version: 1, id: 'p', nombre: 'P', origen: [0, 0], limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]], edificios: [{ id: 'e', planta: [[50, 50], [80, 50], [80, 60], [50, 60], [50, 50]], plantas: 3, altura: 12 }, ...(quiosco ? [{ id: 'q', planta: quiosco, plantas: 1, altura: 3 }] : [])], calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [] });
 const p: Punto = [65, 46], libre = con(), nueva = zonaParaExtintor(libre, p, [], 3, 0); assert.ok(typeof nueva === 'object');
 const alta = { id: 'g', edificio: 'e', tramo: nueva.sitio.tramo.indice, s: 15, y: 3.5, ancho: 6, alto: 6, fecha: '2026-12-31T10:00:00.000Z', trazos: [] };
 const retoma = (m: Mundo) => { const r = zonaParaExtintor(m, p, [alta], 3, 0); return typeof r === 'object' && r.pieza === alta; };
 assert.ok(retoma(libre), 'a la vista, se retoma');
 assert.ok(!retoma(con([[66, 47], [67, 47], [67, 48], [66, 48], [66, 47]])), 'tapado el borde');
 // Uno estrecho que solo tapa un trozo entre el centro y el borde: los dos se ven.
 const poste = con([[65.6, 47.6], [66, 47.6], [66, 48.4], [65.6, 48.4], [65.6, 47.6]]), ve = (x: number) => { const q: Punto = [x, 49.95], d = Math.hypot(x - p[0], q[1] - p[1]); return vistaLibre(poste, p, q, d) === d; };
 assert.deepEqual([ve(65), ve(66.7), ve(68)], [true, false, true]); assert.ok(!retoma(poste), 'tapado un trozo de en medio');
});
test('en el barrio de verdad: la reja del recinto que se pintaba desde la calle, y ninguna zona pasa detrás de nada', () => {
 const m = crearMundo(zonaReal(), VALLAS, RECINTOS, MUROS), p: Punto = [-320.8, -172.7], r = zonaParaExtintor(m, p, [], 3, 0.52);
 assert.ok(typeof r === 'string' || aTiro(m, p, r.sitio), JSON.stringify(typeof r === 'object' && { s: r.sitio.s, ancho: r.sitio.ancho }));
 let n = 0;
 for (let x = -330; x < 330; x += 37) for (let z = -330; z < 330; z += 41) for (const rumbo of [0, 1.6, 3.1, -1.6]) { const q = zonaParaExtintor(m, [x, z], [], 3, rumbo); if (typeof q === 'object') { n++; assert.ok(aTiro(m, [x, z], q.sitio), `${x}, ${z}, ${rumbo}`); } }
 assert.ok(n > 40, String(n));
});
test('cerca de la pared el brazo se encoge, para que quepa el tubo', () => {
 for (const d of [0.4, 0.9, 3]) { const q = apuntando([65, 0, 50 - d], [65, 1.4, 50], d, [0, -1]); assert.ok(50 - q[2] >= 0.2, `a ${d}: ${50 - q[2]}`); }
 assert.ok(Math.abs(apuntando([65, 0, 47], [65, 1.4, 50], 3, [0, -1])[2] - 47.57) < 0.02, 'lejos, entero');
});
