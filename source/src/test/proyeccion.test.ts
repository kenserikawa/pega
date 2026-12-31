// El boceto translúcido en la pared: entre lo que ya había y lo que se pinta, y solo de cerca.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Edificio } from '../../datos/lib/tipos.ts';
import type { Pieza, Trazo } from '../calle/graffiti.ts';
import { tramos, type Sitio } from '../calle/pared.ts';
import { Piezas, pxDe } from '../calle/piezas.ts';
import { centroDeCelda } from '../calle/boceto.ts';
import { Proyecciones } from '../calle/proyeccion.ts';

const E: Edificio = { id: 'e', planta: [[50, 50], [60, 50], [60, 60], [50, 60], [50, 50]], plantas: 3, altura: 9.6 };
const T: Trazo = { color: '#f96358', grosor: 50, puntos: [0, 0, 120, -40] };
const SITIO: Sitio = { tramo: tramos(E)[0], s: 5, y: 1.25, ancho: 2, alto: 1.5 };
const pieza = (id: string): Pieza => ({ id, edificio: 'e', tramo: 0, s: 5, y: 1.25, ancho: 2, alto: 1.5, fecha: '2026-12-29T10:00:00.000Z', trazos: [T] });
const lienzo = () => ({ width: 0, height: 0, getContext: () => new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : () => {}), set: (o, k: string, v) => { o[k] = v; return true; } }) }) as unknown as HTMLCanvasElement;
function nuevas(...ids: string[]) {
 const raiz = new THREE.Group(), piezas = new Piezas(raiz, [E], () => {}, lienzo), guias = new THREE.Group(), x = new Proyecciones(guias, id => piezas.ordenDe(id), lienzo);
 piezas.poner(ids.map(pieza)); piezas.ver([55, 48]); while (piezas.preparar());
 return { raiz, piezas, guias, x };
}
const guia = (g: THREE.Group) => g.children.find(m => m.name === 'boceto')!;

test('proyección: a 11 m se ve, a 13 no, salvo la que se pinta; desde el aire, ninguna', () => {
 const { guias, x } = nuevas('g1');
 x.poner([{ id: 'g1', sitio: SITIO, boceto: [T] }]);
 const se = (z: number | null, siempre: string | null = null) => { x.ver(z === null ? null : [55, z], siempre); return guia(guias).visible; };
 assert.deepEqual([se(39), se(37), se(37, 'g1'), se(null)], [true, false, true, false]);
});
test('proyección: por encima de lo viejo y por debajo de lo suyo, también antes del primer trazo', () => {
 const { raiz, piezas, guias, x } = nuevas('vieja', 'g1');
 const orden = (id: string) => piezas.ordenDe(id);
 x.poner([{ id: 'g1', sitio: SITIO, boceto: [T] }]);
 assert.deepEqual(raiz.children.map(m => m.renderOrder).sort(), [orden('vieja'), orden('g1')].sort());
 assert.ok(guia(guias).renderOrder > orden('vieja') && guia(guias).renderOrder < orden('g1'));
 x.poner([{ id: 'nueva', sitio: SITIO, boceto: [T] }]);
 assert.ok(guia(guias).renderOrder > orden('g1') && guia(guias).renderOrder < orden('nueva'));
 piezas.poner([pieza('vieja'), pieza('g1'), pieza('otra'), pieza('nueva')]);
 x.ver([55, 48], null);
 assert.ok(guia(guias).renderOrder > orden('otra') && guia(guias).renderOrder < orden('nueva'));
});
test('proyección: al quitarla se suelta todo, y la misma no se rehace', () => {
 const { guias, x } = nuevas('g1'), b = [T];
 x.poner([{ id: 'g1', sitio: SITIO, boceto: b }]);
 const m = guia(guias) as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
 let sueltos = 0;
 for (const y of [m.geometry, m.material, m.material.map!]) (y as THREE.EventDispatcher<{ dispose: object }>).addEventListener('dispose', () => sueltos++);
 x.poner([{ id: 'g1', sitio: SITIO, boceto: b }]);
 assert.equal(guia(guias), m);
 x.poner([]);
 assert.deepEqual([guias.children.length, sueltos], [0, 3]);
});
test('proyección: la misma pieza a otro nivel se vuelve a poner a su altura', () => {
 const { guias, x } = nuevas('g1'), b = [T];
 x.poner([{ id: 'g1', sitio: SITIO, boceto: b }]);
 const y = guia(guias).position.y;
 x.poner([{ id: 'g1', sitio: { ...SITIO, y: SITIO.y + 3.2 }, boceto: b }]);
 assert.ok(Math.abs(guia(guias).position.y - y - 3.2) < 1e-9);
});
test('proyección: lo que se sale se señala por encima de lo pintado, y se quita', () => {
 const { piezas, guias, x } = nuevas('g1');
 x.poner([{ id: 'g1', sitio: SITIO, boceto: [T] }]);
 x.fallos('g1', [3, 4]);
 const f = guias.children.find(m => m.name === 'fallos')!;
 assert.ok(f.renderOrder > piezas.ordenDe('g1') && f.renderOrder < 0);
 x.fallos(null, []);
 assert.equal(guias.children.some(m => m.name === 'fallos'), false);
});
test('proyección: en una pieza alta, el boceto y los fallos van a la resolución de su lienzo', () => {
 const alta: Sitio = { ...SITIO, y: 3.3, ancho: 6, alto: 6 }, lienzos: { width: number; height: number; arcos: number[][]; lineas: number[][] }[] = [];
 const apuntado = () => {
  const l = { width: 0, height: 0, arcos: [] as number[][], lineas: [] as number[][], getContext: () => new Proxy({} as Record<string, unknown>, { get: (o, k: string) => k in o ? o[k] : (...a: number[]) => { if (k === 'arc') l.arcos.push(a); if (k === 'lineTo') l.lineas.push(a); }, set: (o, k: string, v) => { o[k] = v; return true; } }) };
  lienzos.push(l);
  return l as unknown as HTMLCanvasElement;
 };
 const x = new Proyecciones(new THREE.Group(), () => -0.5, apuntado);
 x.poner([{ id: 'g1', sitio: alta, boceto: [{ ...T, puntos: [0, 0, 3000, 3000] }] }]);
 x.fallos('g1', [0]);
 const [guia, fallos] = lienzos, k = pxDe({ ancho: 6, alto: 6 }), [px, py] = centroDeCelda(0);
 assert.deepEqual(guia.lineas.at(-1), [guia.width / 2 + 3000 * k, guia.height / 2 - 3000 * k]);
 assert.deepEqual(fallos.arcos[0].slice(0, 2), [fallos.width / 2 + px * k, fallos.height / 2 - py * k]);
});
