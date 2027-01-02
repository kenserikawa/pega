// La pantalla de carga: la imagen del juego (la misma que se comparte, assets/og.png) y el aviso. index.html lleva lo mismo escrito,
// para que salga antes de que llegue el programa; siempre en español; aquí se repite, en el idioma que toque, mientras bajan la calle 3D y el barrio.
// Solo la importa App (que se la pasa a la calle): si la importaran los dos trozos, el principal tendría que cargar un tercero.
import React, { useSyncExternalStore } from 'react';
import { idiomas } from '../comun/idioma.ts';
import { CARGA } from '../comun/textosCarga.ts';

export const Carga = () => {
 const T = CARGA[useSyncExternalStore(f => idiomas.alCambiar(f), () => idiomas.actual, () => idiomas.actual)];
 return <div className="calle-carga">
  <img src="./assets/og.png" alt="" width="1200" height="630" />
  <p className="calle-mensaje" role="status">{T.cargando}</p>
  <div className="calle-carga-que">
   <h1>Paint &amp; Run</h1>
   <p>{T.que}</p>
   <p><a href="./privacy/">{T.privacidad}</a> · <a href="./service/">{T.condiciones}</a></p>
  </div>
 </div>;
};
