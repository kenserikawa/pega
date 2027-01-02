// La brújula de la vista aérea: la aguja roja apunta al norte. Al tocarla, el mapa se pone con el norte arriba.
import React from 'react';
import { useTextos } from './useTextos.ts';

/** `aguja`: quien gira el mapa le pone el giro directamente, sin volver a pintar la interfaz en cada fotograma. */
export function Brujula({ aguja, alNorte }: { aguja: React.Ref<SVGGElement>; alNorte: () => void }) {
 const { mapa: M } = useTextos();
 return <button className="calle-brujula" type="button" aria-label={M.norte} title={M.norteArriba} onClick={e => { if (e.detail) e.currentTarget.blur(); alNorte(); }}>
  <svg viewBox="-32 -32 64 64" aria-hidden="true">
   <g ref={aguja}>
    <path d="M0-16 8 3H-8Z" fill="#d3122c" />
    <path d="M0 24 8 3H-8Z" fill="currentColor" />
    <text y="-18" textAnchor="middle">N</text>
   </g>
  </svg>
 </button>;
}
