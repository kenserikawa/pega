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

/**
 * `segundos`: lo que falta para que se bajen (null, ya corren). `cerca`: metros al policía más próximo. `perdido`: de 0 (te
 * ven) a 1 (se rinden). `flecha`: por dónde vienen, en pantalla. `detenido`: te han cogido.
 */
export type Alerta = { segundos: number | null; cerca: number; perdido: number; flecha: number; detenido: boolean };

export function AvisoPatrulla({ alerta: a }: { alerta: Alerta }) {
 if (a.detenido) return <div className="calle-alerta" role="status">Te han cogido</div>;
 const corren = a.segundos === null, perdido = a.perdido > 0.1;
 return <>
  <div className={corren && !perdido ? 'calle-borde calle-borde-ven' : 'calle-borde'} aria-hidden="true" />
  <div className="calle-alerta">
   {/* Para el lector de pantalla, sin repetirlo cada segundo. */}
   <span className="calle-oculto" role="status">{!corren ? 'Viene la patrulla.' : perdido ? 'Te han perdido de vista.' : '¡Corre! Dos policías te persiguen.'}</span>
   <span aria-hidden="true"><span className="calle-flecha" style={{ transform: `rotate(${a.flecha}rad)` }}>↑</span> {!corren ? `Patrulla en ${a.segundos} s` : perdido ? 'Te buscan: que no te vean' : `¡Corre! A ${a.cerca} m`}</span>
   {corren && <span className="calle-viendo" aria-hidden="true"><span style={{ transform: `scaleX(${a.perdido})` }} /></span>}
  </div>
 </>;
}
