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
- Lo que la tabla no mide: vienen más seguidos (a 4, menos de la mitad de espera), hay que estar más rato escondido y la zona vigilada es mayor.
- En la simulación el calor es fijo. En el juego sube al bajarse ellos, así que la primera persecución ya se juega con calor 1 (5 s sin verte, no 4).

Sonido (`herramientas/mezcla.mjs`): la radio de la policía, sintetizada, −33,8 LUFS al lado (la sirena a 5 m, −33,5). La sirena a 60 m pasa de −43,7 a −37,6 con calor 4.

## Pendiente de borrar antes de unir

- `?pintar=1` (`PINTAR_YA` y su `useEffect` en `source/src/calle/VistaCalle.tsx`): la primera vez que se para colgado en un nivel, abre sola la zona de pintar, y deja la escena en `window.estrato`. Es solo para las capturas y las pruebas de la tarea 12.
- `?calor=N` (`CALOR` en `source/src/calle/VistaCalle.tsx`): se empieza siempre con ese calor, de 0 a 4, también al recargar. Es solo para que Ken lo juegue y para las pruebas de la tarea 14.
