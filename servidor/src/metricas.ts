// Los gastos, para la página /metrics/ de la web: solo se le dan a su dueño, que entra con la cuenta del juego. Las claves con las que se
// pregunta a Cloudflare y a Supabase son secretos del Worker y no salen de aquí. No toca el objeto de la zona ni su cupo de filas.
import { informe, type Informe } from '../gastos/datos.ts';
import { Cuentas } from './cuenta.ts';
import { type Ajustes, origenVale } from './puerta.ts';

export type AjustesMetricas = Ajustes & {
 /** El id de su cuenta en Supabase, y no el correo: no se puede imitar ni cambia. Sin él, esto no existe. */
 METRICAS_DUENO?: string;
 METRICAS_CUENTA?: string;
 /** De solo lectura: Account Analytics. */
 METRICAS_CLOUDFLARE?: string;
 METRICAS_SUPABASE?: string;
};
export const RUTA = '/metricas';
const VALE = 60_000;

let cuentas: Cuentas | null = null, ultimo: { cuando: number; datos: Informe } | null = null;
/** Quién es el del token; null si no vale. Lanza si no se puede comprobar. */
type Quien = (token: string) => Promise<{ id: string } | null>;

export async function metricas(peticion: Request, env: AjustesMetricas, quien?: Quien, pedir: typeof informe = informe): Promise<Response> {
 const origen = peticion.headers.get('origin') ?? '';
 const { METRICAS_DUENO: dueno, SUPABASE_URL: url, SUPABASE_CLAVE: clave } = env;
 if (!dueno || !url || !clave) return new Response('No existe', { status: 404 });
 if (!origenVale(origen, env.ORIGENES)) return new Response('Origen no permitido', { status: 403 });
 const cabeceras = { 'access-control-allow-origin': origen, vary: 'Origin', 'cache-control': 'no-store' };
 const decir = (status: number, texto: string) => new Response(texto, { status, headers: cabeceras });
 if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cabeceras, 'access-control-allow-headers': 'authorization', 'access-control-max-age': '86400' } });
 if (peticion.method !== 'GET') return decir(405, 'Solo GET');
 const token = /^Bearer (.+)$/.exec(peticion.headers.get('authorization') ?? '')?.[1];
 if (!token) return decir(401, 'Hay que entrar');
 try {
  const el = await (quien ?? (t => (cuentas ??= new Cuentas({ url, clave })).comprobar(t)))(token);
  if (!el) return decir(401, 'Hay que entrar');
  if (el.id !== dueno) return decir(403, 'No es tuyo');
 } catch { return decir(503, 'Supabase no contesta'); }
 const ahora = Date.now();
 // se guarda el resultado y no la promesa: un Worker no deja esperar a lo que empezó otra petición
 if (!ultimo || ahora - ultimo.cuando > VALE) {
  const proyecto = /^https:\/\/([a-z]{20})\./.exec(url)?.[1] ?? '';
  ultimo = { cuando: ahora, datos: await pedir({ cuenta: env.METRICAS_CUENTA ?? '', cloudflare: env.METRICAS_CLOUDFLARE ?? '', proyecto, supabase: env.METRICAS_SUPABASE ?? '' }, ahora) };
 }
 return Response.json(ultimo.datos, { headers: cabeceras });
}
