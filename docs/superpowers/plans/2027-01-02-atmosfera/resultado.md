# Atmósfera de la calle: pavimento, grano y prueba de noche. Resultado

1 de enero de 2027. Rama local `atmosfera`, desde `b257399` (`main` al empezar), sin push ni desplegar. Sin dependencias, texturas, luces ni datos nuevos.

## Qué hay

- **Adoquín** de 20 × 10 cm a soga en las calles peatonales y **losas** de 60 × 40 cm con la junta más clara en las aceras (`pavimento.ts`). Además, el canto del bordillo más oscuro y unas motas en la calzada y en su pintura.
- **La noche**, con `?noche=1` (`noche.ts`): otros colores en los mismos materiales y en las dos mismas luces, tinta clara, tres de cada diez ventanas encendidas y la luz de las 1.151 farolas (charco y resplandor).
- Desde el aire no cambia nada: la captura de la maqueta es **idéntica píxel a píxel** a la de antes, también con `?noche=1`.

## En qué se aparta del encargo

| Encargo | Hecho | Por qué |
|---|---|---|
| El dibujo, en `color_fragment`, antes de la luz | Después de la luz | Al sol las dos luces suman 1,42: un color claro oscurecido un 10 % se quema igual a blanco y el dibujo no se ve |
| Material propio para el bordillo, «no añade dibujos» | El mismo material; el canto se reconoce por su normal | El bordillo no es una malla aparte: se funde con la acera al trocear. Otro material serían hasta 16 dibujos más |
| Un dato por ventana, unos 0,5 MB | Ninguno | Sale del número de vértice (`gl_VertexID`): 0 MB |
| Charcos: 2.302 triángulos | 4.604, en un dibujo | Lleva también el resplandor del farol |
| (no estaba) | Lo pintado y lo pegado se aclaran de noche | El coral del bote salía granate. Ajuste `noche.pintado` |
| Las 124.647 ventanas en una malla | — | En el juego van en una por trozo de 200 m; no cambia nada |

Las hiladas siguen una sola dirección en todo el barrio, 13°, la que más se repite en sus calles. En las que van en otra, el adoquín queda en diagonal: alinearlo con cada calle pide un dato por vértice.

## Medido

| | Antes | Después | De noche |
|---|---|---|---|
| Dibujos con el mismo fotograma (Luna, móvil) | 215 | 215 | 216 |
| Programas compilados jugando, parado | 0 o 1 | 0 | 0 |
| Programas en total | 68 | 69–70 | 70–71 |
| Texturas nuevas | | 0 | 0 |
| `estrato-VistaCalle.js` | 978,9 KB (360,1 gzip) | 987 KB (363,2 gzip): +3 KB | lo mismo |

`metrics/metricas.js` y `panel/panel.js` también se recompilan: llevan dentro `ajustes.ts`.

**Coste en la tarjeta** (`herramientas/atmosfera-ab.js`, `ab.txt`): la misma página y el mismo fotograma congelado, alternando el material de antes y el de ahora. Pasada de color, en ms, decil más rápido:

| | Antes | Pavimento | Noche |
|---|---|---|---|
| San Bernardo, móvil, de frente | 3,90 | 3,96 | 3,90 |
| San Bernardo, móvil, mirando al suelo | 3,75 | 4,09 | 3,92 |
| Luna, móvil, de frente | 4,90 | 5,29 | 5,60 |
| Luna, móvil, mirando al suelo | 8,79 | 8,55 | 9,13 |
| Luna, ordenador, de frente | 14,87 | 14,31 | 15,74 |
| Luna, ordenador, mirando al suelo | 16,08 | 17,75 | 17,54 |

El peor caso es mirar al suelo a 1920 × 1080: +1,7 ms con el pavimento y +1,5 de noche en esta tabla, con la tarjeta ocupada por otras sesiones. Las medidas varían: la mediana de las diferencias fue de +2,1 y +3,0 ms en esta misma pasada, y de +0,3 a +0,8 en dos anteriores. De frente, y en la pantalla de móvil, casi siempre queda por debajo de medio milisegundo. En la noche de Luna en el móvil llega a +0,7.

**Ojo con los JSON de antes y después**: el ordenador iba con batería y con otras sesiones usando la tarjeta (de 400 a 1.900 MHz entre medidas). Sirven para dibujos, triángulos, memoria y programas, no para comparar tiempos.

**Sin medir**: un móvil de verdad. «Móvil» es la pantalla y la CPU frenada, con la tarjeta de este portátil. La descarga sale del tamaño de los ficheros, no de `medir.mjs`.

**Pruebas**: 2.345 de 2.347 en la pasada completa. Fallan las dos de tiempos que ya fallaban en `b257399` con la máquina cargada («se monta en tareas cortas» y «la hoja más cargada se compara en menos de 50 ms»); solas, pasan. `despeje.test.ts` cambia: exigía que el suelo no tuviera sombreador propio y ahora comprueba que no lleva el corte del despeje. `rendimiento.mjs` no arrancaba en `main` (dos trozos con el mismo nombre): va con el mismo arreglo que la rama `vida-calle`, y ahora hace fotos de la portada, la persecución y pintar.

## El cambio de día a noche (2 de enero)

En la pausa, «Hacer de noche» y «Hacer de día» (`barrido.ts`). Una foto de la calle como estaba se queda encima y se borra de arriba abajo en 1,4 s, con el borde difuminado, mientras debajo ya está la otra: la calle no se dibuja dos veces. El menú de la pausa no se mueve ni se esconde (Ken): solo cambia la calle de detrás, que en el móvil se ve poco. Con «Reducir movimiento», de golpe. Se recuerda en una clave nueva, `estrato.v2:<ruta>:noche`. Está en la tapa y no en Ajustes porque esa página cubre la pantalla entera.

Medido con `herramientas/barrido-medida.js` (Chrome con la tarjeta del portátil y otras sesiones abiertas), lo que tarda en salir cada fotograma durante el cambio:

| | Mediana | p95 | El peor, primer cambio | El peor, los tres siguientes |
|---|---|---|---|---|
| Ordenador | 16,7 ms | 16,7–33,4 | 117 ms | 83, 50 y 33 ms |
| Móvil (pantalla y CPU frenada) | 16,7 ms | 16,7–16,8 | 33 ms | 33, 33 y 17 ms |

No se compila ningún programa al cambiar: el de las farolas se prepara en la carga también de día. Sin medir en un móvil de verdad.

## Capturas

- `web/`: la web compilada, en San Bernardo, a 1280 × 800 y 390 × 844: antes, después y de noche.
- `antes-luna/`, `despues-luna/`, `noche-luna/`: el adoquín de la calle de la Luna, en el mismo sitio.
- `antes/`, `despues/`: Alberto Aguilera, andando por San Bernardo y la maqueta desde el aire.
- `noche/`: farolas, pintar (con la marca amarilla), la policía y la maqueta.

## Para afinar (`atmosfera`, en `ajustes.ts`)

`pavimento: false` lo quita entero. Por suelo: `pieza`, `junta`, `cara`, `varia`, `oscuraJunta`, `salteado` y `canto`. `seVe`: a cuántos píxeles se pierde. De noche: `cielo`, `luna`, `ventanas`, `pintado`, `reflejo`, `charco`, `resplandor` y `lejos`. Los colores, en `DIA` y `NOCHE` de `paleta.ts`.

## Decisiones para Ken

1. **¿Losas lisas en los bordes de la calle peatonal?** Voto: ahora no; el adoquín de lado a lado ya la cambia.
2. ~~¿La noche como interruptor en Ajustes?~~ Ken lo pidió el 2 de enero, con un barrido de arriba abajo. Ver «El cambio de día a noche».
3. **¿Losas en todo el barrio?** Voto: sí; son discretas y es la misma malla.
