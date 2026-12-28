# Colarse: resultado (28-12-2026)

En la rama `sigilo`, con main unido (maqueta y sprint de 15 s). Sin push ni deploy.

**Hecho:** 75 rejas y 21 recintos; trepar, agacharse y ojo en todos; vigilante solo en el patio de Amaniel.

## Dificultad

Simulado con el código del juego (`simular-vigilante.ts`): 17 sitios del patio, 0,7 s de reacción, a la reja más cercana, con el vigilante a 8 m/s.

| Te ve a | Por detrás, te coge | Cortándote el paso, te coge |
|---|---|---|
| 4 m | 98 % | 100 % |
| 7 m | 74 % | 89 % |
| 10 m | 36 % | 100 % |
| 14 m | 35 % | 93 % |
| 17 m | 34 % | 93 % |

Quien juega puede ir a otra reja si le cortan el paso; el simulado no. Con el vigilante a 7 m/s y el sprint de 15 s, visto por detrás a 4 m
solo te cogía el 16 % de las veces: **si se cambia lo que dura el sprint, hay que volver a medir**.

## Jugado

Chrome sin ventana, 1280 × 800 y 390 × 844 táctil, moviendo el reloj del juego a mano porque sin tarjeta gráfica va a unos 2 fotogramas por
segundo: trepar, agacharse, que te vean, que te cojan y salir a la calle, escapar, y que llegue la patrulla. **Falta sentirlo en un móvil de verdad.**

## Coste

Descarga: 15 KB más de código comprimido (110 frente a 95), casi todo la forma de los recintos. Lógica: 1,07 ms por fotograma frente a 0,99. Dibujo sin tarjeta gráfica (el peor caso): alrededor de un 9 % más con las rejas a la vista; una sola medida.
