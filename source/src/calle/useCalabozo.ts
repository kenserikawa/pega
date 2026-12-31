// El calabozo, para React: lo guardado, si se está dentro, y el cambio solo a medianoche. También lo que cambie otra pestaña.
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Calabozo, deHoy, enCalabozo, guardarCalabozo, leerCalabozo } from './calabozo.ts';

export function useCalabozo(almacen: () => Storage | null, clave: string) {
 const [calabozo, setCalabozo] = useState(() => leerCalabozo(almacen(), clave, Date.now()));
 const actual = useRef(calabozo), sinGuardar = useRef(false);
 /** Parte de lo último guardado. Devuelve cómo queda. */
 const cambiar = useCallback((f: (c: Calabozo) => Calabozo): Calabozo => {
  const a = almacen(), ahora = Date.now(), antes = sinGuardar.current || !a ? deHoy(actual.current, ahora) : leerCalabozo(a, clave, ahora), c = f(antes);
  if (c !== antes) sinGuardar.current = !guardarCalabozo(a, clave, c);
  actual.current = c;
  setCalabozo(c);
  return c;
 }, [almacen, clave]);
 useEffect(() => {
  const mirar = () => { cambiar(c => c); };
  const otra = (e: StorageEvent) => { if (e.key === null || e.key === clave) mirar(); }, ver = () => { if (!document.hidden) mirar(); };
  addEventListener('storage', otra); document.addEventListener('visibilitychange', ver);
  // Con el aparato dormido, la cuenta puede llegar tarde: por eso se mira también al volver.
  const t = calabozo.hasta === null ? undefined : setTimeout(mirar, Math.max(0, calabozo.hasta - Date.now()) + 500);
  return () => { removeEventListener('storage', otra); document.removeEventListener('visibilitychange', ver); clearTimeout(t); };
 }, [calabozo, cambiar, clave]);
 return { calabozo, preso: enCalabozo(calabozo, Date.now()), actual, cambiar };
}
