// Los mandos de la pantalla táctil: un joystick fijo abajo a la izquierda y, abajo a la derecha, saltar, graffiti y sticker.
// El hueco entre los de la derecha deja pasar el dedo al lienzo (style.css): ahí se mira, como en el resto de la pantalla.
import React, { useEffect, useRef, useState } from 'react';
import { Arrastre } from './arrastre.ts';
import { useTextos } from './useTextos.ts';

const RADIO = 60, POMO = 26;          // px: el joystick mide 120 y el pomo no se sale de él

/** Agacharse: `si`, si ya lo está. */
type Sigilo = { si: boolean; al: () => void };
/** Graffiti y sticker: si ahora no se puede, casi transparentes; al tocarlos dicen por qué o llevan a una pared. */
type Crear = { alGraffiti: () => void; hayGraffiti: boolean; alSticker: () => void; haySticker: boolean };

const LATA = <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M7 22V11a4 4 0 0 1 8 0v11zM9.5 7V4h3v3M7 14h8" /><path d="M17 5h.01M20 3h.01M20 7h.01" strokeWidth="2.6" strokeLinecap="round" /></svg>;
const PEGATINA = <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M3 3h18v11l-7 7H3zM21 14h-7v7" /></svg>;

const AGACHADO = <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="16" cy="6" r="2.5" /><path d="M13 9 7 13l6 2-3 6M7 13l-2 6M13 10l3 4h3" /></svg>;

export function Mandos({ alMover, alMirar, alSaltar, salto, sigilo, crear }: { alMover: (x: number, y: number) => void; alMirar: (dx: number, dy: number) => void; alSaltar: () => void; salto: string | null; sigilo: Sigilo | null; crear: Crear | null }) {
 const { mando: M } = useTextos(), dedo = useRef<number | null>(null);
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

 // Un dedo que empieza en Graffiti o Sticker y se arrastra mira, como en el resto de la pantalla, y entonces el botón
 // no se pulsa. Saltar no: salta nada más tocarlo.
 const mirar = useRef(alMirar);
 mirar.current = alMirar;
 const arrastre = useRef<Arrastre | null>(null);
 arrastre.current ??= new Arrastre((dx, dy) => mirar.current(dx, dy));
 const haMirado = useRef(false);
 const deArrastre = (al: () => void) => ({
  onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
   haMirado.current = false;
   try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* puntero ya suelto */ }
   arrastre.current!.abajo(e.pointerId, e.clientX, e.clientY);
  },
  onPointerMove: (e: React.PointerEvent) => arrastre.current!.mueve(e.pointerId, e.clientX, e.clientY),
  onPointerUp: (e: React.PointerEvent) => { if (arrastre.current!.arriba(e.pointerId)) haMirado.current = true; },
  onPointerCancel: (e: React.PointerEvent) => arrastre.current!.cancela(e.pointerId),
  onClick: () => { if (haMirado.current) haMirado.current = false; else al(); },
 });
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
  {sigilo && <button className="calle-boton calle-redondo calle-agacharse" type="button" aria-pressed={sigilo.si} {...deArrastre(sigilo.al)}>{AGACHADO}{sigilo.si ? M.dePie : M.agacharse}</button>}
  {crear && <>
   <button className="calle-boton calle-redondo calle-graffiti" type="button" aria-disabled={!crear.hayGraffiti} {...deArrastre(crear.alGraffiti)}>{LATA}{M.graffiti}</button>
   <button className="calle-boton calle-redondo calle-sticker" type="button" aria-disabled={!crear.haySticker} {...deArrastre(crear.alSticker)}>{PEGATINA}{M.sticker}</button>
  </>}
  {/* Salta al tocar, sin esperar a levantar el dedo; detail 0 es una pulsación con teclado o lector de pantalla. */}
  {salto && <button className="calle-boton calle-saltar" type="button" onPointerDown={alSaltar} onClick={e => { if (e.detail === 0) alSaltar(); }}>{salto}</button>}
  </div>
 </div>;
}
