// La ventana al directo, para la página /moderacion/ de la web: quién está conectado, lo que ha pintado, y echar, vetar o quitar. Solo para
// el dueño (dueno.ts). Al revés que los gastos, esta sí pregunta al objeto de la zona: por eso lo de hace un momento se aprovecha.
import { type Barrio, type Conectado, hash } from './barrio.ts';
import { type Dentro, type Quien, soloDueno } from './dueno.ts';
import { olvidarPanel } from './panel.ts';
import type { Ajustes } from './puerta.ts';

export type AjustesModeracion = Ajustes & {
 /** El id de su cuenta en Supabase. Aparte de METRICAS_DUENO, para poder quitar uno sin el otro. Sin él, esto no existe. */
 MODERACION_DUENO?: string;
};
export const RUTA = '/moderacion';
/** Las del objeto. Desde fuera no se llega a ellas: el Worker solo deja pasar la de la zona (puerta.ts). */
const DENTRO = '/dentro', ACCION = '/accion', RESUMEN = '/resumen';
const VALE = 5000;
const APODO = /^[A-Za-z0-9_]{1,16}$/;
/** Las rachas que se piden de una vez: más apodos no caben en una dirección. */
const MAX_RACHAS = 200;
const PERFIL = ['apodo', 'racha', 'record', 'crew', 'castigado_hasta', 'creado'] as const;

type Traer = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;
/** `zona`: una petición al objeto. */
export type Con = { zona: (ruta: string, init?: { method: string; body: string }) => Promise<Response>; quien?: Quien; traer?: Traer };
type Lista = { cuando: number; conectados: (Conectado & { racha: number | null })[]; limite: number };

let ultima: Lista | null = null;
/** Lo guardado ya no vale. */
export const olvidar = (): void => { ultima = null; olvidarPanel(); };

/** Con el token del dueño: lo que puede leer de los demás lo decide la base (0005_administradores.sql). */
export async function leerPerfiles(d: Dentro, traer: Traer, pregunta: string): Promise<Record<string, unknown>[]> {
 const r = await traer(`${d.url}/rest/v1/perfiles?${pregunta}`, { headers: { apikey: d.clave, authorization: `Bearer ${d.token}` } });
 const filas = r.ok ? await r.json() : null;
 if (!Array.isArray(filas)) throw new Error('no se han podido leer los perfiles');
 return filas as Record<string, unknown>[];
}

/** La firma entera de la cuenta que se pide borrar; '' si no lo es, y null si se pide otra cosa. */
function cuentaQueBorrar(cuerpo: string): string | null {
 try {
  const x = JSON.parse(cuerpo) as { accion?: unknown; autor?: unknown; id?: unknown } | null;
  return x?.accion !== 'cuenta' ? null : x.id === undefined && typeof x.autor === 'string' && /^[0-9a-f]{64}$/.test(x.autor) ? x.autor : '';
 } catch { return null; }
}
/** En la base (0007_borrar_cuenta.sql), que vuelve a mirar que quien lo pide administra. Si ya no estaba, también vale. */
async function borrarCuenta(d: Dentro, traer: Traer, firma: string): Promise<boolean> {
 try {
  return (await traer(`${d.url}/rest/v1/rpc/cuenta_borrar`, { method: 'POST', headers: { apikey: d.clave, authorization: `Bearer ${d.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ firma }) })).ok;
 } catch { return false; }
}

export async function moderacion(peticion: Request, env: AjustesModeracion, { zona, quien, traer = (u, i) => fetch(u, i) }: Con): Promise<Response> {
 const { search, searchParams } = new URL(peticion.url);
 const d = await soloDueno(peticion, env, env.MODERACION_DUENO, search ? ['GET'] : ['GET', 'POST'], quien);
 if (d instanceof Response) return d;
 const dar = (x: unknown, status = 200) => Response.json(x, { status, headers: d.cabeceras });
 const perfiles = (pregunta: string) => leerPerfiles(d, traer, pregunta);
 const apodo = searchParams.get('apodo'), autor = searchParams.get('autor'), ver = searchParams.get('ver'), cuantas = searchParams.get('cuantas');
 if (apodo !== null) {
  if (!APODO.test(apodo)) return d.decir(400, 'Un apodo solo lleva letras, números y _');
  try {
   const filas = await perfiles(`apodo=ilike.*${apodo}*&select=${PERFIL.join()},id&limit=10`);
   // el id de su cuenta no sale de aquí: lo que hace falta para ver lo suyo o vetarle es con qué firma (cuenta.ts)
   return dar({ perfiles: await Promise.all(filas.map(async f => ({ ...Object.fromEntries(PERFIL.map(k => [k, f[k] ?? null])), autor: await hash('u:' + f.id) }))) });
  } catch { return d.decir(503, 'Supabase no contesta'); }
 }
 try {
  if (peticion.method === 'POST') {
   olvidar();
   const body = await peticion.text(), firma = cuentaQueBorrar(body);
   if (firma === '' || (firma && firma === await hash('u:' + env.MODERACION_DUENO))) return dar({ error: firma ? 'Es la tuya' : 'No se entiende' }, 400);
   const r = await zona(ACCION, { method: 'POST', body });
   olvidar(); // por si alguien ha mirado entre medias
   // lo último, la cuenta: si algo falla antes sigue ahí, y se puede repetir
   if (firma && r.ok && !await borrarCuenta(d, traer, firma)) return dar({ error: 'Lo pintado ya está borrado, pero la cuenta no: prueba otra vez' }, 503);
   olvidar();
   return dar(await r.json(), r.status);
  }
  if (autor !== null) {
   const r = await zona(`${DENTRO}?autor=${encodeURIComponent(autor)}`);
   return dar(await r.json(), r.status);
  }
  if (cuantas !== null) {
   const r = await zona(`${DENTRO}?cuantas=${encodeURIComponent(cuantas)}`);
   return dar(await r.json(), r.status);
  }
  if (ver !== null) {
   const r = await zona(`${DENTRO}?${new URLSearchParams({ ver, firmas: searchParams.get('firmas') ?? '' })}`);
   return dar(await r.json(), r.status);
  }
  const ahora = Date.now();
  if (ultima && ahora - ultima.cuando < VALE) return dar(ultima);
  const r = await zona(DENTRO);
  if (!r.ok) throw new Error('la zona no contesta');
  const { conectados, limite } = await r.json() as { conectados: Conectado[]; limite: number };
  const apodos = [...new Set(conectados.map(c => c.apodo))].filter(a => APODO.test(a)).slice(0, MAX_RACHAS);
  const rachas = new Map<unknown, unknown>();
  // quién está no depende de Supabase
  try { if (apodos.length) for (const f of await perfiles(`select=apodo,racha&apodo=in.(${apodos.join()})`)) rachas.set(f.apodo, f.racha); } catch { /* sale sin racha */ }
  ultima = { cuando: ahora, conectados: conectados.map(c => { const racha = rachas.get(c.apodo); return { ...c, racha: typeof racha === 'number' ? racha : null }; }), limite };
  return dar(ultima);
 } catch { return d.decir(503, 'El servidor del juego no contesta'); }
}

/** Dentro del objeto: lo que se contesta al Worker, o null si la petición es de alguien que llega a la calle. Aquí ya no se mira quién pregunta. */
export async function deModeracion(barrio: Barrio, peticion: Request): Promise<Response | null> {
 const { pathname, searchParams } = new URL(peticion.url);
 if (pathname !== DENTRO && pathname !== ACCION && pathname !== RESUMEN) return null;
 try {
  if (pathname === ACCION) {
   let x: unknown = null;
   try { x = JSON.parse(await peticion.text()); } catch { /* no se entiende */ }
   const { estado = 200, ...r } = barrio.moderar(x);
   return Response.json(r, { status: estado });
  }
  if (pathname === RESUMEN) return Response.json(barrio.resumen());
  const autor = searchParams.get('autor'), ver = searchParams.get('ver'), cuantas = searchParams.get('cuantas');
  if (cuantas !== null) {
   const r = barrio.cuantas(cuantas);
   return r === null ? Response.json({ error: 'No se sabe quién es' }, { status: 404 }) : Response.json({ cuantas: r });
  }
  if (ver !== null) {
   const r = barrio.dibujos(ver, searchParams.get('firmas') ?? '');
   return r ? Response.json(r) : Response.json({ error: 'No se entiende' }, { status: 400 });
  }
  if (autor === null) return Response.json(barrio.conectados());
  const r = barrio.pintadas(autor);
  return r ? Response.json(r) : Response.json({ error: 'No se sabe quién es' }, { status: 404 });
 } catch (error) {
  console.error('No se ha podido moderar:', error instanceof Error ? error.message : 'error desconocido');
  return Response.json({ error: 'No se ha podido hacer' }, { status: 503 });
 }
}
