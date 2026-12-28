import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Edificio, Punto } from '../../datos/lib/tipos.ts';
import type { Pieza, Trazo } from '../calle/graffiti.ts';
import { enMundo, SEPARACION, tramos, type Sitio } from '../calle/pared.ts';
import { aZona, Piezas, pintarTrazo } from '../calle/piezas.ts';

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
 p.ver([55, 48]);
 assert.equal(raiz.children.length, 1);
 assert.equal(raiz.children[0].visible, true);
 p.ver([55, -150]);
 assert.equal(raiz.children[0].visible, false);
 p.ver(null);
 assert.equal(raiz.children[0].visible, false);
});
test('piezas: justo detrás de los pósters y mirando hacia fuera', () => {
 const { raiz, p } = nuevas(); p.poner([P]); p.ver([55, 48]);
 const m = raiz.children[0];
 m.updateMatrixWorld(true);
 const fuera = 50 - m.position.z;
 assert.ok(fuera < SEPARACION && fuera > 0.0525, String(fuera));
 assert.ok(m.getWorldDirection(new THREE.Vector3()).distanceTo(new THREE.Vector3(0, 0, -1)) < 1e-6);
});
test('piezas: una pared que ya no existe no se monta ni rompe', () => {
 const { raiz, p } = nuevas();
 p.poner([{ ...P, edificio: 'x' }, { ...P, id: 'g2', tramo: 9 }, { ...P, id: 'g3', s: 9.9 }]); p.ver([55, 48]);
 assert.equal(raiz.children.length, 0);
});
test('piezas: un trazo nuevo no repinta los anteriores; quitar uno, sí', () => {
 const { p, lienzos } = nuevas(); p.poner([P]); p.ver([55, 48]);
 const uno = trazados(lienzos[0]);
 p.poner([{ ...P, trazos: [{ ...T }, T] }]);
 assert.equal(trazados(lienzos[0]), 2 * uno);
 p.poner([P]);
 assert.equal(trazados(lienzos[0]), 3 * uno);
});
test('piezas: el trazo en curso se ve en una pared sin pieza, y si se descarta desaparece', () => {
 const { raiz, p } = nuevas(); p.poner([]); p.ver([55, 48]);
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
 const { p } = nuevas(); p.poner([P]); p.ver([55, 48]);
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
 p.poner([P, { ...P, id: 'g2', tramo: 1, y: 1.45, ancho: 3, alto: 1.9 }]); p.ver([55, 48]);
 const mide = raiz.children.map(m => { const { width, height } = ((m as THREE.Mesh).geometry as THREE.PlaneGeometry).parameters; return [width, height]; });
 assert.deepEqual(mide, [[2, 1.5], [3, 1.9]]);
 assert.deepEqual(lienzos.map(l => [l.width, l.height]), [[1024, 768], [1536, 973]]);
});
test('piezas: al borrar o destruir no queda nada', () => {
 const { raiz, p } = nuevas(); p.poner([P]); p.ver([55, 48]);
 p.poner([]);
 assert.equal(raiz.children.length, 0);
 p.poner([P]); p.destruir();
 assert.equal(raiz.children.length, 0);
});
test('pintarTrazo: un solo punto es un círculo; varios, una línea', () => {
 const a = lienzoFalso(), b = lienzoFalso();
 pintarTrazo(a.getContext() as unknown as CanvasRenderingContext2D, { ...T, puntos: [0, 0] }, { width: 1024, height: 768 });
 pintarTrazo(b.getContext() as unknown as CanvasRenderingContext2D, { ...T, puntos: [-1000, 750, 1000, -750] }, { width: 1024, height: 768 });
 assert.ok(a.hecho.some(x => x.startsWith('arc(512,384,')) && !a.hecho.includes('stroke()'), a.hecho.join());
 assert.ok(b.hecho.includes('moveTo(0,0)') && b.hecho.includes('lineTo(1024,768)') && b.hecho.includes('stroke()'), b.hecho.join());
});
