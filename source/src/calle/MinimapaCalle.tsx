// El minimapa, el nombre de la calle y el mapa ampliado que se abre al tocarlo. Cambian en cada fotograma: se dibujan directamente, sin pasar por React.
import React, { useEffect, useRef } from 'react';
import type { Punto } from '../../datos/lib/tipos.ts';
import { crewActiva } from '../comun/crews.ts';
import { sinMovimiento } from './movimiento.ts';
import type { Escena } from './escena.ts';
import { calleEn, DIBUJO_AGUA, DIBUJO_BICI, DIBUJO_ESCALERA, DIBUJO_FAMOSA, DIBUJO_MOCHILA, DIBUJO_MONUMENTO, DIBUJO_PATINETE, DIBUJO_PILON, DIBUJO_PINCEL, MapaGrande, Minimapa, RADIO_BICI } from './minimapa.ts';
import { BOCAS } from './metro.ts';
import { AZUL_GRIS } from './paleta.ts';
import { type Viaje, Rombo, ViajeMetro } from './ViajeMetro.tsx';
import { useTextos } from './useTextos.ts';
import { COLOR_SEDE, DIBUJO_SEDE, type TipoSede } from './sedes.ts';

const escalerasDe = (e: Escena) => [...(e.mundo().escaleras ?? []), ...(e.mundo().manos ?? [])].map(x => x.pie);
const bocasDe = (e: Escena) => (e.zona.id === 'malasana' ? BOCAS.map(b => b.p) : []);

/** `duenas`: de qué crew es cada calle, jugando online. */
export function MinimapaCalle({ escena, visible, duenas, alAbrir }: { duenas?: Record<string, string>; escena: Escena; visible: boolean; alAbrir: () => void }) {
 const { mapa: M } = useTextos(), lienzo = useRef<HTMLCanvasElement>(null), rotulo = useRef<HTMLSpanElement>(null), rotular = useRef(() => {}), suyas = useRef(duenas ?? {}), mapa = useRef<Minimapa | null>(null);
 suyas.current = duenas ?? {};
 useEffect(() => {
  const { edificios, limite, calles } = escena.zona, m = mapa.current = new Minimapa(lienzo.current!, { edificios, limite, calles, recintos: escena.mundo().recintos, monumentos: escena.sitiosMonumentos, metros: bocasDe(escena), escaleras: escalerasDe(escena) });
  let mirado: Punto | null = null, calle: string | null = null, abajo = false;
  m.tenir(suyas.current);
  rotular.current = () => { const crew = !abajo && calle && crewActiva(suyas.current[calle]); if (rotulo.current) rotulo.current.textContent = (abajo ? 'Metro Noviciado' : calle ?? '') + (crew ? ` · ${crew.siglas}` : ''); };
  escena.alMapa = x => {
   m.dibujar(x, sinMovimiento() ? null : performance.now() / 1000);
   if (!!x.planta === abajo && mirado && Math.hypot(x.p[0] - mirado[0], x.p[1] - mirado[1]) < 1) return;
   abajo = !!x.planta;
   mirado = [x.p[0], x.p[1]];
   calle = calleEn(calles, x.p, calle);
   rotular.current();
  };
  escena.pedirDibujo();
  return () => { escena.alMapa = null; mapa.current = null; };
 }, [escena]);
 useEffect(() => { if (mapa.current?.tenir(duenas ?? {})) { rotular.current(); escena.pedirDibujo(); } }, [escena, duenas]);
 return <div className="calle-mapa" style={{ visibility: visible ? undefined : 'hidden' }}>
  <button type="button" aria-label={M.ampliar} onClick={e => { if (e.detail) e.currentTarget.blur(); alAbrir(); }}><canvas ref={lienzo} aria-hidden="true" /></button><span ref={rotulo} />
 </div>;
}

const Bici = ({ mochila, patinete }: { mochila?: boolean; patinete?: boolean }) => <svg viewBox={`${-RADIO_BICI - 1} ${-RADIO_BICI - 1} ${2 * RADIO_BICI + 2} ${2 * RADIO_BICI + 2}`} aria-hidden="true">
 <circle r={RADIO_BICI} fill="#ffd23f" /><path d={patinete ? DIBUJO_PATINETE : DIBUJO_BICI} fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />{mochila && <path d={DIBUJO_MOCHILA} fill="#d3122c" />}
</svg>;

const Sede = ({ tipo }: { tipo: TipoSede }) => <svg viewBox="-15 -15 30 30" aria-hidden="true"><circle r="14" fill={COLOR_SEDE[tipo]} /><path d={DIBUJO_SEDE[tipo]} fill="#fff" stroke="none" /></svg>;

/** El barrio a pantalla completa. Se arrastra si no cabe entero. `viaje`: abierto desde una boca de metro, para elegir a cuál se va. */
export function MapaAmpliado({ escena, enPausa, duenas, alCerrar, viaje }: { duenas?: Record<string, string>; escena: Escena; enPausa: boolean; alCerrar: () => void; viaje?: Viaje }) {
 const T = useTextos(), M = T.mapa, lienzo = useRef<HTMLCanvasElement>(null), cerrar = useRef<HTMLButtonElement>(null), mapa = useRef<MapaGrande | null>(null);
 const colocar = useRef<(() => void) | null>(null), suyas = useRef(duenas ?? {});
 suyas.current = duenas ?? {};
 const dibujar = () => { mapa.current?.dibujar(escena.enMapa, enPausa || sinMovimiento() ? null : performance.now() / 1000); colocar.current?.(); };
 useEffect(() => {
  const { edificios, limite, calles } = escena.zona;
  mapa.current = new MapaGrande(lienzo.current!, { edificios, limite, calles, recintos: escena.mundo().recintos, monumentos: escena.sitiosMonumentos, metros: bocasDe(escena), escaleras: escalerasDe(escena) }, escena.enMapa.p);
  mapa.current.tenir(suyas.current);
  cerrar.current?.focus({ preventScroll: true });
  const o = new ResizeObserver(dibujar); // dibuja también al empezar
  o.observe(lienzo.current!);
  // Con el tiempo en marcha, lo que se mueve se mueve también aquí.
  const t = enPausa ? undefined : setInterval(dibujar, 100);
  return () => { o.disconnect(); clearInterval(t); mapa.current = null; };
 }, [escena, enPausa]);
 useEffect(() => { if (mapa.current?.tenir(duenas ?? {})) dibujar(); }, [duenas]);
 const dedo = useRef<{ id: number; x: number; y: number } | null>(null);
 const suelta = (e: React.PointerEvent) => { if (e.pointerId === dedo.current?.id) dedo.current = null; };
 return <div className="calle-plano" role="dialog" aria-modal="true" aria-label={viaje ? M.aQueEstacion : M.titulo}>
  <canvas ref={lienzo} aria-hidden="true"
   onPointerDown={e => { if (dedo.current) return; dedo.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* puntero ya suelto */ } }}
   onPointerMove={e => { const d = dedo.current; if (e.pointerId !== d?.id) return; mapa.current?.arrastrar(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; dibujar(); }}
   onPointerUp={suelta} onPointerCancel={suelta} />
  {viaje && <ViajeMetro {...viaje} aqui={escena.enMapa.p} mapa={mapa} colocar={colocar} dibujar={dibujar} />}
  <div className="calle-plano-barra">
   {viaje ? <strong>{M.cual}</strong> : enPausa && <strong>{M.enPausa}</strong>}{escena.bajoTierra && <strong>{M.enElMetro}</strong>}
   <button ref={cerrar} className="calle-boton" type="button" onClick={alCerrar}>{T.cerrar}</button>
  </div>
  {!viaje && <p className="calle-plano-leyenda"><span><svg viewBox="-11 -11 22 22" aria-hidden="true"><path d="M0,-9L6.5,7L0,3.5L-6.5,7Z" fill="#ffd23f" strokeWidth="2" strokeLinejoin="round" /></svg>{M.tu}</span>{escena.losDemas && <span><svg viewBox={`${-RADIO_BICI - 1} ${-RADIO_BICI - 1} ${2 * RADIO_BICI + 2} ${2 * RADIO_BICI + 2}`} aria-hidden="true"><circle r={RADIO_BICI} fill="#16151c" /><path d="M0,-9L6.5,7L0,3.5L-6.5,7Z" fill="#fff" strokeWidth="2" strokeLinejoin="round" /></svg>{M.otros}</span>}<span><svg viewBox={`${-RADIO_BICI - 1} ${-RADIO_BICI - 1} ${2 * RADIO_BICI + 2} ${2 * RADIO_BICI + 2}`} aria-hidden="true"><circle r={RADIO_BICI} fill="#ffd23f" /><path d={DIBUJO_PINCEL} fill="#16151c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>{M.aMedias}</span>{escena.deTuyas.famosas.length > 0 && <span><svg viewBox={`${-RADIO_BICI - 1} ${-RADIO_BICI - 1} ${2 * RADIO_BICI + 2} ${2 * RADIO_BICI + 2}`} aria-hidden="true"><circle r={RADIO_BICI} fill="#fff" /><path d={DIBUJO_FAMOSA} fill="#1f3fae" stroke="none" /></svg>{M.famosa}</span>}<span><Bici />{M.bicimad}</span><span><Bici mochila />{M.reparto}</span><span><Bici patinete />{M.patinete}</span><span><svg viewBox={`${-RADIO_BICI - 1} ${-RADIO_BICI - 1} ${2 * RADIO_BICI + 2} ${2 * RADIO_BICI + 2}`} aria-hidden="true"><circle r={RADIO_BICI} fill="#fff" /><path d={DIBUJO_MONUMENTO} fill="#1f3fae" stroke="none" /></svg>{M.monumentos}</span><span><svg viewBox={`${-RADIO_BICI - 1} ${-RADIO_BICI - 1} ${2 * RADIO_BICI + 2} ${2 * RADIO_BICI + 2}`} aria-hidden="true"><circle r={RADIO_BICI} fill="#fff" /><path d={DIBUJO_PILON} fill="#1f3fae" stroke="none" /><path d={DIBUJO_AGUA} fill="none" style={{ stroke: '#1f3fae' }} strokeWidth="2" strokeLinecap="round" /></svg>{M.fuentes}</span><span><Sede tipo="comisaria" />{M.comisaria}</span><span><Sede tipo="hospital" />{M.hospital}</span><span><Rombo />{M.metro}</span>{escalerasDe(escena).length > 0 && <span><svg viewBox={`${-RADIO_BICI - 1} ${-RADIO_BICI - 1} ${2 * RADIO_BICI + 2} ${2 * RADIO_BICI + 2}`} aria-hidden="true"><path d={DIBUJO_ESCALERA} fill="none" style={{ stroke: AZUL_GRIS }} strokeWidth="1.9" strokeLinecap="round" /></svg>{M.escalera}</span>}</p>}
 </div>;
}
