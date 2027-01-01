// El panel con jugadores y cifras inventados, para verla y hacer capturas sin enseñar a nadie: el servidor es el de verdad, sobre un
// SQLite en memoria, así que expulsar, vetar y quitar funcionan. No toca Cloudflare ni Supabase. En servidor/:
//   node --experimental-strip-types herramientas/panel-demo.ts        → http://localhost:8797 (PUERTO=… para otro)
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { deflateSync } from 'node:zlib';
import { expandirZona } from '../../source/datos/lib/compacto.ts';
import { calleEn } from '../../source/src/calle/minimapa.ts';
import { superficies } from '../../source/src/calle/superficies.ts';
import { cuadroDe } from '../../source/src/comun/cuadros.ts';
import { idFirma, idMarca, type Marca } from '../../source/src/comun/marcas.ts';
import { type DelNavegador, VERSION } from '../../source/src/comun/protocolo.ts';
import { GESTOS, type Gesto } from '../../source/src/comun/recorrido.ts';
import { indiceDe, posicionDe } from '../../source/src/comun/sitio.ts';
import { Barrio, type Conexion, type Ficha, hash } from '../src/barrio.ts';
import { deModeracion, moderacion } from '../src/moderacion.ts';
import { momento } from '../src/actividad.ts';
import { panel } from '../src/panel.ts';
import { deMentira, informe } from '../gastos/datos.ts';

const PUERTO = Number(process.env.PUERTO ?? 8797), RAIZ = new URL('../../', import.meta.url);
const zona = expandirZona(JSON.parse(readFileSync(new URL('assets/zonas/malasana.json', RAIZ), 'utf8'))), indice = indiceDe(zona);
const db = new DatabaseSync(':memory:');
let conexiones: Jugador[] = [], atras = 0;
const ahora = () => Date.now() - atras;
const PERFILES: Record<string, { racha: number; record: number; crew: string }> = {
 tiza_84: { racha: 7, record: 12, crew: 'zero' }, LaMosca: { racha: 0, record: 3, crew: 'asco' }, nocturno: { racha: 2, record: 21, crew: 'dirt' }, kromo_: { racha: 11, record: 11, crew: 'guns' }, Trece13: { racha: 1, record: 5, crew: 'hood' }, rodillo: { racha: 3, record: 16, crew: 'asco' },
};
const barrio = new Barrio({
 exec: (s, ...v) => db.prepare(s).all(...v) as Record<string, unknown>[], filas: () => ({ leidas: 0, escritas: 0 }),
 transaccion: f => { db.exec('BEGIN'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } },
}, indice, {
 clave: null, ahora, conexiones: () => conexiones, calleDe: p => calleEn(zona.calles, p), reloj: { poner: (f, ms) => setTimeout(f, ms), quitar: id => clearTimeout(id as NodeJS.Timeout) },
 cuentas: async t => ({ si: true, autor: 'u:' + t, apodo: t, aspecto: '', crew: PERFILES[t].crew }),
});

class Jugador implements Conexion {
 ficha: Ficha = { autor: null, cuadros: [], ip: '', presente: null, id: Buffer.from(crypto.getRandomValues(new Uint8Array(8))).toString('hex'), desde: ahora() };
 guardarFicha() {}
 enviar() {}
 cerrar() { conexiones = conexiones.filter(c => c !== this); }
 manda(m: DelNavegador) { return barrio.recibir(this, JSON.stringify(m)); }
 async entra(apodo: string, [x, z]: [number, number]) {
  conexiones.push(this);
  await this.manda({ t: 'hola', version: VERSION, secreto: 'x'.repeat(22), clave: '', token: apodo });
  await this.manda({ t: 'ver', cuadros: { [cuadroDe([x, z])]: 0 } });
  return this;
 }
 esta([x, z]: [number, number], gesto: Gesto, huye = false) {
  const tramo = [1000, Math.round(x * 100), 0, Math.round(z * 100), 0, GESTOS.indexOf(gesto)];
  return this.manda({ t: 'ruta', tramo, ...(huye && { policia: { f: 1, s: 0, p: [[1, tramo]], v: [] } }) } as DelNavegador);
 }
}

/** Una pegatina de 96 px: una cara sobre un círculo amarillo. */
function dibujo(): Uint8Array {
 const L = 96, filas = Buffer.alloc(L * (L * 4 + 1));
 for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
  const d = Math.hypot(x - 47.5, y - 47.5), ojo = Math.min(Math.hypot(x - 33, y - 38), Math.hypot(x - 62, y - 38)) < 6, boca = Math.abs(Math.hypot(x - 47.5, y - 50) - 22) < 3 && y > 56;
  filas.set(d > 46 ? [0, 0, 0, 0] : d > 41 || ojo || boca ? [22, 21, 28, 255] : [251, 179, 21, 255], y * (L * 4 + 1) + 1 + x * 4);
 }
 const crc = (b: Buffer) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
 const trozo = (tipo: string, x: Buffer) => { const r = Buffer.alloc(12 + x.length); r.writeUInt32BE(x.length, 0); r.write(tipo, 4, 'latin1'); x.copy(r, 8); r.writeUInt32BE(crc(r.subarray(4, 8 + x.length)), 8 + x.length); return r; };
 const cabeza = Buffer.alloc(13); cabeza.writeUInt32BE(L, 0); cabeza.writeUInt32BE(L, 4); cabeza.set([8, 6], 8);
 return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), trozo('IHDR', cabeza), trozo('IDAT', deflateSync(filas)), trozo('IEND', Buffer.alloc(0))]);
}

/** La primera de la lista que cabe en la zona, a menos de `m` metros de `p`. */
function cabe<T extends Marca>(lista: Iterable<T>, p: [number, number], m: number): T {
 for (const x of lista) { const q = posicionDe(indice, x); if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < m) return x; }
 throw new Error('no hay dónde ponerlo');
}
async function gente() {
 const palma = zona.calles.find(c => c.nombre?.includes('Palma'))!.eje, aqui = palma[Math.floor(palma.length / 2)] as [number, number];
 const cerca = (dx: number, dz: number): [number, number] => [aqui[0] + dx, aqui[1] + dz];
 const llega = async (apodo: string, minutos: number, p: [number, number]) => { atras = minutos * 60_000; const j = await new Jugador().entra(apodo, p); atras = 0; return j; };
 const tiza = await llega('tiza_84', 74, aqui), mosca = await llega('LaMosca', 31, cerca(12, 4)), nocturno = await llega('nocturno', 18, cerca(-9, 6)), kromo = await llega('kromo_', 6, cerca(20, -3));
 await llega('kromo_', 2, cerca(20, -3));
 await llega('Trece13', 0, [aqui[0] + 420, aqui[1] + 420]); // sin nadie cerca
 const bytes = dibujo(), firma = await idFirma(bytes), pieza = idMarca('g');
 atras = 9 * 60_000;
 await tiza.manda({ t: 'firma', id: firma, imagen: Buffer.from(bytes).toString('base64') });
 await tiza.manda({ t: 'marca', marca: cabe([...indice.pegables.values()].flatMap(o => superficies(o).map(s => ({ tipo: 'pegatina' as const, id: idMarca('s'), firma, objeto: o.id, parte: s.parte, cara: s.cara, u: 0, v: 1.5, giro: 0 }))), aqui, 120) });
 atras = 4 * 60_000;
 const sitio = cabe([...indice.edificios.keys()].flatMap(edificio => [0, 1, 2, 3].map(tramo => ({ tipo: 'trazo' as const, id: idMarca('t'), pieza, edificio, tramo, s: 3, y: 1.45, ancho: 3, alto: 1.9, color: '#ff2f92', grosor: 40, puntos: [0, 0, 100, 50] }))), aqui, 120);
 for (let i = 0; i < 14; i++) await tiza.manda({ t: 'marca', marca: { ...sitio, id: idMarca('t'), puntos: [i * 60 - 400, -300, i * 60 - 380, 300] } });
 const feo = idMarca('g'), otro = { ...sitio, pieza: feo, color: '#3ddc84', s: sitio.s + 0.4 };
 for (let i = 0; i < 6; i++) await mosca.manda({ t: 'marca', marca: { ...otro, id: idMarca('t'), puntos: [-400, i * 90 - 250, 0, 250 - i * 90, 400, i * 90 - 250] } });
 atras = 2 * 60_000;
 await nocturno.manda({ t: 'denunciar', id: 'd1', de: feo, cuadro: cuadroDe(posicionDe(indice, sitio)!) });
 atras = 0;
 // dos veces: la posición solo se apunta a quien ya ve a alguien
 for (let i = 0; i < 2; i++) { await tiza.esta(aqui, 'pinta'); await mosca.esta(cerca(12, 4), 'bici'); await nocturno.esta(cerca(-9, 6), 'pie', true); await kromo.esta(cerca(20, -3), 'agachado'); }
}
const calles = [...new Set(zona.calles.map(c => c.nombre).filter(Boolean))].slice(0, 14) as string[];
calles.forEach((c, i) => {
 const dos = ['zero', 'dirt', 'asco', 'guns', 'zero', 'hood', 'dirt'], duena = dos[i % 7], piezas = Array.from({ length: 5 - Math.floor(i / 3) }, (_, k) => ({ crew: k % 3 === 2 ? dos[(i + 1) % 7] : duena, cuadro: 'x', piezas: [] }));
 db.prepare('INSERT INTO calles (calle, datos) VALUES (?, ?)').run(c, JSON.stringify({ duena, piezas }));
});
await gente();

/** Días inventados: más gente los fines de semana y por la noche. DIAS=… para otra cantidad. */
const DIAS = Number(process.env.DIAS ?? 52), NOMBRES = [...Object.keys(PERFILES), ...Array.from({ length: 26 }, (_, i) => `vecino_${i + 1}`)];
const altaDe = (i: number) => (i < 6 ? DIAS + 2 - i : Math.round((DIAS - 1) * (1 - (i - 6) / 26)));
const azar = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
const firmas = await Promise.all(NOMBRES.map(async n => (await hash('u:' + n)).slice(0, 8)));
for (let d = DIAS - 1; d > 0; d--) {
 const cuando = Date.now() - d * 86_400_000, semana = new Date(cuando).getUTCDay(), finde = semana === 0 || semana === 5 || semana === 6;
 const gente = firmas.filter((_, i) => altaDe(i) === d || (altaDe(i) > d && azar(d * 41 + i) < (finde ? 0.5 : 0.26))), n = gente.length;
 const minutos = Array.from({ length: 24 }, (_, h) => Math.round(n * azar(d * 7 + h) * (h > 17 ? 14 : h > 11 ? 5 : h < 2 ? 6 : 0.4)));
 db.prepare('INSERT INTO actividad (dia, datos) VALUES (?, ?)').run(momento(cuando).dia, JSON.stringify({ gente, pico: Math.ceil(n / 2.5), minutos, graffitis: Math.round(n * 2.4 * azar(d)), posters: Math.round(n * azar(d + 9)), pegatinas: Math.round(n * 1.6 * azar(d + 5)), piezas: Math.round(n * 0.5) }));
}
const quien = async (i: number) => hash('u:' + NOMBRES[i]);
barrio.moderar({ accion: 'vetar', autor: await quien(9), horas: 24, motivo: 'insultos en una fachada' });
barrio.moderar({ accion: 'vetar', autor: await quien(14), horas: 1, motivo: '' });

/** Los perfiles, como los daría Supabase. */
const traer = async (url: string) => {
 const perfil = (apodo: string) => { const i = NOMBRES.indexOf(apodo), p = PERFILES[apodo] ?? { racha: i % 4, record: i % 9 + 1, crew: ['zero', 'asco', 'dirt', 'guns', 'hood'][i % 5] }; return { apodo, id: apodo, ...p, detenciones: i === 5 ? 3 : 0, detenciones_dia: momento(Date.now()).dia, castigado_hasta: i === 5 ? new Date(Date.now() + 4 * 3_600_000).toISOString() : null, creado: new Date(Date.now() - altaDe(i) * 86_400_000).toISOString() }; };
 const q = new URL(url).searchParams.get('apodo') ?? 'ilike.**', busca = /^ilike\.\*(.*)\*$/.exec(q)?.[1].toLowerCase(), lista = /^in\.\((.*)\)$/.exec(q)?.[1].split(',');
 return { ok: true, json: async () => NOMBRES.filter(a => (busca !== undefined ? a.toLowerCase().includes(busca) : lista!.includes(a))).map(perfil).sort((a, b) => (a.creado < b.creado ? 1 : -1)) };
};
const ENV = { SUPABASE_URL: 'https://demo.invalid', SUPABASE_CLAVE: 'demo', MODERACION_DUENO: 'demo' };
const web = (fichero: string) => readFileSync(new URL(`panel/${fichero}`, RAIZ), 'utf8');
createServer(async (p, r) => {
 const dar = (estado: number, tipo: string, cuerpo: string) => r.writeHead(estado, { 'content-type': `${tipo}; charset=utf-8`, 'cache-control': 'no-store' }).end(cuerpo);
 const { pathname, search } = new URL(p.url ?? '/', 'http://localhost');
 if (pathname === '/') return dar(200, 'text/html', web('index.html').replace('<html', '<html data-local'));
 if (pathname === '/panel.js') return dar(200, 'text/javascript', web('panel.js'));
 if (pathname === '/metricas') return dar(200, 'application/json', JSON.stringify(await informe({ cuenta: 'x', cloudflare: 'x', proyecto: 'x', supabase: 'x' }, Date.now(), deMentira(Date.now()))));
 if (pathname !== '/moderacion' && pathname !== '/panel') return dar(404, 'text/plain', 'No existe');
 let cuerpo = '';
 for await (const x of p) cuerpo += x;
 const x = await (pathname === '/panel' ? panel : moderacion)(new Request('http://localhost' + pathname + search, { method: p.method, headers: { origin: 'http://localhost', authorization: 'Bearer demo' }, ...(p.method === 'POST' && { body: cuerpo }) }), ENV, {
  quien: async () => ({ id: 'demo' }), traer, zona: async (ruta, init) => (await deModeracion(barrio, new Request('http://zona' + ruta, init)))!,
 });
 dar(x.status, x.headers.get('content-type') ?? 'text/plain', await x.text());
}).listen(PUERTO, '127.0.0.1', () => console.log(`El panel, con gente inventada: http://localhost:${PUERTO}\nCtrl+C para cerrar`));
