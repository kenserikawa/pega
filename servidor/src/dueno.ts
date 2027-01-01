// La puerta de las páginas que son solo del dueño (los gastos y la moderación): de qué web se viene, qué se puede pedir y de quién es la
// cuenta. Se compara el id de la cuenta en Supabase y no el correo: no se puede imitar ni cambia.
import { Cuentas } from './cuenta.ts';
import { type Ajustes, origenVale } from './puerta.ts';

/** Quién es el del token; null si no vale. Lanza si no se puede comprobar. */
export type Quien = (token: string) => Promise<{ id: string } | null>;
/** `decir`: una respuesta de texto que la página puede leer. `token`: el suyo, para preguntar a Supabase en su nombre. */
export type Dentro = { token: string; url: string; clave: string; cabeceras: Record<string, string>; decir: (status: number, texto: string) => Response };

let cuentas: Cuentas | null = null;

/** Lo que hay que contestar a quien no puede pasar, o con qué seguir si es el dueño. Sin `dueno`, la página no existe. */
export async function soloDueno(peticion: Request, env: Ajustes, dueno: string | undefined, metodos: string[], quien?: Quien): Promise<Response | Dentro> {
 const origen = peticion.headers.get('origin') ?? '';
 const { SUPABASE_URL: url, SUPABASE_CLAVE: clave } = env;
 if (!dueno || !url || !clave) return new Response('No existe', { status: 404 });
 if (!origenVale(origen, env.ORIGENES)) return new Response('Origen no permitido', { status: 403 });
 const cabeceras = { 'access-control-allow-origin': origen, vary: 'Origin', 'cache-control': 'no-store' };
 const decir = (status: number, texto: string) => new Response(texto, { status, headers: cabeceras });
 if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cabeceras, 'access-control-allow-headers': 'authorization', 'access-control-max-age': '86400' } });
 if (!metodos.includes(peticion.method)) return decir(405, `Solo ${metodos.join(' o ')}`);
 const token = /^Bearer (.+)$/.exec(peticion.headers.get('authorization') ?? '')?.[1];
 if (!token) return decir(401, 'Hay que entrar');
 try {
  const el = await (quien ?? (t => (cuentas ??= new Cuentas({ url, clave })).comprobar(t)))(token);
  if (!el) return decir(401, 'Hay que entrar');
  if (el.id !== dueno) return decir(403, 'No es tuyo');
 } catch { return decir(503, 'Supabase no contesta'); }
 return { token, url: url.replace(/\/+$/, ''), clave, cabeceras, decir };
}
