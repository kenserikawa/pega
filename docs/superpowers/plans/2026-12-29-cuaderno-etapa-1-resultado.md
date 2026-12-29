# Cuaderno de bocetos, etapa 1: resultado

29-12-2026, rama `cuaderno`, desde `main` (`19ddf59`). Sin unir, sin push y sin publicar.

## Comprobado

- Suite entera: 1.514 tests, todos bien.
- Jugado en Chrome sin ventana, a 1280 × 720 con ratón y a 390 × 844 táctil, sin errores ni avisos en la consola: dibujar la hoja desde el menú, empezarla, salir, verla en los dos mapas, recargar, retomarla y terminarla; empezar otra encima y dejarla caducar; borrar una a medias; cambiar de hoja y a mano alzada; abrir el cuaderno en la acera y que no se abra en la calzada. También a 844 × 390, solo el aspecto.
- Los testigos, la patrulla y el tráfico estaban parados en las pruebas, para que no cortaran el ciclo.

## El acierto

| Qué se hizo (hoja «RUN» de tres colores) | Acierto |
|---|---|
| La R, con 3 cm de temblor | 43 % |
| La R y la U, con el mismo temblor | 69 %, a medias |
| Las tres letras, con el mismo temblor | terminada |
| Rellenar la pared de coral con la boquilla ancha | 0 % |

Al principio se terminaba al 70 %, y «RUN» se daba por hecha sin la N. Ken lo subió al 80 % (`boceto.termina` en `ajustes.ts`) para que no se salte letras. Con «RUN» sin temblor, lo que se saca saltándose una: sin la R, 54,9 %; sin la U, 71,2 %; sin la N, 73,9 %. Una letra que ocupe menos de la quinta parte del boceto aún se podría saltar.

Capturas en `capturas-cuaderno/`.

## Rendimiento al pintar

Mismo sitio, nueve trazos, dos vueltas alternadas en el portátil. En `main`, a mano alzada; en la rama, con boceto.

| | `main` | `cuaderno` |
|---|---|---|
| Tiempo por fotograma, mediana | 6,60 y 7,30 ms | 7,50 y 6,60 ms |
| GPU, mediana | 10,97 y 12,35 ms | 11,62 y 12,14 ms |
| Tareas largas | ninguna | ninguna |

La diferencia queda dentro de lo que varía una vuelta a otra. Falta medirlo en un móvil de verdad.

## Revisión

Un revisor leyó la rama entera. Arreglado, cada cosa con su test: un zigzag por toda la pared terminaba los bocetos rellenos; si la pieza a medias no cabía en el almacén, no se avisaba; con una hoja lista se podía entrar a mano alzada sin querer; H se quedaba atascada sobre una pieza llena; y Escape dejaba de cerrar el cuaderno tras borrar (este, comprobado en Chrome).

Apuntado, sin arreglar:

- Cada pieza a medias guarda su lienzo aunque esté lejos: con 20, unos 60 MB. Pesa en un móvil.
- Se comprueba si las hojas valen en cada repintado de la interfaz: hasta 8 ms con las tres hojas casi llenas.
- Si caducan varias piezas a la vez, el aviso solo nombra la primera.
- Un comentario descolocado en `escena.ts`, encima de `enSuelo`.

## Falta

- Que Ken lo juegue en el móvil y afine margen, porcentaje y caducidad.
- Las etapas 2 (sentarse) y 3 (online y Supabase).
