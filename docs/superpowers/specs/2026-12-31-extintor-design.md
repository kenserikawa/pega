# Extintor de pintura: encargo y decisiones

Encargo pegado por Ken el 31-12-2026 («Extintor de pintura · Pega»). Aquí van sus partes normativas, las ocho decisiones de Ken y las correcciones que salieron al leer el código de `vertical` (84d8df0). Lo descriptivo del encargo («lo que hay hoy») se sustituye por el apartado «Lo comprobado», que es lo que vale donde difieran.

## Reglas de la casa

- Rama local `extintor`, desde `vertical` 84d8df0. Sin push, sin desplegar, sin dependencias nuevas, sin texturas, imágenes ni audio descargado.
- Lo guardado no cambia: `estrato.v2:<ruta>:*` y `agua.silencio` siguen como están.
- Valores en `ajustes.ts`, colores en `paleta.ts`.
- Geometría bit a bit donde no se toca.
- Con «reducir movimiento» (`sinMovimiento()`), sin animaciones nuevas.
- Si algo obliga a cambiar cómo se lee la calle, parar y preguntar.
- Al cerrar: README, nota en `docs/superpowers/plans/2026-12-31-extintor-resultado.md`, capturas en `docs/superpowers/plans/capturas-extintor/`, web recompilada (`cd source && npm run build`), y `npm --prefix source test` y `npm --prefix servidor test` en verde.

## Los tres objetos

Sin huecos de inventario nuevos: los espacios son los 6 de la mochila de hoy y el extintor no entra en ella.

- **Válvula de aire**: 1 espacio. Latón, 8 cm.
- **Bote de pintura**: 2 espacios, la munición. Cilindro de r 45 mm y 24 cm (cabe en la caja de 0,319 m).
- **Extintor vacío**: 0 espacios; se lleva colgado. Es el pesado.

Dónde salen: la válvula, junto a los 10 portones de garaje y en los recintos vallados; el extintor, en portales y en las calles más estrechas (`calle.ancho`); los botes, por la acera como las latas pero más raros (2 a la vez, uno cada 8 s). Se cogen como las latas: al pasar a 0,7 m y, si no caben, se quedan. En amarillo y negro (el extintor, desde que Ken lo jugó, rojo y con un aro amarillo en el suelo). Que el extintor salga cerca de paredes que se puedan pintar.

## Montaje, recarga y peso

- Extintor vacío + válvula, de pie y quieto, 2,5 s (`AJUSTES.extintor.montaje`): ya es extintor de pintura.
- 1 bote = 40 m de trazo; caben 2 (80 m); recargar son 4 s quieto. Los metros se gastan con lo que mide el trazo (`puntos`), no con el tiempo.
- Tres estados y ninguno más: `suelto` (en la calle, donde lo dejas), `cargado` (colgado, manos libres), `equipado` (en las dos manos, pintando). Los dos últimos bloquean bici y patinete, con aviso.
- Con el extintor encima no se pinta con la lata: se deja en el suelo y se recoge luego. En el suelo no se guarda al cerrar la pestaña: es de la sesión.

## Chorro, altura y piezas de pared

- Alcance vertical: 8 m sobre la acera. Pieza de hasta 6 m de alto, y hasta 6 × 6 m si el tramo la da entera, siempre bajo el alero.
- El `y` de la pieza sale del punto donde cae el chorro (`pieDe(tramo, s)` más la altura del impacto), nunca de una constante.
- Pintar alto encima de una pieza de abajo no la retoma: el «mismo sitio» mira la altura.
- Estilo propio: cono mucho más ancho, el doble de motas por punto, chorretones que bajan y bordes sucios. Con «reducir movimiento», los chorretones salen ya puestos.
- Los topes que se mueven se miden: trazo, coste de preparar y píxeles por hoja (`pxDe(medidas)`, tope 1,6 Mpx en `ajustes.ts`). Las piezas de hoy dan 1024 × 768 bit a bit. En el reparto de `Piezas`, una alta cuenta como dos.
- El trazo en curso no puede recalcularse entero con 6 m: o se corta en trozos (`Corte`) o `rociar` sigue desde el último punto.
- Ruido: los testigos reaccionan antes y una pieza de extintor terminada es un escalón entero de calor.
- Medido con `herramientas/rendimiento.mjs`, antes y después: mismos fps y memoria; peso en gzip de `estrato-VistaCalle.js`, comparado.

## Pruebas pedidas

- `extintor.test.ts`: los tres estados y que ninguno de los dos de llevarlo deja montar; el montaje consume la válvula; un bote da 40 m y otro se niega si está lleno; espacios (válvula 1, bote 2, lata 1) y que con 6 no cabe uno más; alcance a 8 m y no a 9.
- `extintorAlto.test.ts`: el `y` sale del impacto; la zona alta cabe bajo el alero; dos piezas con la misma `s` y distinta altura ni se pisan ni se roban el sitio.
- `piezas.test.ts`: 2 × 1,5 sigue siendo 1024 × 768 y una alta no pasa del tope.
- `marcas-comun.test.ts` y `graffiti.test.ts`: un `y` de 8 y un `alto` de 6 pasan en navegador y servidor.

## Capturas

A 1280 × 800 y 390 × 844: la válvula en un garaje, el extintor en un portal y los botes en la acera; el montaje; el aviso con la bici al lado; el chorro a 6 m desde la acera; la pieza alta al recargar, a la misma altura; fps con `?medir=1`.

## Lo que no se toca

`jugar()` y su contrato. La física de la mochila (`AJUSTES.mochila`, `avanzarLatas`) y la geometría de la lata. `castigado`. La zona de siempre (2 × 1,5 a 3 × 1,9) y todo lo pintado con la lata, al milímetro. `comun/marcas.ts` solo se ensancha. El worker va con la web el mismo día que se suba el tope.

No entra: tienda; perseguir a quien escriba su `y` a mano (se dice en la nota).

## Decisiones de Ken (31-12, preguntadas)

1. La rama sale ya, sobre `vertical` en local; se vuelve a unir cuando `vertical` cierre.
2. El extintor no entra en la mochila; va colgado.
3. Cámara al pie de la pared: se pinta lo que entra en el encuadre, que sube y baja contigo. **Cambiada por Ken el 31-12, tras jugarlo**: se pinta desde lejos (hasta 8 m), con la cámara abierta en tercera persona si hay sitio detrás y en primera persona, con una mano y el tubo, si no.
4. Alcance de 8 m y pieza de hasta 6 m de alto.
5. Un bote son 40 m y caben 2.
6. Llevarlo quita bici, patinete y sprint, y se anda al 85 %.
7. Válvula en garajes y recintos, botes en la acera; sin inventar gasolinera.
8. Una pieza alta cuenta como una pieza para la racha y la obra.

## Lo comprobado en `vertical` (corrige al encargo)

- El `y` ya admite hasta `AJUSTES.vertical.topeY` = 150 (`esSitioPieza`); el freno de los 6 m es `cabeEnPieza` (`alto > AJUSTES.zona.altoMax`, `ancho > 3`, `grosor > 110`).
- `seSolapanEnAlto` ya existe y `zonaParaPintar` ya mira la altura (zonas.ts:141-144).
- `VERSION` del protocolo: 7 en `vertical`.
- No existe aviso de «bájate» al pintar montado: `Escena.crear` te baja sola. El bloqueo de rodar va en `Escena.usarBici`.
- Una pieza a mano alzada no cuenta hoy para racha, obra ni calor: solo los bocetos terminados (`alDejarPieza`). Que la alta cuente es código nuevo.
- `aPieDeCalle` mira el centro (`sitio.y < 3.2`): una alta de 6 m dejaría de estarlo.
- Recintos: 22, no 8. Vados: 10, con `p` en la fachada.
- No hay API pública para subir el calor (`ponerCalor` es privado).
- `rendimiento.mjs` ignora `--escenas` si se pasa `--memoria`: son dos lanzamientos.
- Para pintar se exige `latas > 0` en `sePuede` (VistaCalle.tsx:1222) y en `empezarACrear` (:902).
