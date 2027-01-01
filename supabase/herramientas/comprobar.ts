// Comprueba el proyecto de Supabase de verdad con dos cuentas de prueba (de correo y contraseña, que solo existen para esto): que
// cada cual solo toca lo suyo, que sin pagar no hay aspecto, que la racha no se puede inflar y que el servidor acepta sus tokens.
//   SUPABASE_URL=… SUPABASE_CLAVE=… CUENTA_A=correo:contraseña CUENTA_B=correo:contraseña \
//     node --experimental-strip-types supabase/herramientas/comprobar.ts
// Ninguna de las dos puede estar en `administradores`. Con CUENTA_ADMIN, una tercera que sí lo esté (solo en un proyecto de pruebas), se
// comprueba además que esa lee los perfiles de todos y sigue sin poder cambiarlos.
// Antes de empezar, las dos cuentas tienen que estar sin apodo, sin pago y sin racha (lo deja así al acabar, salvo el apodo).
import assert from 'node:assert/strict';
import { Cuentas } from '../../servidor/src/cuenta.ts';
import { comprobarBocetos } from './bocetos.ts';

const { SUPABASE_URL: URL_ = '', SUPABASE_CLAVE: CLAVE = '', CUENTA_A = '', CUENTA_B = '', CUENTA_ADMIN = '' } = process.env;
if (!URL_ || !CLAVE || !CUENTA_A || !CUENTA_B) throw new Error('Faltan SUPABASE_URL, SUPABASE_CLAVE, CUENTA_A o CUENTA_B');

type Sesion = { token: string; id: string };
async function entrar(cuenta: string): Promise<Sesion> {
 const [email, ...resto] = cuenta.split(':');
 const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: CLAVE, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: resto.join(':') }) });
 const x = await r.json() as { access_token?: string; user?: { id: string } };
 assert.ok(r.ok && x.access_token && x.user, `no se ha podido entrar con ${email}`);
 return { token: x.access_token, id: x.user.id };
}
/** Una llamada a la base con el token de `s` (o sin sesión): el estado y lo que contesta. */
async function base(s: Sesion | null, ruta: string, init: { method?: string; body?: unknown } = {}) {
 const r = await fetch(`${URL_}/rest/v1/${ruta}`, { method: init.method ?? 'GET', body: init.body === undefined ? undefined : JSON.stringify(init.body),
  headers: { apikey: CLAVE, 'content-type': 'application/json', prefer: 'return=representation', ...(s && { authorization: `Bearer ${s.token}` }) } });
 const texto = await r.text();
 return { estado: r.status, datos: texto ? JSON.parse(texto) : null };
}
const paso = (texto: string) => console.log('✓', texto);

const a = await entrar(CUENTA_A), b = await entrar(CUENTA_B), apodo = 'prueba_' + Math.floor(Math.random() * 1e6);
const cuentas = new Cuentas({ url: URL_, clave: CLAVE });

assert.deepEqual(await cuentas.comprobar(a.token).then(x => x?.id), a.id);
assert.equal(await cuentas.comprobar(a.token.slice(0, -3) + 'abc'), null);
paso('el servidor reconoce el token de verdad y rechaza uno retocado');

let mio = await base(a, 'perfiles?select=*');
assert.equal(mio.estado, 200);
assert.equal(mio.datos.length, 1, 'cada cual solo ve su fila');
assert.equal(mio.datos[0].id, a.id);
assert.deepEqual(await cuentas.entrar(a.token), { si: false, motivo: 'cuenta' });
paso('el perfil nace con la cuenta, solo se ve el propio y sin apodo no se entra');

for (const malo of ['ab', 'con espacio', 'x'.repeat(17), 'ñandú', '<b>hola</b>'])
 assert.equal((await base(a, `perfiles?id=eq.${a.id}`, { method: 'PATCH', body: { apodo: malo } })).estado, 400, malo);
assert.equal((await base(a, `perfiles?id=eq.${a.id}`, { method: 'PATCH', body: { apodo } })).estado, 200);
assert.equal((await base(b, `perfiles?id=eq.${b.id}`, { method: 'PATCH', body: { apodo: apodo.toUpperCase() } })).estado, 409, 'el mismo apodo con otras mayúsculas');
assert.equal((await base(b, `perfiles?id=eq.${b.id}`, { method: 'PATCH', body: { apodo: apodo + 'b' } })).estado, 200);
paso('el apodo: de 3 a 16 letras, números o _, y único sin mirar mayúsculas');

assert.deepEqual((await base(b, `perfiles?id=eq.${a.id}`, { method: 'PATCH', body: { apodo: 'robado' } })).datos, [], 'no cambia el de otro');
assert.deepEqual((await base(b, `perfiles?id=eq.${a.id}&select=apodo`)).datos, [], 'ni lo lee');
for (const campo of [{ pago: true }, { record: 999 }, { racha: 999 }, { id: b.id }, { detenciones: 0 }, { castigado_hasta: null }])
 assert.equal((await base(a, `perfiles?id=eq.${a.id}`, { method: 'PATCH', body: campo })).estado, 403, JSON.stringify(campo));
assert.equal((await base(a, 'perfiles', { method: 'POST', body: { id: a.id } })).estado, 403);
assert.equal((await base(a, `perfiles?id=eq.${a.id}`, { method: 'DELETE' })).estado, 403);
assert.equal((await base(a, `perfiles?id=eq.${a.id}`, { method: 'PATCH', body: { aspecto: '120' } })).estado, 400, 'sin pagar no hay aspecto');
paso('nadie toca lo de otro, ni su pago, ni su récord; sin pagar no se guarda un aspecto');

for (const s of [a, b]) {
 assert.deepEqual((await base(s, 'perfiles?select=id')).datos, [{ id: s.id }], 'sin ser administradora, cada cuenta ve solo su fila');
 assert.deepEqual(await base(s, 'rpc/es_admin', { method: 'POST', body: {} }), { estado: 200, datos: false });
 assert.equal((await base(s, 'administradores?select=id')).estado, 403, 'la lista de administradores no se lee');
 assert.equal((await base(s, 'administradores', { method: 'POST', body: { id: s.id } })).estado, 403, 'ni se apunta nadie');
}
paso('quien no administra ve solo su perfil, y no puede leer la lista de administradores ni apuntarse');
if (CUENTA_ADMIN) {
 const admin = await entrar(CUENTA_ADMIN), ve = ((await base(admin, 'perfiles?select=id')).datos as { id: string }[]).map(x => x.id);
 for (const s of [admin, a, b]) assert.ok(ve.includes(s.id));
 assert.deepEqual((await base(admin, `perfiles?id=eq.${a.id}`, { method: 'PATCH', body: { apodo: 'robado' } })).datos, [], 'leer no es cambiar');
 paso('quien administra lee los perfiles de todos y no cambia ninguno');
}

for (const ruta of ['perfiles?select=apodo', 'rpc/es_admin', 'rpc/marcador', 'rpc/racha_pieza', 'rpc/racha_perdida']) {
 const r = await base(null, ruta, ruta.startsWith('rpc') ? { method: 'POST', body: {} } : {});
 assert.ok(r.estado === 401 || r.estado === 403 || r.estado === 404, `${ruta} sin sesión: ${r.estado}`);
}
paso('sin sesión no se lee ni se llama nada');

assert.deepEqual((await base(a, 'rpc/racha_pieza', { method: 'POST', body: {} })).datos, [{ racha: 1, record: 1 }]);
assert.deepEqual((await base(a, 'rpc/racha_pieza', { method: 'POST', body: {} })).datos, [{ racha: 1, record: 1 }], 'la segunda, seguida, no cuenta');
assert.equal((await base(a, 'rpc/racha_pieza', { method: 'POST', body: { n: 50 } })).estado, 404, 'no admite un número');
const lista = (await base(b, 'rpc/marcador', { method: 'POST', body: {} })).datos as { puesto: number; apodo: string; record: number; yo: boolean }[];
assert.deepEqual(lista.find(x => x.apodo === apodo), { puesto: lista.find(x => x.apodo === apodo)!.puesto, apodo, record: 1, yo: false });
assert.deepEqual(Object.keys(lista[0]).sort(), ['apodo', 'puesto', 'record', 'yo'], 'ni correo ni id');
assert.ok(!lista.some(x => x.yo), 'quien no tiene récord no sale');
assert.equal((await base(a, 'rpc/racha_perdida', { method: 'POST', body: {} })).estado, 204);
mio = await base(a, 'perfiles?select=racha,record');
assert.deepEqual(mio.datos, [{ racha: 0, record: 1 }]);
paso('la racha sube de una en una y con espera, al perderla queda el récord, y el marcador solo da apodo y récord');

const calabozo = async () => (await base(a, 'perfiles?select=detenciones,castigado_hasta')).datos as { detenciones: number; castigado_hasta: string | null }[];
assert.deepEqual(await calabozo(), [{ detenciones: 0, castigado_hasta: null }], 'perder la racha sin que te cojan no cuenta');
for (const n of [1, 2]) {
 assert.equal((await base(a, 'rpc/racha_perdida', { method: 'POST', body: { detenido: true } })).estado, 204);
 assert.deepEqual(await calabozo(), [{ detenciones: n, castigado_hasta: null }]);
}
paso('las detenciones se cuentan aparte, y a la segunda aún se juega');

assert.deepEqual(await cuentas.entrar(a.token), { si: false, motivo: 'crew' });
assert.equal((await base(a, `perfiles?id=eq.${a.id}`, { method: 'PATCH', body: { crew: 'zero' } })).estado, 200);
assert.deepEqual(await cuentas.entrar(a.token), { si: true, autor: 'u:' + a.id, apodo, aspecto: '', crew: 'zero' });
paso('con apodo y crew, el servidor deja entrar');

const tutorial = async () => (await base(a, 'perfiles?select=tutorial')).datos;
assert.deepEqual(await tutorial(), [{ tutorial: false }], 'una cuenta nueva empieza sin él');
assert.equal((await base(a, `perfiles?id=eq.${a.id}`, { method: 'PATCH', body: { tutorial: true } })).estado, 200);
assert.deepEqual(await tutorial(), [{ tutorial: true }]);
paso('el tutorial se apunta en la cuenta propia');

assert.equal((await base(a, 'rpc/racha_perdida', { method: 'POST', body: { detenido: true } })).estado, 204);
const fin = Date.parse((await calabozo())[0].castigado_hasta!);
assert.equal(new Intl.DateTimeFormat('es', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(fin), '00:00');
assert.ok(fin > Date.now() && fin - Date.now() <= 25 * 3_600_000);
assert.deepEqual(await cuentas.entrar(a.token), { si: false, motivo: 'calabozo' });
paso('a la tercera, al calabozo hasta la medianoche de Madrid, y el servidor no deja entrar');

await comprobarBocetos((quien, ruta, init) => base(quien && { a, b }[quien], ruta, init), a.id, paso);
console.log("\nTodo bien.");
