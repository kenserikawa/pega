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
/** Cuántas conexiones nuevas se admiten desde la misma IP, y en cuánto tiempo. */
export const NUEVAS = { cuantas: 30, ms: 600_000 };
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const IP_LOCAL = ['127.0.0.1', '::1'];

/** Lo que se contesta a una petición que no puede entrar; null si puede. */
export function rechazo(url: string, cabeceras: Headers, { ORIGENES = '' }: Ajustes): { status: number; texto: string } | null {
 if (new URL(url).pathname !== '/' + ZONA) return { status: 404, texto: 'No existe' };
 if (cabeceras.get('upgrade')?.toLowerCase() !== 'websocket') return { status: 426, texto: 'Solo WebSocket' };
 return origenVale(cabeceras.get('origin') ?? '', ORIGENES) ? null : { status: 403, texto: 'Origen no permitido' };
}

/** Si esa web es de la lista, o de este ordenador. */
export const origenVale = (origen: string, origenes = ''): boolean => origenes.split(',').map(o => o.trim()).filter(Boolean).includes(origen) || LOCAL.test(origen);

/** A quién se le cuenta: en IPv6, a su /64, porque quien tiene una dirección las tiene todas. */
export function redDe(ip: string): string {
 if (!ip.includes(':') || IP_LOCAL.includes(ip)) return ip;
 const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
 if (v4) return v4[1];
 const [antes, despues] = ip.toLowerCase().split('::').map(x => (x ? x.split(':') : []));
 const grupos = despues ? [...antes, ...Array<string>(Math.max(0, 8 - antes.length - despues.length)).fill('0'), ...despues] : antes;
 return grupos.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':');
}

/** Lleva la cuenta de las conexiones nuevas por huella. Solo en memoria: se pierde si el objeto se duerme, y entonces no hay nadie insistiendo. */
export class Llegadas {
 private tiempos = new Map<string, number[]>();
 /** Apunta una y dice si ya son demasiadas. Las rechazadas no cuentan: quien espera, vuelve a entrar. */
 demasiadas(ip: string, huella: string, ahora: number): boolean {
  if (IP_LOCAL.includes(ip)) return false;
  for (const [h, t] of this.tiempos) if (ahora - t[t.length - 1] >= NUEVAS.ms) this.tiempos.delete(h);
  const suyas = (this.tiempos.get(huella) ?? []).filter(t => ahora - t < NUEVAS.ms);
  if (suyas.length >= NUEVAS.cuantas) return true;
  this.tiempos.set(huella, [...suyas, ahora]);
  return false;
 }
}

/** Si desde esa IP ya hay demasiadas. En las conexiones no está la IP, sino su `huella`. */
export function llenaPara(ip: string, huella: string, abiertas: { ficha: { ip: string } }[]): boolean {
 return !IP_LOCAL.includes(ip) && abiertas.filter(c => c.ficha.ip === huella).length >= MAX_POR_IP;
}

/** La que hay que decir al entrar: null, ninguna; vacía, no entra nadie. */
export const claveDe = ({ CLAVE = '', ABIERTO }: Ajustes): string | null => (ABIERTO === 'si' ? null : CLAVE);
