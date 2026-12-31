// Lo que se ve al pintar en una pared: colores, boquillas del spray y salir; y el aviso de que viene la patrulla.
import React from 'react';
import { AJUSTES } from './ajustes.ts';
import { COLORES, NOMBRES } from './Paint.tsx';

/** Medio ángulo del chorro y motas de cada boquilla, para el dibujo. */
const CHORRO = [1.5, 6, 11], MOTAS = [[], [[27, 8], [27, 24]], [[24, 3.5], [29, 1.5], [24, 28.5], [29, 30.5], [20, 7], [20, 25]]];

/** El difusor de la lata, de lado, echando un chorro más o menos abierto. */
export function DibujoBoquilla({ cual }: { cual: number }) {
 const a = CHORRO[cual], alto = 5 + cual * 2.5;
 return <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" fill="currentColor">
  <path d={`M2 ${16 - alto}h${7 + cual}v${2 * alto}H2z`} />
  <rect x={9 + cual} y="14.5" width="2.5" height="3" />
  <path d={`M${12 + cual} 15.2L30 ${16 - a}V${16 + a}L${12 + cual} 16.8z`} opacity={1 - cual * 0.2} />
  {MOTAS[cual].map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="1" />)}
 </svg>;
}

/** La lata que se lleva en la mano, por si el muñeco queda fuera de cuadro: del color elegido y con el tapón de la boquilla. Se agita al sacarla y da un salto al cambiarla. */
function DibujoLata({ color, cual }: { color: string; cual: number }) {
 const a = 5 + cual * 1.5;
 return <svg className="calle-crear-lata" viewBox="0 0 24 44" width="22" height="40" aria-hidden="true" stroke="currentColor" strokeWidth="2">
  <g key={`${color}${cual}`}>
   <rect x={12 - a} y="2" width={2 * a} height="7" fill={color} />
   <path d="M5 13q0-4 7-4t7 4v28H5z" fill="#fff" />
   <rect x="5" y="19" width="14" height="13" fill={color} />
  </g>
 </svg>;
}

/** `cambiar`: pasa a otra hoja o a mano alzada, hasta el primer trazo. `valor`: lo que lleva, de 0 a 1. `dejar`: la quita de las que están a medias. */
export type HojaEnPared = { nombre: string; cambiar: (() => void) | null; valor: number | null; dejar: (() => void) | null };

/** `numeros`: cada color dice la tecla que lo elige. `alSalir`: en pantalla táctil, el botón de salir va aquí, para que arriba solo quede la línea de aviso. `hoja`: el boceto que se repasa. `chorro`: con el extintor, los metros que le quedan; no hay boquilla que elegir. */
export function Crear({ numeros, color, grosor, alColor, alBoquilla, alSalir, hoja = null, chorro = null }: { numeros: boolean; color: string; grosor: number; alColor: (c: string) => void; alBoquilla: (g: number) => void; alSalir?: () => void; hoja?: HojaEnPared | null; chorro?: number | null }) {
 return <section className="calle-crear" aria-label="Pintar">
  {hoja && <div className="calle-crear-hoja">
   {hoja.cambiar ? <button type="button" onClick={hoja.cambiar}>{hoja.nombre}<span aria-hidden="true">⟳</span></button> : <span>{hoja.nombre}</span>}
   {/* Hacia abajo: con 69,9 % todavía no está. */}
   {hoja.valor !== null && <b role="status">{Math.floor(hoja.valor * 100 + 1e-9)} %</b>}
   {hoja.dejar && <button type="button" onClick={hoja.dejar}>Dejarla</button>}
  </div>}
  <div className="calle-paint-colores" role="group" aria-label="Colores">
   {COLORES.map((c, i) => <button key={c} type="button" aria-label={NOMBRES[i]} aria-pressed={color === c} style={{ background: c }} onClick={() => alColor(c)}>{numeros && <kbd className="calle-numero" aria-hidden="true">{i + 1}</kbd>}</button>)}
  </div>
  <div className="calle-crear-boquillas" role="group" aria-label={chorro === null ? 'Boquilla' : 'Extintor'}>
   {chorro !== null && <b className="calle-crear-chorro" style={{ borderBottomColor: color }}>{chorro} m</b>}
   {chorro === null && <DibujoLata color={color} cual={Math.max(0, AJUSTES.boquillas.findIndex(b => b.grosor === grosor))} />}
   {chorro === null && AJUSTES.boquillas.map((b, i) => <button key={b.nombre} type="button" title={`Boquilla ${b.nombre.toLowerCase()}`} aria-label={`Boquilla ${b.nombre.toLowerCase()}`} aria-pressed={grosor === b.grosor} onClick={() => alBoquilla(b.grosor)}><DibujoBoquilla cual={i} /></button>)}
   {alSalir && <button type="button" className="calle-crear-salir" onClick={alSalir}>Salir</button>}
  </div>
 </section>;
}

/**
 * `segundos`: lo que falta para que se bajen (null, ya corren). `cerca`: metros al policía más próximo. `perdido`: de 0 (te
 * ven) a 1 (se rinden). `flecha`: por dónde vienen, en pantalla. `detenido`: te han cogido. `secreta`: es uno solo, de paisano. `uno`: es uno solo. `helicoptero`: vienen, o te siguen, en él.
 */
export type Alerta = { segundos: number | null; cerca: number; perdido: number; flecha: number; detenido: boolean; secreta: boolean; uno: boolean; helicoptero: boolean };

export function AvisoPatrulla({ alerta: a }: { alerta: Alerta }) {
 if (a.detenido) return <div className="calle-alerta" role="status">Te han cogido</div>;
 const corren = a.segundos === null, perdido = a.perdido > 0.1;
 return <>
  <div className={corren && !perdido ? 'calle-borde calle-borde-ven' : 'calle-borde'} aria-hidden="true" />
  <div className="calle-alerta">
   {/* Para el lector de pantalla, sin repetirlo cada segundo. */}
   <span className="calle-oculto" role="status">{!corren ? (a.helicoptero ? 'Viene un helicóptero.' : 'Viene la patrulla.') : perdido ? 'Te han perdido de vista.' : a.secreta ? '¡Corre! Un policía secreta te persigue.' : a.helicoptero ? (a.uno ? '¡Corre! Te persiguen un policía y un helicóptero.' : '¡Corre! Te sigue un helicóptero.') : a.uno ? '¡Corre! Un policía te persigue.' : '¡Corre! Dos policías te persiguen.'}</span>
   <span aria-hidden="true"><span className="calle-flecha" style={{ transform: `rotate(${a.flecha}rad)` }}>↑</span> {!corren ? `${a.helicoptero ? 'Helicóptero' : 'Patrulla'} en ${a.segundos} s` : perdido ? 'Te buscan: que no te vean' : `¡Corre! A ${a.cerca} m`}</span>
   {corren && <span className="calle-viendo" aria-hidden="true"><span style={{ transform: `scaleX(${a.perdido})` }} /></span>}
  </div>
 </>;
}

/** `que`: puede verte, te ha visto o está llamando. `nota`: de 0 a 1, lo que lleva de darse cuenta. `flecha`: dónde está, en pantalla. */
export type Testigo = { que: 'cerca' | 'visto' | 'llama'; nota: number; flecha: number; /** En el metro: a quien llaman es al guardia. */ guardia?: boolean };
const DE_TESTIGO: Record<Testigo['que'], string> = { cerca: 'Alguien puede verte', visto: 'Te han visto', llama: 'Está llamando a la policía' };

export function AvisoTestigo({ testigo: t }: { testigo: Testigo }) {
 const dice = t.que === 'llama' && t.guardia ? 'Está avisando al guardia' : DE_TESTIGO[t.que];
 return <div className={t.que === 'cerca' ? 'calle-alerta calle-testigo' : 'calle-alerta calle-testigo calle-visto'}>
  <span className="calle-oculto" role="status">{dice}</span>
  <span aria-hidden="true"><span className="calle-flecha" style={{ transform: `rotate(${t.flecha}rad)` }}>↑</span> {dice}</span>
  {t.que === 'cerca' && <span className="calle-viendo" aria-hidden="true"><span style={{ transform: `scaleX(${t.nota})` }} /></span>}
 </div>;
}
