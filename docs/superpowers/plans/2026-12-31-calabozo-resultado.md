# El calabozo y el expediente: resultado (31-12-2026)

Rama `calabozo`, desde `main` (`84f5bc3`), unida después con la cámara y con el cuaderno 3D (`9dfde99`). Se publica el 31-12-2026, con el visto bueno de Ken. `privacy/` ya cuenta las detenciones entre los datos de la cuenta.

## Para publicarlo, en este orden

1. **Migración** `supabase/migrations/0004_calabozo.sql`.
2. **Servidor** (va en su propio commit).
3. **Web**.

El servidor y la web leen las columnas nuevas: sin la migración, Supabase contesta 400, nadie entra online y la web no lee el perfil. Con la migración puesta, la web y el servidor de antes siguen funcionando.

## Qué hace

- Tres detenciones en el día de Madrid y no se vuelve a la calle hasta la medianoche de allí, en local y online.
- El cartel de salida dice «Detenciones: 2 de 3 hoy» y, a la segunda, «Te queda 1: otra y hasta mañana». Ese cartel dura 7,5 s en vez de 4,5.
- A la tercera, en su lugar sale el expediente. Se sale por la puerta de la comisaría y de ahí a la vista aérea: al día siguiente se empieza en esa puerta.
- En el calabozo no se baja por ningún camino: el corte está en `Escena.bajarA`, por donde pasan el menú, la M, tocar una calle y los enlaces. `jugar()` no se ha tocado.
- «Terminar la partida», en la pausa: el expediente y, al cerrarlo, el menú del principio. No sirve para escapar: con alguien detrás, en el suelo o con una llamada en marcha, dice por qué no.
- A medianoche se abre solo, sin recargar.
- El menú es ahora la tapa del cuaderno (`Libro.tsx`): ahí van la nota, los botones apagados y «Terminar la partida». El cuaderno ya no se abre desde el menú inicial (decisión posterior de Ken), así que en el calabozo se puede mirar el barrio, pero no dibujar.

Se han seguido los seis votos: cierra local y online, siempre tres, «Terminar la partida», ficha del día con el récord en una línea, multa fija de 600 € y ficha solo al acabar.

## Lo que ha salido distinto de lo previsto

- **`racha_perdida` recibe `detenido`.** La web la llama también cuando te mata un coche. Sumar siempre habría mandado al calabozo por atropellos. Es la misma llamada, con un dato más; sin él solo se pierde la racha.
- **Recargar con la policía detrás cuenta, una vez.** `alPerder` tiene un cuarto sitio, el de recargar. Solo cuenta si huías; si ya estabas en la comisaría, no se cuenta de nuevo (`contada`).
- **`en-calabozo` es final, pero no para siempre.** Los demás estados finales duran hasta recargar; de este se sale a medianoche.
- **`supabase/herramientas/comprobar.ts`** estaba atrasado (no contaba con el apodo ni la crew): puesto al día y ampliado, pero sin ejecutar, porque va contra Supabase.

## El retrato

Es el muñeco de verdad, con su gorro y su mochila, en una escena aparte, con el renderer de la calle y un `WebGLRenderTarget`. Se hace una vez y se guarda mientras no cambie lo que lleva. El lienzo que se ve es el mismo del que sale el PNG. Si el muñeco no está listo en 10 s, la ficha sale sin foto.

## Límites

- **La captura la cuenta la web.** Quien quiera hacer trampa puede no avisar al servidor, o borrar la clave local. No se persigue.
- **Las detenciones en local no suben a la cuenta**: cierran solo ese navegador.
- **«Piezas de hoy» son las de este navegador.** Lo pintado online llega sin fecha y no se puede contar por días.
- **El vigilante de un recinto no cuenta** cuando te coge: te echa en el sitio, sin comisaría y sin quitarte nada, y no pasa por `llevarASede`. Si se recarga mientras persigue sí cuenta, porque ya antes se salía por la comisaría.

## Comprobado

- Las pruebas nuevas se escribieron antes que el código. Suite entera, ya con el cuaderno 3D: servidor, 149 de 149; web, 1.794 de 1.794 (`cuerpo.test.ts` y `boceto.test.ts` miden tiempos y con la máquina cargada pueden fallar; repetidas solas, pasan).
- En Chrome, a 1280 × 800 y 390 × 844 y sin errores en la consola: tres detenciones seguidas con la patrulla de verdad, el guardia, el hospital, recargar en el calabozo y huyendo, bajar por otro camino, terminar la partida, la descarga, Escape, reducir movimiento y que se abra a la hora.
- La migración, en un Postgres 17 local y desechable, con las cuatro seguidas: cuenta, reinicio del día, medianoche de Madrid, permisos y la llamada de la web de antes.
- **Sin probar:** el caso online de verdad (lo cubren las pruebas del servidor y de la conexión; por eso no tiene captura), un móvil real y el menú de compartir de un móvil.

## Capturas

En `capturas-calabozo/`, a los dos tamaños: `ficha-1`, `ficha-3`, `segunda`, `menu` y `retrato`.
