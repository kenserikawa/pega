# Muebles de calle: resultado

30 de diciembre de 2026. Rama `muebles`, desde `main` b4f2162. Sin unir, sin push y sin publicar.

Sale de revisar un plan externo («Muebles de calle siempre presentes»). Se ha hecho solo la parte que cabe en lo ya decidido: **no hay objetos inventados en el suelo** (`2026-12-28-edificios-vida-design.md` y README).

## Qué entra

| Mueble | Puestos | Quitados (no caben) | De dónde sale |
|---|---|---|---|
| Motos aparcadas | 142 | 13 aparcamientos | `amenity=motorcycle_parking`; tantas como plazas, hasta 6 |
| Contenedores | 29 | 4 | `amenity=recycling` con `recycling_type=container` |
| Buzones | 7 | 1 | `amenity=post_box` |
| Kioscos | 4 | 0 | `shop=kiosk` |
| Marquesinas | 20 | 1 | `highway=bus_stop` con `shelter=yes` |

Van por el camino de siempre: el mismo guion, el mismo fichero, las mismas dos mallas y los mismos choques. De cada mueble tiene que caber la huella entera (`HUELLAS`, en `montarVida.ts`), a 1 m de las paredes y a 0,8 m de monumentos y bocas de metro.

Lo que ya había sale idéntico, menos los locales: un kiosco salía además como local con toldo en la fachada de al lado, y ya no (de 1.195 a 1.194).

El buzón va en azul: el amarillo es de lo que informa del juego.

## Coches aparcados

Ken pidió ceñirse a la realidad en la posición, sabiendo que la acera de verdad suele ser más estrecha que la nuestra. Son 176, solo en las 46 bandas `parking=street_side` de OpenStreetMap (`source/src/calle/bandasMalasana.ts`): Monteleón 39, Divino Pastor 32, San Andrés 32, Conde Duque 27, Manuela Malasaña 27, San Bernardo 6, Dos de Mayo 6, Ruiz 5 y Amaniel 2. En Gran Vía, ninguno.

- **La banda es real; cada coche, no.** Se llena en fila o, si mide 3,5 m de ancho o más, en batería. Una de cada cuatro plazas queda libre, siempre la misma.
- **La acera cede.** En Conde Duque, Amaniel y San Bernardo, la banda y lo que la separa de la calzada pasan de acera a calzada: 547 m² en todo el barrio. En las peatonales, de un solo nivel, el suelo no cambia. Solo se corrige donde hay banda: el resto de aceras sigue con el ancho estimado.
- **No estorban a los que circulan**: a 1 m o más de los carriles del tráfico y del eje por donde pasa la patrulla (lo mira una prueba). La policía los rodea.
- **Al pintar o pegar un póster**, los que están a menos de 6 m no se dibujan, porque taparían la pared a la cámara. Siguen chocando.
- **Las plazas pintadas van en las bandas** (con `main` ya unido en esta rama). La regla fija que las pintaba en las calles de 6 y 8 m de un sentido se ha quitado: había plazas donde no se aparca y coches sin plaza. Coches y rayas salen del mismo reparto (`datos/lib/bandas.ts`), así que cada coche cae centrado en la suya. Donde hay banda no va la raya de borde. En las peatonales también se pintan, pero apenas se ven: blanco sobre un suelo casi blanco.
- **El tráfico no roza a los aparcados**, tampoco al torcer: simulado por todos los carriles con carrocerías enteras, lo más cerca, 0,47 m en Amaniel.
- Un árbol se ha corrido 30 cm por la acera nueva. Lo demás, igual.

## Medidas

Las de los coches, las últimas de cada línea.


- Fichero de vida: de 14.846 a 15.644 bytes con gzip; con los coches, 16.351.
- `estrato-VistaCalle.js`: unos 0,8 KB más con gzip; con los coches, 0,9 KB más.
- Dibujos por fotograma: ninguno más por diseño (se funden en las dos mallas que había). Comparado en Conde Duque con la misma pose: de 206 a 230 antes y de 177 a 211 con los coches; varía con la gente y el tráfico.
- Triángulos de la malla de cerca: 2.149 de media (antes, 1.807) y 6.602 en el sitio más cargado (antes, 6.500); con los coches, 2.389 y 8.772.

## Qué no entra, y por qué

- **Los 1.800-2.100 coches aparcados del plan.** Son inventados, y donde OpenStreetMap dice algo del aparcamiento (4,4 km de los 22,8 km de calles con tráfico), en el 92 % dice que no se aparca. Además no caben: en las calles de 8 m de doble sentido (dos tercios de ellas) el coche que circula llega a 2,9 m del eje y el aparcado empezaría a 2,2 m. Van solo los de las bandas reales.
- **Andamios, vallas de obra, bombonas, carritos, pizarras, cajas de luz y bolardos en serie.** Inventados: en la caja descargada hay un armario eléctrico y seis bolardos.
- **Buzones y cajas en la pared.** Taparían sitio de pintar.
- **Un segundo fichero de datos.** Duplicaría formato, validación, descarga y espera.

## Sin comprobar

- Un móvil de verdad y los fotogramas por segundo: el ordenador estaba cargado por otra sesión y la GPU frenada, y el resultado cambiaba con el orden de las medidas.
- `herramientas/rendimiento.mjs` no arranca en esta rama («La portada no llega»); se ha medido con el de la rama `musica`, que ya lo arregla.
- La calle de las Beatas tiene aparcamiento en OpenStreetMap (`parking:right=lane`), pero sin banda dibujada: se queda sin coches.
- La descarga de Overpass entera con la consulta nueva: se han añadido los tres tipos nuevos al crudo del 28 de diciembre, para no mover lo demás.
