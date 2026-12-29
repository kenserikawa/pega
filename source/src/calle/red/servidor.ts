// Con qué servidor se comparte la calle, la clave para entrar y el secreto con el que se borra lo propio. La clave y el secreto
// no se enseñan nunca: ni en la página, ni en la consola, ni en un error.
import { idMarca } from '../../comun/marcas.ts';
import { claveLocal } from '../guardado.ts';

declare const process: { env: { SERVIDOR?: string } };
/** La pone el build (build.mjs). Vacía, todo se queda en este navegador. */
export const SERVIDOR: string = process.env.SERVIDOR ?? '';

/** Lo que no se ha podido guardar vale mientras no se recargue. */
let claveSuelta = '', secretoSuelto = '';

/** Solo se comparte con ?online=1: sin él no se abre ninguna conexión y no se gasta cupo de Cloudflare. */
export const enLinea = (): boolean => new URLSearchParams(location.search).get('online') === '1';

/** La de ?clave=…, que se quita de la dirección para no compartirla sin querer, o la que ya se había traído en esta pestaña. */
export function claveDeAcceso(): string {
 const nombre = claveLocal(location.pathname, 'clave'), url = new URL(location.href), clave = url.searchParams.get('clave');
 if (clave !== null) {
  url.searchParams.delete('clave');
  history.replaceState(history.state, '', url.href);
 }
 if (clave) {
  claveSuelta = clave;
  try { sessionStorage.setItem(nombre, clave); } catch { /* vale hasta recargar */ }
  return clave;
 }
 try { return sessionStorage.getItem(nombre) || claveSuelta; } catch { return claveSuelta; }
}

/** Quien lo tiene puede borrar lo que puso: 128 bits al azar, en base64url. */
export function secretoPropio(a: Storage | null): string {
 const nombre = claveLocal(location.pathname, 'secreto');
 try {
  const guardado = a?.getItem(nombre);
  if (guardado && /^[\w-]{22}$/.test(guardado)) return guardado;
 } catch { /* no deja leer */ }
 const secreto = secretoSuelto || idMarca('p').slice(1);
 try {
  if (!a) throw new Error('sin almacén');
  a.setItem(nombre, secreto);
 } catch { secretoSuelto = secreto; }
 return secreto;
}
