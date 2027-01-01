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
import { DE_PIE } from '../calle/sentarse.ts';
import { Controles } from '../calle/controles.ts';
import { guardarPartida, leerPartida } from '../calle/partida.ts';
import type { Escena } from '../calle/escena.ts';
import { Gestual } from '../calle/gestual.ts';
import { Fijas } from '../calle/cosasCalle.ts';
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
  zona: Z, mundoHecho: M, camara: { aspect: 1.6, position: { x: 0, y: 0, z: 0 } }, modoAhora: 'calle', abajo: false, bici: null, bicis: [], vigilantes: [], porteros: [], guardia: null, latas: 3, llevas: { valvulas: 0, botes: 0, aparato: null }, caida: 0, agachado: false,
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
 return Object.assign(e, { cuerda: null, creacion: null, modo: 'calle', animacion: null, bajada: null, posteres: {}, gestual: new Gestual(), jugador: { ...crearJugador(M, p, 0), y } });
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

test('Cogido en lo alto con el extintor a cuestas: válvulas y botes se pierden, y el aparato queda en una acera donde se puede recoger', () => {
 const { e } = montar(2), dichos: unknown[] = [];
 Object.assign(e, { llevas: { valvulas: 1, botes: 1, aparato: { estado: 'cargado', montado: true, metros: 38, en: null } }, labor: { que: 'recargar', t: 1 }, lejosDelSuyo: true, alLlevas: (...x: unknown[]) => dichos.push(x) });
 const desde = [...e.jugador.p] as Punto;
 e.llevarASede(desde, desde, 'policia');
 const { valvulas, botes, aparato } = e.llevas;
 assert.deepEqual([valvulas, botes, aparato.estado, aparato.montado, aparato.metros, e.labor, e.lejosDelSuyo], [0, 0, 'suelto', true, 38, null, false]);
 assert.ok(libre(M, aparato.en) && Math.hypot(aparato.en[0] - desde[0], aparato.en[1] - desde[1]) < 40, String(aparato.en));
 assert.deepEqual(dichos, [[e.llevas, null]]);
});

/** De pie en una acera, con un extintor de la calle justo donde está. */
function sobreUnExtintor(aparato: object) {
 const { e } = montar(0), p: Punto = [66.1, 230.1], dibujo = { poner: NADA }, sitio = { p, rumbo: 0, y: 0, id: 0 }, extintores = new Fijas([sitio], 180);
 assert.ok(libre(M, p));
 Object.assign(e, {
  modo: 'calle', animacion: null, bajada: null, extintorDicho: '', cuerda: null, creacion: null, jugador: crearJugador(M, p, 0), muneco: {}, visor: { ve: () => true }, lejosDelSuyo: false, noCabeBote: false, llevas: { valvulas: 0, botes: 0, aparato }, labor: null,
  cosas: { valvulas: new Fijas([], 180), botes: { latas: [], avanzar: () => 0 }, extintores, dibujoValvulas: dibujo, dibujoBotes: dibujo, dibujoExtintores: dibujo },
 });
 return { e, p, extintores };
}

test('dejar el montado junto a uno de la calle, o pasar luego por otro, no lo cambia por el vacío', () => {
 const { e, p, extintores } = sobreUnExtintor({ estado: 'cargado', montado: true, metros: 38, en: null });
 e.dejarExtintor();
 for (let k = 0; k < 3; k++) e.avanzarCosas(0.1, true, () => false);
 const { estado, montado, metros } = e.llevas.aparato;
 assert.deepEqual([estado, montado, metros], ['suelto', true, 38]);
 assert.equal(extintores.visibles.length, 1, 'el de la calle sigue en su sitio');
 // Lejos del suyo, sobre otro de la calle.
 e.llevas = { ...e.llevas, aparato: { ...e.llevas.aparato, en: [p[0] + 30, p[1]] } };
 e.avanzarCosas(0.1, true, () => false);
 assert.deepEqual([e.llevas.aparato.metros, e.llevas.aparato.estado, extintores.visibles.length], [38, 'suelto', 1]);
});

test('con el tuyo suelto y sin montar sí se coge otro de la calle', () => {
 const { e, p, extintores } = sobreUnExtintor({ estado: 'suelto', montado: false, metros: 0, en: [96, 230] });
 assert.notDeepEqual(p, [96, 230]);
 e.avanzarCosas(0.1, true, () => false);
 assert.deepEqual([e.llevas.aparato.estado, extintores.visibles.length], ['cargado', 0]);
});

test('dejar el tuyo sin montar junto a uno de la calle: no se coge ese hasta alejarse 2 m y volver', () => {
 const { e, p, extintores } = sobreUnExtintor({ estado: 'cargado', montado: false, metros: 0, en: null });
 assert.equal(e.dejarExtintor(), true);
 for (let k = 0; k < 3; k++) e.avanzarCosas(0.1, true, () => false);
 assert.deepEqual([e.llevas.aparato.estado, extintores.visibles.length], ['suelto', 1]);
 e.jugador = { ...e.jugador, p: [p[0] + 3, p[1]] }; e.avanzarCosas(0.1, true, () => false);
 e.jugador = { ...e.jugador, p }; e.avanzarCosas(0.1, true, () => false);
 assert.equal(e.llevas.aparato.estado, 'cargado');
});

test('R monta, otra vez R lo cancela, y ni agachado, ni en alto, ni perseguido se empieza; G solo donde se puede dejar', () => {
 const { e, p } = sobreUnExtintor({ estado: 'cargado', montado: false, metros: 0, en: null }), dichos: unknown[] = [];
 e.llevas = { ...e.llevas, valvulas: 1 };
 e.alExtintor = (x: unknown) => dichos.push(x);
 e.decirExtintor(); e.decirExtintor();
 assert.deepEqual(dichos, [{ dejar: true, labora: 'empezar' }], 'solo al cambiar');
 assert.equal(e.laborar(), null);
 assert.deepEqual(e.labor, { que: 'montar', t: 0 });
 e.decirExtintor();
 assert.deepEqual(dichos.at(-1), { dejar: true, labora: 'cancelar' });
 assert.equal(e.laborar(), null);
 assert.equal(e.labor, null, 'cancelada');
 e.agachado = true;
 assert.equal(e.laborar(), 'sitio');
 e.decirExtintor();
 assert.deepEqual(dichos.at(-1), { dejar: true, labora: null });
 e.agachado = false; e.vigilantes = [{ v: { teSigue: true } }];
 assert.equal(e.laborar(), 'siguen');
 e.vigilantes = []; e.jugador = { ...e.jugador, y: e.jugador.y + 12 };
 assert.equal(e.enAlto, true);
 assert.deepEqual([e.laborar(), e.dejarExtintor()], ['sitio', false]);
 e.decirExtintor();
 assert.deepEqual(dichos.at(-1), { dejar: false, labora: null });
 assert.deepEqual([e.labor, e.llevas.aparato.estado], [null, 'cargado']);
 e.jugador = crearJugador(M, p, 0); e.llevas = { valvulas: 0, botes: 0, aparato: null };
 assert.deepEqual([e.laborar(), e.dejarExtintor()], [null, true], 'sin extintor, las teclas no dicen nada');
});

test('B con el extintor a cuestas: solo avisa si hay una bici a mano y se podría montar', () => {
 const { e, p } = sobreUnExtintor({ estado: 'cargado', montado: true, metros: 38, en: null }), junto = { p: [p[0] + 0.8, p[1]], rumbo: 0, clase: 'bicimad' };
 let avisos = 0;
 Object.assign(e, { alNoRodar: () => avisos++, posteres: {} });
 const veces = (x: object) => { avisos = 0; const antes = Object.fromEntries(Object.keys(x).map(k => [k, e[k]])); Object.assign(e, x); e.usarBici(); Object.assign(e, antes); return avisos; };
 assert.equal(veces({}), 0, 'sin bici cerca');
 assert.equal(veces({ bicis: [{ ...junto, p: [p[0] + 20, p[1]] }] }), 0, 'lejos');
 e.bicis = [junto];
 assert.equal(veces({}), 1);
 assert.equal(e.bici, null, 'y no se sube');
 for (const x of [{ abajo: true }, { reaparicion: {} }, { creacion: {} }, { modo: 'aire' }]) assert.equal(veces(x), 0, JSON.stringify(x));
});

/** De pie en la acera, con el extintor a cuestas y una pared delante, sin haber empezado a pintar. */
function conElExtintor() {
 const { e, sitio } = montar(0), dichos = { soltar: 0, llevas: 0 }, { rumbo } = e.calleActual, p = enTramo(sitio.tramo, sitio.s, 1.5), alta = { tramo: sitio.tramo, s: sitio.s, y: 3.5, ancho: 6, alto: 6 };
 Object.assign(e, {
  cuerda: null, creacion: null, jugador: crearJugador(M, p, rumbo), calleActual: { p, rumbo, cabeceo: 0 }, inclina: 0, lejosDelSuyo: true, labor: { que: 'recargar', t: 1 },
  llevas: { valvulas: 0, botes: 1, aparato: { estado: 'cargado', montado: true, metros: 38, en: null } },
  ponerMarco: NADA, prepararPatrulla: NADA, dejarDePegar: NADA, dejarBici: NADA, ponerAgachado: NADA, transicion: null, cuelga: 0,
  alSoltarChorro: () => dichos.soltar++, alLlevas: () => dichos.llevas++,
 });
 return { e, alta, dichos, p, estado: () => e.llevas.aparato?.estado };
}

test('al ponerse a pintar con él pasa a las manos, y al salir vuelve a la cadera y se avisa una sola vez', () => {
 const { e, alta, dichos, estado } = conElExtintor();
 e.crear(alta, undefined, 3);
 assert.deepEqual([estado(), e.labor, dichos.soltar, !!e.creacion.vista], ['equipado', null, 0, true]);
 e.crear(null);
 assert.deepEqual([estado(), dichos.soltar], ['cargado', 1]);
 e.crear(null); e.dejarDeCrear();
 assert.deepEqual([estado(), dichos.soltar, e.creacion], ['cargado', 1, null], 'ya se había dejado');
});

test('dejar de pintar de golpe (se sube al mapa, lo atropellan) también lo devuelve a la cadera y avisa una vez', () => {
 const { e, alta, dichos, estado } = conElExtintor();
 e.crear(alta, undefined, 3);
 e.dejarDeCrear();
 assert.deepEqual([estado(), dichos.soltar, e.creacion], ['cargado', 1, null]);
 e.dejarDeCrear();
 assert.equal(dichos.soltar, 1);
});

test('con la lata, el extintor ni se empuña ni avisa', () => {
 const { e, alta, dichos, estado } = conElExtintor();
 e.crear({ ...alta, y: 1.25, ancho: 2, alto: 1.5 });
 assert.deepEqual([estado(), e.creacion.vista], ['cargado', undefined]);
 e.crear(null);
 assert.equal(dichos.soltar, 0);
});

test('detenido con él en las manos: queda suelto donde te cogen, y se avisa una sola vez', () => {
 const { e, alta, dichos, p } = conElExtintor();
 e.crear(alta, undefined, 3);
 e.creacion.t = 1;
 e.tumbar([], null);
 assert.equal(dichos.soltar, 1);
 e.llevarASede(p, p, 'policia');
 const { valvulas, botes, aparato } = e.llevas;
 assert.deepEqual([valvulas, botes, aparato.estado, aparato.metros, dichos.soltar], [0, 0, 'suelto', 38, 1]);
 assert.ok(libre(M, aparato.en));
});

test('cogido con él donde no hay acera a 40 m: se pierde, y así se puede coger otro', () => {
 const { e } = conElExtintor(), lejos: Punto = [5000, 5000];
 e.llevarASede(lejos, [...e.jugador.p] as Punto, 'policia');
 assert.equal(e.llevas.aparato, null);
});

test('La cámara se centra sola de pie en la calle; colgado, en una escalera, trepando, pintando o en un tejado, no', () => {
 const { arriba, yArriba, pie } = M.escaleras![4], calle = () => Object.assign(dePie(pie, alturaSuelo(M, pie)), { dibuja: { meta: 0, k: 0 } });
 assert.equal(calle().enReposo, true);
 for (const x of [{ cuerda: {} }, { subida: {} }, { escalada: {} }, { trepada: {} }, { creacion: {} }]) assert.equal(Object.assign(calle(), x).enReposo, false, Object.keys(x)[0]);
 assert.equal(Object.assign(calle(), { jugador: { ...crearJugador(M, arriba, 0), y: yArriba } }).enReposo, false, 'en el tejado');
 // Con un gesto puesto tampoco: así se le puede dar la vuelta para verlo de frente.
 const gesto = calle();
 gesto.gestual.poner('baile');
 assert.equal(gesto.enReposo, false, 'bailando');
 gesto.gestual.poner(null);
 assert.equal(gesto.enReposo, true);
});
test('Con el extintor a cuestas, también montándolo o cargándolo, la cámara no se centra sola: la altura de la pieza sale de adónde se mira; en el suelo, sí', () => {
 const { pie } = M.escaleras![4], reposo = (estado: string, labor: object | null = null) => {
  const e = Object.assign(dePie(pie, alturaSuelo(M, pie)), { dibuja: { meta: 0, k: 0 }, labor });
  e.llevas = { valvulas: 0, botes: 1, aparato: { estado, montado: true, metros: 38, en: estado === 'suelto' ? [0, 0] : null } };
  return e.enReposo;
 };
 assert.deepEqual([reposo('cargado'), reposo('cargado', { que: 'recargar', t: 1 }), reposo('equipado'), reposo('suelto')], [false, false, false, true]);
});
test('Con el cuaderno, el extintor a cuestas se va al sentarse, no estorba a la cámara en sus ojos y vuelve al levantarse', () => {
 const { pie } = M.escaleras![4], e = Object.assign(dePie(pie, alturaSuelo(M, pie)), { dibuja: DE_PIE, ojos: 0, vuelta: null, aCuestas: new THREE.Object3D(), muneco: { hueso: () => new THREE.Bone() } });
 e.llevas = { valvulas: 0, botes: 0, aparato: { estado: 'cargado', montado: true, metros: 38, en: null } };
 const seg = (meta: 0 | 1) => { e.dibuja = { ...e.dibuja, meta }; for (let k = 0; k < 60; k++) { e.sentarle(poseReposo(0), 0.05); if (e.ojos > 0) assert.equal(e.aCuestas.visible, false, `ojos ${e.ojos}`); } };
 seg(0); assert.deepEqual([e.aCuestas.visible, e.aCuestas.scale.x], [true, AJUSTES.extintor.tamanoExtintor]);
 seg(1); assert.deepEqual([e.ojos, e.aCuestas.visible], [1, false]);
 seg(0); assert.deepEqual([e.ojos, e.aCuestas.visible, e.aCuestas.scale.x], [0, true, AJUSTES.extintor.tamanoExtintor]);
 e.llevas = { ...e.llevas, aparato: { ...e.llevas.aparato, estado: 'suelto', en: [0, 0] } };
 seg(0); assert.equal(e.aCuestas.visible, false, 'dejado en el suelo');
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
