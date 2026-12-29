// Quién puede llamar a la puerta, antes de decir su clave: aparte de Cloudflare, para poder probarlo.
export type Ajustes = {
 /** Sin ella no entra nadie, salvo con ABIERTO. */
 CLAVE?: string;
 ABIERTO?: string;
 /** Desde qué webs se puede entrar, separadas por comas. */
 ORIGENES?: string;
 /** Con las dos, solo se entra con cuenta (cuenta.ts) y la clave deja de pedirse. La segunda es la clave publicable, que es pública. */
 SUPABASE_URL?: string;
 SUPABASE_CLAVE?: string;
 /** Correos que pueden entrar con su cuenta, separados por comas; sin ella, cualquiera que la tenga. */
 INVITADOS?: string;
};

export const ZONA = 'malasana';
export const MAX_POR_IP = 20;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const IP_LOCAL = ['127.0.0.1', '::1'];

/** Lo que se contesta a una petición que no puede entrar; null si puede. */
export function rechazo(url: string, cabeceras: Headers, { ORIGENES = '' }: Ajustes): { status: number; texto: string } | null {
 if (new URL(url).pathname !== '/' + ZONA) return { status: 404, texto: 'No existe' };
 if (cabeceras.get('upgrade')?.toLowerCase() !== 'websocket') return { status: 426, texto: 'Solo WebSocket' };
 const origen = cabeceras.get('origin') ?? '', origenes = ORIGENES.split(',').map(o => o.trim()).filter(Boolean);
 return origenes.includes(origen) || LOCAL.test(origen) ? null : { status: 403, texto: 'Origen no permitido' };
}

/** Si desde esa IP ya hay demasiadas. En las conexiones no está la IP, sino su `huella`. */
export function llenaPara(ip: string, huella: string, abiertas: { ficha: { ip: string } }[]): boolean {
 return !IP_LOCAL.includes(ip) && abiertas.filter(c => c.ficha.ip === huella).length >= MAX_POR_IP;
}

/** La que hay que decir al entrar: null, ninguna; vacía, no entra nadie. */
export const claveDe = ({ CLAVE = '', ABIERTO }: Ajustes): string | null => (ABIERTO === 'si' ? null : CLAVE);
