// La sesión de la cuenta, con una Supabase y un almacén de mentira: entrar con Google, renovar y salir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cuenta, type Entorno } from '../cuenta/sesion.ts';

const URL_ = 'https://abc.supabase.co', ID = '6f1c0f0e-1111-4222-8333-444455556666', PUBLICABLE = 'publicable';
class Almacen {
 datos = new Map<string, string>();
 roto = false;
 getItem(k: string) { if (this.roto) throw new Error('roto'); return this.datos.get(k) ?? null; }
 setItem(k: string, v: string) { if (this.roto) throw new Error('roto'); this.datos.set(k, v); }
 removeItem(k: string) { this.datos.delete(k); }
}
type Pedido = { url: string; method: string; headers: Record<string, string>; body?: string };

function mundo() {
 const almacen = new Almacen(), temporal = new Almacen(), pedidos: Pedido[] = [];
 const m = {
  almacen, temporal, pedidos, ahora: 1_000_000, n: 0,
  /** Lo que contesta al pedir una sesión: un estado, o lo normal. */
  contesta: 200 as number,
  entorno: null as unknown as Entorno,
  cuenta: () => new Cuenta(m.entorno),
 };
 m.entorno = {
  url: URL_ + '/', clave: PUBLICABLE, almacen, temporal, nombre: 'sesion', ahora: () => m.ahora,
  azar: b => b.fill(7), resumir: async t => new TextEncoder().encode('resumen de ' + t.length).buffer as ArrayBuffer,
  traer: async (url, init) => {
   pedidos.push({ url, ...init });
   if (url.includes('/logout')) return { ok: true, status: 204, json: async () => null };
   const n = ++m.n;
   return m.contesta === 200
    ? { ok: true, status: 200, json: async () => ({ access_token: 't' + n, refresh_token: 'r' + n, expires_in: 3600, user: { id: ID, email: 'ana@example.com' } }) }
    : { ok: false, status: m.contesta, json: async () => ({ error: 'no' }) };
  },
 };
 return m;
}

test('entrar con Google: se va con un reto, se vuelve con un código y se cambia por la sesión', async () => {
 const m = mundo(), c = m.cuenta(), cambios: boolean[] = [];
 c.alCambiar = d => cambios.push(d);
 assert.equal(c.dentro, false);
 assert.equal(await c.token(), null);
 const ida = new URL(await c.irAGoogle('https://web.example/pega/'));
 assert.equal(ida.origin + ida.pathname, `${URL_}/auth/v1/authorize`);
 assert.equal(ida.searchParams.get('provider'), 'google');
 assert.equal(ida.searchParams.get('redirect_to'), 'https://web.example/pega/');
 assert.equal(ida.searchParams.get('code_challenge_method'), 's256');
 const secreto = m.temporal.datos.get('sesion:ida')!;
 assert.match(secreto, /^[\w-]{64}$/);
 assert.ok(ida.searchParams.get('code_challenge') && !ida.href.includes(secreto), 'el secreto no viaja en la ida');

 const r = await m.cuenta().volver('https://web.example/pega/?code=abc&x=1#/3d/5');
 assert.deepEqual(r, { limpia: 'https://web.example/pega/?x=1#/3d/5', fallo: false });
 assert.equal(m.pedidos[0].url, `${URL_}/auth/v1/token?grant_type=pkce`);
 assert.deepEqual(JSON.parse(m.pedidos[0].body!), { auth_code: 'abc', code_verifier: secreto });
 assert.equal(m.pedidos[0].headers.apikey, PUBLICABLE);
 assert.equal(m.temporal.datos.size, 0, 'el secreto de la ida se gasta');
 // la sesión está guardada: otra pestaña, u otra carga, ya está dentro
 const otra = m.cuenta();
 assert.equal(otra.dentro, true);
 assert.equal(otra.id, ID);
 assert.equal(await otra.token(), 't1');
 assert.ok(!JSON.stringify([...m.almacen.datos]).includes('ana@'), 'el correo no se guarda');
 c.mirar();
 assert.deepEqual(cambios, [true]);
});

test('volver: un ?code= que no se ha pedido aquí no se toca, y un error de Google no deja dentro', async () => {
 const m = mundo(), c = m.cuenta();
 assert.equal(await c.volver('https://web.example/pega/?code=ajeno'), null);
 assert.equal(m.pedidos.length, 0);
 await c.irAGoogle('https://web.example/pega/');
 assert.deepEqual(await c.volver('https://web.example/pega/?error=access_denied&error_description=no'), { limpia: 'https://web.example/pega/', fallo: true });
 assert.equal(c.dentro, false);
 await c.irAGoogle('https://web.example/pega/');
 m.contesta = 400;
 assert.deepEqual(await c.volver('https://web.example/pega/?code=malo'), { limpia: 'https://web.example/pega/', fallo: true });
 await c.irAGoogle('https://web.example/pega/');
 m.contesta = 503;
 assert.deepEqual(await c.volver('https://web.example/pega/?code=abc'), { limpia: 'https://web.example/pega/', fallo: true });
 assert.equal(c.dentro, false);
});

async function dentro() {
 const m = mundo(), c = m.cuenta();
 await c.irAGoogle('https://web.example/');
 await c.volver('https://web.example/?code=abc');
 m.pedidos.length = 0;
 return { m, c };
}

test('el token se renueva cuando le queda menos de un minuto, una sola vez aunque se pida varias', async () => {
 const { m, c } = await dentro();
 m.ahora += 3600_000 - 61_000;
 assert.equal(await c.token(), 't1');
 assert.equal(m.pedidos.length, 0);
 m.ahora += 2000;
 assert.deepEqual(await Promise.all([c.token(), c.token(), c.token()]), ['t2', 't2', 't2']);
 assert.equal(m.pedidos.length, 1);
 assert.equal(m.pedidos[0].url, `${URL_}/auth/v1/token?grant_type=refresh_token`);
 assert.deepEqual(JSON.parse(m.pedidos[0].body!), { refresh_token: 'r1' });
 // otra pestaña la ve renovada y no vuelve a pedirla
 assert.equal(await m.cuenta().token(), 't2');
 assert.equal(m.pedidos.length, 1);
});

test('si ya no se puede renovar se sale; si Supabase no contesta, se sigue dentro y se reintenta', async () => {
 const { m, c } = await dentro(), cambios: boolean[] = [];
 c.alCambiar = d => cambios.push(d);
 m.ahora += 3600_000;
 for (const estado of [503, 429]) {
  m.contesta = estado;
  await assert.rejects(c.token());
  assert.equal(c.dentro, true);
 }
 m.contesta = 400;
 assert.equal(await c.token(), null);
 assert.equal(c.dentro, false);
 assert.equal(m.almacen.datos.size, 0);
 assert.deepEqual(cambios, [false]);
});

test('salir: se borra aquí, se avisa a Supabase y las demás pestañas se enteran', async () => {
 const { m, c } = await dentro(), otra = m.cuenta(), cambios: boolean[] = [];
 otra.alCambiar = d => cambios.push(d);
 c.salir();
 assert.equal(c.dentro, false);
 assert.equal(m.almacen.datos.size, 0);
 assert.equal(m.pedidos[0].url, `${URL_}/auth/v1/logout?scope=local`);
 assert.equal(m.pedidos[0].headers.authorization, 'Bearer t1');
 otra.mirar();
 assert.deepEqual(cambios, [false]);
 assert.equal(await otra.token(), null);
});

test('una sesión guardada rota es como no tener ninguna, y sin almacén vale hasta recargar', async () => {
 const m = mundo();
 for (const mala of ['{', 'null', '{"token":"t"}', JSON.stringify({ token: 't', renueva: 'r', caduca: 'luego', id: ID }), JSON.stringify({ token: 't', renueva: 'r', caduca: 1, id: 'yo' })]) {
  m.almacen.datos.set('sesion', mala);
  assert.equal(m.cuenta().dentro, false, mala);
 }
 const sin = mundo();
 sin.almacen.roto = true;
 const c = sin.cuenta();
 await c.irAGoogle('https://web.example/');
 await c.volver('https://web.example/?code=abc');
 assert.equal(c.dentro, true);
 assert.equal(await c.token(), 't1');
});
