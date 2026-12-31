// El ratón en el ordenador: la cámara lo sigue sin tirones, y no da saltos al topar con una pared.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acercar, alcance, camaraDetras, DETRAS, ladoLibre, RADIO_CAMARA } from '../calle/camara.ts';
import type { Escena } from '../calle/escena.ts';
import { alrededor, alturaSuelo, crearMundo, puntoDeAcera } from '../calle/mundo.ts';
import { GIRO_MAX, Mirada } from '../calle/mirada.ts';
import { zonaReal } from './zonaReal.ts';

const GRADO = Math.PI / 180, DT = 1 / 60;
const doc = Object.assign(new EventTarget(), { pointerLockElement: null as unknown, exitPointerLock() {} });
Object.assign(globalThis, { document: doc });
for (const k of ['addEventListener', 'removeEventListener'] as const) (globalThis as Record<string, unknown>)[k] ??= () => {};
const { Controles } = await import('../calle/controles.ts');

test('Mirada: gira todo lo pedido, repartido en varios fotogramas', () => {
 const m = new Mirada();
 m.pedir(10 * GRADO, 0);
 let total = 0, mayor = 0, n = 0;
 while (m.activa && n++ < 60) { const [r] = m.avanzar(DT); total += r; mayor = Math.max(mayor, r); }
 assert.ok(Math.abs(total - 10 * GRADO) < 1e-9);
 assert.ok(mayor < 4 * GRADO && n > 5 && n < 30, `${mayor / GRADO}° ${n}`);
});
test('Mirada: por mucho que se mueva el ratón, no pasa de la velocidad máxima ni sigue girando al parar', () => {
 const m = new Mirada();
 for (let k = 0; k < 30; k++) { m.pedir(60 * GRADO, 60 * GRADO); assert.ok(Math.hypot(...m.avanzar(DT)) <= GIRO_MAX * DT + 1e-9); }
 let t = 0;
 while (m.activa) { m.avanzar(DT); t += DT; }
 assert.ok(t < 0.5, `${t}`);
});

function montar() {
 const escena = { modo: 'calle', volando: false, pegando: false, alPaso: null as ((dt: number) => boolean) | null,
  calleActual: { p: [0, 0], rumbo: 0, cabeceo: 0 }, dejarDeMirar() {}, despertar() {}, avanzarCalle: () => false };
 const lienzo = Object.assign(new EventTarget(), { setPointerCapture() {} });
 const c = new Controles(escena as unknown as Escena, lienzo as unknown as HTMLCanvasElement);
 const evento = (tipo: string, x: number, mas: object = {}) => lienzo.dispatchEvent(Object.assign(new Event(tipo), { clientX: x, clientY: 0, movementX: 0, movementY: 0, pointerId: 1, pointerType: 'mouse', button: 0, ...mas }));
 const pasos = (n: number) => { for (let k = 0; k < n; k++) escena.alPaso!(DT); };
 const capturar = (si: boolean) => { doc.pointerLockElement = si ? lienzo : null; doc.dispatchEvent(new Event('pointerlockchange')); };
 return { c, escena, evento, pasos, capturar };
}
test('capturado y arrastrando, el ratón gira hacia el mismo lado: a la derecha, a la derecha', () => {
 const a = montar();
 a.capturar(true); a.evento('pointermove', 0, { movementX: 50 }); a.pasos(60); a.capturar(false);
 const b = montar();
 b.evento('pointerdown', 0); b.evento('pointermove', 50); b.pasos(60);
 assert.ok(a.escena.calleActual.rumbo < 0 && b.escena.calleActual.rumbo < 0, `${a.escena.calleActual.rumbo} ${b.escena.calleActual.rumbo}`);
});
test('un pico falso del ratón capturado no da un bandazo', () => {
 const a = montar();
 a.capturar(true); a.evento('pointermove', 0, { movementX: 1500 }); a.pasos(60); a.capturar(false);
 assert.ok(Math.abs(a.escena.calleActual.rumbo) < 16 * GRADO, `${a.escena.calleActual.rumbo / GRADO}°`);
});
test('con el dedo, la vista va al momento hacia donde va el dedo, como con el ratón: a la derecha y abajo', () => {
 const a = montar();
 a.evento('pointerdown', 0, { pointerType: 'touch' }); a.evento('pointermove', 50, { pointerType: 'touch', clientY: 20 });
 assert.ok(Math.abs(a.escena.calleActual.rumbo + 12.5 * GRADO) < 1e-9, `${a.escena.calleActual.rumbo / GRADO}°`);
 assert.ok(Math.abs(a.escena.calleActual.cabeceo + 5 * GRADO) < 1e-9, `${a.escena.calleActual.cabeceo / GRADO}°`);
});

test('girando en la zona real, la cámara no salta al topar con una pared ni la atraviesa', () => {
 const z = zonaReal(), entero = crearMundo(z), saltos: number[] = [];
 for (let k = 0; saltos.length < 60; k++) {
  const c = z.cruces[k % z.cruces.length].p, a = k * 2.4, p = puntoDeAcera(entero, [c[0] + Math.cos(a) * (k % 60), c[1] + Math.sin(a) * (k % 60)]);
  if (!p) continue;
  const m = alrededor(entero, p, RADIO_CAMARA);
  const pies: [number, number, number] = [p[0], alturaSuelo(entero, p), p[1]];
  let lado = ladoLibre(m, pies, 0, 0, DETRAS), d = alcance(m, pies, 0, 0, { ...DETRAS, lado }).comoda, mayor = 0;
  for (let f = 1; f <= 240; f++) {
   const r = f * 90 * GRADO * DT;
   lado += (ladoLibre(m, pies, r, 0, DETRAS) - lado) * (1 - Math.exp(-DT / 0.15));
   const e = { ...DETRAS, lado }, x = acercar(d, alcance(m, pies, r, 0, e), DT);
   assert.ok(x <= camaraDetras(m, pies, r, 0, e).distancia + 1e-9);
   if (f % 40 === 0) assert.deepEqual(alcance(m, pies, r, 0, e), alcance(entero, pies, r, 0, e), 'solo con lo de alrededor sale lo mismo');
   mayor = Math.max(mayor, d - x); d = x;
  }
  saltos.push(mayor);
 }
 saltos.sort((a, b) => a - b);
 console.log(`salto mayor por fotograma: p50 ${saltos[30].toFixed(2)}, p90 ${saltos[54].toFixed(2)}, máx ${saltos[59].toFixed(2)} m`);
 assert.ok(saltos[54] < 0.35 && saltos[59] < 0.8);
});
test('a los 2 s sin tocar nada la cámara se centra una vez; tocar algo reinicia la cuenta y corta el giro', () => {
 const { c, escena, evento, pasos } = montar(), n = { centra: 0, corta: 0 };
 const e = Object.assign(escena, { enReposo: true, centrarCamara() { n.centra++; }, dejarDeCentrar() { n.corta++; } });
 const seg = (s: number) => pasos(Math.round(s / DT));
 seg(1.9); assert.equal(n.centra, 0);
 evento('pointerdown', 0); evento('pointermove', 50); evento('pointerup', 50);
 seg(1.8); assert.equal(n.centra, 0);
 seg(1); assert.equal(n.centra, 1);
 seg(10); assert.equal(n.centra, 1);
 c.joystick(0, 1); seg(3); assert.deepEqual(n, { centra: 1, corta: 1 });
 c.joystick(0, 0); seg(2.1); assert.equal(n.centra, 2);
 c.joystick(0, 1); seg(0.1); c.joystick(0, 0); c.modoPegar = true; seg(5); assert.equal(n.centra, 2);
 c.modoPegar = false; e.enReposo = false; seg(5); assert.equal(n.centra, 2);
});
