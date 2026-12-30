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

## Medidas

- Fichero de vida: de 14.846 a 15.644 bytes con gzip.
- `estrato-VistaCalle.js`: unos 0,8 KB más con gzip.
- Dibujos por fotograma: ninguno más por diseño (se funden en las dos mallas que había); no se ha comparado en el navegador.
- Triángulos de la malla de cerca: 2.149 de media (antes, 1.807) y 6.602 en el sitio más cargado (antes, 6.500). Los coches del plan serían unos 7.700 más de media.

## Qué no entra, y por qué

- **Coches aparcados (1.800-2.100).** Son inventados, y donde OpenStreetMap dice algo del aparcamiento (4,4 km de los 22,8 km de calles con tráfico), en el 92 % dice que no se aparca. Además no caben: en las calles de 8 m de doble sentido (dos tercios de ellas) el coche que circula llega a 2,9 m del eje y el aparcado empezaría a 2,2 m. Hay un camino real: 46 bandas de aparcamiento de OpenStreetMap (`parking=street_side`) dentro del barrio, casi todas fuera de nuestra calzada. Ponerlos solo ahí queda a decisión de Ken.
- **Andamios, vallas de obra, bombonas, carritos, pizarras, cajas de luz y bolardos en serie.** Inventados: en la caja descargada hay un armario eléctrico y seis bolardos.
- **Buzones y cajas en la pared.** Taparían sitio de pintar.
- **Un segundo fichero de datos.** Duplicaría formato, validación, descarga y espera.

## Sin comprobar

- Un móvil de verdad y los fotogramas por segundo.
- La descarga de Overpass entera con la consulta nueva: se han añadido los tres tipos nuevos al crudo del 28 de diciembre, para no mover lo demás.
