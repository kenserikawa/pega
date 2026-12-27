// Los mandos de la pantalla táctil: un joystick fijo abajo a la izquierda y el botón de saltar abajo a la derecha.
import React, { useEffect, useRef, useState } from 'react';

const RADIO = 60, POMO = 26;          // px: el joystick mide 120 y el pomo no se sale de él

export function Mandos({ alMover, alSaltar }: { alMover: (x: number, y: number) => void; alSaltar: () => void }) {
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
  {/* Salta al tocar, sin esperar a levantar el dedo; detail 0 es una pulsación con teclado o lector de pantalla. */}
  <button className="calle-boton calle-saltar" type="button" onPointerDown={alSaltar} onClick={e => { if (e.detail === 0) alSaltar(); }}>Saltar</button>
 </div>;
}
