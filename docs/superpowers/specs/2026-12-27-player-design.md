# Player: un muñeco en tercera persona que anda, corre y salta

Estado: aprobado por el usuario el 27-12-2026.

Las decisiones del usuario van marcadas con **[usuario]**. Lo demás son propuestas mías que puede corregir.

## Qué y por qué

Hoy a pie de calle no hay nadie: se mueve una cámara a la altura de los ojos. Además, no se puede mirar bien mientras se camina: arrastrar cancela el viaje hasta el punto tocado y, con el teclado, el ratón solo gira la vista con el botón pulsado.

El usuario quiere poder correr y saltar «como en Apex, pero en un modo más realista, no tan exagerado», y un personaje que después pueda verse pegando pegatinas y pintando graffiti. Eligió la tercera persona «porque así puedes ver a tu alrededor, y el jugador también ve dónde está pintando y sus alrededores».

Es la primera de cuatro piezas. Las otras tendrán su propio diseño, en este orden: pegar con el muñeco, pósters de más tamaños y graffiti.

## Objetivos

- Mirar alrededor en todo momento: andando, corriendo y saltando. **[usuario]**
- Correr y saltar con peso: aceleración, inercia, gravedad y aterrizaje. **[usuario]**
- Ver al muñeco en tercera persona, con la calle a la vista. **[usuario]**
- Que funcione igual de bien con teclado y ratón que en un móvil.
- Dejar preparados el brazo y la cámara para pegar y pintar.

## Fuera de alcance

- Que el muñeco pegue o pinte, los tamaños de póster y el graffiti. Pegar sigue funcionando como hoy, con la brocha suelta (en la rama `poc-patrulla` ya lo pega el muñeco con la mano).
- Deslizarse, trepar, agacharse a voluntad y dobles saltos.
- Subirse a cosas, personalizar el muñeco, ver a otros jugadores, mandos de consola y sonido.

## Qué lo estropearía

- Que la cámara atraviese fachadas, tiemble o maree en calles estrechas.
- Que el muñeco patine, atraviese paredes o postes, o se quede atascado.
- Que se pierda en una fachada blanca.
- Que la carga o la fluidez en el móvil empeoren de forma apreciable.
- Que se pierda algo que ya funciona: pósters pegados, vista aérea, enlaces a cruces, bordillos.

## Enfoques

1. **Cuerpo y movimiento por código (elegido por el usuario).** Una sola malla con esqueleto y posturas calculadas según la velocidad. Pesa unos 10 KB y la mano podrá ir a un punto exacto de la pared. A cambio, hay que ajustar los movimientos a ojo.
2. Modelo y animaciones grabadas (`.glb`). Movimiento natural desde el principio, pero con licencias, más descarga y el brazo por código igualmente.
3. BoneDry para generar cuerpo y animaciones. Se probó: el cuerpo no se puede afinar, los brazos van rectos y los pies se deforman.

Se hizo una prueba con el 1 y el 3 lado a lado y el usuario prefirió claramente el 1. El código de esa prueba está en `2026-12-27-player-muneco-prueba.js`, junto a este documento. Es la **referencia del aspecto y del movimiento**, no código para copiar tal cual.

## Diseño

### El muñeco

- Como el de Meccha Chameleon pero más delgado, sin copiarlo **[usuario]**: blanco, liso, sin cara ni ropa, con manos sencillas con pulgar. Mide 1,75 m. La cabeza, con el tamaño reducido de la prueba **[usuario]**.
- Usa el sombreado de dos tonos, la sombra y el contorno de tinta de la ciudad, y cambia con el tema. Si se confunde con las fachadas, su blanco se oscurece un poco.
- Movimientos: reposo, andar, correr, saltar en parado, saltar en carrera, caer y aterrizar. Se pasa de uno a otro sin tirones.
- El ritmo de los pasos sigue la velocidad real. El pie apoyado no debe patinar a más de 0,3 m/s a velocidad constante; en la prueba, corriendo, llega a 1,7 en algún momento.
- Se vuelve hacia donde se mueve, girando con suavidad. Quieto, conserva su orientación aunque la cámara gire.
- En reposo respira unos 3 s y después queda quieto: la escena solo se dibuja cuando algo cambia, y así no gasta batería.

### Movimiento

| | Hoy | Con el player |
|---|---|---|
| Andar | 4 m/s | 2 m/s |
| Correr | 10 m/s | 6 m/s |
| Salto | no hay | 0,5 m de alto, unos 0,64 s en el aire |

- De parado a correr en unos 0,5 s; de correr a parado, en unos 0,3 s.
- En el aire conserva la inercia y apenas puede corregir el rumbo. No hay salto en el aire. Pulsar saltar hasta 0,1 s antes de aterrizar cuenta.
- El salto responde casi al momento: en parado se agacha 0,1 s antes de despegar; en carrera despega en el acto. Al aterrizar flexiona las piernas, pero ya se puede mover. (En la prueba se agachaba 0,36 s: queda bien de ver, pero al jugar parecería que no responde.)
- El suelo es la altura de `alturaSuelo`: el bordillo se sube y se baja andando, y se puede saltar desde él o hacia él.
- Las paredes y el límite del barrio chocan como hoy (`mover`). Los postes de señales, farolas y semáforos, que hoy se atraviesan, también chocan y se rodean resbalando. Ninguna bajada desde el aire puede dejar al muñeco dentro de uno.

### Cámara

- Unos 3 m por detrás del muñeco, a la altura de la cabeza y corrida hacia la derecha, de modo que él queda algo a la izquierda. En un móvil en vertical, más centrado y lo bastante lejos para verlo entero.
- Gira con el ratón o el dedo, siempre alrededor del muñeco. «Adelante» es hacia donde mira la cámara. No gira sola.
- Si un edificio se interpone, se acerca al instante hasta quedar por delante de él, y se vuelve a alejar poco a poco. Nunca baja del suelo.
- Si queda a menos de 1 m del muñeco, este se desvanece para no tapar la vista.
- Sin balanceo ni sacudidas.
- El encuadre (distancia, lado y altura) se puede cambiar por código con una transición: lo usarán pegar y pintar para acercarse y abrirse hacia un lado.

### Controles con teclado y ratón

- W A S D o ↑ ↓ para moverse, Mayúsculas para correr, Espacio para saltar, ← → para girar la cámara.
- Un clic en la calle captura el ratón: desde ahí, moverlo gira la vista sin pulsar nada y sale un punto en el centro. Esc lo suelta. Ese primer clic no hace nada más.
- Con el ratón capturado, un clic equivale a tocar lo que hay bajo el punto: una pared o un póster.
- Con el ratón suelto se puede seguir arrastrando para mirar. Es también lo que queda si el navegador no permite capturarlo.
- Al elegir un póster, abrir el Paint o subir a la vista aérea, el ratón se suelta para poder usar los botones. Con «Pegar póster» activo y el ratón suelto, los clics no lo capturan: en una pared pegan, como hoy.
- Espacio no debe activar el último botón pulsado de la barra.

### Controles táctiles

- Joystick fijo abajo a la izquierda, con dos velocidades: a medio recorrido anda (2 m/s) y al borde corre (6 m/s). No hay velocidades intermedias, salvo al acelerar y frenar.
- Botón de saltar abajo a la derecha.
- Arrastrar en el resto de la pantalla gira la cámara, a la vez que el joystick.
- Solo salen a pie de calle y en pantallas táctiles, y no tapan los créditos ni la barra.

### Tocar el suelo

- A pie de calle ya no hace andar **[usuario, 27-12-2026]**: se anda con el teclado o el joystick, y un toque queda para pegar o elegir un póster. Para ir lejos deprisa está la vista aérea.
- Desde el aire, tocar una calle sigue sirviendo para bajar.

### Lo que ya existe

- Los 4 m para pegar, lo que se ve a 150 m, la sombra y la última posición se miden desde el muñeco, no desde la cámara. Lo tocado se calcula desde la cámara, y el muñeco no estorba: se toca lo que hay detrás.
- Mientras se pega un póster, el muñeco se queda quieto y se puede mirar, como hoy.
- Al bajar, el vuelo acaba en la cámara de detrás del muñeco, que ya está de pie. Al subir, desaparece. Desde el aire no se ve.
- Al llegar, el muñeco se tiene que ver y la cámara necesita al menos 1,5 m libres detrás. Si donde se bajaría no los hay, se gira para mirar a lo largo de la calle o se corre a una acera cercana. En los enlaces a un cruce, lo que tiene que encuadrar los semáforos es la cámara, no los ojos del muñeco.
- Con «reducir movimiento», los vuelos siguen siendo instantáneos. El muñeco sí se anima, porque lo mueve el visitante.
- Con la pestaña oculta o al perder el foco, se sueltan teclas y joystick.

### Rendimiento

- La descarga crece como mucho 20 KB comprimidos.
- Crear el muñeco no añade tareas de más de 50 ms en el «móvil medio» del README, ni retrasa ver el barrio desde el aire.
- Se mide con `?medir=1` y `medir.mjs` antes y después.

## Cómo se comprueba

- Pruebas automáticas del movimiento (aceleración, altura y duración del salto, bordillo, paredes y postes), de la cámara ante fachadas y del patinaje del pie.
- Recorrido en la web real, en escritorio y en tamaño móvil: calle estrecha, esquina, isla, plaza, pegar y despegar un póster, bajar a un cruce, y los dos temas.
- El usuario juzga cómo se siente correr y saltar; se cuenta con una ronda de ajustes.

## A criterio de quien construye

El reparto en ficheros, si la malla se genera al compilar o en el navegador, el suavizado exacto, los radios de choque, el aspecto del joystick y los textos de ayuda.
