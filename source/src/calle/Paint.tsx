// El Paint de la firma (recuperado del mapa 2D): lienzo de 512 × 512 px que se muestra al tamaño que quepa,
// siete colores y color libre, pincel, goma, deshacer (24 pasos), borrar todo y grosor. La firma será el póster.
import React, { useEffect, useRef, useState } from 'react';
import { LIMITES } from '../comun/marcas.ts';
import { MAX_IMAGEN } from './guardado.ts';

export const LADO_LIENZO = 512;
/** El grosor se elige como en el lienzo de 220 px del 2D y se escala al de 512. */
const ESCALA = LADO_LIENZO / 220;
export const COLORES = ['#16151c', '#f7f0d9', '#deff39', '#f96358', '#d46bff', '#4adbd7', '#2258e3'];
export const NOMBRES = ['Negro', 'Crema', 'Lima', 'Coral', 'Violeta', 'Menta', 'Azul'];
const PASOS = 24;

/**
 * La imagen de la firma: WebP si el navegador lo genera (Safari no), si no PNG. Si pasara de lo que admite lo guardado,
 * se vuelve a codificar más pequeña (a 256 px, un PNG siempre cabe).
 */
export function firmaDeLienzo(c: HTMLCanvasElement): string {
 let img = '';
 for (const lado of [c.width, 384, 256]) {
  img = codificar(lado === c.width ? c : aLado(c, lado));
  if (img.length <= MAX_IMAGEN) break;
 }
 return img;
}

function aLado(fuente: CanvasImageSource, lado: number): HTMLCanvasElement {
 const c = document.createElement('canvas');
 c.width = c.height = lado;
 // sin la tarjeta gráfica, para que la misma firma salga siempre con los mismos bytes: su id sale de ellos, y las nuevas tienen cupo
 c.getContext('2d', { willReadFrequently: true })!.drawImage(fuente, 0, 0, lado, lado);
 return c;
}

function codificar(c: HTMLCanvasElement): string {
 const img = c.toDataURL('image/webp', 0.85);
 return img.startsWith('data:image/webp') ? img : c.toDataURL('image/png');
}

/** La firma que se comparte: a 256 px y, si pasa de lo que admite el servidor, más pequeña. Falla si no se puede leer o no cabe. */
export async function firmaCompartida(imagen: string): Promise<string> {
 const original = new Image();
 original.src = imagen;
 await original.decode();
 for (const lado of [LIMITES.firmaLado, 192, 128]) {
  const img = codificar(aLado(original, lado));
  if (atob(img.slice(img.indexOf(',') + 1)).length <= LIMITES.firmaBytes) return img;
 }
 throw new Error('La firma no cabe.');
}

export function Paint({ cambiar, alUsar, alCancelar }: { cambiar: boolean; alUsar: (firma: string) => void; alCancelar: () => void }) {
 const lienzo = useRef<HTMLCanvasElement>(null), ultimo = useRef<[number, number] | null>(null), pasos = useRef<ImageData[]>([]);
 const panel = useRef<HTMLDivElement>(null);
 const [color, setColor] = useState(COLORES[0]), [grosor, setGrosor] = useState(13), [goma, setGoma] = useState(false);
 const [pintado, setPintado] = useState(false), [, setVuelta] = useState(0);
 const ctx = () => lienzo.current!.getContext('2d', { willReadFrequently: true })!;

 useEffect(() => { panel.current?.focus(); }, []);
 // Un trazo soltado de golpe lo toma Chrome por un lanzamiento del panel, y el toque siguiente solo lo frena: «Usar mi firma»
 // no respondía a la primera. React escucha los toques en modo pasivo, así que se corta aquí a mano.
 useEffect(() => {
  const l = lienzo.current!, cortar = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
  l.addEventListener('touchstart', cortar, { passive: false });
  l.addEventListener('touchmove', cortar, { passive: false });
  return () => { l.removeEventListener('touchstart', cortar); l.removeEventListener('touchmove', cortar); };
 }, []);

 const revisar = () => {
  const a = ctx().getImageData(0, 0, LADO_LIENZO, LADO_LIENZO).data;
  let hay = false;
  for (let i = 3; i < a.length && !hay; i += 4) hay = a[i] > 0;
  setPintado(hay);
  setVuelta(n => n + 1);
 };
 const recordar = () => {
  pasos.current.push(ctx().getImageData(0, 0, LADO_LIENZO, LADO_LIENZO));
  if (pasos.current.length > PASOS) pasos.current.shift();
  setVuelta(n => n + 1);
 };
 const punto = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
  const r = lienzo.current!.getBoundingClientRect();
  return [((e.clientX - r.left) * LADO_LIENZO) / r.width, ((e.clientY - r.top) * LADO_LIENZO) / r.height];
 };
 const trazar = (e: React.PointerEvent<HTMLCanvasElement>, empezar = false) => {
  const p = punto(e), antes = ultimo.current;
  if (!antes && !empezar) return;
  const c = ctx();
  c.globalCompositeOperation = goma ? 'destination-out' : 'source-over';
  c.strokeStyle = c.fillStyle = color;
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = (goma ? grosor * 2 : grosor) * ESCALA;
  c.beginPath();
  if (empezar) { c.arc(p[0], p[1], c.lineWidth / 2, 0, Math.PI * 2); c.fill(); }
  else if (antes) { c.moveTo(...antes); c.lineTo(...p); c.stroke(); }
  ultimo.current = p;
 };

 return <div className="calle-paint" role="dialog" aria-modal="true" aria-labelledby="calle-paint-titulo"
  onKeyDown={e => { if (e.key === 'Escape') alCancelar(); }}>
  <div className="calle-paint-panel" ref={panel} tabIndex={-1}>
   <h2 id="calle-paint-titulo">{cambiar ? 'Cambia de firma.' : 'Dibuja tu firma.'}</h2>
   <p>{cambiar ? 'Los pósters ya pegados conservan su dibujo.' : 'Será tu póster en las paredes de Malasaña.'}</p>
   <canvas className="calle-paint-lienzo" width={LADO_LIENZO} height={LADO_LIENZO} ref={lienzo} aria-label="Lienzo para dibujar tu firma"
    onPointerDown={e => { if (ultimo.current || e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); recordar(); trazar(e, true); }}
    onPointerMove={e => trazar(e)}
    onLostPointerCapture={() => { if (ultimo.current) { ultimo.current = null; revisar(); } }} />
   <div className="calle-paint-colores" role="group" aria-label="Colores">
    {COLORES.map((c, i) => <button key={c} type="button" aria-label={NOMBRES[i]} aria-pressed={color === c && !goma} style={{ background: c }}
     onClick={() => { setColor(c); setGoma(false); }} />)}
    <label className="calle-paint-libre"><input aria-label="Color libre" type="color" value={color} onChange={e => { setColor(e.target.value); setGoma(false); }} /><span aria-hidden="true">+</span></label>
   </div>
   <div className="calle-paint-herramientas">
    <button type="button" className="calle-boton" aria-pressed={!goma} onClick={() => setGoma(false)}>Pincel</button>
    <button type="button" className="calle-boton" aria-pressed={goma} onClick={() => setGoma(true)}>Goma</button>
    <button type="button" className="calle-boton" disabled={!pasos.current.length}
     onClick={() => { const a = pasos.current.pop(); if (a) ctx().putImageData(a, 0, 0); revisar(); }}>Deshacer</button>
    <button type="button" className="calle-boton" disabled={!pintado}
     onClick={() => { recordar(); ctx().clearRect(0, 0, LADO_LIENZO, LADO_LIENZO); revisar(); }}>Borrar todo</button>
   </div>
   <label className="calle-paint-grosor">Trazo <input type="range" aria-label="Grosor del trazo" min="4" max="30" value={grosor} onChange={e => setGrosor(Number(e.target.value))} /></label>
   <div className="calle-paint-acciones">
    <button type="button" className="calle-boton" onClick={alCancelar}>Cancelar</button>
    <button type="button" className="calle-boton calle-paint-usar" disabled={!pintado} onClick={() => alUsar(firmaDeLienzo(lienzo.current!))}>
     {cambiar ? 'Guardar firma ↗' : 'Usar mi firma ↗'}
    </button>
   </div>
  </div>
 </div>;
}
