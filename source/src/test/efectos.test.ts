import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { AJUSTES } from '../calle/ajustes.ts';
import { type Altavoz, Efectos, fuerzaDe, lejosRotor, lejosSirena, type Muestra, MUESTRAS, sirenaA } from '../calle/efectos.ts';
import { crearJugador } from '../calle/fisica.ts';
import { crearMundo } from '../calle/mundo.ts';
import { RECINTOS, VALLAS } from '../calle/recintosMalasana.ts';
import { pasoRodar, RODADAS } from '../calle/rodar.ts';
import { Sonidos } from '../calle/sonido.ts';
import { zonaReal } from './zonaReal.ts';

const E = AJUSTES.efectos;
function escucha(azar = 0) {
 const oido: [Muestra | 'calla', number][] = [], reloj = { t: 100 }, radios: [string, number][] = [];
 const a: Altavoz & { ulula: number; aspas: number } = { ulula: 0, aspas: 0, rotor: f => { a.aspas = f; }, efecto: (m, f) => void oido.push([m, f]), voz: m => void oido.push([m, 1]), callarVoz: () => void oido.push(['calla', 0]), sirena: f => { a.ulula = f; }, sonar: (s, f) => void radios.push([s, f]) };
 return { oido, radios, reloj, a, fx: new Efectos(() => a, () => azar, () => reloj.t), que: () => oido.map(x => x[0]) };
}

test('están todos los ficheros, y cada uno con su volumen, sin pasar de 1', () => {
 for (const m of MUESTRAS) {
  assert.ok(existsSync(new URL(`../../../assets/fx/${m}.mp3`, import.meta.url)), m);
  assert.ok(E.volumen[m] > 0 && E.volumen[m] <= 1, m);
 }
});

test('un coche suena más cuanto más fuerte da, con los dos golpes por turnos; al apartarte, un toque y no uno por fotograma', () => {
 const f = [3, 9, 10, 25, 40, 90].map(fuerzaDe);
 assert.ok(f.every((x, k) => !k || x >= f[k - 1]) && f[1] < f[2] && f[4] === 1 && f[5] === 1);
 const x = escucha();
 x.fx.atropello(20); x.fx.atropello(20); x.fx.atropello(20);
 assert.deepEqual(x.que(), ['cuerpo-a', 'cuerpo-b', 'cuerpo-a']);
 x.reloj.t += 5; x.oido.length = 0;
 for (let k = 0; k < 120; k++) { x.reloj.t += 1 / 60; x.fx.roce(6); }
 assert.equal(x.oido.length, 1);
 assert.ok(x.oido[0][1] <= E.roce);
});

test('contra la pared suena según lo que se pierde; frenar no', () => {
 const x = escucha();
 x.fx.pared(0); x.fx.pared(E.choca - 0.1);
 assert.equal(x.oido.length, 0);
 x.fx.pared(4); x.fx.pared(4); // el rebote del mismo golpe no cuenta
 x.reloj.t += 1; x.fx.pared(9);
 assert.deepEqual(x.que(), ['seco', 'seco']);
 assert.ok(x.oido[0][1] < x.oido[1][1]);
});

test('un porrazo por golpe, y un solo «oh, no» por detención', () => {
 const x = escucha();
 for (let vez = 0; vez < 2; vez++) for (let t = 0; t < 3; t += 0.05) x.fx.porrazos(t, [Math.sin(t * 8) > 0 ? 1 : 0]);
 const n = x.que().filter(m => m.startsWith('porra')).length;
 assert.equal(n, 8);
 assert.equal(x.que().filter(m => m === 'ohno').length, 2);
 assert.equal(x.que()[2], 'ohno', 'con el segundo');
});

test('quien llama suena solo a veces, espaciado, y se corta al colgar; en un sitio privado te lo dice', () => {
 const nunca = escucha(0.99);
 nunca.fx.llaman(false);
 assert.deepEqual(nunca.que(), []);
 const x = escucha(0);
 x.fx.llaman(false); x.fx.alTelefono(true); x.fx.alTelefono(false); x.fx.alTelefono(false);
 assert.deepEqual(x.que(), ['llamada', 'calla']);
 x.reloj.t += 30; x.fx.llaman(false);
 assert.equal(x.oido.length, 2, 'aún es pronto');
 x.fx.llaman(true);
 assert.equal(x.que().at(-1), 'privado');
 x.fx.esquinazo(); x.fx.alTelefono(false);
 assert.equal(x.que().at(-1), 'esquinazo-a', 'colgar no corta lo que ya no es de la llamada');
});

test('la sirena va con quien viene sobre ruedas y se calla en cuanto se bajan', () => {
 const coche = { p: [30, 0] as const }, moto = (d: number, sola: boolean) => ({ p: [d, 0] as const, sola }), yo = [0, 0] as const;
 assert.equal(lejosSirena(undefined, yo), null);
 assert.equal(lejosSirena({ fase: 'aviso', coche, motos: null }, yo), 30);
 assert.equal(lejosSirena({ fase: 'persecucion', coche, motos: null }, yo), null, 'el coche está aparcado');
 assert.equal(lejosSirena({ fase: 'persecucion', coche: null, motos: [moto(9, false), moto(4, true)] }, yo), 9);
 assert.equal(lejosSirena({ fase: 'persecucion', coche: null, motos: [moto(9, true)] }, yo), null);
 assert.equal(lejosSirena({ fase: 'calma', coche, motos: null }, yo), null, 'yéndose, sin sirena');
 assert.ok(sirenaA(5) > sirenaA(40) && sirenaA(500) === E.lejos);
 const x = escucha();
 x.fx.sirena(10); assert.ok(x.a.ulula > 0);
 x.fx.sirena(null); assert.equal(x.a.ulula, 0);
});

test('el rotor: más fuerte cuanto más cerca, y nada si no hay helicóptero', () => {
 const x = escucha(), h = (d: number) => ({ helicoptero: { p: [d, 0] as const, y: 30 } });
 assert.equal(lejosRotor(undefined, [0, 0], 0), null);
 assert.equal(lejosRotor({ helicoptero: null }, [0, 0], 0), null);
 assert.equal(lejosRotor(h(40), [0, 0], 0), 50);
 x.fx.rotor(20); const cerca = x.a.aspas;
 x.fx.rotor(150); assert.ok(x.a.aspas > 0 && x.a.aspas < cerca && cerca <= 1);
 x.fx.rotor(null); assert.equal(x.a.aspas, 0);
});

test('el rotor suena con un solo juego de nodos, y al irse, al silenciar, al ocultar o al destruir no queda ninguno', () => {
 let oculta = false;
 const vivos = new Set<object>();
 const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
 const nodo = () => { const n = { connect: (y: unknown) => y, gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), start() { vivos.add(n); }, stop() { vivos.delete(n); } }; return n; };
 const ctx = { state: 'running', sampleRate: 100, currentTime: 0, destination: {}, createGain: nodo, createDynamicsCompressor: nodo, createBiquadFilter: nodo, createOscillator: nodo, createBufferSource: nodo, createBuffer: () => ({ getChannelData: () => new Float32Array(100) }), suspend: async () => {}, resume: async () => {}, close: async () => {} };
 const s = new Sonidos({ crear: () => ctx as unknown as AudioContext, almacen: null, oculta: () => oculta, traer: async () => { throw new Error('404'); } });
 s.rotor(1); assert.equal(vivos.size, 0, 'antes del primer toque, nada');
 s.despertar();
 const suena = () => { for (let k = 0; k < 5; k++) s.rotor(0.5); assert.equal(vivos.size, 2, 'el ruido y su pulso'); };
 suena(); s.rotor(0); assert.equal(vivos.size, 0, 'al irse');
 suena(); oculta = true; s.alVer(); assert.equal(vivos.size, 0, 'pestaña oculta'); s.rotor(1); assert.equal(vivos.size, 0); oculta = false; s.alVer();
 suena(); s.silenciar(true); assert.equal(vivos.size, 0, 'en silencio'); s.rotor(1); assert.equal(vivos.size, 0); s.silenciar(false);
 suena(); s.destruir(); assert.equal(vivos.size, 0, 'al destruir');
});

test('con calor, la sirena se oye desde más lejos; con 0 y 1, como siempre', () => {
 for (const d of [5, 30, 60, 120]) {
  assert.equal(sirenaA(d, 0), sirenaA(d));
  assert.equal(sirenaA(d, 1), sirenaA(d));
  for (const n of [2, 3, 4]) assert.ok(sirenaA(d, n) >= sirenaA(d, n - 1) && sirenaA(d, n) <= 1);
 }
 assert.ok(sirenaA(60, 2) > sirenaA(60) && sirenaA(60, 4) > sirenaA(60, 2));
});

test('la radio de la policía: desde 2, con ellos cerca y de vez en cuando', () => {
 const x = escucha();
 const oye = (d: number | null, calor: number, s: number) => { x.radios.length = 0; for (let k = 0; k < s * 10; k++) { x.reloj.t += 0.1; x.fx.radio(d, calor); } return x.radios.length; };
 assert.deepEqual([oye(10, 0, 60), oye(10, 1, 60), oye(null, 4, 60), oye(300, 4, 60)], [0, 0, 0, 0]);
 const veces = oye(10, 2, 60);
 assert.ok(veces >= 60 / E.radio.cada[1] && veces <= 60 / E.radio.cada[0] + 1, `${veces}`);
 assert.ok(x.radios.every(([s, f]) => s === 'radio' && f > 0 && f <= 1));
 const cerca = x.radios[0][1];
 oye(30, 2, 20);
 assert.ok(x.radios[0][1] < cerca);
});

test('con el silencio puesto o la pestaña oculta, la radio no suena; si no, sí', async () => {
 let nodos = 0;
 const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
 const nodo = () => ({ connect: (y: unknown) => y, gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), start() { nodos++; }, stop() {} });
 const ctx = { state: 'running', sampleRate: 100, currentTime: 0, destination: {}, createGain: nodo, createDynamicsCompressor: nodo, createBiquadFilter: nodo, createOscillator: nodo, createBufferSource: nodo, createBuffer: () => ({ getChannelData: () => new Float32Array(100) }), suspend: async () => {}, resume: async () => {} };
 let oculta = false;
 const s = new Sonidos({ crear: () => ctx as unknown as AudioContext, almacen: null, oculta: () => oculta, traer: async () => { throw new Error('404'); } });
 s.despertar();
 s.sonar('radio', 1); assert.ok(nodos > 0);
 nodos = 0; oculta = true; s.sonar('radio', 1); assert.equal(nodos, 0);
 oculta = false; s.silenciar(true); s.sonar('radio', 1); assert.equal(nodos, 0);
});

test('los ficheros se piden una vez al despertar; el que falla no suena y los demás sí; una voz calla a la otra', async () => {
 const pedidos: string[] = [], sonando: { buffer: unknown; parado: boolean }[] = [];
 const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
 const nodo = () => ({ connect: (x: unknown) => x, gain: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
 const ctx = {
  state: 'running', sampleRate: 100, currentTime: 0, destination: {}, createGain: nodo, createDynamicsCompressor: nodo, createBuffer: () => ({ getChannelData: () => new Float32Array(100) }),
  createBufferSource: () => { const f = { ...nodo(), playbackRate: param(), buffer: null, parado: false, start() { sonando.push(f); }, stop() { f.parado = true; } }; return f; },
  decodeAudioData: async (x: unknown) => x, close: async () => {}, suspend: async () => {}, resume: async () => {},
 };
 const s = new Sonidos({ crear: () => ctx as unknown as AudioContext, almacen: null, oculta: () => false, traer: async m => { pedidos.push(m); if (m === 'seco' && pedidos.length <= MUESTRAS.length) throw new Error('404'); return m as unknown as ArrayBuffer; } });
 s.efecto('porra-a', 1);
 assert.equal(pedidos.length, 0, 'nada antes del primer toque');
 s.despertar(); s.despertar();
 await s.cargadas;
 assert.deepEqual(pedidos, [...MUESTRAS]);
 s.efecto('seco', 1);
 assert.equal(sonando.length, 0);
 assert.equal(pedidos.length, MUESTRAS.length, 'no insiste enseguida');
 ctx.currentTime = 11; s.efecto('seco', 1); s.efecto('seco', 1);
 await new Promise(ok => setTimeout(ok));
 assert.equal(pedidos.length, MUESTRAS.length + 1, 'la vuelve a pedir, una vez');
 s.efecto('seco', 1);
 assert.equal(sonando.length, 1);
 sonando.length = 0;
 s.voz('llamada'); s.voz('esquinazo-a');
 assert.deepEqual(sonando.map(f => [f.buffer, f.parado]), [['llamada', true], ['esquinazo-a', false]]);
 for (let k = 0; k < 5; k++) s.sirena(0.5);
 assert.equal(sonando.length, 3, 'una sola sirena, por muchos fotogramas');
 s.sirena(0);
 assert.ok(sonando[2].parado && !sonando[1].parado);
});

test('en el barrio de verdad: rodar, girar y frenar no suena a choque; darse contra una fachada, sí', () => {
 const Z = zonaReal(), M = crearMundo(Z, VALLAS, RECINTOS), DT = 1 / 60;
 for (const r of [RODADAS.bici, RODADAS.patinete]) {
  const vacio = crearMundo({ ...Z, edificios: [], manzanas: [] } as typeof Z);
  let j = crearJugador(vacio, Z.cruces[0].p, 0), peor = 0;
  for (let k = 0; k < 600; k++) { const g = Math.floor(k / 40) * 2.1, antes = Math.hypot(...j.v); j = pasoRodar(vacio, j, k % 200 > 160 ? [0, 0] : [Math.sin(g), Math.cos(g)], 9.7, r, DT); peor = Math.max(peor, antes - Math.hypot(...j.v) - r.frena * DT); }
  assert.ok(peor < 0.5, `sin nada delante: ${peor}`);
  j = crearJugador(M, Z.cruces[0].p, 0.6); peor = 0;
  for (let k = 0; k < 1200; k++) { const antes = Math.hypot(...j.v); j = pasoRodar(M, j, [Math.sin(0.6), Math.cos(0.6)], 9.7, r, DT); peor = Math.max(peor, antes - Math.hypot(...j.v) - r.frena * DT); }
  assert.ok(peor >= AJUSTES.efectos.choca, `contra lo que haya: ${peor}`);
 }
});
