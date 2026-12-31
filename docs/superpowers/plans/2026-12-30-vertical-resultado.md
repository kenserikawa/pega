# Verticalidad: resultado

Rama `vertical`.

## Antes

Medido el 30 de diciembre de 2026 sobre `702ddf5`, sin ningún cambio de código. Node 22.13.1. El worktree no tenía `node_modules`: se instaló lo del lockfile con `npm ci` en `source/`.

### Pruebas

`npm test`: 1.690 pruebas. **No sale siempre en verde.** En tres pasadas enteras fallaron 1, 2 y 1, siempre por un umbral de tiempo:

| Prueba | Límite | Medido al fallar |
|---|---|---|
| `boceto.test.ts`: «la hoja más cargada se compara en menos de 50 ms» | 50 ms | 53,9 y 64,9 ms |
| `cuerpo.test.ts`: «se monta en tareas cortas» (una pasada de tres) | 40 ms | 77,1 ms |

De la primera pasada solo se guardó el recuento (1 fallo), sin el nombre. Los dos ficheros, ejecutados sueltos, pasan enteros (12 de 12 y 7 de 7). No se ha tocado nada.

### Tamaño

`npm run build` no cambia nada en `assets/`.

| Fichero | Bytes | Con gzip (`gzip -c f \| wc -c`) |
|---|---|---|
| `assets/estrato-VistaCalle.js` | 771.227 | 284.648 |
| `assets/estrato.js` | 4.099 | 1.968 |

### Dibujos y triángulos

`herramientas/medir.mjs` solo mide la carga (bytes, tareas largas y tiempos), así que estas cifras son de `herramientas/rendimiento.mjs --escenas andando,pintar`, que anda y pinta en San Bernardo con Luna (`66.1,230.1,1.0472`). La herramienta de esta rama no pasa de la portada; se ejecutó una copia fuera del repositorio con el arreglo que ya tiene la rama `musica` (botón `^Jugar` y sin cuentas al compilar). GPU de verdad (Intel MTL). Cada cifra, dos pasadas; varían con la gente y el tráfico.

| Escena | Equipo | Dibujos por fotograma | Triángulos | fps |
|---|---|---|---|---|
| andando | ordenador | 263 / 234 | 2.327k / 2.112k | 59,9 / 59,9 |
| pintar | ordenador | 253 / 255 | 1.704k / 1.704k | 60,0 / 60,1 |
| andando | móvil medio (`--movil`) | 209 / 190 | 1.725k / 1.643k | 54,5 / 49,7 |
| pintar | móvil medio (`--movil`) | 207 / 208 | 1.444k / 1.544k | 42,1 / 42,3 |

### Patrulla (referencia de «con calor 0, lo de hoy»)

Medida con el código de `7cbc2f1` (el mismo que `702ddf5`). Copias en `vertical-referencia/`. Desde `source/`:

`node --experimental-strip-types herramientas/simular-patrulla.ts quieto --cada 40 --segundos 3000`

```json
{"modo":"quieto","reaccion":1,"paredes":319,"de":319,"patios":150,"atrapado":338,"malos":[],"max":30}
```

`node --experimental-strip-types herramientas/simular-patrulla.ts huir --cada 40 --reaccion 1 --segundos 3000`

```json
{"modo":"huir","reaccion":1,"paredes":319,"de":319,"patios":0,"escapas":915,"atrapado":98,"conHuida":169,"conSalida":169,"malos":[],"max":30}
```

Las primeras órdenes no llevaban `--segundos 3000`. Sin él, la herramienta para a los 45 s de reloj y cuenta lo que le haya dado tiempo: `huir` hizo 65 paredes de 319 una vez y 63 otra, y la salida cambiaba sin que cambiara el juego. Ahora las hace todas (unos 5 minutos). `quieto` ya acababa antes del corte y da lo mismo que antes; lleva la opción para no depender de la máquina.

Referencia rehecha con `main` `c2fa420` el 30-12 tras la fusión: sale igual, byte a byte (`cmp`), que la de `7cbc2f1`.

Y otra vez con `main` `87f3989` el 31-12, tras la segunda unión: `main`, la rama unida y la referencia anterior dan lo mismo, byte a byte (`cmp`).

## Etapa 4 · La patrulla con calor (tarea 14)

Con `--calor 0`, `quieto` y `huir` salen iguales byte a byte (`cmp`) que las de `vertical-referencia/`. Desde `source/`, con N de 0 a 4:

`node --experimental-strip-types herramientas/simular-patrulla.ts quieto --cada 40 --segundos 3000 --calor N`

`node --experimental-strip-types herramientas/simular-patrulla.ts huir --cada 40 --reaccion 1 --segundos 3000 --calor N` (y lo mismo con `--motos`)

| Calor | Quieto: te cogen | Huir, vienen a pie: te cogen | Huir, vienen en moto: te cogen | Vienen en moto | Mezcla de las dos |
|---|---|---|---|---|---|
| 0 | 338 de 338 | 98 de 1.013 (9,7 %) | 402 de 1.013 (39,7 %) | 33 % | 19,7 % |
| 1 | 338 de 338 | 102 de 1.013 (10,1 %) | 442 de 1.013 (43,6 %) | 33 % | 21,3 % |
| 2 | 338 de 338 | 104 de 1.013 (10,3 %) | 467 de 1.013 (46,1 %) | 37 % | 23,5 % |
| 3 | 338 de 338 | 104 de 1.013 (10,3 %) | 476 de 1.013 (47,0 %) | 41 % | 25,3 % |
| 4 | 338 de 338 | 104 de 1.013 (10,3 %) | 477 de 1.013 (47,1 %) | 45 % | 26,8 % |

- En todas hay 319 paredes. A pie, de las 169 se sale siempre por algún lado, con cualquier calor; en moto, de 167, también con cualquiera.
- La última columna es una cuenta (lo de a pie y lo de moto, según las veces que vienen en cada una), no una simulación.
- **A pie el calor casi no cambia si te cogen**, y de 2 a 4 nada. Quien huye en la simulación corre sin parar por el camino más corto, así que los segundos de más sin verte pesan poco. Donde se nota es en moto.
- **El tope de 30 s (`policia.maximo`) recorta los niveles altos**: muchas huidas acaban por él antes de cumplirse los segundos sin verte. Si se nota flojo, es el primer valor que mirar. Medido en la revisión con una muestra (una pared de cada 400, a pie, desde el aviso): escapar pasa de 21,6 s de media con calor 0 a 26,9 s con calor 4, y acaban por el tope 12 de 106 huidas con calor 0 y 33 de 105 con calor 4.
- La simulación empieza en el aviso y acaba al escapar o cuando te cogen: no mide cada cuánto vienen (a 4, menos de la mitad de espera), el rato que hay que estar escondido ni el tamaño de la zona vigilada.
- En la simulación el calor es fijo, así que cada fila es una persecución que corre con ese nivel.

**Regla (decidida por Ken): cada persecución corre con el calor de antes de verte.** Lo que sube al bajarse ellos se nota a partir de la siguiente. En una partida nueva, la primera es la de siempre: 45 m de vista, 4 s sin verte y, si te cogen, 60 m de zona vigilada. La segunda corre ya con calor 1, o con 2 si en la primera estabas en alto. El nivel se fija al salir la patrulla (el aviso) y vale para la vista, los segundos, la zona, las motos y el sonido.

**Enfriar pintando:** terminar una pieza sin que te busquen (tampoco durante el aviso) baja 2 niveles una sola vez entre dos persecuciones, y solo si lleva 6 m pintados o más (`calor.limpioMetros`). El tiempo sigue enfriando aparte.

Sonido (`herramientas/mezcla.mjs`): la radio de la policía, sintetizada, −33,8 LUFS al lado (la sirena a 5 m, −33,5). La sirena a 60 m pasa de −43,7 a −37,6 con calor 4.

## Etapa 4 · El helicóptero (tarea 16)

Con calor 4 y tú en una azotea con salida en rapel, vienen en helicóptero en vez de en coche: aviso de 4 s, uno de los dos policías baja por una cuerda junto a la escalera y la corta, y el otro se queda alumbrando. Si el foco te da, te ven. Con calor 0, `quieto` y `huir` siguen iguales byte a byte (`cmp`) que las de `vertical-referencia/`.

- Antes de anunciar nada se confirma, a trozos y en 1 s como mucho, que desde donde estás se llega andando a un borde del que colgarse. Si no se confirma, viene el coche, con su aviso entero. Si al llegar ya no estás en alto, se va y viene el coche con otros 4 s de aviso.
- **Para que se le pueda perder, solo se mueve mientras te ven, y a 4 m/s** (`helicoptero.sigue`; antes 10). Yendo siempre a lo último que sabía de ti, en cinco de las ocho escaleras no se le perdía en ningún sitio.
- Los 30 s de tope (`policia.maximo`) valen también con él.

Sitios de la calle donde se les pierde de vista, con la patrulla real: un jugador que reacciona en 1 s, baja en rapel por la cuerda más segura y corre a cada punto de una cuadrícula de 8 m, a 70 m andando como mucho. «Solo él»: sin contar al policía que baja. No usa latas ni soportales.

| Escalera | Puntos | Se les pierde (los dos) | Solo él | Te coge el policía |
|---|---|---|---|---|
| 1 | 87 | 58 | 54 | 6 |
| 2 | 38 | 32 | 35 | 0 |
| 3 | 35 | 9 | 1 | 11 |
| 4 | 79 | 26 | 79 | 11 |
| 5 | 62 | 58 | 62 | 0 |
| 6 | 82 | 60 | 79 | 0 |
| 7 | 67 | 37 | 28 | 15 |
| 8 | 115 | 38 | 31 | 35 |

En el resto de puntos se llega a los 30 s. Las dos columnas no salen siempre por la misma cuerda, y por eso una no es siempre mayor que la otra. La 3 es la difícil. El metro no es una salida: con la patrulla detrás está cerrado.

**Siempre da tiempo a bajar.** El policía baja por la cuerda a 1,5 m/s (`helicoptero.baja`). A 3 m/s, en las escaleras 4 y 8 llegaba antes de que acabaras el rapel y te cogía colgado. Simulado desde 12 puntos de cada tejado, reaccionando a los 3 s y corriendo a 6 m/s: en las ocho hay alguna cuerda que llega a la calle desde los 12, y por la más cercana en 11 o 12.

Sonido: el rotor, sintetizado, −34,8 LUFS con él encima (la sirena a 5 m, −33,5) y −53,0 a 100 m.

## Después (tarea 17)

Medido el 31 de diciembre de 2026 sobre `63ef17b`, con la misma herramienta y el mismo apaño que en «Antes». A la copia de `rendimiento.mjs` (fuera del repositorio) se le añadieron las escenas de tejado, colgado y helicóptero, y una fija sin gente, coches ni nada que se mueva. «Base» es `c2fa420`, el `main` que ya está unido aquí: comparar con ella deja fuera los muebles, la calzada y lo demás que llegó de `main`.

### En la calle: no son los mismos dibujos, son 2 o 3 más

La misma imagen, sin nada que se mueva:

| Sitio | Base | `vertical` | Diferencia |
|---|---|---|---|
| San Bernardo con Luna | 206 dibujos, 1.685.084 triángulos | 209, 1.690.898 | +3, +5.814 |
| Alberto Aguilera | 150, 853.158 | 152, 858.364 | +2, +5.206 |

El diseño pedía «los mismos» y no se cumple. Son las ocho escaleras, que van juntas en tres mallas para todo el barrio: cada malla se dibuja entera en cuanto algo de ella cae en cuadro, aunque no se vea ninguna escalera. En San Bernardo entran las tres, y los 5.814 triángulos son justo los suyos. En Alberto Aguilera son 5.206 y dos dibujos: por las cuentas, dos de las tres mallas, más unas decenas de triángulos que varían de una pasada a otra (deducido, no mirado malla a malla). Es un 0,3 % y un 0,6 %.

Con gente y tráfico (cada cifra, dos pasadas alternas; ordenador, 1920 × 1080):

| Escena | Antes (`702ddf5`) | Base | `vertical` |
|---|---|---|---|
| andando | 263 / 234 · 2.327k / 2.112k | 262 / 252 · 2.202k / 2.365k | 256 / 243 · 2.009k / 2.000k |
| pintar | 253 / 255 · 1.704k / 1.704k | 244 / 244 · 1.578k / 1.578k | 263 / 259 · 1.816k / 1.715k |
| andando, `--movil` | 209 / 190 · 1.725k / 1.643k | 201 / 189 · 1.618k / 1.642k | 201 / 191 · 1.504k / 1.500k |
| pintar, `--movil` | 207 / 208 · 1.444k / 1.544k | 218 / 204 · 1.569k / 1.443k | 216 / 213 · 1.580k / 1.455k |

Lo que cambia de una pasada a otra por la gente y los coches es más que lo que añade la rama. Para comparar vale la tabla de arriba.

### En alto

| Escena | Ordenador | `--movil` |
|---|---|---|
| Andando por el borde de un tejado (escalera 5) | 215 dibujos · 1.355k triángulos | 137 · 825k |
| Colgado, nivel 2 | 159 · 966k | 155 · 955k |
| Colgado y pintando, nivel 2 | 207 · 905k | 167 · 863k |
| En la azotea de la 6 con el helicóptero encima, mirándolo | 168 · 1.108k | 136 · 938k |

Ninguna pasa de lo que ya cuesta andar por la calle. El helicóptero, en ese mismo fotograma con y sin él: 5 dibujos y 944 triángulos más.

### Fotogramas por segundo: sin una medida fiable

Otra sesión medía a la vez con la misma tarjeta gráfica casi todo el rato, y las cifras bailan demasiado. Andando en el ordenador, once pasadas de cada una, unas veces primero la base y otras primero la rama:

| | Mínimo | Mediana | Máximo |
|---|---|---|---|
| Base | 31,1 | 36,9 | 46,0 |
| `vertical` | 21,6 | 33,1 | 59,9 |

«Antes» daba 59,9, con el equipo libre. La única pasada de `vertical` que parece haber tenido la tarjeta para ella sola dio 59,9 andando y 54,2 pintando; con el helicóptero, otra dio 59,9. Con `--movil` y el mismo ruido, la base y la rama andando dan lo mismo (24,9 y 24,9 frente a 25,4 y 25,6). Tres dibujos más no deberían notarse, pero **estas cifras no descartan que la rama vaya algo peor**: hay que repetirlo con el equipo libre, y en un móvil.

### Tamaño

| | `estrato-VistaCalle.js` | Con gzip |
|---|---|---|
| Antes (`702ddf5`) | 771.227 | 284.648 |
| Base (`c2fa420`) | 785.504 | 289.870 |
| `main` hoy (`87f3989`) | 819.148 | 301.963 |
| `vertical` | 860.121 | 316.882 |

La rama añade **27.012 bytes con gzip** sobre la base. Frente al `main` de hoy son 14.919 más, pero esa resta engaña: `main` ha crecido por su lado 12.093 que aquí aún no están. Al unirlos saldrán unos 329 KB. `estrato.js`, 2.156 (2.145 en la base).

### Simulaciones

`quieto` y `huir --reaccion 1`, las dos con `--cada 40 --segundos 3000` y sin `--calor`: idénticas (`cmp`) a las de `vertical-referencia/`.

### Pruebas y web

- `npm test` en `source/`: 2.033 pruebas, 2.032 pasan. Falla «se monta en tareas cortas» (`cuerpo.test.ts`: 47,1 ms de 40), una de las dos de tiempo que ya fallaban a ratos en «Antes». Suelta, pasa (7 de 7), y `boceto.test.ts`, también (12 de 12).
- `npm test` en `servidor/`: 149 de 149.
- `npm run build`: bien, y no cambia nada en `assets/`: la web confirmada es la de este código.

## Capturas

En `capturas-vertical/`, hechas el 31 de diciembre en Chrome sin pantalla, sobre la web compilada. La de 390 × 844 es emulación de móvil con toque, no un móvil. La casilla de «fps · dibujos» sale por `?medir=1`; en el juego no está.

| Qué | 1280 × 800 | 390 × 844 | Qué se ve |
|---|---|---|---|
| En una azotea | [ver](capturas-vertical/azotea-1280x800.png) | [ver](capturas-vertical/azotea-390x844.png) | De espaldas, asomado al borde de la escalera 5: el filo amarillo, la argolla de la cuerda y «Colgarse» |
| Colgado, nivel 2 | [ver](capturas-vertical/colgado-nivel-2-1280x800.png) | [ver](capturas-vertical/colgado-nivel-2-390x844.png) | Desde arriba: la cuerda, las rayas de nivel con la suya en amarillo, el suelo y la escalera al lado |
| Pintando, nivel 2 | [ver](capturas-vertical/pintando-nivel-2-1280x800.jpg) | [ver](capturas-vertical/pintando-nivel-2-390x844.jpg) | Una «A» en tres trazos, con la mano izquierda en la cuerda y la lata en la derecha |
| Llega el helicóptero | [ver](capturas-vertical/helicoptero-llega-1280x800.png) | [ver](capturas-vertical/helicoptero-llega-390x844.png) | El aviso, «Helicóptero en 2 s», y el foco azul |
| Encima | [ver](capturas-vertical/helicoptero-encima-1280x800.jpg) | [ver](capturas-vertical/helicoptero-encima-390x844.jpg) | Mirando hacia arriba, dentro del foco rojo, con «¡Corre! A 9 m» |

A la azotea se subió por la escalera, pero al borde y al tejado de la 6 se llegó colocando al jugador. Las del helicóptero están preparadas: la patrulla se llamó a mano y, para la de «encima», se aturdió al policía y se puso a cero el reloj de la persecución.

Lo que se ha visto en ellas, sin arreglar:

- **A 390 de ancho no falta ningún botón.** Subir, Colgarse, Saltar y Graffiti salen donde tocan. Probado con toques emulados: subir al tejado, colgarse, bajar de nivel con el joystick y pintar.
- «COLGARSE» casi toca los bordes de su botón redondo.
- Colgado, los botones y el joystick tapan el pie de la fachada, que es lo que se mira para saber cuánto falta.
- Colgado entre el nivel más alto y el de la calle no hay botón redondo: solo el joystick, y lo dice un aviso que sale una vez.
- De pie en el móvil, el muñeco tapa el helicóptero cuando llega de frente.
- Con el helicóptero encima no entra en cuadro sin mirar hacia arriba, en ninguno de los dos tamaños: se nota por el foco, el aviso y el sonido.
- En persecución, el marco de color pisa el borde de los botones de arriba.

## Se comprueba: la lista del diseño

Las pruebas están en `source/src/test/`, salvo que se diga otra cosa, y han pasado en la suite de esta tarea.

| Punto | Estado | Con qué |
|---|---|---|
| Andar por un tejado y no por el aire | Sí | `vertical.test.ts`: «alturaPiso: sobre un edificio, su tejado si los pies llegan a él», «Andar por el tejado y salir de él: con 12 m muere, con 3 cojea». Captura de la azotea, a la que se subió por la escalera |
| La calle, bit a bit | Sí, la lógica. **El dibujo, no** | `vertical.test.ts`: «A pie de calle nada cambia» (dos, con 5.000 puntos del barrio), «A pie de calle se ve lo mismo con altura que sin ella», «Policía: en la calle, con las escaleras puestas y sabiendo las alturas, corre exactamente igual». Las dos simulaciones, con `cmp`. El dibujo suma 2 o 3 llamadas |
| Caída de 9,7 m mata y de 3 m no | Sí. Ahora la de 3 deja cojo (decisión de Ken del 30-12) | `vertical.test.ts`: «mortal: desde 9,6 m», «alCaer: de menos de medio piso nada; desde ahí cojea, y desde tres pisos muere». No se prueba 9,7 justo, sino 9,59, 9,6 y 12 |
| Pintar en el nivel 2, recargar y que siga | Sí | `vertical.test.ts`: «Pintar en el nivel 2: la pieza se guarda a 7,65 y se vuelve a leer igual». En el navegador, una vez en cada tamaño: guardada, recargada e idéntica. Que el jugador vuelve al tejado al recargar se vio en esa misma pasada a 390 × 844; a 1280 × 800, en otra, colgado en el nivel 4 y sin comparar la pieza. De las de 1280 × 800 no quedó la salida guardada con los guiones. La pieza quedó a 7,85 y no a 7,65: es el centro de la zona grande, que en la calle está a 1,45 y no a 1,25 |
| Al recargar colgado, sigues arriba | Sí | `vertical.test.ts`: «Recargar: subiendo se sigue al pie…». En el navegador, pintando colgado: se vuelve al tejado, junto a la cuerda |
| Una pieza vieja, al milímetro | Sí | `graffiti.test.ts`: «lo guardado antes de pintar en alto se lee idéntico» |
| `y` = 12 pasa el validador en el navegador y en el servidor | Sí, **sin arrancar el worker** | `graffiti.test.ts`: «vale a cualquier altura hasta 150 m». Las dos funciones que usa el servidor (`leerMarca` y `posicionDe`), llamadas hoy con el barrio real: 12 entra en las fachadas de las escaleras 4 y 5, y 25 no. `servidor/test/calles.test.ts`: «una pieza en alto cuenta como cualquier otra», con 7,65 |
| Una marca con `y` = 7,65 sobrevive `leerMarca` y `piezasDe` | Sí | `marcas-comun.test.ts`: «lo pintado puede estar en alto, hasta 150 m; los pósters y las pegatinas, no» |
| Misma `s` y distinto nivel ni se pisan ni se roban el sitio | Sí | `vertical.test.ts`: «Niveles: ni se retoma ni estrecha lo que está en otro». `graffiti.test.ts`: «seSolapanEnAlto…» |
| El calor sube, baja y no pasa de 4 | Sí, en pruebas. **Sin jugar** | `calor.test.ts` entera; `patrulla-calor.test.ts`: «escena: la patrulla lleva el calor de la escena…» y «escena: al cogerte se queda en 0…» |
| El helicóptero no sale sin salida | Sí, en pruebas | `helicoptero.test.ts`: «debeSalir…», «haySalida…», «si no se confirma, viene el coche con su aviso entero…» |
| …y siempre hay por dónde escapar | Sí, en pruebas | `helicoptero.test.ts`: «siempre con salida: en las ocho escaleras…» |
| Suite entera en verde | Sí, salvo una de tiempo que ya fallaba a ratos y suelta pasa | «Pruebas y web» |
| Worker y web con el mismo `comun/marcas.ts` | Sí | Hay un solo fichero: `servidor/` lo importa de `source/src/comun/`, y no difiere de `main` |
| Los mismos dibujos y triángulos en la calle | **No: 3 dibujos y 5.814 triángulos más en San Bernardo; 2 y 5.206 en Alberto Aguilera** | Tabla de «Después» |
| Lo que sube en un tejado y con helicóptero; peso con gzip | Anotado | «Después» |
| Capturas en los dos tamaños | Sí | «Capturas» |

### Sin comprobar

- **Un móvil de verdad**: fps, calor del aparato, toques con dos dedos y si los botones caen bien al pulgar. Los mandos táctiles solo se han probado emulados, a uno o dos fotogramas por segundo.
- **Fps en cualquier equipo** en condiciones limpias.
- **Sonido**: no consta que nadie haya escuchado la radio de la policía, el rotor, el aire del borde ni el golpe al morir de una caída. Solo está medida la mezcla de la radio y el rotor.
- **«Reducir movimiento» en el navegador.** Hay pruebas de la línea del borde, el rapel y las palas; de la cámara, no.
- **La cojera por caída en el navegador.** Está en pruebas; al intentarlo a mano en la parada del rapel no salió.
- **El metro con calor**, y entrar en él desde una persecución con helicóptero.
- **El online con otro jugador**: que se vea subir y colgarse, el policía del cebo con alguien en alto y una pieza alta compartida. Quien mira ve el gesto, pero no la cuerda.
- **El calor jugado de verdad**: si la dificultad sube como debe, y si terminar piezas lo enfría demasiado. Lo juzga Ken.
- **El helicóptero jugado de principio a fin.** Lo visto en el navegador son escenas preparadas; las huidas, simuladas.
- El cableado de `escena.ts` y `VistaCalle.tsx` solo tiene pruebas sueltas.

### Visto al comprobar

- **Pendiente, abierto: con pocos fotogramas, el helicóptero puede no salir y venir el coche.** La salida se busca a 8 trozos por fotograma durante 1 s, así que cuantos menos fotogramas, menos se busca. En 2.076 puntos de los tejados de los ocho edificios con escalera, a 30 por segundo se queda sin tiempo en 27; a 10, en 477. A 60, en 4. Está contado con un guion, no jugado. No se arregla aquí: quien juega recibe el coche, con su aviso entero. Está en `patrulla.ts` (`TURNOS`) y `AJUSTES.helicoptero.busca`.

## `comun/` y `servidor/` frente a `main`

`git diff main -- source/src/comun servidor --stat` saca 13 ficheros, pero `main` lleva 18 commits que esta rama no tiene. Contra la base (`git diff c2fa420 HEAD`), que es lo que cambia la rama, son 7:

| Fichero | Qué cambia aquí |
|---|---|
| `source/src/comun/protocolo.ts` | `VERSION`, de 6 a 7 |
| `source/src/comun/recorrido.ts` | Dos gestos nuevos al final, `escalera` y `colgado` |
| `source/src/comun/sitio.ts` | Hasta dónde llega una pared en cuesta: se mira el tejado de verdad, y no solo la altura del edificio. Sin esto, el servidor rechazaría piezas que la web deja pintar |
| `servidor/src/index.ts` | Le pasa a `sitio.ts` el relieve, que se calcula la primera vez que hace falta |
| `servidor/test/calles.test.ts` | La prueba de la pieza en alto |
| `servidor/herramientas/dos-clientes.mjs`, `muchos.mjs` | El 7 en el saludo |

El tope de `y`, que el diseño ponía aquí, está en `source/src/calle/ajustes.ts` (`vertical.topeY`), y los dos lados lo leen por `graffiti.ts`.

Los otros seis (`comun/apodo.ts`, `servidor/src/barrio.ts`, `cuenta.ts`, `vecinos.ts` y las pruebas `barrio` y `cuenta`) solo salen porque `main` ha añadido los nombres de los jugadores y el calabozo. Parte de lo que sale en `protocolo.ts` y `calles.test.ts`, también.

## Antes de publicar

1. **Borrar los atajos `?pintar=1` y `?calor=N`, en un commit aparte y antes de unir a `main`.** Se quedan porque Ken tiene que jugar el calor y el helicóptero, y sin ellos no se llega a calor 4 en un rato razonable. Para jugarlo: con `?calor=4` se empieza en 4, pero a los 90 s sin persecución baja a 3 y ya no hay helicóptero; se recarga y vuelve a 4.

   Todo está en `source/src/calle/VistaCalle.tsx` (líneas de hoy, antes de tocar nada):

   | Línea | Qué se hace |
   |---|---|
   | 47 | Quitar `type Calor, ` de la importación: solo lo usa `CALOR` |
   | 191-194 | Borrar enteras: los dos comentarios «TEMPORAL», `PINTAR_YA` y `CALOR` |
   | 471 | Quitar solo ` \|\| PINTAR_YA`. **`window.estrato` se queda**: ya está en `main`, para `?medir=1` y `?atropello=` |
   | 510 | Quitar `CALOR ?? ` |
   | 515 | Quitar `!CALOR && ` |
   | 516 | Quitar `CALOR ?? `: queda `e.calor = calor;` |
   | 674-679 | Borrar enteras: `pintarYa` y su `useEffect` |

   Después, desde la raíz, esto no tiene que devolver nada (hoy saca 11 líneas):

   ```
   grep -rnE "PINTAR_YA|\bCALOR\b|pintarYa|[?]pintar=|[?]calor=" source/src
   ```

   Y **hay que recompilar**: lo que se publica es `assets/`, que va en git, y sin esto los atajos siguen en la web. `npm run build` en `source/`, y `assets/` va en el mismo commit. Esto tampoco tiene que devolver nada (hoy, dos aciertos en `assets/estrato-VistaCalle.js`):

   ```
   grep -rnoE "get\(.(pintar|calor).\)" assets
   ```

   Ensayado en una copia: compila, los dos `grep` quedan vacíos y de `assets/` solo cambia `estrato-VistaCalle.js`. En la copia no se han pasado las pruebas ni se ha abierto el juego.
2. **Unir antes el `main` de hoy.** Lleva 18 commits más. `git merge-tree` da conflictos en `VistaCalle.tsx`, `escena.ts`, `ajenos.ts`, `sonido.ts` y la web compilada. Publicar el servidor desde esta rama tal como está quitaría de producción los nombres y el calabozo. Y hay que probar juntas la cámara que se centra sola a los 2 s, de `main`, y la del que cuelga.
3. **Web y servidor, a la vez.** Comparten `malasana.json` (cambia la altura de un edificio), hay dos gestos nuevos y la versión del protocolo pasa a 7. Si otra rama sube antes la suya, aquí toca el número siguiente.
4. **Pestañas viejas.** Una abierta con la versión anterior descarta por rotas las piezas con `y` de más de 10 m (del cuarto nivel hacia arriba) y, si guarda, se pierden. No se puede arreglar desde el código nuevo: lo decide Ken.
5. **Arrancar el worker en local y mandarle un trazo alto.** `servidor/src/index.ts` no tiene prueba. El primero calcula el relieve entero: de 60 a 437 ms, una vez por arranque.
6. **El mapa de las escaleras no está en git.** `2026-12-30-vertical-escaleras.svg` se ha regenerado con `elegir-escaleras.ts --material` («Todas cumplen»; las tablas del documento salen iguales), pero un hook no deja confirmarlo por las coordenadas, así que el enlace del documento solo funciona en este equipo. Las fotos del documento son de antes del dibujo definitivo.
7. **Pendiente, sin arreglar: el helicóptero con pocos fotogramas.** Si la búsqueda de salida no acaba en 1 s, viene el coche (4 de 2.076 puntos a 60 por segundo, 27 a 30, 477 a 10; ver «Visto al comprobar»). Decidir si se arregla antes o después de publicar.
