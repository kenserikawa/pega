// El helicóptero: cuándo sale, lo que tarda, dónde baja el policía y la escalera que corta. Cuentas puras, sin escena.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Edificio, Punto, Zona } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { cualCorta, debeSalir, dondeBaja, haySalida, type Helicoptero, llamar, pasoHelicoptero, retirar } from '../calle/helicoptero.ts';
import { crearMundo, enTejado, libre, type Mundo } from '../calle/mundo.ts';
import { susTramos, tramos } from '../calle/pared.ts';
import { MUROS } from '../calle/soportes.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { alturaPiso, alturaSuelo, edificioBajo } from '../calle/mundo.ts';
import { crearJugador } from '../calle/fisica.ts';
import { buscarAndando, Patrulla, type Suceso } from '../calle/patrulla.ts';
import { fotoPolicia } from '../calle/red/fotoPolicia.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { DibujoHelicoptero } from '../calle/dibujoVertical.ts';
import { anclajeAMano, crearEscalera, cuerpoColgado, dondeLoCogen, engancharse, enTramo, escaleraAMano, paradoEnNivel, pasoColgado, pasoSubida, ponerAleros, ponerEscaleras } from '../calle/vertical.ts';
import { zonaReal } from './zonaReal.ts';

const BASE = 5;
const caja4 = (id: string, x0: number, z0: number, x1: number, z1: number, altura: number): Edificio =>
 ({ id, planta: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], plantas: 4, altura });
// Una casa de 16 m con escalera y, aparte, una caseta de 1,5 m: en su pared no cabe ni un nivel de pintar.
const ZONA: Zona = {
 version: 1, id: 'prueba', nombre: 'Prueba', origen: [0, 0],
 limite: [[0, 0], [200, 0], [200, 200], [0, 200], [0, 0]],
 edificios: [caja4('casa', 50, 50, 60, 60, 16), caja4('caseta', 100, 50, 110, 60, 1.5)],
 calles: [40, 150].map((z, k) => ({ id: `c${k}`, nombre: 'Prueba', eje: [[-50, z], [250, z]] as Punto[], ancho: 6, sentido: 'doble' as const, peatonal: false })), pegables: [], cruces: [], fuentes: [], peatonales: [],
 aceras: [[[[-90, 4], [290, 4], [290, 290], [-90, 290]]]],
 relieve: { x0: -100, z0: -100, paso: 100, columnas: 5, cotas: Array.from({ length: 25 }, () => BASE * 100) },
};
const ARRIBA = BASE + 16, A: Punto = [55, 55], DT = 0.1;
/** La casa con su escalera en la fachada que da a z = 50. */
function conEscalera() {
 const m = crearMundo(ZONA), t = tramos(ZONA.edificios[0], m.terreno).find(x => x.normal[1] < -0.9)!, e = crearEscalera(m, t, 5)!;
 m.escaleras = [e];
 return { m, e };
}
/** Pasos de `dt` hasta `segundos`, con lo que baje en cada uno. */
function andar(h: Helicoptero | null, segundos: number, blanco = A, y = ARRIBA, sigue = true) {
 const bajan: Punto[] = [];
 for (let k = 0; h && k < Math.round(segundos / DT); k++) {
  const r = pasoHelicoptero(h, blanco, y, DT, sigue);
  h = r.h;
  if (r.baja) bajan.push(r.baja);
 }
 return { h, bajan };
}

test('debeSalir: solo con calor 4, en alto y con salida', () => {
 assert.equal(debeSalir(4, true, true), true);
 for (const nivel of [0, 1, 2, 3]) assert.equal(debeSalir(nivel, true, true), false);
 assert.equal(debeSalir(4, false, true), false);
 assert.equal(debeSalir(4, true, false), false);
});

test('haySalida: desde una azotea con rapel posible; en la calle, sin anclaje o bajo tierra, no', () => {
 const { m } = conEscalera();
 assert.equal(haySalida(m, A, ARRIBA), true);
 assert.equal(haySalida(m, [55, 45], BASE), false, 'en la calle');
 assert.equal(haySalida(m, [105, 55], BASE + 1.5), false, 'en la caseta');
 assert.equal(haySalida({ ...m, techo: () => BASE + 30 } as Mundo, A, ARRIBA), false, 'bajo tierra');
});

test('llega desde lejos, en línea recta, y está encima a los 4 s', () => {
 const { m, e } = conEscalera(), h = llamar(m, A, ARRIBA, e);
 assert.equal(h.fase, 'viene');
 assert.ok(Math.abs(Math.hypot(h.p[0] - A[0], h.p[1] - A[1]) - AJUSTES.helicoptero.lejos) < 1e-9);
 assert.ok(h.y > ARRIBA);
 const casi = andar(h, AJUSTES.aviso - DT);
 assert.equal(casi.h!.fase, 'viene');
 assert.deepEqual(casi.bajan, []);
 // En línea recta: a mitad de camino está en el segmento, a mitad de distancia.
 const medio = andar(h, AJUSTES.aviso / 2).h!;
 assert.ok(Math.abs(medio.p[0] - (h.p[0] + A[0]) / 2) < 1e-6 && Math.abs(medio.p[1] - (h.p[1] + A[1]) / 2) < 1e-6);
 const ya = andar(h, AJUSTES.aviso);
 assert.equal(ya.h!.fase, 'encima');
 assert.deepEqual(ya.h!.p, A);
});

test('baja una sola vez, sobre el tejado y junto a la escalera', () => {
 const { m, e } = conEscalera(), { bajan } = andar(llamar(m, A, ARRIBA, e), 12);
 assert.equal(bajan.length, 1);
 const [p] = bajan;
 assert.ok(enTejado(m, p, e.yArriba) && libre(m, p, true, e.yArriba));
 assert.ok(Math.hypot(p[0] - e.arriba[0], p[1] - e.arriba[1]) < 0.5);
});

test('sin decirle por dónde subiste, corta la escalera más cercana de las que llegan', () => {
 const { m, e } = conEscalera(), r = andar(llamar(m, A, ARRIBA, null), AJUSTES.aviso);
 assert.equal(r.h!.corta, e);
 assert.equal(r.bajan.length, 1);
});

test('sin ninguna escalera, ni corta ni baja nadie', () => {
 const m = crearMundo(ZONA), r = andar(llamar(m, A, ARRIBA, null), AJUSTES.aviso);
 assert.equal(r.h!.fase, 'encima');
 assert.equal(r.h!.corta, null);
 assert.deepEqual(r.bajan, []);
});

test('encima, la escalera está cortada y no se le ofrece al jugador, ni para subir ni para bajar', () => {
 const { m, e } = conEscalera(), abajo = () => escaleraAMano(m, e.pie, e.yPie, e.rumbo), arriba = () => escaleraAMano(m, e.arriba, e.yArriba, e.rumbo + Math.PI);
 let h = llamar(m, A, ARRIBA, e);
 assert.ok(abajo() && arriba(), 'viniendo, todavía se puede');
 h = andar(h, AJUSTES.aviso).h!;
 assert.equal(h.corta, e);
 assert.equal(abajo(), null);
 assert.equal(arriba(), null);
});

test('te sigue a la calle sin perder altura', () => {
 const { m, e } = conEscalera(), h = andar(llamar(m, A, ARRIBA, e), AJUSTES.aviso).h!;
 const luego = andar(h, 25 / AJUSTES.helicoptero.sigue + 1, [55, 30], BASE).h!;
 assert.deepEqual(luego.p, [55, 30]);
 assert.equal(luego.y, h.y);
});

test('al acabar la persecución se va, suelta la escalera y desaparece', () => {
 const { m, e } = conEscalera(), h = andar(llamar(m, A, ARRIBA, e), AJUSTES.aviso).h!;
 const yendo = pasoHelicoptero(h, A, ARRIBA, DT, false);
 assert.equal(yendo.h!.fase, 'se-va');
 assert.equal(yendo.baja, null);
 assert.ok(escaleraAMano(m, e.pie, e.yPie, e.rumbo), 'ya no está cortada');
 // Ya no vuelve, aunque te vean otra vez: la siguiente es otra llamada.
 assert.equal(andar(yendo.h, 1).h!.fase, 'se-va');
 assert.equal(andar(yendo.h, AJUSTES.aviso).h, null);
});

test('si te pierden mientras viene, se va sin bajar a nadie ni cortar nada', () => {
 const { m, e } = conEscalera(), medio = andar(llamar(m, A, ARRIBA, e), 2).h!, r = andar(medio, 10, A, ARRIBA, false);
 assert.equal(r.h, null);
 assert.deepEqual(r.bajan, []);
 assert.ok(!e.cortada);
});

test('en el barrio, desde lo alto de las dieciocho escaleras hay salida', () => {
 const Z = zonaReal(), m = crearMundo(Z, VALLAS, RECINTOS, MUROS);
 ponerEscaleras(m, Z.edificios.filter(e => AJUSTES.vertical.escaleras.some(x => x.edificio === e.id)).flatMap(e => tramos(e, m.terreno)));
 assert.equal(m.escaleras!.length, 18);
 for (const e of m.escaleras!) {
  assert.equal(haySalida(m, e.arriba, e.yArriba), true, e.tramo.edificio);
  // Donde baja el policía se cabe de pie, en el tejado.
  assert.ok(enTejado(m, e.arriba, e.yArriba) && libre(m, e.arriba, true, e.yArriba), e.tramo.edificio);
 }
});

test('retirar suelta la escalera cortada; sin helicóptero no hace nada', () => {
 const { m, e } = conEscalera(), h = andar(llamar(m, A, ARRIBA, e), AJUSTES.aviso).h!;
 assert.equal(e.cortada, true);
 assert.equal(retirar(h), null);
 assert.equal(e.cortada, false);
 assert.equal(retirar(null), null);
});

test('corta la que llega a donde estás: la que subiste solo si es de ahí, y si no hay ninguna, nada', () => {
 const { m, e } = conEscalera(), otra = { ...e };
 assert.equal(cualCorta(m, A, ARRIBA, otra), e, 'la que subiste no llega aquí');
 m.escaleras = [];
 assert.equal(cualCorta(m, A, ARRIBA, e), null);
});

test('el policía no baja a menos de 2 m de ti: el punto libre más cercano a la escalera', () => {
 const { m, e } = conEscalera(), lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
 assert.deepEqual(dondeBaja(m, e, A), e.arriba, 'lejos de ella, en su sitio');
 for (const p of [e.arriba, [e.arriba[0] + 1, e.arriba[1] + 0.5] as Punto]) {
  const q = dondeBaja(m, e, p)!;
  assert.ok(lejos(q, p) >= 2, 'apartado');
  assert.ok(lejos(q, e.arriba) <= 4 && enTejado(m, q, e.yArriba) && libre(m, q, true, e.yArriba));
 }
});

test('subiendo por ella cuando la cortan, se termina; lo que no se puede es empezar otra vez', () => {
 const { m, e } = conEscalera();
 let x = { e, sube: true, s: 0, t: 0, desde: e.pie, y: e.yPie } as unknown as Parameters<typeof pasoSubida>[0], fin = pasoSubida(x, DT);
 andar(llamar(m, A, ARRIBA, e), AJUSTES.aviso);
 assert.equal(e.cortada, true);
 for (let k = 0; k < 600 && !fin.acaba; k++) fin = pasoSubida(x, DT);
 assert.ok(fin.acaba && Math.abs(fin.y - e.yArriba) < 0.01);
 assert.equal(escaleraAMano(m, e.arriba, e.yArriba, e.rumbo + Math.PI), null);
});

// ---------- con la patrulla de verdad, en el barrio ----------
const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS, MUROS), RED = crearRed(Z, M);
{
 const t = Z.edificios.filter(e => [...AJUSTES.vertical.escaleras, ...AJUSTES.vertical.aleros].some(x => x.edificio === e.id)).flatMap(e => tramos(e, M.terreno));
 ponerEscaleras(M, t);
 ponerAleros(M, t);
}
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const E5 = M.escaleras![4], quieto = { v: [0, 0] as Punto, creando: true };
function volando(calor = 4, p = E5.arriba, y = E5.yArriba) {
 const x = new Patrulla(M, q => rutaHasta(RED, M, q), () => 0.5, [0, 0]);
 x.calor = calor;
 const hasta = (parar: () => boolean, max: number, j: { p: Punto; y?: number; [k: string]: unknown } = { p, y, subio: E5 }) => {
  const s: Suceso[] = []; let t = 0;
  for (; t < max && !parar(); t += 1 / 30) s.push(...x.avanzar(1 / 30, { ...quieto, ...j } as Parameters<Patrulla['avanzar']>[1]));
  return { t, s };
 };
 return { x, hasta };
}

test('haySalida: también desde un alero', () => {
 const a = M.aleros!.find(q => haySalida(M, [(q.tramo.a[0] + q.tramo.b[0]) / 2 + q.tramo.normal[0] * 0.2, (q.tramo.a[1] + q.tramo.b[1]) / 2 + q.tramo.normal[1] * 0.2], 100));
 assert.ok(a, 'hay alguno del que se sale en rapel');
});

test('calor 4 en una azotea: viene solo el helicóptero, y a los 4 s hay un policía arriba, la escalera cortada y el rapel posible', () => {
 const { x, hasta } = volando();
 const sale = hasta(() => !!x.estado.helicoptero, 2);
 assert.ok(sale.t < 1.1, 'se sabe enseguida');
 assert.deepEqual([x.estado.coche, x.estado.motos, x.estado.agentes.length], [null, null, 0]);
 assert.ok(!E5.cortada);
 const llega = hasta(() => x.estado.fase === 'persecucion', 6);
 assert.ok(Math.abs(llega.t - AJUSTES.aviso) < 0.1, `${llega.t}`);
 assert.deepEqual(llega.s, ['bajan']);
 assert.equal(x.estado.agentes.length, 1);
 const [a] = x.estado.agentes;
 assert.ok(a.cabo !== undefined && a.y > E5.yArriba + 5);
 assert.equal(fotoPolicia(x.estado, p => alturaSuelo(M, p)), null, 'por la cuerda, los demás no lo ven');
 hasta(() => x.estado.agentes[0].cabo === undefined, 15);
 const [b] = x.estado.agentes;
 assert.ok(Math.abs(b.y - E5.yArriba) < 0.05 && lejos(b.p, E5.arriba) >= AJUSTES.helicoptero.aparte - 0.5 && lejos(b.p, E5.arriba) < AJUSTES.helicoptero.cerca);
 assert.equal(E5.cortada, true);
 assert.equal(escaleraAMano(M, E5.arriba, E5.yArriba, E5.rumbo + Math.PI), null);
 assert.equal(haySalida(M, E5.arriba, E5.yArriba), true);
 x.sinHelicoptero();
});

test('mientras baja por la cuerda ni ve ni coge', () => {
 const { x, hasta } = volando();
 hasta(() => x.estado.fase === 'persecucion', 7);
 const { s } = hasta(() => x.estado.agentes[0].y < E5.yArriba + 0.2, 15, { p: x.estado.agentes[0].p, y: E5.yArriba });
 assert.ok(!s.includes('atrapado') && x.estado.agentes[0].cabo !== undefined);
 x.sinHelicoptero();
});

test('con menos calor, o en la calle, no hay helicóptero', () => {
 for (const [calor, p, y] of [[3, E5.arriba, E5.yArriba], [4, E5.pie, E5.yPie]] as const) {
  const { x, hasta } = volando(calor, p, y);
  hasta(() => !!x.estado.helicoptero || x.estado.fase === 'persecucion', 12, { p, y });
  assert.equal(x.estado.helicoptero, null);
  assert.equal(x.estado.agentes.length, 2);
 }
});

test('subir a 4 durante el aviso no lo trae: cuenta el calor con el que salieron', () => {
 const { x, hasta } = volando(3);
 hasta(() => x.estado.fase === 'aviso', 1);
 x.calor = 4;
 hasta(() => !!x.estado.helicoptero || x.estado.fase === 'persecucion', 12);
 assert.equal(x.estado.helicoptero, null);
});

test('si bajas antes de que llegue, se va y vienen por la calle con otro aviso entero', () => {
 const { x, hasta } = volando();
 hasta(() => x.estado.helicoptero?.fase === 'viene', 2); hasta(() => false, 2);
 x.calor = 2;
 const calle = { p: E5.pie, y: E5.yPie }, { s } = hasta(() => x.estado.helicoptero?.fase === 'se-va', 1, calle);
 assert.deepEqual(s, ['aviso']);
 assert.equal(x.nivel, 4, 'es la misma salida: corre con el calor que tenía');
 assert.ok(x.estado.coche && x.estado.cuenta > AJUSTES.aviso - 0.2);
 assert.ok(!E5.cortada);
 hasta(() => x.estado.fase === 'persecucion', 12, calle);
 assert.equal(x.estado.agentes.length, 2);
 hasta(() => false, 1, calle);
 assert.equal(x.estado.helicoptero, null, 'el que venía ya no está, y no viene otro');
});

test('te coge, mueres o te vas de la calle: sin helicóptero y con la escalera suelta', () => {
 for (const como of ['cogido', 'muerto', 'fuera'] as const) {
  const { x, hasta } = volando();
  hasta(() => x.estado.fase === 'persecucion', 7);
  assert.equal(E5.cortada, true);
  if (como === 'cogido') hasta(() => x.estado.fase === 'detenido', 30); else if (como === 'muerto') x.abandonar(); else x.sinHelicoptero();
  assert.equal(x.estado.helicoptero, null, como);
  assert.equal(E5.cortada, false, como);
  // Y no se queda nadie a medias: el que bajó se acaba yendo.
  hasta(() => x.libreDelTodo, 120, { p: [E5.pie[0] + 150, E5.pie[1]], y: E5.yPie, creando: false });
  assert.ok(x.libreDelTodo, como);
 }
});

test('al rendirse se va, suelta la escalera y no viene otra patrulla mientras se le ve', () => {
 const { x, hasta } = volando(), abajo = { p: [E5.pie[0] + 200, E5.pie[1] + 100] as Punto, y: undefined };
 hasta(() => x.estado.fase === 'persecucion', 7);
 const { s } = hasta(() => x.estado.fase === 'calma', AJUSTES.policia.maximo + 12, abajo);
 assert.ok(s.includes('escapas'));
 assert.equal(x.estado.helicoptero!.fase, 'se-va');
 assert.ok(!E5.cortada && !x.libreDelTodo);
 // En la vista aérea la partida está parada, pero él se acaba yendo.
 for (let k = 0; k < 60 && x.alejarHelicoptero(0.1); k++);
 assert.equal(x.estado.helicoptero, null);
});

test('el foco cuenta como verte: con un tejado más alto en medio, no', () => {
 const { x, hasta } = volando();
 hasta(() => x.estado.fase === 'persecucion', 7);
 hasta(() => false, 1);
 assert.equal(x.estado.helicoptero!.te, true);
 hasta(() => false, 1, { p: [E5.pie[0] + 200, E5.pie[1] + 100], y: undefined });
 assert.equal(x.estado.helicoptero!.te, false);
 x.sinHelicoptero();
});

test('un policía prestado, o un secreta, nunca trae el helicóptero', () => {
 for (const que of ['prestar', 'secreta'] as const) {
  const { x, hasta } = volando(), j = crearJugador(M, E5.pie, 0);
  assert.ok(que === 'prestar' ? x.prestar(j, 7, E5.arriba, null, E5.yArriba) : x.secreta(j, E5.arriba, E5.yArriba));
  let hubo = false;
  hasta(() => (hubo ||= !!x.estado.helicoptero) || x.estado.fase !== 'persecucion', 20);
  assert.equal(hubo, false);
 }
});

test('el dibujo: menos de 600 triángulos y cuatro mallas; con «reducir movimiento» las palas no giran', () => {
 const d = new DibujoHelicoptero(), mallas: { geometry: { index: { count: number } | null; attributes: { position: { count: number } } } }[] = [];
 d.grupo.traverse(o => { if ('geometry' in o) mallas.push(o as never); });
 const n = mallas.reduce((s, x) => s + (x.geometry.index?.count ?? x.geometry.attributes.position.count) / 3, 0);
 assert.ok(n < 600, `${n}`);
 assert.equal(mallas.length, 4);
 const h = { p: [0, 0] as Punto, y: 30, te: true, apunta: { p: [4, 3] as Punto, y: 10 } }, palas = () => (d as unknown as { rotor: { rotation: { y: number } } }).rotor.rotation.y;
 d.poner(h, null, 0.1, false);
 assert.equal(palas(), 0);
 d.poner(h, null, 0.1, true);
 assert.ok(palas() > 0 && d.grupo.visible);
 d.poner(null, null, 0.1, true);
 assert.equal(d.grupo.visible, false);
});

test('siempre con salida: en las dieciocho escaleras, reaccionando a los 3 s y corriendo, hay una cuerda por la que se llega a la calle', () => {
 const dt = 1 / 20, REACCION = 3, CORRE = 6;
 const en = (c: Punto[], s: number): Punto => { for (let i = 0; i + 1 < c.length; i++) { const l = lejos(c[i], c[i + 1]); if (s <= l) return [c[i][0] + ((c[i + 1][0] - c[i][0]) * s) / (l || 1), c[i][1] + ((c[i + 1][1] - c[i][1]) * s) / (l || 1)]; s -= l; } return c.at(-1)!; };
 const sinSalida: string[] = [];
 for (const [k, e] of M.escaleras!.entries()) {
  const y = e.yArriba, b = edificioBajo(M, e.arriba, y)!, xs = b.planta.map(p => p[0]), zs = b.planta.map(p => p[1]), pasa = (p: Punto) => edificioBajo(M, p, y) === b && libre(M, p, true, y), pts: Punto[] = [];
  for (let x = Math.min(...xs) + 0.3; x < Math.max(...xs); x += 1.5) for (let z = Math.min(...zs) + 0.3; z < Math.max(...zs); z += 1.5) if (pasa([x, z]) && Math.abs(alturaPiso(M, [x, z], y) - y) < 0.1) pts.push([x, z]);
  const cuerdas = susTramos(b, M.terreno).flatMap(t => Array.from({ length: Math.floor((t.largo - 0.8) / 2.5) + 1 }, (_, i) => {
   const p = enTramo(t, 0.8 + 2.5 * i, -0.6), a = anclajeAMano(M, p, y, Math.atan2(t.normal[0], t.normal[1]));
   return a ? [{ a, p }] : [];
  }).flat());
  /** Corre a esa cuerda y baja. null: no llegó a salir el helicóptero. */
  const baja = (ini: Punto, { a, p: atada }: (typeof cuerdas)[number]): boolean | null => {
   const g = buscarAndando(M, ini, 80, p => lejos(p, atada) < 0.5, p => Math.max(0, lejos(p, atada) - 0.5), pasa);
   let q = g.next(); while (!q.done) q = g.next();
   if (!q.value) return false;
   const { x } = volando(), { camino, metros } = q.value;
   let p = ini, py = y, cu: ReturnType<typeof engancharse> | null = null, s = 0, desde = -1;
   for (let t = 0; t < 60; t += dt) {
    const h = x.estado.helicoptero;
    if (h && desde < 0) desde = t;
    if (desde < 0 && t > 1.5) return null;
    if (desde >= 0 && t - desde >= REACCION) {
     if (cu) { cu = pasoColgado(cu, -1, dt).x; ({ p, y: py } = cuerpoColgado(cu)); if (paradoEnNivel(cu) && cu.r.nivel === 0) { x.sinHelicoptero(); return true; } }
     else { p = en(camino, s += CORRE * dt); if (s >= metros) cu = engancharse(M, a, p); }
    }
    const lo = cu && dondeLoCogen(M, cu), cuelga = lo?.arriba ? { p, y: py } : null;
    if (x.avanzar(dt, { p: cuelga ? lo!.p : p, y: cuelga ? lo!.y : py, cuelga, ata: lo && !lo.arriba ? lo.ata : null, v: [0, 0], creando: desde < 0, subio: e }).includes('atrapado')) return false;
   }
   return false;
  };
  for (const ini of [e.arriba, pts[Math.floor(pts.length / 4)], pts[Math.floor((3 * pts.length) / 4)]]) {
   let hay = false;
   for (const c of cuerdas.sort((q, w) => lejos(q.p, ini) - lejos(w.p, ini)).filter((_, i) => i % Math.ceil(cuerdas.length / 6) === 0)) if (baja(ini, c) !== false) { hay = true; break; }
   if (!hay) sinSalida.push(`${k + 1}: ${ini.map(v => v.toFixed(1))}`);
  }
 }
 assert.deepEqual(sinSalida, []);
});

test('mientras se confirma la salida no se anuncia nada; después, un solo aviso, el del helicóptero', () => {
 const { x, hasta } = volando();
 x.avanzar(1 / 30, { ...quieto, p: E5.arriba, y: E5.yArriba });
 const e = x.estado;
 assert.deepEqual([e.fase, e.coche, e.motos, e.helicoptero], ['calma', null, null, null]);
 assert.ok(!x.libreDelTodo, 'pero ya viene: ni un prestado ni un secreta');
 let coche = false;
 const { s } = hasta(() => (coche ||= !!x.estado.coche) || !!x.estado.helicoptero, 2);
 assert.ok(!coche);
 assert.deepEqual([s, x.estado.fase], [['aviso'], 'aviso']);
 assert.ok(x.estado.cuenta > AJUSTES.aviso - 0.1);
 x.sinHelicoptero();
});

test('si no se confirma, viene el coche con su aviso entero; y si mueres o te vas mientras tanto, no viene nadie', () => {
 const antes = AJUSTES.helicoptero.busca;
 try {
  AJUSTES.helicoptero.busca = 0;
  // Lejos de los bordes la búsqueda no acaba en el primer trozo.
  const b = edificioBajo(M, M.escaleras![5].arriba, M.escaleras![5].yArriba)!, e = M.escaleras![5], p: Punto = [-226.37, -452.91];
  assert.equal(edificioBajo(M, p, e.yArriba), b);
  const { x, hasta } = volando(4, p, e.yArriba), { s } = hasta(() => x.estado.fase === 'aviso', 3, { p, y: e.yArriba });
  assert.deepEqual([s, x.estado.helicoptero, !!x.estado.coche], [['aviso'], null, true]);
  assert.ok(x.estado.cuenta > AJUSTES.aviso - 0.1);
 } finally { AJUSTES.helicoptero.busca = antes; }
 for (const como of ['abandonar', 'sinHelicoptero'] as const) {
  const { x, hasta } = volando();
  x.avanzar(1 / 30, { ...quieto, p: E5.arriba, y: E5.yArriba });
  assert.ok(!x.libreDelTodo);
  x[como]();
  assert.ok(x.libreDelTodo);
  assert.deepEqual(hasta(() => false, 5).s, []);
 }
});

test('si se quita el helicóptero o se va con el policía aún en la cuerda, él desaparece también', () => {
 for (const como of ['abandonar', 'escapas'] as const) {
  const { x, hasta } = volando(), lejisimos = { p: [E5.pie[0] + 200, E5.pie[1] + 100] as Punto, y: undefined, creando: false };
  hasta(() => x.estado.fase === 'persecucion', 7);
  assert.ok(x.estado.agentes[0].cabo !== undefined);
  if (como === 'abandonar') x.abandonar();
  else { (x as unknown as { caza: { seRinden: number } }).caza.seRinden = 0.5; hasta(() => x.estado.fase === 'calma', 6, lejisimos); assert.equal(x.estado.fase, 'calma'); }
  assert.deepEqual(x.estado.agentes, [], como);
  hasta(() => x.libreDelTodo, 6, lejisimos);
  assert.ok(x.libreDelTodo, 'y no queda nada a medias');
 }
});

test('si no hay sitio para que baje, no la corta, y no avisa de que la va a cortar', () => {
 const antes = AJUSTES.helicoptero.aparte;
 try {
  const uno = volando();
  uno.hasta(() => !!uno.x.estado.helicoptero, 2);
  assert.equal(uno.x.estado.helicoptero!.corta, true);
  uno.x.sinHelicoptero();
  AJUSTES.helicoptero.aparte = 100;
  const { x, hasta } = volando();
  hasta(() => !!x.estado.helicoptero, 2);
  assert.equal(x.estado.helicoptero!.corta, false);
  hasta(() => x.estado.fase === 'persecucion', 6);
  assert.deepEqual([x.estado.fase, x.estado.agentes.length, !!E5.cortada], ['persecucion', 0, false]);
  x.sinHelicoptero();
 } finally { AJUSTES.helicoptero.aparte = antes; }
});

test('mientras se le ve irse no empieza nadie más: ni un prestado ni un secreta', () => {
 const { x } = volando(), j = crearJugador(M, E5.pie, 0);
 Object.assign(x, { heli: { fase: 'se-va', p: [0, 0], y: 40, cuenta: 1, corta: null } });
 assert.ok(!x.libreDelTodo);
 assert.ok(!x.prestar(j, 7, E5.arriba) && !x.secreta(j, E5.arriba));
 for (let k = 0; k < 20 && x.alejarHelicoptero(0.1); k++);
 assert.ok(x.libreDelTodo && x.secreta(j, E5.arriba));
});
