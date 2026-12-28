// El minimapa y el nombre de la calle. Cambian en cada fotograma: se dibujan directamente, sin pasar por React.
import React, { useEffect, useRef } from 'react';
import type { Punto } from '../../datos/lib/tipos.ts';
import type { Escena } from './escena.ts';
import { calleEn, Minimapa } from './minimapa.ts';

export function MinimapaCalle({ escena, visible }: { escena: Escena; visible: boolean }) {
 const lienzo = useRef<HTMLCanvasElement>(null), rotulo = useRef<HTMLSpanElement>(null);
 useEffect(() => {
  const { edificios, limite, calles } = escena.zona, mapa = new Minimapa(lienzo.current!, { edificios, limite, recintos: escena.mundo().recintos });
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  let mirado: Punto | null = null, calle: string | null = null;
  escena.alMapa = x => {
   mapa.dibujar(x, quieto.matches ? null : performance.now() / 1000);
   if (mirado && Math.hypot(x.p[0] - mirado[0], x.p[1] - mirado[1]) < 1) return;
   mirado = [x.p[0], x.p[1]];
   calle = calleEn(calles, x.p, calle);
   if (rotulo.current) rotulo.current.textContent = calle ?? '';
  };
  escena.pedirDibujo();
  return () => { escena.alMapa = null; };
 }, [escena]);
 return <div className="calle-mapa" style={{ visibility: visible ? undefined : 'hidden' }}>
  <canvas ref={lienzo} aria-hidden="true" /><span ref={rotulo} />
 </div>;
}
