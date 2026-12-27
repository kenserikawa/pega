# POC: dejar huella bajo cierta presión

Estado: aprobado por el usuario el 27-12-2026.

Lo que decidió el usuario va marcado con **[usuario]**. Lo demás son propuestas que puede corregir.

## Qué y por qué

El usuario quiere una prueba jugable para saber **si elegir cuándo parar de pintar ya es divertido** [usuario]. El jugador pinta un graffiti en una pared de San Bernardo con Luna (`#/3d/1071`) mientras una patrulla ficticia puede aparecer: decide si termina otro trazo o se va. Escapar tiene que ser difícil [usuario].

Antes hace falta que el primer póster se pueda pegar sin atascarse. En la web publicada el usuario dibujó su firma, la pared le decía «Acércate más» y no logró llegar.

## Punto de partida

- La web publicada y `main` (969502d) son idénticas. 308 tests en verde.
- **Esta POC se construye encima de la rama `player`** (`../urban-sticker-player`), que lleva otra sesión: muñeco en tercera persona, andar a 2 m/s, correr a 6, salto, joystick y ratón capturado. Orden decidido por el usuario. Su diseño: `2026-12-27-player-design.md` en esa rama.
- De `player` se reutilizan `Escena.encuadrar`, `Muneco.hueso('manoD')` y los mandos. A pie de calle, tocar el suelo ya no hace andar [usuario]; desde el aire, tocar una calle sigue bajando.
- La POC vive en la rama local `poc-patrulla` (`../urban-sticker-poc`). Sin push, sin despliegue, sin servicios de pago [usuario].

**Causa del atasco, medida con los datos reales (no en el navegador):** al llegar al cruce no hay ninguna pared válida a menos de 4 m dentro del encuadre. La más cercana está a 3 m, unos 116° a un lado de hacia donde se mira. Las que se ven están más lejos, y tocarlas solo da el aviso. Con el muñeco cambia la pose de llegada, así que hay que volver a medirlo.

**La esquina, medida:** a menos de 30 m del cruce hay 22 paredes con 2,1 m o más de ancho a la vista. 16 se ven desde San Bernardo; desde ellas, corriendo a 6 m/s, se tarda entre 1,6 y 7,4 s en quedar fuera de la vista.

## Objetivos

1. Pegar el primer póster sin adivinar.
2. Pintar un graffiti a trazos en una pared, que se guarda y se puede retomar.
3. Una patrulla que obliga a decidir cuándo parar, con dos finales.
4. Poder ajustar la dificultad deprisa, jugando.

## Orden

1. Ya, sin tocar los ficheros de la rama `player`: guardado por trazos, elección de pared, ruta, vista y tiempos de la patrulla, con sus tests.
2. Con `player` terminada y aprobada por el usuario: se une a esta rama y se construyen pegar, Crear y el coche. La pose de llegada se mide entonces.

## Fuera de alcance

- Combate, puntos, persecuciones [usuario]. Agente a pie.
- Ver piezas de otros. Solo se describe el paso mínimo (ver el final).
- Pegatinas pequeñas en señales y farolas, y pósters de otros tamaños. En esta POC **la «pegatina» es el póster actual de 60 cm**.
- Pintar fuera de esta esquina. Goma y deshacer en el graffiti.

## Qué la haría fracasar aunque funcione

- Que ignorar a la patrulla sea lo mejor, o que escapar sea automático.
- Que te pillen sin haber podido verlo venir.
- Perder un trazo terminado.
- Que pintar mueva la cámara, o que andar pinte.
- Que parezca que los demás ven tus piezas.
- Romper el paseo, la vista aérea, los pósters ya guardados o la entrada directa.

## Enfoques

**Cómo se escapa.** 1) **Esconderse (elegido):** el coche hace su ruta y hay que salir de su vista. Prueba justo cuándo parar. 2) Persecución: más intensa, pero prueba la huida y choca con «sin persecuciones». 3) Solo volver andando: no hay nada que decidir. El usuario aprobó la 1; tras jugarla, el 27-12 pidió la 2, que es la actual.

**Cómo se guarda el graffiti.** 1) **Trazos (elegido):** pesan poco, se retoman y se pueden enviar a otro navegador. 2) Imagen por pieza: más simple de dibujar, pero pesa más, no se puede ampliar y dos personas no podrían sumar trazos.

## Diseño

### Pegar el primer póster

- «Pegar póster» sin firma abre el editor de siempre; con firma, pasa a colocar.
- Al colocar se elige la mejor pared válida a 4 m o menos: la vista gira hacia ella y se ve **la firma ya puesta**, semitransparente y con el contorno destacado. Botones: «Pegar aquí», «Cambiar firma» y «Cancelar».
- Tocar otra pared válida mueve la vista previa allí; no pega. Solo pega el botón.
- Si no hay pared a 4 m, se destaca la más cercana a la que se puede llegar andando y una flecha en pantalla guía hasta ella. Al acercarse a 4 m, aparece la vista previa.
- Si no se puede pegar, se dice por qué: está lejos (y a cuántos metros), no cabe, o la tapa otro edificio.
- Al llegar por `#/3d/1071` tiene que haber una pared válida a 4 m o menos. Si la nueva pose de llegada no lo cumple, se ajusta la pose de ese cruce.
- Se reutilizan `Paint`, `sitioTocado`, `colocar`, `pegarPoster` y el guardado actual, sin cambiar su formato.

### Caminar y Crear

- **Caminar:** joystick o teclado, y arrastrar para mirar.
- **Crear:** el joystick y el salto desaparecen, la cámara queda fija y un dedo (o el ratón) solo pinta. Un segundo dedo no hace nada. Con teclado, W A S D o las flechas mueven el pincel y Espacio pinta mientras se mantiene (añadido el 27-12 [usuario]); se sale con «Salir», Esc o F. Las teclas de cada momento están en `teclado.ts` y se ven en los botones, salvo en pantallas táctiles.
- En ambos modos se lee en pantalla en cuál se está.

### Pintar

- «Pintar» aparece a pie de calle, en esta esquina (30 m alrededor del cruce) y con una pared válida a 4 m o menos. Válida: caben 2 × 1,5 m, entre 0,5 y 2 m sobre la acera (con las cuestas, la que hay al pie del centro de la zona), **y se ve desde la ruta de la patrulla**. Si no lo es, el botón dice el motivo.
- La cámara se coloca de frente a la pared con la zona entera dentro. Va siempre de frente, para pintar mejor (en escritorio iba de lado, con calle a la vista; cambiado el 27-12 [usuario]), así que el aviso depende de la pantalla y no de la calle. El muñeco llega por la izquierda, con la mano derecha junto a la pintura, salvo que ahí no quepa o la patrulla no lo vea. Levanta el brazo al llegar y sigue el trazo andando de lado; con ratón, también el puntero entre trazos. Mientras se pinta es casi transparente (10 %) y conserva la silueta, para no tapar la pared [usuario, 27-12].
- El muñeco mueve el brazo hacia donde se pinta. No puede tapar lo que se pinta: se aparta o se transparenta, y el toque lo atraviesa.
- Los colores del editor de firmas y tres boquillas de spray (fina, estándar y ancha) [usuario, 27-12], que difuminan, salpican y chorrean distinto. El trazo guarda el grosor, y de él sale la boquilla. Lo que se sale de la zona no se pinta.
- Hay **una pieza por zona**. «Pintar» junto a una pieza existente la retoma («Seguir pintando»). Dos zonas no se solapan.
- Tocar una pieza en modo Caminar permite borrarla, con confirmación, como «Despegar».
- Si un póster y un graffiti coinciden, el póster queda encima.

### Guardar

- **Cada trazo se guarda al levantar el dedo** [usuario]. El trazo a medias no se guarda nunca: se pierde al salir, al recargar o si te pillan.
- Clave propia en `localStorage`, `estrato.v2:<ruta>:graffiti`, para no tocar los pósters guardados.
- Pieza: id, edificio, tramo, distancia a lo largo de la pared, altura, fecha y trazos. Trazo: color, grosor y puntos en milímetros respecto al centro de la zona. El identificador de pared es el de los pósters (edificio del catastro y lado de su planta): es estable mientras no se regeneren los datos del barrio.
- Los puntos se simplifican al guardar. Una pieza admite hasta 300 trazos; al llegar, se avisa.
- Se valida al leer: un dato roto se descarta con un aviso y no rompe la web. Si no hay espacio, se avisa y no se pierde lo anterior. Dos pestañas abiertas no se pisan, como en los pósters.
- La primera vez se avisa: «Guardado en este navegador. Los demás todavía no lo ven». Nunca se dice «online» ni «publicado».

### La patrulla

Un coche inventado, sin escudos ni nombres reales, con el estilo de tinta de la ciudad y luces parpadeantes. Recorre San Bernardo de punta a punta de la esquina, entrando por un extremo u otro al azar.

| Valor inicial | |
|---|---|
| Primera patrulla | tras 15–25 s en modo Crear |
| Siguientes | tras otros 25–40 s en modo Crear |
| Aviso | 4 s hasta que el coche para enfrente y se bajan dos policías |
| Coche | 8 m/s; 4 cerca del cruce. Ve a 45 m si ningún edificio lo tapa |
| Policías | 7,2 m/s durante 10 s; luego aflojan hasta 5,4 (tú corres a 6). Ven a 35 m |
| Te cogen | a 0,9 m; 3,2 s en el suelo antes de terminar |
| Se rinden | 4 s sin verte, o a los 30 s |
| Esquina vigilada | 45 s |

- **Persecución** (27-12) [usuario: «no es muy divertido, deberían perseguirme dos policías con el mismo esqueleto del player, con un sombrero de policía y una porra»]. Sustituye a esconderse de un coche que pasa, y a la regla inicial de «sin persecuciones». Uno va derecho a ti y el otro, a donde vas a estar. Si te pierden, siguen tu rastro hasta algo después de donde te vieron.
- **Aviso:** luces parpadeando en el lado por el que viene, una flecha hacia ese lado y una cuenta atrás. No depende del color ni del sonido. Con «reducir movimiento», las luces no parpadean. El sonido queda fuera de la primera versión.
- **Mientras corren**, el aviso dice a cuántos metros está el más próximo y por dónde viene; si no te ven, una barra se llena hasta que se rinden.
- **Escapas:** «¡Les has dado esquinazo!». Vuelven al coche andando deprisa y se van; hasta entonces no viene otra patrulla.
- **Te cogen** [usuario]: el muñeco cae y se queda encogido en el suelo, y los dos le dan con la porra por turnos, sin sangre. La cámara baja y busca un lado despejado. Después:
- **Te pillan:** «Te han pillado. Lo pintado sigue ahí». Se pierde el trazo a medias, se cierra Crear y el muñeco aparece en una acera libre a 15–25 m, fuera de la vista del coche. **No se puede pintar en ninguna pared de la esquina durante 45 s**, con la cuenta atrás a la vista: si solo se cerrara esa pared, bastaría con pasar a la de al lado. Se puede pasear y pegar pósters. La vigilancia no sobrevive a una recarga.
- **Transeúntes** (27-12) [usuario: gente que pase, un estado previo «visto», 80 % no llama, 19 % llama y la policía «llega mucho antes», 1 % es policía secreta y va a por ti; «cuanto más ancha la calle, más gente»; signos sobre la cabeza como en Metal Gear Solid]. A 70 m de la esquina como mucho, de 2 a 9 personas según el ancho de fachada a fachada (San Bernardo, 17,5 m: 7; Luna, 5,5–7 m: 2 o 3). Andan solo por las aceras.
  - Te ven a 14 m, de frente y sin un edificio en medio, si estás dando un trazo o pegando un póster (y 1 s después). Tardan 0,8 s en darse cuenta: parar mientras pasan sirve.
  - Visto: 1,5 s parado mirándote. Luego decide, una sola vez. Quien llama tarda 2,5 s, y la patrulla sale con su aviso de 4 s hacia donde te vio, aunque ya te hayas ido: unos 8 s en total. El secreta tarda 0,8 s en arrancar, va solo y sin coche, y con las reglas de la persecución.
  - Con la patrulla en marcha o la esquina vigilada, nadie más se mete. La patrulla por tiempo sigue viniendo.
  - Sobre la cabeza: «?» sospecha, «!» te ha visto (o es el secreta), un auricular si llama y «…» si pasa de ti. Como al pintar se mira la pared, lo mismo se dice arriba en la pantalla, con una flecha.
- El tiempo hasta la patrulla solo corre en modo Crear y **se acumula** entre sesiones y paredes: salir un momento no lo reinicia. Pasear o pegar pósters no lo hace avanzar.
- Con la pestaña oculta, el tiempo se para. Durante una alerta no se puede subir a la vista aérea ni volver a pintar tras salir; los botones dicen por qué.
- En la simulación (16 huidas por caso) cogen al 75–88 % de quienes tardan 2 s en reaccionar y al 6–31 % de quienes salen al instante.
- Todos los valores de la tabla están en un solo sitio.

### Rendimiento

- Quien no pinta no paga: el coche se crea la primera vez que se pinta.
- La escena solo pide fotogramas mientras hay trazo, coche o cuenta atrás en marcha.

## Cómo se comprueba

La POC está hecha cuando, **en escritorio y en una vista táctil de unos 390 px**, se ha probado en un navegador real:

1. Pegar el primer póster desde `#/3d/1071` sin atascarse, recargar y verlo en el mismo sitio.
2. Pintar tres trazos, salir, recargar, volver y continuar la pieza.
3. Irse a tiempo y que la patrulla pase de largo.
4. Que te pille: la sesión termina, lo guardado sigue y la esquina queda vigilada.
5. El paseo, la vista aérea y la entrada directa siguen funcionando.

Además: tests antes y después; funciones puras probadas para la ruta, la vista, los tiempos, el guardado y la elección de pared; y capturas. Que sea divertido lo juzga el usuario jugando, con al menos una ronda de ajuste de valores.

## Paso mínimo para que dos navegadores vean la misma marca

Solo se describe; no forma parte de la POC. Un servidor local de pruebas en `127.0.0.1`, sin exponer, con dos operaciones: añadir un trazo a una pieza y leer las piezas de la esquina. Como cada trazo es independiente y lleva la pared en su pieza, bastaría con enviar cada uno al terminarlo y consultar cada pocos segundos. Quedarían por resolver la autoría, la moderación y los textos legales.

## A criterio de quien construye

El reparto en ficheros, el aspecto del coche y del spray, cómo se busca la pared alcanzable, cómo se dibujan los trazos en la pared, la simplificación de puntos, los textos exactos y la forma de forzar la patrulla en las pruebas.
