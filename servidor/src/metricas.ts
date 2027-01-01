// Los gastos, para la página /metrics/ de la web: solo se le dan a su dueño, que entra con la cuenta del juego. Las claves con las que se
// pregunta a Cloudflare y a Supabase son secretos del Worker y no salen de aquí. No toca el objeto de la zona ni su cupo de filas.
import { informe, type Informe } from '../gastos/datos.ts';
import { type Quien, soloDueno } from './dueno.ts';
import type { Ajustes } from './puerta.ts';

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

let ultimo: { cuando: number; datos: Informe } | null = null;

export async function metricas(peticion: Request, env: AjustesMetricas, quien?: Quien, pedir: typeof informe = informe): Promise<Response> {
 const d = await soloDueno(peticion, env, env.METRICAS_DUENO, ['GET'], quien);
 if (d instanceof Response) return d;
 const ahora = Date.now();
 // se guarda el resultado y no la promesa: un Worker no deja esperar a lo que empezó otra petición
 if (!ultimo || ahora - ultimo.cuando > VALE) {
  const proyecto = /^https:\/\/([a-z]{20})\./.exec(d.url)?.[1] ?? '';
  ultimo = { cuando: ahora, datos: await pedir({ cuenta: env.METRICAS_CUENTA ?? '', cloudflare: env.METRICAS_CLOUDFLARE ?? '', proyecto, supabase: env.METRICAS_SUPABASE ?? '' }, ahora) };
 }
 return Response.json(ultimo.datos, { headers: d.cabeceras });
}
