# Jugadores en directo: resultado

Rama `jugadores`, 29-12-2026. Servidor desplegado en Cloudflare, con clave, el 29-12-2026 con el OK de Ken: los recorridos llegan en unos 50 ms, también tras 15 s sin actividad, y sin la clave no se entra. La web pública no se conecta a él. Sin push y sin unir a `main`.

| Criterio del diseño (§7) | Resultado |
|---|---|
| Dos ventanas se ven moverse | Sí, andando, con dos navegadores y el servidor de `wrangler dev`: unos 2 s por detrás. Los ocho gestos, revisados en una captura con muñecos puestos a mano; no se han hecho uno a uno entre dos ventanas |
| Solo, 0 recorridos; en compañía, 1.800 por hora como mucho | 0, y 1.800 por hora con 50 jugadores simulados que no paran |
| 50 clientes durante 10 minutos sin errores | Sí: 14.996 recorridos mandados y 734.804 recibidos; cada uno ve a los otros 49 y llegan en 10 ms (p95, 72) |
| 30 fps con 12 muñecos en el móvil de Ken | Sí: 60 fps con 12 a la vista (p95, 19 ms), los mismos que sin nadie. Móvil de Ken, Chrome, con 12 jugadores simulados por Cloudflare |
| Al 80 % del cupo desaparecen y se puede pintar | Sí, en las pruebas del servidor |
| Sin servidor, nada cambia | Las pruebas de antes pasan, y `assets/` va compilado sin servidor |

## Cambios respecto al plan

- `VERSION` sigue en 1: quien no conoce los mensajes nuevos los ignora, en los dos sentidos.
- Las muestras son cada 100 ms, para que un salto se vea redondo. No gasta más mensajes.
- Un muñeco a menos de 80 cm de uno se desvanece: todos empiezan en el mismo cruce.

## Lo que se sabe y se deja

- Quien sube a la vista aérea se queda quieto en la calle para los demás hasta 30 s, que es cuando se corta su conexión.
- Quien se lleva una bici no se la quita a los demás: cada navegador tiene las suyas.
- Cada recorrido recibido son unos 200–400 bytes: con 50 personas juntas, unos 9 KB/s de bajada.
- La clave vale solo en la pestaña en la que se entra con ella: en una pestaña nueva sin `?clave=` se juega en local.
- Sin probar en Safari ni Firefox.
