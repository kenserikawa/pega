// Los controles de escritorio: abajo, dibujados como teclas que se encienden mientras se pulsan.
import React, { useEffect, useState } from 'react';
import { useTextos } from './useTextos.ts';
import { encendidas, type Momento, nombreRaton, normal } from './teclado.ts';

/** Algo que se puede hacer ahora: con su tecla abajo en escritorio, o como botón arriba en pantalla táctil. */
export type Mando = {
 tecla: string; rotulo: string; nombre: string; al: () => void;
 principal?: boolean;
 /** Ahora no se puede, pero al tocarlo dice por qué. */
 apagado?: boolean;
 /** No hace nada. */
 inactivo?: boolean;
};

const RUEDA_MS = 600; // lo que sigue encendida la rueda tras el último giro: da tiempo a leer lo que hace

/** Las teclas y los botones del ratón que están pulsados ahora. */
function usePulsadas(): ReadonlySet<string> {
 const [pulsadas, setPulsadas] = useState<ReadonlySet<string>>(new Set());
 useEffect(() => {
  let rueda: ReturnType<typeof setTimeout> | undefined;
  const poner = (k: string, si: boolean) => setPulsadas(p => {
   if (p.has(k) === si) return p;
   const q = new Set(p);
   if (si) q.add(k); else q.delete(k);
   return q;
  });
  const baja = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.metaKey && !e.altKey) poner(normal(e.key), true); };
  const sube = (e: KeyboardEvent) => poner(normal(e.key), false);
  // `buttons` y no `button`: con dos botones a la vez, el segundo no manda pointerdown ni pointerup.
  const raton = (e: PointerEvent) => { if (e.pointerType === 'mouse') { poner('clic', (e.buttons & 1) === 1); poner('central', (e.buttons & 4) === 4); } };
  const gira = (e: WheelEvent) => {
   if (!e.deltaY) return;
   poner('acerca', e.deltaY < 0); poner('aleja', e.deltaY > 0);
   clearTimeout(rueda); rueda = setTimeout(() => { poner('acerca', false); poner('aleja', false); }, RUEDA_MS);
  };
  const nada = () => setPulsadas(p => (p.size ? new Set() : p));
  // En captura: se encienden aunque otro se quede el evento.
  const o = { capture: true, passive: true };
  addEventListener('keydown', baja, o); addEventListener('keyup', sube, o);
  addEventListener('pointerdown', raton, o); addEventListener('pointerup', raton, o); addEventListener('pointercancel', raton, o);
  addEventListener('wheel', gira, o);
  addEventListener('blur', nada); document.addEventListener('visibilitychange', nada);
  return () => {
   clearTimeout(rueda);
   removeEventListener('keydown', baja, o); removeEventListener('keyup', sube, o);
   removeEventListener('pointerdown', raton, o); removeEventListener('pointerup', raton, o); removeEventListener('pointercancel', raton, o);
   removeEventListener('wheel', gira, o);
   removeEventListener('blur', nada); document.removeEventListener('visibilitychange', nada);
  };
 }, []);
 return pulsadas;
}

const LETRAS = [['w', 'W'], ['a', 'A'], ['s', 'S'], ['d', 'D']];

const ENCENDIDO = '#ffd23f'; // el amarillo de paleta.ts: en tinta, sobre la mesa azul del aire, parecía un hueco

/** `central`: el dibujo señala la rueda, que también es un botón. */
function Raton({ clic, rueda, central }: { clic: boolean; rueda: boolean; central?: boolean }) {
 return <svg className="calle-raton" viewBox="0 0 28 40" width="28" height="40">
  <rect x="1" y="1" width="26" height="38" rx="13" fill="#fff" />
  {clic && <path d="M14 1A13 13 0 0 0 1 14V17H14Z" fill={ENCENDIDO} />}
  <path d="M1 17H27M14 1V17" />
  <rect x="11.5" y="6" width="5" height="8" rx="2.5" fill={rueda ? ENCENDIDO : central ? '#9fb2ee' : '#fff'} />
  <rect x="1" y="1" width="26" height="38" rx="13" />
 </svg>;
}

/** `espacio`: lo que hace ahora esa tecla a pie de calle; null, nada. `cuelga`: colgado de la cuerda no se anda, se sube y se baja. `chorro`: se pinta con el extintor. */
export function Teclas({ momento, mandos, espacio, cuelga = false, chorro = false }: { momento: Momento; mandos: Mando[]; espacio: string | null; cuelga?: boolean; chorro?: boolean }) {
 const { teclas: T } = useTextos(), pulsadas = usePulsadas(), luz = encendidas(pulsadas, momento, chorro);
 const cap = (k: string, rotulo: string, clase = '') => <kbd key={k} className={`calle-cap ${clase}${luz.has(k) ? ' calle-pulsada' : ''}`}>{rotulo}</kbd>;
 const aPie = momento !== 'aire', rueda = pulsadas.has('acerca') || pulsadas.has('aleja');
 // Tras pulsar con el ratón se quita el foco: si no, Espacio pulsaría el botón otra vez en vez de saltar.
 return <div className="calle-teclas" onClick={e => { if (e.detail) (e.target as Element).closest('button')?.blur(); }}>
  {/* Solo dibujo: estas se usan con el teclado y el ratón de verdad. */}
  <div className="calle-teclas-grupo" aria-hidden="true">
   {aPie && <>
    <span className="calle-tecla"><span className="calle-wasd">{LETRAS.filter(([k]) => !cuelga || momento === 'crear' || k === 'w' || k === 's').map(([k, r]) => cap(k, r, `calle-cap-${k}`))}</span><span className="calle-tecla-nombre">{chorro ? T.moverVista : momento === 'crear' ? T.mover : cuelga ? T.subirYBajar : T.andar}</span></span>
    {!chorro && (momento === 'crear' || !cuelga) && <span className="calle-tecla">{cap('Shift', T.mayus, 'calle-cap-mayus')}<span className="calle-tecla-nombre">{momento === 'crear' ? T.deprisa : T.correr}</span></span>}
    {(momento === 'crear' || espacio) && <span className="calle-tecla">{cap(' ', T.espacio, 'calle-cap-espacio')}<span className="calle-tecla-nombre">{momento === 'crear' ? T.pintar : espacio}</span></span>}
   </>}
   {/* Un solo ratón: se enciende lo que se pulsa y el nombre dice lo que se está haciendo. */}
   <span className="calle-tecla calle-tecla-raton"><Raton clic={pulsadas.has('clic')} rueda={aPie ? rueda && momento === 'crear' && !chorro : rueda || pulsadas.has('central')} central={!aPie} /><span className="calle-tecla-nombre">{chorro ? T.pintar : nombreRaton(pulsadas, momento)}</span></span>
  </div>
  <div className="calle-teclas-grupo">
   {mandos.map(m => <button key={m.tecla} className={`calle-tecla${m.principal ? ' calle-tecla-principal' : ''}`} type="button" disabled={m.inactivo} aria-disabled={m.apagado || undefined} onClick={m.al}>
    <kbd className={`calle-cap${luz.has(m.tecla) ? ' calle-pulsada' : ''}`} aria-hidden="true">{m.rotulo}</kbd><span className="calle-tecla-nombre">{m.nombre}</span>
   </button>)}
  </div>
 </div>;
}
