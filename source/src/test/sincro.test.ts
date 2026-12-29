// El cuaderno y las piezas a medias entre dos aparatos con la misma cuenta, con una base de mentira que hace lo que la migración 0002.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cambiarHoja, type Cuaderno, CUADERNO_NUEVO, type Hoja } from '../calle/cuaderno.ts';
import { alPintar, cerrar, conPendiente, type Pendiente, type Pendientes, SIN_PENDIENTES } from '../calle/pendientes.ts';
import type { Trazo } from '../calle/graffiti.ts';
import { BocetosDeCuenta } from '../cuenta/bocetos.ts';
import { Sincro } from '../cuenta/sincro.ts';

const T: Trazo = { color: '#f96358', grosor: 50, puntos: [-900, -500, 900, -500, 900, 500, -900, 500] };
const EN = (n: string) => `-1,2:g${n.padEnd(22, '0')}`;
const P = (n: string, pintada: number): Pendiente => ({ id: EN(n), boceto: [T], valor: 0.3, queda: 600, p: [1, 2], calle: '', pintada, mios: [], capas: [] });

/** La base: responde a las mismas direcciones que la de verdad. */
class Base {
 caida = false; hojas: Hoja[] = []; filas = new Map<string, { datos: string | null; pintada: number }>(); pedidas: string[] = [];
 entorno = { url: 'https://x/', clave: 'publica', token: async () => 'tok', traer: async (url: string, init: { body?: string }) => {
  const f = url.split('/rest/v1/')[1].split('?')[0].replace('rpc/', ''), b = JSON.parse(init.body ?? 'null');
  this.pedidas.push(f);
  if (this.caida) throw new Error('sin red');
  return { ok: true, status: 200, json: async () => this.responde(f, b) };
 } };
 private responde(f: string, b: any): unknown {
  if (f === 'intentos') return [...this.filas].map(([id, x]) => ({ id, datos: x.datos, cerrada: x.datos === null ? '2026-12-29' : null }));
  if (f === 'cuaderno_guardar') { b.nuevas.forEach((h: Hoja, k: number) => { if (!this.hojas[k] || h.cambiada > this.hojas[k].cambiada) this.hojas[k] = h; }); return structuredClone(this.hojas); }
  const hay = this.filas.get(b.cual);
  if (f === 'intento_cerrar') { if (hay && hay.datos === null) return false; this.filas.set(b.cual, { datos: null, pintada: 0 }); return true; }
  if (hay && hay.datos === null) return 'cerrada';
  if (!hay || hay.pintada <= b.cuando) this.filas.set(b.cual, { datos: b.que, pintada: b.cuando });
  return 'abierta';
 }
}
class RelojFalso {
 ms = 0; private n = 0; private t = new Map<number, { a: number; f: () => void }>();
 ahora() { return this.ms; }
 poner(f: () => void, ms: number) { this.t.set(++this.n, { a: this.ms + ms, f }); return this.n; }
 quitar(id: unknown) { this.t.delete(id as number); }
 async avanza(ms: number) { this.ms += ms; for (const [id, x] of [...this.t]) if (x.a <= this.ms) { this.t.delete(id); x.f(); } await asentar(); }
}
const asentar = async () => { for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r)); };

function aparato(base: Base, cuenta = 'ana') {
 const a = {
  cuaderno: CUADERNO_NUEVO as Cuaderno, pendientes: SIN_PENDIENTES as Pendientes, reloj: new RelojFalso(), s: null as unknown as Sincro,
  cambia(f: (x: Pendientes) => Pendientes) { const antes = a.pendientes; a.pendientes = f(antes); a.s.alCambiar(antes, a.pendientes); },
  dibuja(n: number, trazos: Trazo[], cuando: number) { a.cuaderno = cambiarHoja(null, '', a.cuaderno, n, trazos, cuando).datos; a.s.alDibujar(); },
 };
 a.s = new Sincro(cuenta, new BocetosDeCuenta(base.entorno), { cuaderno: () => a.cuaderno, ponerCuaderno: c => { a.cuaderno = c; }, pendientes: () => a.pendientes, juntar: f => { a.pendientes = f(a.pendientes); } }, a.reloj);
 return a;
}

test('sincro: lo dibujado en un aparato sale en el otro, y de cada hoja queda lo último', async () => {
 const base = new Base(), movil = aparato(base), casa = aparato(base);
 movil.dibuja(1, [T], 10); movil.dibuja(2, [T], 11);
 await movil.reloj.avanza(5000);
 assert.equal(base.pedidas.length, 1, 'dos cambios seguidos, una subida');
 casa.dibuja(2, [T, T], 20);
 await casa.s.llevarCuaderno(); await movil.s.llevarCuaderno();
 for (const c of [movil.cuaderno, casa.cuaderno]) assert.deepEqual([c.hojas.map(h => h.trazos.length), c.cuenta], [[0, 1, 2, 0], 'ana']);
});
test('sincro: sin red se sigue jugando, y sube después', async () => {
 const base = new Base(), a = aparato(base);
 a.s.encender(true); await asentar();
 base.caida = true;
 a.dibuja(1, [T], 10); a.cambia(x => conPendiente(x, P('a', 5))); a.cambia(x => conPendiente(x, P('b', 5)));
 await a.reloj.avanza(5000);
 a.cambia(x => cerrar(x, EN('b'))); await asentar();
 assert.deepEqual([base.hojas.length, base.filas.size, a.pendientes.lista.length], [0, 0, 1]);
 base.caida = false;
 await a.reloj.avanza(61_000); await a.reloj.avanza(5000);
 assert.equal(base.hojas[1].trazos.length, 1); assert.ok(base.filas.get(EN('a'))?.datos);
});
test('sincro: terminada en el móvil, no reaparece en casa ni cuenta dos veces', async () => {
 const base = new Base(), movil = aparato(base), casa = aparato(base);
 movil.s.encender(true); casa.s.encender(true); await asentar();
 movil.cambia(x => conPendiente(x, P('a', 5))); await movil.reloj.avanza(5000);
 await casa.s.traerPendientes();
 assert.deepEqual(casa.pendientes.lista.map(p => p.id), [EN('a')]);
 movil.cambia(x => cerrar(x, EN('a')));
 assert.equal(await movil.s.cerrar(EN('a')), true, 'la misma llamada, no otra');
 // En casa, que aún no lo sabe, también se pinta y se termina.
 casa.cambia(x => alPintar(x, EN('a'), 0.7, { cuando: 9, trazos: ['t1'], pieza: EN('a') }));
 await casa.reloj.avanza(5000);
 assert.deepEqual([casa.pendientes.lista, casa.pendientes.cerradas], [[], [EN('a')]]);
 assert.equal(await casa.s.cerrar(EN('a')), false);
 assert.equal(base.filas.get(EN('a'))!.datos, null);
});
test('sincro: una cerrada sin red se cierra allí al volver', async () => {
 const base = new Base(), a = aparato(base);
 a.s.encender(true); await asentar();
 a.cambia(x => conPendiente(x, P('a', 5))); await a.reloj.avanza(5000);
 base.caida = true; a.cambia(x => cerrar(x, EN('a')));
 assert.equal(await a.s.cerrar(EN('a')), null);
 base.caida = false; a.s.deNuevo(); await asentar();
 assert.equal(base.filas.get(EN('a'))!.datos, null); assert.deepEqual(a.pendientes.lista, []);
});
test('sincro: de dos aparatos, vale lo que se pintó más tarde', async () => {
 const base = new Base(), movil = aparato(base), casa = aparato(base);
 movil.s.encender(true); casa.s.encender(true); await asentar();
 movil.cambia(x => conPendiente(x, P('a', 5))); await movil.reloj.avanza(5000);
 await casa.s.traerPendientes();
 casa.cambia(x => alPintar(x, EN('a'), 0.6, { cuando: 50, trazos: ['t9'], pieza: EN('a') })); await casa.reloj.avanza(5000);
 assert.equal(await movil.s.traerPendientes(), true);
 assert.deepEqual([movil.pendientes.lista[0].valor, movil.pendientes.lista[0].mios], [0.6, ['t9']]);
});
test('sincro: al salir de la cuenta, lo que venga de camino no toca nada; y en local no se suben pendientes', async () => {
 const base = new Base(), a = aparato(base);
 base.hojas = [{ trazos: [], cambiada: 0 }, { trazos: [T], cambiada: 9 }, { trazos: [], cambiada: 0 }, { trazos: [], cambiada: 0 }];
 const va = a.s.llevarCuaderno(); a.s.soltar();
 assert.equal(await va, false); assert.equal(a.cuaderno, CUADERNO_NUEVO);
 const b = aparato(base); b.cambia(x => conPendiente(x, P('a', 5))); await b.reloj.avanza(5000);
 assert.equal(base.filas.size, 0);
});
