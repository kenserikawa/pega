# Persecuciones a la vista de todos (fase 4 del online)

Fecha: 29-12-2026. Rama `policia-online`, que sale de `main` (72f9587, con los jugadores en directo dentro). Amplía `2026-12-29-jugadores-design.md` y cambia dos de sus límites: ya no se acepta «ver a alguien huir de una policía que solo ve esa persona», y la policía deja de estar fuera de lo compartido.

**Aprobado por Ken el 29-12-2026 en la conversación:** compartir la persecución y no toda la policía; ver y ayudar; que la lata valga según lo que ve quien la tira; acortar el retraso en las persecuciones; que un policía se separe para ir a por quien pinta delante, uno para cada uno; hacerlo en dos pasos. «Mío» marca lo que he decidido yo (Claude) y Ken puede corregir.

## 1. Qué se quiere

Que cuando persiguen a alguien los demás lo sepan y puedan meterse. Dos maneras de ayudar:

- **Lata:** sin riesgo. Deja aturdido a un policía 10 s, como las de siempre.
- **Cebo:** con riesgo. Te pones a pintar a la vista de la policía, y uno de los dos deja al otro y va a por ti.

**Fuera:** policía que patrulle para todos, tráfico y transeúntes compartidos, vigilantes de los recintos, rescatar a quien ya está en el suelo, refuerzos (más de dos policías por aviso), grupos y puntuación por ayudar.

**Se acepta:** que la policía ajena atraviese coches y gente de uno; que un policía dé un salto corto al cambiar de manos; que un navegador trucado pueda mentir (como ya puede con su recorrido).

**Sería un fracaso:** que jugar solo cambie en algo; que te detenga un policía que en tu pantalla está lejos; que las persecuciones se coman el cupo de las pintadas; que ayudar sea tan fácil que la policía deje de dar miedo.

## 2. Formas de construirlo

**Dónde vive la policía**

- **En el servidor, una para todos.** Todos verían lo mismo, pero habría que simularla sin parar en un servidor hecho para dormir entre mensajes, y con el retraso te cogería un policía que aún ves lejos. Descartada.
- **En el navegador del perseguido, que la enseña a los demás. Elegida.** Quien huye tiene su policía al instante, como ahora, y los policías viajan dentro del recorrido que ya manda.

**Cómo se decide una lata**

- **A. Vale lo que ve quien la tira. Elegida por Ken.** Nunca se falla injustamente. En su pantalla, el policía sigue unos metros tambaleándose antes de pararse.
- **B. Vale lo que pasa en el navegador del perseguido.** Cuadra allí, pero quien ayuda ve que acierta y le dicen que no.
- **C. El policía alcanzado se vuelve contra quien tira.** Como castigo por ayudar no se hace, pero el cambio de manos que necesitaba sí: es lo que usa el cebo.

## 3. Quién manda sobre cada policía

**Cada policía es del navegador de aquel a quien persigue.** Solo ese lo mueve y solo ese decide si te coge. Los demás lo dibujan.

- Cada policía lleva un número al azar, `poli` (32 bits), desde que se baja del coche hasta que desaparece. **No cambia al cambiar de dueño:** así una tercera persona ve al mismo policía seguir corriendo.
- Nadie es detenido nunca por un policía ajeno. Para que te persiga tiene que haber pasado antes a ser tuyo.

## 4. Paso 1: ver la persecución y tirar latas

### 4.1 Qué se manda

El mensaje `ruta` lleva dos campos más, que pueden faltar:

- `policia`: el coche o las motos y los policías, con sus muestras cada 100 ms resumidas igual que las del jugador. De cada policía: `poli`, posición, altura, rumbo y qué hace (corre, porra en alto, golpea, aturdido, en el suelo, trepa, en moto). También van la fase (aviso, persecución, detenido o vuelta) y si es secreta.
- `cada`: cada cuántos segundos manda quien lo envía, para que cada cual sepa con cuánto retraso enseñarlo.

Se manda desde que sale el coche (el aviso) hasta que se va, también mientras los policías vuelven. **Con policía en la calle se manda aunque el jugador esté quieto:** detenido en el suelo, por ejemplo. Si no hay nadie cerca (`ritmo` 0), no se manda nada, como ahora.

El formato exacto queda para quien lo construya, con un tope de tamaño que comprueben los dos lados. Si `policia` no se entiende, se descarta solo ese campo y el recorrido vale.

### 4.2 El ritmo

| Cuándo | Cada |
|---|---|
| Viene tu patrulla, te persigue o te tiene en el suelo, y hay alguien a 50 m o menos | **0,5 s** |
| Lo mismo, con medio cupo del día gastado | 2 s |
| Lo demás | como hasta ahora: 2, 4, 10 o nada |

- Se entra a 50 m y se sale a 70, para que no esté cambiando (mío).
- Solo el perseguido va a 0,5 s. Lo decide el servidor por la fase que trae su `ruta`. Empieza ya en el aviso; el retraso baja poco a poco, de 2,3 a 0,8 s en unos 6 s, así que al bajar del coche casi ha acabado, y acaba al terminar la persecución: la vuelta al coche va al ritmo normal (mío).
- Con 0,5 s el retraso es de unos 0,8 s: un policía a 7,2 m/s va unos 6 m por delante de donde se ve, en vez de unos 16.
- **El retraso pasa a ser de cada jugador ajeno**, no uno para todos. Los policías llevan el de su dueño. Cambia poco a poco, como hoy, salvo con quien está quieto: a ese se le cambia de golpe, porque no se nota (mío).
- Al volver a un ritmo lento, quien huía sigue unos 6 s mandando cada 0,5 s pero ya anuncia el lento: da tiempo a alargar el retraso y no se ve a nadie pararse (mío).
- **Gasto:** 120 mensajes por minuto en vez de 30. Una persecución de un minuto, con el aviso, la detención y la cola de 6 s, son unos 150. Cien al día en compañía, unos 15.000 de 100.000. Al 80 % del cupo se apagan los muñecos y con ellos la policía ajena.
- No choca con el tope de 60 mensajes cada 10 s por conexión: serían unos 20.

### 4.3 Qué se ve

- Los policías, el coche y las motos ajenos, con los mismos modelos que los propios, a 150 m o menos: como mucho 6 policías y 3 vehículos de coche o pareja de motos, los más cercanos (mío).
- El secreta ajeno se ve como un transeúnte cualquiera que corre detrás de alguien, sin uniforme. Como ya se ha descubierto al echar a correr, cuenta para el aviso y se le pueden tirar latas (mío).
- No chocan con nada ni los nota el tráfico o la gente de uno. No salen en el minimapa (mío: se puede añadir sin gastar más).
- **Aviso**, una vez por persecución, al tener a un policía ajeno a 60 m o menos y a la vista: «¡Persiguen a alguien! Tírale una lata a la policía» (mío). En el paso 2 se añade «o píntales delante».
- Si el perseguido se desconecta o se aleja, sus policías desaparecen con él, con un fundido.

### 4.4 La lata

- El botón y la tecla Q salen también con un policía ajeno a tiro: 14 m, a la vista y persiguiendo a alguien. Apunta sola, por este orden: los policías que te persiguen a ti, los ajenos y la gente.
- Al lanzar se manda `lata` con el perseguido y el `poli`. Cuesta un mensaje. El servidor la pasa solo a ese jugador, y solo si quien la manda lo está viendo; no guarda nada.
- **En la pantalla de quien ayuda:** la lata vuela, acierta y sale «¡Le has dado!». El policía se tambalea sin dejar su camino hasta que su recorrido lo enseña parado. Si 1 s después de cuando tocaba no lo está (otro le había dado antes), se le pasa.
- **En la pantalla de quien huye:** la lata sale del muñeco de quien ayuda, llega al policía, lo aturde los 10 s de siempre y sale «¡Te han echado una mano!». Si ese policía ya estaba aturdido, no está o ya no te persigue, no hace nada, y la lata no se dibuja.
- Quien huye descarta una lata si el muñeco de quien la tira está a más de 40 m del policía (mío): los 14 m más lo que se han podido mover los dos.
- Los demás no ven la lata, solo el efecto (mío).

**Las latas se gastan de verdad.** Hoy, en calma, se vuelve a tener las 3 al momento. Quien ayuda está en calma, así que tendría latas infinitas y pararía a los dos policías sin fin. Cambio (mío): tras tirarle una a un policía ajeno, no se rellenan hasta que pasen 5 s sin ninguna persecución ajena a 150 m o menos, se vea o la tape un edificio. Las que se cogen por la calle cuentan como siempre.

## 5. Paso 2: el cebo

### 5.1 Cuándo se separa un policía

Lo mira el navegador de quien pinta, con lo que se ve en su pantalla. Tiene que cumplirse todo:

- estás pintando (lo mismo que hoy cuenta para que venga la patrulla);
- estás en calma: ni te persigue nadie, ni viene tu patrulla, ni se está yendo;
- un policía ajeno que persigue a alguien te tiene a 35 m o menos sin un edificio en medio, en cualquier dirección, como ya ven los tuyos;
- ese policía va a pie, sin moto aparcada, y no está aturdido, en el suelo ni trepando. Los motoristas y el secreta no se separan (mío);
- a su dueño le quedan dos policías;
- a su dueño ya se le ve con 1 s de retraso o menos: manda cada 0,5 s y el retraso ha acabado de bajar. Con medio cupo gastado no se separan (mío): el salto sería de 16 m.

Si valen los dos, va el más cercano.

### 5.2 El cambio de manos

```
quien pinta (B)          servidor          quien huye (A)
   |---- coger(A, poli) ---->|---- coger(B, poli) --->|
   |                         |                        | ¿sigue la persecución y me quedan dos?
   |<--- dado(poli, sí) -----|<--- dado(B, poli, sí) -| y deja de moverlo
   | empieza su persecución
```

- Decide A, que es quien lo tiene. Si dos lo piden a la vez, se lo lleva el primero que llega y al otro se le dice que no.
- A dice que no si ya está detenido, si le queda uno o si ese policía ya no va a pie y en condiciones: aturdido, en el suelo o trepando. Así nadie se despierta de un latazo por cambiar de manos. B no nota el no: sigue pintando y no vuelve a pedirlo hasta pasados 2 s.
- Mientras B espera, ni sale su patrulla ni le persigue un secreta: así, cuando llegue el sí, está libre para recibirlo. Espera 5 s como mucho; lo normal es una décima.
- Si llega el sí y B ya no puede ser perseguido (atropellado, detenido por un vigilante o en la vista aérea), el policía es suyo igualmente, pero lo deja al momento y se va como en §5.3. Si llega pasados los 5 s, el policía desaparece con un fundido: es el único caso en que se pierde.
- **B** empieza una persecución de un solo policía, desde donde lo ve en ese momento: como la del secreta, con su medio segundo largo para arrancar (0,8 s), pero de uniforme. Sale «¡Te han visto pintar!» y se deja de pintar como hoy cuando te persiguen. No hay cuenta atrás.
- **B manda su recorrido al momento**, sin esperar a su ritmo ni al servidor, con el policía dentro y ya a 0,5 s. Como estaba quieto pintando, los demás le acortan el retraso de golpe a 0,8 s.
- **A** deja de tenerlo al momento: ya no lo puede coger. Mientras no toca enseñar el recorrido de B, alrededor de 1 s, su navegador lo dibuja dándose la vuelta y, a los mismos 0,8 s que tarda en arrancar en la de B, corriendo hacia él, y luego lo lleva en medio segundo a donde diga B. Sale «Uno se va a por otro».
- Los demás ven al mismo `poli` pasar de un recorrido a otro, con el mismo ajuste de medio segundo.
- Son dos mensajes por cambio.
- **A quien solo le queda un policía no se lo quitan.** Así ninguno rebota entre dos personas.

### 5.3 Después

- Son dos persecuciones normales y separadas: cada uno puede escapar, ser detenido, morir o recibir latas de los demás.
- Con un solo policía te detienen igual, y se te queda vigilado ese sitio, como siempre.
- Al acabar la de B, su policía vuelve andando al coche de A si sigue ahí a 150 m de camino o menos, y se sube. Si no, o si el coche se va antes, se aleja andando y se quita cuando B no lo ve, o a los 30 s (mío). El coche no lo espera.
- Mientras se va, a B no le viene otra patrulla. Después empieza de nuevo la cuenta normal.
- Si B se desconecta, su policía desaparece y no vuelve con A.

## 6. El servidor

- `ruta` se reparte con sus campos nuevos. La ficha de cada conexión guarda además si huye, para calcular los ritmos al despertar.
- `lata`, `coger` y `dado` se pasan solo a su destinatario, y solo si está entre los que ve quien lo manda. Ni temporizadores ni escrituras en la base. Todos cuentan para el cupo.
- El cebo no cambia `VERSION` (la subieron a 2 los tamaños de las pegatinas): quien no conoce los mensajes o los campos nuevos los ignora, y a quien no manda `policia` nunca se le pone a 0,5 s. Primero se despliega el servidor y después la web.

## 7. Se da por bueno cuando

**Paso 1**
1. Con dos ventanas, desde una se ve la persecución de la otra entera: coche, bajada, carrera, detención y vuelta, sin saltos visibles.
2. Una lata desde una ventana para al policía en la otra, y en la primera acaba parado en el mismo sitio.
3. Quien ayuda se queda sin latas a la tercera, mientras dura la persecución.
4. El perseguido manda como mucho 120 recorridos por minuto con alguien cerca y 0 si está solo.
5. Con 12 muñecos y 6 policías ajenos no baja de 30 fps en el móvil de Ken.

**Paso 2**
6. Pintando delante, un policía empieza a ir a por quien pinta en menos de 1 s desde que lo ve, sin contar los 0,8 s que tarda en arrancar, y en la pantalla de quien huye el salto no pasa de unos 6 m.
7. Dos personas que lo piden a la vez: solo una se lo lleva, y nunca hay dos copias, ni se pierde si el sí llega a tiempo.
8. A quien le queda uno no se lo quitan.
9. Si cualquiera de los dos se desconecta a mitad del cambio, nadie se queda con un policía parado.

**Siempre**
10. Sin servidor, o solo, nada cambia: pasan las pruebas de ahora.

## 8. Lo que queda para quien lo construya

El formato de las muestras de la policía y sus topes, la estructura de módulos, cómo se ajustan los cuerpos al cambiar de manos, y ampliar `servidor/herramientas/` para simular persecuciones. Las distancias, los tiempos y los textos van en `ajustes.ts` cuando sean de juego, para poder afinarlos jugando.

Cada paso se prueba y se enseña a Ken por separado; el 2 no empieza hasta que juegue el 1. No incluye push, unir a `main`, publicar la web ni desplegar en Cloudflare: cada cosa necesita el visto bueno de Ken.
