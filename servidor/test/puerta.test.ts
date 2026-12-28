// Quién puede entrar: desde qué web, cuántas veces desde la misma IP y con qué clave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claveDe, llenaPara, MAX_POR_IP, rechazo } from '../src/puerta.ts';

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
