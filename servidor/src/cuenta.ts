// Quién es el que llega: comprueba el token que le dio Supabase al navegador y lee su perfil. Sin la librería de Supabase: la firma
// se comprueba con las claves públicas del proyecto, y nada de esto guarda secretos. Aparte de Cloudflare, para poder probarlo.
import { esApodo } from '../../source/src/comun/apodo.ts';
import { aspectoLimpio } from '../../source/src/comun/aspecto.ts';
import { crewActiva } from '../../source/src/comun/crews.ts';

/** `autor`: con lo que se firma lo que se pinta. `aspecto`: lo que lleva puesto, ya comprobado. `apodo`: su nombre para los demás. `crew`: la suya, que está en juego. */
export type Entrada = { si: true; autor: string; apodo: string; aspecto: string; crew: string } | { si: false; motivo: 'cuenta' | 'invitado' | 'crew' | 'calabozo' };
export type Opciones = {
 /** https://<proyecto>.supabase.co, sin barra al final. */
 url: string;
 /** La clave publicable: la pide Supabase en cada llamada, y es pública. */
 clave: string;
 /** Correos que pueden entrar; vacía, cualquiera con cuenta. */
 invitados?: string[];
 traer?: (url: string, init?: { headers?: Record<string, string> }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;
 ahora?: () => number;
};
type Jwk = JsonWebKey & { kid?: string };

/** Supabase las cambia de tarde en tarde y avisa con 20 minutos: se vuelven a pedir pasado este rato, o antes si llega una que no se conoce. */
const CLAVES_MS = 10 * 60_000, OTRA_VEZ_MS = 60_000;
const FIRMAS: Record<string, { importar: object; verificar: object }> = {
 ES256: { importar: { name: 'ECDSA', namedCurve: 'P-256' }, verificar: { name: 'ECDSA', hash: 'SHA-256' } },
 RS256: { importar: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, verificar: { name: 'RSASSA-PKCS1-v1_5' } },
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_TOKEN = 8192;

function deBase64Url(texto: string): Uint8Array | null {
 try { return Uint8Array.from(atob(texto.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); } catch { return null; }
}
function objeto(parte: string): Record<string, unknown> | null {
 const bytes = deBase64Url(parte);
 if (!bytes) return null;
 try {
  const x: unknown = JSON.parse(new TextDecoder().decode(bytes));
  return typeof x === 'object' && x !== null && !Array.isArray(x) ? x as Record<string, unknown> : null;
 } catch { return null; }
}

export const correos = (lista = ''): string[] => lista.split(',').map(c => c.trim().toLowerCase()).filter(Boolean);

export class Cuentas {
 private o: Required<Opciones>;
 private claves: { jwk: Jwk[]; cuando: number } | null = null;

 constructor(o: Opciones) {
  this.o = { invitados: [], traer: (u, i) => fetch(u, i), ahora: () => Date.now(), ...o, url: o.url.replace(/\/+$/, '') };
 }

 /** Lanza si no se ha podido preguntar a Supabase: que vuelva a intentarlo, no es culpa suya. */
 async entrar(token: string): Promise<Entrada> {
  const quien = await this.comprobar(token);
  if (!quien) return { si: false, motivo: 'cuenta' };
  const { invitados } = this.o;
  if (invitados.length && !invitados.includes(quien.correo)) return { si: false, motivo: 'invitado' };
  // con su propio token: la base solo le deja leer lo suyo
  const r = await this.o.traer(`${this.o.url}/rest/v1/perfiles?select=apodo,aspecto,crew,castigado_hasta&id=eq.${quien.id}`, { headers: { apikey: this.o.clave, authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error('no se ha podido leer el perfil');
  const filas = await r.json(), perfil = Array.isArray(filas) ? filas[0] as { apodo?: unknown; aspecto?: unknown; crew?: unknown; castigado_hasta?: unknown } | undefined : undefined;
  // sin apodo todavía no ha terminado de registrarse
  if (!perfil || !esApodo(perfil.apodo)) return { si: false, motivo: 'cuenta' };
  // tres detenciones en el día: hasta la medianoche de Madrid, la hora que ha puesto la base
  if (typeof perfil.castigado_hasta === 'string' && Date.parse(perfil.castigado_hasta) > this.o.ahora()) return { si: false, motivo: 'calabozo' };
  const crew = crewActiva(perfil.crew);
  return crew ? { si: true, autor: 'u:' + quien.id, apodo: perfil.apodo, aspecto: aspectoLimpio(perfil.aspecto), crew: crew.id } : { si: false, motivo: 'crew' };
 }

 /** De quién es el token, si lo ha firmado este proyecto y sigue valiendo; null si no. */
 async comprobar(token: string): Promise<{ id: string; correo: string } | null> {
  const partes = token.length <= MAX_TOKEN ? token.split('.') : [];
  if (partes.length !== 3) return null;
  const cabecera = objeto(partes[0]), datos = objeto(partes[1]), firma = deBase64Url(partes[2]);
  const como = FIRMAS[String(cabecera?.alg)];
  if (!cabecera || !datos || !firma || !como || typeof cabecera.kid !== 'string') return null;
  const jwk = await this.clave(cabecera.kid);
  if (!jwk || (jwk.alg && jwk.alg !== cabecera.alg)) return null;
  let vale = false;
  try {
   const clave = await crypto.subtle.importKey('jwk', { ...jwk, key_ops: ['verify'] }, como.importar as AlgorithmIdentifier, false, ['verify']);
   vale = await crypto.subtle.verify(como.verificar as AlgorithmIdentifier, clave, firma, new TextEncoder().encode(`${partes[0]}.${partes[1]}`));
  } catch { return null; }
  const { iss, aud, exp, sub, role, email, is_anonymous } = datos, para = Array.isArray(aud) ? aud : [aud];
  if (!vale || iss !== `${this.o.url}/auth/v1` || !para.includes('authenticated') || role !== 'authenticated' || is_anonymous === true) return null;
  if (typeof exp !== 'number' || exp * 1000 <= this.o.ahora() || typeof sub !== 'string' || !UUID.test(sub)) return null;
  return { id: sub, correo: typeof email === 'string' ? email.toLowerCase() : '' };
 }

 private async clave(kid: string): Promise<Jwk | null> {
  const ahora = this.o.ahora(), hay = this.claves?.jwk.find(k => k.kid === kid);
  if (this.claves && ahora - this.claves.cuando < (hay ? CLAVES_MS : OTRA_VEZ_MS)) return hay ?? null;
  const r = await this.o.traer(`${this.o.url}/auth/v1/.well-known/jwks.json`);
  if (!r.ok) throw new Error('no se han podido leer las claves');
  const x = await r.json() as { keys?: unknown };
  this.claves = { jwk: Array.isArray(x.keys) ? x.keys as Jwk[] : [], cuando: ahora };
  return this.claves.jwk.find(k => k.kid === kid) ?? null;
 }
}
