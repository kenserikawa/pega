// La rueda de gestos: ocho rodajas en el orden de EMOTES, desde arriba y en sentido horario, y el centro para quitar el que haya.
// Se elige con el ratón, el dedo o el teclado (las teclas las atiende VistaCalle, que no deja pasar ninguna al juego).
import React, { useEffect, useRef } from 'react';
import { CENTRO_RUEDA, type Emote, EMOTES, rodajaDe } from './emotes.ts';
import { recordarFoco } from './red/foco.ts';
import { useTextos } from './useTextos.ts';

const N = EMOTES.length, HUECO = 0.022, FUERA = 98, DENTRO = CENTRO_RUEDA * 100 + 2, ROTULO = 34;
const en = (radio: number, a: number) => `${(radio * Math.sin(a)).toFixed(2)} ${(-radio * Math.cos(a)).toFixed(2)}`;
/** La rodaja `i`, en un lienzo de −100 a 100 con el centro en medio. */
function rodaja(i: number): string {
 const medio = (i * 2 * Math.PI) / N, a = medio - Math.PI / N + HUECO, b = medio + Math.PI / N - HUECO;
 return `M${en(DENTRO, a)}L${en(FUERA, a)}A${FUERA} ${FUERA} 0 0 1 ${en(FUERA, b)}L${en(DENTRO, b)}A${DENTRO} ${DENTRO} 0 0 0 ${en(DENTRO, a)}Z`;
}
const RODAJAS = EMOTES.map((_, i) => rodaja(i));

/**
 * `puesto`: el gesto que lleva ahora el muñeco. `marcada`: la rodaja bajo el puntero o elegida con las flechas. `alElegir(null)` lo quita.
 * `teclas`: en escritorio, cada rodaja dice su número.
 */
export function Rueda({ puesto, marcada, alMarcar, alElegir, alCerrar, teclas }: { puesto: Emote | null; marcada: number | null; alMarcar: (i: number | null) => void; alElegir: (e: Emote | null) => void; alCerrar: () => void; teclas: boolean }) {
 const T = useTextos(), G = T.gestos, caja = useRef<HTMLDivElement>(null);
 // El foco entra en la rueda y, al cerrarla, vuelve a donde estaba.
 useEffect(() => { const volver = recordarFoco(); caja.current?.focus(); return volver; }, []);
 const donde = (e: { clientX: number; clientY: number }) => {
  const r = caja.current!.getBoundingClientRect();
  return rodajaDe(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), r.width / 2);
 };
 const alPulsar = (e: React.MouseEvent) => {
  // Con el teclado (Intro o Espacio sobre un botón) no hay sitio: vale el botón.
  const i = (e.target as Element).closest<HTMLElement>('[data-i]')?.dataset.i, d = e.detail === 0 && i !== undefined ? (i === 'centro' ? 'centro' : +i) : donde(e);
  if (d === null) alCerrar(); else alElegir(d === 'centro' ? null : EMOTES[d]);
 };
 return <div className="calle-rueda" role="dialog" aria-label={G.titulo} aria-modal="true" onClick={alPulsar} onPointerMove={e => { const d = donde(e); alMarcar(typeof d === 'number' ? d : null); }} onPointerLeave={() => alMarcar(null)}>
  <div className="calle-rueda-caja" ref={caja} tabIndex={-1}>
   <svg viewBox="-100 -100 200 200" aria-hidden="true">
    <circle r={FUERA} className="calle-rueda-sombra" transform="translate(3 3)" /><circle r={FUERA} className="calle-rueda-fondo" />
    {RODAJAS.map((d, i) => <path key={i} d={d} className={`${marcada === i ? 'calle-rueda-marcada' : ''}${puesto === EMOTES[i] ? ' calle-rueda-puesta' : ''}`} />)}
    <circle r={CENTRO_RUEDA * 100 - 2} className={marcada === null ? undefined : 'calle-rueda-apagado'} />
   </svg>
   {EMOTES.map((e, i) => {
    const a = (i * 2 * Math.PI) / N;
    return <button key={e} type="button" data-i={i} className={`calle-rueda-rodaja${marcada === i ? ' calle-rueda-marcada' : ''}${puesto === e ? ' calle-rueda-puesta' : ''}`} aria-pressed={puesto === e}
     style={{ left: `${50 + ROTULO * Math.sin(a)}%`, top: `${50 - ROTULO * Math.cos(a)}%` }} onFocus={() => alMarcar(i)}>
     {teclas && <kbd aria-hidden="true">{i + 1}</kbd>}<span>{G.nombre[e]}</span>
    </button>;
   })}
   <button type="button" data-i="centro" className="calle-rueda-centro" aria-label={puesto ? G.quitarlo(G.nombre[puesto]) : G.cerrarlos} onFocus={() => alMarcar(null)}>
    <strong>{G.titulo}</strong>{teclas && <kbd aria-hidden="true">V</kbd>}<span>{puesto ? G.quitar : T.cerrar}</span>
   </button>
  </div>
 </div>;
}
