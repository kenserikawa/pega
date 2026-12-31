import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import type { Pieza, Trazo } from '../calle/graffiti.ts';
import { rociar } from '../calle/spray.ts';
import { enMundo, SEPARACION, tramos, type Sitio } from '../calle/pared.ts';
import { continua, aPieDeCalle, aZona, lienzoDe as medidaLienzo, Piezas, pintarTrazo, PX, pxDe, trozoDe } from '../calle/piezas.ts';

const CUADRADO: Punto[] = [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]];
const E: Edificio = { id: 'e', planta: CUADRADO, plantas: 3, altura: 9.6 };
const AL_REVES: Edificio = { ...E, id: 'r', planta: CUADRADO.slice().reverse() };
const T: Trazo = { color: '#f96358', grosor: 50, puntos: [0, 0, 120, -40] };
const P: Pieza = { id: 'g1', edificio: 'e', tramo: 0, s: 5, y: 1.25, fecha: '2026-12-27T10:00:00.000Z', trazos: [T] };

/** Un lienzo que solo apunta lo que se le pide. */
function lienzoFalso() {
 const hecho: string[] = [];
 const c = new Proxy({} as Record<string, unknown>, {
  get: (o, k: string) => k in o ? o[k] : (...a: unknown[]) => { hecho.push(`${k}(${a.map(x => (typeof x === 'number' ? Math.round(x) : 'x')).join(',')})`); },
  set: (o, k: string, v) => { o[k] = v; return true; },
 });
 return { width: 0, height: 0, getContext: () => c, hecho };
}
function nuevas() {
 const raiz = new THREE.Group(), lienzos: ReturnType<typeof lienzoFalso>[] = [];
 const p = new Piezas(raiz, [E, AL_REVES], () => {}, () => { const l = lienzoFalso(); lienzos.push(l); return l as unknown as HTMLCanvasElement; });
 return { raiz, p, lienzos };
}
/** Mira desde ahí y deja que se prepare todo lo que toca. */
const ver = (p: Piezas, desde: Punto) => { p.ver(desde); while (p.preparar()); };
/** El lienzo que se ve de una hoja. */
const lienzoDe = (m: THREE.Object3D) => ((m as THREE.Mesh).material as THREE.MeshToonMaterial).map!.image as ReturnType<typeof lienzoFalso>;
const trazados = (l: { hecho: string[] }) => l.hecho.filter(x => x === 'stroke()').length;
const rayoHacia = (z: number) => new THREE.Raycaster(new THREE.Vector3(55.5, 1.5, z), new THREE.Vector3(0, 0, z < 50 ? 1 : -1));

test('aZona: la derecha es la derecha mirando de frente, en las cuatro paredes y en los dos sentidos de la planta', () => {
 for (const e of [E, AL_REVES]) for (const t of tramos(e)) {
  const s: Sitio = { tramo: t, s: 5, y: 1.25 };
  const c = new THREE.Vector3(...enMundo(t, 5, 1.25, 0).centro);
  // Quien mira la pared mira hacia −normal; su derecha es (mirada × arriba).
  const derecha = new THREE.Vector3(-t.normal[0], 0, -t.normal[1]).cross(new THREE.Vector3(0, 1, 0));
  const en = (x: number, y: number) => aZona(s, c.clone().addScaledVector(derecha, x).add(new THREE.Vector3(0, y, 0)));
  const cerca = (r: [number, number] | null, x: number, y: number) => assert.ok(r && Math.abs(r[0] - x) < 1e-6 && Math.abs(r[1] - y) < 1e-6, `${t.normal} ${r}`);
  cerca(en(0, 0), 0, 0);
  for (const [x, y] of [[0.99, 0.74], [-0.99, 0.74], [0.99, -0.74], [-0.99, -0.74]]) cerca(en(x, y), x * 1000, y * 1000);
  for (const [x, y] of [[1.01, 0], [-1.01, 0], [0, 0.76], [0, -0.76]]) assert.equal(en(x, y), null);
 }
});
test('piezas: sin bajar a la calle no se monta nada; desde el aire no se ven', () => {
 const { raiz, p } = nuevas();
 p.poner([P]);
 assert.equal(raiz.children.length, 0);
 ver(p, [55, 48]);
 assert.equal(raiz.children.length, 1);
 assert.equal(raiz.children[0].visible, true);
 p.ver([55, -110]);
 assert.equal(raiz.children[0].visible, false);
 p.ver(null);
 assert.equal(raiz.children[0].visible, false);
});
test('piezas: justo detrás de los pósters y mirando hacia fuera', () => {
 const { raiz, p } = nuevas(); p.poner([P]); ver(p, [55, 48]);
 const m = raiz.children[0];
 m.updateMatrixWorld(true);
 const fuera = 50 - m.position.z;
 assert.ok(fuera < SEPARACION && fuera > 0.0525, String(fuera));
 assert.ok(m.getWorldDirection(new THREE.Vector3()).distanceTo(new THREE.Vector3(0, 0, -1)) < 1e-6);
});
test('piezas: una pared que ya no existe no se monta ni rompe', () => {
 const { raiz, p } = nuevas();
 p.poner([{ ...P, edificio: 'x' }, { ...P, id: 'g2', tramo: 9 }, { ...P, id: 'g3', s: 9.9 }]); ver(p, [55, 48]);
 assert.equal(raiz.children.length, 0);
});
test('piezas: un trazo nuevo no repinta los anteriores; quitar uno, sí, en otro lienzo y sin que deje de verse', () => {
 const { raiz, p, lienzos } = nuevas(); p.poner([P]); ver(p, [55, 48]);
 const uno = trazados(lienzos[0]);
 p.poner([{ ...P, trazos: [{ ...T }, T] }]);
 assert.equal(trazados(lienzos[0]), 2 * uno);
 p.poner([P]);
 assert.equal(raiz.children[0].visible, true);
 assert.equal(lienzoDe(raiz.children[0]), lienzos[0], 'hasta acabar la nueva, la de antes');
 while (p.preparar());
 assert.equal(lienzoDe(raiz.children[0]), lienzos[1]);
 assert.deepEqual(lienzos.map(trazados), [2 * uno, uno]);
});
test('piezas: el trazo en curso se ve en una pared sin pieza, y si se descarta desaparece', () => {
 const { raiz, p } = nuevas(); p.poner([]); ver(p, [55, 48]);
 const sitio: Sitio = { tramo: tramos(E)[0], s: 5, y: 1.25 };
 p.enCurso('g1', sitio, T);
 assert.equal(raiz.children.length, 1);
 p.enCurso('g1', sitio, null);
 assert.equal(raiz.children.length, 0);
 p.enCurso('g1', sitio, T);
 p.poner([P]);
 p.enCurso('g1', sitio, null);
 assert.equal(raiz.children.length, 1);
});
test('piezas: tocada da la pieza y su distancia; por detrás o fuera, null', () => {
 const { p } = nuevas(); p.poner([P]); ver(p, [55, 48]);
 const r = p.tocada(rayoHacia(48));
 assert.equal(r?.id, 'g1');
 assert.ok(Math.abs(r!.distancia - 1.945) < 0.01, String(r!.distancia));
 assert.equal(p.tocada(rayoHacia(65)), null);
 assert.equal(p.tocada(new THREE.Raycaster(new THREE.Vector3(57, 1.5, 48), new THREE.Vector3(0, 0, 1))), null);
 p.ver(null);
 assert.equal(p.tocada(rayoHacia(48)), null);
});
test('piezas: cada una con la hoja de su tamaño; las antiguas, sin medidas, de 2 × 1,5 m', () => {
 const { raiz, p, lienzos } = nuevas();
 p.poner([P, { ...P, id: 'g2', tramo: 1, y: 1.45, ancho: 3, alto: 1.9 }]); ver(p, [55, 48]);
 const mide = raiz.children.map(m => { const { width, height } = ((m as THREE.Mesh).geometry as THREE.PlaneGeometry).parameters; return [width, height]; });
 assert.deepEqual(mide, [[2, 1.5], [3, 1.9]]);
 assert.deepEqual(lienzos.map(l => [l.width, l.height]), [[1024, 768], [1536, 973]]);
});
test('piezas: al borrar o destruir no queda nada', () => {
 const { raiz, p } = nuevas(); p.poner([P]); ver(p, [55, 48]);
 p.poner([]);
 assert.equal(raiz.children.length, 0);
 p.poner([P]); p.destruir();
 assert.equal(raiz.children.length, 0);
});
// Una fila de casas iguales cada 20 m hacia el este, con una pieza en cada una.
const FILA = Array.from({ length: 15 }, (_, i): Edificio => ({ ...E, id: `f${i}`, planta: CUADRADO.map(([x, z]) => [x + i * 20, z] as Punto) }));
const PIEZAS = FILA.map((e, i): Pieza => ({ ...P, id: `g${i}`, edificio: e.id }));
function fila() {
 const raiz = new THREE.Group(), lienzos: ReturnType<typeof lienzoFalso>[] = [];
 const p = new Piezas(raiz, FILA, () => {}, () => { const l = lienzoFalso(); lienzos.push(l); return l as unknown as HTMLCanvasElement; });
 return { raiz, p, lienzos, x: () => raiz.children.map(m => Math.round(m.position.x)).sort((a, b) => a - b) };
}
test('piezas: se preparan de una en una, de la más cercana a la más lejana, y solo hasta 150 m', () => {
 const { p, lienzos, x } = fila();
 p.poner(PIEZAS.slice().reverse()); p.ver([55, 48]);
 assert.deepEqual(x(), []);
 assert.equal(p.preparar(), true);
 assert.deepEqual(x(), [55]);
 p.preparar();
 assert.deepEqual(x(), [55, 75]);
 while (p.preparar());
 assert.equal(Math.max(...x()), 195);
 assert.equal(lienzos.length, 8, 'las lejanas no gastan lienzo');
 assert.equal(p.preparar(), false);
});
test('piezas: al alejarse se sueltan las que quedan a más de 190 m; al volver, se pintan otra vez', () => {
 const { p, lienzos, x } = fila();
 p.poner(PIEZAS); ver(p, [55, 48]);
 p.ver([225, 48]);
 assert.ok(x().includes(55), 'a 170 m aguanta');
 ver(p, [255, 48]);
 assert.ok(!x().includes(55) && x().includes(75) && x().includes(335), String(x()));
 const antes = lienzos.length;
 ver(p, [55, 48]);
 assert.ok(x().includes(55) && lienzos.length > antes);
 assert.ok(trazados(lienzos.at(-1)!) > 0);
});
test('piezas: pintar sobre una guardada que aún no estaba lista no esconde lo que tenía', () => {
 const { raiz, p, lienzos } = nuevas(); p.poner([P]); p.ver([55, 48]);
 p.enCurso('g1', { tramo: tramos(E)[0], s: 5, y: 1.25 }, { ...T, puntos: [300, 300, 400, 400] });
 assert.equal(raiz.children.length, 1);
 assert.ok(trazados(lienzos[0]) >= 2 * trazadosDe(T), 'lo guardado y lo nuevo');
});
const trazadosDe = (t: Trazo) => { const l = lienzoFalso(); pintarTrazo(l.getContext() as unknown as CanvasRenderingContext2D, t, { width: 1024, height: 768 }); return trazados(l); };
test('pintarTrazo: un solo punto es un círculo; varios, una línea', () => {
 const a = lienzoFalso(), b = lienzoFalso();
 pintarTrazo(a.getContext() as unknown as CanvasRenderingContext2D, { ...T, puntos: [0, 0] }, { width: 1024, height: 768 });
 pintarTrazo(b.getContext() as unknown as CanvasRenderingContext2D, { ...T, puntos: [-1000, 750, 1000, -750] }, { width: 1024, height: 768 });
 assert.ok(a.hecho.some(x => x.startsWith('arc(512,384,')) && !a.hecho.includes('stroke()'), a.hecho.join());
 assert.ok(b.hecho.includes('moveTo(0,0)') && b.hecho.includes('lineTo(1024,768)') && b.hecho.includes('stroke()'), b.hecho.join());
});

test('piezas: una muy pintada se prepara en varios fotogramas, no se ve a medias y acaba con todos sus trazos una sola vez', () => {
 const { raiz, p, lienzos } = nuevas(), trazos = Array.from({ length: 9 }, (_, k): Trazo => ({ ...T, puntos: [0, 0, 100 + k, -40] }));
 const reloj = performance.now;
 let t = 0;
 performance.now = () => (t += 3); // cada mirada al reloj, 3 ms
 try {
  p.poner([{ ...P, trazos }]);
  p.ver([55, 48]);
  let veces = 0;
  while (p.preparar()) { veces++; assert.equal(raiz.children[0].visible, false, 'a medias no se ve'); p.ver([55, 48]); assert.equal(raiz.children[0].visible, false); }
  assert.ok(veces >= 3, String(veces));
 } finally { performance.now = reloj; }
 assert.equal(raiz.children[0].visible, true);
 const de = (n: number) => { const q = nuevas(); q.p.poner([{ ...P, trazos: trazos.slice(0, n) }]); ver(q.p, [55, 48]); return trazados(q.lienzos[0]); };
 assert.equal(trazados(lienzos[0]), de(9));
});
// Lo que cuesta un trazo no se nota en el reloj: lo pinta después la gráfica. Un garabato ancho y largo, y un toque corto.
const CARO: Trazo = { ...T, grosor: 110, puntos: Array.from({ length: 48 }, (_, i) => Math.round(i % 2 ? Math.sin(i / 3) * 500 : (i / 24 - 1) * 900)) };
test('piezas: en cada fotograma se pinta un solo trazo de los caros, aunque el reloj no corra', () => conReloj(0, () => {
 const { raiz, p, lienzos } = nuevas(), uno = trazadosDe(CARO);
 p.poner([{ ...P, trazos: [CARO, CARO, CARO] }]); p.ver([55, 48]);
 for (const van of [1, 2, 3]) {
  assert.equal(p.preparar(), van < 3, 'si queda algo');
  assert.equal(trazados(lienzos[0]), van * uno);
  assert.equal(raiz.children[0].visible, van === 3);
 }
}));
test('piezas: los trazos baratos van juntos, pero no todos los que haya; el caro que viene detrás espera', () => conReloj(0, () => {
 const fotogramas = (trazos: Trazo[]) => { const { p } = nuevas(); let n = 1; p.poner([{ ...P, trazos }]); p.ver([55, 48]); while (p.preparar()) n++; return n; };
 assert.equal(fotogramas([T, T, T]), 1);
 assert.equal(fotogramas([T, T, T, CARO]), 2);
 const muchos = fotogramas(Array.from({ length: 300 }, () => T));
 assert.ok(muchos >= 3 && muchos <= 30, String(muchos));
}));
test('piezas: al ponerse a pintar encima, lo que falta se acaba de una vez, por mucho que sea', () => conReloj(3, () => {
 const { raiz, p, lienzos } = nuevas(), sitio: Sitio = { tramo: tramos(E)[0], s: 5, y: 1.25 };
 p.poner([{ ...P, trazos: [CARO, CARO, CARO, CARO] }]); p.ver([55, 48]); p.preparar();
 p.enCurso('g1', sitio, T);
 assert.equal(raiz.children[0].visible, true);
 assert.equal(trazados(lienzos[0]), 4 * trazadosDe(CARO) + trazadosDe(T));
}));
test('piezas: si se pinta encima o cambia mientras se prepara, no falta ni sobra nada', () => {
 const trazos = Array.from({ length: 9 }, (_, k): Trazo => ({ ...T, puntos: [0, 0, 100 + k, -40] })), reloj = performance.now, entera = nuevas();
 entera.p.poner([{ ...P, trazos }]); ver(entera.p, [55, 48]);
 let t = 0;
 const a = nuevas(), b = nuevas();
 performance.now = () => (t += 3);
 try {
  for (const x of [a, b]) { x.p.poner([{ ...P, trazos }]); x.p.ver([55, 48]); assert.equal(x.p.preparar(), true); }
 } finally { performance.now = reloj; }
 a.p.enCurso('g1', { tramo: tramos(E)[0], s: 5, y: 1.25 }, T);
 assert.equal(a.raiz.children[0].visible, true);
 assert.equal(trazados(a.lienzos[0]), trazados(entera.lienzos[0]) * 10 / 9, 'los nueve y el que se está pintando');
 b.p.poner([{ ...P, trazos: trazos.slice(5) }]);
 ver(b.p, [55, 48]);
 assert.equal(b.raiz.children.length, 1);
 assert.equal(trazados(b.lienzos.at(-1)!), trazados(entera.lienzos[0]) * 4 / 9);
});
test('trozoDe: al alargar un trazo solo cambia la punta, y ahí cabe todo lo nuevo', () => {
 const lienzo = { width: 1536, height: 973 }, puntos: number[] = [], pasos: number[] = [];
 for (let i = 0; i < 60; i++) puntos.push(-900 + i * 30, Math.round(Math.sin(i / 5) * 200));
 const de = (n: number) => rociar({ color: '#e0245e', grosor: 50, puntos: puntos.slice(0, 2 * n) });
 for (let n = 20; n < 60; n++) {
  const a = de(n), b = de(n + 1), z = trozoDe(b, lienzo, a)!, entero = trozoDe(b, lienzo)!;
  pasos.push((z[2] - z[0]) * (z[3] - z[1]) / ((entero[2] - entero[0]) * (entero[3] - entero[1])));
  // Cada mota nueva y cada punto nuevo del recorrido, dentro.
  const viejas = new Set(a.motas.map(String));
  for (const [x, y, r] of b.motas.filter(q => !viejas.has(String(q)))) {
   const X = 768 + x * 0.512, Y = 486.5 - y * 0.512, R = r * 0.512;
   const en = (v: number, max: number) => Math.max(0, Math.min(max, v));
   assert.ok(z[0] <= en(X - R, 1536) && z[2] >= en(X + R, 1536) && z[1] <= en(Y - R, 973) && z[3] >= en(Y + R, 973), `${n}: ${[X, Y, R]} fuera de ${z}`);
  }
 }
 assert.ok(pasos.sort((x, y) => x - y)[20] < 0.4, `mediana ${pasos[20]}`);
 assert.equal(trozoDe(de(30), lienzo, de(30)), null);
});
test('piezas: al pintar se sube solo lo que cambia, y nada si la hoja va a subirse entera', () => {
 const { raiz, p, lienzos } = nuevas(), subidas: number[][] = [], sitio: Sitio = { tramo: tramos(E)[0], s: 5, y: 1.25 };
 let version = -1;
 const gl = { texSubImage2D: (_t: number, _n: number, x: number, y: number, _f: number, _k: number, l: { width: number; height: number }) => { subidas.push([x, y, l.width, l.height]); }, generateMipmap() {} };
 const renderer = { getContext: () => gl, state: { bindTexture() {}, pixelStorei() {}, unbindTexture() {} }, properties: { get: () => (version < 0 ? {} : { __webglTexture: {}, __version: version }) } } as unknown as THREE.WebGLRenderer;
 p.poner([P]); ver(p, [55, 48]);
 p.enCurso('g1', sitio, T); p.subir(renderer);
 assert.equal(subidas.length, 0, 'sin estrenar: la sube Three.js entera');
 version = (((raiz.children[0] as THREE.Mesh).material as THREE.MeshToonMaterial).map!).version;
 p.subir(renderer);
 assert.equal(subidas.length, 0, 'sin cambios no se sube nada');
 p.enCurso('g1', sitio, { ...T, puntos: [...T.puntos, 200, -40] }); p.subir(renderer);
 assert.equal(subidas.length, 1);
 const [x, y, w, h] = subidas[0], { width, height } = lienzos[0];
 assert.ok(w * h < width * height / 20, `${w} × ${h}`);
 assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height);
 // La punta nueva, en (200, −40) mm: en la textura, contando desde abajo.
 const X = width / 2 + 200 * 0.512, Y = height / 2 - 40 * 0.512;
 assert.ok(x < X && x + w > X && y < Y && y + h > Y);
});

// ---------- piezas de mucha gente ----------
const ordenDe = (m: THREE.Object3D) => m.renderOrder;
/** Cuarenta en la misma pared y en el mismo sitio, o repartidas cada 3 m por una pared larga. */
const LARGA: Edificio = { ...E, id: 'l', planta: [[50, 50], [200, 50], [200, 60], [50, 60], [50, 50]] };
const MUCHAS = Array.from({ length: 40 }, (_, i): Pieza => ({ ...P, id: `m:g${i}`, edificio: 'l', s: 5 + i * 3 }));
function larga() {
 const raiz = new THREE.Group(), lienzos: ReturnType<typeof lienzoFalso>[] = [];
 const p = new Piezas(raiz, [LARGA], () => {}, () => { const l = lienzoFalso(); lienzos.push(l); return l as unknown as HTMLCanvasElement; });
 /** El ancho de lienzo de lo que hay montado, por número de pieza (según dónde está). */
 const anchos = () => new Map(raiz.children.map(m => [Math.round((m.position.x - 55) / 3), lienzoDe(m).width]));
 return { raiz, p, lienzos, anchos, hoja: (i: number) => raiz.children.find(m => Math.round((m.position.x - 55) / 3) === i)! };
}
const cuantas = (a: Map<number, number>, ancho: number) => [...a.values()].filter(x => x === ancho).length;
const conReloj = (paso: number, f: () => void) => {
 const reloj = performance.now;
 let t = 0;
 performance.now = () => (t += paso);
 try { f(); } finally { performance.now = reloj; }
};
const OTRO: Trazo = { ...T, puntos: [300, 300, 400, 400] };

test('dos piezas en el mismo sitio se ven las dos, la última encima', () => {
 const { raiz, p } = nuevas(), Q: Pieza = { ...P, id: 'm:g1' };
 p.poner([P, Q]); ver(p, [55, 48]);
 assert.deepEqual(raiz.children.map(m => m.visible), [true, true]);
 assert.equal(p.tocada(rayoHacia(48))!.id, 'm:g1');
 const antes = raiz.children.map(ordenDe);
 assert.notEqual(antes[0], antes[1]);
 p.poner([Q, P]);
 assert.equal(p.tocada(rayoHacia(48))!.id, 'g1');
 const luego = raiz.children.map(ordenDe);
 assert.equal(Math.sign(luego[0] - luego[1]), -Math.sign(antes[0] - antes[1]), 'al cambiar el orden de la lista, cambia cuál va encima');
 // Detrás de lo demás transparente (la cola y la vista previa de los pósters van en 0) y delante de los reflejos (−1).
 for (const o of [...antes, ...luego]) assert.ok(o > -1 && o < 0, String(o));
 assert.equal(p.cerca([55, 48], 10).length, 1, 'para la gente es una sola pintada');
});
test('orden: creciente según la lista, y la recién empezada, encima de todas', () => {
 const { p, hoja } = larga();
 p.poner(MUCHAS.slice(0, 5)); ver(p, [55, 48]);
 p.enCurso('m:g9', { tramo: tramos(LARGA)[0], s: 5 + 9 * 3, y: 1.25 }, T);
 const o = [0, 1, 2, 3, 4, 9].map(i => ordenDe(hoja(i)));
 assert.ok(o.every((x, i) => !i || x > o[i - 1]), String(o));
});
test('pintar en una no toca la otra', () => {
 const { raiz, p } = nuevas(), Q: Pieza = { ...P, id: 'm:g1' }, sitio: Sitio = { tramo: tramos(E)[0], s: 5, y: 1.25 };
 p.poner([P, Q]); ver(p, [55, 48]);
 const [a, b] = [...raiz.children].sort((x, y) => ordenDe(x) - ordenDe(y)), hecho = lienzoDe(b).hecho.length, trazos = trazados(lienzoDe(a));
 p.enCurso('g1', sitio, OTRO);
 p.poner([{ ...P, trazos: [T, OTRO] }, Q]);
 p.enCurso('g1', sitio, null);
 assert.equal(raiz.children.length, 2);
 assert.ok(trazados(lienzoDe(a)) > trazos);
 assert.equal(lienzoDe(b).hecho.length, hecho);
});
test('12 cercanas enteras, 24 a un cuarto de lado y el resto sin lienzo', () => {
 const { p, lienzos, anchos, raiz } = larga();
 p.poner(MUCHAS); ver(p, [55, 48]);
 const a = anchos();
 assert.equal(raiz.children.length, 36);
 assert.equal(lienzos.length, 36);
 for (let i = 0; i < 40; i++) assert.equal(a.get(i), i < 12 ? 1024 : i < 36 ? 256 : undefined, String(i));
 assert.deepEqual([...new Set(lienzos.map(l => `${l.width}x${l.height}`))], ['1024x768', '256x192']);
 // Al andar cambian, pero nunca hay más; y a menos de 5 m del último reparto, no.
 p.ver([59, 48]);
 assert.deepEqual(anchos(), a);
 for (let x = 60; x <= 175; x += 6) {
  ver(p, [x, 48]);
  assert.deepEqual([cuantas(anchos(), 1024), cuantas(anchos(), 256)], [12, 24], String(x));
 }
 assert.equal(anchos().get(39), 1024);
 assert.equal(anchos().get(0), undefined);
});
test('en pequeño, el trazo va a la misma escala que el lienzo', () => {
 const [grande, pequena] = [1, 1 / 4].map(escala => {
  const l = lienzoFalso();
  pintarTrazo(l.getContext() as unknown as CanvasRenderingContext2D, { ...T, puntos: [-1000, 750, 1000, -750] }, { width: 1024 * escala, height: 768 * escala }, undefined, escala);
  return l.hecho;
 });
 assert.ok(grande.includes('lineTo(1024,768)') && pequena.includes('lineTo(256,192)'), pequena.join());
 const z = trozoDe(rociar(T), { width: 256, height: 192 }, undefined, 1 / 4)!, e = trozoDe(rociar(T), { width: 1024, height: 768 })!;
 z.forEach((v, i) => assert.ok(Math.abs(v - e[i] / 4) <= 3, `${z} ${e}`));
});
test('al acercarse a una pequeña se rehace entera sin dejar hueco', () => {
 const trazos = Array.from({ length: 9 }, (_, k): Trazo => ({ ...T, puntos: [0, 0, 100 + k, -40] })), { p, anchos, hoja } = larga();
 p.poner(MUCHAS.map(x => ({ ...x, trazos }))); ver(p, [55, 48]);
 const pequena = lienzoDe(hoja(20));
 assert.equal(pequena.width, 256);
 let veces = 0;
 conReloj(3, () => {
  p.ver([115, 48]);
  while (lienzoDe(hoja(20)) === pequena) {
   assert.equal(hoja(20).visible, true);
   assert.equal(trazados(lienzoDe(hoja(20))), 9 * trazadosDe(T), 'se ve la pequeña, con todo');
   assert.equal(p.preparar(), true);
   veces++;
  }
 });
 assert.ok(veces >= 3, String(veces));
 assert.equal(anchos().get(20), 1024);
 assert.equal(trazados(lienzoDe(hoja(20))), 9 * trazadosDe(T));
 assert.equal(hoja(20).visible, true);
});
test('la que se está pintando siempre va entera', () => {
 const { p, anchos, hoja } = larga(), sitio = (i: number): Sitio => ({ tramo: tramos(LARGA)[0], s: 5 + i * 3, y: 1.25 });
 // Una lejana que ya estaba, en pequeño: crece al momento con lo que tenía, y luego se afina.
 const lista = MUCHAS.slice(0, 38);
 p.poner(lista); ver(p, [55, 48]);
 assert.equal(anchos().get(30), 256);
 p.enCurso('m:g30', sitio(30), OTRO);
 assert.equal(anchos().get(30), 1024);
 assert.ok(lienzoDe(hoja(30)).hecho.some(x => x.startsWith('drawImage(')), 'lo que tenía, ampliado');
 assert.deepEqual([cuantas(anchos(), 1024), cuantas(anchos(), 256)], [12, 24]);
 while (p.preparar());
 const conLosDos = lista.map((x, i) => (i === 30 ? { ...x, trazos: [T, OTRO] } : x));
 p.poner(conLosDos); p.enCurso('m:g30', sitio(30), null); while (p.preparar());
 assert.equal(anchos().get(30), 1024, 'entre un trazo y otro, también');
 // Una nueva, que aún no está en la lista: también cuenta entre las doce.
 p.enCurso('m:g38', sitio(38), T);
 p.poner(conLosDos); // llega algo de otro mientras tanto
 assert.equal(anchos().get(38), 1024);
 assert.equal(hoja(38).visible, true);
 assert.deepEqual([cuantas(anchos(), 1024), cuantas(anchos(), 256)], [12, 24]);
 p.enCurso('m:g38', sitio(38), null);
 assert.equal(anchos().get(38), undefined);
});
test('pieza llena: al desaparecer el primer trazo se ve lo de antes con lo nuevo encima, hasta que está rehecha', () => {
 const { raiz, p, lienzos } = nuevas(), sitio: Sitio = { tramo: tramos(E)[0], s: 5, y: 1.25 }, uno = trazadosDe(T);
 const trazos = Array.from({ length: 12 }, (_, k): Trazo => ({ ...T, puntos: [0, 0, 100 + k, -40], id: `t${k}` }));
 p.poner([{ ...P, trazos: trazos.slice(0, 10) }]); ver(p, [55, 48]);
 const antes = lienzoDe(raiz.children[0]);
 conReloj(3, () => {
  p.enCurso('g1', sitio, trazos[10]);
  p.poner([{ ...P, trazos: trazos.slice(1, 11) }]);
  p.enCurso('g1', sitio, null);
  assert.equal(lienzoDe(raiz.children[0]), antes);
  assert.equal(p.preparar(), true);
  // Otro trazo con la mitad por rehacer, y sin soltar el dedo mientras se acaba: no se pierde ni se empieza de cero.
  p.enCurso('g1', sitio, trazos[11]);
  let veces = 0;
  while (p.preparar()) { veces++; assert.equal(raiz.children[0].visible, true); }
  assert.ok(veces >= 3 && veces < 10, String(veces));
  p.poner([{ ...P, trazos: trazos.slice(2, 12) }]);
  p.enCurso('g1', sitio, null);
  while (p.preparar()) assert.equal(raiz.children[0].visible, true);
 });
 assert.notEqual(lienzoDe(raiz.children[0]), antes);
 assert.equal(trazados(lienzoDe(raiz.children[0])), 10 * uno, 'los diez que quedan, una vez cada uno');
 assert.equal(p.preparar(), false);
 assert.ok(lienzos.length < 8, String(lienzos.length));
});
test('una pieza que cambia de sitio con el mismo id se vuelve a montar donde toca', () => {
 const { raiz, p } = nuevas(); p.poner([P]); ver(p, [55, 48]);
 p.poner([{ ...P, s: 6 }]); while (p.preparar());
 assert.equal(raiz.children.length, 1);
 assert.ok(Math.abs(raiz.children[0].position.x - 56) < 1e-6);
 p.poner([{ ...P, s: 9.9 }]);
 assert.equal(raiz.children.length, 0);
});
/** Hasta dónde llega el recorrido en un lienzo: cambia con la escala a la que se pinta. */
const lineas = (l: { hecho: string[] }) => [...new Set(l.hecho.filter(x => x.startsWith('lineTo(')))];
test('pintar en una pequeña que aún no estaba preparada: lo guardado va a la escala del lienzo', () => {
 const CRUZ: Trazo = { ...T, puntos: [-1000, 750, 1000, -750] }, lista = MUCHAS.slice(0, 20).map(x => ({ ...x, trazos: [CRUZ] }));
 const sitio: Sitio = { tramo: tramos(LARGA)[0], s: 5 + 15 * 3, y: 1.25 };
 // Sin empezar, a medio preparar en pequeño y ya hecha en pequeño.
 for (const [cual, antes] of [['sin empezar', 0], ['a medias', 1], ['hecha', 2]] as const) {
  const { p, hoja } = larga(), trazos = [CRUZ, CRUZ, CRUZ];
  p.poner(lista.map((x, i) => (i === 15 ? { ...x, trazos } : x))); p.ver([55, 48]);
  if (antes === 1) conReloj(3, () => { while (!hoja(15)) p.preparar(); });
  if (antes === 2) while (p.preparar());
  p.enCurso('m:g15', sitio, OTRO);
  p.enCurso('m:g15', sitio, null);
  while (p.preparar());
  const l = lienzoDe(hoja(15));
  assert.equal(l.width, 1024, cual);
  assert.ok(lineas(l).includes('lineTo(1024,768)') && !lineas(l).includes('lineTo(640,480)'), `${cual}: ${lineas(l)}`);
 }
});
test('ir y venir unos pasos no rehace ningún lienzo', () => {
 for (const x of [70, 100, 113, 130]) {
  const { p, lienzos, raiz } = larga();
  p.poner(MUCHAS); ver(p, [x, 48]); ver(p, [x + 5.5, 48]); ver(p, [x, 48]);
  const antes = lienzos.length;
  for (let k = 0; k < 4; k++) { ver(p, [x + 5.5, 48]); ver(p, [x, 48]); }
  assert.equal(lienzos.length, antes, String(x));
  assert.equal(raiz.children.length, 36);
 }
});
test('muchas en el mismo sitio: la recién llegada, que va encima, se ve entera aunque las demás ya tuvieran hoja', () => {
 const { p, raiz } = larga(), monton = Array.from({ length: 41 }, (_, i): Pieza => ({ ...MUCHAS[0], id: `m:h${i}` }));
 p.poner(monton.slice(0, 40)); ver(p, [55, 48]);
 p.poner(monton); while (p.preparar());
 const encima = raiz.children.reduce((a, b) => (ordenDe(b) > ordenDe(a) ? b : a));
 assert.equal(p.tocada(rayoHacia(48))!.id, 'm:h40');
 assert.equal(lienzoDe(encima).width, 1024);
 assert.equal(raiz.children.length, 36);
});
test('pieza llena que aún no se ha visto: aunque no paren de llegar trazos, acaba por verse y con lo que toca', () => {
 const { raiz, p } = nuevas(), trazos = Array.from({ length: 60 }, (_, k): Trazo => ({ ...T, puntos: [0, 0, 100 + k, -40], id: `t${k}` }));
 let n = 0;
 conReloj(3, () => {
  p.poner([{ ...P, trazos: trazos.slice(0, 10) }]); p.ver([55, 48]);
  while (n < 40 && !raiz.children[0]?.visible) { p.preparar(); n++; p.poner([{ ...P, trazos: trazos.slice(n, n + 10) }]); }
  assert.ok(n < 20, `visible tras ${n}`);
  while (p.preparar()) assert.equal(raiz.children[0].visible, true);
 });
 assert.equal(trazados(lienzoDe(raiz.children[0])), 10 * trazadosDe(T));
});

// ---------- trazos que llegan juntos a una pieza que ya se ve ----------
/** Caros y reconocibles: cada uno empieza en otro sitio. */
const CAROS = Array.from({ length: 12 }, (_, i): Trazo => ({ ...CARO, id: `t${i}`, puntos: [-900 + i * 20, 700, ...CARO.puntos] }));
const empieza = (i: number) => `moveTo(${Math.round(512 + (-900 + i * 20) * 0.512)},${Math.round(384 - 700 * 0.512)})`;
/** Qué trazos hay pintados en un lienzo, en orden. */
const cuales = (l: { hecho: string[] }) => l.hecho.flatMap(x => { const i = CAROS.findIndex((_, k) => empieza(k) === x); return i < 0 ? [] : [i]; });
const hasta = (n: number, mas: Trazo[] = []): Pieza => ({ ...P, trazos: [...CAROS.slice(0, n), ...mas] });
const SITIO_P: Sitio = { tramo: tramos(E)[0], s: 5, y: 1.25 };

test('los que llegan juntos se reparten entre fotogramas, en orden y sin dejar de ver lo que había', () => conReloj(0, () => {
 const { raiz, p, lienzos } = nuevas();
 p.poner([hasta(2)]); ver(p, [55, 48]);
 const malla = raiz.children[0];
 p.poner([hasta(12)]);
 let antes = cuales(lienzoDe(malla)).length, veces = 0;
 assert.equal(antes, 3, 'de momento, uno');
 for (let sigue = true; sigue; veces++) {
  sigue = p.preparar();
  assert.equal(malla.visible, true);
  const van = cuales(lienzoDe(malla));
  assert.ok(van.length - antes <= 1, `${van.length - antes} de una vez`);
  assert.deepEqual(van, van.map((_, i) => i));
  antes = van.length;
 }
 assert.equal(antes, 12);
 assert.ok(veces >= 9 && lienzos.length === 1, 'sin rehacerla');
}));
test('si llegan a varias piezas a la vez, el límite es para todas juntas', () => conReloj(0, () => {
 const { p, hoja } = larga(), con = (n: number) => MUCHAS.slice(0, 6).map(x => ({ ...x, trazos: CAROS.slice(0, n) }));
 const total = () => [0, 1, 2, 3, 4, 5].reduce((s, i) => s + cuales(lienzoDe(hoja(i))).length, 0);
 p.poner(con(1)); ver(p, [55, 48]);
 assert.equal(total(), 6);
 p.poner(con(4));
 assert.equal(total(), 7);
 while (p.preparar());
 for (let i = 0; i < 6; i++) assert.deepEqual(cuales(lienzoDe(hoja(i))), [0, 1, 2, 3]);
}));
test('el trazo propio se ve al momento y no parpadea aunque queden otros por pintar; al final, cada uno en su orden', () => conReloj(0, () => {
 const { raiz, p } = nuevas(), PROPIO = 11, propio = CAROS[PROPIO], malla = () => raiz.children[0];
 const seVe = (cuando: string) => { assert.equal(malla().visible, true); assert.ok(cuales(lienzoDe(malla())).includes(PROPIO), cuando); };
 p.poner([hasta(2)]); ver(p, [55, 48]);
 p.enCurso('g1', SITIO_P, propio); seVe('al pintarlo');
 p.poner([hasta(8)]); seVe('al llegar los de otros'); // con el dedo puesto
 p.preparar(); seVe('con otros a medias');
 p.poner([hasta(8, [propio])]);
 // lo que se ve al quitar el provisional sale de la base: ya tiene que estar en ella
 lienzoDe(malla()).hecho.length = 0;
 const base = (p as unknown as { hojas: Map<string, { base: { hecho: string[] } }> }).hojas.get('g1')!.base;
 assert.ok(cuales(base).includes(PROPIO), 'ya terminado');
 p.enCurso('g1', SITIO_P, null);
 let veces = 0;
 for (let sigue = true; sigue && veces < 100; veces++) { sigue = p.preparar(); assert.equal(malla().visible, true); }
 assert.ok(veces >= 6 && veces < 30, String(veces));
 assert.deepEqual(cuales(lienzoDe(malla())), [0, 1, 2, 3, 4, 5, 6, 7, PROPIO]);
}));
test('lo que ya se veía no desaparece al acabar de rehacerla, aunque hayan llegado más', () => conReloj(0, () => {
 const { raiz, p } = nuevas(), malla = () => raiz.children[0], propio = CAROS[11];
 p.poner([hasta(6)]); ver(p, [55, 48]);
 p.poner([{ ...P, trazos: CAROS.slice(1, 6) }]); // falta el primero: hay que rehacerla
 p.preparar();
 p.enCurso('g1', SITIO_P, propio);
 p.poner([{ ...P, trazos: [...CAROS.slice(2, 6), propio] }]);
 p.enCurso('g1', SITIO_P, null);
 p.poner([{ ...P, trazos: [...CAROS.slice(2, 10), propio] }]);
 const l = lienzoDe(malla());
 for (let sigue = true, veces = 0; sigue && veces < 100; veces++) {
  sigue = p.preparar();
  if (lienzoDe(malla()) !== l) assert.ok(cuales(lienzoDe(malla())).includes(11), 'en el lienzo nuevo sigue');
 }
 assert.deepEqual(cuales(lienzoDe(malla())), [2, 3, 4, 5, 6, 7, 8, 9, 11]);
}));

test('a pie de calle está la que empieza abajo, aunque su centro pase de una planta', () => {
 const tramo = tramos(E)[0];
 assert.deepEqual([{ y: 3.5, alto: 6 }, { y: 1.25 }, { y: 4.45, alto: 1.5 }].map(m => aPieDeCalle({ tramo, s: 5, ...m })), [true, true, false]);
});

// ---------- piezas altas: el lienzo tiene un tope ----------
test('las piezas de lata dan el mismo lienzo que antes, entero y a un cuarto', () => {
 const de = (ancho: number, alto: number) => [1, 1 / 4].map(e => { const l = medidaLienzo({ ancho, alto }, e); return [l.width, l.height]; });
 assert.deepEqual(de(2, 1.5), [[1024, 768], [256, 192]]);
 assert.deepEqual(de(2.5, 1.7), [[1280, 870], [320, 218]]);
 assert.deepEqual(de(3, 1.9), [[1536, 973], [384, 243]]);
 assert.equal(PX, 0.512);
 for (const [ancho, alto] of [[2, 1.5], [2.5, 1.7], [3, 1.9]]) assert.equal(pxDe({ ancho, alto }), 0.512);
});
test('las altas no pasan de 1,6 Mpx', () => {
 for (const [ancho, alto] of [[2, 6], [6, 6]]) {
  const { width, height } = medidaLienzo({ ancho, alto }, 1);
  assert.ok(width * height <= 1_600_000 && width * height >= 1_500_000, `${width} × ${height}`);
  assert.ok(pxDe({ ancho, alto }) < PX);
 }
});
test('en una alta, los trazos y lo que se sube van a su resolución', () => {
 const { p, lienzos } = nuevas(), alta = { ancho: 6, alto: 6 }, k = pxDe(alta);
 const trazos = [{ ...T, puntos: [-3000, -3000, 3000, 3000] }];
 p.poner([{ ...P, y: 3.3, ...alta, trazos }]); ver(p, [55, 48]);
 const { width, height, hecho } = lienzos[0], X = (mm: number) => Math.round(width / 2 + mm * k), Y = (mm: number) => Math.round(height / 2 - mm * k);
 assert.ok(hecho.includes(`moveTo(${X(-3000)},${Y(-3000)})`) && hecho.includes(`lineTo(${X(3000)},${Y(3000)})`), hecho.join());
 // En curso y con uno nuevo: el rectángulo que se repinta está donde el trazo.
 const sitio: Sitio = { tramo: tramos(E)[0], s: 5, y: 3.3, ...alta }, punta = { ...T, puntos: [2500, 2500, 2600, 2500] };
 const rectangulo = (l: { hecho: string[] }) => l.hecho.filter(x => x.startsWith('clearRect(')).at(-1)!.slice(10, -1).split(',').map(Number);
 p.enCurso('g1', sitio, punta);
 const [x, y, w, h] = rectangulo(lienzos[0]);
 assert.ok(x < X(2500) && x + w > X(2600) && y < Y(2500) && y + h > Y(2500) && w < width / 10, `${[x, y, w, h]}`);
 p.enCurso('g1', sitio, null);
 lienzos[0].hecho.length = 0;
 p.poner([{ ...P, y: 3.3, ...alta, trazos: [...trazos, punta] }]);
 assert.ok(lienzos[0].hecho.includes(`lineTo(${X(2600)},${Y(2500)})`), lienzos[0].hecho.join());
});
const ALTA = { ancho: 2, alto: 6, y: 3.3 };
const ANCHA_ALTA = medidaLienzo(ALTA, 1).width, PEQUENA_ALTA = medidaLienzo(ALTA, 1 / 4).width;
test('con 6 altas cerca, enteras solo esas 6', () => {
 const { p, anchos, raiz } = larga();
 p.poner(MUCHAS.map((x, i) => (i < 6 ? { ...x, ...ALTA } : x))); ver(p, [55, 48]);
 const a = anchos();
 assert.equal(raiz.children.length, 30);
 for (let i = 0; i < 40; i++) assert.equal(a.get(i), i < 6 ? ANCHA_ALTA : i < 30 ? 256 : undefined, String(i));
});
test('en pequeño una alta también cuenta como dos', () => {
 const { p, anchos, raiz } = larga();
 p.poner(MUCHAS.map(x => ({ ...x, ...ALTA }))); ver(p, [55, 48]);
 assert.equal(raiz.children.length, 18);
 assert.deepEqual([cuantas(anchos(), ANCHA_ALTA), cuantas(anchos(), PEQUENA_ALTA)], [6, 12]);
});
test('una alta que no cabe entera va en pequeño, y ninguna de más lejos le quita el sitio', () => {
 const { p, anchos } = larga();
 p.poner(MUCHAS.map((x, i) => (i === 11 ? { ...x, ...ALTA } : x))); ver(p, [55, 48]);
 assert.deepEqual([anchos().get(10), anchos().get(11), anchos().get(12)], [1024, PEQUENA_ALTA, 256]);
});
test('una alta recién empezada, que aún no está en la lista, descuenta dos', () => {
 const { p, anchos } = larga();
 p.poner(MUCHAS.slice(0, 20)); ver(p, [55, 48]);
 p.enCurso('m:nueva', { tramo: tramos(LARGA)[0], s: 140, ...ALTA }, T);
 p.ver([55, 54]); while (p.preparar());
 assert.equal(cuantas(anchos(), 1024), 10);
});

test('el borde salpicado del chorro se pinta a su alfa y cabe en el trozo que se repinta', () => {
 const t = { color: '#e0245e', grosor: 240, puntos: [-500, 0, 500, 0] }, s = rociar(t), lienzo = { width: 1024, height: 768 };
 const l = lienzoFalso(); pintarTrazo(l.getContext() as unknown as CanvasRenderingContext2D, t, lienzo, s);
 const sin = lienzoFalso(); pintarTrazo(sin.getContext() as unknown as CanvasRenderingContext2D, t, lienzo, { ...s, salpicado: undefined });
 assert.notDeepEqual(l.hecho, sin.hecho);
 const solo = { linea: [0, 0], pasadas: [{ ancho: 1, alfa: 1 }], motas: [], chorretones: [], salpicado: { alfa: 0.5, motas: [[600, 300, 10] as [number, number, number]] } };
 const z = trozoDe(solo, lienzo)!;
 assert.ok(z[2] >= 512 + 610 * PX && z[1] <= 384 - 310 * PX, z.join());
 assert.ok(trozoDe(solo, lienzo, { ...solo, salpicado: { alfa: 0.5, motas: [] } })![2] >= 512 + 610 * PX);
});
test('continua: solo un chorro del mismo color que empieza donde acabó el anterior', () => {
 const a: Trazo = { color: '#e0245e', grosor: 240, puntos: [0, 0, 500, 20] }, b: Trazo = { ...a, puntos: [500, 20, 900, 0] };
 assert.equal(continua(a, b), true);
 assert.equal(continua(a, { ...b, puntos: [500.4, 19.7, 900, 0] }), true, 'el que se está pintando aún no está redondeado');
 for (const [x, y] of [[undefined, b], [a, { ...b, color: '#000000' }], [a, { ...b, puntos: [503, 20, 900, 0] }], [{ ...a, grosor: 110 }, { ...b, grosor: 110 }]] as const) assert.equal(continua(x, y), false);
});
