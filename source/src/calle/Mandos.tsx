// Los mandos de la pantalla táctil: un joystick fijo abajo a la izquierda y, abajo a la derecha, saltar, graffiti y sticker.
import React, { useEffect, useRef, useState } from 'react';

const RADIO = 60, POMO = 26;          // px: el joystick mide 120 y el pomo no se sale de él

/** Graffiti y sticker: si ahora no se puede, casi transparentes; al tocarlos dicen por qué o llevan a una pared. */
type Crear = { alGraffiti: () => void; hayGraffiti: boolean; alSticker: () => void; haySticker: boolean };

const LATA = <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M7 22V11a4 4 0 0 1 8 0v11zM9.5 7V4h3v3M7 14h8" /><path d="M17 5h.01M20 3h.01M20 7h.01" strokeWidth="2.6" strokeLinecap="round" /></svg>;
const PEGATINA = <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 3h18v11l-7 7H3zM21 14h-7v7" /></svg>;

export function Mandos({ alMover, alSaltar, crear }: { alMover: (x: number, y: number) => void; alSaltar: () => void; crear: Crear | null }) {
 const dedo = useRef<number | null>(null);
 const [pomo, setPomo] = useState<[number, number]>([0, 0]);
 const mover = useRef(alMover);
 mover.current = alMover;
 // Si los mandos se quitan con el dedo puesto (al abrir el Paint, al subir), el muñeco se para.
 useEffect(() => () => mover.current(0, 0), []);

 const llevar = (e: React.PointerEvent<HTMLDivElement>) => {
  const r = e.currentTarget.getBoundingClientRect(), hasta = RADIO - POMO;
  let x = (e.clientX - r.left - r.width / 2) / hasta, y = (r.top + r.height / 2 - e.clientY) / hasta;
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  setPomo([x * hasta, -y * hasta]);
  mover.current(x, y);
 };
 const soltar = (e: React.PointerEvent) => {
  if (e.pointerId !== dedo.current) return;
  dedo.current = null;
  setPomo([0, 0]);
  mover.current(0, 0);
 };
 return <div className="calle-mandos" onContextMenu={e => e.preventDefault()}>
  <div className="calle-joystick" aria-hidden="true"
   onPointerDown={e => {
    if (dedo.current !== null) return;
    dedo.current = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* puntero ya suelto */ }
    llevar(e);
   }}
   onPointerMove={e => { if (e.pointerId === dedo.current) llevar(e); }}
   onPointerUp={soltar} onPointerCancel={soltar} onLostPointerCapture={soltar}>
   <span style={{ transform: `translate(${pomo[0]}px, ${pomo[1]}px)` }} />
  </div>
  <div className="calle-mandos-derecha">
  {crear && <>
   <button className="calle-boton calle-redondo calle-graffiti" type="button" aria-disabled={!crear.hayGraffiti} onClick={crear.alGraffiti}>{LATA}Graffiti</button>
   <button className="calle-boton calle-redondo calle-sticker" type="button" aria-disabled={!crear.haySticker} onClick={crear.alSticker}>{PEGATINA}Sticker</button>
  </>}
  {/* Salta al tocar, sin esperar a levantar el dedo; detail 0 es una pulsación con teclado o lector de pantalla. */}
  <button className="calle-boton calle-saltar" type="button" onPointerDown={alSaltar} onClick={e => { if (e.detail === 0) alSaltar(); }}>Saltar</button>
  </div>
 </div>;
}
