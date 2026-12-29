# Bocas de metro: diseño

Rama `bocas`, desde main ab6c290. Sigue a `2026-12-29-metro-design.md` (viajar entre bocas).

## Para qué

Ya se puede viajar en metro, pero cada boca es solo un poste con un rombo y no se reconoce. Ken: «hay que hacerlas como en la realidad, aunque tendrá que encajar en la acera sin molestar a los coches».

## Formas de hacerlo

1. **Hueco de verdad y cerrado. Elegida por Ken.** El suelo se abre, se ve bajar la escalera y abajo hay una reja. No se baja: se viaja con T.
2. Que se pueda bajar andando: pide enseñar a bajar al muñeco, la cámara y la policía. Se deja para cuando haya interior.
3. Escalera pintada en el suelo: de cerca se nota que es falsa.

## Cómo es

Según la foto de Ken (Plaza de España), con el trazo y los colores del juego:

- Arco de hierro negro con volutas y farolillo encima.
- Rombo rojo y blanco con «Metro» sobre banda azul, y debajo una placa blanca con el nombre de la estación, por las dos caras.
- Murete de granito por tres lados, con barandilla negra encima. El cuarto es la entrada, con su escalón redondeado y dos pasamanos.
- Peldaños que bajan entre paredes hasta una reja cerrada, con el rótulo azul con el nombre encima y oscuridad detrás.

Tamaño por fuera: 3,2 × 6 m; donde no cabe, 2,6 × 5 m.

## Dónde

Corregido al hacer el plan, con las escaleras de OpenStreetMap (consulta a Overpass del 29-12-2026). Tres de las que dábamos por bocas son **ascensores**: la segunda de Ventura Rodríguez, la segunda de Callao y la de (−73, 77), que contábamos como Noviciado. Se quitan: quedan **13 bocas**. El punto de OpenStreetMap es el pie de la escalera, así que la boca va hacia donde sube.

| Boca | Centro | Rumbo de la salida | Frente a la real |
|---|---|---|---|
| Argüelles | −633,5, −567,1 | 27° | a 2,8 m |
| Ventura Rodríguez | −436,3, −207,8 | a lo largo de Princesa | en su sitio; el giro no viene en OpenStreetMap |
| Plaza de España, Reyes | −198,4, 180,8 | 123° | a 1,2 m |
| Plaza de España, Princesa | −217,9, 179,9 | −129° | en su sitio |
| Plaza de España, Coliseum | −184,5, 216,2 | 50° | en su sitio |
| Noviciado (2,6 × 5 m) | 81, −21,6 | 166° | en su sitio |
| Noviciado, Ministerio de Justicia | 87,7, 108,3 | −4° | a 15,6 m, en la acera de enfrente |
| San Bernardo | 181,2, −468,5 | 102° | a 43 m: la primera acera ancha dentro del barrio |
| Bilbao | 515,4, −372,2 | −64° | a 28 m, por lo mismo |
| Tribunal | 618,3, −36,8 | −163° | en su sitio |
| Gran Vía | 546,1, 575,9 | 85° | en su sitio |
| Callao | 192,7, 535,1 | −134° | en su sitio |
| Santo Domingo | 54,5, 424,4 | 50° | a 19 m, por lo mismo |

Rumbo: 0° mira a +z (sur) y 90° a +x (este). Medido con 0,2 m de margen, 1,6 m libres delante y 1,2 m de paso por un costado. Queda escrito en `metro.ts`; no se calcula jugando.

## Cómo se comporta

- El murete, la barandilla y el hueco frenan a quien juega, a la gente, a la policía y a las bicis. Nadie aparece dentro.
- Los coches no cambian: nada pisa la calzada.
- T aparece al acercarse a la entrada, no por detrás de la barandilla.
- Al llegar se sale por la entrada, de espaldas a ella y mirando a la calle, como quien acaba de subir. El arco no puede tapar al muñeco.
- Las latas y las pizzas tampoco entran: rebotan fuera, como en cualquier obstáculo.
- En los mapas, el rombo va donde está la boca nueva.
- No se puede pintar ni pegar en ellas, de momento.

## Límites

- El suelo se abre en lo que se dibuja, en sus dos capas (la acera y el fondo que hay debajo). Las cuentas de por dónde se anda siguen con la acera entera: un agujero ahí contaría como calzada.
- El hueco y su escalera se ven siempre juntos, también de lejos y desde el aire. Los detalles finos pueden aparecer solo de cerca.
- Se mide antes y después: sin pérdida apreciable de fps en el portátil, y el peso añadido se dice.
- Sin ficheros de imagen nuevos: rótulos dibujados por código, como los de las comisarías.

## Lo que no entra

Bajar la escalera y Noviciado por dentro. La boca principal de Noviciado queda preparada para lo segundo: el sitio, el giro y el nombre se leen de `metro.ts`.

## Decidido por Claude, a corregir por Ken

- Las medidas, y que haya dos tamaños.
- Quitar los tres ascensores, también de los mapas.
- La segunda de Noviciado, en la acera de enfrente.
- El rombo, rojo y azul como el de verdad, aunque en la calle casi todo sea azul y blanco.

## Comprobaciones

- Con pruebas: cada boca cabe entera en la acera, sin calzada, casas, árboles ni bancos, y deja paso; se llega bien a las diez estaciones; no se atraviesan; el hueco no cambia dónde hay calzada.
- Jugando, en escritorio y a tamaño móvil: las 13 por delante, por detrás, de lejos y desde el aire; en cuesta, sin rendijas entre el murete y el suelo; policía y gente rodeándolas.
