// El expediente en pantalla: el lienzo de la ficha tal cual, y los botones de compartir y cerrar.
import React, { useEffect, useRef, useState } from 'react';
import { compartir, FICHERO, type Ficha, hacerFicha, resumen } from './expediente.ts';
import { sinMovimiento } from './movimiento.ts';
import { siguienteFoco } from './red/foco.ts';
import { useTextos } from './useTextos.ts';

/** `hacer`: se llama una vez. `fundido`: tapa la calle poco a poco, como el cartel de salida. */
export function Expediente({ hacer, fundido, alCerrar }: { hacer: () => Promise<Ficha>; fundido: boolean; alCerrar: () => void }) {
 const [ficha, setFicha] = useState<Ficha | null>(null), [dicho, setDicho] = useState<'descargada' | 'sinImagen' | null>(null), T = useTextos(), E = T.expediente, escrita = useRef(T);
 const panel = useRef<HTMLDivElement>(null), hueco = useRef<HTMLDivElement>(null), cerrar = useRef(alCerrar);
 cerrar.current = alCerrar;
 useEffect(() => { let vivo = true; void hacer().then(f => { if (vivo) setFicha(f); }); return () => { vivo = false; }; }, []);
 // La ficha es una imagen: en otro idioma se hace otra, con la misma foto.
 useEffect(() => { if (escrita.current === T) return; escrita.current = T; setDicho(null); setFicha(f => f && hacerFicha(f.datos, f.foto)); }, [T]);
 useEffect(() => { if (ficha) hueco.current?.replaceChildren(ficha.lienzo); }, [ficha]);
 useEffect(() => {
  panel.current?.focus();
  const tecla = (e: KeyboardEvent) => {
   if (e.key !== 'Escape' && e.key !== 'Tab') return;
   e.preventDefault();
   e.stopPropagation(); // al cerrarse, el menú vuelve a escuchar: este Escape no es para él
   if (e.key === 'Escape') { cerrar.current(); return; }
   const botones = [...panel.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
   botones[siguienteFoco(botones.length, botones.indexOf(document.activeElement as HTMLButtonElement), e.shiftKey)].focus();
  };
  document.addEventListener('keydown', tecla, true);
  return () => document.removeEventListener('keydown', tecla, true);
 }, []);
 const dar = async () => {
  setDicho(null);
  try { if (await compartir(await ficha!.png) === 'descargada') setDicho('descargada'); } catch { setDicho('sinImagen'); }
 };
 return <div className="calle-expediente" role="dialog" aria-modal="true" aria-label={E.titulo}>
  {fundido && <div className="calle-salida-fondo" style={sinMovimiento() ? { animation: 'none' } : undefined} aria-hidden="true" />}
  <div className="calle-expediente-panel" ref={panel} tabIndex={-1}>
   <div className="calle-expediente-ficha" ref={hueco} role="img" aria-label={ficha ? resumen(ficha.datos) : E.revelando}>{!ficha && <p>{E.revelandola}</p>}</div>
   <div className="calle-expediente-botones">
    <button type="button" className="calle-boton calle-expediente-dar" disabled={!ficha} onClick={() => void dar()}>{E.compartir}</button>
    <button type="button" className="calle-boton" onClick={alCerrar}>{T.cerrar}</button>
   </div>
   <p className="calle-expediente-dicho" role="status">{dicho === 'descargada' ? E.descargada(FICHERO) : dicho && E[dicho]}</p>
  </div>
 </div>;
}
