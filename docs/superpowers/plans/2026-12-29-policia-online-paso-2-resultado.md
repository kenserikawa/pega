# Policía online, paso 2 (el cebo): resultado

Medido el 29-12-2026 en el portátil, contra `wrangler dev` y con dos navegadores. **Sin probar en el móvil.**

| Criterio | Resultado |
|---|---|
| 6. Va a por quien pinta en menos de 1 s | Sí: entre 60 y 150 ms desde que se pulsa la F, con el policía ya a la vista. |
| 6. El salto en la pantalla de quien huye, 6 m como mucho | Sí: ningún fotograma mueve a un policía más de 0,23 m, lo mismo que corriendo normal. |
| 7. Dos lo piden a la vez | Uno se lo lleva y el otro no. Con pruebas contra el servidor de verdad, no con tres navegadores. Un tercero ve siempre a los dos, y nunca dos veces al mismo. |
| 8. A quien le queda uno no se lo quitan | Sí, por pruebas. |
| 9. Uno se desconecta a mitad | Se va quien pinta: el otro sigue con el suyo y no queda ninguno parado. Se va quien huía: la persecución de quien pinta sigue hasta el final. En navegador y por pruebas. |
| 10. Sin servidor nada cambia | Pasan todas las pruebas de antes. |

También se ha visto: a quien pinta lo detienen y puede escapar; al acabar, su policía se va y se quita; salen los dos textos.

## Dificultad

`simular-patrulla.ts huir --cada 40 --reaccion 1`, una persona que corre por el camino más corto hasta un sitio lejano:

| | Escapa | Huidas |
|---|---|---|
| Dos policías, como siempre | 94 % | 144 |
| Le quitan uno en cuanto se bajan (`--uno`) | 94 % | 156 |
| Hace de cebo, con el policía a unos 20 m (`--cebo`) | 62 % | 234 |

Cada simulación paró a los 40 s, sin recorrer todas las paredes, y no son las mismas en las tres. Quitarle uno a quien huye corriendo ya bien casi no le cambia nada; le servirá a quien se equivoque o se pare, que aquí no se simula. Hacer de cebo es bastante más arriesgado que huir de la patrulla: no hay aviso ni cuenta atrás.

## Lo que hay que saber

- Una patrulla de cada tres viene en moto, y esa no se separa.
- El policía de quien pinta tarda hasta 60 s en volver al coche si está lejos (el diseño decía 30 s, que es lo que tarda en quitarse si no hay coche). Mientras, a quien pinta no le viene otra patrulla.
- Si el camino al coche no aparece en 3 s de búsqueda, se aleja en vez de volver.

## Lo que queda de la revisión final

Se corrigieron dos fallos: el policía se esfumaba a la vista si el coche se iba cuando ya caminaba hacia él, y se seguía mandando cada 0,5 s mientras se iba. Los otros seis, raros o leves, se arreglaron el 30-12-2026:

- Si quien pinta se estaba moviendo al dar el policía, un tercero dejaba de verlo hasta 0,8 s. Ahora lo ve esperar en su sitio, hasta 2 s, a que salga en el recorrido nuevo. Con tres navegadores, viendo a quien pinta 2,3 s por detrás, no falta más de 62 ms.
- Si el otro decía que no, el testigo que estaba llamando a la policía ya no llamaba. Ahora se queda como está mientras se espera, y luego sigue.
- Si un vigilante te tumbaba mientras llegaba la respuesta, el policía prestado te podía detener además. Ahora te deja y se va; también si te has metido en el metro.
- Si te atropellaban en ese momento, el policía se iba andando. Ahora vuelve al coche, si se ve.
- Si quien huye le había tirado una lata a un policía justo cuando se iba a por otro, la lata se perdía. Ahora no se da a quien le va una lata, y le acierta. La de un tercero que llegue cuando ya se ha dado sí se pierde.
- Si se subía a la vista aérea durante la espera, el policía se perdía. Ahora no deja subir hasta saberlo. Hoy desde la calle no se sube, así que no se nota.

El regreso al coche de otro jugador solo está comprobado con pruebas, no visto en el navegador.
