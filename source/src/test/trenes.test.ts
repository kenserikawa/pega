import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { gravedad } from '../calle/atropello.ts';
import { crearJugador, pasoJugador } from '../calle/fisica.ts';
import { Muneco } from '../calle/muneco.ts';
import { poseAndar } from '../calle/poses.ts';
import { Trapo } from '../calle/trapo.ts';
import { alturaSuelo, cabeCamara, libre } from '../calle/mundo.ts';
import { crearNoviciado, NAVE, piezaEn } from '../calle/noviciado.ts';
import { geometriaHojas, geometriaTren } from '../calle/tren.ts';
import { terrenoDe } from '../calle/terreno.ts';
import { aSalvo, caidaEnVia, centroDe, LARGO, LEJOS, morroDe, type Tren, TREN, Trenes } from '../calle/trenes.ts';
import { pasoTrepar, vallaDelante } from '../calle/trepar.ts';
import { zonaReal } from './zonaReal.ts';

const DT = 1 / 60, T = terrenoDe(zonaReal()), NADIE = { p: [77, 40] as Punto, enVia: false, caido: false };
const N = crearNoviciado(T); // la misma para todas: solo cambian los trenes
const con = () => { const n = N, x = new Trenes(); n.mundo.ocupa = x.ocupa; return { n, m: n.mundo, x }; };
/** Avanza hasta que se cumpla; falla a los 200 s. */
const hasta = (x: Trenes, si: () => boolean, j = NADIE) => { for (let t = 0; t < 200; t += DT) { if (si()) return t; x.avanzar(DT, j); } assert.fail('no llega'); };

test('cada tren entra frenando, para centrado, abre, cierra y se va; y vuelve', () => {
 for (const k of [0, 1]) {
  const { x } = con(), t = x.lista[k], sucesos: string[] = [];
  for (let vuelta = 0; vuelta < 2; vuelta++) {
   let antes = Infinity;
   hasta(x, () => t.fase === 'entra');
   assert.equal(Math.abs(t.s) >= LEJOS - 1, true);
   hasta(x, () => { if (t.fase === 'entra' && t.v < 13) { assert.ok(t.v <= antes + 1e-9, 'entra frenando'); antes = t.v; } return t.fase === 'parado'; });
   assert.ok(antes < 0.6, `para de golpe a ${antes} m/s`);
   assert.deepEqual(centroDe(t), [NAVE.x + (k ? 1 : -1) * TREN.eje, 49]);
   for (let s = 0; t.fase === 'parado' && s < 60; s += DT) for (const y of x.avanzar(DT, NADIE)) if (y.tren === t) sucesos.push(y.que);
   assert.equal(t.fase, 'sale'); assert.equal(t.puertas, 0);
   hasta(x, () => t.fase === 'fuera');
  }
  assert.deepEqual(sucesos, ['abre', 'cierra', 'abre', 'cierra']);
 }
});
test('el tren cabe entre los andenes, en el túnel y sin tocar al otro', () => {
 assert.ok(TREN.eje + TREN.medio < 2.85 && TREN.eje > TREN.medio && LARGO < NAVE.z1 - NAVE.z0);
});
test('se sube por una puerta abierta, desde su andén y solo entonces', () => {
 const { x } = con(), [o] = x.lista, puerta: Punto = [78.2, 49];
 assert.equal(x.paraSubir(puerta), null);
 hasta(x, () => o.fase === 'parado');
 assert.equal(x.paraSubir(puerta), null, 'aún cerradas');
 hasta(x, () => o.puertas === 1);
 let hay = 0;
 for (let z = 21; z < 77; z += 0.1) if (x.paraSubir([78.2, z])) hay++;
 assert.ok(hay > 200 && hay < 350, `${hay}`);
 assert.equal(x.paraSubir([75.5, 49]), null, 'lejos'); assert.notEqual(x.paraSubir([85.8, 49]), o, 'el otro andén');
 assert.equal(x.paraSubir([78.2, 10]), null, 'fuera del tren');
});
test('andando no se cae a la vía; saltando se baja y se vuelve a subir, desde los dos andenes', () => {
 const { n, m } = con();
 for (const [de, r] of [[[78, 12], Math.PI / 2], [[86, 88], -Math.PI / 2]] as [Punto, number][]) {
  const dir: Punto = [Math.sin(r), 0];
  let j = crearJugador(m, de, r);
  for (let t = 0; t < 3; t += DT) j = pasoJugador(m, j, { dir, corre: true, saltar: false }, DT);
  assert.equal(piezaEn(n, j.p)!.clase, 'anden');
  for (const [rumbo, clase] of [[r, 'via'], [r + Math.PI, 'anden']] as const) {
   const v = vallaDelante(m, j.p, rumbo);
   assert.ok(v, clase);
   for (let a; !(a = pasoTrepar(m, v, DT)).acaba;) { assert.ok(a.y >= n.y.via - 1e-6 && a.y + 1.75 < m.techo!(a.p)); j = { ...j, p: a.p, y: a.y }; }
   j = crearJugador(m, v.a, rumbo);
   assert.equal(piezaEn(n, j.p)!.clase, clase);
   assert.ok(Math.abs(j.y - (clase === 'via' ? n.y.via : n.y.anden)) < 1e-6);
  }
 }
});
test('con el tren parado no se baja encima, ni la cámara se mete dentro', () => {
 const { m, x } = con(), [o] = x.lista;
 assert.ok(vallaDelante(m, [78.5, 49], Math.PI / 2));
 hasta(x, () => o.fase === 'parado');
 assert.equal(vallaDelante(m, [78.5, 49], Math.PI / 2), null);
 assert.equal(cabeCamara(m, [80.5, 49], alturaSuelo(m, [78, 49]) + 1.6, 0.2), false);
 assert.ok(libre(m, [78.5, 49]), 'en el andén no estorba');
});
/** Alguien quieto en la vía, de pie: a qué velocidad lo pilla. */
const golpe = (z: number): number => {
 const { n, x } = con(), [o] = x.lista, p: Punto = [o.x, z];
 let tren: Tren | null = null;
 hasta(x, () => !!(tren = x.pilla(p)), { p, enVia: true, caido: false });
 assert.equal(tren, o);
 const v = o.v * 3.6;
 // Ya caído: frena, no lo remata y no se mueve hasta que se levanta.
 hasta(x, () => o.v === 0, { p, enVia: true, caido: true });
 const s = o.s;
 for (let t = 0; t < 40; t += DT) x.avanzar(DT, { p, enVia: true, caido: true });
 assert.equal(o.s, s);
 const q = aSalvo(n, p);
 assert.ok(libre(n.mundo, q), `se levanta en ${q}`);
 hasta(x, () => o.fase === 'sale', { p: q, enVia: false, caido: false });
 return v;
};
test('a la entrada del andén mata; donde ya va frenado, te deja cojo', () => {
 assert.equal(gravedad(golpe(91)), 'muerto');
 assert.equal(gravedad(golpe(30)), 'cojo');
});
test('no arranca con alguien delante', () => {
 const { x } = con(), [o] = x.lista;
 hasta(x, () => o.fase === 'parado');
 const j = { p: [o.x, 49 - LARGO / 2 - 3] as Punto, enVia: true, caido: false };
 for (let t = 0; t < 40; t += DT) x.avanzar(DT, j);
 assert.equal(o.fase, 'parado');
 hasta(x, () => o.fase === 'sale');
});
test('cojo entre los dos trenes, se sale al andén', () => {
 const { n, x } = con();
 for (const t of x.lista) { t.fase = 'parado'; t.s = 0; t.t = 3; }
 const q = aSalvo(n, [82, 49]);
 assert.ok(libre(n.mundo, q)); assert.equal(piezaEn(n, q)!.clase, 'anden');
});
test('se oye de cerca y en marcha', () => {
 const { x } = con(), [o] = x.lista;
 assert.equal(x.ruido([77, 49]), 0);
 hasta(x, () => o.fase === 'entra' && o.s > -40);
 assert.ok(x.ruido([77, 60]) > 0.5 && x.ruido([77, -12]) < 0.2);
});
test('el dibujo del tren cabe en su sitio y es ligero', () => {
 const { n } = con(), g = geometriaTren(n.y.via - n.y.anden), hojas = [geometriaHojas(-1), geometriaHojas(1)];
 let caras = 0;
 for (const x of [g, ...hojas]) {
  x.computeBoundingBox();
  const { min, max } = x.boundingBox!;
  assert.ok(max.x + TREN.eje < NAVE.via - 0.05 && min.x >= -TREN.medio - 0.02 && max.y <= TREN.alto + 1e-6 && min.y > n.y.via - n.y.anden, 'cabe');
  assert.ok(Math.abs(max.z) < LARGO / 2 + 0.05 && Math.abs(min.z) < LARGO / 2 + 0.05);
  assert.ok([...x.getAttribute('position').array].every(Number.isFinite));
  caras += x.getAttribute('position').count / 3;
 }
 assert.ok(caras < 4000, `${caras}`);
});

const g3 = Muneco.crear(new THREE.MeshToonMaterial());
let h3 = g3.next();
while (!h3.done) h3 = g3.next();
const M3 = h3.value as Muneco;
/** Quien está en p, recién golpeado, y 4,5 s de caída: no sale de la vía en ningún momento. */
function caer({ n, x }: ReturnType<typeof con>, p: Punto, rumbo: number): Trapo {
 M3.poner(poseAndar(0.1)); M3.colocar([p[0], n.y.via, p[1]], rumbo);
 const t = new Trapo(M3.puntos(), [0, 0, 0]), donde = caidaEnVia(n);
 for (let s = 0; s < 4.5; s += DT) {
  x.avanzar(DT, { p: [t.centro[0], t.centro[2]], enVia: true, caido: true });
  t.avanzar(DT, { ...donde, coches: x.lista.filter(o => o.fase !== 'fuera').map(o => morroDe(o, n.y.via)) });
  const [a, b, c] = t.centro;
  assert.ok(Math.abs(a - NAVE.x) < NAVE.via && c > NAVE.z0 && c < NAVE.z1 && b > n.y.via && b < n.y.anden + 1.5, `${p}, rumbo ${rumbo}, ${s.toFixed(1)} s: ${t.centro.map(v => v.toFixed(1))}, vía a ${n.y.via.toFixed(1)}`);
 }
 assert.notEqual(piezaEn(n, aSalvo(n, [t.centro[0], t.centro[2]]))?.clase ?? 'escalera', 'escalera', 'se levanta fuera');
 return t;
}
test('el cuerpo sale empujado por delante: no acaba debajo del tren, ni en el túnel, ni volando', () => {
 for (const k of [0, 1]) for (const lado of [-0.8, 0, 0.9]) for (const z of [88, 60, 30, 23]) for (const rumbo of [0, 1, 2.5, 4]) {
  const y = con(), { x } = y, o = x.lista[k], p: Punto = [o.x + lado, k ? 98 - z : z];
  x.lista[1 - k].t = -1e4;
  hasta(x, () => x.pilla(p) === o, { p, enVia: true, caido: false });
  const c = caer(y, p, rumbo).centro, morro = centroDe(o)[1] + (o.sentido * LARGO) / 2, donde = `vía ${k}, lado ${lado}, z ${z}`;
  assert.equal(o.v, 0, donde);
  assert.ok((c[2] - morro) * o.sentido > -0.3 || Math.abs(c[0] - o.x) > TREN.medio, `${donde}: ${((c[2] - morro) * o.sentido).toFixed(1)} m del morro`);
 }
});
test('al fondo de la vía, ni arranca contra ti ni te aplasta contra el muro', () => {
 for (const k of [0, 1]) for (const d of [0.45, 1, 2, 4, 8, 12]) {
  const quieto = con(), o = quieto.x.lista[k], p: Punto = [o.x, k ? NAVE.z1 - d : NAVE.z0 + d];
  o.fase = 'parado'; o.s = 0;
  for (let t = 0; t < 40; t += DT) quieto.x.avanzar(DT, { p, enVia: true, caido: false });
  assert.equal(o.fase, 'parado', `a ${d} m del muro`);
  // Y si se baja con el tren ya saliendo.
  for (const rumbo of [0, 1.5, 3, 4.5]) {
   const y = con(), q = y.x.lista[k];
   q.fase = 'sale'; q.s = 0; q.v = 2;
   hasta(y.x, () => y.x.pilla(p) === q, { p, enVia: true, caido: false });
   caer(y, p, rumbo);
  }
 }
});
test('no se salta delante de un tren que llega', () => {
 const { x } = con(), [o] = x.lista;
 assert.equal(x.viene([80, 60], 2), false);
 hasta(x, () => o.fase === 'entra' && o.s > -60);
 const morro = centroDe(o)[1] - LARGO / 2;
 assert.equal(x.viene([80, morro - 15], 2), true); assert.equal(x.viene([80, morro - 40], 2), false);
 assert.equal(x.viene([80, morro + 5], 2), true, 'encima'); assert.equal(x.viene([84.3, morro - 5], 2), false, 'la otra vía');
});
