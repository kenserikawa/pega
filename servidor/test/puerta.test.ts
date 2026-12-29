// Quién puede entrar: desde qué web, cuántas veces desde la misma IP y con qué clave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claveDe, llenaPara, Llegadas, MAX_POR_IP, NUEVAS, rechazo, redDe } from '../src/puerta.ts';

const CON = { ORIGENES: 'https://kenserikawa.github.io, https://otra.example' };
const pide = (origin: string | null, { ruta = '/malasana', upgrade = 'websocket', env = CON as { ORIGENES?: string } } = {}) =>
 rechazo(`https://x.example${ruta}`, new Headers({ ...(origin !== null && { origin }), ...(upgrade && { upgrade }) }), env)?.status ?? null;

test('Origin: solo las webs de la lista y las locales', () => {
 for (const bueno of ['https://kenserikawa.github.io', 'https://otra.example', 'http://localhost', 'http://localhost:8765', 'http://127.0.0.1:8080']) assert.equal(pide(bueno), null, bueno);
 for (const malo of [null, '', 'null', 'https://malo.example', 'http://kenserikawa.github.io', 'https://kenserikawa.github.io.malo.example', 'https://kenserikawa.github.io:8443',
  'http://localhost.malo.example', 'http://localhost:80.malo.example', 'https://localhost', 'http://127.0.0.1.malo.example', 'https://kenserikawa.github.io, https://otra.example'])
  assert.equal(pide(malo), 403, String(malo));
});
test('Origin: sin lista, o vacía, solo las locales', () => {
 for (const env of [{}, { ORIGENES: '' }, { ORIGENES: ' , ' }]) {
  assert.equal(pide('', { env }), 403);
  assert.equal(pide(null, { env }), 403);
  assert.equal(pide('https://kenserikawa.github.io', { env }), 403);
  assert.equal(pide('http://localhost:1', { env }), null);
 }
});
test('solo se atiende la zona, y por WebSocket', () => {
 const bueno = 'https://otra.example';
 assert.equal(pide(bueno, { ruta: '/' }), 404);
 assert.equal(pide(bueno, { ruta: '/malasana/x' }), 404);
 assert.equal(pide(bueno, { ruta: '/malasana?x=1' }), null);
 assert.equal(pide(bueno, { upgrade: '' }), 426);
 assert.equal(pide(bueno, { upgrade: 'h2c' }), 426);
 assert.equal(pide(bueno, { upgrade: 'WebSocket' }), null);
});

test('por IP, 20 conexiones a la vez; las demás IP no cuentan, y la propia máquina no tiene tope', () => {
 const con = (n: number, ip: string) => Array.from({ length: n }, () => ({ ficha: { ip } }));
 assert.equal(MAX_POR_IP, 20);
 assert.equal(llenaPara('ip-de-fuera', 'h1', con(19, 'h1')), false);
 assert.equal(llenaPara('ip-de-fuera', 'h1', con(20, 'h1')), true);
 assert.equal(llenaPara('ip-de-fuera', 'h1', [...con(19, 'h1'), ...con(50, 'h2')]), false);
 for (const ip of ['127.0.0.1', '::1']) assert.equal(llenaPara(ip, 'h1', con(50, 'h1')), false, ip);
 assert.equal(llenaPara('', 'h1', con(20, 'h1')), true, 'sin saber la IP también hay tope');
});

test('la clave: sin poner no entra nadie, y solo «si» abre la puerta', () => {
 assert.equal(claveDe({ CLAVE: 'abc' }), 'abc');
 assert.equal(claveDe({}), '', 'vacía: Barrio no admite ninguna');
 assert.equal(claveDe({ CLAVE: '' }), '');
 assert.equal(claveDe({ CLAVE: 'abc', ABIERTO: 'si' }), null);
 for (const ABIERTO of ['', 'no', 'SI', 'true']) assert.equal(claveDe({ CLAVE: 'abc', ABIERTO }), 'abc', ABIERTO);
});

test('en IPv6 cuenta el /64, se escriba como se escriba', () => {
 const red = '2001:db8:0:1';
 for (const ip of ['2001:db8:0:1::5', '2001:0db8:0000:0001:aaaa:bbbb:cccc:dddd', '2001:DB8:0:1:0:0:0:1']) assert.equal(redDe(ip), red, ip);
 assert.notEqual(redDe('2001:db8:0:2::5'), red);
 assert.equal(redDe('2001:db8::1'), '2001:db8:0:0');
 assert.equal(redDe('::ffff:203.0.113.7'), '203.0.113.7');
 for (const ip of ['203.0.113.7', '127.0.0.1', '::1', '']) assert.equal(redDe(ip), ip);
});

test('30 conexiones nuevas cada 10 minutos desde la misma IP, y las rechazadas no alargan la espera', () => {
 const l = new Llegadas();
 for (let i = 0; i < NUEVAS.cuantas; i++) assert.equal(l.demasiadas('x', 'h1', i), false);
 for (let i = 0; i < 50; i++) assert.equal(l.demasiadas('x', 'h1', 1000 + i), true);
 assert.equal(l.demasiadas('x', 'h2', 1000), false, 'las demás no lo notan');
 assert.equal(l.demasiadas('x', 'h1', NUEVAS.ms), false);
 for (let i = 0; i < 100; i++) assert.equal(l.demasiadas('127.0.0.1', 'h3', 0), false);
});
