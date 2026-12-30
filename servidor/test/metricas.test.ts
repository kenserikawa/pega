// Los gastos, solo para su dueño, y sin que salgan las claves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Informe } from '../gastos/datos.ts';
import { type AjustesMetricas, metricas } from '../src/metricas.ts';

const ORIGEN = 'https://kenserikawa.github.io';
const ENV: AjustesMetricas = { ORIGENES: ORIGEN, SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co', SUPABASE_CLAVE: 'publicable', METRICAS_DUENO: 'yo', METRICAS_CUENTA: 'c', METRICAS_CLOUDFLARE: 'secreto', METRICAS_SUPABASE: 'secreto' };
const quien = async (t: string) => { if (t === 'roto') throw new Error('x'); return t === 'malo' ? null : { id: t }; };
let pedidos = 0;
const pedir = (async () => { pedidos++; return { cuando: 1, reinicio: 2, cloudflare: { falta: '' }, supabase: { falta: '' } } as Informe; });
const pide = (token: string | null, { env = ENV, origin = ORIGEN, method = 'GET' } = {}) =>
 metricas(new Request('https://x.example/metricas', { method, headers: { origin, ...(token && { authorization: `Bearer ${token}` }) } }), env, quien, pedir);

test('solo entra el dueño, y a los demás ni se les pregunta a Cloudflare', async () => {
 for (const [token, estado] of [[null, 401], ['malo', 401], ['otro', 403], ['roto', 503]] as const) assert.equal((await pide(token)).status, estado, String(token));
 assert.equal(pedidos, 0);
 const r = await pide('yo'), texto = await r.text();
 assert.equal(r.status, 200);
 assert.equal(r.headers.get('access-control-allow-origin'), ORIGEN);
 assert.equal(r.headers.get('cache-control'), 'no-store');
 assert.doesNotMatch(texto, /secreto/);
 await pide('yo');
 assert.equal(pedidos, 1, 'lo de hace un momento se aprovecha');
 assert.equal((await pide('otro')).status, 403, 'tampoco lo ya guardado');
});
test('sin dueño no existe, ni desde otra web', async () => {
 assert.equal((await pide('yo', { env: { ...ENV, METRICAS_DUENO: '' } })).status, 404);
 const r = await pide('yo', { origin: 'https://malo.example' });
 assert.equal(r.status, 403);
 assert.equal(r.headers.get('access-control-allow-origin'), null);
});
test('el permiso previo del navegador', async () => {
 const r = await pide(null, { method: 'OPTIONS' });
 assert.equal(r.status, 204);
 assert.equal(r.headers.get('access-control-allow-headers'), 'authorization');
 assert.equal((await pide('yo', { method: 'POST' })).status, 405);
});
test('con un token inventado, la comprobación de verdad dice que no', async () => {
 const r = await metricas(new Request('https://x.example/metricas', { headers: { origin: ORIGEN, authorization: 'Bearer a.b.c' } }), ENV, undefined, pedir);
 assert.equal(r.status, 401);
});
