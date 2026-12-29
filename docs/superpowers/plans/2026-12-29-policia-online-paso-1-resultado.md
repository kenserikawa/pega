# Policía online, paso 1: resultado (29-12-2026)

En la rama `policia-online`, con `main` (8c9b14e) unida. Sin push, sin unir a `main`, sin publicar y sin desplegar.

| Criterio (§7 del diseño) | Resultado |
|---|---|
| 1. Se ve la persecución entera | Sí, con dos Chrome sin ventana contra `wrangler dev`: aviso, bajada, carrera, detención, vuelta y desaparecen. El mayor movimiento entre dos fotogramas corresponde a 3,2 m/s el coche y 2 m/s los policías: sin saltos. A pie, con coche; las motos solo se han visto llegar. |
| 2. La lata para al policía en los dos sitios | Sí: aturdido en la del perseguido y parado en el mismo sitio (65,6; 229,5) en la de quien tira. |
| 3. A la tercera se queda sin latas | Por pruebas (`ayuda.test.ts`) y leyendo `escena.ts`; en el navegador solo se ha tirado una. |
| 4. 120 mensajes por minuto como mucho, 0 solo | 113–116 cada perseguido, con 50 jugadores y 5 perseguidos durante 1 minuto (el plan decía 10). Solo, 0: por pruebas. 0 errores; 13,3 KB/s de bajada por jugador, 9,4 sin perseguidos. |
| 5. 30 fps en el móvil | **Sin probar.** En el portátil, 6 policías y 3 coches ajenos suben la CPU de unos 6,3 a 7,7 ms por fotograma. Los fps no valen: el ordenador iba muy cargado. |
| 10. Sin servidor o solo, nada cambia | Pasan todas las pruebas de antes. |

La revisión final encontró un fallo, ya corregido: si al perseguido se le bloqueaba el móvil, su policía se quedaba clavada en las otras pantallas.

## Queda
- Que Ken lo juegue con otra persona, móvil incluido.
- Antes del paso 2: el retraso baja poco a poco al empezar la huida (de 2,3 a 0,8 s en unos 7 s), no de golpe como dice el diseño.
- Menores: un navegador trucado con la clave puede hacer que se reenvíen datos de más o que se guarden pistas con fecha futura; una lata que ya no vale no se dibuja, y el diseño dice que llega y no hace nada.
- Al publicar, primero el servidor y después la web.
