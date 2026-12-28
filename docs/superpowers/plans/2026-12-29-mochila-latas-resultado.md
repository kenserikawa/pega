# Mochila de latas: resultado

Rama `mochila`, desde `9f03f23`. Sin push, sin publicar, sin dependencias, texturas ni audio.

## Cambios sobre el encargo (los pidió Ken por el camino)

- Las latas no asoman por la mochila. Cuando cambia cuántas hay, la parte de atrás se transparenta 2 s y se ven dentro.
- Se acumulan: hay latas por la calle, caben 6 y las que sobran se caen.
- Con física de verdad (choques), no muelles sueltos: las de abajo se mueven menos, y corriendo rebotan un poco entre ellas.
- Hasta arriba, corriendo o saltando, se sale una. Para verlo venir, la mochila se transparenta también en ese caso.

Quedan anulados del encargo original: que asomen de pie, que ninguna se caiga y que no haya inventario nuevo.

## Antes y después

| | Antes | Después |
|---|---|---|
| Tests | 1022 de 1023 (falló uno de tiempo con la máquina cargada; suelto, pasa) | 1059 de 1059 |
| `estrato-VistaCalle.js`, gzip | 164.038 B | 169.168 B (**+5,1 KB**; el límite era de unos 4) |
| Dibujos en el mismo fotograma, mochila cerrada | 56 | 56, y 58 si hay latas de la calle a la vista |
| Dibujos, mochila abierta | 56 | 59 (+3) |
| Física de las latas | – | 0,02 ms con 2 y 0,15 ms con 6 en Node; 0,4 ms de media en el navegador con 5 y la máquina cargada. Solo con la mochila abierta |
| Programas compilados jugando | 0 | 0 |

**Fps**, alternando con y sin en la misma página (390 × 844), con la mochila siempre abierta y 5 latas, que es peor que el juego normal: 30,4 con y 30,1 sin; 31,8 con y 29,8 sin. No hay diferencia medible. La máquina tenía carga ajena (entre 11 y 18), así que el valor absoluto no sirve; con menos carga y la versión anterior de muelles eran 60 y 60.

**Carga**, 3 parejas con CPU 4×, medidas con la versión de muelles (1,5 KB menos que la final). Mediana de la primera visita: 4,5 s antes y 4,3 s después; con red lenta, 7,9 s antes y 7,3 s después. Hay medidas sueltas disparadas (hasta 20 s) por la carga ajena: solo dicen que no se nota un empeoramiento.

**Si el peso importa más**: los muelles sin choques bajan a +3,6 KB, pero no chocan de verdad.

## Sonido

Con 0 o 1 lata suena solo la suela; con 2, el golpe de siempre; con 3 o más, uno algo más lleno. Un golpe al parar de correr o al caer de un salto, con 2 o más. Al coger una suena el de guardar, y al dar en el suelo, el de rodar.

## Reducir movimiento

Las latas están siempre quietas y colocadas, la mochila se abre y se cierra sin fundido y no hay golpe al asentarse. El sonajero se queda. La que se cae aparece ya en el suelo. La regla de ir hasta arriba vale igual.

## Capturas (`capturas-mochila/`)

- `antes.png`, `cerrada-3.png`: cerrada es la de siempre.
- `abierta-6-4-1-0.png`: abierta con 6, 4, 1 y ninguna.
- `corre-para-salta-cae.png`: corriendo y al parar con 3; en el aire y al caer con 2.
- `entra-corre-y-se-cae.png`: entra una, corre con 6, se sale una.
- `lata-en-la-mano.png`: saca, pinta, guarda y guardada.
- `latas-en-la-calle.png`, `no-cabe-y-se-cae.png` (esta, de la versión de muelles).

## Sin comprobar

- Móvil real, Safari y cómo suena (se midió la onda, nadie lo ha oído).
- La dificultad: con hasta 6 latas para tirar a la policía, en vez de 3, el juego es más fácil. No se ha jugado ni equilibrado. Se ajusta en `latas.caben`, `latasCalle.aLaVez` y `mochila.aguanta`.

## Fuera a propósito

- Las latas de la calle no salen en el minimapa ni se guardan entre visitas.
- En los escaparates la mochila sale siempre cerrada.
- Fallo que ya estaba en main, sin tocar: con «reducir movimiento», al salir de pintar la lata de la mano se queda flotando junto a la pared (`Lata.guardar(true)` no la esconde).
