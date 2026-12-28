# Tráfico y atropellos: diseño

Aprobado por Ken el 28-12-2026. Rama local `trafico`, desde `patrulla-mapa`. Sin publicar nada.

## Para qué

Que cruzar la calle sea peligroso. Un golpe flojo te deja cojo y uno fuerte te mata, con una caída creíble, al estilo GTA.

## Qué hace

- **Tráfico.** Pocos coches y solo cerca de ti, por calles no peatonales y en su sentido. 30 km/h en calles estrechas y 50 en las anchas (10 m o más). Aparecen y desaparecen donde no los ves.
- **Cuándo frenan.** En su semáforo en rojo y ante otro coche. Nunca por ti: ni sin paso de cebra, ni con tu semáforo en rojo. Como todas las cebras tienen semáforo, solo se cruza seguro por la cebra y en verde.
- **Golpe.** Cuenta la velocidad con la que el coche se te echa encima y si te da de lleno o de refilón (de refilón, menos).

| Impacto | Resultado |
|---|---|
| Menos de 10 km/h | Empujón |
| De 10 a 40 km/h | Caes, te levantas y cojeas 10 s, sin correr ni saltar |
| Más de 40 km/h | Mueres |

- **Caída.** Muñeco de trapo propio: el coche golpea las piernas, el cuerpo cae sobre el capó o sale despedido, rueda y choca con el suelo, las paredes y el coche. Tras el golpe, y solo entonces, el conductor frena.
- **Los 10 s** cuentan desde que estás de pie.
- **Muerte.** Fundido y reapareces a 15–25 m, en la acera. Lo pintado sigue ahí. La patrulla lo deja.
- **Coche patrulla.** También atropella, y no atraviesa a los demás coches.

## Qué no hace

Transeúntes y policías no son atropellables. No se conducen coches. Sin sonido ni sangre.

## Maneras de hacerlo

- **Muñeco de trapo propio (elegida).** Puntos unidos por varillas, unas 250 líneas, sin dependencias. Cada golpe sale distinto.
- Animaciones fijas: más simples, pero todos los golpes se verían iguales.
- Motor de física (Rapier): más peso de carga para un solo cuerpo.

## A cargo de quien lo construye

Número de coches, modelo del coche, cómo se cojea y cómo se levanta. Todos los valores de dificultad van en `ajustes.ts`.
