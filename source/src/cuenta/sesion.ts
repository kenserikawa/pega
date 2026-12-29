// La sesión de la cuenta, que da Supabase: se entra con Google, se guarda en este navegador y se renueva sola. Sin la librería de
// Supabase: son cuatro llamadas. El token no se enseña nunca: ni en la página, ni en la consola, ni en un error.

/** `token`: el que se manda al servidor y a la base. `renueva`: con el que se pide otro. `caduca`: cuándo deja de valer el token (ms). */
export type Sesion = { token: string; renueva: string; caduca: number; id: string };
export type Entorno = {
 /** https://<proyecto>.supabase.co y su clave publicable, que es pública. */
 url: string; clave: string;
 /** Donde se guarda la sesión, y donde se guarda lo que solo vale durante la ida y vuelta a Google. */
 almacen: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
 temporal: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
 /** Los nombres con los que se guardan. */
 nombre: string;
 traer: (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
 ahora: () => number;
 azar: (bytes: Uint8Array) => Uint8Array;
 resumir: (texto: string) => Promise<ArrayBuffer>;
};

/** Con menos que esto por delante, el token se renueva antes de usarlo. */
const MARGEN_MS = 60_000;
const UUID = /^[0-9a-f-]{36}$/;

const base64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const esTexto = (x: unknown): x is string => typeof x === 'string' && x.length > 0;

function leer(texto: string | null | undefined): Sesion | null {
 try {
  const x = JSON.parse(texto ?? 'null') as Partial<Sesion> | null;
  return x && esTexto(x.token) && esTexto(x.renueva) && typeof x.caduca === 'number' && esTexto(x.id) && UUID.test(x.id) ? { token: x.token, renueva: x.renueva, caduca: x.caduca, id: x.id } : null;
 } catch { return null; }
}

export class Cuenta {
 /** Cada vez que se entra o se sale, también desde otra pestaña. */
 alCambiar: (dentro: boolean) => void = () => {};
 private e: Entorno;
 private sesion: Sesion | null;
 private renovando: Promise<string | null> | null = null;

 constructor(e: Entorno) {
  this.e = { ...e, url: e.url.replace(/\/+$/, '') };
  this.sesion = this.guardada();
 }

 get dentro(): boolean { return this.sesion !== null; }
 /** El de la cuenta: no dice nada de quién es. */
 get id(): string | null { return this.sesion?.id ?? null; }

 /** La dirección de Google a la que hay que ir. `vuelta`: la página a la que se vuelve, sin `#`. */
 async irAGoogle(vuelta: string): Promise<string> {
  const secreto = base64url(this.e.azar(new Uint8Array(48)));
  try { this.e.temporal?.setItem(this.e.nombre + ':ida', secreto); } catch { /* sin él no se podrá terminar: se verá al volver */ }
  const reto = base64url(new Uint8Array(await this.e.resumir(secreto)));
  const q = new URLSearchParams({ provider: 'google', redirect_to: vuelta, code_challenge: reto, code_challenge_method: 's256' });
  return `${this.e.url}/auth/v1/authorize?${q}`;
 }

 /**
  * Al cargar la página: si se vuelve de Google, termina de entrar. Devuelve la dirección sin lo que trajo (para quitarlo de la barra) y si ha
  * fallado; null si no se volvía de ningún sitio.
  */
 async volver(direccion: string): Promise<{ limpia: string; fallo: boolean } | null> {
  const url = new URL(direccion), codigo = url.searchParams.get('code'), error = url.searchParams.get('error');
  const nombre = this.e.nombre + ':ida';
  let secreto: string | null = null;
  try { secreto = this.e.temporal?.getItem(nombre) ?? null; } catch { /* no deja leer */ }
  // sin haber salido de aquí hacia Google, ese ?code= no es nuestro
  if (!secreto || (!codigo && !error)) return null;
  try { this.e.temporal?.removeItem(nombre); } catch { /* da igual */ }
  for (const k of ['code', 'error', 'error_code', 'error_description']) url.searchParams.delete(k);
  const limpia = url.href;
  if (!codigo) return { limpia, fallo: true };
  try {
   const r = await this.pedir('pkce', { auth_code: codigo, code_verifier: secreto });
   return { limpia, fallo: !r };
  } catch { return { limpia, fallo: true }; }
 }

 /** Uno que vale al menos un minuto más; null si no hay sesión o ya no se puede renovar (entonces se sale). Lanza si no hay red. */
 async token(): Promise<string | null> {
  // otra pestaña puede haberla renovado, o cerrado
  this.poner(this.guardada(), false);
  const s = this.sesion;
  if (!s) return null;
  if (s.caduca - this.e.ahora() > MARGEN_MS) return s.token;
  return this.renovando ??= this.pedir('refresh_token', { refresh_token: s.renueva }).finally(() => { this.renovando = null; });
 }

 /** Cierra la sesión aquí; a Supabase se le avisa, pero no se espera a que conteste. */
 salir(): void {
  const s = this.sesion;
  this.poner(null, true);
  if (s) void this.e.traer(`${this.e.url}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: this.e.clave, authorization: `Bearer ${s.token}` } }).catch(() => {});
 }

 /** Otra pestaña ha entrado o salido. */
 mirar(): void { this.poner(this.guardada(), false); }

 /** Pide una sesión y la guarda. null si Supabase dice que no (y se sale); lanza si no contesta. */
 private async pedir(como: 'pkce' | 'refresh_token', cuerpo: Record<string, string>): Promise<string | null> {
  const r = await this.e.traer(`${this.e.url}/auth/v1/token?grant_type=${como}`, { method: 'POST', headers: { apikey: this.e.clave, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  // 5xx o 429: no es que la sesión no valga
  if (!r.ok && (r.status >= 500 || r.status === 429)) throw new Error('Supabase no contesta');
  const x = r.ok ? await r.json() as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown; user?: { id?: unknown } } : null;
  const s = x && esTexto(x.access_token) && esTexto(x.refresh_token) && typeof x.expires_in === 'number' && esTexto(x.user?.id) && UUID.test(x.user.id)
   ? { token: x.access_token, renueva: x.refresh_token, caduca: this.e.ahora() + x.expires_in * 1000, id: x.user.id } : null;
  this.poner(s, true);
  return s?.token ?? null;
 }

 private guardada(): Sesion | null {
  try { return leer(this.e.almacen?.getItem(this.e.nombre)); } catch { return this.sesion ?? null; }
 }

 private poner(s: Sesion | null, guardar: boolean) {
  const antes = this.sesion;
  this.sesion = s;
  if (guardar) {
   try { if (s) this.e.almacen?.setItem(this.e.nombre, JSON.stringify(s)); else this.e.almacen?.removeItem(this.e.nombre); } catch { /* vale hasta recargar */ }
  }
  if ((antes === null) !== (s === null) || antes?.id !== s?.id) this.alCambiar(s !== null);
 }
}
