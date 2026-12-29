// Con sesión, el cuaderno va y viene de la cuenta; jugando online, también las piezas a medias.
import { type RefObject, useEffect, useRef } from 'react';
import type { useBocetos } from '../calle/useBocetos.ts';
import { Sincro } from './sincro.ts';
import type { MiCuenta } from './useCuenta.ts';

/** Al volver a la pestaña se mira si hay algo de otro aparato, pero no a cada momento. */
const VOLVER_MS = 30_000;

/** null sin sesión. `online`: se juega en la calle compartida. */
export function useSincro({ bocetos, id, lista }: Pick<MiCuenta, 'bocetos' | 'id' | 'lista'>, online: boolean, { local, avisar }: Pick<ReturnType<typeof useBocetos>, 'local' | 'avisar'>): RefObject<Sincro | null> {
 const sincro = useRef<Sincro | null>(null);
 useEffect(() => {
  if (!bocetos || !id || !lista) return;
  const s = sincro.current = avisar.current = new Sincro(id, bocetos, local);
  void s.llevarCuaderno();
  let ultima = Date.now();
  const deNuevo = () => { ultima = Date.now(); s.deNuevo(); }, alVer = () => { if (!document.hidden && Date.now() - ultima > VOLVER_MS) deNuevo(); };
  addEventListener('online', deNuevo); document.addEventListener('visibilitychange', alVer);
  return () => { removeEventListener('online', deNuevo); document.removeEventListener('visibilitychange', alVer); s.soltar(); sincro.current = avisar.current = null; };
 }, [bocetos, id, lista]);
 useEffect(() => { sincro.current?.encender(online); }, [bocetos, id, lista, online]);
 return sincro;
}
