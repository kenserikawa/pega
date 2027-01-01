// La rueda de gestos: las posturas, lo que viaja, quién choca con quién y la rueda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOBILLO } from '../calle/cuerpo.ts';
import { CHOQUE, type Cuerpo, EMOTES, type Emote, escribirMira, esEmote, faseChoque, manoChoque, NOMBRE_EMOTE, parejasDe, puntoSenalado, QUIETO_DEL_TODO, rodajaDe, SENALA, sigueEmote, teclaRueda, YO } from '../calle/emotes.ts';
import { Gestual } from '../calle/gestual.ts';
import { ponerQuieto } from '../calle/movimiento.ts';
import { type Pose, poseEmote, poseReposo } from '../calle/poses.ts';
import { MUSLO, PIERNA } from '../calle/cuerpo.ts';
import { Grabador } from '../calle/red/grabador.ts';
import { Reproductor } from '../calle/red/reproductor.ts';
import { accionDe } from '../calle/teclado.ts';
import { leerDelNavegador, leerDelServidor, VERSION } from '../comun/protocolo.ts';
import { escribirRuta, GESTOS, leerRuta, type Muestra } from '../comun/recorrido.ts';

const DE_PIE = poseReposo(9), DE_POSTURA: Emote[] = ['hola', 'baile', 'piensa', 'disimula', 'aplaude', 'risa'];
const tobillo = (p: Pose, l: 'I' | 'D') => p.cadera - Math.cos(p[`separa${l}`]) * (MUSLO * Math.cos(p[`muslo${l}`]) + PIERNA * Math.cos(p[`muslo${l}`] + p[`rodilla${l}`]));
const finita = (p: Pose) => Object.values(p).every(Number.isFinite);

test('los ocho, en su orden, con su nombre', () => {
 assert.deepEqual([...EMOTES], ['hola', 'choque', 'baile', 'senala', 'piensa', 'disimula', 'aplaude', 'risa']);
 assert.deepEqual(EMOTES.map(e => NOMBRE_EMOTE[e]), ['Hola', 'Choca', 'Baila', 'Señala', 'Piensa', 'Disimula', 'Aplaude', 'Ríe']);
 assert.ok(esEmote('baile') && !esEmote('pie') && !esEmote('colgado'));
});

test('poseEmote: en t = 0 es la postura que se trae, y después sigue entera y con los pies en el suelo', () => {
 for (const e of EMOTES) {
  assert.equal(poseEmote(DE_PIE, e, 0), DE_PIE, e);
  assert.deepEqual(poseEmote(DE_PIE, e, 0), DE_PIE, e);
 }
 for (const e of DE_POSTURA) for (const t of [0.05, 0.25, 0.4, 1, 1.73, 2.9, 5.4, 5.9, 11.2, 60, 3600.37]) {
  const p = poseEmote(DE_PIE, e, t);
  assert.ok(finita(p), `${e} a los ${t} s`);
  for (const l of ['I', 'D'] as const) assert.ok(tobillo(p, l) < 0.2 && tobillo(p, l) > TOBILLO - 0.03, `${e} a los ${t} s: el pie ${l}, a ${tobillo(p, l).toFixed(3)} m`);
 }
 for (const t of [0.1, 1, 30]) {
  assert.ok(finita(poseEmote(DE_PIE, 'senala', t, { giro: 2.5, alto: -1.2 })) && finita(poseEmote(DE_PIE, 'senala', t, { giro: -0.4, alto: 1 })));
  assert.ok(finita(poseEmote(DE_PIE, 'choque', t)) && finita(poseEmote(DE_PIE, 'choque', t, { juntos: t, une: 0.5 })));
 }
});

test('poseEmote: entra en 0,25 s y es un bucle, no se acaba', () => {
 const lejos = (a: Pose, b: Pose) => Math.max(...Object.keys(a).map(k => Math.abs(a[k as keyof Pose] - b[k as keyof Pose])));
 for (const e of DE_POSTURA) {
  assert.ok(lejos(poseEmote(DE_PIE, e, 0.02), DE_PIE) < lejos(poseEmote(DE_PIE, e, 0.25), DE_PIE), e);
  // Sigue moviéndose al cabo de un minuto y de una hora.
  for (const t of [60, 3600]) assert.ok(lejos(poseEmote(DE_PIE, e, t), poseEmote(DE_PIE, e, t + 0.13)) > 1e-4, `${e} a los ${t} s`);
 }
 // El baile repite cada 2 s, la risa cada 1,5 y pensar cada 11, con las manos cambiadas a mitad.
 for (const [e, s] of [['baile', 2], ['risa', 1.5], ['piensa', 11]] as const) assert.ok(lejos(poseEmote(DE_PIE, e, 4.3), poseEmote(DE_PIE, e, 4.3 + s * 6)) < 0.02, e);
 const a = poseEmote(DE_PIE, 'piensa', 2), b = poseEmote(DE_PIE, 'piensa', 7.5);
 assert.ok(a.codoD > 2 && a.codoI < 1.6 && b.codoI > 2 && b.codoD < 1.6, 'cambia de mano');
 assert.ok(a.lado < 0 && b.lado > 0, 'y de pierna de apoyo');
});

test('el baile no patina: el pie que apoya no se mueve del sitio, y ninguno se levanta más de 10 cm ni se cruza', () => {
 // Dónde queda cada tobillo respecto al punto entre los pies, a la derecha y de alto.
 const pie = (p: Pose, l: 'I' | 'D') => {
  const s = l === 'D' ? 1 : -1, z0 = s * 0.09, largo = MUSLO * Math.cos(p[`muslo${l}`]) + PIERNA * Math.cos(p[`muslo${l}`] + p[`rodilla${l}`]);
  return { z: p.lado + z0 * Math.cos(p.ladeo) * Math.cos(p.pelvis) + s * Math.sin(p[`separa${l}`]) * largo, y: p.cadera - z0 * Math.sin(p.ladeo) - Math.cos(p[`separa${l}`]) * largo };
 };
 let mas = 0;
 for (let t = 2; t < 6; t += 0.01) {
  const a = poseEmote(DE_PIE, 'baile', t), b = poseEmote(DE_PIE, 'baile', t + 0.01);
  for (const l of ['I', 'D'] as const) {
   const x = pie(a, l), y = pie(b, l);
   mas = Math.max(mas, x.y - TOBILLO);
   if (x.y < TOBILLO + 0.004 && y.y < TOBILLO + 0.004) assert.ok(Math.abs(y.z - x.z) < 0.004, `a los ${t.toFixed(2)} s el pie ${l} resbala ${(Math.abs(y.z - x.z) * 1000).toFixed(1)} mm`);
  }
  assert.ok(pie(a, 'D').z - pie(a, 'I').z > 0.1, `a los ${t.toFixed(2)} s se cruzan`);
 }
 assert.ok(mas > 0.03 && mas <= 0.1, `se levantan ${mas.toFixed(3)} m`);
});

test('con el movimiento reducido la postura no cambia con el tiempo, y se pone de golpe', () => {
 for (const e of EMOTES) {
  const a = poseEmote(DE_PIE, e, 0.01, { quieto: true });
  for (const t of [0.3, 1.7, 44]) assert.deepEqual(poseEmote(DE_PIE, e, t, { quieto: true }), a, e);
  assert.notDeepEqual(a, DE_PIE, e);
 }
 ponerQuieto(true);
 try {
  assert.deepEqual(poseEmote(DE_PIE, 'baile', 0.4), poseEmote(DE_PIE, 'baile', 9.1));
  const g = new Gestual();
  g.poner('risa'); g.avanzar(0.016);
  const puesta = g.pose(DE_PIE);
  g.avanzar(1.3);
  assert.deepEqual(g.pose(DE_PIE), puesta);
  assert.equal(g.vivo, false);
  g.poner(null);
  assert.equal(g.pose(DE_PIE), DE_PIE, 'y se quita de golpe');
  // La pareja del choque, quieta en el contacto.
  assert.deepEqual(faseChoque(0.2, true), { atras: 0, golpe: 0, juntas: true });
 } finally { ponerQuieto(false); }
});

test('el gesto se va poco a poco al quitarlo, y el nuevo entra por encima', () => {
 const g = new Gestual();
 g.poner('hola');
 for (let i = 0; i < 60; i++) g.avanzar(1 / 60);
 const arriba = g.pose(DE_PIE).brazoD;
 g.poner(null);
 assert.equal(g.emote, null);
 g.avanzar(0.05);
 const medio = g.pose(DE_PIE).brazoD;
 assert.ok(medio < arriba && medio > DE_PIE.brazoD && g.vivo);
 for (let i = 0; i < 30; i++) g.avanzar(1 / 60);
 assert.equal(g.pose(DE_PIE), DE_PIE);
 assert.equal(g.vivo, false);
});

test('los doce gestos de antes siguen en su sitio, y los ocho de la rueda van detrás', () => {
 assert.deepEqual([...GESTOS], ['pie', 'agachado', 'aire', 'trepa', 'pinta', 'pega', 'bici', 'suelo', 'banana', 'pina', 'escalera', 'colgado', 'hola', 'choque', 'baile', 'senala', 'piensa', 'disimula', 'aplaude', 'risa']);
 assert.deepEqual(GESTOS.slice(12), [...EMOTES]);
 assert.equal(VERSION, 9);
});

test('leerRuta acepta los ocho nuevos y rechaza un gesto que no existe', () => {
 const con = (g: number) => [100, 0, 0, 0, 0, g];
 for (let g = 12; g < 20; g++) assert.equal(leerRuta(con(g))![0].gesto, EMOTES[g - 12]);
 for (const g of [20, 21, 99, -1]) assert.equal(leerRuta(con(g)), null, `el ${g}`);
 const ida = EMOTES.map((gesto, i): Muestra => ({ t: i * 100, x: i, y: 0, z: 0, rumbo: 0, gesto }));
 assert.deepEqual(leerRuta(escribirRuta(ida))!.map(m => m.gesto), [...EMOTES]);
 assert.deepEqual(leerDelNavegador(JSON.stringify({ t: 'ruta', tramo: con(19) })), { t: 'ruta', tramo: con(19) });
 assert.equal(leerDelNavegador(JSON.stringify({ t: 'ruta', tramo: con(20) })), null);
});

test('`mira` viaja si son dos enteros en rango; si no cuadra se tira y el recorrido vale sin ella', () => {
 const tramo = [100, 0, 0, 0, 0, 15], del = (mira: unknown) => leerDelNavegador(JSON.stringify({ t: 'ruta', tramo, cada: 2, mira }));
 for (const mira of [[0, 0], [-3142, 3142], [1570, -1221]]) {
  assert.deepEqual(del(mira), { t: 'ruta', tramo, cada: 2, mira });
  assert.deepEqual(leerDelServidor(JSON.stringify({ t: 'ruta', quien: 4, tramo, mira })), { t: 'ruta', quien: 4, tramo, mira });
 }
 for (const mira of [[3143, 0], [0, -3143], [0.5, 1], [1], [1, 2, 3], ['1', 2], [null, 0], 'x', 7, null, {}, [Infinity, 0], [2 ** 60, 0]]) {
  assert.deepEqual(del(mira), { t: 'ruta', tramo, cada: 2 }, JSON.stringify(mira));
  assert.deepEqual(leerDelServidor(JSON.stringify({ t: 'ruta', quien: 4, tramo, mira })), { t: 'ruta', quien: 4, tramo }, JSON.stringify(mira));
 }
});

test('escribirMira: el giro desde el rumbo, envuelto, y el alto de la cámara', () => {
 assert.deepEqual(escribirMira(0.5, 0.9, 0.25), [400, 250]);
 assert.deepEqual(escribirMira(3, -3, -0.7), [283, -700]);         // por el camino corto
 assert.deepEqual(escribirMira(-3, 3, 0), [-283, 0]);
 assert.deepEqual(escribirMira(0, 0, 0), [0, 0]);
 assert.ok(Object.is(escribirMira(1, 1, -0.0001)[1], 0), 'sin −0, que no vuelve igual de JSON');
 // De −70° a +60°, todo el recorrido de la cámara.
 for (const c of [-70, 60].map(g => (g * Math.PI) / 180)) assert.equal(escribirMira(0, 0, c)[1], Math.round(c * 1000));
 const [x, y, z] = puntoSenalado([10, 2, 20], 0, 0, 0);
 assert.deepEqual([x, z].map(v => +v.toFixed(6)), [10, 20 + SENALA.lejos]);
 assert.equal(y, 2 + SENALA.alto);
 assert.ok(puntoSenalado([0, 0, 0], 0, 0, 1)[1] > 6 && puntoSenalado([0, 0, 0], 0, 0, -1.2)[1] < 0, 'hacia arriba y hacia el suelo');
 assert.ok(puntoSenalado([0, 0, 0], 0, Math.PI / 2, 0)[0] > 5.9, 'el giro positivo, hacia donde crece el rumbo');
});

test('el grabador manda `mira` solo si se acaba señalando, y cuenta como moverse el cambiar de sitio al que se señala', () => {
 const g = new Grabador();
 g.ritmo(2);
 const m = (t: number, gesto: Muestra['gesto']): Muestra => ({ t, x: 0, y: 0, z: 0, rumbo: 0, gesto });
 assert.deepEqual(g.apuntar(m(0, 'senala'), null, [100, 50])?.mira, [100, 50]);   // el primero se manda siempre
 // Quieto y señalando al mismo sitio: nada.
 for (let t = 100; t <= 5000; t += 100) assert.equal(g.apuntar(m(t, 'senala'), null, [120, 40]), null, `a los ${t} ms`);
 // Mueve la mirada: sale al ritmo de siempre, con la de ahora.
 const r = [];
 for (let t = 5100; t <= 9000; t += 100) { const x = g.apuntar(m(t, 'senala'), null, [900, -300]); if (x) r.push(x); }
 assert.equal(r.length, 1);
 assert.deepEqual(r[0].mira, [900, -300]);
 // Deja de señalar: el mensaje va sin ella, aunque se le pase.
 const fin = [];
 for (let t = 9100; t <= 12000; t += 100) { const x = g.apuntar(m(t, 'pie'), null, [900, -300]); if (x) fin.push(x); }
 assert.equal(fin.length, 1);
 assert.equal('mira' in fin[0], false);
});

test('el reproductor guarda la última `mira` de cada uno y la saca con él', () => {
 const r = new Reproductor(), m = (t: number, gesto: Muestra['gesto']): Muestra => ({ t, x: 0, y: 0, z: 0, rumbo: 0, gesto });
 r.recibir(7, [m(0, 'senala')], 1000, { cada: 2, mira: [300, -200] });
 r.recibir(8, [m(0, 'pie')], 1000, { cada: 2 });
 const de = (quien: number, ahora: number) => r.en(ahora).find(v => v.quien === quien)!;
 assert.deepEqual(de(7, 4000).mira, [300, -200]);
 assert.equal(de(8, 4000).mira, undefined);
 r.recibir(7, [m(2000, 'senala')], 3000, { cada: 2 });            // sin ella: vale la de antes
 assert.deepEqual(de(7, 6000).mira, [300, -200]);
 r.recibir(7, [m(4000, 'senala')], 5000, { cada: 2, mira: [-50, 700] });
 assert.deepEqual(de(7, 9000).mira, [-50, 700]);
 assert.equal(de(7, 9000).gesto, 'senala');
});

test('un gesto se quita con cualquier otra cosa que se haga', () => {
 assert.equal(sigueEmote(QUIETO_DEL_TODO), true);
 const acciones = Object.keys(QUIETO_DEL_TODO) as (keyof typeof QUIETO_DEL_TODO)[];
 // Andar, saltar, estar en el aire, agacharse, pintar, pegar, subir a una bici, trepar, colgarse, caer, la lata, el extintor y sentarse.
 assert.deepEqual(acciones, ['mueve', 'salta', 'enAire', 'agachado', 'pinta', 'pega', 'bici', 'trepa', 'cuelga', 'caido', 'lata', 'labor', 'sentado']);
 for (const k of acciones) assert.equal(sigueEmote({ ...QUIETO_DEL_TODO, [k]: true }), false, k);
 // Y al quitarse, el muñeco vuelve a lo suyo.
 const g = new Gestual();
 g.poner('baile');
 if (!sigueEmote({ ...QUIETO_DEL_TODO, mueve: true })) g.poner(null);
 assert.equal(g.emote, null);
});

test('parejasDe: chocan dos que se miran de cerca, y solo ellos', () => {
 const c = (quien: number, x: number, z: number, rumbo: number, gesto = 'choque', y = 0): Cuerpo => ({ quien, x, y, z, rumbo, gesto });
 const par = (m: Map<number, number>) => [...m].sort((a, b) => a[0] - b[0]);
 // Yo en el origen mirando a +z; el otro enfrente, a 1 m, mirándome.
 const yo = { x: 0, y: 0, z: 0, rumbo: 0, gesto: 'choque' }, enfrente = c(3, 0, 1, Math.PI);
 assert.deepEqual(par(parejasDe(yo, [enfrente])), [[YO, 3], [3, YO]]);
 assert.deepEqual(par(parejasDe(yo, [c(3, 0, CHOQUE.cerca, Math.PI)])), [[YO, 3], [3, YO]], 'a 1,5 m justos, sí');
 assert.equal(parejasDe(yo, [c(3, 0, 2, Math.PI)]).size, 0, 'a 2 m, no');
 assert.equal(parejasDe(yo, [c(3, 0, 1, Math.PI, 'choque', 1.2)]).size, 0, 'en alturas distintas, no');
 assert.equal(parejasDe(yo, [c(3, 0, 1, Math.PI, 'choque', 0.9)]).size, 2, 'con menos de 1 m de altura de diferencia, sí');
 assert.equal(parejasDe(yo, [c(3, 0, 1, Math.PI, 'hola')]).size, 0, 'si el otro no lo pone, no');
 assert.equal(parejasDe({ ...yo, gesto: 'pie' }, [enfrente]).size, 0);
 assert.equal(parejasDe(yo, [c(3, 0, 1, 0)]).size, 0, 'si me da la espalda, no');
 assert.equal(parejasDe({ ...yo, rumbo: Math.PI }, [enfrente]).size, 0, 'ni si se la doy yo');
 assert.equal(parejasDe(yo, [c(3, 0, 1, Math.PI + 1)]).size, 2, 'a 57° de estar de frente, sí');
 assert.equal(parejasDe(yo, [c(3, 0, 1, Math.PI + 1.1)]).size, 0, 'a 63°, no');
 assert.equal(parejasDe(null, [enfrente]).size, 0);
 // Tres: se empareja el más cercano y el otro se queda solo.
 assert.deepEqual(par(parejasDe(yo, [c(3, 0.3, 1.2, Math.PI), c(5, 0, 0.8, Math.PI)])), [[YO, 5], [5, YO]]);
 // En empate, el de número más bajo.
 assert.deepEqual(par(parejasDe(yo, [c(9, 0.5, 1, Math.PI), c(4, -0.5, 1, Math.PI)])), [[YO, 4], [4, YO]]);
 // Ha de ser mutuo: B tiene delante a A y a C, y el más cercano es C; A se queda solo aunque B sea el único que tiene a mano.
 const hacia = (quien: number, grados: number, d: number) => { const r = (grados * Math.PI) / 180; return c(quien, d * Math.sin(r), d * Math.cos(r), r + Math.PI); };
 const a = hacia(1, -50, 1.2), b = c(2, 0, 0, 0);
 assert.deepEqual(par(parejasDe(null, [a, b, hacia(6, 50, 0.8)])), [[2, 6], [6, 2]]);
 assert.deepEqual(par(parejasDe(null, [a, b])), [[1, 2], [2, 1]], 'y sin C, A y B');
 assert.deepEqual(par(parejasDe(null, [a, b, c(8, 40, 40, 0), c(7, 40, 41, Math.PI)])), [[1, 2], [2, 1], [7, 8], [8, 7]], 'dos parejas a la vez, entre otros jugadores');
});

test('el choque: tres toques en 1,2 s y las manos se quedan juntas, a medio camino', () => {
 assert.equal(faseChoque(0).juntas, false);
 assert.equal(faseChoque(1.19).juntas, false);
 assert.equal(faseChoque(1.2).juntas, true);
 assert.equal(faseChoque(30).atras, 0);
 // Al final de cada tramo la mano está en el contacto; a mitad, echada atrás.
 for (const t of [0.399, 0.799, 1.199]) assert.ok(faseChoque(t).atras < 0.02, `a los ${t} s`);
 for (const t of [0.2, 0.6, 1.0]) assert.ok(faseChoque(t).atras > 0.9, `a los ${t} s`);
 assert.ok(faseChoque(0.41).golpe > 0.8 && faseChoque(0.75).golpe < 0.05 && faseChoque(1.21).golpe > 0.8);
 // Las dos manos van al mismo punto, cada una desde su lado.
 const a: [number, number, number] = [0, 0, 0], b: [number, number, number] = [0, 0.2, 1.2];
 const ma = manoChoque(a, 0, b, 5, 5, 1), mb = manoChoque(b, Math.PI, a, 5, 5, 1);
 assert.ok(Math.hypot(ma[0] - mb[0], ma[1] - mb[1], ma[2] - mb[2]) < 0.03);
 assert.ok(Math.abs(ma[2] - 0.6) < 0.02 && Math.abs(ma[1] - (0.1 + CHOQUE.mano)) < 0.01);
 // Sin pareja, delante de uno mismo y a su derecha.
 const sola = manoChoque(a, 0, null, 1, 0, 0);
 assert.ok(sola[2] > 0.4 && sola[0] < -0.1 && Math.abs(sola[1] - CHOQUE.mano) < 0.02);
 // Si el otro se va, vuelve a ofrecerla.
 const g = new Gestual();
 g.poner('choque');
 for (let i = 0; i < 90; i++) g.avanzar(1 / 60, { socio: b });
 assert.equal(g.chocando, true);
 for (let i = 0; i < 30; i++) g.avanzar(1 / 60, { socio: null });
 assert.equal(g.chocando, false);
 assert.equal(g.emote, 'choque');
});

test('rodajaDe: la 0 arriba, en sentido horario, con el centro y lo de fuera', () => {
 const R = 100, en = (grados: number, r = 70) => rodajaDe(r * Math.sin((grados * Math.PI) / 180), -r * Math.cos((grados * Math.PI) / 180), R);
 assert.deepEqual([0, 45, 90, 135, 180, 225, 270, 315].map(g => EMOTES[en(g) as number]), ['hola', 'choque', 'baile', 'senala', 'piensa', 'disimula', 'aplaude', 'risa']);
 assert.equal(en(22), 0); assert.equal(en(23), 1); assert.equal(en(-22), 0); assert.equal(en(-23), 7); assert.equal(en(359), 0);
 assert.equal(rodajaDe(0, 0, R), 'centro');
 assert.equal(en(90, 35), 'centro');
 assert.equal(en(90, 37), 2);
 assert.equal(en(90, 100), 2);
 assert.equal(en(90, 101), null);
 assert.equal(rodajaDe(0, -50, R), 0, 'arriba en pantalla es y negativa');
 assert.equal(rodajaDe(50, 0, R), 2, 'a la derecha, la tercera');
});

test('las teclas de la rueda: números, flechas, Intro, y Esc o V para cerrar; ninguna otra hace nada', () => {
 assert.equal(accionDe('v', 'calle'), 'gestos');
 assert.equal(accionDe('V', 'calle'), 'gestos');
 assert.equal(accionDe('v', 'crear'), null);
 for (let n = 1; n <= 8; n++) assert.deepEqual(teclaRueda(String(n), null), { elige: EMOTES[n - 1] });
 assert.deepEqual(teclaRueda('9', null), {});
 assert.deepEqual(teclaRueda('Escape', 3), { cierra: true });
 assert.deepEqual(teclaRueda('v', 3), { cierra: true });
 assert.deepEqual(teclaRueda('V', null), { cierra: true });
 assert.deepEqual(teclaRueda('Enter', 2), { elige: 'baile' });
 assert.deepEqual(teclaRueda('Enter', null), {});
 assert.deepEqual(teclaRueda('0', 2), { elige: null });
 assert.deepEqual(teclaRueda('ArrowRight', null), { marca: 0 });
 assert.deepEqual(teclaRueda('ArrowRight', 7), { marca: 0 });
 assert.deepEqual(teclaRueda('ArrowLeft', 0), { marca: 7 });
 assert.deepEqual(teclaRueda('ArrowLeft', null), { marca: 7 });
 for (const k of ['w', 'a', 's', 'd', 'e', 'f', 'q', 'Shift', 'm', 'l']) assert.deepEqual(teclaRueda(k, 1), {}, k);
});
