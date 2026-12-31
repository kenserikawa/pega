# Verticalidad: subir, colgarse y pintar alto

Pendiente de aprobar por Ken. Rama `vertical`, desde `main` (`5d21978`), en `../urban-sticker-vertical`. Lo marcado con **(C)** es propuesta de Claude, a corregir. Sale de los dos textos de Ken del 30-12 (el prompt de verticalidad y «el registro, en vertical») y de la conversación de ese día.

## Para qué

Hoy todo lo pintado está a 1,25 m del suelo y el juego es plano: se anda, se pinta y se huye siempre a pie de calle. Ken quiere que el barrio se juegue también hacia arriba (azoteas, fachadas altas) y que subir tenga precio: más riesgo, por la caída y por una policía que aprieta más cuanto más la lías.

## Decidido con Ken

- **Subir:** escaleras de incendios dibujadas en 6-10 fachadas elegidas a mano. Sin escalera no se sube.
- **Pintar alto:** colgado de un rapel desde el borde del tejado, por niveles de 3,2 m (una planta). La zona mide lo mismo que en la calle.
- **Caída:** desde 3 pisos (9,6 m), muerte. Entre medio piso (1,6 m) y 3 pisos, cojeas 10 s, como tras un atropello (sin correr ni saltar). Por debajo de medio piso no pasa nada. Solo cuentan las caídas que empiezan en lo alto: en la calle, saltar cuesta abajo no hace nada. Lo pintado no se pierde nunca, tampoco la pieza a medias. (Decidido por Ken el 30-12 al ver las escaleras; sustituye a la línea del «magullado».)
- **Calor:** de 0 a 4, **un solo sistema para todo el juego**, también en la calle. Sin medidor: se nota por sirenas, radio y foco. Si te cogen, vuelve a 0. Con calor 0 la patrulla es exactamente la de hoy. Hay que probarlo a fondo.
- **Helicóptero:** solo con calor 4 y solo si estás en una azotea o colgado. Siempre con salida y con aviso.
- **Parkour:** reja (ya está), borde de hasta 2 m y alero de 0,4 m. Nada de correr por paredes.
- **Registro:** se usa el `y` que ya existe; su tope sube. Pósters y pegatinas se quedan donde están.
- **Orden y entrega:** todo en la rama `vertical`, en el orden de las etapas de abajo. A `main` solo pasa entero. Ken juega después del rapel y después del calor.
- **Si dos reglas chocan, se para y se pregunta** (ver «Dónde se para»).

## Lo que no es

- No se trepan paredes lisas ni se corre por ellas.
- No se sube a los 10.999 edificios: a los que tienen escalera y a los tejados que se alcanzan desde ellos.
- Pósters y pegatinas no suben. La racha no cambia: cuenta piezas, no altura.
- Bajo tierra (Noviciado, mundos con `techo`) no hay nada de esto.
- No se publica nada: ni push, ni wrangler, ni la web. Lo decide Ken al final.

## Fallaría aunque funcione si…

- la calle cambia: el dibujo, cómo te mueves o la patrulla con calor 0;
- algo de lo ya guardado se mueve un milímetro o se pierde;
- el tejado es un refugio (nadie te ve ni te sigue) o una trampa (te cogen sin salida);
- el helicóptero aparece sin aviso o sin escapatoria;
- lo pintado en el aire se guarda a 1,25 m.

## Reglas de la casa

Sin dependencias nuevas, sin texturas, imágenes ni audio descargado (el rotor y el aire, con Web Audio). Valores en `ajustes.ts`, en un bloque `vertical` y otro `calor`. Lo guardado no cambia de clave (`estrato.v2:` y `agua.silencio`); lo nuevo, en la suya (`estrato.v2:<ruta>:calor`, como la racha). Con «reducir movimiento», todo instantáneo. La cuenta, en funciones puras (`calle/vertical.ts`, `calle/calor.ts`) con pruebas en `src/test/vertical.test.ts` y `calor.test.ts`. Al cerrar: README, nota de resultado en `docs/superpowers/plans/`, web recompilada y suite entera en verde.

## Cómo se hace

Un solo camino sensato: añadir la altura a lo que ya hay, con un parámetro `y` opcional que, si falta, deja todo como hoy. Las alternativas no sirven: un «mundo de tejados» aparte, como el del metro, obligaría a cambiar de mundo al subir y los de abajo y los de arriba no se verían entre sí, que es justo el riesgo que se pide; y un motor de física 3D nuevo rompe «la calle, bit a bit».

### Etapa 1 · Suelo y vista en 3D

- `alturaPiso(m, p, y)`: sobre la planta de un edificio y con los pies a la altura de su tejado o más (`terreno.base(e) + e.altura`), el suelo es el tejado; si no, `alturaSuelo`. Con varios edificios bajo `p`, el tejado más alto que no pase de `y` + 0,3 m **(C)**.
- `libre(m, p, rejas, y?)`: una planta deja de vetar cuando su tejado queda a la altura de los pies o por debajo. Sin `y`, como hoy. `moverCuerpo` y `pasoJugador` pasan la `y` del jugador.
- Caer: al salir de un tejado el jugador pasa a `aire` y cae hasta `alturaPiso`. Se mide de lo más alto del vuelo a donde aterriza: más de `vertical.caidaMortal` (9,6 m), muerte, que es lo mismo que el atropello mortal de hoy (hospital, racha perdida) **(C)**. Hasta 9,6 m no pasa nada: es la regla de Ken, y hace de saltar desde un tejado bajo una huida válida.
- Al borde: a menos de 1 m de un borde con caída mortal, el borde se marca en amarillo y suena el aire **(C: 1 m)**.
- Vista: `vistaLibre` y `seVe` ganan una variante con alturas (un edificio tapa solo si su tejado está por encima de la línea entre los dos ojos). Se usa **solo cuando alguno de los dos está a más de 2,5 m sobre su suelo** **(C)**; si no, la función de hoy, sin tocar. Así la calle queda idéntica y desde abajo se ve a quien está en el borde, pero no a quien está en mitad de una azotea.
- Prueba de «bit a bit»: sobre el barrio real, miles de puntos de calle dan lo mismo con y sin `y` en `libre`, `alturaPiso` y la vista; y las simulaciones de patrulla de hoy dan el mismo resultado.

### Etapa 2 · Subir y parkour

- **Escaleras:** lista en `ajustes.ts` (edificio, tramo, `s`). Las propone quien lo haga y las aprueba Ken sobre capturas **(C)**: edificios de 9,6 a 20 m, fachada a una acera ancha y sin muebles delante, repartidas por el barrio y una cerca de donde se empieza. Dibujo propio (zigzag con rellanos), unos cientos de triángulos cada una, en amarillo informativo lo que se agarra.
- Se sube y se baja con la tecla de las rejas, a 1,6 m/s **(C)**: 16 m en 10 s. Mientras subes se te ve. No se pinta en el trozo de fachada que ocupa la escalera.
- **Borde de 2 m:** entre dos tejados pegados, un escalón de hasta 2 m se sube con la misma tecla y la misma animación de la reja. Más de 2 m, no. Hacia abajo, se cae (regla de la caída).
- **Alero:** cornisas de 0,4 m en una lista a mano en `ajustes.ts`, como las escaleras, para pasar de un tejado a otro bordeando un edificio más alto **(C)**. Se anda despacio (como agachado) y se puede caer.
- **La policía sube.** Los de a pie usan las mismas escaleras y bordes (ya saltan rejas) **(C)**; si no, la azotea sería un refugio. No saltan al vacío: si no hay camino, esperan al pie y cuenta el `sinVerte`.

### Etapa 3 · Rapel y registro (Ken juega al acabar)

- Desde el borde de un tejado, sobre una fachada: tecla, anclaje, y bajas o subes por niveles. El centro de la zona en el nivel *k* está a 1,25 + 3,2·*k* m del pie de la pared (`pieDe`); el nivel 0 es el de la calle de hoy. Solo niveles en los que la zona cabe entera bajo el tejado.
- Soltarse: en el nivel más bajo, a la calle; o subir de vuelta al tejado. Soltarse a media altura es una caída.
- `zonaParaPintar` recibe el nivel. Para ser «el mismo sitio» y para «no pisar las de al lado» mira también la altura: dos piezas con la misma `s` en niveles distintos ni se pisan ni se retoman una a otra. `zonaParaBoceto` pasa por la misma función: se comprueba.
- La pieza es la misma de siempre (mismo id, mismo `sitioDePieza`, misma firma de crew). La cámara de pintar cuelga del aire (`cabeCamara` ya mira la altura).
- **Registro:** `esSitioPieza` acepta `y` hasta `vertical.topeY` = 150 m (el edificio más alto mide 134,4). Lo guardado, que está entre 1,25 y 1,45, no se toca. El servidor importa esa misma función: `VERSION` del protocolo sube, para que una pestaña con el JS viejo no siga conectada. Ojo: `online-barato` también sube la versión; la segunda rama en unirse coge el número siguiente.
- Riesgo que queda: una pestaña abierta con el JS anterior borra en su siguiente guardado las piezas por encima de 10 m. Por eso web y worker se publican a la vez, cuando Ken lo diga.
- **Despeje:** la rama `despeje` (hecha, sin unir) se une a `vertical` antes de esta etapa **(C)**, y su corte lleva la altura del sitio. `vida.aparta` vale igual en alto.
- **Recargar no libra de nada**, como en Noviciado: la partida guarda también la altura, en un campo nuevo y opcional (sin él, a pie de calle, como hoy). En una azotea, sigues en ella; colgado, vuelves al tejado junto al anclaje **(C)**. Si te cogen arriba, comisaría como siempre.
- Online: los demás te ven subir y colgar (el recorrido ya lleva la altura); se añaden dos gestos, «escalera» y «colgado», aprovechando que la versión del protocolo ya sube **(C)**. El cebo y las latas valen igual en una azotea.
- Colgado te ven (vista en 3D) y te pueden coger: al llegar un policía al anclaje o al tocar tú el suelo junto a uno **(C)**. Nadie corta la cuerda.

### Etapa 4 · Calor (Ken juega al acabar)

Guardado en su clave, como la racha. Propuesta de valores **(C)**, todos en `ajustes.ts`:

| Calor | Espera entre patrullas | Vista del coche | `sinVerte` | Vienen en moto | Zona vigilada |
|---|---|---|---|---|---|
| 0 | la de hoy | 45 m | 4 s | 1 de cada 3, como hoy | 60 m |
| 1 | × 0,85 | 50 m | 5 s | 33 % | 70 m |
| 2 | × 0,7 | 55 m | 6 s | 37 % | 80 m |
| 3 | × 0,55 | 60 m | 7 s | 41 % | 90 m |
| 4 | × 0,45 | 65 m | 8 s | 45 % | 100 m |

- **Siempre dos policías, nunca más** (Ken). Con el calor solo vienen en moto un poco más a menudo.
- Sube 1 cada vez que te ven y empieza una persecución; 1 más si estabas en alto.
- Baja 1 por cada 90 s sin persecución, 2 al terminar una pieza sin que te vean, y a 0 si te cogen. Morir no lo cambia.
- El aviso sigue siendo de 4 s en todos los niveles.
- La zona vigilada solo existe después de cogerte: su radio es el del calor que tenías justo antes, y luego el calor pasa a 0 **(C)**.
- Solo la patrulla sube el calor y solo ella se endurece. El vigilante de recinto, el secreta y los guardias de Noviciado, ni lo suben ni cambian **(C)**. Pero si te coge cualquiera de ellos, el calor vuelve a 0, igual que con la patrulla (Ken, 31-12). Los 90 s corren con el tiempo de juego: no en pausa ni con el mapa ampliado en local; en el metro, sí **(C)**.
- Pruebas: `simular-patrulla.ts` con calor de 0 a 4 (con 0, lo mismo que hoy); un `?calor=N` temporal para jugarlo, que se borra antes de cerrar.

### Etapa 5 · Helicóptero

- Sale con calor 4, si estás en una azotea o colgado, y **solo si hay salida**: un rapel posible desde ese tejado (una fachada con al menos un nivel y suelo libre al pie) **(C)**. Las escaleras no cuentan como salida, porque por ahí vienen. Si no la hay, no sale.
- El policía que baja te puede coger, como cualquiera de a pie. El helicóptero se va cuando acaba la persecución: te pierden o te cogen **(C)**.
- Solo en tu pantalla: los demás jugadores del online no lo ven, y el servidor no se entera **(C, por la norma de backend económico)**.
- Aviso de 4 s: rotor y foco antes de llegar. Va en línea recta, sin tocar el grafo de calles. Malla propia de unos cientos de triángulos, fuera de los trozos, visible a pie y en la vista aérea.
- **Uno baja, el otro alumbra (elegido por Ken):** un policía baja por un cabo junto a la escalera por la que subiste y la corta; el otro se queda arriba con el foco, que te sigue también en la calle. Tu salida es el rapel. Para librarte, perderlos de vista, como hoy.
- En la calle no hay helicóptero: el techo son patrullas más seguidas, que ven más lejos y aguantan más.

## Dónde se para y se pregunta

- La caída del tejado contra otra regla (por ejemplo, caer sobre un coche: es caída, no atropello).
- El calor contra el aviso de 4 s.
- Pintar colgado contra «lo pintado a salvo».
- Cualquier cosa que obligue a cambiar cómo se lee la calle.

## Se comprueba

- Andar por un tejado y no por el aire; la calle, bit a bit; caída de 9,7 m mata y de 3 m no.
- Pintar en el nivel 2 (7,65 m), recargar y que siga a 7,65; una pieza vieja, al milímetro.
- `y` = 12 pasa el validador en el navegador y en el servidor; una marca compartida con `y` = 7,65 sobrevive `leerMarca` y `piezasDe`.
- Dos piezas con la misma `s` y distinto nivel ni se pisan ni se roban el sitio.
- El calor sube, baja y no pasa de 4; el helicóptero no sale sin salida.
- Suite entera en verde. Worker y web con el mismo `comun/marcas.ts`.
- Con `?medir=1`, pintando y andando por la calle: los mismos dibujos por fotograma y triángulos que antes. En un tejado y con helicóptero, se mide y se anota lo que sube. Peso de `estrato-VistaCalle.js` con gzip: se anota la diferencia **(C: «iguales» es imposible con mallas nuevas)**.
- Capturas a 390 × 844 y 1280 × 800: en una azotea, colgado pintando en el nivel 2 y con el helicóptero encima. A pintar no se entra por URL: `?pintar=1` temporal, borrado antes de cerrar, o a mano.

## Queda para quien lo haga

La lista concreta de escaleras y aleros (con capturas para Ken), el dibujo de escalera, cabo y helicóptero, los sonidos, las animaciones del muñeco al subir y colgarse, y el ajuste fino de los números del calor tras las simulaciones.
