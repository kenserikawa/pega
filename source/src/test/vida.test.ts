// La vida de la calle en la web: descarga su fichero aparte y lo dibuja alrededor de quien anda, sin estorbar la carga ni el juego.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { compactarVida, type DatosVida, gradosARumbo, vidaVacia } from '../../datos/lib/vida.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { azar } from '../calle/casas.ts';
import { crearGrafico } from '../calle/grafico.ts';
import { geometriaVida } from '../calle/mobiliario.ts';
import { crearMundo, moverCuerpo, RADIO_POSTE } from '../calle/mundo.ts';
import { LLANO } from '../calle/terreno.ts';
import { type OpcionesVida, Vida } from '../calle/vida.ts';
import { ZONA_PRUEBA } from './zonaPrueba.ts';

const { vista: VISTA, sombra: SOMBRA, paso: PASO, espera: ESPERA } = AJUSTES.vida;
/** Un árbol junto al jugador, otro en el anillo lejano, otro fuera de la vista, y un banco y una papelera cerca. */
const DATOS: DatosVida = { ...vidaVacia(), arboles: [[100, 100], [100, 100 + SOMBRA + 20], [100, 100 + VISTA + 45]], tallas: [1, 2, 0], bancos: [{ p: [104, 100], rumbo: gradosARumbo(90) }], papeleras: [[96, 100]] };
const AQUI: Punto = [100, 96];
const tris = (d: Partial<DatosVida>, detalle = true) => geometriaVida({ ...vidaVacia(), ...d }, LLANO, detalle).getAttribute('position').count / 3;
const triangulos = (o: THREE.Object3D) => (o as THREE.Mesh).geometry.getAttribute('position').count / 3;
const respuesta = (cuerpo: unknown, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => cuerpo }) as Response;
const tic = () => new Promise<void>(r => setImmediate(r));

function montar(descargar: () => Promise<Response>, mas: OpcionesVida = {}) {
 const avisos: number[] = [], esperas: { f: () => void; ms: number }[] = [], reloj = { t: 1000 };
 const vida = new Vida(crearGrafico(ZONA_PRUEBA), { descargar, ahora: () => reloj.t, avisar: () => avisos.push(reloj.t), despues: (f, ms) => esperas.push({ f, ms }), quieto: () => false, azar: azar(11), ...mas });
 // Las dos mallas de árboles, muebles y locales (la bandada de palomas va aparte).
 const mallas = () => vida.raiz.children.slice(0, 2).filter(x => x.visible && triangulos(x) > 0);
 return { vida, avisos, esperas, reloj, mallas };
}
const buena = () => Promise.resolve(respuesta(compactarVida(DATOS)));
/** Trabaja hasta que no queda nada, y devuelve cuántos trabajos ha hecho. */
const todo = (vida: Vida, p: Punto | null, mundo: ReturnType<typeof crearMundo> | null = null) => { let n = 0; while (vida.trabajar(p, mundo)) assert.ok(++n < 20, 'no acaba nunca'); return n; };

test('Vida: al crearla no pide nada ni está lista, y trae su malla de prueba, oculta, con el material de las de verdad', () => {
 let pedidas = 0;
 const { vida, mallas } = montar(() => { pedidas++; return buena(); });
 assert.equal(pedidas, 0, 'el fichero se pide con el primer trabajo de fondo: después de enseñar el barrio');
 assert.equal(mallas().length, 0);
 assert.equal(vida.pruebas.length, 2, 'la de árboles y muebles, y la de las palomas');
 const prueba = vida.pruebas[0] as THREE.Mesh;
 assert.ok((vida.pruebas[1] as THREE.InstancedMesh).isInstancedMesh && !vida.pruebas[1].visible);
 assert.equal(prueba.visible, false);
 assert.equal(prueba.frustumCulled, false, 'el ensayo tiene que dibujarla aunque no esté delante');
 assert.ok(prueba.castShadow && prueba.receiveShadow);
 for (const a of ['position', 'normal', 'color', 'uv']) assert.ok(prueba.geometry.getAttribute(a), a);
 assert.equal(vida.raiz.children.length, 3);
 assert.ok((vida.raiz.children[2] as THREE.InstancedMesh).isInstancedMesh && !vida.raiz.children[2].visible, 'la bandada, vacía');
 for (const m of vida.raiz.children.slice(0, 2) as THREE.Mesh[]) { assert.equal(m.material, prueba.material); assert.equal(m.receiveShadow, true); assert.equal(m.matrixAutoUpdate, false); }
 assert.deepEqual((vida.raiz.children as THREE.Mesh[]).map(m => m.castShadow), [true, false, false], 'solo la de cerca da sombra: el mapa de sombras no llega más lejos');
 const mat = prueba.material as THREE.MeshToonMaterial;
 assert.ok(mat.isMeshToonMaterial && mat.vertexColors && mat.map && mat.gradientMap);
 assert.equal(vida.animar(0, null, new THREE.PerspectiveCamera()), false);
});

test('Vida: el primer trabajo pide el fichero, una sola vez, y mientras llega no hay nada que hacer', () => {
 let pedidas = 0;
 const { vida } = montar(() => { pedidas++; return new Promise(() => {}); });
 assert.equal(vida.trabajar(null, null), false);
 assert.equal(vida.trabajar(AQUI, null), false);
 assert.equal(pedidas, 1);
});

for (const [caso, descargar] of [
 ['un 404', () => Promise.resolve(respuesta('no está', false))],
 ['un JSON roto', () => Promise.resolve({ ok: true, json: async () => { throw new SyntaxError('roto'); } } as unknown as Response)],
 ['un fichero que no es de vida', () => Promise.resolve(respuesta({ version: 7 }))],
 ['una red caída', () => Promise.reject(new TypeError('sin red'))],
 ['una descarga que lanza', () => { throw new Error('ni empieza'); }],
] as [string, () => Promise<Response>][])
 test(`Vida: con ${caso}, el juego sigue sin vida en la calle`, async () => {
  const { vida, avisos, mallas } = montar(descargar);
  assert.equal(vida.listaEn(AQUI), false);
  vida.trabajar(AQUI, null);
  await tic();
  assert.equal(vida.listaEn(AQUI), true, 'no hay nada que esperar');
  assert.equal(avisos.length, 1, 'avisa, por si alguien esperaba para bajar');
  assert.equal(todo(vida, AQUI, crearMundo(ZONA_PRUEBA)), 0);
  vida.ver(AQUI);
  assert.equal(mallas().length, 0);
  vida.destruir();
 });

test('Vida: si el fichero tarda, a los dos segundos y medio se baja a la calle sin él; cuando llega, se pone', async () => {
 let llegar: (r: Response) => void = () => {};
 const { vida, avisos, esperas, reloj, mallas } = montar(() => new Promise(r => { llegar = r; }));
 vida.trabajar(AQUI, null);
 assert.equal(vida.listaEn(AQUI), false);
 assert.equal(vida.listaEn(AQUI), false);
 assert.deepEqual(esperas.map(e => e.ms), [ESPERA * 1000], 'pide que le despierten una vez, cuando venza la espera');
 reloj.t += ESPERA - 0.1;
 assert.equal(vida.listaEn(AQUI), false);
 reloj.t += 0.1;
 esperas[0].f();
 assert.equal(avisos.length, 1);
 assert.equal(vida.listaEn(AQUI), true);
 assert.equal(vida.listaEn([150, 30]), true, 'y ya no vuelve a hacer esperar a nadie');
 llegar(respuesta(compactarVida(DATOS)));
 await tic();
 assert.equal(avisos.length, 2);
 assert.ok(todo(vida, AQUI) > 0);
 vida.ver(AQUI);
 assert.equal(mallas().length, 2);
});

test('Vida: con el fichero, dibuja lo de cerca con sombra y lo de lejos sin ella, y nada de más allá', async () => {
 const { vida, avisos, mallas } = montar(buena);
 vida.trabajar(AQUI, null);
 await tic();
 assert.equal(avisos.length, 1);
 assert.equal(vida.listaEn(AQUI), false, 'ha llegado, pero aún no está dibujado');
 assert.ok(todo(vida, AQUI) >= 1);
 assert.equal(vida.listaEn(AQUI), true);
 const [cerca, lejos] = vida.raiz.children as THREE.Mesh[];
 assert.equal(triangulos(cerca), tris({ arboles: [DATOS.arboles[0]], tallas: [1], bancos: DATOS.bancos, papeleras: DATOS.papeleras }));
 assert.equal(triangulos(lejos), tris({ arboles: [DATOS.arboles[1]], tallas: [2] }, false), 'de lejos, con menos detalle');
 assert.ok(triangulos(lejos) < tris({ arboles: [DATOS.arboles[1]], tallas: [2] }));
 assert.ok(cerca.geometry.boundingSphere && lejos.geometry.boundingSphere, 'la esfera, ya calculada: no en el primer fotograma en que se ve');
 // Desde el aire no se ve; a pie de calle, sí.
 assert.equal(vida.raiz.visible, false);
 vida.ver(AQUI);
 assert.equal(vida.raiz.visible, true);
 assert.equal(mallas().length, 2);
 vida.ver(null);
 assert.equal(vida.raiz.visible, false);
});

test('Vida: se rehace al andar un trecho, no a cada paso, y lo que queda atrás se quita', async () => {
 const { vida } = montar(buena);
 vida.trabajar(AQUI, null);
 await tic();
 todo(vida, AQUI);
 const [cerca, lejos] = vida.raiz.children as THREE.Mesh[], antes = cerca.geometry;
 assert.equal(todo(vida, [AQUI[0] + PASO - 1, AQUI[1]]), 0, 'a menos de un paso de donde se hizo, vale lo hecho');
 assert.equal(vida.listaEn([AQUI[0] + PASO - 1, AQUI[1]]), true);
 assert.equal(cerca.geometry, antes);
 // Hacia el sur: el árbol lejano pasa a estar cerca y el que no se veía, a verse; el primero y los muebles quedan lejos.
 const alla: Punto = [100, 100 + SOMBRA + 20];
 assert.equal(vida.listaEn(alla), false);
 assert.ok(todo(vida, alla) >= 1);
 assert.equal(vida.listaEn(alla), true);
 assert.notEqual(cerca.geometry, antes);
 assert.equal(triangulos(cerca), tris({ arboles: [DATOS.arboles[1]], tallas: [2] }));
 assert.equal(triangulos(lejos), tris({ arboles: [DATOS.arboles[0], DATOS.arboles[2]], tallas: [1, 0] }, false), 'el banco y la papelera, de lejos, no se dibujan');
 // Donde no hay nada, las mallas se quedan vacías y ocultas: ni un dibujo.
 todo(vida, [100, -900]);
 vida.ver([100, -900]);
 assert.equal(triangulos(cerca) + triangulos(lejos), 0);
 assert.ok(!cerca.visible && !lejos.visible);
});

test('Vida: sin foco (desde el aire, sin haber elegido dónde bajar) no dibuja nada, pero sí pide el fichero y pone los choques', async () => {
 const { vida, mallas } = montar(buena), mundo = crearMundo(ZONA_PRUEBA);
 vida.trabajar(null, null);
 await tic();
 assert.equal(todo(vida, null, mundo), 1, 'los obstáculos');
 assert.equal(mallas().length, 0);
 let p: Punto = [100, 97];
 for (let k = 0; k < 80; k++) p = moverCuerpo(mundo, p, [0, 0.05]);
 assert.ok(p[1] < 100 - 0.2 - RADIO_POSTE + 0.07 + 1e-6, `se para ante el tronco: ${p}`);
});

test('Vida: los choques se ponen una sola vez, cuando hay mundo', async () => {
 const { vida } = montar(buena), mundo = crearMundo(ZONA_PRUEBA);
 const cuenta = () => [...mundo.celdas.values()].reduce((n, c) => n + (c.obstaculos?.length ?? 0), 0);
 vida.trabajar(AQUI, null);
 await tic();
 todo(vida, AQUI, null);
 assert.equal(cuenta(), 0);
 assert.equal(todo(vida, AQUI, mundo), 1);
 const puestos = cuenta();
 assert.ok(puestos >= 3 + 3 + 1, `${puestos}`);
 todo(vida, [AQUI[0] + 3 * PASO, AQUI[1]], mundo);
 assert.equal(cuenta(), puestos);
});

test('Vida: destruida, lo que llegue tarde se ignora', async () => {
 let llegar: (r: Response) => void = () => {};
 const { vida, avisos, esperas } = montar(() => new Promise(r => { llegar = r; }));
 vida.trabajar(AQUI, null);
 vida.listaEn(AQUI);
 vida.destruir();
 llegar(respuesta(compactarVida(DATOS)));
 await tic();
 esperas[0]?.f();
 assert.equal(avisos.length, 0);
 assert.equal(vida.trabajar(AQUI, null), false);
});

test('Vida: desde el aire (animar sin jugador) deja de verse, sin que nadie más tenga que ocultarla', () => {
 const { vida } = montar(buena), camara = new THREE.PerspectiveCamera();
 vida.ver([100, 97]);
 assert.equal(vida.raiz.visible, true);
 vida.animar(0, { p: [100, 97] }, camara);
 assert.equal(vida.raiz.visible, true, 'a pie de calle no la toca');
 assert.equal(vida.animar(16, null, camara), false);
 assert.equal(vida.raiz.visible, false);
});

test('Vida: si el fichero no llega, lo dice en la consola, una vez; si llega, no dice nada', async () => {
 const dichos: unknown[][] = [], antes = console.warn;
 console.warn = (...a: unknown[]) => { dichos.push(a); };
 try {
  const malas: (() => Promise<Response>)[] = [
   () => Promise.resolve(respuesta(null, false)),
   () => Promise.reject(new Error('sin red')),
   () => Promise.resolve(respuesta({ ...compactarVida(DATOS), version: 99 })),
   () => { throw new Error('ni se pudo pedir'); },
  ];
  for (const mala of malas) {
   const { vida } = montar(mala);
   for (let k = 0; k < 3; k++) { vida.trabajar(null, null); await tic(); }
  }
  assert.equal(dichos.length, malas.length, 'una vez por cada descarga fallida');
  for (const d of dichos) assert.match(String(d[0]), /vida de la calle/);
  const { vida } = montar(buena);
  for (let k = 0; k < 3; k++) { vida.trabajar(null, null); await tic(); }
  assert.equal(dichos.length, malas.length);
 } finally { console.warn = antes; }
});

test('Vida: en el navegador, la textura son los pictogramas, dibujados al arrancar en un lienzo de 256 × 256 y guardados como píxeles (si el navegador vacía el lienzo, los árboles no salen negros)', () => {
 const llamadas = new Set<string>();
 const pixeles = new Uint8ClampedArray(256 * 256 * 4).fill(255);
 const lapiz = new Proxy({}, { get: (_, k) => (k === 'getImageData' ? () => ({ data: pixeles, width: 256, height: 256 }) : typeof k === 'string' ? () => { llamadas.add(k); } : undefined), set: () => true });
 const lienzo = { width: 0, height: 0, getContext: (tipo: string) => (tipo === '2d' ? lapiz : null) };
 const mundo = globalThis as { document?: unknown };
 mundo.document = { baseURI: 'http://prueba/', createElement: (que: string) => { assert.equal(que, 'canvas'); return lienzo; } };
 try {
  const { vida } = montar(buena);
  const mapa = ((vida.pruebas[0] as THREE.Mesh).material as THREE.MeshToonMaterial).map as THREE.DataTexture;
  assert.ok(mapa.isDataTexture, 'no depende del lienzo');
  assert.deepEqual([mapa.image.width, mapa.image.height, mapa.image.data!.length], [256, 256, 256 * 256 * 4]);
  assert.equal(mapa.image.data![0], 255);
  assert.equal(mapa.flipY, true, 'la primera fila es la de arriba, como en un lienzo');
  assert.ok(mapa.generateMipmaps);
  assert.deepEqual([lienzo.width, lienzo.height], [256, 256]);
  assert.equal(mapa.colorSpace, THREE.SRGBColorSpace, 'los colores del dibujo son los de la paleta');
  for (const k of ['fillRect', 'strokeRect', 'stroke', 'fill']) assert.ok(llamadas.has(k), k);
  vida.destruir();
 } finally { delete mundo.document; }
});

// —— Palomas ——

/** Una cámara a la altura de los ojos en `p`, mirando hacia `hacia`. */
function camaraEn(p: Punto, hacia: Punto): THREE.PerspectiveCamera {
 const c = new THREE.PerspectiveCamera(65, 16 / 10, 0.1, 500);
 c.position.set(p[0], 1.6, p[1]);
 c.lookAt(hacia[0], 1, hacia[1]);
 c.updateMatrixWorld();
 return c;
}
const bandadaDe = (vida: Vida) => vida.raiz.children[2] as THREE.InstancedMesh;
/** La vida con su fichero y su mundo, lista para animar; el árbol de DATOS queda a 20 m al sur de YO. */
async function conMundo(mas: OpcionesVida = {}) {
 const r = montar(buena, mas), mundo = crearMundo(ZONA_PRUEBA);
 r.vida.trabajar(null, null);
 await tic();
 todo(r.vida, AQUI, mundo);
 return r;
}
const YO: Punto = [100, 80];
/** Anima `segundos` a diez fotogramas por segundo; devuelve lo que dijo `animar` en cada uno. */
function animar(vida: Vida, desde: number, segundos: number, camara: THREE.Camera, jugador: { p: Punto } | null = { p: YO }): boolean[] {
 const r: boolean[] = [];
 for (let ms = desde; ms < desde + segundos * 1000; ms += 100) r.push(vida.animar(ms, jugador, camara));
 return r;
}

/** Dónde está cada paloma de la bandada (su cuerpo, la primera de sus cinco piezas). */
function cuerpos(vida: Vida): THREE.Vector3[] {
 const b = bandadaDe(vida), m = new THREE.Matrix4(), r: THREE.Vector3[] = [];
 for (let i = 0; i < b.count; i += 5) { b.getMatrixAt(i, m); r.push(new THREE.Vector3().setFromMatrixPosition(m)); }
 return r;
}
/** ¿Hay alguna paloma en el campo de la cámara? `holgura`: cuántos metros fuera del campo cuentan todavía. (En la zona de prueba no hay casas que las tapen.) */
function aLaVista(vida: Vida, camara: THREE.Camera, holgura = 0): boolean {
 const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
 return cuerpos(vida).some(p => f.intersectsSphere(new THREE.Sphere(p, holgura)));
}

test('Vida: las palomas bajan donde no se ven y, mientras no se ven, no piden fotogramas; al mirarlas, sí', async () => {
 const { vida } = await conMundo(), deEspaldas = camaraEn(YO, [100, 0]);
 assert.equal(bandadaDe(vida).count, 0);
 let habia = 0, pedidos = 0;
 for (let ms = 0; ms < 30000; ms += 100) {
  const pide = vida.animar(ms, { p: YO }, deEspaldas), hay = bandadaDe(vida).count;
  if (hay > habia) assert.ok(!aLaVista(vida, deEspaldas), 'una bandada ha bajado a la vista');
  if (aLaVista(vida, deEspaldas)) assert.equal(pide, true, 'se mueven a la vista: hace falta otro fotograma');
  if (!aLaVista(vida, deEspaldas, 1)) assert.equal(pide, false, 'nadie las ve: el bucle de dibujo puede dormirse');
  habia = hay;
  if (pide) pedidos++;
 }
 assert.ok(bandadaDe(vida).count >= 3 * 5 && bandadaDe(vida).visible, `${bandadaDe(vida).count} piezas`);
 assert.ok(pedidos < 150, `casi siempre fuera de la vista, y se han pedido ${pedidos} fotogramas de 300`);
 // Al volverse hacia una de ellas, hay que seguir dibujando.
 const una = cuerpos(vida)[0];
 assert.equal(vida.animar(30000, { p: YO }, camaraEn(YO, [una.x, una.z])), true);
 // Desde el aire (sin jugador) se van, y no se pide nada.
 assert.equal(vida.animar(30100, null, deEspaldas), false);
 assert.deepEqual([bandadaDe(vida).count, bandadaDe(vida).visible], [0, false]);
});

test('Vida: mirando hacia el banco y el árbol, y sin otra acera de calle a mano, no baja ninguna (no aparecen de la nada)', async () => {
 // YO está a 80 m de la única calle de la zona de prueba: fuera de ese banco y ese árbol no hay dónde bajar.
 const { vida } = await conMundo(), deFrente = camaraEn(YO, [100, 100]);
 assert.ok(animar(vida, 0, 30, deFrente).every(x => x === false));
 assert.equal(bandadaDe(vida).count, 0);
 // Al darles la espalda, bajan.
 animar(vida, 30000, 15, camaraEn(YO, [100, 0]));
 assert.ok(bandadaDe(vida).count >= 3 * 5);
});

test('Vida: con «reducir movimiento» no hay palomas y nunca se pide un fotograma', async () => {
 const { vida } = await conMundo({ quieto: () => true }), deEspaldas = camaraEn(YO, [100, 0]), deFrente = camaraEn(YO, [100, 100]);
 assert.ok(animar(vida, 0, 30, deEspaldas).every(x => x === false));
 assert.equal(vida.animar(30000, { p: YO }, deFrente), false);
 assert.deepEqual([bandadaDe(vida).count, bandadaDe(vida).visible], [0, false]);
});

test('Vida: si se activa «reducir movimiento» con palomas en la calle, se van', async () => {
 let quieto = false;
 const { vida } = await conMundo({ quieto: () => quieto }), deEspaldas = camaraEn(YO, [100, 0]);
 animar(vida, 0, 30, deEspaldas);
 assert.ok(bandadaDe(vida).count > 0);
 quieto = true;
 assert.equal(vida.animar(30000, { p: YO }, camaraEn(YO, [100, 100])), false);
 assert.equal(bandadaDe(vida).count, 0);
});

test('Vida: sin fichero o sin mundo no hay palomas, y animar no falla', async () => {
 const sinFichero = montar(() => Promise.resolve(respuesta(null, false)));
 sinFichero.vida.trabajar(null, null);
 await tic();
 assert.ok(animar(sinFichero.vida, 0, 5, camaraEn(YO, [100, 0])).every(x => x === false));
 const sinMundo = montar(buena);
 sinMundo.vida.trabajar(null, null);
 await tic();
 assert.ok(animar(sinMundo.vida, 0, 5, camaraEn(YO, [100, 0])).every(x => x === false));
 assert.equal(bandadaDe(sinMundo.vida).count, 0);
});

test('Vida: al acercarse a una bandada, echa a volar', async () => {
 const { vida } = await conMundo(), deEspaldas = camaraEn(YO, [100, 0]);
 animar(vida, 0, 30, deEspaldas);
 const m = new THREE.Matrix4(), cuerpo = new THREE.Vector3();
 bandadaDe(vida).getMatrixAt(0, m);
 cuerpo.setFromMatrixPosition(m);
 const suelo = cuerpo.y;
 // De un fotograma a otro, a dos metros de la primera paloma (andando: 1 m/s).
 const junto: Punto = [cuerpo.x, cuerpo.z - 2];
 vida.animar(30000, { p: [junto[0], junto[1] - 0.1] }, deEspaldas);
 animar(vida, 30100, 1.5, deEspaldas, { p: junto });
 bandadaDe(vida).getMatrixAt(0, m);
 assert.ok(new THREE.Vector3().setFromMatrixPosition(m).y > suelo + 1, 'ya va por el aire');
 vida.destruir();
});

test('Vida: al pintar junto a un coche aparcado, no se dibuja; al acabar, vuelve', async () => {
 const coche = { p: [103, 96] as Punto, rumbo: 0, hondo: false }, lejano = { ...coche, p: [100, 96 + AJUSTES.vida.aparta + 5] as Punto };
 const { vida, mallas } = montar(() => Promise.resolve(respuesta(compactarVida({ ...vidaVacia(), coches: [coche, lejano] }))));
 vida.trabajar(null, null);
 await tic();
 todo(vida, AQUI);
 const dos = tris({ coches: [coche, lejano] });
 assert.equal(triangulos(mallas()[0]), dos);
 vida.despejar(AQUI);
 assert.equal(triangulos(mallas()[0]), tris({ coches: [lejano] }));
 vida.despejar(null);
 assert.equal(triangulos(mallas()[0]), dos);
});
