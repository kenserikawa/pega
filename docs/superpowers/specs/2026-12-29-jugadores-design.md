# Ver a los demás jugadores (fase 3 del online)

Fecha: 29-12-2026. Rama `jugadores`, que sale de `online`. Sustituye al §5.5 y a la fila «Peticiones» del §5.6 de `2026-12-28-online-design.md`; lo demás de ese diseño sigue igual.

**Aprobado por Ken el 29-12-2026 en la conversación:** mandar recorridos cada 2 s (4 con medio cupo gastado), que los jugadores no choquen y que los NPC no se compartan. «Mío» marca lo que he decidido yo (Claude) y Ken puede corregir.

## 1. Qué se quiere

Ver a los demás moverse por Malasaña mientras pintan y pegan, sin pagar. Ken pidió que los demás jugadores se viesen y que fuera lo más óptimo posible.

**Fuera:** policía, tráfico y transeúntes compartidos; choques entre jugadores; nombres, chat y grupos; ver un trazo a medias.

**Se acepta:** ver a alguien huir de una policía que solo ve esa persona, que su muñeco atraviese coches y gente de uno, y que los NPC de uno no reaccionen a los demás.

**Sería un fracaso:** que los muñecos dejen sin cupo a las pintadas, o que el juego vaya peor cuando no hay nadie.

## 2. El cupo

Cloudflare cuenta mensajes entrantes, no tamaño; los salientes son gratis. El plan gratuito da 100.000 peticiones al día para toda la cuenta y se renueva a las 00:00 UTC. El descuento de 20 a 1 está documentado «for billing purposes» y no se dice si vale para el cupo gratuito: **se cuenta como si no valiera.**

| Forma | Mensajes por hora y jugador | Horas al día entre todos |
|---|---|---|
| 5 por segundo (diseño anterior) | 18.000 | 5,5 |
| **Recorrido cada 2 s** | **1.800** | **55** |
| Recorrido cada 4 s | 900 | 111 |

Es el cupo entero entre los mensajes de quien no para de moverse con alguien cerca. Con 2 s hasta el 50 % y 4 s hasta el 80 %, unas 61 horas. Las marcas, los `ver`, los `hola` y las reconexiones gastan del mismo cupo y no están restados.

## 3. Formas de construirlo

- **A. Posición varias veces por segundo.** Menos retraso y diez veces más mensajes. Descartada por el cupo.
- **B. Solo los cambios de rumbo, y adivinar lo de en medio.** Unas 27 horas, y saltos al corregir.
- **C. Grabar el recorrido y mandarlo entero cada 2 s. Elegida por Ken.** El camino es el de verdad y el gasto tiene un tope fijo. A cambio, se ve a los demás unos 2 s por detrás.
- **D. Conectar los navegadores entre sí (WebRTC).** Gasta aún menos, pero enseña la IP de cada jugador y falla en algunas redes móviles.

## 4. Grabar y mandar

- El navegador apunta una muestra cada 100 ms, para que un salto se vea redondo (mío): tiempo, posición, altura, rumbo y gesto. Las que caen en línea recta entre otras dos se quitan (mío).
- Gestos: `pie`, `agachado`, `aire`, `trepa`, `pinta`, `pega`, `bici`, `suelo`. Andar, correr y esprintar salen de la velocidad.
- Cada `ritmo` segundos se manda lo grabado en un mensaje `ruta`. **Quieto y sin cambiar de gesto no se manda nada**; al pararse sale una última ruta con la posición final.
- El ritmo lo dice el servidor:

| Ritmo | Cuándo |
|---|---|
| 0: no mandar | nadie en los cuadros vecinos, o muñecos apagados por cupo |
| 10 s | hay alguien en los cuadros vecinos, pero a más de 300 m (mío) |
| 2 s | alguien a 300 m o menos, o no se sabe dónde está |
| 4 s | igual que 2 s, con medio cupo del día gastado |

- Al pasar de 0 a otro ritmo se manda al momento dónde se está, aunque se esté quieto.

A 10 s y esprintando, dos personas se acercan unos 140 m entre mensajes: con 300 m da tiempo a pasar a 2 s antes de los 150 m a los que se ve un muñeco.

## 5. El servidor

- El `ver` que ya se manda al cambiar de cuadro dice dónde está cada cual: con eso basta para saber si hay alguien en los cuadros vecinos.
- Al llegar una `ruta`: la valida, guarda la última muestra en la ficha del socket (`serializeAttachment`, sin gastar filas), la reparte al momento a los vecinos y recalcula los ritmos. **Sin temporizadores**, para que el objeto pueda dormir, y todo se puede rehacer desde las fichas al despertar. No escribe nada en la base.
- Cada conexión tiene un número al azar, `quien`, distinto en cada conexión y sin relación con el autor.
- Quien llega recibe la última posición conocida de sus vecinos. De quien se va o se aleja llega un `sefue`.
- Con 50 personas ya dentro, la siguiente ni se ve ni ve muñecos; sus marcas funcionan.
- La cuenta diaria incluye todos los mensajes entrantes y se guarda por tandas. Al 50 %, ritmo 4; **al 80 %, ritmo 0 para todos y se retiran los muñecos**.

## 6. Reproducir y dibujar

- Cada muñeco va `ritmo + 0,3 s` por detrás. El reloj del otro se ajusta con la llegada más rápida vista, para que un mensaje lento no lo frene.
- Si falta el siguiente tramo, se queda quieto donde acabó: no se adivina. Si un recorrido no empieza donde acabó el anterior (a más de 1 m), o pide ir a más de 15 m/s, no se camina: aparece en su sitio (mío).
- Los 12 más cercanos a 150 m o menos, con la malla compartida de los transeúntes y el `Animador` del jugador.
- La prenda de arriba, de uno de los colores del spray según `quien`, y con mochila (mío). Sin nombre.
- No entran en los choques, ni en la patrulla, el tráfico o los transeúntes.
- En el minimapa no salen (mío: se puede añadir después sin gastar más).
- Con servidor, el mapa ampliado no para el tiempo (pedido por Ken el 28-12).

**Marcas ajenas:** se guardan al llegar, pero se enseñan con el mismo retraso, solo con los muñecos encendidos. Se retrasa el dibujo y no la recepción: `avanzar` descarta las `n` menores, y una marca propia confirmada antes haría perder la ajena.

**Pestaña única (mío):** con servidor, solo una pestaña juega (`navigator.locks`). La otra se pausa y dice «Estás jugando en otra pestaña», con un botón «Jugar aquí». Sin `navigator.locks`, no se limita.

## 7. Se da por bueno cuando

1. Dos ventanas se ven andar, correr, saltar, pintar e ir en bici, sin saltos visibles.
2. Una persona sola manda 0 rutas; dos juntas moviéndose, 1.800 por hora cada una como mucho.
3. 50 clientes simulados en local durante 10 minutos, sin errores.
4. Con 12 muñecos alrededor no baja de 30 fps en el móvil de Ken.
5. Al 80 % simulado desaparecen los muñecos y se sigue pudiendo pintar.
6. Sin servidor configurado, nada cambia.

## 8. Lo que queda para quien lo construya

Formato exacto de la muestra, estructura de módulos y cómo se simulan los clientes. `VERSION` del protocolo sube a 2: antes, quien tenga una versión distinta debe leer «Recarga la página» y no «Clave incorrecta» (lo hace la sesión de online).

No incluye push, unir a `main`, publicar la web ni desplegar en Cloudflare: cada cosa necesita el visto bueno de Ken.
