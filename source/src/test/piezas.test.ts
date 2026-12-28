import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import type { Pieza, Trazo } from '../calle/graffiti.ts';
import { rociar } from '../calle/spray.ts';
import { enMundo, SEPARACION, tramos, type Sitio } from '../calle/pared.ts';
import { aZona, Piezas, pintarTrazo, trozoDe } from '../calle/piezas.ts';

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
test('piezas: un trazo nuevo no repinta los anteriores; quitar uno, sí', () => {
 const { p, lienzos } = nuevas(); p.poner([P]); ver(p, [55, 48]);
 const uno = trazados(lienzos[0]);
 p.poner([{ ...P, trazos: [{ ...T }, T] }]);
 assert.equal(trazados(lienzos[0]), 2 * uno);
 p.poner([P]);
 assert.equal(trazados(lienzos[0]), 3 * uno);
});
test('piezas: el trazo en curso se ve en una pared sin pieza, y si se descarta desaparece', () => {
 const { raiz, p } = nuevas(); p.poner([]); ver(p, [55, 48]);
 const sitio: Sitio = { tramo: tramos(E)[0], s: 5, y: 1.25 };
 p.enCurso(sitio, T);
 assert.equal(raiz.children.length, 1);
 p.enCurso(sitio, null);
 assert.equal(raiz.children.length, 0);
 p.enCurso(sitio, T);
 p.poner([P]);
 p.enCurso(sitio, null);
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
 p.enCurso({ tramo: tramos(E)[0], s: 5, y: 1.25 }, { ...T, puntos: [300, 300, 400, 400] });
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
test('piezas: si se pinta encima o cambia mientras se prepara, no falta ni sobra nada', () => {
 const trazos = Array.from({ length: 9 }, (_, k): Trazo => ({ ...T, puntos: [0, 0, 100 + k, -40] })), reloj = performance.now, entera = nuevas();
 entera.p.poner([{ ...P, trazos }]); ver(entera.p, [55, 48]);
 let t = 0;
 const a = nuevas(), b = nuevas();
 performance.now = () => (t += 3);
 try {
  for (const x of [a, b]) { x.p.poner([{ ...P, trazos }]); x.p.ver([55, 48]); assert.equal(x.p.preparar(), true); }
 } finally { performance.now = reloj; }
 a.p.enCurso({ tramo: tramos(E)[0], s: 5, y: 1.25 }, T);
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
 p.enCurso(sitio, T); p.subir(renderer);
 assert.equal(subidas.length, 0, 'sin estrenar: la sube Three.js entera');
 version = (((raiz.children[0] as THREE.Mesh).material as THREE.MeshToonMaterial).map!).version;
 p.subir(renderer);
 assert.equal(subidas.length, 0, 'sin cambios no se sube nada');
 p.enCurso(sitio, { ...T, puntos: [...T.puntos, 200, -40] }); p.subir(renderer);
 assert.equal(subidas.length, 1);
 const [x, y, w, h] = subidas[0], { width, height } = lienzos[0];
 assert.ok(w * h < width * height / 20, `${w} × ${h}`);
 assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height);
 // La punta nueva, en (200, −40) mm: en la textura, contando desde abajo.
 const X = width / 2 + 200 * 0.512, Y = height / 2 - 40 * 0.512;
 assert.ok(x < X && x + w > X && y < Y && y + h > Y);
});
