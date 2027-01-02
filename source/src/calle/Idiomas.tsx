// El interruptor de idioma: cada uno, en su propia lengua. Cambia todo al momento, sin recargar. El toque se queda aquí: en la tapa, fuera de un botón abre el cuaderno.
// Sin hooks: lo repinta quien lo lleva, que sí está pendiente del idioma.
import React from 'react';
import { IDIOMAS, NOMBRE_IDIOMA } from './textos/nombres.ts';
import { idioma, ponerIdioma, textos } from './idioma.ts';

export function Idiomas() {
 return <span className="calle-idiomas" role="group" aria-label={textos().idioma} onClick={e => e.stopPropagation()}>
  {IDIOMAS.map(i => <button key={i} type="button" lang={i} title={NOMBRE_IDIOMA[i]} aria-pressed={idioma() === i} onClick={() => ponerIdioma(i)}>{i.toUpperCase()}</button>)}
 </span>;
}
