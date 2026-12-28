import { test } from 'node:test';
import assert from 'node:assert/strict';
import type * as THREE from 'three';
import { atlasDeLienzo, type Papel, type Tarjeta } from '../calle/atlas.ts';

const PAPEL: Papel = { fondo: '#f4eedf', tinta: '#1f3fae', margen: 16, filo: 4, margenFilo: 0 };

/** El navegador, lo justo: lienzos que apuntan lo que se les pide e imágenes que cargan (o no) cuando se les dice. */
class Imagen { static todas: Imagen[] = []; src = ''; onload: (() => void) | null = null; naturalWidth = 0; naturalHeight = 0;
 constructor() { Imagen.todas.push(this); }
 carga(w = 512, h = 512) { this.naturalWidth = w; this.naturalHeight = h; this.onload?.(); } }
type Lienzo = { width: number; height: number; pedido: unknown[][]; getContext(): object };
const lienzos: Lienzo[] = [];
function lienzo(): Lienzo {
 const pedido: unknown[][] = [], apunta = (n: string) => (...a: unknown[]) => { pedido.push([n, ...a]); };
 const c = { fillStyle: '', strokeStyle: '', lineWidth: 0, fillRect: apunta('fillRect'), drawImage: apunta('drawImage'), strokeRect: apunta('strokeRect') };
 const l = { width: 0, height: 0, pedido, getContext: () => c };
 lienzos.push(l);
 return l;
}
Object.assign(globalThis, { Image: Imagen, document: { createElement: lienzo } });

function nuevo() {
 lienzos.length = Imagen.todas.length = 0;
 const a = atlasDeLienzo(2048, 256, PAPEL), subidas: number[][] = [];
 let version: number | null = null, mapas = 0;
 const gl = { texSubImage2D: (_t: number, _n: number, x: number, y: number, _f: number, _k: number, l: Lienzo) => { subidas.push([x, y, l.width, l.height]); }, generateMipmap() { mapas++; } };
 const tarjeta = { getContext: () => gl, state: { bindTexture() {}, pixelStorei() {}, unbindTexture() {} }, properties: { get: () => (version === null ? {} : { __webglTexture: {}, __version: version }) } } as unknown as Tarjeta;
 return { a, tarjeta, subidas, mapas: () => mapas, estrenar: () => { version = (a.textura as THREE.Texture).version; } };
}

test('al cambiar una casilla se sube solo esa; antes de estrenar la textura, nada', () => {
 const { a, tarjeta, subidas, mapas, estrenar } = nuevo();
 a.pintar(0, 'uno', () => {}); a.subir(tarjeta);
 assert.deepEqual(subidas, []);
 estrenar(); a.subir(tarjeta);
 assert.deepEqual(subidas, [], 'ya subió entera');
 a.pintar(9, 'dos', () => {}); a.pintar(63, 'tres', () => {}); a.subir(tarjeta);
 assert.deepEqual(subidas, [[256, 1536, 256, 256], [1792, 0, 256, 256]]); // contando desde abajo
 assert.equal(mapas(), 1);
 a.subir(tarjeta); assert.equal(subidas.length, 2);
});
test('una imagen que falla deja su casilla en blanco y no afecta a las demás', () => {
 const { a } = nuevo(), listas: string[] = [];
 a.pintar(0, 'rota', () => { listas.push('rota'); }); a.pintar(1, 'buena', () => { listas.push('buena'); });
 Imagen.todas[1].carga();
 assert.deepEqual(listas, ['buena']);
 assert.deepEqual(lienzos[0].pedido.filter(x => x[0] === 'drawImage'), [['drawImage', Imagen.todas[1], 272, 16, 224, 224]]);
 // las dos tienen papel y filo
 assert.deepEqual(lienzos[0].pedido.filter(x => x[0] === 'strokeRect').slice(0, 2), [['strokeRect', 2, 2, 252, 252], ['strokeRect', 258, 2, 252, 252]]);
});
test('si la casilla pasa a otra firma, la imagen de la anterior ya no se dibuja', () => {
 const { a } = nuevo(), listas: string[] = [];
 a.pintar(0, 'una', () => { listas.push('una'); }); a.pintar(0, 'otra', () => { listas.push('otra'); });
 Imagen.todas[0].carga(); assert.deepEqual(listas, []);
 Imagen.todas[1].carga(64, 32); assert.deepEqual(listas, ['otra']);
 assert.deepEqual(lienzos[0].pedido.filter(x => x[0] === 'drawImage'), [['drawImage', Imagen.todas[1], 16, 72, 224, 112]]);
});
