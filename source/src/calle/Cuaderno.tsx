// Dibujar en el cuaderno, sentado en la calle. El papel, la espiral y la hoja que se pasa son de la escena (libreta.ts); aquí va la tinta, en un lienzo ajustado a la
// hoja, y los mandos, alrededor. Cuatro hojas de 4:3, cada una del tamaño de una pieza (2 × 1,5 m de pared), con los colores y las boquillas de «Pintar». Se guarda solo, trazo a trazo.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AJUSTES } from './ajustes.ts';
import { aCss, type Cuatro, desencajar, encajar, type VistaHoja } from './bloc.ts';
import { faltaEnHoja } from './boceto.ts';
import { CREW, type Cuaderno as Hojas } from './cuaderno.ts';
import { esTrazo, simplificarTrazo, type Trazo } from './graffiti.ts';
import { COLORES, NOMBRES } from './Paint.tsx';
import type { Impreso } from './libreta.ts';
import { pintarTrazo, PX } from './piezas.ts';
import { siguienteFoco } from './red/foco.ts';

const { ancho: ANCHO, alto: ALTO } = AJUSTES.zona, LIENZO = { width: Math.round(ANCHO * 1000 * PX), height: Math.round(ALTO * 1000 * PX) };
const FALTA = { vacia: 'Dibuja tu pieza.', corta: 'Le falta trazo.', pequena: 'Hazla más grande.', larga: 'Esta hoja está llena.' };

/** Del punto de la pantalla a los milímetros de la hoja, desde su centro y hacia arriba, sin salirse. `hoja`: dónde caen sus cuatro esquinas. */
export function aHoja(x: number, y: number, hoja: Cuatro): [number, number] {
 const en = (v: number, medio: number) => Math.round(Math.max(-1, Math.min(1, v)) * medio) || 0, [u, v] = desencajar(encajar(1, 1, hoja), x, y);
 return [en(u * 2 - 1, ANCHO * 500), en(1 - v * 2, ALTO * 500)];
}

const ENFOCABLES = 'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),summary';
/** El tabulador da la vuelta dentro de `en`. */
export function rodear(e: KeyboardEvent, en: Element) {
 e.preventDefault();
 const l = [...en.querySelectorAll<HTMLElement>(ENFOCABLES)].filter(b => b.checkVisibility());
 l[siguienteFoco(l.length, l.indexOf(document.activeElement as HTMLElement), e.shiftKey)]?.focus();
}

export type PropsCuaderno = {
 cuaderno: Hojas; /** Las siglas de la suya, jugando online: su pieza está en la primera hoja, y no se toca. */ crew?: string | null;
 /** Guarda la hoja; devuelve si ha podido. */ alCambiar: (n: number, trazos: Trazo[]) => boolean;
 /** Dónde está la hoja en la pantalla; null, mientras se mueve (al sentarse, al pasarla). */ vista: VistaHoja | null;
 /** Lo dibujado, para el papel de la escena. `dir`: hacia dónde se ha pasado la hoja. */ alHoja: (dibujo: HTMLCanvasElement, x: Impreso, dir: 0 | 1 | -1) => void;
 /** Con la hoja que se estaba viendo. */ alCerrar: (n: number) => void;
};

export function Cuaderno({ cuaderno, crew = null, alCambiar, vista, alHoja, alCerrar }: PropsCuaderno) {
 const [elegida, setN] = useState(cuaderno.ultima ?? (crew ? CREW : CREW + 1)), [color, setColor] = useState(COLORES[0]), [grosor, setGrosor] = useState(AJUSTES.boquillas[1].grosor);
 const [borrar, setBorrar] = useState(false), [aviso, setAviso] = useState<string | null>(null);
 const hoja = useRef<HTMLCanvasElement>(null), encima = useRef<HTMLCanvasElement>(null);
 const curso = useRef<{ dedo: number; puntos: number[] } | null>(null), pintados = useRef<Trazo[]>([]);
 const n = elegida === CREW && !crew ? CREW + 1 : elegida; // sin crew (al cerrar sesión), su hoja no se enseña
 const { trazos } = cuaderno.hojas[n], falta = faltaEnHoja(trazos), fija = n === CREW;
 const primera = crew ? CREW : CREW + 1, antes = n > primera, despues = n < cuaderno.hojas.length - 1, nombre = fija ? `Pieza de ${crew}` : `Hoja ${n + 1}`;
 // Al pasar de hoja los mandos se quedan donde estaban; la tinta se quita hasta que el papel vuelve a estar quieto.
 const [ultima, setUltima] = useState(vista), sitio = vista ?? ultima, raiz = useRef<HTMLDivElement>(null), hacia = useRef<0 | 1 | -1>(0);
 useEffect(() => { if (vista) setUltima(vista); }, [vista]);
 const pasar = (dir: 1 | -1) => {
  if (!vista || !(dir > 0 ? despues : antes)) return;
  aMedias.current(); hacia.current = dir;
  setN(n + dir); setBorrar(false); setAviso(null);
 };
 useEffect(() => {
  raiz.current?.focus({ preventScroll: true });
  // En todo el documento: al borrar, el botón con el foco desaparece, y las teclas tienen que seguir siendo del cuaderno.
  const tecla = (e: KeyboardEvent) => teclear.current(e);
  document.addEventListener('keydown', tecla, true);
  return () => document.removeEventListener('keydown', tecla, true);
 }, []);
 const teclear = useRef<(e: KeyboardEvent) => void>(() => {});
 teclear.current = e => {
  if (e.key === 'Tab') { e.stopPropagation(); rodear(e, raiz.current!); }
  else if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (!e.repeat) cerrar(); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.stopPropagation(); e.preventDefault(); if (!e.repeat) pasar(e.key === 'ArrowRight' ? 1 : -1); }
 };
 const cerrar = () => { aMedias.current(); alCerrar(n); };

 // React escucha los toques en modo pasivo: para que la hoja no se desplace al dibujar, se corta aquí a mano (como en Paint).
 useEffect(() => {
  const l = encima.current!, cortar = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
  l.addEventListener('touchstart', cortar, { passive: false });
  l.addEventListener('touchmove', cortar, { passive: false });
  return () => { l.removeEventListener('touchstart', cortar); l.removeEventListener('touchmove', cortar); };
 }, []);
 // Con un trazo más, solo se pinta ese; con cualquier otro cambio, la hoja entera.
 useLayoutEffect(() => {
  const c = hoja.current!.getContext('2d')!, habia = pintados.current, sigue = habia.length > 0 && trazos.length === habia.length + 1 && habia.every((t, i) => t === trazos[i]);
  if (!sigue) c.clearRect(0, 0, LIENZO.width, LIENZO.height);
  for (const t of sigue ? trazos.slice(-1) : trazos) pintarTrazo(c, t, LIENZO);
  pintados.current = trazos;
  alHoja(hoja.current!, { nombre, antes, despues }, hacia.current);
  hacia.current = 0;
 }, [trazos, n, nombre]);

 const provisional = () => {
  const c = encima.current!.getContext('2d')!, p = curso.current?.puntos;
  c.clearRect(0, 0, LIENZO.width, LIENZO.height);
  if (!p) return;
  const x = (i: number) => LIENZO.width / 2 + p[i] * PX, y = (i: number) => LIENZO.height / 2 - p[i + 1] * PX;
  c.strokeStyle = color; c.lineWidth = grosor * PX; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x(0), y(0)); c.lineTo(x(0), y(0));
  for (let i = 2; i < p.length; i += 2) c.lineTo(x(i), y(i));
  c.stroke();
 };
 const llevar = (e: React.PointerEvent<HTMLCanvasElement>) => {
  const p = aHoja(e.clientX, e.clientY, sitio!.dibujo), l = curso.current!.puntos;
  if (l.at(-2) !== p[0] || l.at(-1) !== p[1]) l.push(...p);
  provisional();
 };
 const guardar = (l: Trazo[]) => { setAviso(alCambiar(n, l) ? null : 'No se puede guardar en este navegador: el boceto se perderá al recargar.'); setBorrar(false); };
 const soltar = () => {
  const x = curso.current;
  curso.current = null;
  provisional();
  if (!x) return;
  const t: Trazo = { color, grosor, puntos: simplificarTrazo(x.puntos) }, l = [...trazos, t];
  if (!esTrazo(t)) return;
  if (faltaEnHoja(l) === 'larga') { setAviso(FALTA.larga); return; }
  guardar(l);
 };
 // Al pasar de página o cerrarse (en la calle compartida, solo, porque vienen a por uno), el trazo a medias también se guarda.
 const aMedias = useRef<() => void>(() => {});
 aMedias.current = () => {
  const t: Trazo | null = curso.current && { color, grosor, puntos: simplificarTrazo(curso.current.puntos) };
  curso.current = null;
  if (t && esTrazo(t) && faltaEnHoja([...trazos, t]) !== 'larga') alCambiar(n, [...trazos, t]);
 };
 useEffect(() => () => aMedias.current(), []);

 const borde = (f: (...v: number[]) => number, eje: 0 | 1) => (sitio ? f(...sitio.papel.map(p => p[eje])) : 0);
 const caja = { '--izq': `${borde(Math.min, 0)}px`, '--der': `${borde(Math.max, 0)}px`, '--arr': `${borde(Math.min, 1)}px`, '--aba': `${borde(Math.max, 1)}px` } as React.CSSProperties;
 const sinHoja = aviso ?? (fija ? 'Píntala en la calle tal cual.' : falta ? FALTA[falta] : 'Lista para pintar.');
 return <div ref={raiz} className={`calle-cuaderno${vista ? '' : ultima ? ' calle-cuaderno-pasando' : ' calle-cuaderno-llegando'}`} style={caja} role="dialog" aria-modal="true" aria-label="Tu cuaderno" tabIndex={-1}>
  <div className="calle-cuaderno-hoja" style={{ width: LIENZO.width, height: LIENZO.height, transform: sitio ? aCss(encajar(LIENZO.width, LIENZO.height, sitio.dibujo)) : undefined }}>
   <canvas ref={hoja} width={LIENZO.width} height={LIENZO.height} aria-hidden="true" />
   <canvas ref={encima} width={LIENZO.width} height={LIENZO.height} aria-label={fija ? nombre : `${nombre}, para dibujar`}
    onPointerDown={e => { if (fija || !vista || curso.current || e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); curso.current = { dedo: e.pointerId, puntos: [] }; llevar(e); }}
    onPointerMove={e => { if (curso.current?.dedo === e.pointerId) llevar(e); }}
    onLostPointerCapture={e => { if (curso.current?.dedo === e.pointerId) soltar(); }} />
  </div>
  {sitio && antes && <button type="button" className="calle-cuaderno-esquina" aria-label="Hoja anterior" title="Hoja anterior (←)" style={{ left: sitio.papel[3][0], top: sitio.papel[3][1] }} onClick={() => pasar(-1)} />}
  {sitio && despues && <button type="button" className="calle-cuaderno-esquina calle-cuaderno-siguiente" aria-label="Hoja siguiente" title="Hoja siguiente (→)" style={{ left: sitio.papel[2][0], top: sitio.papel[2][1] }} onClick={() => pasar(1)} />}
  <button type="button" className="calle-boton calle-cuaderno-cerrar" onClick={cerrar}>Cerrar</button>
  {!fija && <div className="calle-cuaderno-colores" role="group" aria-label="Colores">
   {COLORES.map((c, i) => <button key={c} type="button" aria-label={NOMBRES[i]} title={NOMBRES[i]} aria-pressed={color === c} style={{ background: c }} onClick={() => setColor(c)} />)}
  </div>}
  <div className="calle-cuaderno-mandos">
   <p className="calle-cuaderno-falta" role="status">{sinHoja}</p>
   {!fija && <>
    <div className="calle-cuaderno-puntas" role="group" aria-label="Boquilla">
     {AJUSTES.boquillas.map((b, i) => <button key={b.nombre} type="button" aria-label={`Boquilla ${b.nombre.toLowerCase()}`} title={`Boquilla ${b.nombre.toLowerCase()}`} aria-pressed={grosor === b.grosor} onClick={() => setGrosor(b.grosor)}><i style={{ width: 8 + i * 8, height: 8 + i * 8 }} /></button>)}
    </div>
    {borrar ? <><button type="button" className="calle-boton calle-cuaderno-si" onClick={() => guardar([])}>¿Borrar? Sí</button><button type="button" className="calle-boton" onClick={() => setBorrar(false)}>No</button></>
     : <><button type="button" className="calle-boton" disabled={!trazos.length} onClick={() => guardar(trazos.slice(0, -1))}>Deshacer</button><button type="button" className="calle-boton" disabled={!trazos.length} onClick={() => setBorrar(true)}>Borrar</button></>}
   </>}
  </div>
 </div>;
}
