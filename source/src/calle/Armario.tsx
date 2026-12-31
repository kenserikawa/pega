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
 /** El retrato del muñeco con lo que lleva ahora (el del expediente); null mientras no esté hecho. Sin él, no hay vista previa. */ retrato?: () => HTMLCanvasElement | null;
};

/** El muñeco, con lo puesto: se rehace al cambiar algo. Si aún no está hecho (recién cargada la maqueta), se espera. */
export function Retrato({ de, puesto }: { de: () => HTMLCanvasElement | null; puesto: string }) {
 const marco = useRef<HTMLDivElement>(null);
 useEffect(() => {
  let vivo = true, t: ReturnType<typeof setTimeout> | undefined;
  const poner = () => {
   if (!vivo) return;
   let lienzo: HTMLCanvasElement | null = null;
   try { lienzo = de(); } catch { /* sin retrato, se elige igual */ }
   if (lienzo) marco.current?.replaceChildren(lienzo); else t = setTimeout(poner, 400);
  };
  poner();
  return () => { vivo = false; clearTimeout(t); };
 }, [de, puesto]);
 return <div ref={marco} className="calle-ropa-retrato" role="img" aria-label="Tu muñeco, con lo que lleva puesto" />;
}

export function Armario({ puesto, logros, comprados = SIN_COMPRAR, ponerAspecto, fallo = false }: Omit<PropsArmario, 'retrato'>) {
 const lleva = leerAspecto(puesto) ?? SIN_ASPECTO;
 const poner = (parte: Parte, n: number) => { if (lleva[parte] !== n && tiene(parte, n, logros, comprados)) ponerAspecto(escribirAspecto({ ...lleva, [parte]: n })); };
 return <section className="calle-armario" aria-label="Lo que te puedes poner">
  {PARTES.map(parte => <div key={parte} className="calle-armario-parte" role="group" aria-label={PARTE[parte]}>
   <h3>{PARTE[parte]}</h3>
   <div className="calle-armario-fila">
    <button type="button" className="calle-armario-cosa" aria-pressed={lleva[parte] === 0} onClick={() => poner(parte, 0)}><b>Nada</b></button>
    {SKINS[parte].map((s, i) => {
     const si = tiene(parte, i + 1, logros, comprados);
     // Lo bloqueado no se apaga del todo: se puede leer y enfocar, pero tocarlo no cambia nada.
     return <button key={s.nombre} type="button" className={`calle-armario-cosa calle-armario-${s.rareza}`} aria-pressed={lleva[parte] === i + 1} aria-disabled={!si || undefined} onClick={() => poner(parte, i + 1)}>
      <b>{s.nombre}</b>
      <small><i>{s.rareza}</i>{!si && <><Candado /><span>{falta(s.rareza, logros)}</span></>}</small>
     </button>;
    })}
   </div>
  </div>)}
  {fallo && <p role="alert">No se ha podido guardar en tu cuenta. Prueba otra vez.</p>}
 </section>;
}
