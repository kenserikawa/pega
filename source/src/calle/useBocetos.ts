// El cuaderno y las piezas a medias de este navegador: lo que hay, al día con el almacén y con las otras pestañas.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Trazo } from './graffiti.ts';
import { cambiarHoja, type Cuaderno, elegirHoja, guardarCuaderno, leerCuaderno } from './cuaderno.ts';
import { claveLocal } from './guardado.ts';
import { conPiezas, guardarPendientes, leerPendientes, type Pendientes } from './pendientes.ts';

/** A quién se le cuentan los cambios, para llevarlos a la cuenta (cuenta/sincro.ts). */
export type Avisar = { alDibujar(): void; alCambiar(antes: Pendientes, ahora: Pendientes): void };

/**
 * `piezas`: las que hay en la pared de este navegador, para cerrar las que se han quedado sin la suya. `calle`: null jugando en local; en la
 * calle compartida, de qué cuenta (o ''): sus piezas a medias van aparte. El cuaderno es el mismo.
 */
export function useBocetos(almacen: () => Storage | null, piezas: () => Iterable<string>, calle: string | null) {
 const claves = useRef({ cuaderno: claveLocal(location.pathname, 'cuaderno'), pendientes: claveLocal(location.pathname, 'pendientes') }).current;
 const avisar = useRef<Avisar | null>(null);
 const [cuaderno, setCuaderno] = useState(() => leerCuaderno(almacen(), claves.cuaderno)), cuadernoActual = useRef(cuaderno), sinGuardar = useRef(false);
 const [pendientes, setPendientes] = useState(() => leerPendientes(almacen(), claves.pendientes)), pendientesActual = useRef(pendientes);
 const suClave = claveLocal(location.pathname, 'pendientes' + (calle === null ? '' : '-online' + (calle && ':' + calle)));
 if (claves.pendientes !== suClave) {
  // Se cambia de local a online, o de cuenta: con lo que les quedaba a las de antes, a las otras.
  if (pendientesActual.current.lista.length) guardarPendientes(almacen(), claves.pendientes, pendientesActual.current);
  claves.pendientes = suClave;
  setPendientes(pendientesActual.current = leerPendientes(almacen(), suClave));
 }
 const poner = (c: Cuaderno, guardado: boolean) => { cuadernoActual.current = c; sinGuardar.current = !guardado; setCuaderno(c); return guardado; };
 /** Cambia una hoja; devuelve si se ha podido guardar. */
 const dibujar = useCallback((n: number, trazos: Trazo[]) => { const r = cambiarHoja(almacen(), claves.cuaderno, cuadernoActual.current, n, trazos, Date.now()), si = poner(r.datos, r.guardado); avisar.current?.alDibujar(); return si; }, []);
 /** La hoja con la que se pinta desde ahora. */
 const elegir = useCallback((n: number) => { const c = elegirHoja(cuadernoActual.current, n); if (c.ultima !== cuadernoActual.current.ultima) poner(c, guardarCuaderno(almacen(), claves.cuaderno, c)); }, []);
 /** `pintada`: a la que se le acaba de pintar algo. Devuelve si se ha podido guardar. */
 const cambiarPendientes = useCallback((f: (x: Pendientes) => Pendientes, pintada: string | null = null) => {
  const antes = pendientesActual.current, si = cambiarAqui(f, pintada);
  avisar.current?.alCambiar(antes, pendientesActual.current);
  return si;
 }, []);
 const cambiarAqui = useCallback((f: (x: Pendientes) => Pendientes, pintada: string | null = null) => {
  const { datos: x, guardado } = guardarPendientes(almacen(), claves.pendientes, f(pendientesActual.current), pintada);
  pendientesActual.current = x;
  setPendientes(x);
  return guardado;
 }, []);
 /** Lo que cambia a cada segundo (el tiempo): sin guardar ni volver a pintar la interfaz. */
 const alPasar = useCallback((x: Pendientes) => { pendientesActual.current = x; }, []);
 /** Para la cuenta: lo de aquí, y cómo cambiarlo sin que vuelva a avisar. */
 const local = useRef({
  cuaderno: () => cuadernoActual.current, ponerCuaderno: (c: Cuaderno) => { poner(c, guardarCuaderno(almacen(), claves.cuaderno, c)); },
  pendientes: () => pendientesActual.current, juntar: (f: (x: Pendientes) => Pendientes) => { cambiarAqui(f); },
 }).current;
 useEffect(() => {
  const suyas = new Set(piezas());
  if (pendientesActual.current.lista.some(p => !suyas.has(p.id))) cambiarPendientes(x => conPiezas(x, suyas));
  const alCambiar = (e: StorageEvent) => {
   if ((e.key === null || e.key === claves.cuaderno) && !sinGuardar.current) poner(leerCuaderno(almacen(), claves.cuaderno), true);
   if (e.key !== null && e.key !== claves.pendientes) return;
   // Lo que acaba de guardar la otra pestaña ya cuenta con lo guardado por esta; se añade lo que aquí no se pudo guardar.
   const x = leerPendientes(almacen(), claves.pendientes), no = new Set([...x.cerradas, ...x.lista.map(p => p.id)]);
   pendientesActual.current = { ...x, lista: [...x.lista, ...pendientesActual.current.lista.filter(p => !no.has(p.id))] };
   setPendientes(pendientesActual.current);
  };
  const alIrse = () => { if (pendientesActual.current.lista.length) guardarPendientes(almacen(), claves.pendientes, pendientesActual.current); };
  addEventListener('storage', alCambiar);
  addEventListener('pagehide', alIrse);
  return () => { removeEventListener('storage', alCambiar); removeEventListener('pagehide', alIrse); };
 }, []);
 return { cuaderno, cuadernoActual, dibujar, elegir, pendientes, pendientesActual, cambiarPendientes, alPasar, local, avisar };
}
