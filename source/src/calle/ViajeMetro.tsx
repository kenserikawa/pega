// A qué estación se va: un botón sobre cada una en el mapa ampliado. Con las flechas se pasa de una a otra, e Intro viaja.
import React, { useEffect, useRef } from 'react';
import type { Punto } from '../../datos/lib/tipos.ts';
import { type Estacion, ESTACIONES, vecina } from './metro.ts';
import { BANDA_METRO, COLOR_METRO, DIBUJO_METRO, type MapaGrande } from './minimapa.ts';
import { useTextos } from './useTextos.ts';

export const Rombo = () => <svg viewBox="-14 -14 28 28" aria-hidden="true"><path d={DIBUJO_METRO} fill={COLOR_METRO.rombo} stroke="none" /><path d={BANDA_METRO} fill={COLOR_METRO.banda} stroke="none" /></svg>;

const FLECHAS: Record<string, Punto> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export type Viaje = { desde: Estacion; alElegir: (id: string) => void };

/** `aqui`: dónde estás. `colocar`: aquí deja cómo ponerlos en su sitio; se llama cada vez que se dibuja el mapa. */
export function ViajeMetro({ desde, alElegir, aqui, mapa, colocar, dibujar }: Viaje & { aqui: Punto; mapa: React.RefObject<MapaGrande | null>; colocar: React.RefObject<(() => void) | null>; dibujar: () => void }) {
 const { mapa: M } = useTextos(), botones = useRef(new Map<string, HTMLButtonElement>());
 // La tuya, en la boca en la que estás; las demás, en la que se llega.
 const lejos = (p: Punto) => Math.hypot(p[0] - aqui[0], p[1] - aqui[1]);
 const sitios = ESTACIONES.map(e => ({ id: e.id, nombre: e.nombre, p: e.id === desde.id ? [...e.bocas].sort((a, b) => lejos(a.p) - lejos(b.p))[0].p : e.bocas[0].p }));
 colocar.current = () => { for (const { id, p } of sitios) { const q = mapa.current?.enPantalla(p), b = botones.current.get(id); if (q && b) b.style.transform = `translate(${q[0]}px, ${q[1]}px) translate(-50%, -17px)`; } };
 const alTeclear = useRef<(e: KeyboardEvent) => void>(() => {});
 alTeclear.current = e => {
  const hacia = FLECHAS[e.key];
  if (!hacia || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  const en = sitios.find(s => botones.current.get(s.id) === document.activeElement) ?? sitios.find(s => s.id === desde.id)!;
  const s = sitios.find(x => x.id === vecina(en.p, hacia, sitios.filter(y => y.id !== desde.id)));
  if (!s) return;
  mapa.current?.mostrar(s.p);
  dibujar();
  botones.current.get(s.id)?.focus({ preventScroll: true });
 };
 useEffect(() => {
  const f = (e: KeyboardEvent) => alTeclear.current(e);
  addEventListener('keydown', f);
  return () => { removeEventListener('keydown', f); colocar.current = null; };
 }, []);
 return <><div className="calle-viaje">
  {sitios.map(({ id, nombre }) => <button key={id} type="button" disabled={id === desde.id} ref={b => { if (b) botones.current.set(id, b); else botones.current.delete(id); }} onClick={() => alElegir(id)}>
   <Rombo /><span>{nombre}{id === desde.id && <em>{M.estasAqui}</em>}</span>
  </button>)}
 </div>
 {/* En el móvil caben una o dos en el mapa, y a veces ninguna: aquí están todas sin tener que arrastrar. */}
 <nav className="calle-viaje-lista" aria-label={M.estaciones}>{sitios.filter(s => s.id !== desde.id).map(({ id, nombre }) => <button key={id} type="button" onClick={() => alElegir(id)}>{nombre}</button>)}</nav></>;
}
