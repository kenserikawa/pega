# El cuaderno es el start

Diseño del 30-12-2026. Pendiente de que Ken lo apruebe. Rama local `libro`, desde `main` en `c2fa420`. Sin push ni desplegar.

## Qué y por qué

Al entrar se ve la maqueta entera, con un cuaderno cerrado encima, en vez de una tarjeta que la tapa. En la tapa se elige cómo jugar; al tocarlo se abre como un libro y ya se está dibujando. En la calle, ese mismo cuaderno es la pausa: un solo menú en todo el juego.

**Fuera de este trabajo:** el aspecto final del frente (lo viste Opus después), `jugar()` y su contrato, cómo se leen la calle y la maqueta, y nada descargado ni dependencias nuevas.

**Sería un fracaso si** parece un panel que aparece, si tapa la maqueta o si abrirlo se nota lento.

## Decidido por Ken

1. **Sitio:** cerrado, abajo a la derecha, hasta el 40 % del ancho. En el móvil, abajo, casi todo el ancho y poca altura. Sin velo en el aire: la maqueta se ve y se toca.
2. **La pausa** es el mismo cuaderno cerrado.
3. **Volver al mapa:** un botón, solo en la pausa. M sigue abriendo el plano.
4. **La obra:** un chip con la calle que toca y el contador; la lista, al desplegarlo.
5. **Reducir movimiento:** un interruptor que se suma al del sistema y nunca lo apaga.
6. **L** abre el cuaderno también en el aire.
7. **Se boceta desde la maqueta,** sin muñeco. Sentarse, solo en la calle.
8. **Siempre cerrado al entrar, y siempre se abre por Dibujar.** No se recuerda la última página, solo la hoja de dibujo, como hoy.

## Formas de hacerlo

1. **Elegida: un componente `Libro.tsx` que ocupa el sitio de `Menu`,** con su estado en funciones puras (`libro.ts`) y su bloque de CSS `.calle-libro*`. Se viste sin tocar la lógica, como pide el encargo.
2. Vestir de libro el `Menu` de hoy y abrir encima el `Cuaderno` de hoy. Menos código, pero son dos ventanas: se nota el salto y no hay páginas.
3. El libro en 3D, dentro de la escena. Más vistoso, pero toca la maqueta, cuesta fotogramas y no es DOM: descartada.

## La tapa

```
┌─┬────────────────────────┐
│l│ PAINT & RUN            │
│o│ (En pausa)             │
│m│ [ Jugar en local     ] │
│o│ [ Jugar online     🔒] │
│ │ nota del candado       │
│ │ [ Cuaderno           ] │
│ │ Ken · DIRT             │  ← o «Iniciar sesión con Google»
│ │ Privacidad·Condiciones │
└─┴────────────────────────┘
```

- Los rótulos cambian como hoy: en la calle, «Seguir en local», «Pasar a online», etc. Sin cuentas, un solo «Jugar» o «Seguir».
- «Jugar online» sin sesión la inicia, como hoy. Con sesión pero sin apodo o sin crew, abre el libro por «Cuenta y ajustes», donde se eligen; al elegir crew entra a jugar, como hoy.
- La cuenta es una sola línea: abre «Cuenta y ajustes».
- En la pausa se añade «Volver al mapa». Respeta los bloqueos de `subir()`: con alerta, perseguido o atropellado no sube, y dice por qué. Va con su ajuste, `AJUSTES.libro.mapaDesdeLaPausa`; `AEREA_DESDE_LA_CALLE` sigue en `false`.
- Tocar cualquier parte de la tapa que no sea un botón ni un enlace abre el libro. El botón «Cuaderno» hace lo mismo, para teclado y lector de pantalla.

## Dentro

Tres páginas, con sus pestañas y paso de hoja: **Dibujar**, **Obra** y **Cuenta y ajustes**.

- **Dibujar:** el cuaderno de hoy, con sus cuatro hojas. «Página» es del libro; «hoja», del cuaderno.
- **Obra:** el chip con la calle y el contador; la lista numerada, la racha y el récord, al desplegarlo. Terminada, «Otra obra» a la vista sin desplegar.
- **Cuenta y ajustes:** sonido (la misma clave, `agua.silencio`), reducir movimiento, y la cuenta de hoy: apodo, crew, marcador, aspecto y cerrar sesión.

Por dónde se abre:

| Caso | Página |
|---|---|
| Tocar la tapa, «Cuaderno» o L | Dibujar |
| Se quiere jugar online y falta apodo o crew, o se toca la línea de la cuenta | Cuenta y ajustes |
| Se acaba de terminar la obra | Obra |
| Se toca la tapa en la calle, donde no se puede dibujar | Obra |

**Desde la tapa, el libro se abre siempre.** Si no se puede uno sentar (persecución, alerta, bici, calzada, vía, trepando, en mitad de un salto), la pestaña Dibujar sigue ahí y dice el motivo con las frases de hoy. Hoy, en ese caso, el menú se cierra: eso desaparece. L jugando en la calle sigue como está: donde no se puede dibujar, no abre nada y muestra la nota.

## Cerrar

- Escape o «Cerrar», con el libro abierto: vuelve a donde se abrió. Desde la tapa, a la tapa; con L en la calle, al juego.
- Escape con la tapa en la calle: sigue el juego, como hoy.
- En el aire la tapa está siempre: ni Escape la quita ni hace falta el botón de menú.
- El trazo a medias se guarda al cerrar y al pasar de página, como hoy al cerrar.

## Sentarse, la pausa y el online

- El muñeco se sienta al llegar a Dibujar en la calle y se queda sentado hasta cerrar el libro. En Obra y en Ajustes, si no estaba sentado, no se sienta.
- **En local,** tapa o libro en la calle paran el mundo (`congelar`), con los mismos ajustes de hoy. En el aire no hay nada que parar.
- **En el online** no se para nada. Sentado, si viene la policía, el libro se cierra solo, como hoy. No se protege a nadie.

## La maqueta se toca

Quitar el velo no basta: con el menú abierto, `VistaCalle` pone `controles.pausado`, que ignora toques, arrastre y rueda. En el aire, con el libro cerrado, deja de estar en pausa; con el libro abierto, sí lo está. Girar, acercar, la brújula y tocar una calle para bajar funcionan con la tapa puesta. También L y M; hoy, con el menú abierto, solo pasa Escape.

En la calle, la tapa sigue en pausa y conserva un fondo tenue: ahí no se toca nada detrás.

## La animación

- Abrir y cerrar, 0,35 s; pasar de página, 0,25 s. En `AJUSTES.libro`; el tope de Ken es 0,5 s.
- La tapa gira sobre el lomo con `transform` de CSS. Solo `transform` y `opacity`.
- La página está montada desde el primer fotograma y se puede usar en cuanto acaba de abrirse.
- En la calle se abre **a la vez** que el muñeco se sienta. Hoy la hoja espera 0,4 s y tarda 0,3 s más: eso pasa del medio segundo, así que el libro no hereda esa espera.
- Con reducir movimiento, de cerrado a abierto sin estados intermedios.

## Reducir movimiento, una sola fuente

`movimiento.ts`: `sinMovimiento()` es el sistema **o** el interruptor. La usan `escena.ts`, `controles.ts`, `vida.ts` y `MinimapaCalle.tsx`, que hoy preguntan cada uno al navegador. Para el CSS, una clase en la raíz de la vista repite lo que hacen los cuatro bloques `prefers-reduced-motion`, que se quedan. El cambio vale al momento, sin recargar.

Se guarda en su propia clave, `estrato.v2:<ruta>:libro`. Ninguna otra cambia. Si lo guardado no se entiende o no hay almacenamiento, manda el sistema.

## Las piezas

| Fichero | Qué hace |
|---|---|
| `libro.ts` | Puro: tapa, abriéndose, abierto, cerrándose; página; por dónde se abre y adónde vuelve; leer y escribir la clave |
| `Libro.tsx` | Tapa, páginas, foco y teclado. No sabe de la escena: recibe datos y avisos |
| `movimiento.ts` | La única fuente de reducir movimiento |
| `Cuaderno.tsx` | Se queda en la página de dibujar; el marco de ventana, Escape y el tabulador pasan al libro |
| `Menu.tsx` | Desaparece `Menu`; la cuenta y sus partes se quedan y las usa el libro |
| `Obra.tsx` | `ObraEnMenu` pasa a chip que se despliega |
| `VistaCalle.tsx` | Cambia `Menu` y `Cuaderno` por `Libro`; llama a `jugar()` sin tocarlo |

Accesibilidad: en el aire la tapa no es un diálogo modal (la maqueta se usa); en la calle y abierto, sí, y el tabulador no sale de él. Botones de 44 px como poco.

## Pruebas

`src/test/libro.test.ts`: los estados y las páginas, incluida cada fila de «por dónde se abre»; con reducir movimiento no hay intermedios; la tapa ofrece las mismas acciones que el menú de hoy; con la tapa en el aire los controles no están en pausa; en local para el reloj y en el online no; sentarse, solo en la calle; las claves de antes más la suya.

- `cuadernoVista.test.ts` cambia en el mismo commit que L: también en el aire.
- `menu.test.ts` no cambia, ni las reglas `.calle-menu*` y `.calle-carga*`.
- `npm --prefix source test` entero en verde.

## Medidas y cierre

- Fotogramas con `?medir=1` en la maqueta, libro cerrado y abierto, comparados con `c2fa420`.
- Tiempo de abrir con `performance.now()`, la primera vez y la décima; y sin peticiones de red al abrir.
- Peso con gzip de `estrato.js` y `estrato-VistaCalle.js`. **No puede salir idéntico, porque hay código nuevo:** el tope es +5 KB entre los dos. Si se pasa, se para y se pregunta.
- Capturas a 1280 × 800 y 390 × 844: tapa, media apertura, las tres páginas, sentado en la calle y pausa. El online se cubre con una prueba y se dice en la nota.
- README, nota en `docs/superpowers/plans/2026-12-30-libro-resultado.md`, capturas en `docs/superpowers/plans/capturas-libro/` y web recompilada.

## Riesgo

La rama `vertical` tiene una unión con `main` a medias y con conflicto en `VistaCalle.tsx`, que este trabajo también cambia. La segunda que se una tendrá que resolverlo. Otra sesión trabaja en el start y el spawn, con `jugar()`: si hiciera falta cambiarlo, se para y se avisa.

## Propuesto aquí, no pedido por Ken

Los tiempos de la animación, el tope de +5 KB, que la tapa en el aire no se pueda quitar, que L en la calle siga negándose donde no te puedes sentar, el fondo tenue de la pausa y el sonido dentro de Ajustes.
