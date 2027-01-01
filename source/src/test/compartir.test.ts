// Lo que une la calle con el servidor: la clave, el secreto, la dirección que pone el build, cuándo se conecta y qué se manda de un trazo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import * as esbuild from 'esbuild';
import type { Trazo } from '../calle/graffiti.ts';
import { almacenEnMemoria } from '../calle/red/almacen.ts';
import { Compartido, type Vista } from '../calle/red/compartido.ts';
import { Conexion, type EstadoRed, type Reloj } from '../calle/red/conexion.ts';
import { claveDeAcceso, enLinea, secretoPropio, SERVIDOR } from '../calle/red/servidor.ts';
import { igualQue, letrero, Presencia } from '../calle/red/useCompartido.ts';
import { ladoImagen, leerMarca, LIMITES, marcasDeTrazo } from '../comun/marcas.ts';
import { indiceDe } from '../comun/sitio.ts';
import { caja4, edificio } from './zonaPrueba.ts';

class Guarda {
 readonly m = new Map<string, string>();
 getItem(k: string) { return this.m.get(k) ?? null; }
 setItem(k: string, v: string) { this.m.set(k, v); }
}
const guarda = () => new Guarda() as Guarda & Storage;
const rota = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } } as unknown as Storage;

/** La página en `url`, con ese sessionStorage (o uno que no deja ni mirarlo). */
function pagina(url: string, sesion: Storage | null) {
 const u = new URL(url);
 Object.assign(globalThis, { location: u, history: { state: { x: 1 }, replaceState: (estado: unknown, _: string, a: string) => { assert.deepEqual(estado, { x: 1 }); u.href = new URL(a, u).href; } } });
 Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get: () => { if (!sesion) throw new Error('no'); return sesion; } });
 return u;
}

// ——— secreto y clave ———

test('el secreto: 128 bits, siempre el mismo, y en su clave', () => {
 pagina('https://x.example/pega/', null);
 const a = guarda(), s = secretoPropio(a);
 assert.match(s, /^[\w-]{22}$/);
 assert.equal(Buffer.from(s, 'base64url').length, 16);
 assert.equal(secretoPropio(a), s);
 assert.deepEqual([...a.m], [['estrato.v2:/pega/:secreto', s]]);
 assert.notEqual(secretoPropio(guarda()), s);
});
test('el secreto: sin almacenamiento, el mismo mientras dure la página', () => {
 pagina('https://x.example/pega/', null);
 const s = secretoPropio(null);
 assert.match(s, /^[\w-]{22}$/);
 assert.equal(secretoPropio(null), s);
 assert.equal(secretoPropio(rota), s);
});
test('el secreto: uno estropeado se cambia por otro', () => {
 pagina('https://x.example/pega/', null);
 const a = guarda();
 a.setItem('estrato.v2:/pega/:secreto', 'roto');
 const s = secretoPropio(a);
 assert.match(s, /^[\w-]{22}$/);
 assert.equal(secretoPropio(a), s);
});

test('la clave se guarda y se quita de la dirección; lo demás se queda', () => {
 const a = guarda(), u = pagina('https://x.example/pega/?medir=1&clave=a%2Bb&patrulla=ya#/3d/12', a);
 assert.equal(claveDeAcceso(), 'a+b');
 assert.equal(u.href, 'https://x.example/pega/?medir=1&patrulla=ya#/3d/12');
 assert.equal(claveDeAcceso(), 'a+b');
 pagina('https://x.example/pega/#/3d', a); // al recargar
 assert.equal(claveDeAcceso(), 'a+b');
 const v = pagina('https://x.example/pega/?clave=otra', a);
 assert.equal(claveDeAcceso(), 'otra');
 assert.equal(v.href, 'https://x.example/pega/');
});
test('la clave: sin sessionStorage vale hasta recargar', () => {
 const u = pagina('https://x.example/pega/?clave=c1', null);
 assert.equal(claveDeAcceso(), 'c1');
 assert.equal(u.search, '');
 assert.equal(claveDeAcceso(), 'c1');
});

test('solo se comparte con ?online=1, y sigue en la dirección al quitar la clave', () => {
 for (const mal of ['', '?online', '?online=0', '?online=si', '?clave=c1']) { pagina('https://x.example/pega/' + mal, null); assert.equal(enLinea(), false, mal); }
 const u = pagina('https://x.example/pega/?online=1&clave=c1', null);
 assert.equal(claveDeAcceso(), 'c1');
 assert.equal(u.search, '?online=1');
 assert.equal(enLinea(), true);
});

// ——— el build ———

/** Todo lo que genera el build. */
async function compilar(servidor: string): Promise<string> {
 const SALIDA = fileURLToPath(new URL(`../../node_modules/.cache/compartir-${servidor ? 'con' : 'sin'}`, import.meta.url)), { SERVIDOR: _, ...env } = process.env;
 await promisify(execFile)(process.execPath, ['build.mjs'], { cwd: fileURLToPath(new URL('../..', import.meta.url)), env: { ...env, SALIDA, SERVIDOR: servidor } });
 const textos = await Promise.all((await readdir(SALIDA)).map(f => readFile(join(SALIDA, f), 'utf8')));
 assert.ok(textos.length >= 3);
 return textos.join('\n');
}
test('el build con SERVIDOR vacío no lleva ninguna dirección; con él, la suya', async () => {
 assert.equal(SERVIDOR, '');
 assert.doesNotMatch(await compilar(''), /wss?:\/\//);
 assert.ok((await compilar('wss://x.example/malasana')).includes('wss://x.example/malasana'));
});

// ——— cuándo se conecta ———

class RelojFalso implements Reloj {
 ms = 0;
 private tareas = new Map<number, { cuando: number; f: () => void }>();
 private ultima = 0;
 get vivas() { return this.tareas.size; }
 ahora() { return this.ms; }
 poner(f: () => void, ms: number) { this.tareas.set(++this.ultima, { cuando: this.ms + ms, f }); return this.ultima; }
 quitar(id: unknown) { this.tareas.delete(id as number); }
 avanza(s: number) {
  this.ms += s * 1000;
  for (const [id, t] of [...this.tareas]) if (t.cuando <= this.ms) { this.tareas.delete(id); t.f(); }
 }
}
function presencia(ocupado = () => false) {
 const reloj = new RelojFalso(), c = { si: false, encender() { this.si = true; }, apagar() { this.si = false; } };
 return { reloj, c, p: new Presencia(c, reloj, ocupado) };
}
test('se conecta a pie de calle y se corta tras 30 s en el aire', () => {
 const { reloj, c, p } = presencia();
 p.poner(false, true); reloj.avanza(100);
 assert.equal(c.si, false);
 p.poner(true, true);
 assert.equal(c.si, true);
 p.poner(false, true); reloj.avanza(29);
 assert.equal(c.si, true);
 p.poner(true, true); reloj.avanza(60); // ha vuelto a tiempo
 assert.equal(c.si, true);
 p.poner(false, true); reloj.avanza(30);
 assert.equal(c.si, false);
});
test('se corta tras 30 s con la pestaña oculta y vuelve al verla', () => {
 const { reloj, c, p } = presencia();
 p.poner(true, false);
 assert.equal(c.si, false, 'cargada sin verse');
 p.poner(true, true); p.poner(true, false); reloj.avanza(29);
 assert.equal(c.si, true);
 reloj.avanza(1);
 assert.equal(c.si, false);
 p.poner(true, true);
 assert.equal(c.si, true);
});
test('en el aire, ocultar la pestaña no alarga los 30 s; y al irse no queda ningún temporizador', () => {
 const { reloj, c, p } = presencia();
 p.poner(true, true); p.poner(false, true); reloj.avanza(20); p.poner(false, false); reloj.avanza(10);
 assert.equal(c.si, false);
 p.poner(false, true);
 assert.equal(c.si, false, 'verla desde el aire no conecta');
 p.poner(true, true); p.poner(false, false); p.soltar();
 assert.equal(reloj.vivas, 0);
});
test('se corta tras 3 min sin tocar nada y vuelve al primer toque', () => {
 const { reloj, c, p } = presencia();
 p.poner(true, true); reloj.avanza(100); p.toca(); reloj.avanza(80); reloj.avanza(99);
 assert.equal(c.si, true, 'cuenta desde el último toque');
 reloj.avanza(1);
 assert.equal(c.si, false);
 assert.equal(reloj.vivas, 0);
 p.toca();
 assert.equal(c.si, true);
 reloj.avanza(180);
 assert.equal(c.si, false, 'y vuelve a contar');
});
test('sin tocar nada no se corta mientras haya algo a medias', () => {
 let ocupado = true;
 const { reloj, c, p } = presencia(() => ocupado);
 p.poner(true, true); reloj.avanza(180); reloj.avanza(10);
 assert.equal(c.si, true);
 ocupado = false; reloj.avanza(10);
 assert.equal(c.si, false);
});
test('un toque en el aire o con la pestaña oculta no conecta', () => {
 const { reloj, c, p } = presencia();
 p.poner(true, true); reloj.avanza(180); p.poner(true, false); p.toca();
 assert.equal(c.si, false);
 p.poner(false, true); p.toca();
 assert.equal(c.si, false);
});
test('si el navegador congela la página se corta ya, y vuelve al verla', () => {
 const { reloj, c, p } = presencia();
 p.poner(true, true); p.poner(true, false); p.congelar();
 assert.equal(c.si, false);
 assert.equal(reloj.vivas, 0);
 p.poner(true, true);
 assert.equal(c.si, true);
});

// ——— lo que se dice ———

const vista = (estado: EstadoRed, mas: Partial<Vista> = {}): Vista => ({ posters: [], pegatinas: [], piezas: [], firmas: {}, estado, gente: 0, pendientes: 0, esperandoCupo: false, ...mas });
test('el indicador dice cuánta gente hay o qué pasa', () => {
 assert.equal(letrero(vista('apagada'), null), null);
 assert.equal(letrero(vista('conectando'), null), null);
 assert.equal(letrero(vista('conectada'), null), null, 'aún no se sabe cuántos');
 assert.deepEqual(letrero(vista('conectada', { gente: 3 }), null), { tipo: 'gente', texto: '3 en la calle' });
 assert.deepEqual(letrero(vista('conectada', { gente: 3, esperandoCupo: true }), null), { tipo: 'espera', texto: 'Se compartirá más tarde', corto: 'En espera' });
 const cortada = { tipo: 'corte', texto: 'Sin conexión: se guarda aquí y se enviará luego', corto: 'Sin conexión' } as const;
 assert.deepEqual(letrero(vista('sin-conexion', { esperandoCupo: true }), null), cortada);
 assert.deepEqual(letrero(vista('conectando'), cortada), cortada, 'mientras lo reintenta no parpadea');
 assert.equal(letrero(vista('conectando'), { tipo: 'gente', texto: '3 en la calle' }), null);
 assert.deepEqual(letrero(vista('rechazada'), null), { tipo: 'clave', texto: 'Clave incorrecta' });
 assert.deepEqual(letrero(vista('en-calabozo'), null), { tipo: 'clave', texto: 'Estás en el calabozo: hoy ya no se vuelve a la calle', corto: 'En el calabozo' });
 assert.deepEqual(letrero(vista('moderado'), null), { tipo: 'clave', texto: 'Te han sacado de la calle compartida', corto: 'Fuera de la calle' });
 assert.deepEqual(letrero(vista('vieja'), null), { tipo: 'vieja', texto: 'Hay una versión nueva: recarga la página', corto: 'Recarga la página' });
});
test('una lista que no cambia sigue siendo la misma', () => {
 const a = { id: 'a' }, antes = [a], f: Record<string, string> = { x: '1' };
 assert.equal(igualQue(antes, [a]), antes);
 assert.notEqual(igualQue(antes, [{ id: 'a' }]), antes);
 assert.equal(igualQue(antes, [a, a]).length, 2);
 assert.equal(igualQue(f, { x: '1' }), f);
 assert.deepEqual(igualQue(f, { y: '1' }), { y: '1' });
});

// ——— un trazo ———

const SITIO = { edificio: 'e'.repeat(80), tramo: 9999, s: 123.45678901234567, y: 1.2345678901234567, ancho: 2.9876543210987654, alto: 1.8765432109876543 };
const PIEZA = 'g' + 'A'.repeat(22);
const trazo = (n: number): Trazo => ({ color: '#16151c', grosor: 110, puntos: Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 800 - (Math.floor(i / 2) % 40) : 1000 + (Math.floor(i / 2) % 100) * 2)) });
test('un trazo largo se reparte en marcas que caben, sin perder ningún punto', () => {
 for (const n of [1, 2, 599, 600, 601, 1199, 1200, 5000]) {
  const t = trazo(n), marcas = marcasDeTrazo(PIEZA, SITIO, t);
  for (const m of marcas) {
   assert.deepEqual(leerMarca(m), m, `${n} puntos`);
   assert.ok(JSON.stringify(m).length <= LIMITES.trazoBytes);
  }
  assert.equal(new Set(marcas.map(m => m.id)).size, marcas.length);
  marcas.slice(1).forEach((m, i) => assert.deepEqual(m.puntos.slice(0, 2), marcas[i].puntos.slice(-2), 'sin huecos'));
  assert.deepEqual(marcas.flatMap((m, i) => (i ? m.puntos.slice(2) : m.puntos)), t.puntos);
 }
 assert.equal(marcasDeTrazo(PIEZA, SITIO, trazo(600)).length, 1);
});

test('un trazo de más de 60 m también se reparte, y no se rechaza nada', () => {
 const largo = (p: number[]) => p.reduce((l, _, i) => (i % 2 || i < 2 ? l : l + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])), 0);
 // relleno de lado a lado de la zona más grande, 200 veces: medio kilómetro
 const t: Trazo = { color: '#16151c', grosor: 110, puntos: Array.from({ length: 200 }, (_, i) => [i % 2 ? 1494 : -1494, 938 - (i % 100) * 18]).flat() };
 const marcas = marcasDeTrazo(PIEZA, SITIO, t);
 assert.ok(marcas.length >= 10);
 for (const m of marcas) {
  assert.deepEqual(leerMarca(m), m);
  assert.ok(largo(m.puntos) <= LIMITES.trazoLargo && m.puntos.length >= 4);
 }
 marcas.slice(1).forEach((m, i) => assert.deepEqual(m.puntos.slice(0, 2), marcas[i].puntos.slice(-2), 'sin huecos'));
 assert.deepEqual(marcas.flatMap((m, i) => (i ? m.puntos.slice(2) : m.puntos)), t.puntos);
});

// ——— lo que la calle pregunta a Compartido ———

test('lo recién pintado está en piezas() antes del siguiente fotograma, con el id que tendrá en la Vista', async () => {
 const zona = indiceDe({ edificios: [edificio('a', caja4(10, 10, 110, 110))], pegables: [] });
 const red = new Compartido(almacenEnMemoria(), new Conexion('ws://x', () => ({ t: 'nada' })), zona, { fotograma: () => {} });
 red.mover([50, 5]);
 const sitio = { edificio: 'a', tramo: 0, s: 50, y: 1.4, ancho: 2.37, alto: 1.71 }, [m] = marcasDeTrazo(PIEZA, sitio, trazo(2)), id = red.idDe(m)!;
 assert.equal(red.idDe({ ...m, edificio: 'no' }), null);
 void red.marcar(m);
 const [p] = red.piezas();
 assert.equal(p.id, id);
 assert.deepEqual([p.s, p.y, p.ancho, p.alto], [50, 1.4, 2.37, 1.71]);
 assert.deepEqual(p.trazos.map(t => t.id), [m.id]);
 assert.equal(red.esMia(id), true);
 assert.equal(red.todaMia(id), true);
});

// ——— la firma reducida ———

/** Paint.tsx, compilado: Node no lee JSX. */
async function paint(): Promise<{ firmaCompartida(imagen: string): Promise<string> }> {
 const { outputFiles } = await esbuild.build({
  absWorkingDir: fileURLToPath(new URL('../..', import.meta.url)), entryPoints: ['src/calle/Paint.tsx'], bundle: true, write: false, format: 'esm', platform: 'neutral',
  mainFields: ['main'], define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'silent',
 });
 return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
}
/** Un PNG solo con lo que mira el servidor (la cabecera), relleno hasta `pesa` bytes. */
function png(lado: number, pesa: number): string {
 const b = Buffer.alloc(pesa);
 b.write('\x89PNG\r\n\x1a\n', 0, 'latin1'); b.write('IHDR', 12, 'latin1'); b.writeUInt32BE(lado, 16); b.writeUInt32BE(lado, 20);
 return `data:image/png;base64,${b.toString('base64')}`;
}
/** Un navegador que solo sabe hacer PNG, como Safari: `pesa`, lo que ocupa a cada lado. */
function comoSafari(pesa: (lado: number) => number, falla = false) {
 Object.assign(globalThis, {
  Image: class { src = ''; async decode() { if (falla) throw new Error('rota'); } },
  document: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }), toDataURL() { return png(this.width, pesa(this.width)); } }) },
 });
}
test('la firma compartida: a 256 px, y más pequeña si no cabe', async () => {
 const { firmaCompartida } = await paint(), lado = async () => ladoImagen(Buffer.from((await firmaCompartida(png(512, 90_000))).split(',')[1], 'base64'));
 comoSafari(() => 40_960); assert.equal(await lado(), 256);
 comoSafari(l => (l > 192 ? 40_961 : 30_000)); assert.equal(await lado(), 192);
 comoSafari(l => (l > 128 ? 50_000 : 20_000)); assert.equal(await lado(), 128);
 comoSafari(() => 50_000); await assert.rejects(firmaCompartida(png(512, 90_000)));
 comoSafari(() => 100, true); await assert.rejects(firmaCompartida(png(512, 90_000)));
});
