// Lo que lleva gastado el online y cuánto da el plan gratuito. Lo cuentan Cloudflare y Supabase: aquí no se llama al servidor del
// juego, así que mirarlo no gasta cupo. Los topes son de toda la cuenta, y por eso se suma todo lo que haya en ella.

export type Claves = { cuenta: string; cloudflare: string; proyecto: string; supabase: string };
export type Medida = {
 id: string; nombre: string; usado: number; tope: number; unidad: 'n' | 'gbs' | 'bytes';
 /** Desde dónde recorta el propio juego (`TOPE`, en barrio.ts, y `APAGADO`, en vecinos.ts), de 0 a 1. */
 recorta?: { en: number; que: string };
 nota?: string;
};
export type Diaria = Medida & { dias: number[] };
/** Cada parte falla por su lado: sin Supabase se sigue viendo Cloudflare. */
export type Parte<T> = { ok: T } | { error: string } | { falta: string };
export type Informe = {
 cuando: number; reinicio: number;
 cloudflare: Parte<{ dias: string[]; diarias: Diaria[]; guardado: Medida; aviso?: string }>;
 supabase: Parte<Medida[]>;
};

export const DIA = 86_400_000, CUANTOS = 30;
const GB = 1e9, MB = 1e6;
const TRAZOS = 'las marcas nuevas esperan a mañana';

/** Los topes diarios del plan gratuito (developers.cloudflare.com/durable-objects/platform/pricing, mirado el 30-12-2026). */
const DIARIAS: Omit<Diaria, 'usado' | 'dias'>[] = [
 { id: 'mensajes', nombre: 'Mensajes y conexiones', tope: 100_000, unidad: 'n', recorta: { en: 0.8, que: 'se dejan de ver los demás jugadores' }, nota: 'Sin descuento: Cloudflare puede cobrar 20 mensajes como 1, así que el gasto real puede ser menor.' },
 { id: 'escritas', nombre: 'Filas escritas', tope: 100_000, unidad: 'n', recorta: { en: 0.8, que: TRAZOS } },
 { id: 'leidas', nombre: 'Filas leídas', tope: 5_000_000, unidad: 'n', recorta: { en: 0.8, que: 'no entra nadie más' } },
 { id: 'activo', nombre: 'Tiempo activo', tope: 13_000, unidad: 'gbs', nota: 'Memoria por tiempo: con un solo servidor despierto las 24 horas se gastan unos 10.800 GB-s.' },
 { id: 'entradas', nombre: 'Peticiones al Worker', tope: 100_000, unidad: 'n', nota: 'Una por cada intento de conexión.' },
];

export const diaDe = (ms: number) => new Date(ms).toISOString().slice(0, 10);

type Fila = { dimensions: { date: string; namespaceId?: string }; sum?: Record<string, number>; max?: { storedBytes: number } };
type Cuenta = { invocaciones: Fila[]; periodicas: Fila[]; worker: Fila[]; guardado: Fila[] };

const CONSULTA = `query ($cuenta: string!, $desde: Date!, $ayer: Date!) { viewer { accounts(filter: { accountTag: $cuenta }) {
 invocaciones: durableObjectsInvocationsAdaptiveGroups(limit: 1000, filter: { date_geq: $desde }) { dimensions { date } sum { requests } }
 periodicas: durableObjectsPeriodicGroups(limit: 1000, filter: { date_geq: $desde }) { dimensions { date } sum { rowsRead rowsWritten duration } }
 worker: workersInvocationsAdaptive(limit: 1000, filter: { date_geq: $desde }) { dimensions { date } sum { requests } }
 guardado: durableObjectsSqlStorageGroups(limit: 1000, filter: { date_geq: $ayer }) { dimensions { date namespaceId } max { storedBytes } }
} } }`;

const motivo = (estado: number) => (estado === 401 || estado === 403 ? 'no acepta la clave, o le falta permiso' : `ha contestado ${estado}`);

async function pedir(f: typeof fetch, quien: string, url: string, clave: string, cuerpo: unknown): Promise<unknown> {
 let r: Response;
 try {
  r = await f(url, { method: 'POST', headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(20_000) });
 } catch { throw new Error(`${quien} no contesta`); }
 if (!r.ok) throw new Error(`${quien} ${motivo(r.status)}`);
 return r.json();
}

async function cuentaDe(f: typeof fetch, c: Claves, desde: string, ayer: string): Promise<Cuenta> {
 const r = await pedir(f, 'Cloudflare', 'https://api.cloudflare.com/client/v4/graphql', c.cloudflare, { query: CONSULTA, variables: { cuenta: c.cuenta, desde, ayer } }) as
  { data?: { viewer?: { accounts?: Cuenta[] } } | null; errors?: { message: string }[] | null };
 if (r.errors?.length) throw new Error(`Cloudflare: ${r.errors.map(e => e.message).join('; ')}`);
 const cuenta = r.data?.viewer?.accounts?.[0];
 // sin esto, una cuenta mal escrita saldría como gasto cero
 if (!cuenta) throw new Error('Cloudflare no encuentra esa cuenta: revisa CLOUDFLARE_CUENTA');
 return cuenta;
}

const porDia = (dias: string[], filas: Fila[], campo: string) =>
 dias.map(d => filas.reduce((n, f) => (f.dimensions.date === d ? n + (f.sum?.[campo] ?? 0) : n), 0));

/** Lo último que se sabe de cada espacio, sumado. */
export function ocupado(filas: Fila[]): number {
 const ultimo = new Map<string, Fila>();
 for (const f of filas) {
  const id = f.dimensions.namespaceId ?? '', antes = ultimo.get(id);
  if (!antes || f.dimensions.date > antes.dimensions.date) ultimo.set(id, f);
 }
 return [...ultimo.values()].reduce((n, f) => n + (f.max?.storedBytes ?? 0), 0);
}

async function deCloudflare(f: typeof fetch, c: Claves, ahora: number) {
 const hoy = diaDe(ahora), ayer = diaDe(ahora - DIA);
 let dias = Array.from({ length: CUANTOS }, (_, i) => diaDe(ahora - (CUANTOS - 1 - i) * DIA)), aviso: string | undefined, x: Cuenta;
 try { x = await cuentaDe(f, c, dias[0], ayer); } catch (e) {
  // puede que el plan no deje mirar tan atrás: lo de hoy es lo que más importa
  try { x = await cuentaDe(f, c, hoy, ayer); } catch { throw e; }
  dias = [hoy];
  aviso = `No se han podido leer los días anteriores. ${(e as Error).message}`;
 }
 const series: Record<string, number[]> = {
  mensajes: porDia(dias, x.invocaciones, 'requests'), escritas: porDia(dias, x.periodicas, 'rowsWritten'), leidas: porDia(dias, x.periodicas, 'rowsRead'),
  activo: porDia(dias, x.periodicas, 'duration'), entradas: porDia(dias, x.worker, 'requests'),
 };
 return {
  dias, ...(aviso && { aviso }),
  diarias: DIARIAS.map(m => ({ ...m, dias: series[m.id], usado: series[m.id][dias.length - 1] })),
  guardado: { id: 'guardado', nombre: 'Marcas guardadas', usado: ocupado(x.guardado), tope: 5 * GB, unidad: 'bytes' as const },
 };
}

/** La base entera, y las cuentas con alguna sesión usada este mes: es lo más parecido a los «usuarios activos» que cobra Supabase. */
const SQL = `select pg_database_size(current_database())::float8 as bytes,
 (select count(distinct user_id) from auth.sessions where coalesce(refreshed_at at time zone 'utc', created_at) >= date_trunc('month', now()))::int as activos`;

async function deSupabase(f: typeof fetch, c: Claves): Promise<Medida[]> {
 const r = await pedir(f, 'Supabase', `https://api.supabase.com/v1/projects/${c.proyecto}/database/query/read-only`, c.supabase, { query: SQL }) as { bytes: number; activos: number }[];
 const x = Array.isArray(r) ? r[0] : null;
 if (typeof x?.bytes !== 'number' || typeof x.activos !== 'number') throw new Error('Supabase ha contestado algo que no se entiende');
 return [
  { id: 'base', nombre: 'Base de datos', usado: x.bytes, tope: 500 * MB, unidad: 'bytes' },
  { id: 'activos', nombre: 'Usuarios activos este mes', usado: x.activos, tope: 50_000, unidad: 'n', nota: 'Aproximado: cuenta las sesiones que siguen abiertas.' },
 ];
}

const parte = async <T>(p: Promise<T>): Promise<Parte<T>> => p.then(ok => ({ ok }), e => ({ error: (e as Error).message }));

export async function informe(c: Claves, ahora = Date.now(), f: typeof fetch = fetch): Promise<Informe> {
 const [cloudflare, supabase] = await Promise.all([
  c.cuenta && c.cloudflare ? parte(deCloudflare(f, c, ahora)) : { falta: 'CLOUDFLARE_CUENTA y CLOUDFLARE_TOKEN (o iniciar sesión con wrangler login, en servidor/)' },
  c.supabase ? parte(deSupabase(f, c)) : { falta: 'SUPABASE_TOKEN' },
 ]);
 return { cuando: ahora, reinicio: (Math.floor(ahora / DIA) + 1) * DIA, cloudflare, supabase };
}

/** Las líneas NOMBRE=valor de un fichero; con # delante, comentario. */
export function leerClaves(texto: string): Record<string, string> {
 return Object.fromEntries(texto.split('\n').map(l => /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l)).filter(m => m !== null).map(m => [m[1], m[2].replace(/^(["'])(.*)\1$/, '$2')]));
}

/** Respuestas inventadas, para ver la página sin claves. */
export const deMentira = (ahora: number): typeof fetch => (async (url: string | URL | Request) => {
 if (String(url).includes('supabase')) return Response.json([{ bytes: 31e6, activos: 12 }]);
 const dias = Array.from({ length: CUANTOS }, (_, i) => ({ date: diaDe(ahora - (CUANTOS - 1 - i) * DIA), n: i === CUANTOS - 1 ? 0.7 : Math.abs(Math.sin(i * 1.7)) * i / CUANTOS }));
 const filas = (f: (n: number) => Record<string, number>) => dias.map(({ date, n }) => ({ dimensions: { date }, sum: f(n) }));
 return Response.json({ data: { viewer: { accounts: [{
  invocaciones: filas(n => ({ requests: Math.round(n * 120_000) })), worker: filas(n => ({ requests: Math.round(n * 900) })),
  periodicas: filas(n => ({ rowsRead: Math.round(n * 600_000), rowsWritten: Math.round(n * 31_000), duration: n * 6000 })),
  guardado: [{ dimensions: { date: diaDe(ahora), namespaceId: 'a' }, max: { storedBytes: 214e6 } }],
 }] } } });
}) as typeof fetch;
