# Online, fase 2 (servidor y marcas compartidas): resultado

Desplegado en Cloudflare el 28-12-2026, con clave de acceso y datos en la Unión Europea (`jurisdiction('eu')`, aceptada en el plan gratuito). La web pública no se conecta a él. Plan: `2026-12-28-online-fase-2-servidor.md`.

## Lo que pedía el diseño

| Criterio | Resultado |
|---|---|
| Dos navegadores ven lo del otro en menos de 1 s | Con dos clientes simulados en el servidor real: pegar, 120 ms; quitar, 61 ms. Tras 15 s sin actividad, 178 y 64 ms. Ken lo ha visto el 29-12 con dos ventanas en el portátil: llegan la pegatina y el graffiti (sin cronometrar) |
| 30 fps en el móvil de Ken con 200 pósters y 100 piezas alrededor | **Sin probar en el móvil.** En el portátil, con la CPU a 1/4: parado, 54–59 fps; andando, 41–54 (p95 de 33 a 50 ms) |
| Como mucho 12 filas leídas al volver sin novedades | 9 leídas y 0 escritas, en local. Sin mirar en Cloudflare |
| Lo pintado sin red aparece al volver, una sola vez | Cubierto en la fase con pruebas en local. Sin repetir en el servidor real |

Otras medidas en local: poner una marca, 2–7 filas leídas y 2 escritas; quitarla, 2–5 y 3–4. Una pieza llena (300 trazos) tarda cerca de 1 s en salir con letras normales y 8–9 s con trazos enormes.

## Quién entra

En el servidor real: sin clave responde `fuera`/`clave`; con un `Origin` ajeno, 403; una petición normal, sin WebSocket, 426.

## Sin probar

- El móvil de Ken, Safari y Firefox.
- Si el descuento 20:1 de los mensajes de WebSocket vale para el cupo gratuito. La prueba puede dejar el servidor parado hasta las 00:00 UTC: necesita el visto bueno de Ken. De ella depende la fase 3.

## Obligatorio antes de abrir al público (fase 4)

Hoy lo tapa la clave:

- cupo por IP (en IPv6, por /64), tope diario de la zona y Turnstile;
- tope de lecturas y de salida por conexión, contar también los mensajes `nada` y rechazar cuadros de fuera de la zona;
- quitar lo más antiguo cuando se llena un cuadro, en vez de rechazar lo nuevo;
- borrar las imágenes de firmas que ya no usa ninguna marca.

Para la fase 3: cuenta diaria de mensajes, partir `compartido.ts` y avisar con «Recarga la página» si la versión no coincide.
