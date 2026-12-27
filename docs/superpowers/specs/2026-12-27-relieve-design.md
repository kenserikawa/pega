# El relieve real de Malasaña

Pedido el 27-12-2026: que las calles tengan las cuestas de verdad, en un worktree aparte (rama `relieve`, sobre `player`),
adaptando el relieve **solo donde sea seguro poder hacerlo**. Sin push ni deploy.

## Qué se hace

- **Datos.** Modelo digital del terreno del IGN (5 m, EPSG:25830, CC BY 4.0). La fuente redondea a metros enteros, así que
  se suaviza (gaussiana de 20 m) y se guarda un punto cada 20 m, en centímetros, en `relieve` del fichero de zona.
  La altura 0 es la media del barrio. Se ganan las cuestas, no los detalles: el error puede llegar a medio metro.
- **Una sola verdad.** `terreno.ts` convierte esos puntos en caras triangulares de 10 m. Todo el suelo (calzada, acera, bordillos,
  cebras y peatonales) se corta por esas caras, y los pies usan la misma función: coincide exactamente, sin huecos.
- **Edificios.** Las partes del Catastro de una misma referencia comparten base: el punto más alto del suelo que pisan. La
  parte que queda más de una planta por debajo baja plantas enteras. Los tejados siguen planos. Cada pared baja lo justo
  para que no asome un hueco donde la cuesta se hunde (en Malasaña, hasta 1,6 m en las más largas).
- **Fachadas.** Puertas y escaparates, a la altura de la acera en su vano; las ventanas, por plantas desde la base. Donde
  la cuesta deja sitio para otra planta entre la puerta y las ventanas, se añade una fila de ventanas.
- **Señales, farolas y semáforos**, a la altura del suelo en su punto.
- **Pósters.** `y` sigue siendo la altura sobre la acera, así que los guardados valen sin convertir nada.
- **Cámara, sol, sombras y zoom aéreo**, respecto al suelo de donde se está.

## Qué no se hace (no hay datos o no es seguro)

- Escaleras, muros de contención, rampas y sótanos: el modelo de 5 m no los ve.
- El muñeco no inclina los pies ni cambia de velocidad en las cuestas.

## Enfoques descartados

- Mover los vértices en el shader: los toques, las sombras y los contornos usan la geometría sin mover.
- Subir cada manzana en bloque: deja escalones en las calles, que es justo lo que se quiere ver.

## Compatibilidad

Sin `relieve` en el fichero (el que puede quedar en la caché) todo sale plano, bit a bit como antes. El JS anterior ignora el campo.
