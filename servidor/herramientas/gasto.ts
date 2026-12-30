// Lo que gasta una hora de juego del cupo de Cloudflare: mensajes que llegan al servidor y filas que escribe. El servidor es el de
// verdad, sobre un SQLite en memoria y con el reloj simulado: no gasta nada. Uso: npm run gasto
import { DatabaseSync } from 'node:sqlite';
import { idMarca, type MarcaTrazo } from '../../source/src/comun/marcas.ts';
import { type DelServidor, VERSION } from '../../source/src/comun/protocolo.ts';
import type { Tramo } from '../../source/src/comun/recorrido.ts';
import { indiceDe } from '../../source/src/comun/sitio.ts';
import { caja4, edificio } from '../../source/src/test/zonaPrueba.ts';
import { Barrio, type Conexion, type Ficha } from '../src/barrio.ts';

const ZONA = indiceDe({ edificios: [edificio('a', caja4(10, 10, 110, 110))], pegables: [] });
const HORA = 3_600_000, CADA_TRAZO = 5000, CUADROS = Object.fromEntries([0, -1, 1].flatMap(a => [0, -1, 1].map(b => [`${a},${b}`, 0])));

class Reloj {
 ms = Date.UTC(2026, 11, 30, 10);
 private tareas = new Map<number, { cuando: number; f: () => unknown }>();
 private ultima = 0;
 poner(f: () => unknown, ms: number) { this.tareas.set(++this.ultima, { cuando: this.ms + ms, f }); return this.ultima; }
 quitar(id: unknown) { this.tareas.delete(id as number); }
 async hasta(fin: number) {
  for (;;) {
   let id = 0, t: { cuando: number; f: () => unknown } | null = null;
   for (const [i, x] of this.tareas) if (x.cuando <= fin && (!t || x.cuando < t.cuando)) { id = i; t = x; }
   if (!t) break;
   this.tareas.delete(id);
   this.ms = t.cuando;
   await t.f();
  }
  this.ms = fin;
 }
}

class Mundo {
 reloj = new Reloj();
 db = new DatabaseSync(':memory:');
 dentro: Jugador[] = [];
 mensajes = 0;
 barrio: Barrio;
 constructor() {
  const sql = {
   exec: (s: string, ...v: (string | number | Uint8Array | null)[]) => this.db.prepare(s).all(...v) as Record<string, unknown>[],
   filas: () => ({ leidas: 0, escritas: this.filas() }),
   transaccion: <T>(f: () => T): T => { this.db.exec('BEGIN'); const r = f(); this.db.exec('COMMIT'); return r; },
  };
  this.barrio = new Barrio(sql, ZONA, { clave: null, ahora: () => this.reloj.ms, conexiones: () => this.dentro, reloj: { poner: (f, ms) => this.reloj.poner(f, ms), quitar: id => this.reloj.quitar(id) } });
 }
 filas() { return Number((this.db.prepare('SELECT total_changes() AS t').get() as { t: number }).t); }
}

class Jugador implements Conexion {
 ficha: Ficha = { autor: null, cuadros: [], ip: '', presente: null };
 cada = 0;
 sinCupo = false;
 private m: Mundo;
 constructor(m: Mundo) { this.m = m; }
 guardarFicha() {}
 cerrar() { throw new Error('se le ha echado'); }
 enviar(m: DelServidor) { if (m.t === 'ritmo') this.cada = m.cada; if (m.t === 'cupo') this.sinCupo = true; if (m.t === 'no') throw new Error(m.motivo); }
 manda(m: object) { this.m.mensajes++; return this.m.barrio.recibir(this, JSON.stringify(m)); }
 async entra() {
  this.m.dentro.push(this);
  await this.manda({ t: 'hola', version: VERSION, secreto: idMarca('p').slice(1), clave: '' });
  await this.manda({ t: 'ver', cuadros: CUADROS });
  return this;
 }
}

/** Un trazo cada 5 s, a piezas de 40. Con el cupo agotado sigue otro: aquí se mide lo que cuesta, no el tope. */
async function pintar(m: Mundo, i: number) {
 let yo = await new Jugador(m).entra(), n = 0, pieza = idMarca('g');
 const uno = async () => {
  m.reloj.poner(uno, CADA_TRAZO);
  if (n++ % 40 === 0) pieza = idMarca('g');
  const marca: MarcaTrazo = { tipo: 'trazo', id: idMarca('t'), pieza, edificio: 'a', tramo: 0, s: 5 + i * 5, y: 1.45, ancho: 3, alto: 1.9, color: '#ff00aa', grosor: 40, puntos: Array.from({ length: 40 }, (_, k) => k * 20 - 400) };
  await yo.manda({ t: 'marca', marca });
  if (!yo.sinCupo) return;
  yo = await new Jugador(m).entra();
  await yo.manda({ t: 'marca', marca });
 };
 m.reloj.poner(uno, 1000 + i * 700);
}

/** Sin parar, a `x` metros del origen y al ritmo que se le diga. */
async function andar(m: Mundo, x: number, huye = false) {
 const yo = await new Jugador(m).entra();
 const uno = async () => {
  m.reloj.poner(uno, (yo.cada || 1) * 1000);
  if (!yo.cada) return;
  const t = m.reloj.ms, tramo = [t, x * 100, 0, 0, 0, 0] as unknown as Tramo;
  await yo.manda({ t: 'ruta', tramo, cada: yo.cada, ...(huye && { policia: { f: 1, s: 0, p: [[1, tramo]], v: [] } }) });
 };
 m.reloj.poner(uno, 100);
}

const CASOS: [string, number, (m: Mundo) => Promise<void>][] = [
 ['pintar solo', 1, m => pintar(m, 0)],
 ['pintar cinco en el mismo cuadro', 5, async m => { for (let i = 0; i < 5; i++) await pintar(m, i); }],
 ...[30, 100, 400].map((d): [string, number, (m: Mundo) => Promise<void>] => [`andar dos, a ${d} m`, 2, async m => { await andar(m, 0); await andar(m, d); }]),
 ['huir con otro al lado (los dos)', 1, async m => { await andar(m, 0, true); await andar(m, 20); }],
];
console.log('En una hora | mensajes por persona | filas escritas en total');
for (const [nombre, cuantos, f] of CASOS) {
 const m = new Mundo();
 await f(m);
 const filas = m.filas(), mensajes = m.mensajes;
 await m.reloj.hasta(m.reloj.ms + HORA);
 console.log(`${nombre} | ${Math.round((m.mensajes - mensajes) / cuantos)} | ${m.filas() - filas}`);
}
