# Noviciado por dentro

Diseño del 29-12-2026. Pendiente de que Ken lo apruebe.

## Qué y por qué

Ken quiere bajar por una boca y recorrer la estación de verdad: tornos, pasillos, andenes y vías con trenes. Tiene que formar parte del mismo mundo que la calle. Abajo manda el guardia del metro y no la policía, para no romper lo que ya funciona arriba.

## Decidido por Ken

- La estación es parte de lo mismo: no es un sitio aparte.
- La autoridad del metro (seguridad) y la policía son distintas.
- Si te persigue la policía no puedes escaparte por el metro: en la entrada siempre hay un guardia que colabora con ella para cazarte.
- Dentro, la misma mecánica con la gente, pero llaman al guardia, que también puede apalearte.

## Formas de hacerlo

1. Estación en un sitio aparte, con un fundido. Más ligera, pero con corte. Descartada por Ken.
2. **Elegida:** la estación debajo de la calle, sin corte.
   - a) Un solo mundo con dos suelos por punto: habría que cambiar la física, la cámara, la gente y la policía. Descartada: es lo que rompería la calle.
   - b) **Dos mundos con las mismas coordenadas.** `crearMundo` hace otro para la estación, con su suelo, sus paredes y sus obstáculos. Al pisar el primer peldaño, `escena.mundo()` pasa a dar el de la estación; al subirlo, el de la calle. El suelo de los dos coincide en esa línea, así que no se nota. El mundo de la calle no cambia: el hueco sigue cerrado para la policía, la gente, las bicis y los coches.

## El recorrido (OpenStreetMap, 29-12-2026)

Metros del juego (x, z); z crece hacia el sur.

| Parte | Dónde |
|---|---|
| Boca Noviciado | 80, −19 |
| Tornos del norte | 80, −15 |
| Reparto y escaleras a los andenes | 78, −9 → 77, 5 y 89, −6 → 87, 6 |
| Andenes, a los lados de dos vías | de z ≈ 5 a z ≈ 93 |
| Escaleras del sur | 78, 93 → 78, 100 y 86, 93 → 85, 100 |
| Tornos del sur | 78, 106 |
| Boca Ministerio de Justicia | 77, 117 |
| Arranque del pasillo a Plaza de España (259 m) | 75, 100 → 56, 99 |

- OSM no da profundidades, anchos ni decoración, y tampoco dice cuánto mide el andén: el largo sale de la distancia entre escaleras. Los pasillos se ajustan para unir las bocas donde están en el juego (la del Ministerio, a unos 11 m de la real).
- La reja de esas dos bocas se abre. Las otras once siguen cerradas y sirven para viajar.
- El pasillo a Plaza de España baja la escalera y acaba en una reja.
- Aspecto: andén clásico de Madrid, con azulejo claro, bóveda, rótulos azules con el nombre, bancos y luz artificial. No es una copia comprobada: si Ken da fotos, se ajusta.

## Qué pasa abajo

- **Tornos:** se saltan con la tecla de saltar. No hay billete. Saltárselos delante del guardia le hace sospechar.
- **Trenes:** uno por sentido. Entran frenando, abren puertas, esperan y se van. Con las puertas abiertas puedes subir: sale el mapa de estaciones que ya hay y apareces en la boca que elijas. Cerrar el mapa te deja en el andén. No se viaja si te persigue el guardia.
- **Vías:** se puede bajar y volver a subir al andén. Un tren en marcha te atropella, con las mismas consecuencias que un coche.
- **Gente:** pasajeros en andenes y pasillos. Te ven, comentan y algunos llaman, como arriba; la llamada va al guardia.
- **Pintar y pegar:** en los muros de andenes y pasillos, con las mismas herramientas. En los trenes no.

## Guardias

- **Dentro:** uno, hecho sobre `Vigilante`. Hace la ronda entre vestíbulo y andenes, se da cuenta como el de los recintos y acude a donde pintabas cuando alguien llama. Si te coge, te apalea, con el mismo castigo que la policía.
- **En la entrada:** uno en cada una de las dos bocas, junto a los tornos.
  - Sin persecución, está quieto y no estorba.
  - Si te persigue la policía, sube, tapa la escalera y te agarra si te pones a su alcance: cuenta como que te han cogido. No se aleja más de unos 3 m de la boca.
- **Si te persigue el guardia y sales a la calle,** te deja ir, pero avisa a la patrulla: viene a la boca por la que has salido. Si vuelves a bajar enseguida, está más atento.
- Uniforme propio (chaleco amarillo oscuro y pantalón negro), para no confundirlo con la policía. El amarillo vivo sigue reservado a lo jugable.

## Dibujo y rendimiento

- La estación se construye la primera vez que te acercas a una de las dos bocas, y a ratos, para no dar tirones.
- Desde la calle solo se ve la escalera. Abajo no se dibuja la calle, salvo cerca de la salida, y el tráfico, la gente y las palomas de arriba se paran.
- El minimapa enseña la planta de la estación mientras estás dentro.
- Metas: 60 fps en el portátil, como ahora, y no más dibujos por fotograma abajo que arriba.

## Online

Primera versión: mientras estás abajo, los demás no te ven, porque saldrías andando por la calle de encima. Lo que pintes dentro se guarda en local. Compartirlo pide cambiar el servidor y va después.

## Qué no entra

Las demás estaciones por dentro, ir montado en el tren, pintar trenes, el pasillo entero, billetes, y bajar en bici, moto o patinete.

## Cómo se hará, por partes

1. Estación andable de boca a boca: los dos mundos, cámara, luz y minimapa.
2. Trenes, vías y subirse a uno.
3. Pintar, gente y guardias.

Cada parte se prueba y se enseña a Ken antes de la siguiente. No se publica nada sin su permiso.

## Decisiones mías, por si Ken quiere otra cosa

- El castigo del guardia es el mismo que el de la policía.
- Al salir huyendo del guardia, este avisa a la patrulla.
- Se puede bajar a las vías.
- Subirse al tren usa el mapa de viaje que ya existe.
- Lo pintado abajo, de momento, solo en local.

## Cómo se comprueba

- Pruebas: el suelo coincide en la línea de los dos mundos; se va andando de una boca a otra por los dos andenes; no se atraviesa ningún muro; nadie de la calle entra en el hueco; perseguido no se puede bajar; el tren atropella solo en marcha y en la vía; el guardia llega a cualquier punto.
- En Chrome, escritorio y móvil simulado: el recorrido entero, la bajada sin saltos de cámara y los fps.
- Queda para Ken: un móvil de verdad.

## Resultado de la parte 3 (30-12-2026)

- Cada muro es un edificio fino con su propio suelo (`Pared3`): sirve para pintar, para pegar y para tapar la vista a la gente y a los guardias. Los de escaleras, vía y taquillas solo tapan.
- La gente es otra instancia de `Transeuntes`, que se cambia al llegar abajo del todo; la de la calle se queda parada. Si arriba alguien estaba llamando cuando bajas, se lo dice al guardia.
- El guardia de dentro es un `Vigilante` con opciones (recinto propio, ritmo, salta vallas); los de las entradas, `Portero`.
- En la calle compartida también se pinta y se pega abajo (30-12-2026): `indiceDe` lleva los muros de la estación, los mismos para la web y el servidor. Lo de abajo no cuenta para la calle de la crew que tiene encima.
