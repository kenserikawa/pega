// La página de gastos: que sume bien lo que cuentan Cloudflare y Supabase, y que un fallo no parezca gasto cero.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Claves, CUANTOS, deMentira, informe, leerClaves, ocupado } from '../gastos/datos.ts';

const AHORA = Date.UTC(2026, 11, 30, 18), CLAVES: Claves = { cuenta: 'c', cloudflare: 'secreto-cf', proyecto: 'p', supabase: 'secreto-sb' };
const cuenta = (x = {}) => ({ data: { viewer: { accounts: [{ invocaciones: [], periodicas: [], worker: [], guardado: [], ...x }] } } });
const red = (cf: (desde: string) => Response, sb = () => Response.json([{ bytes: 1e6, activos: 2 }])) => (async (url: string, init: { body: string }) =>
 (url.includes('supabase') ? sb() : cf(JSON.parse(init.body).variables.desde))) as unknown as typeof fetch;

test('suma por día, y lo de hoy es solo lo de hoy', async () => {
 const fila = (date: string, requests: number) => ({ dimensions: { date }, sum: { requests } });
 const r = await informe(CLAVES, AHORA, red(() => Response.json(cuenta({ invocaciones: [fila('2026-12-30', 5), fila('2026-12-29', 100), fila('2026-12-30', 7)],
  periodicas: [{ dimensions: { date: '2026-12-30' }, sum: { rowsRead: 3, rowsWritten: 4, duration: 1.5 } }] }))));
 assert.ok('ok' in r.cloudflare && 'ok' in r.supabase);
 const { dias, diarias } = r.cloudflare.ok;
 assert.equal(dias.length, CUANTOS);
 assert.deepEqual([dias[0], dias.at(-1)], ['2026-12-01', '2026-12-30']);
 assert.deepEqual(diarias.map(m => [m.id, m.usado]), [['mensajes', 12], ['escritas', 4], ['leidas', 3], ['activo', 1.5], ['entradas', 0]]);
 assert.equal(diarias[0].dias.at(-2), 100);
 assert.equal(r.reinicio, Date.UTC(2026, 11, 31));
});
test('lo guardado: lo último de cada espacio, sumado', () => {
 const f = (date: string, namespaceId: string, storedBytes: number) => ({ dimensions: { date, namespaceId }, max: { storedBytes } });
 assert.equal(ocupado([f('2026-12-29', 'a', 900), f('2026-12-30', 'a', 100), f('2026-12-29', 'b', 20)]), 120);
 assert.equal(ocupado([]), 0);
});
test('un fallo se dice, no sale como cero, y no se lleva por delante lo otro', async () => {
 for (const [cf, dice] of [[() => Response.json({ data: null, errors: [{ message: 'not authorized' }] }), /not authorized/], [() => new Response('', { status: 403 }), /permiso/],
  [() => Response.json({ data: { viewer: { accounts: [] } } }), /CLOUDFLARE_CUENTA/], [() => { throw new Error('secreto-cf'); }, /^Cloudflare no contesta$/]] as [() => Response, RegExp][]) {
  const r = await informe(CLAVES, AHORA, red(cf));
  assert.ok('error' in r.cloudflare && 'ok' in r.supabase);
  assert.match(r.cloudflare.error, dice);
 }
 const r = await informe(CLAVES, AHORA, red(() => Response.json(cuenta()), () => Response.json({ raro: 1 })));
 assert.ok('ok' in r.cloudflare && 'error' in r.supabase);
});
test('si no deja mirar 30 días atrás, sale lo de hoy y se avisa', async () => {
 const r = await informe(CLAVES, AHORA, red(desde => Response.json(desde === '2026-12-30' ? cuenta() : { errors: [{ message: 'too old' }] })));
 assert.ok('ok' in r.cloudflare);
 assert.deepEqual(r.cloudflare.ok.dias, ['2026-12-30']);
 assert.match(r.cloudflare.ok.aviso ?? '', /too old/);
});
test('sin claves no se llama a nadie, y las claves no van en el informe', async () => {
 const nadie = (() => { throw new Error('no debía llamar'); }) as unknown as typeof fetch;
 const r = await informe({ ...CLAVES, cloudflare: '', supabase: '' }, AHORA, nadie);
 assert.ok('falta' in r.cloudflare && 'falta' in r.supabase);
 assert.doesNotMatch(JSON.stringify(await informe(CLAVES, AHORA, deMentira(AHORA))), /secreto/);
});
test('el fichero de claves', () => assert.deepEqual(leerClaves('# A=1\nCLOUDFLARE_CUENTA = abc \nSUPABASE_TOKEN="x=y"\n\nVACIA='), { CLOUDFLARE_CUENTA: 'abc', SUPABASE_TOKEN: 'x=y', VACIA: '' }));
