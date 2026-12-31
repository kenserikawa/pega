# Las skins: resultado (31-12-2026)

Rama `skins`, en local, desde `main` (`87f3989`). Sin push ni despliegue, sin dependencias nuevas, sin imágenes ni audio. No hay migración y el código del worker no cambia.

## Las cinco decisiones

Ken pegó el encargo sin contestarlas, así que van **con el voto que traía cada una**. Las cinco se cambian sin rehacer nada, y siguen siendo suyas:

1. **Los escalones**, con esos números: `toy`, 1 pieza; `biter`, 5 piezas; `clean`, racha de 5; `fresh`, racha de 10; `king`, una obra cerrada. Están en `AJUSTES.skins`.
2. **Las 24 de una vez.**
3. **Lo bloqueado se ve**, apagado, con el candado y lo que falta.
4. **Se abre sin cuenta y sin `pago`.**
5. **Aviso al desbloquear**, con el nombre de lo nuevo.

Después de verlo, Ken corrigió la interfaz dos veces (31-12). Primero: **no va en un «armario» dentro de los ajustes, sino en la Home y en opciones.** Y luego, al verlo como página del cuaderno: **el cuaderno no es parte del menú para editar al personaje; no se abre en el menú, se enseña de otra forma.** Así que la ropa es un panel propio.

## Qué hace

- **24 skins en siete partes**: gorro (7), mochila (3), extra (3), torso (3), piernas (3), cadena (3) y macuto (2). El catálogo, con nombre y rareza, en `comun/skins.ts`, sin Three.
- **Se ganan jugando y no se guarda nada nuevo.** `calle/skins.ts` saca lo hecho de lo que ya había: `racha.contadas.length`, el mayor de `racha.record` y `perfil.record`, y las obras cerradas. Cero columnas, cero mensajes.
- **«Ropa»**: un botón en la tapa del menú del principio y en la de la pausa, y otro en «Ajustes». Abre un panel propio (`Ropa`, en `Libro.tsx`; la lista es `calle/Armario.tsx`) que sale en lugar de la tapa, en una sola caja (pedido por Ken: el muñeco y la ropa, el mismo cuadrante): a la izquierda, el muñeco de cuerpo entero con lo puesto, que se gira 360° arrastrándolo o con las flechas y se rehace al tocar algo; a la derecha, una fila de botones por parte, cada skin con su rareza. Lo bloqueado se ve a rayas, con el candado y «Racha 4 de 10»; tocarlo no cambia nada. «Volver» o Esc devuelven a la tapa. Sin animaciones. La palabra «armario» ya no sale en pantalla (el fichero y las clases de CSS sí se llaman así).
- **En el móvil** (menos de 720 px; Ken pidió mejorarlo): el muñeco, grande y arriba, y cada parte es una tira que se pasa de lado con el dedo, con lo puesto siempre a la vista. Así caben cinco partes sin bajar, en vez de dos.
- **Sin botón «Nada»** (Ken): tocar lo que llevas te lo quita, también si no lo has ganado; tocar otra cosa ganada, te la pone.
- **Calzoncillos** (Ken mandó la foto: bóxer blanco sembrado de corazones rojos): tela crema, porque el blanco es la piel y no se distinguiría, hasta medio muslo, y once corazones coral: cinco alrededor de cada muslo y uno detrás, en medio (pedido por Ken). No van más porque cada uno son 12 vértices y el peor caso queda en 3.990 de 4.000. Captura: `escritorio-6-calzoncillos`.
- **El giro** lo dibuja `Probador` (`retrato.ts`) con el renderer de la calle: monta el gemelo una vez y, al girar, hace un pase y una lectura de 376 × 640, como mucho uno por fotograma. En un Chrome sin tarjeta gráfica, 100–180 ms por dibujo (rehaciendo el retrato del expediente cada vez eran 1.136 ms); con tarjeta de verdad, sin medir. No gira solo: con «reducir movimiento» no cambia nada.
- **No es el cuaderno**: no tiene página ni pestaña en él, y `libro.ts` queda como en `main`; el cuaderno sigue abriéndose solo jugando. El botón de «Ajustes» cierra el cuaderno y saca el panel sobre la pausa.
- **Lo puesto** va en `estrato.v2:<ruta>:puesto`. Con cuenta y `pago`, además, a `perfiles.aspecto`, como antes; sin `pago` no se manda. El muñeco se viste en el sitio, al tocar el botón. Si la cuenta no lo guarda, se dice y el muñeco vuelve a lo que la cuenta sí tiene.
- **El aviso**: al terminar una pieza se compara lo hecho antes y después y, si cruza un escalón, sale «Ropa nueva: Gorra, Banderín y 5 más.». Si esa pieza además avanza la obra, va detrás del aviso de la obra, en la misma nota.
- **La ropa no son triángulos.** `torso` y `piernas` son colores sobre la malla de todos (`colorDeAtuendo`), una malla por par, cacheada en `Figuras.ropa`. La piel sigue blanca. Lo que cuelga sí son piezas: la capucha caída, los cordones y el bolsillo de la sudadera; la cremallera y el cuello del chándal; las solapas y los botones de la pana; y los cuatro corazones de los calzones, dos en cada muslo (el pantalón es corto, coral, y los corazones son geometría, no textura). Vaqueros y chándal de abajo son solo color.
- **`Muneco` guarda su malla lisa** y de ella salen los gemelos: los demás jugadores, la policía, el monumento y el retrato ya no heredan la ropa del jugador. Hay una prueba.
- **El retrato del expediente** sale vestido sin tocar nada suyo: ya montaba un `Puesto`.
- **El macuto** son piezas por fuera de la mochila: bolsillos a los lados y un rollo atado arriba. `Mochila`, `hueca()`, la física y `AJUSTES.mochila.caja` están bit a bit; una prueba comprueba que ninguna pieza del macuto entra en la caja de las latas.
- **`comprados`**, vacío (`SIN_COMPRAR`, en `calle/skins.ts`), al lado de las condiciones: es la puerta para la tienda. Hoy no vende nada.

## Lo que he decidido yo, por si no es lo que querías

- **El aspecto se escribe en tres letras si no se lleva nada de las partes nuevas**, y en siete si se lleva algo. Leer, se leen las dos. Así lo que ya hay en la base no cambia, la prueba del servidor sigue igual y quien tenga abierta la web anterior sigue viendo los gorros de siempre. El encargo decía «siete letras»; con una sudadera puesta lo son.
- **`king` cuenta la obra en cuanto se pinta su última calle**, sin esperar a pulsar «Otra obra»: `obra.numero` solo sube con ese botón, y el premio llegaría tarde (`obrasCerradas`, en `Libro.tsx`).
- **El orden dentro del gorro** es el que ya estaba guardado (Chistera es el 3 y Cono de obra el 4), no el de la lista del encargo: si no, a quien llevara una le saldría la otra. Pañuelo y Pasamontañas van al final.
- **Una regla de CSS fuera del encargo**: `.calle-libro-cerrado.calle-libro-oculto{background:none;pointer-events:none}`. En `main`, al abrir «Ajustes» desde la pausa, el velo de la tapa escondida queda por encima del cuaderno: lo tiñe de azul y se queda con los clics (probado: el interruptor de sonido tampoco respondía). Sin ella la ropa no se podía tocar desde la pausa. Entrando por «Cuaderno» y pasando a la pestaña no pasaba.
- **Lo que alguien ya llevaba y ahora no ha ganado** (una cuenta de pago con chistera) no se le quita: sale puesto y con candado, y puede quitárselo. No se le puede volver a poner hasta ganarlo.
- **Colores**: solo `paleta.ts` y los botes en todo lo nuevo. Las once de antes conservan sus cuatro colores propios (rojo, naranja, cartón y gris), que no he tocado.

## Lo que no entra

- **«Dominar una calle con tu crew»**: no hay dueño por jugador, solo por crew.
- **La trampa**: quien escriba el aspecto a mano en la base, o en la clave local, se lo pone. No se persigue.
- **El récord online en el aviso**: el aviso compara la racha local, que sube con cada pieza también online. El récord de la cuenta sí cuenta para lo que se puede poner.

## Para publicarlo

Web y servidor **a la vez**: leen el aspecto con el mismo módulo, y el servidor de antes no entiende siete letras (te verían sin nada). No hay migración: `perfiles.aspecto` ya admite hasta ocho letras, y con siete partes una novena sí la pediría (hay una prueba que lo mira).

## Peso

- El cuerpo: 12.508 vértices. Las once de antes siguen sumando 6.252 (comprobado en una prueba); las 24, 8.700.
- La más pesada sigue siendo el gorro de lana, 1.578. Ninguna nueva pasa de 624 (el pasamontañas).
- Con la más pesada de cada parte a la vez: 3.990 (3.954 antes de los calzoncillos de once corazones; calculado, y la prueba del tope pasa), bajo el tope de 4.000. El encargo daba 2.124 para «las tres más grandes» de antes; medido, eran 3.114 (gorro de lana, banderín y paloma), así que el margen real era menor del que parecía y lo nuevo cabe en 840.
- Web: `estrato-VistaCalle.js` y `estrato.css`, recompilados. Ningún fichero nuevo que servir.

## Pruebas

`npm --prefix servidor test`: 149 de 149. `npm --prefix source test`: **1.817 de 1.818; no he conseguido una pasada entera en verde.** En cada una de las tres pasadas ha fallado una prueba de tiempos, y no siempre la misma: «la hoja más cargada se compara en menos de 50 ms» (`boceto.test.ts`) o «se monta en tareas cortas» (`cuerpo.test.ts`). Ni esos ficheros ni lo que prueban cambian en esta rama, y la máquina estaba a carga 19–27 por otras sesiones; solas pasan casi siempre (cinco de seis). Conviene repetir `npm --prefix source test` con la máquina tranquila antes de unir.

Nuevas: `skins.test.ts`, `aspecto.test.ts`, `atuendo.test.ts` y `armario.test.ts` (que pulsa los botones de verdad: el componente no tiene estado). Ajustadas en el mismo commit: `menu.test.ts`, `crewsWeb.test.ts` y `libro.test.ts` (la pestaña «Aspecto» ya no está). `expediente.test.ts` y las del servidor, sin tocar.

## Capturas

En `capturas-skins/`, a 1280 × 800 (`escritorio-`) y 390 × 844 (`movil-`), con Chrome sin ventana:

- `0-home`: el menú del principio, con «Ropa» en la tapa. `0b-home-ropa`: el panel sobre la maqueta, con el muñeco. `0c-home-ropa-girado`: tras arrastrarlo, de espaldas.
- `1a-pausa`: la tapa de la pausa, con «Ropa» entre «Obra» y «Ajustes». `1-ropa` y `2-ropa-sigue`: el panel, con racha de 6: lo de `toy`, `biter` y `clean` ganado y lo de `fresh` y `king` bloqueado, con lo que falta. Hay una skin de cada rareza a la vista. `2b-ajustes`: el botón «Ropa» en los ajustes.
- `3-calle-sudadera-calzones`: el muñeco en San Bernardo, de frente.
- `4-expediente-cadena-pasamontanas`: el retrato, con la cadena de oro.
- `5-macuto-bolsillos`: de cerca, desde atrás.

En las capturas el muñeco vestido se lee en la calle: la piel blanca y el contorno siguen ahí, y la ropa oscura contrasta con las fachadas.

## Sin probar

- **Con cuenta y `pago`**: no se puede sin servidor y clave. Lo cubren las pruebas (el panel avisa, la vista decide si manda) y no tiene captura.
- **Un móvil de verdad** y los fps con varios jugadores vestidos.
- **Cómo se ven vestidos los demás** en el online: es el mismo `Puesto` que el retrato, pero no lo he visto.
- **Las skins una a una**: he mirado en la calle la gorra, el gorro de lana, el pañuelo, el pasamontañas, las gafas, el banderín, las tres de arriba, las tres de abajo, las tres cadenas y los dos macutos. Retoqué tres al verlas: la raja del pasamontañas (sobresalía como unas gafas), el pañuelo (se cortaba por detrás) y las solapas de la pana (salían en Λ). Las once de antes no las he tocado ni vuelto a mirar todas.
