// El armario, en la página de ajustes del cuaderno: lo que se puede poner el muñeco, parte por parte. Se abre sin cuenta: las skins se ganan
// jugando (skins.ts), y lo bloqueado se ve, con lo que le falta. Sin estado propio: lo puesto y lo hecho se lo dan, y solo avisa del cambio.
import React from 'react';
import { escribirAspecto, leerAspecto, SIN_ASPECTO } from '../comun/aspecto.ts';
import { type Parte, PARTES, SKINS } from '../comun/skins.ts';
import { Candado } from './Menu.tsx';
import { falta, type Logros, SIN_COMPRAR, tiene } from './skins.ts';

const PARTE: Record<Parte, string> = { gorro: 'En la cabeza', mochila: 'Sobre la mochila', extra: 'Y además', torso: 'Arriba', piernas: 'Abajo', cadena: 'Al cuello', macuto: 'La mochila' };

export type PropsArmario = {
 /** Lo que lleva ahora, como se guarda (comun/aspecto.ts). */ puesto: string; logros: Logros; comprados?: readonly string[];
 /** Lo nuevo, ya entero. Solo se llama con algo que se puede poner. */ ponerAspecto: (texto: string) => void;
 /** No se ha podido guardar en la cuenta. */ fallo?: boolean;
};

export function Armario({ puesto, logros, comprados = SIN_COMPRAR, ponerAspecto, fallo = false }: PropsArmario) {
 const lleva = leerAspecto(puesto) ?? SIN_ASPECTO;
 const poner = (parte: Parte, n: number) => { if (lleva[parte] !== n && tiene(parte, n, logros, comprados)) ponerAspecto(escribirAspecto({ ...lleva, [parte]: n })); };
 return <section className="calle-armario" aria-label="Armario">
  <h2>Armario</h2>
  <p className="calle-armario-nota">Las skins se ganan jugando y no cambian cómo se juega.</p>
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
