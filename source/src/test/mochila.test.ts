import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AJUSTES } from '../calle/ajustes.ts';
import { HUESOS } from '../calle/cuerpo.ts';
import { CORRER, DESPEGUE, GRAVEDAD } from '../calle/fisica.ts';
import { figurasDe } from '../calle/figuras.ts';
import { Mochila, LARGO, RADIO_LATA, asentadas, avanzarLatas, enMochila, separa, type Latas, type Meneo } from '../calle/mochila.ts';
import { Lata } from '../calle/lata.ts';
import { Muneco } from '../calle/muneco.ts';
import { CAPA_TRAZOS } from '../calle/trazos.ts';

const { mochila: M, latas: { lleva, caben } } = AJUSTES, DT = 1 / 60;
const quieto: Meneo = { v: [0, 0], vy: 0, rumbo: 0, velocidad: 0, aire: false, pisada: false, cuantas: lleva, sobra: false, quieto: false };
/** Pasa `s` segundos con lo que diga `f` en cada momento, con la mochila abierta; guarda cada paso. */
function pasar(e: Latas, s: number, f: Partial<Meneo> | ((t: number) => Partial<Meneo>) = {}, dt = DT): Latas[] {
 const r: Latas[] = [];
 for (let k = 0; k < Math.round(s / dt); k++) r.push(e = avanzarLatas(e, { ...quieto, ...(typeof f === 'function' ? f(k * dt) : f) }, dt, true));
 return r;
}
const fin = (l: Latas[]) => l[l.length - 1], corre = (cuantas = lleva): Partial<Meneo> => ({ v: [0, CORRER], velocidad: CORRER, cuantas });
/** Corriendo hacia +z (rumbo 0), con una pisada cada 0,3 s. */
const carrera = (e: Latas, s = 2, cuantas = lleva) => pasar(e, s, t => ({ ...corre(cuantas), pisada: Math.floor(t / 0.3) !== Math.floor((t - DT) / 0.3) }));
const medio = (e: Latas, k: 0 | 1 | 2) => e.latas.reduce((a, l) => a + (l.a[k] + l.b[k]) / 2, 0) / e.latas.length;
/** Lo que más se ha movido una punta de una lata entre dos momentos. */
const movido = (x: Latas, y: Latas) => Math.max(...x.latas.flatMap((l, i) => [0, 1, 2].flatMap(k => [Math.abs(l.a[k] - y.latas[i].a[k]), Math.abs(l.b[k] - y.latas[i].b[k])])));
/** Ninguna se sale de la caja (salvo la que entra, por arriba), ninguna se estira y ninguna se mete en otra más de `mete` m. */
function enSuSitio(e: Latas, mete = 0.012) {
 const [x, y, z] = M.caja, r = RADIO_LATA;
 e.latas.forEach((l, i) => {
  for (const p of [l.a, l.b]) {
   assert.ok(p.every(Number.isFinite));
   assert.ok(Math.abs(p[0]) <= x / 2 - r + 1e-6 && Math.abs(p[2]) <= z / 2 - r + 1e-6 && p[1] >= r - 1e-6, `fuera de la caja: ${p}`);
   if (!e.tapa) assert.ok(p[1] <= y - r + 1e-6, `asoma con la solapa cerrada: ${p[1]}`);
  }
  assert.ok(Math.abs(Math.hypot(l.a[0] - l.b[0], l.a[1] - l.b[1], l.a[2] - l.b[2]) - LARGO) < 0.012, 'se estira');
  for (const o of e.latas.slice(i + 1)) assert.ok(separa(l, o) >= 2 * r - mete, `se meten una en otra: ${separa(l, o)}`);
 });
}

test('empiezan apiladas y encajadas: sin moverse, ahí siguen, y caben las que dice', () => {
 for (const n of [0, 1, 3, caben]) {
  const e = asentadas(n), f = fin(pasar(e, 2, { cuantas: n }));
  assert.equal(e.latas.length, n);
  enSuSitio(e, 0.002); enSuSitio(f, 0.004);
  if (n) assert.ok(movido(e, f) < 0.02, `${n}: ${movido(e, f)}`);
 }
});

test('es determinista y no cambia lo que recibe', () => {
 const e = asentadas(3), copia = structuredClone(e);
 assert.deepEqual(carrera(e), carrera(e));
 assert.deepEqual(e, copia);
});

test('quietas de verdad cuando nada las mueve: no tiemblan', () => {
 for (const n of [1, 3, caben]) { const l = pasar(fin(carrera(asentadas(n), 2, n)), 3, { cuantas: n }), k = l.length; assert.ok(movido(l[k - 1], l[k - 30]) < 0.0006, `${n}: ${movido(l[k - 1], l[k - 30])}`); }
});

test('al arrancar se van hacia atrás, al frenar hacia delante y al girar hacia fuera', () => {
 const e0 = asentadas(1), sale = fin(pasar(e0, 0.1, t => ({ ...corre(1), v: [0, Math.min(CORRER, 40 * t)] })));
 assert.ok(medio(sale, 0) < medio(e0, 0) - 0.003, `${medio(sale, 0)}`);
 // Ya corriendo, con la lata en el centro (cerrada no se mueve).
 const e = avanzarLatas(e0, { ...quieto, ...corre(1) }, DT, false), para = fin(pasar(e, 0.1, t => ({ v: [0, Math.max(0, CORRER - 60 * t)], velocidad: 3, cuantas: 1 })));
 assert.ok(medio(para, 0) > medio(e, 0) + 0.003);
 // De +z a −x es girar a la derecha (la derecha del que mira a +z es −x): se van a la izquierda.
 const gira = fin(pasar(e, 0.15, t => ({ v: [-CORRER * Math.sin(6 * t), CORRER * Math.cos(6 * t)], rumbo: -6 * t, velocidad: CORRER, cuantas: 1 })));
 assert.ok(medio(gira, 2) < medio(e, 2) - 0.003, `${medio(gira, 2)}`);
});

test('se remueven al correr: botan a cada pisada, más que andando, y cambian de sitio', () => {
 const bote = (v: number) => { const m = { v: [0, v] as [number, number], velocidad: v }, e = fin(pasar(asentadas(3), 3, m)), y = medio(e, 1); return Math.max(...pasar(e, 0.4, t => ({ ...m, pisada: t === 0 })).map(x => medio(x, 1))) - y; };
 assert.ok(bote(2) > 0.0005 && bote(6) > bote(2) * 1.5 && bote(6) > 0.006, `${bote(2)} ${bote(6)}`);
 const l = carrera(asentadas(3), 3);
 assert.ok(movido(l[0], fin(l)) > 0.004, 'no vuelven a un sitio fijo');
 for (const e of l) enSuSitio(e);
});

/** Un salto parado: impulso, vuelo y suelo. */
const salto = (t: number): Partial<Meneo> => { const vuela = 2 * DESPEGUE / GRAVEDAD; return t < vuela ? { aire: true, vy: DESPEGUE - GRAVEDAD * t } : {}; };
test('al aterrizar de un salto rebotan, con un solo golpe', () => {
 const l = pasar(asentadas(3), 2, salto), caen = l.findIndex(e => e.golpe > 0), y = medio(l[caen], 1);
 assert.equal(l.filter(e => e.golpe > 0).length, 1);
 assert.ok(caen >= 38 && caen <= 40, `suena al tocar el suelo: ${caen}`);
 const bota = Math.max(...l.slice(caen + 3).map(e => medio(e, 1))) - medio(fin(l), 1);
 assert.ok(bota > 0.006, `${bota} ${y}`);
 for (const e of l) enSuSitio(e);
});

test('al parar de correr dan una última sacudida, con un solo golpe', () => {
 const l = pasar(fin(pasar(asentadas(3), 2, corre())), 2);
 assert.deepEqual(l.map((e, k) => (e.golpe ? k : -1)).filter(k => k >= 0), [0]);
 assert.ok(Math.max(...l.map(e => medio(e, 1))) > medio(fin(l), 1) + 0.004);
});

test('de andar no hay golpe al parar; con menos de dos latas, tampoco al dejar de correr ni al caer', () => {
 const anda = fin(pasar(asentadas(3), 1, { v: [0, 2], velocidad: 2 }));
 assert.ok(pasar(anda, 1).every(e => !e.golpe));
 // Correr, seguir andando un rato y pararse es parar de andar.
 assert.ok(pasar(fin(pasar(fin(carrera(asentadas(3))), 1, { v: [0, 2], velocidad: 2 })), 1).every(e => !e.golpe));
 for (const n of [0, 1]) {
  assert.ok(pasar(fin(carrera(asentadas(n), 2, n)), 1, { cuantas: n }).every(e => !e.golpe));
  assert.ok(pasar(asentadas(n), 2, t => ({ ...salto(t), cuantas: n })).every(e => !e.golpe));
 }
});

test('aterrizar de una carrera y quedarse parado a la vez es un golpe, no dos', () => {
 const e = fin(pasar(fin(carrera(asentadas(3))), 0.3, { ...corre(), aire: true, vy: -2 }));
 assert.equal(pasar(e, 1).filter(x => x.golpe).length, 1);
});

test('ni chocando, ni con tirones, ni a pocos fotogramas se salen, se cruzan o se disparan', () => {
 for (const n of [2, caben]) for (const dt of [1 / 120, 1 / 60, 1 / 20, 1 / 10]) {
  let e = asentadas(n), x = 7;
  const azar = () => (x = (x * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 20; t += dt) {
   const v = 16 * (azar() - 0.5), w = 16 * (azar() - 0.5);
   e = avanzarLatas(e, { ...quieto, v: [v, w], rumbo: 6 * azar(), vy: 10 * (azar() - 0.5), velocidad: Math.hypot(v, w), aire: azar() < 0.3, pisada: azar() < 0.2, cuantas: n, sobra: azar() < 0.1 }, dt, true);
   enSuSitio(e, 0.03);
  }
  const f = fin(pasar(e, 4, { cuantas: n }, dt));
  enSuSitio(f, 0.006); assert.ok(!f.tapa);
 }
});

test('al sacar una sale la de arriba y las otras se remueven', () => {
 const e = asentadas(4), l = pasar(e, 2, { cuantas: 3 }), alto = Math.max(...e.latas.map(x => x.a[1]));
 assert.equal(l[0].latas.length, 3);
 assert.ok(l[0].latas.every(x => Math.max(x.a[1], x.b[1]) < alto + 0.005));
 assert.ok(Math.max(...l.map(x => medio(x, 1))) > medio(e, 1) * 0.75 + 0.002);
 for (const x of l) enSuSitio(x);
});

test('entran de una en una: se levanta la solapa, caen por la boca, se quedan dentro y se cierra', () => {
 const l = pasar(asentadas(0), 5, { cuantas: caben }), cuando = Array.from({ length: caben }, (_, k) => l.findIndex(e => e.latas.length === k + 1) * DT);
 cuando.forEach((t, k) => assert.ok(k ? t - cuando[k - 1] >= M.entra - DT : t > 0, cuando.join(' ')));
 const primera = l[Math.round(cuando[0] / DT)];
 assert.ok(primera.tapa && Math.min(primera.latas[0].a[1], primera.latas[0].b[1]) > M.caja[1], 'desde fuera');
 for (const e of l) enSuSitio(e, 0.03);
 assert.ok(!fin(l).tapa); enSuSitio(fin(l), 0.006);
});

test('cuando una no cabe se abre la solapa y la pila da un bote', () => {
 const l = pasar(asentadas(caben), 2, t => ({ cuantas: caben, sobra: t === 0 }));
 assert.ok(l[0].tapa && !fin(l).tapa && l.every(e => e.latas.length === caben));
 assert.ok(Math.max(...l.map(e => medio(e, 1))) > medio(fin(l), 1) + 0.002);
});

test('las de abajo se mueven menos que las de arriba, y pocas menos que muchas', () => {
 const bote = (n: number) => { const l = carrera(asentadas(n), 1.2, n), alto = (e: Latas, i: number) => (e.latas[i].a[1] + e.latas[i].b[1]) / 2; return Array.from({ length: n }, (_, i) => Math.max(...l.map(e => alto(e, i))) - alto(asentadas(n), i)); };
 const cinco = bote(caben - 1), dos = bote(2);
 assert.ok(cinco[0] < cinco[caben - 2] * 0.6, cinco.join(' ')); assert.ok(Math.max(...dos) < Math.max(...cinco) * 0.7, `${dos} | ${cinco}`);
});

test('corriendo rebotan unas contra otras: se separan y se vuelven a juntar', () => {
 const l = carrera(asentadas(3), 3).map(e => separa(e.latas[1], e.latas[2]) - 2 * RADIO_LATA), choques = l.filter((d, i) => i && d < 0.001 && l[i - 1] >= 0.001).length;
 assert.ok(Math.max(...l) > 0.002 && choques >= 4, `${Math.max(...l)} ${choques}`);
});

test('hasta arriba y corriendo o saltando, se sale una; con una menos, o andando, ninguna', () => {
 const caen = (l: Latas[]) => l.filter(e => e.salta).length, sale = (l: Latas[]) => l.findIndex(e => e.salta) * DT;
 const llena = carrera(asentadas(caben), 3, caben);
 assert.ok(caen(llena) === 1 && sale(llena) > 1 && sale(llena) < 3, `${caen(llena)} a los ${sale(llena)} s`);
 assert.equal(caen(carrera(asentadas(caben - 1), 6, caben - 1)), 0);
 assert.equal(caen(pasar(asentadas(caben), 6, t => ({ v: [0, 2], velocidad: 2, cuantas: caben, pisada: Math.floor(t / 0.5) !== Math.floor((t - DT) / 0.5) }))), 0);
 assert.equal(caen(pasar(asentadas(caben), 6, t => ({ ...salto(t % 1), cuantas: caben }))), 1);
 // Es una regla del juego: vale igual cerrada y con «reducir movimiento».
 for (const reducido of [false, true]) { let e = asentadas(caben), n = 0; for (let k = 0; k < 12; k++) { e = avanzarLatas(e, { ...quieto, ...corre(caben), pisada: true, quieto: reducido }, 0.3, false); n += +e.salta; } assert.equal(n, 1); }
});

test('cerrada no se mueven (no se ven), pero el golpe sigue sonando', () => {
 let e = asentadas(3), golpes = 0;
 const m = (t: number): Meneo => ({ ...quieto, ...salto(t) });
 for (let t = 0; t < 1; t += DT) { e = avanzarLatas(e, m(t), DT, false); golpes += +(e.golpe > 0); }
 assert.deepEqual(e.latas, asentadas(3).latas); assert.equal(golpes, 1);
});

test('con «reducir movimiento» están siempre colocadas y no hay golpe de asentarse', () => {
 let e = asentadas(3);
 const r = [corre(), { aire: true, vy: 3 }, {}, { cuantas: 1 }, { cuantas: 3 }];
 for (const m of r) { e = avanzarLatas(e, { ...quieto, ...m, quieto: true }, DT, true); assert.deepEqual(e.latas, asentadas(m.cuantas ?? 3).latas); assert.equal(e.golpe, 0); assert.ok(!e.tapa); }
});

test('la de la mano sale de la mochila: falta desde que se ve hasta que se va a guardar, y nunca quedan menos de cero', () => {
 for (const reducido of [false, true]) {
  const l = new Lata(new THREE.MeshToonMaterial()), pasa = (s: number) => { for (let t = 0; t < s; t += DT) l.avanzar(DT); };
  assert.equal(enMochila(3, l), 3);
  l.sacar('#ff5e57', 50, reducido); pasa(0.05);
  assert.equal(enMochila(3, l), reducido ? 2 : 3, 'hasta que la mano llega, está dentro');
  pasa(1.5);
  assert.equal(enMochila(3, l), 2); assert.equal(enMochila(0, l), 0);
  l.guardar(reducido); l.avanzar(DT);
  assert.equal(enMochila(3, l), 3, 'al guardarla ya se le hace sitio');
  pasa(1);
  assert.equal(enMochila(3, l), 3);
 }
 assert.equal(enMochila(2, null), 2);
});

// ---------- en la escena ----------

function muneco(): Muneco { const g = Muneco.crear(new THREE.MeshToonMaterial()); for (;;) { const r = g.next(); if (r.done) return r.value; } }
const jugador = muneco();

const nueva = () => {
 const f = figurasDe(jugador), malla = new THREE.Mesh(f.complemento(1)!.geometria, Object.assign(f.cosas.clone(), { transparent: true }));
 jugador.hueso('pecho').add(malla);
 return { malla, x: new Mochila(malla, jugador, f.cosas), quita() { for (const o of [this.x.latas, this.x.detras, malla]) o.removeFromParent(); this.x.dispose(); } };
};
const veces = (x: Mochila, s: number, m: Partial<Meneo> = {}) => { for (let t = 0; t < s; t += DT) x.avanzar({ ...quieto, ...m }, DT); };

test('cerrada es la mochila de siempre y no dibuja nada más, lleve las que lleve', () => {
 const n = nueva(), { x, malla } = n, forma = figurasDe(jugador).complemento(1)!.geometria;
 for (const k of [0, 3, caben]) { x.llenar(k); assert.equal(malla.geometry, forma); assert.ok(!x.latas.visible && !x.detras.visible); assert.equal(x.dentro, k); }
 x.llenar(3); veces(x, 1, { v: [0, 6], velocidad: 6 });
 assert.ok(!x.latas.visible, 'correr no la abre');
 n.quita();
});

test('hasta arriba y corriendo se abre antes de que se caiga una, para verlo venir', () => {
 const n = nueva(), { x } = n; let abierta = -1, sale = -1;
 x.llenar(caben);
 for (let k = 0; k < 240 && sale < 0; k++) { x.avanzar({ ...quieto, ...corre(caben), pisada: k % 18 === 0 }, DT); if (abierta < 0 && x.detras.visible) abierta = k; if (x.salta) sale = k; }
 assert.ok(abierta >= 0 && sale - abierta > 40, `${abierta} ${sale}`);
 n.quita();
});

test('al cambiar las que lleva se transparenta por detrás, se ven dentro y al rato se cierra', () => {
 const n = nueva(), { x, malla } = n, forma = malla.geometry;
 for (const [de, a] of [[3, 2], [2, 3], [3, 4], [1, 0]]) {
  x.llenar(de); veces(x, 0.7, { cuantas: a });
  assert.ok(x.latas.visible === a > 0 && x.detras.visible && malla.geometry !== forma, `${de} a ${a}`);
  assert.equal(x.latas.count, a);
  jugador.opacidad(1);
  const mat = x.detras.material as THREE.MeshToonMaterial;
  assert.ok(mat.opacity < 0.4 && !mat.depthWrite);
  assert.ok(!x.quietas, 'mientras está abierta hay que seguir dibujando');
  veces(x, M.abierta + 1, { cuantas: a });
  assert.ok(malla.geometry === forma && !x.latas.visible && !x.detras.visible && x.quietas);
 }
 x.llenar(caben); x.avanzar({ ...quieto, cuantas: caben, sobra: true }, DT); veces(x, 0.5, { cuantas: caben });
 assert.ok(x.detras.visible, 'y si una no cabe, también');
 n.quita();
});

test('abierta no se le ve la espalda al muñeco, que se mete en la caja', () => {
 const n = nueva(), { x, malla } = n, pecho = HUESOS.find(h => h.nombre === 'pecho')!.p, pos = jugador.geometria.getAttribute('position');
 x.llenar(3); veces(x, 0.7, { cuantas: 2 });
 // La pared de delante, por dentro: lo más atrás que llega su caja (es la primera pieza: 36 vértices).
 let dentro = Infinity, espalda = Infinity;
 const g = malla.geometry.getAttribute('position');
 for (let i = 0; i < 36; i++) dentro = Math.min(dentro, g.getX(i));
 for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getZ(i) - pecho[2]) < 0.12 && Math.abs(pos.getY(i) - pecho[1] - 0.02) < 0.17) espalda = Math.min(espalda, pos.getX(i) - pecho[0]);
 assert.ok(espalda < -0.1 && dentro < espalda, `${dentro} ${espalda}`);
 n.quita();
});

test('abierta son tres dibujos: las latas (color y contorno) y la parte de atrás', () => {
 const n = nueva(), { x, malla } = n;
 assert.ok(x.latas instanceof THREE.InstancedMesh && x.latas.instanceMatrix.count === caben);
 assert.ok(!x.latas.castShadow && !x.detras.castShadow);
 x.llenar(3); veces(x, 0.7, { cuantas: 2 }); jugador.opacidad(1);
 assert.equal(x.detras.layers.mask, 1 << CAPA_TRAZOS, 'sin contorno, para que no tape el de las latas');
 for (const m of [x.latas, x.detras, malla]) assert.ok(m.geometry.getAttribute('color') && m.geometry.getAttribute('position').count < 700);
 // Abierta ocupa lo mismo que cerrada.
 const caja = (...g: THREE.BufferGeometry[]) => g.reduce((b, q) => { q.computeBoundingBox(); return b.union(q.boundingBox!); }, new THREE.Box3()), c = figurasDe(jugador).complemento(1)!.geometria;
 const d = caja(malla.geometry, x.detras.geometry), e = caja(c);
 assert.ok(d.min.distanceTo(e.min) < 1e-6 && d.max.distanceTo(e.max) < 1e-6);
 // Y las latas, con la solapa cerrada, quedan dentro.
 const m4 = new THREE.Matrix4();
 x.llenar(caben); veces(x, 0.6, { cuantas: caben, sobra: true }); veces(x, 1.2, { cuantas: caben });
 for (let i = 0; i < caben; i++) { x.latas.getMatrixAt(i, m4); const b = caja(x.latas.geometry.clone().applyMatrix4(m4)); assert.ok(b.min.x > e.min.x && b.max.x < -0.118 && b.max.y < 0.2 && b.min.y > -0.15 && b.min.z > -0.131 && b.max.z < 0.131, `${i}: ${JSON.stringify(b)}`); }
 n.quita();
});

test('la solapa se levanta mientras entra una lata y vuelve a su sitio', () => {
 const n = nueva(), { x, malla } = n, alto = () => { malla.geometry.computeBoundingBox(); return malla.geometry.boundingBox!.max.y; }, cerrada = alto();
 x.llenar(3); let arriba = 0;
 for (let t = 0; t < 1.5; t += DT) { x.avanzar({ ...quieto, cuantas: 4 }, DT); arriba += +(alto() > cerrada + 0.05); }
 assert.ok(arriba > 10 && arriba < 70, `${arriba} fotogramas`); assert.ok(Math.abs(alto() - cerrada) < 1e-6);
 n.quita();
});

test('se desvanece con el muñeco, y ni las latas ni la parte de atrás entran en el reflejo ni en el cuerpo', () => {
 const antes = jugador.reflejo.copias.length, vertices = jugador.geometria.getAttribute('position').count, n = nueva(), { x } = n;
 x.llenar(3); veces(x, 0.7, { cuantas: 2 });
 jugador.opacidad(1); const entera = (x.detras.material as THREE.Material).opacity;
 jugador.opacidad(0.5);
 assert.equal((x.latas.material as THREE.Material).opacity, 0.5);
 assert.ok(Math.abs((x.detras.material as THREE.Material).opacity - entera / 2) < 1e-9);
 jugador.opacidad(1);
 assert.ok((x.latas.material as THREE.Material) !== figurasDe(jugador).cosas);
 assert.equal(jugador.reflejo.copias.length, antes);
 assert.equal(jugador.geometria.getAttribute('position').count, vertices);
 n.quita();
});

test('con «reducir movimiento» se abre y se cierra de golpe, con las latas ya colocadas', () => {
 const n = nueva(), { x } = n;
 x.llenar(3); x.avanzar({ ...quieto, cuantas: 1, quieto: true }, DT);
 assert.ok(x.detras.visible && x.latas.count === 1);
 jugador.opacidad(1); assert.ok(Math.abs((x.detras.material as THREE.Material).opacity - M.deja) < 1e-9);
 veces(x, M.abierta + 0.1, { cuantas: 1, quieto: true });
 assert.ok(!x.detras.visible);
 n.quita();
});
