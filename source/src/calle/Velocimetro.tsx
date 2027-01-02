// La pantallita de las bicis de BiciMAD y de los patinetes: carcasa negra y dígitos verdes con la velocidad. Solo sale yendo en una.
import React, { useEffect, useState } from 'react';
import type { Escena } from './escena.ts';
import { useTextos } from './useTextos.ts';
import { cifras, SEGMENTOS } from './velocimetro.ts';

/** Cada segmento, en una cifra de 20 × 36. */
const TRAZOS: Record<(typeof SEGMENTOS)[number], string> = {
 a: 'M3 0H17L13.5 4H6.5Z', b: 'M20 2.5V16.5L18 17.5 16 15.5V6Z', c: 'M20 19.5V33.5L16 30V20.5L18 18.5Z', d: 'M3 36H17L13.5 32H6.5Z',
 e: 'M0 19.5V33.5L4 30V20.5L2 18.5Z', f: 'M0 2.5V16.5L2 17.5 4 15.5V6Z', g: 'M5 16H15L17 18 15 20H5L3 18Z',
};

export function Velocimetro({ escena, visible }: { escena: Escena; visible: boolean }) {
 const { vista: V } = useTextos(), [n, setN] = useState(escena.velocidad);
 useEffect(() => {
  escena.alVelocidad = setN;
  setN(escena.velocidad);
  return () => { escena.alVelocidad = null; };
 }, [escena]);
 if (n === null) return null;
 return <div className="calle-velocimetro" role="img" aria-label={V.velocidad} style={{ visibility: visible ? undefined : 'hidden' }}>
  <svg viewBox="-4 -4 86 44" aria-hidden="true">
   {cifras(n).map((si, k) => <g key={k} transform={`translate(${k * 27} 0) skewX(-5)`}>
    {SEGMENTOS.map(s => <path key={s} d={TRAZOS[s]} className={si.includes(s) ? 'calle-velocimetro-si' : undefined} />)}
   </g>)}
   <text x="80" y="36" textAnchor="end">km/h</text>
  </svg>
 </div>;
}
