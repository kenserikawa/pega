// El cartel que sale cuando te pillan o te matan. Hasta que se está en la puerta tapa la calle; luego (`fuera`) queda solo la tarjeta.
import React from 'react';
import type { TipoSede } from './sedes.ts';

export function CartelSalida({ tipo, titulo, aviso, lineas, fuera }: { tipo: TipoSede; titulo: string; aviso?: string; lineas: string[]; fuera: boolean }) {
 return <div className={fuera ? 'calle-salida calle-salida-fuera' : 'calle-salida'}>
  <div className="calle-salida-fondo" aria-hidden="true" />
  <div className={`calle-salida-tarjeta calle-salida-${tipo}`} role="status">
   <b>{titulo}</b>
   {aviso && <p className="calle-salida-aviso">{aviso}</p>}
   {lineas.map(l => <p key={l}>{l}</p>)}
  </div>
 </div>;
}
