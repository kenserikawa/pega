# Abrir el online a todos

29-12-2026, rama `abrir-online`. **Aprobado por Ken; parte 1 programada.** Continúa la fase 4 de `2026-12-28-online-design.md`.

## Qué y por qué

Quitar la clave sin que una sola persona pueda agotar el plan gratuito, llenar la calle o dejar algo ofensivo a la vista.

**Decidido por Ken:** sin registro no hay online, y las cuentas van en Supabase. Se diseñan aparte, en la rama `cuentas` (`2026-12-29-cuentas-design.md`), y son la puerta de entrada: registro con Google, y cupos y veto por cuenta. Aquí va lo que el servidor necesita detrás de esa puerta.

**Fuera:** cuentas, scoreboard y estéticas. Pagar Cloudflare.

## Cómo es hoy

- 20 conexiones a la vez por IP, contadas con la IP entera también en IPv6. No se limita cuántas veces se conecta.
- Los cupos (10 pósters y pegatinas y 300 trazos por hora, 5 firmas al día) van por el secreto del navegador: borrando sus datos se estrena cupo.
- 60 mensajes cada 10 s, y `nada` no cuenta para ese tope. Cada mensaje puede pedir 100 firmas: una sola conexión podría gastar los 5 millones de filas leídas del día en unas 2 h 20 min (calculado, sin medir).
- Se aceptan cuadros de fuera de la zona.
- Un cuadro lleno (8 MB) rechaza lo nuevo.
- Las imágenes de firmas no se borran nunca.
- No hay forma de denunciar, ocultar ni vetar. La columna `vetado` existe y no se usa.

## Formas de hacerlo

- **A. Límites ahora y las cuentas como puerta (recomendada).** La clave se queda hasta que haya cuentas. Con el registro solo con Google no se pone Turnstile.
- **B. Abrir ya, sin cuentas, con Turnstile al entrar.** Es más rápido, pero contradice «sin registro no hay online», y a quien se veta le basta con borrar los datos del navegador.
- **C. Abrir solo para mirar.** No hay nada que moderar, pero gasta cupo sin dar lo que se busca, que es pintar juntos.

## Parte 1: límites y limpieza

Cifras propuestas por Claude, en constantes.

1. **Por IP:** 20 conexiones a la vez, como antes, y 30 nuevas cada 10 minutos (`puerta.ts`). En IPv6 cuenta el bloque /64. La IP sigue sin guardarse.
2. **Por conexión:** 5.000 filas leídas por hora, en vez del tope de firmas que se pensó: así cubre también los cuadros, y no hace falta mirar si son de fuera de la zona. `nada` cuenta como los demás mensajes.
3. **Tope diario de la zona:** se lleva la cuenta aproximada de filas leídas y escritas. Con 80.000 escritas, lo que se pega espera a mañana con el mensaje `cupo`: se ve en tu calle y se envía solo. Borrar se puede siempre. Con 4 millones de leídas no entra gente nueva.
4. **Cuadro lleno:** sale lo más antiguo hasta dejar libre un 2 % (con un 10 % serían miles de filas de golpe), y a los demás les llega como una `quita`.
5. **Firmas sin uso:** cada 7 días como poco, cuando se va el último, se apuntan las que no usa ninguna marca, y se borran las que ya estaban apuntadas la vez anterior. Así no hace falta guardar fechas. Si alguien vuelve a pegar una borrada, su navegador la sube otra vez solo.

## Parte 2: retirar lo ofensivo

Lo ya decidido, sin cambios: botón **Denunciar**; la primera denuncia oculta la marca y avisa a Ken por correo; página de revisión con clave para restaurar, borrar y vetar. Con cuentas, el veto es a la cuenta.

Hecho el 02-01-2027 en la rama `denuncias`, menos el correo, que pediría otro servicio: la revisión está en «Moderación» del panel. Con tope de 5 denuncias por cuenta y día, y lo revisado que se queda no se puede denunciar otra vez.

## Parte 3: textos

Responsable, contacto, privacidad y normas, enlazados desde la web. Los datos del responsable se ponen al publicar y no van en este documento. **Serán visibles para cualquiera.**

## Orden

1. Parte 1, que no depende de nada: se puede desplegar con la clave puesta.
2. Cuentas (otra sesión).
3. Partes 2 y 3.
4. Quitar la clave.

## Límite que no se arregla aquí

Rechazar una conexión también gasta una petición de las 100.000 diarias. Un ataque a propósito puede dejar el online parado hasta las 00:00 UTC. No cuesta dinero y el juego sin conexión sigue funcionando.

## Se da por bueno cuando

- Un cliente que pide firmas sin parar se corta al llegar a su tope, y los demás siguen jugando.
- Al llegar al 80 % de filas escritas, lo pegado espera y se envía al día siguiente, una sola vez.
- Llenar un cuadro quita lo más antiguo, y dos navegadores acaban viendo lo mismo.
- Una firma sin uso se borra, y volver a pegarla funciona.

## Al unir con `cuentas`

Esa rama sube `VERSION` a 3 y toca `protocolo.ts`, `barrio.ts` (entrar y la ficha), `vecinos.ts`, `puerta.ts` e `index.ts`. La parte 1 usa mensajes que ya existen (`cupo`, `quita`, `fuera`), así que no debería subir la versión.

## Sin comprobar

Los topes se han probado con tests y no gastando el cupo de verdad en Cloudflare. El limitador de peticiones propio de Cloudflare no se ha mirado.
