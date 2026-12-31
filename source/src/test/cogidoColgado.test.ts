// Te cogen colgado y a medio pintar: el camino de verdad de la escena, sin dibujar. La escena no se construye (pide WebGL): se le pone a mano
// solo lo que ese camino toca, y lo que pinta en pantalla no hace nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import * as THREE from 'three';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { Patrulla } from '../calle/patrulla.ts';
import { Controles } from '../calle/controles.ts';
import { guardarPartida, leerPartida } from '../calle/partida.ts';
import type { Escena } from '../calle/escena.ts';
import { crearJugador } from '../calle/fisica.ts';
import { cambiarGraffiti, conTrazo, leerGraffiti, SIN_PIEZAS } from '../calle/graffiti.ts';
import { alturaPiso, alturaSuelo, crearMundo, libre } from '../calle/mundo.ts';
import { Cabo, MarcasNivel } from '../calle/dibujoVertical.ts';
import { Muneco } from '../calle/muneco.ts';
import { tramos } from '../calle/pared.ts';
import { poseColgado, poseReposo } from '../calle/poses.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { MUROS } from '../calle/soportes.ts';
import { altoNivel, anclajeAMano, conSalida, cuerpoColgado, engancharse, enTramo, paradoEnNivel, pasoColgado, ponerEscaleras } from '../calle/vertical.ts';
import { quePintar } from '../calle/intento.ts';
import { puestoParaPintar } from '../calle/zonas.ts';
import { zonaReal } from './zonaReal.ts';

// Controles escucha también en la ventana y en el documento.
Object.assign(globalThis, { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }), document: Object.assign(new EventTarget(), { pointerLockElement: null, exitPointerLock() {} }) });
const { outputFiles } = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../calle/escena.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' });
const { Escena: Clase } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);

const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS, MUROS), NADA = () => {};
ponerEscaleras(M, Z.edificios.filter(e => AJUSTES.vertical.escaleras.some(x => x.edificio === e.id)).flatMap(e => tramos(e, M.terreno)));

/** Colgado en el nivel `nivel` junto a la escalera 5, con un trazo empezado. */
function montar(nivel: number) {
 const { tramo: t, s: s0, yArriba, rumbo } = M.escaleras!.find(x => x.tramo.edificio.includes('9755106'))!, p = enTramo(t, s0 + 6, -0.6);
 let x = engancharse(M, anclajeAMano(M, p, yArriba, rumbo + Math.PI)!, p);
 while (!paradoEnNivel(x) || x.r.nivel > nivel) x = pasoColgado(x, -1, 0.1).x;
 const cuerpo = cuerpoColgado(x), q = quePintar(M, { p: cuerpo.p, rumbo }, [], new Set(), false, undefined, nivel);
 assert.ok(typeof q !== 'string');
 const { sitio } = q, datos = new Map<string, string>(), almacen = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, v); } } as unknown as Storage;
 const e = Object.assign(Object.create(Clase.prototype), {
  zona: Z, mundoHecho: M, camara: { aspect: 1.6, position: { x: 0, y: 0, z: 0 } }, modoAhora: 'calle', abajo: false, bici: null, bicis: [], vigilantes: [], porteros: [], guardia: null, latas: 3, caida: 0, agachado: false,
  calleActual: { p: [...cuerpo.p], rumbo, cabeceo: 0 }, jugador: { ...crearJugador(M, cuerpo.p, rumbo), y: altoNivel(t, sitio.s, nivel) }, cuerda: { ...x, aparte: [0, 0, 0] },
  creacion: { sitio, entra: true, t: 1, puesto: puestoParaPintar(M, sitio, cuerpo.p, 4, cuerpo.y) }, brazo: { apuntar: NADA }, piezas: { enCurso: NADA }, estaban: new Map(), alPerder: NADA,
 });
 // Lo que solo se ve.
 for (const k of ['colocarCamaraCalle', 'ponerModo', 'despertar', 'pedirDibujo', 'quitarMarco', 'apuntarMano', 'dejarloLosVigilantes', 'nuevasLatasCalle']) e[k] = NADA;
 e.nuevasLatasCalle = () => ({ dejar: NADA, vaciar: NADA });
 const lienzo = Object.assign(new EventTarget(), { setPointerCapture: NADA }) as unknown as HTMLCanvasElement, c = new Controles(e as Escena, lienzo);
 c.alTrazo = tr => { cambiarGraffiti(almacen, 'k', SIN_PIEZAS, g => conTrazo(g, { id: 'g1', edificio: sitio.tramo.edificio, tramo: sitio.tramo.indice, s: sitio.s, y: sitio.y, ancho: sitio.ancho, alto: sitio.alto }, tr)); };
 Object.assign(c, { trazo: { puntero: 1, id: 'g1', sitio, color: '#ff5e57', grosor: 40, puntos: [0, 0, 100, 100] } });
 return { e, x, piezas: () => leerGraffiti(almacen, 'k').datos.piezas, sitio };
}

for (const [nivel, desde] of [[2, 'el tejado'], [0, 'el tejado'], [0, 'la calle']] as const) test(`Cogido colgado en el nivel ${nivel} desde ${desde}: sin cuerda, la pieza guardada con su altura y, tras la comisaría, a pie de calle`, () => {
 const { e, x, piezas, sitio } = montar(nivel), ata = { p: x.r.arriba, y: alturaPiso(M, x.r.arriba, Infinity) }, abajo = enTramo(x.r.tramo, x.r.s, 0.45);
 assert.equal(piezas().length, 0);
 e.tumbar([], desde === 'el tejado' ? ata : { p: abajo, y: alturaSuelo(M, abajo) });
 assert.equal(e.cuerda, null);
 assert.equal(e.trepando, null);
 assert.equal(piezas().length, 1);
 assert.ok(Math.abs(piezas()[0].y - (1.25 + 3.2 * nivel)) < 1e-6 || Math.abs(piezas()[0].y - sitio.y) < 1e-6, `${piezas()[0].y}`);
 assert.equal(piezas()[0].trazos.length, 1);
 // Queda donde lo cogieron, de pie: ni en el aire ni cayendo.
 assert.equal(e.jugador.y, desde === 'el tejado' ? ata.y : alturaSuelo(M, e.jugador.p));
 assert.equal(e.jugador.estado, 'suelo');
 // Pillado: a la comisaría o al hospital, y se sale por la puerta.
 e.llevarASede([...e.jugador.p] as Punto, [...e.jugador.p] as Punto, 'policia');
 assert.ok(e.reaparicion);
 for (let t = 0; t < 40 && e.reaparicion; t++) e.avanzarReaparicion(0.1);
 assert.equal(e.reaparicion, null);
 assert.equal(e.jugador.y, alturaSuelo(M, e.jugador.p));
 assert.ok(libre(M, e.jugador.p) && conSalida(M, e.jugador.p));
 assert.equal(piezas().length, 1, 'y la pieza sigue ahí');
});

/** De pie y quieto en p, sin cuerda ni pintura. */
function dePie(p: Punto, y: number) {
 const { e } = montar(2);
 return Object.assign(e, { cuerda: null, creacion: null, modo: 'calle', animacion: null, bajada: null, posteres: {}, jugador: { ...crearJugador(M, p, 0), y } });
}
const DENTRO: Punto = enTramo(M.escaleras![4].tramo, M.escaleras![4].s, -7);
type Suelta = ReturnType<typeof dePie>;
/** Un guardado y los fotogramas que haga falta; cuántos han sido. */
function busca(e: Suelta): number { let n = 0; e.desatascar(); for (; e.buscando; n++) if (e.seguirBuscando()) e.alDesatascar?.(); return n; }
test('Encerrado dentro de un edificio, la escena lo saca a la calle; perseguido, buscado, colgado o andando, no lo toca', t => {
 t.mock.method(console, 'warn', NADA);
 const y = alturaSuelo(M, DENTRO), igual = (x: object) => { const e = Object.assign(dePie(DENTRO, y), x); busca(e); assert.deepEqual(e.jugador.p, DENTRO, JSON.stringify(x)); };
 igual({ patrulla: { alerta: true } });
 igual({ vigilantes: [{ v: { detenido: null, teSigue: true } }] });
 igual({ vigilantes: [{ v: { detenido: null, teSigue: false, fase: 'acude' } }] });
 igual({ guardia: { v: { detenido: null, teSigue: true } } });
 igual({ transeuntes: { gente: [{ animo: 'llama' }] } });
 igual({ chivatazo: { t: 1, p: DENTRO } });
 igual({ cuerda: {} });
 igual({ bici: {} });
 igual({ jugador: { ...crearJugador(M, DENTRO, 0), y, v: [1, 0] } });
 const e = dePie(DENTRO, y); busca(e);
 assert.ok(libre(M, e.jugador.p) && conSalida(M, e.jugador.p), `${e.jugador.p}`);
 assert.deepEqual(e.calleActual.p, e.jugador.p);
});
test('En un tejado de búsqueda larga el guardado no espera; si se va, se deja, y si al acabar lo persiguen, no lo mueve', t => {
 t.mock.method(console, 'warn', NADA);
 const largo: Punto = [8.54, 316.18], e = dePie(largo, alturaPiso(M, largo, 3.7));
 e.desatascar();
 assert.ok(e.buscando, 'sigue en los fotogramas');
 e.jugador.p = [largo[0] + 0.2, largo[1]];
 assert.equal(e.seguirBuscando(), false);
 assert.equal(e.buscando, null);
 // Encerrado y a medio buscar: sin nadie detrás se mueve y se vuelve a guardar; si mientras tanto lo persiguen, no.
 const y = alturaSuelo(M, DENTRO), { busca: ms } = AJUSTES.vertical;
 for (const huye of [false, true]) {
  const x = dePie(DENTRO, y); let guarda = 0;
  x.alDesatascar = () => guarda++;
  t.mock.method(performance, 'now', (() => { let r = 0; return () => (r += ms); })()); // cada paso gasta el fotograma
  x.desatascar();
  assert.ok(x.buscando);
  if (huye) x.vigilantes = [{ v: { detenido: null, teSigue: true } }];
  const n = busca(x);
  t.mock.restoreAll(); t.mock.method(console, 'warn', NADA);
  assert.ok(n > 1);
  assert.equal(guarda, huye ? 0 : 1);
  assert.equal(x.jugador.p[0] === DENTRO[0], huye);
 }
});
test('Al cargar una partida guardada donde no se cabe se baja a una acera con salida; en un tejado bueno, a él', t => {
 t.mock.method(console, 'warn', NADA);
 const baja = (p: Punto, y?: number) => {
  const e = dePie(DENTRO, 0);
  Object.assign(e, { modo: 'aire', intentarBajar: NADA, programarFondo: NADA, bajada: null });
  e.retomar({ p, y, rumbo: 0, latas: 3, castigado: false, abajo: false, estado: 'libre', cojera: 0, stamina: 1, llamando: null });
  e.bajarA(e.ultimaCalle);
  return e.bajada.pose as { p: Punto; y?: number };
 };
 const { arriba, yArriba } = M.escaleras![4];
 for (const y of [yArriba + 5, undefined]) { const q = baja(DENTRO, y); assert.equal(q.y, undefined); assert.ok(libre(M, q.p) && conSalida(M, q.p), `${q.p}`); }
 assert.deepEqual(baja(arriba, yArriba), { p: arriba, rumbo: 0, y: yArriba });
});

test('Al pintar colgado la cuerda llega a la mano izquierda, y las marcas de nivel solo se ven sin pintar', () => {
 const { e } = montar(2), g = Muneco.crear(new THREE.MeshToonMaterial());
 let r = g.next(); while (!r.done) r = g.next();
 const muneco = r.value, cabo = new Cabo(), marcas = new MarcasNivel(), cola = cabo.grupo.children[2];
 Object.assign(e, { muneco, cabo, rayas: marcas, escena: { add: NADA }, cuelga: 1, atropello: null, reaparicion: null });
 const poner = () => {
  muneco.poner(poseColgado(poseReposo(0), 0, 1)); muneco.colocar(e.pies(), e.jugador.rumbo);
  e.ponerCabo(0.1);
  muneco.grupo.updateMatrixWorld(true);
  return muneco.hueso('manoI').getWorldPosition(new THREE.Vector3()).distanceTo(cola.position);
 };
 assert.ok(poner() < 0.05, 'pintando');
 assert.equal(marcas.malla.visible, false);
 e.creacion = null;
 poner();
 assert.equal(marcas.malla.visible, true);
 e.cuerda = null;
 poner();
 assert.deepEqual([marcas.malla.visible, cabo.grupo.visible], [false, false]);
});
test('Colgado, la vista baja con la altura y al soltarse o al cogerte vuelve a donde estaba', () => {
 const { e } = montar(2);
 Object.assign(e, { creacion: null, transicion: null, giro: null, inclina: 0, fx: null });
 for (let k = 0; k < 40; k++) { e.avanzarCuerda(e.cuerda, { dir: [0, 0], corre: false, saltar: false }, 0.1); e.girarCamara(0.1); }
 const abajo = e.calleActual.cabeceo;
 assert.ok(abajo < -0.2, `${abajo}`);
 // Lo que mire el jugador por su cuenta se respeta.
 e.calleActual.cabeceo += 0.1;
 e.avanzarCuerda(e.cuerda, { dir: [0, 0], corre: false, saltar: false }, 0.1);
 assert.ok(Math.abs(e.calleActual.cabeceo - abajo - 0.1) < 1e-9);
 e.soltarCuerda(null);
 for (let k = 0; k < 20; k++) e.girarCamara(0.1);
 assert.ok(Math.abs(e.calleActual.cabeceo - 0.1) < 1e-9, `${e.calleActual.cabeceo}`);
});

test('La cámara se centra sola de pie en la calle; colgado, en una escalera, trepando, pintando o en un tejado, no', () => {
 const { arriba, yArriba, pie } = M.escaleras![4], calle = () => Object.assign(dePie(pie, alturaSuelo(M, pie)), { dibuja: { meta: 0, k: 0 } });
 assert.equal(calle().enReposo, true);
 for (const x of [{ cuerda: {} }, { subida: {} }, { escalada: {} }, { trepada: {} }, { creacion: {} }]) assert.equal(Object.assign(calle(), x).enReposo, false, Object.keys(x)[0]);
 assert.equal(Object.assign(calle(), { jugador: { ...crearJugador(M, arriba, 0), y: yArriba } }).enReposo, false, 'en el tejado');
});
test('Al calabozo desde la cuerda, una escalera o cayendo: se sale de la calle igual, sin helicóptero ni escalera cortada', () => {
 const esc = M.escaleras![4];
 const casos: [string, (e: ReturnType<typeof montar>['e']) => void][] = [
  ['colgado', () => {}],
  ['en la escalera', e => { Object.assign(e, { cuerda: null, subida: { e: esc } }); }],
  ['trepando', e => { Object.assign(e, { cuerda: null, escalada: {} }); }],
  ['cayendo', e => { Object.assign(e, { cuerda: null, jugador: { ...e.jugador, estado: 'aire', cima: e.jugador.y, deAlto: true } }); }],
 ];
 for (const [como, poner] of casos) {
  const { e } = montar(2), x = new Patrulla(M, () => null, () => 0.5);
  Object.assign(x, { heli: { fase: 'encima', p: [...e.jugador.p], y: 40, cuenta: 0, corta: esc } });
  esc.cortada = true;
  let vuela = 0;
  Object.assign(e, { modo: 'calle', animacion: null, creacion: null, patrulla: x, aireActual: { zoom: 1 }, poseAereaActual: () => ({ posicion: new THREE.Vector3(0, 9, 0), mira: new THREE.Vector3() }), volar: () => { vuela++; } });
  poner(e);
  e.dejarLaCalle();
  assert.equal(vuela, 0, `${como}: por las buenas no se libra`);
  e.dejarLaCalle(true);
  assert.equal(vuela, 1, como);
  assert.equal(e.trepando, null);
  assert.equal(x.estado.helicoptero, null);
  assert.equal(esc.cortada, false);
 }
});

/** En el aire sobre el pie de una escalera, en un vuelo empezado a `alto` metros del suelo, con una pieza ya pintada. */
function cayendo(alto: number) {
 const { e, piezas } = montar(2), p = M.escaleras![4].pie, y = alturaSuelo(M, p) + alto, datos = new Map<string, string>();
 e.tumbar([], null); // guarda el trazo a medias y deja la cuerda
 Object.assign(e, { cuerda: null, creacion: null, modo: 'calle', animacion: null, bajada: null, atropello: null, reaparicion: null, patrulla: null, transeuntes: null, stamina: { valor: 1 }, cojera: 0,
  jugador: { ...crearJugador(M, p, 0), y, cima: y, estado: 'aire', deAlto: true } });
 const almacen = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, v); } } as unknown as Storage;
 return { e, p, piezas, almacen };
}
/** Guarda como al cerrar la web, y lo que se lee al volver a abrirla. */
function recargar(e: Suelta, almacen: Storage) { guardarPartida(almacen, 'p', e.situacion, null); return leerPartida(almacen, 'p')!; }

test('Recargar en plena caída mortal no libra: se vuelve en el hospital, como al morir, con lo pintado y la pieza a medias', () => {
 const { e, piezas, almacen } = cayendo(12), antes = structuredClone(piezas());
 assert.equal(antes.length, 1);
 const x = recargar(e, almacen);
 assert.equal(x.estado, 'hospital');
 const n = dePie(DENTRO, 0), dichos: { tipo: string; causa: string; contada?: boolean }[] = [];
 let puerta: { sale: Punto; sede: { tipo: string } } | null = null;
 Object.assign(n, { modo: 'aire', intentarBajar: NADA, programarFondo: NADA, alPerder: (d: typeof dichos[number]) => { dichos.push(d); }, salirPor: (q: typeof puerta) => { puerta = q; } });
 n.retomar(x);
 n.bajarA(n.ultimaCalle);
 n.alLlegar();
 assert.equal(puerta!.sede.tipo, 'hospital');
 assert.deepEqual(n.bajada.pose.p, puerta!.sale);
 assert.equal(n.latas, Math.min(x.latas, AJUSTES.sedes.latas.hospital));
 assert.equal(n.castigado, true);
 // Morir no es una detención: no va al calabozo.
 assert.deepEqual(dichos.map(d => [d.tipo, d.causa, d.contada]), [['hospital', 'coche', true]]);
 assert.deepEqual(piezas(), antes);
});
test('Recargar en plena caída que no mata te deja en el suelo de debajo', () => {
 const { e, p, almacen } = cayendo(9), x = recargar(e, almacen);
 assert.equal(x.estado, 'libre');
 assert.equal(x.y, undefined);
 assert.ok(Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) < 1, `${x.p}`);
});
