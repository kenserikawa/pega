// Lo que se ve al pintar en una pared: colores, grosores y salir; y el aviso de que viene la patrulla.
import React from 'react';
import { AJUSTES } from './ajustes.ts';
import { COLORES, NOMBRES } from './Paint.tsx';

const GROSORES = ['Fino', 'Medio', 'Gordo'];

export function Crear({ color, grosor, alColor, alGrosor }: { color: string; grosor: number; alColor: (c: string) => void; alGrosor: (g: number) => void }) {
 return <section className="calle-crear" aria-label="Pintar">
  <div className="calle-paint-colores" role="group" aria-label="Colores">
   {COLORES.map((c, i) => <button key={c} type="button" aria-label={NOMBRES[i]} aria-pressed={color === c} style={{ background: c }} onClick={() => alColor(c)} />)}
  </div>
  <div className="calle-crear-grosores" role="group" aria-label="Grosor">
   {AJUSTES.grosores.map((g, i) => <button key={g} type="button" aria-label={GROSORES[i]} aria-pressed={grosor === g} onClick={() => alGrosor(g)}><span style={{ width: 8 + i * 8, height: 8 + i * 8 }} /></button>)}
  </div>
 </section>;
}

/** `segundos`: lo que falta para que llegue (null, ya está aquí). `viendo`: de 0 a 1. `flecha`: por dónde viene, en pantalla. */
export type Alerta = { segundos: number | null; viendo: number; flecha: number };

export function AvisoPatrulla({ alerta: a }: { alerta: Alerta }) {
 const ven = a.viendo > 0;
 return <>
  <div className={ven ? 'calle-borde calle-borde-ven' : 'calle-borde'} aria-hidden="true" />
  <div className="calle-alerta">
   {/* Para el lector de pantalla, sin repetirlo cada segundo. */}
   <span className="calle-oculto" role="status">{ven ? '¡Te ven!' : a.segundos === null ? 'La patrulla está aquí.' : 'Viene la patrulla.'}</span>
   <span aria-hidden="true"><span className="calle-flecha" style={{ transform: `rotate(${a.flecha}rad)` }}>↑</span> {ven ? '¡Te ven!' : a.segundos === null ? 'La patrulla está aquí' : `Patrulla en ${a.segundos} s`}</span>
   <span className="calle-viendo" aria-hidden="true"><span style={{ transform: `scaleX(${a.viendo})` }} /></span>
  </div>
 </>;
}
