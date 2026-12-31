// La ropa, en su panel (Ropa, en Libro.tsx; no es el cuaderno): lo que se puede poner el muñeco, parte por parte, y su retrato al lado. Se abre sin cuenta: las skins
// se ganan jugando (skins.ts), y lo bloqueado se ve, con lo que le falta. La lista no tiene estado propio: lo puesto y lo hecho se lo dan, y solo avisa del cambio.
import React, { useEffect, useRef } from 'react';
import { escribirAspecto, leerAspecto, SIN_ASPECTO } from '../comun/aspecto.ts';
import { type Parte, PARTES, SKINS } from '../comun/skins.ts';
import { Candado } from './Menu.tsx';
import { falta, type Logros, SIN_COMPRAR, tiene } from './skins.ts';

const PARTE: Record<Parte, string> = { gorro: 'En la cabeza', mochila: 'Sobre la mochila', extra: 'Y además', torso: 'Arriba', piernas: 'Abajo', cadena: 'Al cuello', macuto: 'La mochila' };

export type PropsArmario = {
 /** Lo que lleva ahora, como se guarda (comun/aspecto.ts). */ puesto: string; logros: Logros; comprados?: readonly string[];
 /** Lo nuevo, ya entero. Solo se llama con algo que se puede poner. */ ponerAspecto: (texto: string) => void;
 /** No se ha podido guardar en la cuenta. */ fallo?: boolean;
 /** El muñeco de cuerpo entero con lo que lleva ahora, vuelto `giro` rad; null mientras no esté hecho. Sin él, no hay vista previa. */ retrato?: (giro: number) => HTMLCanvasElement | null;
};

/** Rad que gira por píxel arrastrado y por pulsación de flecha, y de cara al empezar: algo de tres cuartos. */
export const GIRA = { porPixel: 0.012, porTecla: Math.PI / 8, alEmpezar: 0.55 };
export const girado = (giro: number, cuanto: number): number => { const v = Math.PI * 2; return (((giro + cuanto) % v) + v) % v; };

/** El muñeco, con lo puesto: se rehace al cambiar algo y al girarlo, arrastrando o con las flechas, la vuelta entera. Si aún no está hecho (recién cargada la maqueta), se espera. */
export function Retrato({ de, puesto }: { de: (giro: number) => HTMLCanvasElement | null; puesto: string }) {
 const marco = useRef<HTMLDivElement>(null), giro = useRef(GIRA.alEmpezar), pedido = useRef(0), tirando = useRef<number | null>(null);
 const pintar = useRef(() => {});
 pintar.current = () => {
  let lienzo: HTMLCanvasElement | null = null;
  try { lienzo = de(giro.current); } catch { /* sin retrato, se elige igual */ }
  if (lienzo && lienzo.parentNode !== marco.current) marco.current?.replaceChildren(lienzo);
  return !!lienzo;
 };
 useEffect(() => {
  let vivo = true, t: ReturnType<typeof setTimeout> | undefined;
  const poner = () => { if (vivo && !pintar.current()) t = setTimeout(poner, 400); };
  poner();
  return () => { vivo = false; clearTimeout(t); };
 }, [de, puesto]);
 useEffect(() => () => cancelAnimationFrame(pedido.current), []);
 // Uno por fotograma como mucho: cada vuelta es un dibujo entero.
 const girar = (cuanto: number) => {
  giro.current = girado(giro.current, cuanto);
  marco.current?.setAttribute('aria-valuenow', String(Math.round(giro.current * 180 / Math.PI)));
  if (!pedido.current) pedido.current = requestAnimationFrame(() => { pedido.current = 0; pintar.current(); });
 };
 return <div ref={marco} className="calle-ropa-retrato" role="slider" tabIndex={0} aria-label="Tu muñeco, con lo que lleva puesto. Arrastra o usa las flechas para girarlo" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(GIRA.alEmpezar * 180 / Math.PI)}
  onPointerDown={e => { tirando.current = e.clientX; e.currentTarget.setPointerCapture?.(e.pointerId); }}
  onPointerMove={e => { if (tirando.current === null) return; girar((e.clientX - tirando.current) * GIRA.porPixel); tirando.current = e.clientX; }}
  onPointerUp={() => { tirando.current = null; }} onPointerCancel={() => { tirando.current = null; }}
  onKeyDown={e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); girar(e.key === 'ArrowLeft' ? -GIRA.porTecla : GIRA.porTecla); }} />;
}

/** En el móvil cada parte es una tira que se pasa de lado: lo puesto, a la vista. Solo mueve la tira, no la lista. */
const aLaVista = (b: HTMLButtonElement | null) => {
 const f = b?.parentElement;
 if (!b || !f || f.scrollWidth <= f.clientWidth) return;
 const r = b.getBoundingClientRect(), c = f.getBoundingClientRect();
 if (r.left < c.left) f.scrollLeft -= c.left - r.left; else if (r.right > c.right) f.scrollLeft += r.right - c.right + 6;
};

export function Armario({ puesto, logros, comprados = SIN_COMPRAR, ponerAspecto, fallo = false }: Omit<PropsArmario, 'retrato'>) {
 const lleva = leerAspecto(puesto) ?? SIN_ASPECTO;
 // Tocar lo que lleva se lo quita (aunque no lo haya ganado); tocar otra cosa ganada, se la pone.
 const poner = (parte: Parte, n: number) => { if (lleva[parte] === n) ponerAspecto(escribirAspecto({ ...lleva, [parte]: 0 })); else if (tiene(parte, n, logros, comprados)) ponerAspecto(escribirAspecto({ ...lleva, [parte]: n })); };
 return <section className="calle-armario" aria-label="Lo que te puedes poner">
  {PARTES.map(parte => <div key={parte} className="calle-armario-parte" role="group" aria-label={PARTE[parte]}>
   <h3>{PARTE[parte]}</h3>
   <div className="calle-armario-fila">
    {SKINS[parte].map((s, i) => {
     const si = tiene(parte, i + 1, logros, comprados);
     // Lo bloqueado no se apaga del todo: se puede leer y enfocar, pero tocarlo no cambia nada.
     return <button key={s.nombre} type="button" className={`calle-armario-cosa calle-armario-${s.rareza}`} ref={lleva[parte] === i + 1 ? aLaVista : undefined} aria-pressed={lleva[parte] === i + 1} aria-disabled={!si || undefined} onClick={() => poner(parte, i + 1)}>
      <b>{s.nombre}</b>
      <small><i>{s.rareza}</i>{!si && <><Candado /><span>{falta(s.rareza, logros)}</span></>}</small>
     </button>;
    })}
   </div>
  </div>)}
  {fallo && <p role="alert">No se ha podido guardar en tu cuenta. Prueba otra vez.</p>}
 </section>;
}
