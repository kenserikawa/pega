// Las llamadas a la base de Supabase, con el token de la sesión. Nada de esto puede parar el juego: si no se puede, null.
export type Base = {
 url: string; clave: string;
 /** El de la sesión; null si no la hay. */
 token: () => Promise<string | null>;
 traer: (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
};

/** null si no hay sesión o no hay red. */
export async function llamar(b: Base, method: string, ruta: string, cuerpo?: unknown) {
 try {
  const token = await b.token();
  if (!token) return null;
  return await b.traer(`${b.url.replace(/\/+$/, '')}/rest/v1/${ruta}`, { method, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
   headers: { apikey: b.clave, authorization: `Bearer ${token}`, 'content-type': 'application/json' } });
 } catch { return null; }
}
