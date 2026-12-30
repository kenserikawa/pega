// El cuaderno de bocetos: cuatro hojas de 4:3, cada una del tamaño de una pieza (2 × 1,5 m de pared), con los colores y las boquillas de
// «Pintar» para que todo lo que se dibuja se pueda repetir en la calle. Se guarda solo, trazo a trazo.
import React, { useEffect, useRef, useState } from 'react';
import { AJUSTES } from './ajustes.ts';
import { faltaEnHoja } from './boceto.ts';
import { DibujoBoquilla } from './Crear.tsx';
import { CREW, type Cuaderno as Hojas } from './cuaderno.ts';
import { esTrazo, simplificarTrazo, type Trazo } from './graffiti.ts';
import { COLORES, NOMBRES } from './Paint.tsx';
import { pintarTrazo, PX } from './piezas.ts';
import { siguienteFoco } from './red/foco.ts';

const { ancho: ANCHO, alto: ALTO } = AJUSTES.zona, LIENZO = { width: Math.round(ANCHO * 1000 * PX), height: Math.round(ALTO * 1000 * PX) };
const FALTA = { vacia: 'Dibuja tu pieza.', corta: 'Le falta trazo.', pequena: 'Hazla más grande.', larga: 'Esta hoja está llena.' };

/** Del punto de la pantalla a los milímetros de la hoja, desde su centro y hacia arriba, sin salirse. `caja`: la del lienzo. */
export function aHoja(x: number, y: number, caja: { left: number; top: number; width: number; height: number }): [number, number] {
 const en = (v: number, medio: number) => Math.round(Math.max(-1, Math.min(1, v)) * medio) || 0;
 return [en(((x - caja.left) / caja.width) * 2 - 1, ANCHO * 500), en(1 - ((y - caja.top) / caja.height) * 2, ALTO * 500)];
}

/** `crew`: las siglas de la suya, jugando online: su pieza está en la primera hoja, y no se toca. `alCambiar`: guarda la hoja; devuelve si ha podido. `alCerrar`: con la hoja que se estaba viendo. */
export function Cuaderno({ sentado = false, cuaderno, crew = null, alCambiar, alCerrar }: { sentado?: boolean; cuaderno: Hojas; crew?: string | null; alCambiar: (n: number, trazos: Trazo[]) => boolean; alCerrar: (n: number) => void }) {
 const [n, setN] = useState(cuaderno.ultima ?? (crew ? CREW : CREW + 1)), [color, setColor] = useState(COLORES[0]), [grosor, setGrosor] = useState(AJUSTES.boquillas[1].grosor);
 const [borrar, setBorrar] = useState(false), [aviso, setAviso] = useState<string | null>(null);
 const panel = useRef<HTMLDivElement>(null), hoja = useRef<HTMLCanvasElement>(null), encima = useRef<HTMLCanvasElement>(null);
 const curso = useRef<{ dedo: number; puntos: number[] } | null>(null), pintados = useRef<Trazo[]>([]);
 const { trazos } = cuaderno.hojas[n], falta = faltaEnHoja(trazos), fija = n === CREW;

 // React escucha los toques en modo pasivo: para que la hoja no se desplace al dibujar, se corta aquí a mano (como en Paint).
 useEffect(() => {
  const l = encima.current!, cortar = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
  l.addEventListener('touchstart', cortar, { passive: false });
  l.addEventListener('touchmove', cortar, { passive: false });
  return () => { l.removeEventListener('touchstart', cortar); l.removeEventListener('touchmove', cortar); };
 }, []);
 // Con un trazo más, solo se pinta ese; con cualquier otro cambio, la hoja entera.
 useEffect(() => {
  const c = hoja.current!.getContext('2d')!, antes = pintados.current, sigue = antes.length > 0 && trazos.length === antes.length + 1 && antes.every((t, i) => t === trazos[i]);
  if (!sigue) c.clearRect(0, 0, LIENZO.width, LIENZO.height);
  for (const t of sigue ? trazos.slice(-1) : trazos) pintarTrazo(c, t, LIENZO);
  pintados.current = trazos;
 }, [trazos]);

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
  const p = aHoja(e.clientX, e.clientY, encima.current!.getBoundingClientRect()), l = curso.current!.puntos;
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
 // Si se cierra solo (en la calle compartida, porque vienen a por uno), el trazo a medias también se guarda.
 const aMedias = useRef<() => void>(() => {});
 aMedias.current = () => {
  const t: Trazo | null = curso.current && { color, grosor, puntos: simplificarTrazo(curso.current.puntos) };
  curso.current = null;
  if (t && esTrazo(t) && faltaEnHoja([...trazos, t]) !== 'larga') alCambiar(n, [...trazos, t]);
 };
 useEffect(() => () => aMedias.current(), []);
 const cerrar = () => { if (curso.current) soltar(); alCerrar(n); };
 const alCerrarse = useRef(cerrar);
 alCerrarse.current = cerrar;
 useEffect(() => {
  panel.current?.focus({ preventScroll: true });
  // En todo el documento, como el aviso de la calle compartida: al borrar, el botón con el foco desaparece, y Escape y el tabulador tienen que seguir siendo del cuaderno.
  const tecla = (e: KeyboardEvent) => {
   if (e.key !== 'Escape' && e.key !== 'Tab') return;
   e.preventDefault(); e.stopPropagation();
   if (e.key === 'Escape') { alCerrarse.current(); return; }
   const l = [...panel.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
   l[siguienteFoco(l.length, l.indexOf(document.activeElement as HTMLButtonElement), e.shiftKey)]?.focus();
  };
  document.addEventListener('keydown', tecla, true);
  return () => document.removeEventListener('keydown', tecla, true);
 }, []);

 return <div className={`calle-paint calle-cuaderno${sentado ? ' calle-cuaderno-sentado' : ''}`} role="dialog" aria-modal="true" aria-labelledby="calle-cuaderno-titulo">
  <div className="calle-paint-panel" ref={panel} tabIndex={-1}>
   <div className="calle-cuaderno-cabeza"><h2 id="calle-cuaderno-titulo">Tu cuaderno</h2><button type="button" className="calle-boton" onClick={cerrar}>Cerrar</button></div>
   <div className="calle-cuaderno-hojas" role="tablist" aria-label="Hojas">
    {cuaderno.hojas.map((h, i) => <button key={i} type="button" role="tab" aria-selected={i === n} disabled={i === CREW && !crew}
     onClick={() => { setN(i); setBorrar(false); setAviso(null); }}>{i === CREW ? crew ?? 'Crew' : `Hoja ${i + 1}`}{i !== CREW && h.trazos.length > 0 && faltaEnHoja(h.trazos) === null && <span aria-label="lista">✓</span>}</button>)}
   </div>
   <div className="calle-cuaderno-hoja">
    <canvas ref={hoja} width={LIENZO.width} height={LIENZO.height} aria-hidden="true" />
    <canvas ref={encima} width={LIENZO.width} height={LIENZO.height} aria-label={fija ? `Pieza de ${crew}` : `Hoja ${n + 1}, para dibujar`}
     onPointerDown={e => { if (fija || curso.current || e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); curso.current = { dedo: e.pointerId, puntos: [] }; llevar(e); }}
     onPointerMove={e => { if (curso.current?.dedo === e.pointerId) llevar(e); }}
     onLostPointerCapture={e => { if (curso.current?.dedo === e.pointerId) soltar(); }} />
   </div>
   <p className="calle-cuaderno-falta" role="status">{aviso ?? (fija ? `Pieza de ${crew}. Píntala en la calle tal cual.` : falta ? FALTA[falta] : 'Lista para pintar.')}</p>
   {!fija && <><div className="calle-cuaderno-mandos">
    <div className="calle-paint-colores" role="group" aria-label="Colores">
     {COLORES.map((c, i) => <button key={c} type="button" aria-label={NOMBRES[i]} aria-pressed={color === c} style={{ background: c }} onClick={() => setColor(c)} />)}
    </div>
    <div className="calle-crear-boquillas" role="group" aria-label="Boquilla">
     {AJUSTES.boquillas.map((b, i) => <button key={b.nombre} type="button" aria-label={`Boquilla ${b.nombre.toLowerCase()}`} aria-pressed={grosor === b.grosor} onClick={() => setGrosor(b.grosor)}><DibujoBoquilla cual={i} /></button>)}
    </div>
   </div>
   <div className="calle-paint-herramientas">
    <button type="button" className="calle-boton" disabled={!trazos.length} onClick={() => guardar(trazos.slice(0, -1))}>Deshacer</button>
    {borrar ? <><button type="button" className="calle-boton calle-paint-usar" onClick={() => guardar([])}>¿Borrar? Sí</button><button type="button" className="calle-boton" onClick={() => setBorrar(false)}>No</button></>
     : <button type="button" className="calle-boton" disabled={!trazos.length} onClick={() => setBorrar(true)}>Borrar todo</button>}
   </div>
   </>}
   {!crew && <p className="calle-cuaderno-crew">En el online, la pieza de tu crew.</p>}
  </div>
 </div>;
}
