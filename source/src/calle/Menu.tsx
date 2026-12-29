// El menú: sale sobre la maqueta en cuanto el barrio está listo y, en la calle, es la pausa. Sin animación.
import React, { useEffect, useRef } from 'react';

/** `pausa`: se ha abierto en la calle. `parado`: con el juego parado; en la calle compartida, no. `children`: lo que se cuenta debajo de los botones (la obra). */
export function Menu({ pausa, parado, alJugar, alCerrar, children }: { pausa: boolean; parado: boolean; alJugar: () => void; alCerrar: () => void; children?: React.ReactNode }) {
 const jugar = useRef<HTMLButtonElement>(null);
 useEffect(() => { jugar.current?.focus({ preventScroll: true }); }, []);
 return <div className="calle-menu" role="dialog" aria-modal="true" aria-label={parado ? 'Pausa' : 'Menú'}>
  <div className="calle-menu-caja">
   <button className="calle-menu-cerrar" type="button" aria-label="Cerrar el menú" title="Cerrar (Esc)" onClick={alCerrar}>
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
   </button>
   <h1>Paint <i>&amp;</i> Run</h1>
   {parado && <p className="calle-menu-pausa">En pausa</p>}
   <button ref={jugar} className="calle-boton calle-menu-jugar" type="button" onClick={alJugar}>{pausa ? 'Seguir' : 'Jugar'}</button>
   <button className="calle-boton" type="button" disabled>Crear grupo<span>pronto</span></button>
   {children}
  </div>
 </div>;
}
