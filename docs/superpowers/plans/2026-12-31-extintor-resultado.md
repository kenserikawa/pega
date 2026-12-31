# Extintor de pintura: resultado

Rama `extintor`, 31-12-2026, desde `vertical` en `84d8df0`, y ya con `vertical` `789c39d` unida dentro (helicóptero, calor, cuaderno en 3D, calabozo y cámara). En local: sin push, sin desplegar y sin dependencias nuevas. El encargo y tus decisiones están en `docs/superpowers/specs/2026-12-31-extintor-design.md`; las reglas, en el README, y los valores, en `extintor` de `ajustes.ts`.

## Qué se ha hecho

- **Lo que hay por la calle.** Válvulas delante de los garajes con vado y en la entrada de los recintos (32), extintores vacíos en las calles más estrechas (12) y botes de pintura por la acera. Se cogen al pasar por encima si caben en los seis espacios de la mochila.
- **Llevarlo.** El extintor va colgado y pesa: sin sprint, sin bici ni patinete y al 85 % del paso. R le pone la válvula (2,5 s) o le echa un bote (4 s), de pie y quieto; G lo deja en el suelo. Si te cogen, se queda allí y pierdes válvulas y botes.
- **Montarlo y cargarlo se ve.** El muñeco se pone de perfil a la cámara: con una rodilla en tierra enrosca la válvula y da un apretón, o de pie levanta el bote y lo vuelca en la boca, y se ve caer la pintura, del color elegido. En el móvil de pie lo hace hacia la izquierda, lejos de los botones, y también si a la derecha hay una pared. Al cancelar, el extintor vuelve a la cadera en el acto y el muñeco se levanta en 0,2 s, aunque ya eche a andar. También lo cancelan tirar una lata y abrir el cuaderno por cualquier página (dibujar, obra o ajustes); la pausa sola no, lo deja parado. La barra de progreso sube por encima de su cabeza y, en el móvil de pie, también el contador de la mochila. Con «reducir movimiento» es una postura fija, con el chorro quieto, y al cancelar se corta de golpe. Los demás jugadores no lo ven.
- **Pintar desde la acera.** Con F, piezas de hasta 6 × 6 m con el chorro a 8 m de alto como mucho. Se pinta desde donde estás, a 8 m de la pared o menos. Si detrás de ti hay 3 m libres y la calle no es estrecha (5,5 m libres hasta la pared), la cámara se abre y se te ve pintando con el tubo en la mano y la pieza entera, o casi; si no, se pinta por tus ojos, con una mano y el tubo. El chorro no se ve en el aire, y no se pinta al otro lado de una reja ni de una esquina. Arreglado también al seguir una pieza ya pintada: solo se retoma si desde donde estás se ve entera a lo ancho; antes, la esquina de un edificio podía tapar parte de ella. Los quioscos y demás muebles de la calle no cuentan para esto, ni antes ni ahora: solo tapan los edificios y las rejas. El extintor gasta lo que mide el trazo: 40 m por bote, y caben dos.
- **El chorro.** Una boquilla de 24 cm, con el doble de motas, borde salpicado y chorretones. Lo de la lata sale igual que antes: lo comprueba una prueba con los datos sacados antes de tocar nada (`spray-antes.json`).
- **La pieza alta.** Sale a la altura a la que se apunta, cabe bajo el alero y busca el hueco libre entre lo pintado con la lata. La resolución de su dibujo tiene un tope de 1,6 millones de píxeles.
- **Lo que cuenta.** Con 20 m de chorro, la pared está terminada al salir: una pieza para la racha, la obra y el marcador, y un nivel más de calor.
- **La cámara no se centra sola** con el extintor a cuestas, tampoco al montarlo o cargarlo: la altura de la pieza sale de adónde miras. Sin él, a los 2 s, como siempre.
- **El servidor** acepta las piezas altas, y el protocolo del online pasa de 7 a 8.

## Pintar pegado a la pared

En una calle estrecha da igual lo cerca que estés: la vista por tus ojos retrocede lo que deja el hueco de detrás, hasta 4 m de la pared, y se ve lo mismo desde el medio que pegado a ella. A ti no se te ve.

| Calle y distancia a la pared | La vista queda a | Alto que se pinta sin mover la vista | Mirando arriba del todo |
|---|---|---|---|
| 4 m, a 0,5, a 1 y a 2 m | 3,7 m | 1,9 m | 50° |
| 3 m, a 0,6 m | 2,7 m | 1,4 m | 60° |

Antes, en la de 4 m a 1 m de la pared eran 0,5 m y 78°, y en la de 3 m, 0,3 m y 83°. La pieza sigue siendo de hasta 6 m: el resto se alcanza moviendo la vista. En una calle ancha, pegado a la pared, la cámara se abre como siempre. Donde de verdad no hay hueco, un rincón o entre un coche y la pared, se ve menos: en una muestra de todo el mapa, menos de 1,2 m de alto en 148 de 9.810 sitios.

## Tus ocho decisiones

1. La rama sale de `vertical` en local, y se vuelve a unir cuando `vertical` cierre.
2. El extintor no entra en la mochila: va colgado.
3. La cámara: primero fue al pie de la pared; tras jugarlo pediste pintar desde lejos, en tercera persona abierta o en primera según el hueco de detrás y el ancho de la calle. Es lo que hay ahora.
4. Alcance de 8 m y pieza de hasta 6 m de alto.
5. Un bote son 40 m y caben dos.
6. Llevarlo quita la bici, el patinete y el sprint, y se anda al 85 %.
7. Válvulas en garajes y recintos y botes en la acera, sin inventar una gasolinera.
8. Una pieza alta cuenta como una pieza para la racha y la obra.

## Decidido sin preguntarte

Para que lo juzgues. Casi todo se cambia tocando un valor o una condición.

**Lo que llevas**

- Lo del extintor no se guarda: al recargar la página se empieza sin él, sin válvulas y sin botes. Lo pintado sí se guarda.
- Las válvulas y los botes ocupan espacio en la mochila, pero no se ven dentro: solo en los seis huecos de la pantalla. La física de las latas no se ha tocado.
- Uno de la calle solo se coge si no tienes ninguno, o si el tuyo está en el suelo y sin válvula. Así no se pierde el montado; a cambio, tras una detención hay que volver a por él. Solo si te cogen donde no hay acera a 40 m se pierde, **sin que ningún aviso lo diga**, y entonces se puede coger otro.
- R y G solo se ofrecen cuando hacen algo. Agachado no se monta ni se carga.
- Con el cuaderno abierto, el extintor a cuestas no se ve: sentado se hundía en la acera y pasaba por delante de la cámara. Vuelve al levantarse.
- El extintor es del mismo rojo que el metro y la policía (`ROJO`), en el suelo y a cuestas, y mide igual en los dos sitios: un 25 % más que antes (62 cm; `tamanoExtintor`). Lo pediste al jugarlo: el amarillo del suelo se confundía y al cogerlo parecía otro. Lo que dice que se coge es un aro amarillo con borde oscuro, en el suelo. Al montarlo o cargarlo encoge a sus 50 cm de siempre mientras el muñeco se coloca.
- La válvula se dibuja al doble de su tamaño: a 8 cm eran unos píxeles.
- Los extintores salen todos en calles de 4 m de ancho: 3 junto a un portal y 9 en la acera.

**Pintar**

- Entre 1,9 y 2,4 m de alto no hay pieza válida: hasta 1,9 es de lata y desde 2,4, de extintor.
- La zona alta nunca tapa una pieza de lata. Y con la lata, a mano alzada, no se sigue ni se pisa una pieza alta.
- La vista también va a los lados: en un móvil en vertical los 6 m no caben de ancho.
- Un trazo se parte cada 3 m. Las comprobaciones, también las del servidor, no aceptan uno de chorro de más de 4,5 m.
- Todo trazo gasta como poco 24 cm, para que un toque no pinte gratis. Si queda menos de eso, el extintor se da por vacío.
- Al salir con Esc a medio trazo, el del extintor se guarda, porque la pintura ya se ha gastado. El de la lata se descarta, como siempre.

**Lo que cuenta**

- La pared se da por terminada a los 20 m de chorro. Entonces suma en la racha, en la obra y en el marcador del online.
- Sube el calor un nivel y nunca lo enfría, al contrario que un boceto terminado.
- Los testigos te ven desde 21 m mientras pintas con él, en vez de 14.

## Medidas

**Todos los fps, la tarjeta, la CPU y la memoria son de antes de unir `vertical`**; después solo se ha vuelto a medir el peso.

Ordenador con gráfica Intel, Chrome sin ventana, el 31-12 de 6:52 a 8:15, y de 8:51 a 9:01 las 16 pasadas con la página recién abierta. «Antes» es el commit `d3b9efc`, sin código del extintor, servido desde una copia aparte y medido en la misma sesión, alternando. Había otras sesiones trabajando en la misma máquina: los fps de una misma versión van de 14 a 60 según quién más usara la tarjeta. Todas las pasadas, con su carga, están en `capturas-extintor/despues-fps.json` y `despues-memoria.json`.

**Fps del juego de siempre, antes y después** (1920 × 1080, 11 pasadas de cada):

| | Antes: de menos a más (mediana) | Después: de menos a más (mediana) |
|---|---|---|
| Pintar con la lata | 14,1 a 60,0 (34,5) | 15,1 a 57,1 (25,1) |
| Andar | 13,1 a 59,7 (33,1) | 9,1 a 58,4 (29,5) |

Con ese ruido no se puede afirmar nada, ni que sea igual ni que sea peor. Por eso se midió además, en pasadas cortas y alternadas, lo que la tarjeta trabaja por fotograma, que baila menos:

| | Antes | Después |
|---|---|---|
| Pintar con la lata, 1280 × 800, máquina libre (3 pasadas de cada) | 60,0 fps · 10,5 ms de tarjeta | 60,0 fps · 10,2 ms |
| Andar, 1920 × 1080 (4 pasadas de cada, 3 con la máquina ocupada) | 22,7 ms de tarjeta | 23,0 ms |
| Andar, la única pasada con la máquina libre | 60 fps · 11,7 ms | 60 fps · 11,8 ms |

Aquí no se ve que el juego de siempre vaya peor.

**Pintar con el extintor una zona de 6 × 6 m, frente a la lata en el mismo sitio** (San Bernardo):

| | Lata | Extintor |
|---|---|---|
| Máquina libre, 1280 × 800 (6 pasadas de cada, alternadas) | 60,0 fps | 59,8 fps |
| Tarjeta por fotograma (otras 3 pasadas) | 10,2 ms | 10,7 ms (+5 %) |
| CPU del proceso de gráficos por fotograma (las mismas) | 5,0 ms | 5,6 ms (+13 %) |

**A 1920 × 1080, el extintor sale más lento**: menos fps en 15 de 16 parejas de pasadas, las más de las veces entre un 6 y un 16 % menos. Cuesta algo más por fotograma, y se nota cuando la tarjeta ya no llega. En un móvil flojo podría pasar lo mismo. En el móvil emulado las tres parejas salieron contradictorias y no valen.

Se probó a bajarlo de dos maneras, en copias aparte: la mitad de píxeles por pieza y la mitad de motas. Las dos ahorran alrededor de un 1 % de tarjeta, dentro del ruido. La CPU de gráficos sí baja algo, un 3 % con menos píxeles y un 5 % con menos motas (de 5,63 a 5,45 y 5,35 ms por fotograma, media de 3 pasadas). Es poco, y no se ha cambiado nada.

Al programarlo hubo una pasada rara, 10 fps con el extintor frente a 35 con la lata. Ha vuelto a salir algo parecido dos veces (11 y 5 fps), las dos con la máquina de repente muy cargada. En la de 5, la tarjeta estaba a su frecuencia mínima y una cuenta fija de CPU, que no depende del juego, tardaba entre cuatro y seis veces más. Y una vez salió con poca carga: 23 fps con el extintor (carga 1,5) frente a 58,9 con la lata (carga 1,39), pintando nada más cargar la página. Eso no está explicado; puede ser un coste de arranque del extintor.

Se ha intentado reproducir, cuatro veces cada caso, alternando y con la página recién abierta en un navegador nuevo cada vez (1280 × 800). Fps y, entre paréntesis, la carga al empezar:

| | Extintor | Lata |
|---|---|---|
| Pintando nada más cargar | 60,1 (1,1) · 60,0 (0,9) · 60,0 (0,9) · 60,0 (0,8) | 60,0 (1,0) · 60,0 (0,8) · 60,0 (0,8) · 60,0 (0,5) |
| Pasados 20 s | 59,1 (1,4) · 60,0 (0,8) · 60,0 (1,2) · 59,9 (0,7) | 60,0 (0,9) · 60,0 (0,8) · 60,0 (0,9) · 60,0 (0,7) |

**No ha vuelto a salir**, pero tampoco sirve para descartarlo: son pocas pasadas y todas con la máquina tranquila.

**Memoria**, 300 s jugando sin el extintor, dos pasadas de cada:

| Al acabar | Antes | Después |
|---|---|---|
| Montón | 121,3 y 121,8 MB | 120,9 y 122,5 MB |
| Geometrías | 285 y 289 | 291 y 295 |
| Texturas | 28 y 28 | 29 y 29 |

El montón no crece. Hay seis geometrías y una textura más.

**Peso** de `estrato-VistaCalle.js` con gzip, ya unida: 329.062 (`vertical` sola) → 339.415 bytes (+10.353, un 3,1 % más). Con las animaciones de montar y cargar, el chorro y la salida al cancelar, 342.186 (unos 2.800 más). Con la cámara de lejos y el tubo, 345.706 (unos 3.500 más), y con su revisión, 346.220. Todas, con `gzip -c assets/estrato-VistaCalle.js | wc -c`. Antes de unir era 312.705 → 323.122.

## Pruebas

Con la cámara de lejos, el extintor rojo y su revisión: web, 2.272 de 2.272; servidor, 151 de 151. En Chrome sin ventana, en el ordenador y en el móvil emulado y sin errores en la consola, se pintó en los dos modos, se siguió la misma pieza tras recargar y se pintó con la lata. No se ha jugado con la patrulla deteniéndote en estos dos modos: eso lo miran las pruebas automáticas.

Con las animaciones de montar y cargar, sus remates y la ronda de revisión: web, 2.253 de 2.255 en la tanda entera; servidor, 151 de 151. Al unir `vertical` eran 2.226 y 151. Las dos que fallaron son las de tiempos que fallan a ratos con la máquina cargada («la hoja más cargada se compara en menos de 50 ms» y «se monta en tareas cortas»): repetidas solas, pasaron las tres veces.

En Chrome sin ventana, durante el desarrollo, se jugó: coger las cosas andando, montar, cargar, cancelar y dejar el extintor, pintar en una calle de 4 m y en San Bernardo, que se acabe la pintura, recargar la página y seguir la misma pieza, y que la pared cuente una sola vez.

Después de unir se jugó otra vez, en el ordenador y sin ningún error en la consola: coger un extintor andando, montarlo y cargarlo mirando arriba, esperar 5 s quieto (la mirada no baja) y pintar la pieza alta; la pausa y el cuaderno con él a cuestas; dejarlo con G y ver que entonces sí se centra; pintar con la lata; y que la patrulla te detenga de verdad pintando, con él a cuestas y tras ponerse a cargarlo, hasta el calabozo. En el móvil emulado, solo la mirada y el cuaderno. La válvula y el bote se dieron desde un guion.

## Capturas

Son de antes de unir `vertical`, menos las `animacion-montar` y `animacion-recargar`, las del extintor rojo y las de la cámara de lejos, que son de después. En `capturas-extintor/`, a 1280 × 800 y a 390 × 844 (el móvil, emulado en Chrome): la válvula en un garaje, el extintor en un portal, el bote en la acera, el montaje, el aviso con la bici al lado, el chorro a 6 m desde la calzada, la pieza alta antes y después de recargar la página, y los fps con `?medir=1` (los 18 que salen en la de escritorio son con la máquina ocupada). Aparte, `union-entre-trozos-ampliada.png`, la unión entre dos trozos a dos aumentos y medio.

El extintor, la carga y el sitio se pusieron desde un guion, y en las del chorro, las de la pieza alta y la de los fps en el móvil se paró además a la patrulla, que llegaba antes de acabar.

- **`chorro-a-6-m-desde-la-calzada`** y `de-lejos-antes-de-pintar`: a 6 m de la pared en San Bernardo, ya con la cámara de lejos. **`por-los-ojos`**, con `-arriba` y `-abajo`: en una calle de 4 m, a 2 m de la pared. `por-los-ojos-a-1-m-arriba` y `por-los-ojos-pegado-a-la-pared` (a 0,5 m): en la misma calle. `pintar-se-ofrece-a-6-m`, antes de pulsar F, y `con-la-lata-como-siempre`, que la lata no ha cambiado.
- **`pieza-alta-al-recargar`** enseña el extintor con 80 m porque el guion se lo vuelve a dar después de recargar. En el juego, al recargar se empieza sin él: lo que se conserva es la pieza, idéntica antes y después.

## Lo que no ha salido del todo bien

- **La unión cada 3 m se ve**, atenuada: un disco algo más denso donde acaba un trozo y empieza el siguiente. Quitarla del todo pide que el trazo guarde que sigue a otro, y eso cambia el protocolo. Los chorretones tampoco siguen de un trozo a otro. En el online, si otro pinta en medio, la unión se ve sin atenuar.
- **El chorro se lee como un spray gordo**, más que como un extintor. Si le falta carácter lo tienes que decir tú.
- **En un móvil en vertical**, el extintor a cuestas tapa parte del centro de abajo de la pantalla.
- Al arrancar, buscar dónde van los extintores para el juego una vez. Al programarlo se midieron entre 84 y 229 ms en este ordenador; en un móvil será más.
- Los chorretones no se mueven: salen ya puestos y crecen con el trazo, como los de la lata.

## Sin probar

- Un móvil de verdad, y pintar con el móvil apaisado.
- «Reducir movimiento» mientras se pinta con el extintor (el montaje sí se vio).
- El online con una cuenta: el marcador, las crews y que otro jugador vea la pieza.
- Llevarlo al metro.
- Colgarse de la fachada llevándolo: está bloqueado, pero solo lo comprueban las pruebas automáticas.
- El helicóptero llevando el extintor.
- Que las cosas vuelvan a los 3 minutos: solo por las pruebas automáticas.

## Conviene saber

- Los demás jugadores no ven el extintor: ven la pieza y a ti, sin él.
- Para las crews, una pieza de lata que quede dentro del alto y el ancho de una alta se da por coincidente con ella (`coinciden`).
- En el online, la misma pared puede contar para dos jugadores.
- Si se recarga la página pasados los 20 m y sin salir de pintar, esa pared se queda sin contar, y sin subir el calor.
- Quien escriba a mano la altura de una pieza en su navegador no se persigue: se comprueba que quepa en los topes, no que llegaras hasta allí.

## Pendiente de que lo decidas

- **Un boceto sí puede pintarse encima de una pieza alta**; a mano alzada, con la lata, no se puede.
- **En el online, un toque de chorro reserva hasta 6 × 6 m de pared** frente a la mano alzada de los demás. Y hoy, si otros han pintado ya 19,9 m en esa pieza, un toque tuyo la termina y te la llevas. Antes de abrir el online habría que contar solo los metros de cada uno.

## Para publicar

`vertical` (`789c39d`) **ya está unida** en `extintor`, en local, en el commit «Une vertical (helicóptero, calor, cuaderno 3D, calabozo, cámara) en extintor». Con ella viene todo `main` hasta `87f3989`. Queda:

1. Que lo pruebes, también en un móvil.
2. Quitar `?pintar=1` y `?calor=N`, que son de `vertical`: los pasos exactos están en su nota (`2026-12-30-vertical-resultado.md`, «Antes de publicar»).
3. Publicar **el worker y la web el mismo día**: el protocolo queda en 8, y con versiones distintas no se entra al online. Solo cuando lo digas.

**Cómo quedó cada riesgo de la unión:**

- **La cámara que se centra sola:** con el extintor a cuestas no lo hace, ni montándolo o cargándolo. Al dejarlo en el suelo, vuelve a hacerlo.
- **El calor:** sin cambios. Cada pared terminada sube un nivel, y con el 4 viene el helicóptero.
- **El calabozo:** a la tercera detención se va al expediente y al menú, sin nada a medias. El extintor se queda en la acera donde te cogieron; si se recarga la página, desaparece.
- **El cuaderno en primera persona:** el extintor cruzaba la cámara; ahora no se ve mientras está abierto.
- **Los dos rojos:** queda uno.
- **El protocolo:** 8, leído del mismo sitio por la web y el servidor. Lo que `vertical` cambió en los mensajes sigue pasando sus pruebas.
- **«Reducir movimiento»** se pregunta ya en un solo sitio (`movimiento.ts`): el interruptor del cuaderno vale también para el montaje y el chorro.

`?extintor=1`, que daba el extintor montado y lleno para las pruebas, ya no está.

## Menores aparcados

Son notas para quien programe; son detalles pequeños. Vistos al revisar el código y sin tocar:

- `zonas.ts`: `zonaParaPintar` y `zonaParaExtintor` repiten la preparación. Si una pieza alta pisa el hueco elegido, ese ancho se descarta sin probar otro hueco libre entre latas.
- `piezas.ts` y `proyeccion.ts`: los píxeles por milímetro tienen un valor por defecto en `pintarTrazo`, `trozoDe` y `proyeccion`, que convendría hacer obligatorio si los usa alguien más. Los bordes y radios de los fallos de un boceto van en píxeles, así que en una pieza de 6 × 6 m saldrían 2,4 veces más grandes; no afecta, porque las altas no llevan boceto. El corte del reparto en piezas pequeñas no tiene prueba.
- `spray.ts`: puede haber manchas en las esquinas cerradas; el rumbo de la vuelta inicial, si los dos primeros puntos son iguales, no está cuidado; `coste` infravalora las manchas grandes; los chorretones del final del trazo quedan cortos.
- `cosasCalle.ts`: `Fijas.devolver` no mira si ese puesto se había cogido. `DibujoLatas` saca el radio de un solo lado de la forma, y solo vale para formas simétricas.
- Que la pared se dé por terminada al salir solo se ha visto jugando: la prueba llega hasta el aviso (`alSoltarChorro`).
