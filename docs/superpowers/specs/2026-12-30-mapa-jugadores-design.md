# Los demás jugadores, en el mapa

Pedido y aprobado por Ken el 30-12-2026: ver en el mapa a los jugadores cercanos del online, sin gastar ni consultar más.

- **De dónde salen**: de los recorridos que ya llegan para dibujar a los muñecos (`Escena.vistos`). Ni mensajes nuevos, ni protocolo, ni servidor, ni Supabase.
- **Quién sale**: los que el servidor ya cuenta, los de tu cuadro de 200 m y los ocho de alrededor. En el minimapa, solo los que caen dentro (75 m); nadie en el borde. En el mapa ampliado, todos ellos.
- **Cómo**: la flecha propia, más pequeña y blanca, sobre un círculo negro, hacia donde van (con solo el borde negro, al probarla se perdía en las calles, que son blancas). El amarillo es para uno y lo jugable. En la leyenda, «Otros jugadores», solo en el online.
- **Cuándo**: tan por detrás como sus muñecos. En el metro, nadie: abajo no se les cuenta ni se cuenta por dónde va uno.
- **Fuera**: el nombre, la crew (no llegan con el recorrido) y la policía de los demás.

**Otras formas**: pedir las posiciones aparte para el mapa. Descartada: gasta y no añade nada.

**Pasos**: test de los que caen dentro; `jugadores` en `EnMapa`; dibujarlos en los dos mapas; leyenda; README; compilar y probar con dos navegadores contra un servidor local.
