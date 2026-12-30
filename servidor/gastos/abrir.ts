// La página de gastos, solo en este ordenador: npm run gastos (con -- --demo, cifras inventadas). Las claves se quedan aquí: a la
// página solo le llegan los números.
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { type Claves, deMentira, type Informe, informe, leerClaves } from './datos.ts';

const PUERTO = Number(process.env.PUERTO ?? 8790), DEMO = process.argv.includes('--demo');
const FICHERO = join(homedir(), '.config/paint-and-run/gastos.env');
const PLANTILLA = `# Para «npm run gastos». No se suben a ningún sitio. Cómo crearlas: README, «Gastos del online».
# Opcionales: sin ellas se usa la sesión de wrangler, la de desplegar el servidor.
CLOUDFLARE_CUENTA=
CLOUDFLARE_TOKEN=
# Sin ella no sale lo de Supabase.
SUPABASE_TOKEN=
`;
const VALE = 60_000; // lo que se aprovecha una respuesta, por si se recarga mucho

if (!DEMO) {
 mkdirSync(dirname(FICHERO), { recursive: true, mode: 0o700 });
 try { writeFileSync(FICHERO, PLANTILLA, { mode: 0o600, flag: 'wx' }); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
}

/** Se leen cada vez: tras rellenar el fichero basta con recargar la página. */
function claves(): Claves {
 if (DEMO) return { cuenta: 'demo', cloudflare: 'demo', proyecto: 'demo', supabase: 'demo' };
 const x = leerClaves(readFileSync(FICHERO, 'utf8'));
 const proyecto = /https:\/\/([a-z]{20})\.supabase\.co/.exec(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'))?.[1] ?? '';
 return { cuenta: x.CLOUDFLARE_CUENTA ?? '', cloudflare: x.CLOUDFLARE_TOKEN ?? '', proyecto, supabase: x.SUPABASE_TOKEN ?? '' };
}

const WRANGLER = fileURLToPath(new URL('../node_modules/.bin/wrangler', import.meta.url));
/** Lo que falte de Cloudflare, de la sesión de wrangler, que renueva sola la clave cuando caduca. Ni se guarda ni sale de aquí. */
async function conSesion(c: Claves): Promise<Claves> {
 if (DEMO || (c.cuenta && c.cloudflare)) return c;
 const w = async (...a: string[]) => JSON.parse((await promisify(execFile)(WRANGLER, a, { timeout: 30_000 })).stdout);
 try {
  const { token } = await w('auth', 'token', '--json') as { token?: string };
  const { accounts = [] } = c.cuenta ? {} : await w('whoami', '--json') as { accounts?: { id: string }[] };
  // con varias no se adivina: hay que decir cuál en el fichero
  return { ...c, cloudflare: c.cloudflare || (token ?? ''), cuenta: c.cuenta || (accounts.length === 1 ? accounts[0].id : '') };
 } catch { return c; } // el error de execFile no se enseña
}

let ultimo: { con: string; cuando: number; datos: Promise<Informe> } | null = null;
function datos(): Promise<Informe> {
 const c = claves(), con = JSON.stringify(c), ahora = Date.now();
 if (!ultimo || ultimo.con !== con || ahora - ultimo.cuando > VALE) ultimo = { con, cuando: ahora, datos: conSesion(c).then(x => informe(x, ahora, DEMO ? deMentira(ahora) : fetch)) };
 return ultimo.datos;
}

const web = (fichero: string) => readFileSync(new URL(`../../metrics/${fichero}`, import.meta.url), 'utf8');
const servidor = createServer(async (p, r) => {
 const responder = (estado: number, tipo: string, cuerpo: string) => r.writeHead(estado, { 'content-type': `${tipo}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(cuerpo);
 // otra web podría apuntar su dominio a este ordenador para leer la respuesta
 if (![`localhost:${PUERTO}`, `127.0.0.1:${PUERTO}`].includes(p.headers.host ?? '')) return responder(403, 'text/plain', 'Solo desde este ordenador');
 try {
  if (p.url === '/') return responder(200, 'text/html', web('index.html').replace('<html', '<html data-local'));
  if (p.url === '/metricas.js') return responder(200, 'text/javascript', web('metricas.js'));
  if (p.url === '/datos') return responder(200, 'application/json', JSON.stringify({ ...await datos(), demo: DEMO, fichero: FICHERO }));
  return responder(404, 'text/plain', 'No existe');
 } catch (e) { return responder(500, 'text/plain', (e as Error).message); }
});
servidor.on('error', e => { console.error((e as NodeJS.ErrnoException).code === 'EADDRINUSE' ? `El puerto ${PUERTO} está ocupado. Prueba con PUERTO=8791 npm run gastos` : e.message); process.exit(1); });
servidor.listen(PUERTO, '127.0.0.1', () => console.log(`Gastos del online: http://localhost:${PUERTO}${DEMO ? '  (cifras inventadas)' : `\nClaves: ${FICHERO}`}\nCtrl+C para cerrar`));
