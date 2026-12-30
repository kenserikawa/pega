# Online barato: resultado

Rama `online-barato`, desde `main` (e9ba9c2), 30-12-2026. **En local: sin unir, sin push, sin desplegar y sin publicar.** Medido en el portátil; sin probar en el móvil.

## Lo que gasta una hora de juego

Con `npm run gasto` (el servidor de verdad sobre un SQLite en memoria y con el reloj simulado). Del cupo gratuito cuentan los mensajes que llegan (100.000 al día) y las filas que se escriben (100.000 al día; el servidor para en 80.000).

| | Mensajes por persona, antes | Ahora | Filas en total, antes | Ahora |
|---|---|---|---|---|
| Pintar solo, un trazo cada 5 s | 726 | 720 | 1.500 | 153 |
| Cinco pintando en el mismo cuadro | 726 | 720 | 7.563 | 332 |
| Andar dos, a 30 m | 1.800 | 1.800 | 64 | 71 |
| Andar dos, a 100 m | 1.800 | 901 | 79 | 24 |
| Andar dos, a 400 m | 361 | 361 | 14 | 11 |
| Huir de la policía con otro al lado | 8.997 | 8.997 | 201 | 166 |

- **Las filas han dejado de ser el límite.** Antes, 80.000 filas daban para unas 53 horas de una persona pintando sola, o 10 horas de cinco juntas. Ahora, para más de 500 y unas 240.
- **El límite pasa a ser el de mensajes.** Pintar gasta 720 por hora y persona; andar cerca de alguien, 1.800; y huir acompañado, 9.000, que es con diferencia lo más caro y no se ha tocado porque se notaría.
- Los mensajes de un trazo no bajan con buena red: juntarlos retrasaría lo que ven los demás. Van juntos al volver de un corte y, con el 90 % del cupo del día gastado, cada 10 s.
- Las filas varían unas pocas de una vez a otra, porque la cuenta del día se apunta al azar.

## Lo comprobado

- **Con 50 jugadores** (10 pintando y 3 perseguidos, 30 s, contra `wrangler dev`): 150 trazos, todos vistos por los demás (33 ms de mediana; p95, 330) y todos guardados. Sin errores.
- **Matar el servidor a mitad de una pieza**, con dos Chrome sin ventana: 10 trazos hechos y sin guardar, se mata, 10 más sin servidor. A los 8 s de volver, los 20 en las dos pantallas; en la de quien pinta no faltó ninguno en ningún momento. Tras varios reinicios, quien entra de nuevas ve los 326 pintados ese día.
- **Andar a 30, 100 y 200 m**: cada 2, 4 y 4 s; sin huecos ni saltos. A 100 m se ve 4,3 s por detrás, y no 2,3.
- **Una persecución entera** vista por otro: cada 0,5 s, todas las fases, y ningún salto de más de 23 cm, como antes.
- **Pruebas:** `servidor`, 137; `source`, 1.514 y las 130 de `datos`. Más 250 partidas al azar con caídas, cortes y fallos al escribir.

## Lo que encontró la revisión, ya corregido

1. **Lo borrado podía volver.** Quien se iba antes del «guardado» reenviaba días después trazos que ya se habían borrado desde otro aparato o pestaña. Ahora el reenvío lo dice (`otra`), y el servidor mira si se quitó (`seFue`).
2. El tope de trazos se esquivaba abriendo otra conexión antes de cerrar la primera.
3. A quien huía hacia ti se le veía con más retraso y el cebo tardaba 8 s más. Ahora se le cuenta cada 2 s ya desde los 300 m, y los tiempos son los de antes.
4. Al salir recién pintado, el menú decía que había pintura sin enviar y no dejaba cambiar de crew.
5. Con más de 40 MB de cuadros por guardar se soltaba el recién abierto y fallaba el guardado.
6. Con el cuadro lleno, a algún autor no se le decía que lo suyo estaba guardado.
7. Lo pendiente de una cuenta lo enviaba la siguiente que entrara en el mismo navegador.
8. Si la base no admite escrituras, se corta a todos una vez y no cada 30 s.

## Lo que se sabe y se deja

- Si el servidor se cae y el autor no vuelve nunca con ese navegador, se pierde lo que pintó en los últimos 30 s, como se aceptó en el diseño.
- Si el servidor se cae, la cuenta de trazos de esa hora de quien estaba dentro empieza de cero.
- El protocolo pasa a la versión 6 (la 5 son los patinetes de `main`): hay que desplegar **primero el servidor** y publicar la web justo después. A quien tenga la página abierta le pide recargar; lo pendiente no se pierde.
- Que el temporizador de 30 s no impida dormir más de lo previsto solo se puede ver en Cloudflare.
