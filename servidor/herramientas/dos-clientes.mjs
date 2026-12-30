// Dos navegadores de mentira contra el servidor de verdad: lo que pega y quita uno le llega al otro.
//  node herramientas/dos-clientes.mjs ws://localhost:8787/malasana --clave local [--dormir]
// Sale con 0 si todo va bien y con 1 si no. Con --dormir espera 15 s antes de pegar, para que el objeto se duerma.
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as espera } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const { values: { clave, dormir, origen }, positionals: [url = 'ws://localhost:8787/malasana'] } = parseArgs({
 allowPositionals: true,
 options: { clave: { type: 'string', default: '' }, dormir: { type: 'boolean', default: false }, origen: { type: 'string', default: 'http://localhost' } },
});
const PLAZO = 5000, DORMIDO = 15_000, DEPRISA = 1000;

const azar = () => randomBytes(16).toString('base64url');

class Cliente {
 constructor(nombre, secreto = azar()) { this.nombre = nombre; this.secreto = secreto; this.recibidos = []; this.avisar = () => {}; }

 async entra(cuadro, n = 0) {
  // un navegador manda su Origin; Node, solo si se le dice
  this.ws = new WebSocket(url, { headers: { Origin: origen } });
  this.ws.onmessage = e => { this.recibidos.push(JSON.parse(e.data)); this.avisar(); };
  await new Promise((bien, mal) => {
   this.ws.onopen = bien;
   this.ws.onerror = () => mal(new Error(`${this.nombre} no ha podido conectar`));
  });
  this.ws.onclose = () => { this.cerrado = true; this.avisar(); };
  this.manda({ t: 'hola', version: 4, secreto: this.secreto, clave });
  await this.llega('hola');
  this.manda({ t: 'ver', cuadros: { [cuadro]: n } });
  return this.llega('cuadro');
 }
 manda(m) { this.ws.send(JSON.stringify(m)); }

 /** El primero de ese tipo que cumpla, que se saca de la lista. */
 async llega(tipo, vale = () => true) {
  const fin = Date.now() + PLAZO;
  for (;;) {
   const i = this.recibidos.findIndex(m => m.t === tipo && vale(m));
   if (i >= 0) return this.recibidos.splice(i, 1)[0];
   const resto = fin - Date.now();
   if (this.cerrado || resto <= 0) throw new Error(`${this.nombre} no ha recibido «${tipo}»; tiene ${JSON.stringify(this.recibidos).slice(0, 300)}`);
   await Promise.race([new Promise(r => { this.avisar = r; }), espera(resto, undefined, { ref: false })]);
  }
 }
 async pide(m, id) {
  this.manda(m);
  return this.llega('hecho', x => x.id === id);
 }
 async sale() {
  const cerrado = new Promise(r => { this.ws.onclose = r; });
  this.ws.close();
  await cerrado;
 }
}

/** El centro de la primera pared larga de la zona, y en qué cuadro cae. */
async function pared() {
 const zona = JSON.parse(await readFile(new URL('../../assets/zonas/malasana.json', import.meta.url), 'utf8'));
 const [, x, z, dx, dz] = zona.edificios[0].map(v => v / 10), largo = Math.hypot(dx, dz);
 assert.ok(largo > 1, 'la primera pared de la zona es demasiado corta para esta prueba');
 return { edificio: zona.idsEdificios[1][0], s: largo / 2, cuadro: [x + dx / 2, z + dz / 2].map(v => Math.floor(v / 200)).join() };
}

/** Un PNG de 256 px de lado, distinto cada vez: solo la cabecera, que es lo que mira el servidor. */
function firmaNueva() {
 const b = Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d494844520000010000000100', 'hex'), randomBytes(500)]);
 return { id: 'f' + createHash('sha256').update(b).digest('base64url'), imagen: b.toString('base64') };
}

async function prueba() {
 const { edificio, s, cuadro } = await pared();
 const a = new Cliente('A'), b = new Cliente('B');
 await a.entra(cuadro);
 await b.entra(cuadro);
 await a.llega('gente', m => m.cuantos >= 2);

 const firma = firmaNueva(), poster = { tipo: 'poster', id: 'p' + azar(), firma: firma.id, edificio, tramo: 0, s, y: 1.5, giro: 0, tam: 'p' };
 if (dormir) await espera(DORMIDO);
 await a.pide({ t: 'firma', ...firma }, firma.id);

 let desde = performance.now();
 const [pegado, visto] = await Promise.all([a.pide({ t: 'marca', marca: poster }, poster.id), b.llega('novedad', m => m.novedad.marca?.id === poster.id)]);
 const alPegar = performance.now() - desde;
 assert.equal(pegado.cuadro, cuadro);
 assert.deepEqual(visto.novedad, { n: visto.novedad.n, marca: poster }, 'B recibe la marca tal cual, sin autor');
 assert.ok(alPegar < DEPRISA, `pegar ha tardado ${Math.round(alPegar)} ms`);
 b.manda({ t: 'firmas', ids: [firma.id] });
 assert.equal((await b.llega('firma')).imagen, firma.imagen);

 desde = performance.now();
 const quitar = { t: 'quitar', id: 'q' + azar(), de: poster.id, cuadro };
 const [, quitado] = await Promise.all([a.pide(quitar, quitar.id), b.llega('novedad', m => m.novedad.quita)]);
 const alQuitar = performance.now() - desde;
 assert.deepEqual(quitado.novedad.quita, [poster.id]);
 assert.ok(alQuitar < DEPRISA, `quitar ha tardado ${Math.round(alQuitar)} ms`);

 await b.sale();
 const { n } = quitado.novedad, otraVez = new Cliente('B', b.secreto);
 const vuelta = await otraVez.entra(cuadro, n);
 assert.deepEqual(vuelta, { t: 'cuadro', cuadro, n, completo: null, novedades: [] }, 'volver sin novedades no trae nada');
 await otraVez.sale();
 await a.sale();
 console.log(`todo bien (pegar, ${Math.round(alPegar)} ms; quitar, ${Math.round(alQuitar)} ms)`);
}

prueba().then(() => process.exit(0), e => { console.error(e.message); process.exit(1); });
