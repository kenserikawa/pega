// Un policía que cambia de manos: el que lo cede, el que lo recibe y cómo se va al acabar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Punto } from '../../datos/lib/tipos.ts';
import { AJUSTES } from '../calle/ajustes.ts';
import { crearJugador, type Jugador } from '../calle/fisica.ts';
import { crearMundo } from '../calle/mundo.ts';
import { Patrulla, type Suceso } from '../calle/patrulla.ts';
import { crearRed, rutaHasta } from '../calle/red.ts';
import { zonaReal } from './zonaReal.ts';

const Z = zonaReal(), M = crearMundo(Z), RED = crearRed(Z), DT = 1 / 60;
const PARED: Punto = [81.7, 225.3], OCULTO: Punto = [110, 262], LEJOS: Punto = [-251.8, -326.5];
const nueva = () => new Patrulla(M, p => rutaHasta(RED, M, p), () => 0);
const lejos = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const MAS = { creando: false, caido: false, bici: false };
function correr(x: Patrulla, s: number, p: Punto, mas: Partial<typeof MAS> = {}, parar?: () => boolean) {
 const nombres: Suceso[] = [];
 let t = 0;
 for (; t < s && !parar?.(); t += DT) nombres.push(...x.avanzar(DT, { p, v: [0, 0], ...MAS, ...mas }));
 return { nombres, t };
}
/** Con los dos ya en la calle, y sin que puedan detener. */
function perseguida(mas = {}): Patrulla {
 const x = nueva();
 correr(x, 40, PARED, { creando: true, caido: true, ...mas }, () => x.estado.fase === 'persecucion');
 assert.equal(x.estado.agentes.length, 2);
 return x;
}
/** Un policía a la vista de PARED, a unos 13 m. */
const POLI = (() => { const x = perseguida(); return x.estado.coche!.p; })();
const poli = (p = POLI): Jugador => crearJugador(M, p, 0);
function prestada(): Patrulla { const x = nueva(); assert.equal(x.prestar(poli(), 77, PARED), true); return x; }

test('se cede uno de los dos, y con el otro sigue la persecución', () => {
 const x = perseguida(), [a, b] = x.estado.agentes.map(q => q.poli!);
 const dado = x.ceder(a)!;
 assert.equal(dado.poli, a);
 assert.deepEqual([x.estado.agentes.map(q => q.poli), x.estado.fase], [[b], 'persecucion']);
 assert.deepEqual(x.estado.polis, [a, b], 'cada uno sigue en su sitio');
 assert.equal(x.ceder(b), null, 'el último no se da');
 assert.equal(x.ceder(a), null);
 assert.deepEqual(correr(x, 30, PARED).nombres, ['atrapado', 'pillado']);
});

test('no se da si no está para correr', () => {
 const sin = (x: Patrulla, k = 0) => { const n = x.estado.agentes.length; assert.equal(x.ceder(x.estado.agentes[k].poli!), null); assert.equal(x.estado.agentes.length, n); };
 const x = perseguida();
 assert.equal(x.ceder(12345), null);
 x.aturdir(0, 10); sin(x);
 const y = perseguida();
 assert.ok(y.tumbar(1, [3, 0])); sin(y, 1);
 sin(perseguida({ bici: true }));
 const z = perseguida();
 correr(z, 10, PARED, {}, () => z.estado.fase === 'detenido'); sin(z);
 const s = nueva();
 s.secreta(poli(), PARED); sin(s);
});

test('no se da si ya va una lata hacia él: le da, y no se pierde', () => {
 const x = perseguida(), [a, b] = x.estado.agentes.map(q => q.poli!);
 assert.equal(x.ceder(a, [null, a]), null);
 assert.equal(x.aturdirA(a, 10), true);
 assert.equal(x.ceder(b, [null, a])?.poli, b, 'el otro, sí');
});

test('el prestado tarda un instante en arrancar, llega y detiene; de uniforme y sin coche', () => {
 const x = prestada(), e = x.estado, de = e.agentes[0].p;
 assert.deepEqual([e.fase, e.secreta, e.coche, e.motos, e.polis, e.agentes[0].poli], ['persecucion', false, null, null, [77], 77]);
 assert.equal(x.libreDelTodo, false);
 correr(x, 0.75, PARED);
 assert.ok(lejos(x.estado.agentes[0].p, de) < 0.05);
 const r = correr(x, 15, PARED, {}, () => !!x.estado.vigilada);
 assert.deepEqual(r.nombres, ['atrapado', 'pillado']);
 assert.ok(x.vetado(PARED));
});

test('al darle esquinazo vuelve al coche del otro y se quita', () => {
 const x = prestada();
 const casa: Punto = [POLI[0], POLI[1]];
 x.casa = casa;
 correr(x, 1.5, PARED, { caido: true });
 assert.deepEqual(correr(x, 40, LEJOS, {}, () => x.estado.fase === 'calma').nombres, ['escapas']);
 assert.equal(x.estado.agentes.length, 1);
 let ultimo = x.estado.agentes[0].p;
 const { t } = correr(x, 70, LEJOS, {}, () => { ultimo = x.estado.agentes[0]?.p ?? ultimo; return x.libreDelTodo; });
 assert.ok(x.libreDelTodo && t < 60, `${t} s`);
 assert.ok(lejos(ultimo, casa) < 1.5, `a ${lejos(ultimo, casa)} m`);
 assert.deepEqual([x.estado.agentes, x.estado.polis], [[], []]);
});

test('sin coche, o con uno al que no se llega, se aleja y se quita', () => {
 for (const casa of [null, LEJOS] as const) {
  const x = prestada();
  x.casa = casa && [casa[0], casa[1]];
  correr(x, 10, PARED, {}, () => x.estado.fase === 'calma');
  assert.equal(x.estado.fase, 'calma');
  const de = x.estado.agentes[0].p;
  let ultimo = de;
  const { t } = correr(x, 60, PARED, {}, () => { ultimo = x.estado.agentes[0]?.p ?? ultimo; return x.libreDelTodo; });
  assert.ok(x.libreDelTodo && t <= AJUSTES.cebo.seVa + 0.1, `${t} s`);
  assert.ok(lejos(ultimo, PARED) > 15, `se quita a ${lejos(ultimo, PARED)} m`);
 }
});

test('mientras se va no viene otra patrulla, aunque llamen o se siga pintando; después, sí', () => {
 const x = prestada();
 correr(x, 10, PARED, {}, () => x.estado.fase === 'calma');
 x.llamar(OCULTO);
 const { nombres } = correr(x, 60, OCULTO, { creando: true }, () => x.estado.agentes.length === 0);
 assert.deepEqual(nombres, []);
 assert.deepEqual(correr(x, 60, OCULTO, { creando: true }, () => x.alerta).nombres, ['aviso']);
});

test('mientras se espera a uno ni sale la patrulla ni hay secreta; luego la cuenta sigue', () => {
 const x = nueva();
 correr(x, 14, PARED, { creando: true });
 const { quedan } = x.estado;
 x.esperandoPrestado = true;
 assert.deepEqual(correr(x, 5, PARED, { creando: true }).nombres, []);
 assert.equal(x.secreta(poli(), PARED), false);
 assert.deepEqual([x.estado.fase, x.estado.quedan, x.libreDelTodo], ['calma', quedan, true]);
 x.esperandoPrestado = false;
 assert.deepEqual(correr(x, 1.5, PARED, { creando: true }, () => x.alerta).nombres, ['aviso']);
});

test('no se recibe a nadie con la patrulla encima o yéndose', () => {
 const x = perseguida();
 assert.equal(x.prestar(poli(), 77, PARED), false);
 correr(x, 30, PARED, {}, () => x.estado.fase === 'calma');
 assert.deepEqual([x.libreDelTodo, x.prestar(poli(), 77, PARED)], [false, false]);
});

test('recibirlo ya en el suelo: lo deja en el acto y se va', () => {
 const x = prestada();
 x.abandonar();
 assert.equal(x.estado.fase, 'calma');
 assert.deepEqual(correr(x, 61, PARED, {}, () => x.libreDelTodo).nombres, []);
 assert.ok(x.libreDelTodo);
});

test('si el coche se va cuando ya iba hacia él, se aleja: no se quita delante de nadie', () => {
 for (const luego of [null, LEJOS] as const) {
  const x = prestada();
  x.casa = [POLI[0], POLI[1]];
  correr(x, 10, PARED, {}, () => x.estado.fase === 'calma');
  correr(x, 1, PARED);
  x.casa = luego && [luego[0], luego[1]];
  let ultimo = x.estado.agentes[0].p;
  const { t } = correr(x, 60, PARED, {}, () => { ultimo = x.estado.agentes[0]?.p ?? ultimo; return x.libreDelTodo; });
  assert.ok(x.libreDelTodo && t <= AJUSTES.cebo.seVa + 0.1, `${t} s`);
  assert.ok(lejos(ultimo, PARED) > 15, `se quita a ${lejos(ultimo, PARED)} m`);
 }
});

test('recibirlo ya en el suelo, con el coche del otro a la vista: vuelve a él', () => {
 const x = nueva(), casa: Punto = [POLI[0] + 6, POLI[1]];
 assert.equal(x.prestar(poli(), 77, PARED, casa), true);
 x.abandonar();
 let ultimo = x.estado.agentes[0].p;
 correr(x, 61, PARED, {}, () => { ultimo = x.estado.agentes[0]?.p ?? ultimo; return x.libreDelTodo; });
 assert.ok(x.libreDelTodo);
 assert.ok(lejos(ultimo, casa) < 1.5, `a ${lejos(ultimo, casa)} m`);
});
