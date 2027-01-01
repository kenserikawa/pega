// El tutorial, para React: lo guardado en su clave (estrato.v2:<ruta>:tutorial), y lo que cambie otra pestaña.
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Guardado, guardarTutorial, leerTutorial } from './tutorial.ts';

export function useTutorial(almacen: () => Storage | null, clave: string) {
 const [guardado, setGuardado] = useState(() => leerTutorial(almacen(), clave));
 const actual = useRef(guardado), sinGuardar = useRef(false);
 const poner = useCallback((g: Guardado) => { actual.current = g; setGuardado(g); }, []);
 /** Parte de lo último guardado; si no se puede guardar, de lo que hay en memoria. */
 const cambiar = useCallback((f: (g: Guardado) => Guardado): Guardado => {
  const a = almacen(), antes = sinGuardar.current || !a ? actual.current : leerTutorial(a, clave), g = f(antes);
  if (g !== antes) sinGuardar.current = !guardarTutorial(a, clave, g);
  poner(g);
  return g;
 }, [almacen, clave, poner]);
 useEffect(() => {
  const otra = (e: StorageEvent) => { if ((e.key === null || e.key === clave) && !sinGuardar.current) poner(leerTutorial(almacen(), clave)); };
  addEventListener('storage', otra);
  return () => removeEventListener('storage', otra);
 }, [almacen, clave, poner]);
 return { guardado, actual, cambiar };
}
