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

## Pendiente de borrar antes de unir

- `?pintar=1` (`PINTAR_YA` y su `useEffect` en `source/src/calle/VistaCalle.tsx`): la primera vez que se para colgado en un nivel, abre sola la zona de pintar, y deja la escena en `window.estrato`. Es solo para las capturas y las pruebas de la tarea 12.
- `?calor=N` (`CALOR` en `source/src/calle/VistaCalle.tsx`): se empieza siempre con ese calor, de 0 a 4, también al recargar. Es solo para que Ken lo juegue y para las pruebas de la tarea 14.
