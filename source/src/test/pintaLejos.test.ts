// Entrar a pintar con el extintor y salir, en la escena sin dibujar: quién se ve, qué se ve en las manos y que todo vuelve a su sitio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { formaExtintor } from '../calle/extintorForma.ts';
import { crearJugador } from '../calle/fisica.ts';
import { figurasDe } from '../calle/figuras.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Muneco } from '../calle/muneco.ts';
import { poseReposo } from '../calle/poses.ts';
import { DE_PIE } from '../calle/sentarse.ts';
import { zonaParaExtintor, zonaParaPintar } from '../calle/zonas.ts';

Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
const { outputFiles } = await esbuild.build({ stdin: { contents: "export { Escena } from './escena.ts'; export { ponerQuieto } from './movimiento.ts';", resolveDir: fileURLToPath(new URL('../calle', import.meta.url)), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' });
const { Escena: Clase, ponerQuieto } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
const NADA = () => {}, caja = (id: string, z0: number, z1: number) => ({ id, planta: [[40, z0], [90, z0], [90, z1], [40, z1], [40, z0]] as Punto[], plantas: 3, altura: 12 });
/** Una pared en z = 50 y otra enfrente, a `calle` metros. */
const mundo = (calle: number) => crearMundo({ version: 1, id: 'prueba', nombre: 'P', origen: [0, 0], limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]], edificios: [caja('e', 50, 60), caja('f', 30 - calle, 50 - calle)], calles: [], pegables: [], cruces: [], fuentes: [], aceras: [], peatonales: [] });

function montar(calle: number, d: number) {
 const m = mundo(calle), p: Punto = [65, 50 - d], g = Muneco.crear(new THREE.MeshToonMaterial()); let r = g.next(); while (!r.done) r = g.next();
 const muneco = r.value, aCuestas = new THREE.Mesh(formaExtintor(false), figurasDe(muneco).cosas.clone()), escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(65, 1.6, 0.1, 100), dichos = { soltar: 0 };
 escena.add(muneco.grupo); muneco.llevar('pelvis', aCuestas);
 const e = Object.assign(Object.create(Clase.prototype), {
  escena, camara, mundoHecho: m, mundo: () => m, aqui: () => m, paraPintar: () => m, zona: { id: 'prueba' }, modo: 'calle', modoAhora: 'calle', animacion: null, bajada: null, abajo: false, bici: null, bicis: [], vigilantes: [], porteros: [], guardia: null, caida: 0, agachado: false, creacion: null, cuerda: null, labor: null, latas: 3, inclina: 0, mano: null, boquilla: null, manos: null, atropello: null, giro: null, transicion: null, grafico: { raiz: new THREE.Group() },
  muneco, aCuestas, dibuja: DE_PIE, ojos: 0, calleActual: { p, rumbo: 0.6, cabeceo: 0 }, jugador: { ...crearJugador(m, p, 0.6), estado: 'suelo' }, brazo: { apuntar(q: unknown) { e.apuntado = q; } }, piezas: { enCurso: NADA }, pinta: { color: '#f00', grosor: 40 },
  camaraAhora: () => ({ posicion: [p[0] - 0.5, 1.6, p[1] - 3] }), alSoltarChorro: () => dichos.soltar++,
  llevas: { valvulas: 0, botes: 0, aparato: { estado: 'cargado', montado: true, metros: 60, en: null } },
 });
 Object.defineProperty(e, 'reloj', { value: 0, writable: true });
 for (const k of ['despertar', 'pedirDibujo', 'ajustarProfundidad', 'avisarHoja', 'colocarSol', 'actualizarVisibles', 'prepararPatrulla', 'dejarDePegar', 'dejarBici', 'ponerAgachado', 'dejarloLosVigilantes']) e[k] = NADA;
 e.ponerACuestas();
 const cuadro = (dt = 1 / 60) => { const v = e.avanzarCreacion(dt); muneco.poner(poseReposo(1)); e.colocarCamaraCalle(); return v; };
 const zona = zonaParaExtintor(m, p, [], 3, 0); assert.ok(typeof zona === 'object');
 const visto = () => ({ cuerpo: muneco.grupo.visible, tubo: !!e.boquilla?.grupo.visible, mano: !!e.boquilla?.grupo.visible && e.boquilla.mano.visible });
 const enSuSitio = () => { assert.deepEqual(visto(), { cuerpo: true, tubo: false, mano: false }); assert.equal(aCuestas.parent, muneco.hueso('pelvis')); assert.deepEqual(aCuestas.position.toArray(), AJUSTES.extintor.cadera); assert.equal(dichos.soltar, 1); };
 return { e, m, p, muneco, cuadro, sitio: zona.sitio, visto, enSuSitio, camara };
}

for (const [modo, calle, d] of [['lejos', 15, 5], ['ojos', 4, 2]] as const) {
 test(`${modo}: se entra sin moverse del sitio, se ve lo que toca y al salir todo vuelve`, () => {
  const { e, p, cuadro, sitio, visto, enSuSitio, camara, muneco } = montar(calle, d);
  e.crear(sitio, undefined, 3);
  assert.equal(e.creacion.modo, modo);
  let antes = e.jugador.rumbo;
  for (let i = 0; i < 40; i++) { assert.equal(cuadro(), 0); assert.deepEqual(e.jugador.p, p); assert.ok(Math.abs(e.jugador.rumbo - antes) < 0.1, 'se vuelve poco a poco'); antes = e.jugador.rumbo; }
  assert.ok(Math.abs(e.jugador.rumbo) < 1e-9, 'de cara a la pared');
  assert.deepEqual(visto(), modo === 'ojos' ? { cuerpo: false, tubo: true, mano: true } : { cuerpo: true, tubo: true, mano: false });
  if (modo === 'lejos') { assert.equal((muneco.grupo.children.find(x => (x as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh | undefined ?? muneco.grupo.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).visible, true); assert.ok(camara.position.y > 2); }
  else assert.ok(camara.position.distanceTo(new THREE.Vector3(...e.creacion.puesto.camara)) < 1e-6 && camara.position.z < p[1] && camara.position.y === AJUSTES.extintor.camara.ojos, 'detrás de él, a la altura de sus ojos');
  // La mano va hacia lo que se pinta, pero a la distancia de un brazo.
  e.apuntarMano([67, 6, 50]);
  const l = Math.hypot(e.apuntado[0] - p[0], e.apuntado[2] - p[1]); assert.ok(l < 0.7 && e.apuntado[1] > 1.4 && e.apuntado[1] < 2 && e.apuntado[0] > p[0], String(e.apuntado));
  assert.deepEqual(e.mano, [67, 6, 50]);
  cuadro();
  const hacia = new THREE.Vector3(0, 1, 0).applyQuaternion(e.boquilla.tubo.quaternion), meta = new THREE.Vector3(67, 6, 50).sub(e.boquilla.tubo.position).normalize();
  assert.ok(hacia.dot(meta) > 0.9999, 'el tubo apunta a lo que se pinta');
  camara.updateMatrixWorld();
  if (modo === 'ojos') {
   const q = e.boquilla.mano.position.clone().project(camara); assert.ok(q.x > 0.2 && q.y < -0.2, `la mano, abajo a la derecha: ${q.x}, ${q.y}`);
  }
  // Al llevar la vista, si no cabe entera, la mano va con ella y la cámara no se mueve.
  if (modo === 'ojos') {
   const mira = [...e.creacion.puesto.mira], ojo = [...e.creacion.puesto.camara];
   for (let i = 0; i < 60; i++) e.moverEncuadre(0, -1, 0.05);
   const baja = e.creacion.puesto.mira[1] - mira[1]; assert.ok(baja < -0.3, String(baja)); assert.ok(Math.abs(e.mano[1] - 6 - baja) < 1e-6); assert.deepEqual(e.creacion.puesto.camara, ojo);
  } else assert.equal(e.moverEncuadre(1, 1, 0.1), false, 'entera: no se mueve');
  // Se gira la pantalla a medias: sigue en el mismo modo.
  camara.aspect = 0.46; camara.updateProjectionMatrix(); Object.assign(e, { lienzo: { clientWidth: 390, clientHeight: 844 }, renderer: { setSize: NADA }, encuadrarBarrio: NADA, distanciaAerea: () => 1, inicial: null, encuadreAereo: { giro: 0 }, barrio: { centro: [0, 0] } });
  e.ajustarTamano(); assert.equal(e.creacion.modo, modo); assert.deepEqual(e.creacion.puesto.pies, p);
  e.crear(null);
  for (let i = 0; i < 40; i++) cuadro();
  assert.equal(e.creacion, null); enSuSitio();
 });
 test(`${modo}: detenido, o de golpe, también vuelve todo`, () => {
  const { e, cuadro, sitio, enSuSitio } = montar(calle, d);
  e.crear(sitio, undefined, 3); for (let i = 0; i < 40; i++) cuadro();
  e.dejarDeCrear(); cuadro(); enSuSitio(); // lo que hacen tumbar, el atropello y subirse al mapa
 });
 test(`${modo}: con «reducir movimiento» la cámara entra y sale de corte, y la mano no se mece`, () => {
  ponerQuieto(true);
  try {
   const { e, cuadro, sitio, visto, camara } = montar(calle, d);
   e.crear(sitio, undefined, 3); cuadro();
   const a = camara.position.clone(); assert.ok(a.distanceTo(new THREE.Vector3(...e.creacion.puesto.camara)) < 1e-6);
   const mano = e.boquilla.tubo.position.clone(); e.reloj = 700; cuadro(); assert.ok(e.boquilla.tubo.position.distanceTo(mano) < 1e-9);
   e.crear(null); cuadro(); assert.equal(e.creacion, null); assert.deepEqual(visto(), { cuerpo: true, tubo: false, mano: false });
  } finally { ponerQuieto(false); }
 });
}
test('con la lata, nada de esto: ni modo, ni tubo, y va a la pared', () => {
 const { e, m, cuadro } = montar(15, 2), z = zonaParaPintar(m, [65, 48], []); assert.ok(typeof z === 'object');
 e.lata = { sacar: NADA, guardar: NADA, quitar: NADA }; e.llevas = { valvulas: 0, botes: 0, aparato: null };
 e.crear(z.sitio); for (let i = 0; i < 60; i++) cuadro();
 assert.deepEqual([e.creacion.modo, e.creacion.vista, e.boquilla], [undefined, undefined, null]);
 assert.ok(Math.abs(50 - e.jugador.p[1] - 0.65) < 1e-6);
});
test('mano y tubo no se meten en la pared, por cerca que esté y se apunte adonde se apunte, en los dos modos y las dos pantallas', () => {
 for (const d of [0.4, 0.9, 2]) for (const modo of ['ojos', 'lejos'] as const) for (const aspecto of [1.6, 0.46]) {
  const { e, cuadro, sitio, camara, muneco } = montar(15, d);
  camara.aspect = aspecto; camara.updateProjectionMatrix();
  e.crear(sitio, undefined, 3); e.creacion.modo = modo;
  // Aunque la vista no pudiera retroceder: la cámara, en sus ojos.
  if (modo === 'ojos') Object.assign(e.creacion.puesto, { camara: [65, 1.6, 50 - d], mira: [65, 3, 50] });
  for (let i = 0; i < 40; i++) cuadro();
  for (const meta of [[65, 1.5, 50], [62.5, 6, 50], [67, 0.8, 50]] as const) {
   e.apuntarMano([...meta]);
   if (modo === 'lejos') { muneco.alcanzar(e.apuntado, 1, 0); }
   e.ponerBoquilla(); e.boquilla.grupo.updateMatrixWorld(true);
   for (const x of [e.boquilla.tubo, ...(modo === 'ojos' ? [e.boquilla.mano] : [])]) { const z = new THREE.Box3().setFromObject(x, true).max.z; assert.ok(z < 50, `${modo} a ${d}, ${aspecto}, ${meta}: ${x.name} llega a ${z}`); }
  }
 }
});
