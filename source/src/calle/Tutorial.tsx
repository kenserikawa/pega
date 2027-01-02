// Lo que se ve del tutorial: la tarjeta de los pasos que se leen y la línea de los que se hacen. Lo que se decide está en tutorial.ts.
// Aparecen y se van de golpe, también sin «reducir movimiento».
import React, { useEffect, useRef } from 'react';
import { rodear } from './Cuaderno.tsx';
import { useTextos } from './useTextos.ts';
import { hazDe, type Paso, textoDe } from './tutorial.ts';

/** `n` de `de`: por dónde se va. Sin `alAnterior`, no hay anterior; sin `alSaltar`, no se puede. `previo`: por qué sale. `si`: lo que dice el botón de seguir. */
export type PropsTarjeta = { paso: Paso | null; tactil: boolean; n: number; de: number; alSeguir: () => void; alAnterior?: () => void; /** Da por hechos todos y cierra. */ alSaltar?: () => void; previo?: string; si?: string; /** Cierra donde está. */ alCerrar: () => void };

export function Tarjeta({ paso, tactil, n, de, alSeguir, alAnterior, alSaltar, alCerrar, previo, si }: PropsTarjeta) {
 const T = useTextos(), L = T.tarjeta, panel = useRef<HTMLDivElement>(null), cerrar = useRef(alCerrar), id = paso?.id;
 cerrar.current = alCerrar;
 useEffect(() => { panel.current?.focus({ preventScroll: true }); }, [id]);
 useEffect(() => {
  if (!id) return;
  // En todo el documento: el foco se puede perder, y Esc y el tabulador siguen siendo de la tarjeta, no del juego.
  const tecla = (e: KeyboardEvent) => {
   if (e.key !== 'Escape' && e.key !== 'Tab') return;
   e.stopPropagation();
   if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) cerrar.current(); } else rodear(e, panel.current!);
  };
  document.addEventListener('keydown', tecla, true);
  return () => document.removeEventListener('keydown', tecla, true);
 }, [!id]);
 if (!paso) return null;
 // El fondo no se ve, pero recoge los toques: con la tarjeta delante, los controles no hacen caso.
 return <div className="calle-tutorial" onMouseDown={e => { if (e.target === e.currentTarget) e.preventDefault(); }}>
  <div ref={panel} className="calle-tutorial-tarjeta" role="dialog" aria-modal="true" aria-labelledby="calle-tutorial-titulo" aria-describedby="calle-tutorial-texto" tabIndex={-1}>
   <div className="calle-tutorial-cabeza"><h2 id="calle-tutorial-titulo">{paso.titulo}</h2><span>{L.vaPor(n, de)}</span><button type="button" className="calle-boton" onClick={alCerrar}>{T.cerrar}</button></div>
   {previo && <p className="calle-tutorial-previo">{previo}</p>}
   <p id="calle-tutorial-texto">{textoDe(paso, tactil)}</p>
   <div className="calle-tutorial-botones">
    {alSaltar && <button type="button" className="calle-boton" onClick={alSaltar}>{T.saltar}</button>}
    {alAnterior && <button type="button" className="calle-boton" onClick={alAnterior}>{L.anterior}</button>}
    <button type="button" className="calle-boton calle-tutorial-si" onClick={alSeguir}>{si ?? (n < de ? L.siguiente : L.terminar)}</button>
   </div>
  </div>
 </div>;
}

/** Sin parar nada. `alLeer`: abre su explicación en tarjeta; sin él (pintando), no sale. Los obligatorios no se saltan: se dejan para luego (`alDejar`). */
export const Linea = ({ paso, tactil, pintando = false, alLeer, alSaltar, alDejar }: { paso: Paso; tactil: boolean; pintando?: boolean; alLeer?: () => void; alSaltar?: () => void; alDejar?: () => void }) => {
 const T = useTextos(), L = T.tarjeta;
 return <div className={`calle-pista calle-tutorial-linea${pintando ? ' calle-pista-crear' : ''}`} onClick={e => { if (e.detail) (e.target as Element).closest('button')?.blur(); }}>
  <span role="status">{hazDe(paso, tactil) ?? paso.titulo}</span>
  <i>{alLeer && <button type="button" onClick={alLeer}>{L.como}</button>}{alSaltar && <button type="button" onClick={alSaltar} aria-label={L.saltarlo}>{T.saltar}</button>}{alDejar && <button type="button" onClick={alDejar}>{L.ahoraNo}</button>}</i>
 </div>;
};
