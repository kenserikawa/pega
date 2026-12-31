// La patrulla con calor: con 0, la de siempre, sorteo a sorteo; con más, tarda menos en volver, ve más lejos, aguanta más y vigila una zona mayor. El aviso no cambia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearJugador } from '../calle/fisica.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Patrulla, type Suceso, ve } from '../calle/patrulla.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z), RED = crearRed(Z), rutaDe = (p: Punto) => rutaHasta(RED, M, p);
const PARED: Punto = [81.7, 225.3], DT = 1 / 60, NIVELES = [0, 1, 2, 3, 4], N = AJUSTES.calor.niveles;
const semilla = (x = 7) => () => (x = (x * 16807) % 2147483647) / 2147483647;
const nueva = (calor: number, azar: () => number = () => 0) => { const x = new Patrulla(M, rutaDe, azar); x.calor = calor; return x; };
/** Pinta sin moverse, o se esfuma a `lugar` (`p`), hasta que `parar`. */
function correr(x: Patrulla, s: number, parar: () => boolean = () => false, p = PARED, creando = true) {
 const r: [Suceso, number][] = [];
 let t = 0;
 for (; t < s && !parar(); t += DT) for (const q of x.avanzar(DT, { p, v: [0, 0], creando })) r.push([q, Math.round(t * 10) / 10]);
 return { r, t };
}
const enFase = (x: Patrulla, fase: string, s = 60) => { const q = correr(x, s, () => x.estado.fase === fase); assert.equal(x.estado.fase, fase); return q.t; };

/** Lo que salía de esa misma prueba con el código de antes del calor (3b5280f). */
const ANTES = [
 ['aviso', 15], ['bajan', 19], ['atrapado', 21], ['pillado', 24.2], ['aviso', 72.9], ['bajan', 76.8], ['atrapado', 78.1], ['pillado', 81.3],
 ['aviso', 131.3], ['bajan', 135.3], ['atrapado', 136.6], ['pillado', 139.8], ['aviso', 193], ['bajan', 197], ['atrapado', 198.2], ['pillado', 201.4],
 ['aviso', 258.8], ['bajan', 262.7], ['atrapado', 264], ['pillado', 267.2],
];

test('con calor 0 y la misma semilla, 300 s dan los mismos sucesos que antes de haber calor', () => {
 for (const x of [new Patrulla(M, rutaDe, semilla()), nueva(0, semilla())]) {
  x.conMotos = 1 / 3;
  assert.deepEqual(correr(x, 300).r, ANTES);
 }
});

test('la siguiente espera es la sorteada por lo que diga el nivel; la primera, no', () => {
 const espera = (calor: number) => { const x = nueva(calor, () => 0.5); enFase(x, 'aviso'); x.abandonar(); return x.estado.quedan; };
 for (const k of NIVELES) assert.ok(Math.abs(espera(k) - N[k].espera * espera(0)) < 1e-9, `${k}: ${espera(k)}`);
 assert.ok(Math.abs(espera(4) / espera(0) - 0.45) < 1e-9);
 assert.equal(nueva(4).estado.quedan, AJUSTES.primera[0]);
});

test('el coche ve hasta donde diga el nivel: con 4, a 65 m', () => {
 const par = (d: number): Punto[] => Z.cruces.flatMap(({ p }) => Array.from({ length: 48 }, (_, i): Punto[] => [p, [p[0] + d * Math.sin(i * Math.PI / 24), p[1] + d * Math.cos(i * Math.PI / 24)]])).find(([a, b]) => ve(M, a, b, undefined, undefined, 200))!;
 const mira = (calor: number, [a, b]: Punto[]) => (nueva(calor) as unknown as { veDesde(a: Punto, b: Punto): boolean }).veDesde(a, b);
 NIVELES.forEach(k => {
  assert.equal(mira(k, par(N[k].vista - 0.5)), true, `${k}, cerca`);
  assert.equal(mira(k, par(N[k].vista + 0.5)), false, `${k}, lejos`);
 });
});

test('el aviso dura 4 s en los cinco niveles, y vienen dos', () => {
 for (const k of NIVELES) {
  const x = nueva(k);
  enFase(x, 'aviso');
  assert.equal(AJUSTES.aviso, 4);
  const t = enFase(x, 'persecucion');
  assert.ok(Math.abs(t - 4) < 0.2, `${k}: ${t} s`);
  assert.equal(x.estado.agentes.length, 2);
 }
});

test('sin verte aguantan lo que diga el nivel de antes de verte: que suba con la persecución empezada no cuenta', () => {
 const LEJOS: Punto = [-251.8, -326.5];
 const seRinden = (al: number, luego = al) => { const x = nueva(al); enFase(x, 'persecucion'); x.calor = luego; const q = correr(x, 40, () => !x.alerta, LEJOS, false); assert.deepEqual(q.r.map(y => y[0]), ['escapas']); return q.t; };
 const hoy = seRinden(0);
 for (const k of NIVELES) assert.ok(Math.abs(seRinden(k) - hoy - (N[k].sinVerte - N[0].sinVerte)) < 0.15, `${k}: ${seRinden(k)} s`);
 assert.equal(seRinden(0, 4), hoy);
 assert.equal(seRinden(4, 0), seRinden(4));
});

test('al cogerte, la zona vigilada es la del calor que tenías, y el calor queda en 0', () => {
 const x = nueva(3, () => 0.5);
 enFase(x, 'persecucion');
 assert.equal(x.tePersigue, true);
 correr(x, 20, () => !!x.estado.vigilada);
 assert.equal(x.calor, 0);
 assert.equal(x.tePersigue, false);
 const { p, radio } = x.estado.vigilada!;
 assert.equal(radio, 90);
 assert.deepEqual([x.vetado([p[0] + 89.9, p[1]]), x.vetado([p[0] + 90.1, p[1]])], [true, false]);
 assert.equal(x.estado.quedan, (AJUSTES.siguientes[0] + AJUSTES.siguientes[1]) / 2, 'y la espera, sin calor');
 const y = nueva(0);
 y.retomar({ vigilada: { p: PARED, cuenta: 20, radio: 80 }, espera: null });
 assert.deepEqual([y.vetado([PARED[0] + 79, PARED[1]]), y.vetado([PARED[0] + 81, PARED[1]])], [true, false], 'recargar no la encoge');
});

test('lo que sube al verte no cambia nada de la persecución en curso: ni la vista, ni lo que aguantan, ni la zona', () => {
 const x = nueva(0, () => 0.5), y = x as unknown as { veDesde(a: Punto, b: Punto): boolean; conEl: unknown };
 enFase(x, 'persecucion');
 x.calor = 2;
 for (const fase of ['persecucion', 'detenido']) { enFase(x, fase); assert.deepEqual([x.nivel, y.conEl, x.estado.radio], [0, N[0], 60]); }
 correr(x, 20, () => !!x.estado.vigilada);
 assert.equal(x.estado.vigilada!.radio, 60);
 const z = nueva(1);
 enFase(z, 'persecucion'); z.calor = 2; z.abandonar();
 assert.equal(z.nivel, 2, 'pasada, ya cuenta');
 assert.equal(z.estado.quedan, AJUSTES.siguientes[0] * N[2].espera, 'y la siguiente tarda lo que toca');
});

test('un policía prestado corre con el calor que tenías al llegar', () => {
 const w = nueva(0), x = nueva(3);
 enFase(w, 'persecucion');
 assert.equal(x.prestar(crearJugador(M, w.estado.coche!.p, 0), 7, PARED), true);
 x.calor = 4;
 assert.equal(x.nivel, 3);
 const t = (k: number) => { const q = nueva(k); q.prestar(crearJugador(M, w.estado.coche!.p, 0), 7, PARED); return correr(q, 40, () => !q.alerta, [-251.8, -326.5], false).t; };
 assert.ok(Math.abs(t(3) - t(0) - 3) < 0.15);
});

test('morir no cambia el calor', () => {
 const x = nueva(3);
 enFase(x, 'persecucion');
 x.abandonar();
 assert.equal(x.calor, 3);
});

test('el secreta ni cambia con el calor ni lo sube; si te coge, lo deja en 0', () => {
 const z = nueva(0), x = nueva(3);
 enFase(z, 'persecucion');
 assert.equal(x.secreta(crearJugador(M, z.estado.coche!.p, 0), PARED), true);
 assert.equal(x.tePersigue, false);
 correr(x, 20, () => !!x.estado.vigilada);
 assert.equal(x.estado.vigilada!.radio, AJUSTES.radioVigilada);
 assert.equal(x.calor, 0, 'el secreta también lo deja en 0');
});

// ---------- la escena, que es quien lleva la cuenta (sin dibujar: se le pone a mano lo que toca) ----------
const { outputFiles } = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../calle/escena.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' });
const { Escena: Clase } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
function escena(nivel: number) {
 const x = nueva(0), niveles: number[] = [], sede: unknown[] = [], cola: Suceso[][] = [], nada = () => {};
 // Los sucesos se le dictan; lo demás de la patrulla es de verdad.
 const avanzar = (_: number, j: { p: Punto }) => { const s = cola.shift() ?? []; if (s.includes('pillado')) { x.retomar({ vigilada: { p: j.p, cuenta: 45, radio: N[x.calor].vigilada }, espera: null }); x.calor = 0; } return s; };
 x.avanzar = avanzar as typeof x.avanzar;
 const e = Object.assign(Object.create(Clase.prototype), {
  llevas: { valvulas: 0, botes: 0, aparato: null },
  zona: Z, mundoHecho: M, patrulla: x, calor: { version: 1, nivel, frio: 30 }, conMotos: null, calleActual: { p: PARED, rumbo: 0, cabeceo: 0 }, jugador: crearJugador(M, PARED, 0), cuerda: null, creacion: null, abajo: false, bici: null,
  latas: 3, castigado: false, ayuda: { rellena: true }, coche: null, motos: [], policias: [], secreta: null, vigilantes: [], porteros: [], guardia: null, caida: 0, alCalor: (c: { nivel: number }) => niveles.push(c.nivel),
  abrirsePaso: nada, llevarASede: (...q: unknown[]) => sede.push(q[4]),
 });
 return { e, x, niveles, sede, pasa: (...s: Suceso[]) => { cola.push(s); e.avanzarPatrulla(DT); } };
}

test('escena: la patrulla lleva el calor de la escena, con sus motos; sube 1 al bajarse ellos y 2 si estás en alto', () => {
 const a = escena(2);
 a.pasa();
 assert.deepEqual([a.x.calor, a.x.conMotos, a.niveles], [2, 0.37, []]);
 a.e.conMotos = 1; a.pasa('aviso');
 assert.deepEqual([a.x.conMotos, a.niveles], [1, []]);
 a.pasa('bajan'); a.pasa('escapas');
 assert.deepEqual([a.x.calor, a.niveles], [3, [3]]);
 const b = escena(0);
 b.e.jugador = { ...b.e.jugador, y: b.e.jugador.y + 12 };
 b.pasa('bajan');
 assert.deepEqual(b.niveles, [2]);
});

test('escena: al cogerte se queda en 0 y la sede queda fuera de la zona que tocaba; terminar limpio lo baja 2', () => {
 const a = escena(3);
 a.pasa('pillado');
 assert.deepEqual([a.e.calor, a.niveles, a.sede], [{ version: 1, nivel: 0, frio: 0 }, [0], [90]]);
 const b = escena(3);
 b.e.piezaLimpia(5);
 assert.deepEqual(b.niveles, [], 'corta');
 b.e.piezaLimpia(8); b.e.piezaLimpia(8);
 assert.deepEqual([b.e.calor.nivel, b.niveles], [1, [1]]);
});

test('escena: el guardia del metro y el portero también lo dejan en 0', () => {
 const a = escena(4);
 Object.assign(a.e, { prepararPatrulla: () => a.x });
 a.e.cogidoPorGuardia();
 assert.deepEqual([a.e.calor.nivel, a.niveles], [0, [0]]);
});

/** Con la patrulla de verdad: pinta quieto, y la escena sube el calor al bajarse ellos. */
function deVerdad() {
 const { e } = escena(0), x = nueva(0), nada = () => {};
 Object.assign(e, { patrulla: x, calor: { version: 1, nivel: 0, frio: 0 }, creacion: { entra: true }, tumbar: nada, encoger: nada, dejarloLosVigilantes: nada });
 const hasta = (parar: () => boolean, p = PARED) => { e.calleActual.p = p; e.creacion = p === PARED ? { entra: true } : null; let t = 0; for (; t < 90 && !parar(); t += DT) e.avanzarPatrulla(DT); assert.ok(parar()); return t; };
 /** Los segundos que tardan en rendirse si te esfumas. */
 const huye = () => { hasta(() => x.estado.fase === 'persecucion'); return hasta(() => x.estado.fase === 'calma', [-251.8, -326.5]); };
 return { e, x, hasta, huye };
}
test('una partida nueva: la primera persecución es la de siempre, y la segunda corre ya con lo que subió', () => {
 const hoy = (k: number) => { const x = nueva(k); enFase(x, 'persecucion'); return correr(x, 40, () => !x.alerta, [-251.8, -326.5], false).t; };
 const a = deVerdad();
 a.hasta(() => a.x.estado.fase === 'persecucion');
 assert.deepEqual([a.e.calor.nivel, a.x.nivel], [1, 0]);
 a.hasta(() => !!a.x.estado.vigilada);
 assert.equal(a.x.estado.vigilada!.radio, 60, 'la primera captura');
 const b = deVerdad();
 assert.ok(Math.abs(b.huye() - hoy(0)) < 0.1, 'la primera huida');
 b.hasta(() => b.x.estado.fase === 'persecucion');
 assert.deepEqual([b.e.calor.nivel, b.x.nivel], [2, 1]);
 b.hasta(() => !!b.x.estado.vigilada);
 assert.equal(b.x.estado.vigilada!.radio, 70);
 const c = deVerdad();
 c.huye();
 assert.ok(Math.abs(c.huye() - hoy(1)) < 0.1, 'la segunda huida');
});
test('si en la primera estabas en alto, la segunda corre con calor 2', () => {
 const a = deVerdad();
 a.hasta(() => a.x.estado.fase === 'aviso');
 a.e.jugador = { ...a.e.jugador, y: a.e.jugador.y + 12 };
 a.hasta(() => a.e.calor.nivel > 0);
 assert.deepEqual([a.e.calor.nivel, a.x.nivel], [2, 0]);
 a.e.jugador = { ...a.e.jugador, y: a.e.jugador.y - 12 };
 a.hasta(() => a.x.estado.fase === 'calma', [-251.8, -326.5]);
 a.hasta(() => a.x.estado.fase === 'persecucion');
 assert.equal(a.x.nivel, 2);
});

test('escena: recuerda la escalera por la que subiste mientras sigas en alto, y se la dice a la patrulla', () => {
 const { e, x } = escena(4), esc = { arriba: [0, 0], yArriba: 40 }, dichas: unknown[] = [], antes = x.avanzar;
 x.avanzar = ((dt: number, j: { p: Punto; subio?: unknown }) => { dichas.push(j.subio); return antes.call(x, dt, j as never); }) as typeof x.avanzar;
 const suelo = e.jugador.y;
 e.subio = esc; e.jugador = { ...e.jugador, y: suelo + 12 };
 e.avanzarPatrulla(DT);
 e.jugador = { ...e.jugador, y: suelo };
 e.avanzarPatrulla(DT);
 assert.deepEqual([dichas[0] === esc, dichas[1]], [true, null]);
});

test('escena: dibuja el helicóptero que haya; en la vista aérea se acaba yendo y no pide más fotogramas', () => {
 const { e, x } = escena(4), puesto: unknown[] = [];
 const h = { p: [0, 0] as Punto, y: 40, fase: 'se-va' as const, cuenta: 1, corta: null };
 (globalThis as { matchMedia?: unknown }).matchMedia ??= () => ({ matches: false });
 e.helicoptero = { grupo: { visible: true }, poner(q: unknown) { this.grupo.visible = !!q; puesto.push(q); } };
 e.alejando = null;
 Object.assign(x, { heli: h });
 assert.equal(e.avanzarPatrulla(DT), true, 'mientras se le ve, otro fotograma');
 let n = 0;
 for (let t = 0; e.alejarHelicoptero(t) && n < 100; t += 50) n++;
 assert.ok(n > 10 && n < 30, `${n}`);
 assert.deepEqual([puesto.at(-1), e.helicoptero.grupo.visible, e.alejarHelicoptero(9e3)], [null, false, false]);
});

test('escena: mientras se mira si vienen en helicóptero, sin nada a la vista, sigue pidiendo fotogramas', () => {
 const { e, x } = escena(4);
 e.creacion = null;
 assert.equal(e.avanzarPatrulla(DT), false);
 Object.assign(x, { porSalir: { p: PARED, llamada: true } });
 assert.equal(e.avanzarPatrulla(DT), true);
});
