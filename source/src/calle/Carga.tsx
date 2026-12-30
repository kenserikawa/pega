// La pantalla de carga: la imagen del juego (la misma que se comparte, assets/og.png) y el aviso. index.html lleva lo mismo escrito,
// para que salga antes de que llegue el programa; aquí se repite mientras bajan la calle 3D y el barrio.
// Solo la importa App (que se la pasa a la calle): si la importaran los dos trozos, el principal tendría que cargar un tercero.
import React from 'react';

export const Carga = () => <div className="calle-carga">
 <img src="./assets/og.png" alt="" width="1200" height="630" />
 <p className="calle-mensaje" role="status">Cargando Malasaña…</p>
 <div className="calle-carga-que">
  <h1>Paint &amp; Run</h1>
  <p>Paint &amp; Run es un juego gratuito para pintar y pegar pósters por Malasaña en 3D sin que te pille la patrulla. Con tu cuenta de Google puedes jugar online.</p>
  <p><a href="./privacy/">Política de privacidad</a> · <a href="./service/">Condiciones del servicio</a></p>
 </div>
</div>;
