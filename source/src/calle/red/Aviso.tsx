// Lo que se ve de la calle compartida: el aviso de antes de la primera marca y el indicador de quién hay o qué pasa.
import React, { useEffect, useRef } from 'react';
import type { Vista } from './compartido.ts';
import { siguienteFoco } from './foco.ts';
import { useTextos } from '../useTextos.ts';
import { type Letrero, letrero } from './useCompartido.ts';

export function AvisoPrevio({ alEntender, alCancelar }: { alEntender: () => void; alCancelar: () => void }) {
 const T = useTextos(), panel = useRef<HTMLDivElement>(null), cancelar = useRef(alCancelar);
 cancelar.current = alCancelar;
 useEffect(() => {
  panel.current?.focus();
  // En todo el documento: el foco se puede perder, y Escape y el tabulador tienen que seguir siendo del diálogo.
  const tecla = (e: KeyboardEvent) => {
   if (e.key !== 'Escape' && e.key !== 'Tab') return;
   e.preventDefault();
   e.stopPropagation(); // al cerrarse, el juego vuelve a escuchar: este Escape no es para él
   if (e.key === 'Escape') { cancelar.current(); return; }
   const botones = [...panel.current!.querySelectorAll('button')];
   botones[siguienteFoco(botones.length, botones.indexOf(document.activeElement as HTMLButtonElement), e.shiftKey)].focus();
  };
  document.addEventListener('keydown', tecla, true);
  return () => document.removeEventListener('keydown', tecla, true);
 }, []);
 return <div className="calle-paint calle-compartir" role="dialog" aria-modal="true" aria-labelledby="calle-compartir-titulo" aria-describedby="calle-compartir-texto"
  onMouseDown={e => { if (e.target === e.currentTarget) { e.preventDefault(); panel.current?.focus(); } }}>
  <div className="calle-paint-panel" ref={panel} tabIndex={-1}>
   <h2 id="calle-compartir-titulo">{T.red.deTodos}</h2>
   <p id="calle-compartir-texto">{T.red.loVeran}</p>
   <div className="calle-paint-acciones">
    <button type="button" className="calle-boton" onClick={alCancelar}>{T.cancelar}</button>
    <button type="button" className="calle-boton calle-paint-usar" onClick={alEntender}>{T.red.entendido}</button>
   </div>
  </div>
 </div>;
}

export function OtraPestana({ alJugar }: { alJugar: () => void }) {
 const { red: R } = useTextos(), boton = useRef<HTMLButtonElement>(null);
 useEffect(() => boton.current?.focus(), []);
 return <div className="calle-paint calle-compartir" role="dialog" aria-modal="true" aria-labelledby="calle-otra-titulo">
  <div className="calle-paint-panel">
   <h2 id="calle-otra-titulo">{R.otraPestana}</h2>
   <div className="calle-paint-acciones"><button type="button" ref={boton} className="calle-boton calle-paint-usar" onClick={alJugar}>{R.jugarAqui}</button></div>
  </div>
 </div>;
}

const DIBUJO: Record<Letrero['tipo'], React.ReactNode> = {
 gente: <><circle cx="8" cy="7" r="3.5" /><path d="M2 20v-3a6 6 0 0 1 12 0v3M15 4a3.5 3.5 0 0 1 0 6.5M17 13a6 6 0 0 1 5 5v2" /></>,
 espera: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
 corte: <path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10a4 4 0 0 1 0 8zM3 3l18 18" />,
 vieja: <path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7" />,
 clave: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2" />,
};

export function Indicador({ vista }: { vista: Vista }) {
 useTextos(); // el letrero va en el idioma de ahora
 const antes = useRef<Letrero | null>(null), l = letrero(vista, antes.current);
 useEffect(() => { antes.current = l; });
 // Cuánta gente hay no se lee en voz alta cada vez que cambia; lo demás, sí.
 return <span className={`calle-red${l ? '' : ' calle-red-nada'}`} role="status" aria-live={l?.tipo === 'gente' ? 'off' : 'polite'}>
  {l && <><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">{DIBUJO[l.tipo]}</svg><span className={l.corto && 'calle-red-largo'}>{l.texto}</span>{l.corto && <span className="calle-red-corto" aria-hidden="true">{l.corto}</span>}</>}
 </span>;
}
