// A quién deja entrar el servidor con cuentas: tokens firmados aquí mismo, con una Supabase de mentira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { correos, Cuentas } from '../src/cuenta.ts';

const URL_ = 'https://abc.supabase.co', ID = '6f1c0f0e-1111-4222-8333-444455556666', AHORA = 1_800_000_000_000;
/** La clave publicable de Supabase es pública: va en la web. */
const PUBLICABLE = 'publicable';
const b64 = (b: Uint8Array | string) => Buffer.from(b).toString('base64url');

async function par(alg: 'ES256' | 'RS256', kid: string) {
 const como = alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
 const { privateKey, publicKey } = await crypto.subtle.generateKey(como, true, ['sign', 'verify']) as CryptoKeyPair;
 const jwk = { ...await crypto.subtle.exportKey('jwk', publicKey), kid, alg, use: 'sig' };
 const firmar = async (datos: object, cabecera: object = { alg, kid, typ: 'JWT' }) => {
  const texto = `${b64(JSON.stringify(cabecera))}.${b64(JSON.stringify(datos))}`;
  const firma = await crypto.subtle.sign(alg === 'ES256' ? { name: 'ECDSA', hash: 'SHA-256' } : { name: 'RSASSA-PKCS1-v1_5' }, privateKey, new TextEncoder().encode(texto));
  return `${texto}.${b64(new Uint8Array(firma))}`;
 };
 return { jwk, firmar };
}
const DATOS = { iss: `${URL_}/auth/v1`, aud: 'authenticated', role: 'authenticated', sub: ID, email: 'Ana@Example.com', exp: AHORA / 1000 + 600 };

/** Una Supabase que da las claves y un perfil, y apunta lo que se le pide. */
function supabase(claves: object[], perfil: object[] | null = [{ apodo: 'ana', aspecto: '120', crew: 'zero' }]) {
 const pedidas: { url: string; headers?: Record<string, string> }[] = [];
 let ahora = AHORA;
 const o = {
  url: URL_ + '/', clave: PUBLICABLE, ahora: () => ahora,
  traer: async (url: string, init?: { headers?: Record<string, string> }) => {
   pedidas.push({ url, headers: init?.headers });
   if (url.endsWith('/jwks.json')) return { ok: true, json: async () => ({ keys: [...claves] }) };
   return { ok: perfil !== null, json: async () => perfil };
  },
 };
 return { o, pedidas, pasar: (ms: number) => { ahora += ms; }, claves };
}

test('un token bueno entra con su cuenta y su aspecto, en ES256 y en RS256', async () => {
 for (const alg of ['ES256', 'RS256'] as const) {
  const k = await par(alg, 'k1'), s = supabase([k.jwk]), token = await k.firmar(DATOS);
  assert.deepEqual(await new Cuentas(s.o).entrar(token), { si: true, autor: 'u:' + ID, apodo: 'ana', aspecto: '120', crew: 'zero' }, alg);
  assert.equal(s.pedidas[0].url, `${URL_}/auth/v1/.well-known/jwks.json`);
  assert.equal(s.pedidas[1].url, `${URL_}/rest/v1/perfiles?select=apodo,aspecto,crew,castigado_hasta&id=eq.${ID}`);
  assert.deepEqual(s.pedidas[1].headers, { apikey: PUBLICABLE, authorization: `Bearer ${token}` });
 }
});

test('no entra: caducado, de otro proyecto, anónimo, sin firmar, firmado por otro o retocado', async () => {
 const k = await par('ES256', 'k1'), otro = await par('ES256', 'k1'), c = new Cuentas(supabase([k.jwk]).o);
 const malos: Record<string, string> = {
  caducado: await k.firmar({ ...DATOS, exp: AHORA / 1000 }),
  'sin exp': await k.firmar({ ...DATOS, exp: undefined }),
  'otro proyecto': await k.firmar({ ...DATOS, iss: 'https://otro.supabase.co/auth/v1' }),
  'otro público': await k.firmar({ ...DATOS, aud: 'otra' }),
  'rol anon': await k.firmar({ ...DATOS, role: 'anon' }),
  'rol de servicio': await k.firmar({ ...DATOS, role: 'service_role' }),
  anónimo: await k.firmar({ ...DATOS, is_anonymous: true }),
  'sin sub': await k.firmar({ ...DATOS, sub: 'yo' }),
  'firmado por otro': await otro.firmar(DATOS),
  'alg none': `${b64(JSON.stringify({ alg: 'none', kid: 'k1' }))}.${b64(JSON.stringify(DATOS))}.`,
  'alg HS256': await k.firmar(DATOS, { alg: 'HS256', kid: 'k1' }),
  'sin kid': await k.firmar(DATOS, { alg: 'ES256' }),
  'kid desconocido': await k.firmar(DATOS, { alg: 'ES256', kid: 'k9' }),
  vacío: '', basura: 'a.b.c', enorme: 'a'.repeat(9000),
 };
 const bueno = await k.firmar(DATOS), [a, , f] = bueno.split('.');
 malos.retocado = `${a}.${b64(JSON.stringify({ ...DATOS, sub: '00000000-0000-4000-8000-000000000000' }))}.${f}`;
 for (const [nombre, token] of Object.entries(malos)) assert.deepEqual(await c.entrar(token), { si: false, motivo: 'cuenta' }, nombre);
 assert.equal((await c.entrar(bueno)).si, true);
});

test('una clave RS256 no vale para un token que dice ES256', async () => {
 const rsa = await par('RS256', 'k1'), c = new Cuentas(supabase([rsa.jwk]).o);
 assert.equal(await c.comprobar(await rsa.firmar(DATOS, { alg: 'ES256', kid: 'k1' })), null);
});

test('invitados: solo los de la lista, sin mirar mayúsculas; vacía, cualquiera', async () => {
 const k = await par('ES256', 'k1'), token = await k.firmar(DATOS);
 assert.deepEqual(correos(' Ana@example.com , ,berta@example.com'), ['ana@example.com', 'berta@example.com']);
 assert.equal((await new Cuentas({ ...supabase([k.jwk]).o, invitados: correos('ana@example.com') }).entrar(token)).si, true);
 const s = supabase([k.jwk]);
 assert.deepEqual(await new Cuentas({ ...s.o, invitados: ['otra@example.com'] }).entrar(token), { si: false, motivo: 'invitado' });
 assert.equal(s.pedidas.length, 1, 'a quien no está invitado no se le lee el perfil');
 assert.deepEqual(await new Cuentas({ ...s.o, invitados: ['otra@example.com'] }).entrar(await k.firmar({ ...DATOS, email: undefined })), { si: false, motivo: 'invitado' });
});

test('sin perfil o sin apodo no se entra; un aspecto que no existe se queda en nada', async () => {
 const k = await par('ES256', 'k1'), token = await k.firmar(DATOS);
 for (const perfil of [[], [{ apodo: null, aspecto: '' }], [{ apodo: '', aspecto: '' }]])
  assert.deepEqual(await new Cuentas(supabase([k.jwk], perfil).o).entrar(token), { si: false, motivo: 'cuenta' });
 for (const aspecto of ['999', 'zzz', null, 7, '1'])
  assert.deepEqual(await new Cuentas(supabase([k.jwk], [{ apodo: 'ana', aspecto, crew: 'zero' }]).o).entrar(token), { si: true, autor: 'u:' + ID, apodo: 'ana', aspecto: '', crew: 'zero' });
});

test('si Supabase no contesta, lanza: no es que la cuenta no valga', async () => {
 const k = await par('ES256', 'k1'), token = await k.firmar(DATOS);
 await assert.rejects(new Cuentas(supabase([k.jwk], null).o).entrar(token));
 await assert.rejects(new Cuentas({ ...supabase([]).o, traer: async () => ({ ok: false, json: async () => ({}) }) }).entrar(token));
});

test('las claves se piden una vez, se renuevan a los 10 minutos y antes si llega una nueva', async () => {
 const k1 = await par('ES256', 'k1'), k2 = await par('ES256', 'k2'), s = supabase([k1.jwk]), c = new Cuentas(s.o);
 const claves = () => s.pedidas.filter(p => p.url.endsWith('jwks.json')).length;
 const t1 = await k1.firmar({ ...DATOS, exp: AHORA / 1000 + 86_400 }), t2 = await k2.firmar({ ...DATOS, exp: AHORA / 1000 + 86_400 });
 assert.ok(await c.comprobar(t1)); assert.ok(await c.comprobar(t1));
 assert.equal(claves(), 1);
 // una desconocida nada más pedirlas no vuelve a preguntar: sería regalar llamadas a quien mande basura
 assert.equal(await c.comprobar(t2), null);
 assert.equal(claves(), 1);
 s.claves.push(k2.jwk);
 s.pasar(61_000);
 assert.ok(await c.comprobar(t2));
 assert.equal(claves(), 2);
 s.pasar(10 * 60_000);
 assert.ok(await c.comprobar(t1));
 assert.equal(claves(), 3);
});

test('sin crew, o con una que no existe, no se entra', async () => {
 const k = await par('ES256', 'k1'), token = await k.firmar(DATOS);
 for (const crew of [null, undefined, '', 'nada']) assert.deepEqual(await new Cuentas(supabase([k.jwk], [{ apodo: 'ana', aspecto: '', crew }]).o).entrar(token), { si: false, motivo: 'crew' });
});

test('en el calabozo no se entra hasta la hora, y se sabe con la misma consulta', async () => {
 const k = await par('ES256', 'k1'), token = await k.firmar(DATOS), ahora = Date.parse('2026-12-31T18:00:00+01:00');
 const con = async (castigado_hasta: unknown, mas = {}) => { const s = supabase([k.jwk], [{ apodo: 'ana', aspecto: '', crew: 'zero', castigado_hasta, ...mas }]), r = await new Cuentas({ ...s.o, ahora: () => ahora }).entrar(token); assert.equal(s.pedidas.length, 2, 'claves y perfil'); return r.si ? 'entra' : r.motivo; };
 assert.equal(await con('2026-12-31T23:00:00+00:00'), 'calabozo');
 assert.equal(await con('2026-12-31T23:00:00+00:00', { crew: null }), 'calabozo', 'antes que pedirle una crew');
 for (const libre of [null, undefined, '2026-12-31T17:00:00+00:00', '2026-12-30T23:00:00+00:00', 'x', 7]) assert.equal(await con(libre), 'entra', String(libre));
});
