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

Medido sobre la acera del juego, con 0,2 m de margen por cada lado y 1,2 m de paso libre por un costado.

| Boca | Sitio |
|---|---|
| Ventura Rodríguez (2), Plaza de España (3), Tribunal, Gran Vía, Noviciado (−73, 77) | donde está |
| Callao | dos bocas a menos de 5 m: queda una |
| Argüelles, Bilbao, Santo Domingo | se mueven unos 2 m |
| Noviciado (80, −19), la principal | donde está, de 2,6 × 5 m |
| Noviciado (77, 116) | su acera es muy estrecha: cruza a la de enfrente, a unos 14 m, cerca de (88, 108) |
| San Bernardo | hoy está mal, en una isleta en mitad de la calzada: a unos 14 m, cerca de (211, −494) |

Son 15 bocas. Los sitios y el giro quedan escritos en `metro.ts`, no se calculan jugando.

**Hacia dónde mira cada una:** como en la realidad si OpenStreetMap trae la escalera; si no, a lo largo de la acera. En el resultado se dirá cuáles son de cada tipo.

## Cómo se comporta

- El murete, la barandilla y el hueco frenan a quien juega, a la gente, a la policía y a las bicis. Nadie aparece dentro.
- Los coches no cambian: nada pisa la calzada.
- T aparece al acercarse a la entrada, no por detrás de la barandilla.
- Al llegar se sale por la entrada, de espaldas a ella y mirando a la calle, como quien acaba de subir. El arco no puede tapar al muñeco.
- Una lata que caiga al hueco no se queda flotando.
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
- Una sola boca en Callao.
- La segunda de Noviciado, en la acera de enfrente.
- El rombo, rojo y azul como el de verdad, aunque en la calle casi todo sea azul y blanco.

## Comprobaciones

- Con pruebas: cada boca cabe entera en la acera, sin calzada, casas, árboles ni bancos, y deja paso; se llega bien a las diez estaciones; no se atraviesan; el hueco no cambia dónde hay calzada.
- Jugando, en escritorio y a tamaño móvil: las 15 por delante, por detrás, de lejos y desde el aire; en cuesta, sin rendijas entre el murete y el suelo; policía y gente rodeándolas.
