// Lo que se ve de la calle compartida: el aviso de antes de la primera marca y el indicador de quién hay o qué pasa.
import React, { useEffect, useRef } from 'react';
import type { Vista } from './compartido.ts';
import { type Letrero, letrero } from './useCompartido.ts';

export function AvisoPrevio({ alEntender, alCancelar }: { alEntender: () => void; alCancelar: () => void }) {
 const panel = useRef<HTMLDivElement>(null);
 useEffect(() => { panel.current?.focus(); }, []);
 // El tabulador no sale del diálogo: detrás, el juego está parado.
 const tabular = (e: React.KeyboardEvent) => {
  const botones = [...panel.current!.querySelectorAll('button')], fin = e.shiftKey ? botones[0] : botones.at(-1)!;
  if (document.activeElement !== fin && document.activeElement !== panel.current) return;
  e.preventDefault();
  (e.shiftKey ? botones.at(-1)! : botones[0]).focus();
 };
 return <div className="calle-paint calle-compartir" role="dialog" aria-modal="true" aria-labelledby="calle-compartir-titulo" aria-describedby="calle-compartir-texto"
  onKeyDown={e => { if (e.key === 'Escape') alCancelar(); else if (e.key === 'Tab') tabular(e); }}>
  <div className="calle-paint-panel" ref={panel} tabIndex={-1}>
   <h2 id="calle-compartir-titulo">Esta calle es de todos.</h2>
   <p id="calle-compartir-texto">Lo que pegues o pintes lo verá todo el mundo, y puede quedarse para siempre. Puedes borrar lo tuyo desde este navegador.</p>
   <div className="calle-paint-acciones">
    <button type="button" className="calle-boton" onClick={alCancelar}>Cancelar</button>
    <button type="button" className="calle-boton calle-paint-usar" onClick={alEntender}>Entendido</button>
   </div>
  </div>
 </div>;
}

const DIBUJO: Record<Letrero['tipo'], React.ReactNode> = {
 gente: <><circle cx="8" cy="7" r="3.5" /><path d="M2 20v-3a6 6 0 0 1 12 0v3M15 4a3.5 3.5 0 0 1 0 6.5M17 13a6 6 0 0 1 5 5v2" /></>,
 espera: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
 corte: <path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10a4 4 0 0 1 0 8zM3 3l18 18" />,
 clave: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2" />,
};

export function Indicador({ vista }: { vista: Vista }) {
 const antes = useRef<Letrero | null>(null), l = letrero(vista, antes.current);
 useEffect(() => { antes.current = l; });
 // Cuánta gente hay no se lee en voz alta cada vez que cambia; lo demás, sí.
 return <span className={`calle-red${l ? '' : ' calle-red-nada'}`} role="status" aria-live={l?.tipo === 'gente' ? 'off' : 'polite'}>
  {l && <><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">{DIBUJO[l.tipo]}</svg><span>{l.texto}</span></>}
 </span>;
}
