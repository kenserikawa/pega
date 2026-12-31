# La regla de la calle: resultado

Rama `calle`, en local, encima de `vertical` (a3cdfe8). Sin push y sin desplegar. 31 de diciembre de 2026.

**De donde puedes acabar, puedes volver a la calle.**

## Qué hay

| Pieza | Dónde | Estado |
|---|---|---|
| Detector de huecos y de tejados sin vuelta | `source/datos/huecos.ts`, `datos/lib/huecos.ts`, `datos/lib/montarHuecos.ts`; `npm --prefix source run datos:huecos` | Hecho. Escribe `source/src/calle/huecosMalasana.ts` y sale con error si queda algo |
| Patios tapados al montar el mundo | `src/calle/huecos.ts` (`tapar`), aplicado en `VistaCalle.tsx` al cargar la zona | Hecho: 1.437 patios |
| Claraboya dibujada | `grafico.ts` (cristal), `aristas.ts` (marco y raya de brillo, desde el aire); color `CLARABOYA` en `paleta.ts` | Hecho: 1.038 patios la llevan; en los otros 399 no cabe una de 1,2 m |
| Escalera de mano entre tejados | `vertical.ts` (`ponerManos`), dibujada con las de incendios y marcada en los mapas | Hecha y probada en un barrio de prueba. **Hoy Malasaña no necesita ninguna** |
| Red de seguridad | `escena.ts` sobre el `desatascar` que ya había; regla en `huecos.ts` (`pasoRed`); ajustes en `calle.red` | Hecha: 3 s, aviso y contador |
| Mapa de revisión | `?huecos=1` y `?huecos=antes`; `revision.ts`, `RevisionHuecos.tsx` | Hecho |
| Excepciones | `source/datos/huecos.json` (hoy, `{}`) | Hecho: `dejar` y, en tejados, `salida` |

`assets/zonas/malasana.json` no cambia ni en una coordenada: las tapas se añaden al barrio ya cargado, detrás de sus edificios, y `datos/recintos.ts` sigue viendo el barrio sin tapar. No se han tocado `mover`, `libre`, `RADIO`, `jugar()`, `casas.ts`, `trazos.ts`, los recintos ni las rejas, lo guardado ni el servidor. Sin dependencias nuevas (los contornos se hacen con `clipper-lib`, que ya estaba para los datos), sin texturas, imágenes ni audio. Sin animaciones nuevas.

## Lo que no era como decía el encargo

El encargo daba por hecho que se sube a cualquier tejado. En `vertical` no es así, y eso cambia el tamaño del problema:

- Solo se sube por **8 escaleras de incendios y 3 cornisas**. Desde ellas se llega, trepando bordes de 2 m y cayendo menos de 9,6 m, a **53 tejados** de 10.999. De los 53 se vuelve.
- Por eso, de los tejados, hoy no había nada que arreglar: **0 escaleras de mano**. Arreglar los ~2.000 tejados hundidos del barrio habría pedido entre 1.200 y 1.660 escaleras para sitios a los que no se puede ir. Lo decidiste el 31-12: **patios ya, tejados según se abran**.
- Lo que sí hacía falta eran los patios: al caer o colgarse por una fachada interior se acababa en ellos.

## Cifras

Del generador, con `huecos.json` vacío:

| | |
|---|---|
| Huecos que ve la rejilla (0,5 m) | 1.599 |
| No lo eran: tienen un paso que la rejilla no ve (comprobado a pasos de 12 cm) | 11 |
| Trozos que van con otro mayor | 151 |
| **Patios sin salida** | **1.437**, 51.489 m² pisables |
| Tejado nuevo | 63.459 m² (las tapas llegan hasta las fachadas) |
| Patios sin ningún tejado con vuelta al lado (se tapan a la altura del más bajo) | 32 |
| Tejados a los que se llega, antes y después de tapar | 53 → 67 |
| Tejados sin vuelta, antes y después | 0 → 0 |
| Escaleras de mano | 0 |
| **Quedan** | **0 huecos, 0 tejados** |

Los diez mayores, para que decidas si alguno se **deja** (son patios grandes de verdad; con `?huecos=1&hueco=<n>` se ve cada uno):

| n | m² | centro (x, z) |
|---|---|---|
| 1 | 4.966 | −454,5, −380,5 (probablemente el Conde Duque) |
| 2 | 4.533 | −223,5, −250 |
| 3 | 2.120 | −260, −179,5 |
| 4 | 2.079 | −188, −320,5 |
| 5 | 2.011 | −123, −463 |
| 6 | 1.871 | −132, 103,5 |
| 7 | 1.218 | 256, −163,5 |
| 8 | 785 | −393, −446,5 |
| 9 | 701 | 44,5, 76,5 |
| 10 | 654 | −21,5, −135 |

Tapados quedan como azoteas enormes y lisas. Si prefieres que alguno siga siendo patio, se marca `dejar` en el mapa de revisión, y entonces la regla la sostiene solo la red de seguridad.

### Peso

| Fichero | Antes | Ahora | Con gzip |
|---|---|---|---|
| `assets/estrato-VistaCalle.js` | 894.696 | 905.619 | 329.226 → 333.348 |
| `assets/estrato-huecosMalasana.js` (nuevo) | — | 153.887 | 51.191 |
| `assets/estrato.css` | 50.027 | 51.158 | 10.655 → 10.941 |

**+56 KB con gzip.** Las tapas van en su trozo, que se pide a la vez que la zona. No lo aceptaste de antemano: si es mucho, las claraboyas son 6 KB y lo demás son los contornos, que se pueden simplificar.

## Mapa de revisión

`?huecos=1`, en la vista aérea:

- Huecos en ámbar translúcido y tejados sin vuelta en rojo. Los 40 huecos mayores llevan sus m² a la vista; los demás, al tocarlos (1.437 rótulos no se leen). Los tejados llevan su altura.
- Arriba, «sin salida: N huecos · M m² · T tejados», y debajo cuántos se han tapado, las escaleras de mano y el contador de la red.
- Tocar uno lo elige (amarillo) y deja marcarlo `dejar`, `tapar a mano` o `dar salida`. Lo marcado se guarda en `localStorage`, en `estrato.v2:<ruta>:huecos`, que es la única clave nueva.
- «copiar JSON» copia todo lo marcado, junto con lo que ya había en `huecos.json`: se pega entero en `source/datos/huecos.json` y se ejecuta `npm --prefix source run datos:huecos`.
- `?huecos=1&hueco=<n>` va al hueco n. `?huecos=antes` enseña el barrio sin tapar.

Lo que hace hoy cada marca en el generador:

| Marca | En un hueco | En un tejado |
|---|---|---|
| `dejar` | No se tapa | No se le pone escalera de mano |
| `tapar` | Lo de siempre; sirve para deshacer un `dejar` | — |
| `salida` | **Nada todavía** (ver abajo) | Se da por abierto: el generador le busca una escalera de mano a un tejado con vuelta, y si no hay ninguno al lado, falla y lo dice |

## Red de seguridad

Ya existía media: `desatascar`, que al guardar movía en silencio a quien estaba quieto donde no cabía. Ahora:

- Apartar de una pared, o sacar a quien ha quedado dentro de un edificio, sigue siendo al momento y sin aviso, como antes.
- Sacar de donde se cabe pero no hay salida espera **3 s**, avisa («De ahí no se podía salir: estás en la calle más cercana.») y **cuenta**. Antes era al momento y en silencio.
- La primera vez hay que estar quieto mientras se mira, como antes; una vez que se sabe que no hay salida, saca aunque se den vueltas. **Quien no pare de moverse en ningún momento no sale**: lo fijan dos pruebas que ya había (`cogidoColgado.test.ts`) y no las he cambiado.
- El contador vive en memoria y se ve con `?huecos=1`. Cada vez que suba de 0 hay un sitio que el detector no vio.
- No salta con policía detrás, avisos en marcha, en bici, colgado, trepando ni pintando: serviría para escapar.

## Límites del método

- **La rejilla es de 0,5 m.** Lo que mide menos puede no verse como hueco o verse como dos. Los contornos sí son exactos (se sacan del suelo libre con Clipper), y los 11 «huecos» con paso real se descartaron andando a pasos de 12 cm.
- **El grafo de tejados simplifica.** Dos tejados «se tocan» si están a 0,38 m o menos; se sube si la diferencia es de 2 m o menos y se baja si es de menos de 9,6 m. No sabe de carreras con salto (el juego sí: llega algo más lejos) ni de la cuerda. Por eso la comprobación que manda no es el grafo sino la del juego: una prueba recorre con `desatascar`, que es lo que usa la red, lo alto de las 8 escaleras y los tejados de sus islas, y no encuentra ninguno sin vuelta.
- **La cuerda no se cuenta como llegada.** Colgarse solo se ofrece donde el pie da a la calle con salida, así que no lleva a patios. Si eso cambia, hay que añadirla al detector.
- **Mirar un tejado grande sin salida cuesta**: 0,4–1,5 s de cuentas, que a 2 ms por fotograma eran hasta 13 s. Pasados los 3 s la red mira con más prisa (8 ms por fotograma). En un caso real, por tanto, puede tardar algo más de 3 s en saltar.
- **`dar salida` en un hueco no hace nada todavía.** Dejar un patio abierto y darle salida pide una escalera desde su suelo, que hoy no existe. Si quieres patios abiertos con salida, es trabajo aparte.
- **La policía no usa las escaleras de mano** ni el helicóptero las corta: van en una lista aparte. Cuando haya alguna, subir por ella será una forma de dejarlos atrás; habrá que ver si es demasiado.
- `herramientas/trampas.ts`, la herramienta que ya había para buscar trampas, no se ha pasado sobre el barrio tapado.

## Capturas

En `capturas-huecos/`, del 31 de diciembre, en Chrome sin ventana sobre la web compilada (`node herramientas/captura.mjs <pasos.json>`, nueva). La de 390 × 844 es emulación de móvil con toque, no un móvil.

| Qué | 1280 × 800 | 390 × 844 |
|---|---|---|
| Mapa, antes (`?huecos=antes`) | [ver](capturas-huecos/mapa-antes-1280x800.png) | [ver](capturas-huecos/mapa-antes-390x844.png) |
| Mapa, después (`?huecos=1`) | [ver](capturas-huecos/mapa-despues-1280x800.png) | [ver](capturas-huecos/mapa-despues-390x844.png) |
| El hueco 10 elegido (`&hueco=10`) | [ver](capturas-huecos/mapa-hueco-10-1280x800.png) | [ver](capturas-huecos/mapa-hueco-10-390x844.png) |
| Patio grande tapado, de cerca (de pie en la tapa del hueco 10) | [ver](capturas-huecos/patio-tapado-1280x800.png) | [ver](capturas-huecos/patio-tapado-390x844.png) |
| La misma manzana desde la calle | [ver](capturas-huecos/fachada-desde-la-calle-1280x800.png) | [ver](capturas-huecos/fachada-desde-la-calle-390x844.png) |
| Red de seguridad: en un tejado sin salida | [ver](capturas-huecos/red-de-seguridad-antes-1280x800.png) | [ver](capturas-huecos/red-de-seguridad-antes-390x844.png) |
| Red de seguridad: ha saltado, con el aviso y el contador a 1 | [ver](capturas-huecos/red-de-seguridad-1280x800.png) | [ver](capturas-huecos/red-de-seguridad-390x844.png) |

**Faltan las del tejado bajo con escalera, subiendo y bajando**: no hay ninguna escalera de mano en Malasaña que fotografiar. Para provocar la red hubo que poner al jugador, con una partida guardada a mano, en un tejado al que no se puede subir.

## Pruebas

Pasadas el 31 de diciembre, solas, con la web recién compilada:

- `npm --prefix source test`: **2.117 de 2.117**.
- `npm --prefix servidor test`: **150 de 150**.

Nuevas: 11 en `datos/test/huecos.test.ts` (rejilla, contornos, tapar, `dejar`, `salida`, escaleras de mano, y Malasaña: el módulo generado es el que calcula el generador, no queda nada y las tapas son válidas) y 7 en `src/test/huecos.test.ts` (el barrio cargado no cambia, una tapa no tiene fachada, claraboyas, la regla de la red, la red a 0 en Malasaña y la escalera de mano). `recintos.test.ts` y `mundo.test.ts`, sin tocar.

Una pasada anterior dio 3 fallos, los tres míos: dos pruebas antiguas fijaban que a quien queda dentro de un edificio se le saca al momento y que a quien se mueve se le deja, y mi primera versión de la red no lo respetaba. Corregí el código, no las pruebas.

No hay comprobación de tipos en el repositorio (`tsc` no está instalado): lo que hay son las pruebas y la compilación de esbuild.

## Lo que falta

- Que lo juegues: caer a un patio ya no se puede, y conviene ver cómo quedan las azoteas grandes.
- Decidir qué patios grandes se dejan.
- Medir fps: son 1.452 tejados más que dibujar, con sus líneas desde el aire. No está medido, ni en el portátil ni en el móvil.
- El móvil de verdad.
- Al saltar la red, la cámara puede quedar pegada a una pared hasta que te mueves (se ve en la captura).
- En `mundo.ts` solo se ha añadido un campo al tipo `Mundo` (`manos`); `mover`, `libre` y `RADIO` están como estaban.
- Pasar `trampas.ts` sobre el barrio tapado.
