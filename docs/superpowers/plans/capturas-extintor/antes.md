# Extintor: línea base (antes)

Medido el 31-12 en la rama `extintor`, commit `b9ef05d`, antes de tocar código. Ordenador: GPU Intel (MTL), Chrome sin ventana, 1920 × 1080.

## Pruebas

| Suite | Resultado |
|---|---|
| `npm --prefix source test` | 1991 de 1992 (falló una; la suite se pasó unos minutos antes de estas medidas) |
| `npm --prefix servidor test` | 149 de 149 |
| Solas, `boceto.test.ts` y `cuerpo.test.ts` (las dos pruebas de tiempos) | 19 de 19, con carga 7,1 |

Las dos pruebas de tiempos que fallan a ratos con la máquina cargada («la hoja más cargada se compara en menos de 50 ms» y «se monta en tareas cortas») pasan solas.

## Peso

`assets/estrato-VistaCalle.js` comprimido con gzip: **312705 bytes**.

## Fotogramas por segundo (escenas `pintar` y `andando`, 5 s cada una)

La máquina la compartían otras sesiones y los fps cambian mucho con la carga. Van las tres pasadas; `antes-fps.json` es la **pasada 3**, la menos cargada.

| Pasada | Carga (1 min, antes y después) | Escena | fps | Fotograma p50/p95/p99 (ms) | JS p50/p95 (ms) | GPU p50/p95 (ms) | GPU (MHz) | GPU a plena frecuencia p50/p95 (ms) | Patrón de CPU (ms) | Dibujos | Triángulos |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 11,4 y 16,7 | pintar | 7,92 | 133,2/166,7/249,9 | 25,1/64 | 87,15/90,98 | 105 | 4,69/4,9 | 358,4 | 250 | 1591k |
| 1 | 11,4 y 16,7 | andando | 24,66 | 33,4/50/50,1 | 7,8/9,2 | 31,6/36,32 | 283 | 4,59/5,27 | 64,8 | 256 | 2201k |
| 2 | 16,7 y 11,6 | pintar | 23,75 | 33,4/50,1/66,7 | 6,3/8,6 | 30,14/34,16 | 335 | 5,18/5,87 | 60,7 | 268 | 1840k |
| 2 | 16,7 y 11,6 | andando | 27,26 | 33,3/50/50,1 | 6,8/8,4 | 30,07/31,01 | 312 | 4,81/4,96 | 32,3 | 255 | 2201k |
| 3 | 10,7 y 7,4 | pintar | 39,94 | 16,8/33,4/33,4 | 3,2/6,6 | 17,5/20,65 | 621 | 5,57/6,58 | 26,2 | 250 | 1589k |
| 3 | 10,7 y 7,4 | andando | 57,24 | 16,7/16,8/33,4 | 2,9/5,6 | 11,84/16,86 | 1630 | 9,9/14,09 | 25,9 | 240 | 2000k |

Sin errores de página (comprobado en el JSON de la pasada 3) y sin programas compilados jugando. Tareas de más de 50 ms: 36 en `pintar` de la pasada 1 (máx. 180 ms); 0 en las demás.

Para comparar al final: mirar el patrón de CPU y los MHz junto a los fps, y repetir varias veces. Los dibujos y triángulos dependen mucho menos de la carga.

## Memoria (300 s jugando)

Carga al empezar 6,8; al acabar 1,4. Sin errores de página.

| Segundo | Montón (MB) | Geometrías | Texturas | Programas |
|---|---|---|---|---|
| 0 | 121,3 | 286 | 26 | 65 |
| 30 | 121,0 | 292 | 28 | 65 |
| 60 | 121,1 | 292 | 29 | 65 |
| 90 | 121,2 | 292 | 29 | 65 |
| 120 | 121,3 | 292 | 29 | 65 |
| 150 | 121,2 | 293 | 29 | 65 |
| 180 | 121,3 | 293 | 29 | 65 |
| 210 | 121,2 | 293 | 29 | 65 |
| 240 | 121,6 | 293 | 29 | 65 |
| 270 | 121,3 | 293 | 29 | 65 |
| 300 | 121,7 | 293 | 29 | 65 |

## Comandos para repetirlo

Desde la raíz de la copia (`/home/ken/Desktop/html/urban-sticker-extintor`). Puertos por defecto del guion: 8830 (web) y 9330 (CDP); si están ocupados, `PUERTO=` y `PUERTO_CDP=`.

```bash
ccres comprobar puerto:8830 && ccres comprobar puerto:9330
ccres reservar puerto:8830 --hasta 1h --motivo "medidas extintor"
ccres reservar puerto:9330 --hasta 1h --motivo "medidas extintor"

uptime
node source/herramientas/rendimiento.mjs --escenas pintar,andando --salida $PWD/docs/superpowers/plans/capturas-extintor/antes-fps.json
uptime
# La memoria necesita --experimental-strip-types (Node 22.13): sin él falla con ERR_UNKNOWN_FILE_EXTENSION al importar compacto.ts.
node --experimental-strip-types --disable-warning=ExperimentalWarning source/herramientas/rendimiento.mjs --memoria 300 --salida $PWD/docs/superpowers/plans/capturas-extintor/antes-memoria.json
uptime

ccres liberar puerto:8830
ccres liberar puerto:9330

gzip -c assets/estrato-VistaCalle.js | wc -c
npm --prefix source test
npm --prefix servidor test
cd source && node --test --experimental-strip-types --disable-warning=ExperimentalWarning src/test/boceto.test.ts src/test/cuerpo.test.ts
```
