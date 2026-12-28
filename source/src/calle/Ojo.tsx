// El ojo de sigilo. Cambia en cada fotograma: se dibuja directamente en el SVG, sin pasar por React.
import React, { forwardRef } from 'react';

const PESTANAS = 26;
const parpado = (alto: number) => `Q32 ${20 - alto} 60 20`;

/** `v`: lo abierto que está, de 0 a 1; null lo quita. */
export function dibujarOjo(svg: SVGSVGElement | null, v: number | null): void {
 if (!svg) return;
 svg.classList.toggle('calle-ojo-visible', v !== null);
 if (v === null) return;
 svg.classList.toggle('calle-ojo-descubierto', v === 1);
 const a = v * PESTANAS, forma = `M4 20 ${parpado(a)} Q32 ${20 + Math.max(a, 7)} 4 20Z`;
 // Cerrado, la línea del párpado queda abajo, como un ojo que duerme.
 const cerrado = v < 0.04, d = cerrado ? 'M4 20 Q32 29 60 20' : forma;
 for (const p of svg.querySelectorAll<SVGPathElement>('[data-forma]')) p.setAttribute('d', d);
 svg.classList.toggle('calle-ojo-cerrado', cerrado);
}

export const Ojo = forwardRef<SVGSVGElement>(function Ojo(_, ref) {
 return <svg ref={ref} className="calle-ojo" viewBox="0 0 64 40" aria-hidden="true">
  <clipPath id="calle-ojo-recorte"><path data-forma="" d="M4 20Q32 29 60 20" /></clipPath>
  <path className="calle-ojo-borde" data-forma="" /><path className="calle-ojo-blanco" data-forma="" />
  <circle className="calle-ojo-iris" cx="32" cy="20" r="8.5" clipPath="url(#calle-ojo-recorte)" />
 </svg>;
});
