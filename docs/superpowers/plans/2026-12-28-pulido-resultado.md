# Pulido: resultado de la pasada de review

28 de diciembre de 2026. Rama `pulido`, desde `main` en `9f03f23` (un commit por delante del `15183bd` del encargo: el mapa ampliado). Sin push, sin desplegar y sin dependencias nuevas. Nueve commits, uno por asunto.

## Antes de tocar

- `main` local y `origin/main` coincidían en `9f03f23`. Sin cambios locales, salvo `.claude/` y `.token-savior-cache.json`, sin seguimiento.
- Tests: 1.023, todos en verde salvo uno intermitente que ya falla en `main`: `cuerpo.test.ts`, «se monta en tareas cortas», con un umbral de 40 ms de reloj que la máquina ocupada se salta (4 de 7 pasadas). No se ha tocado.
- Peso propio en gzip: 172.307 B.
- Otra sesión estuvo midiendo rendimiento en esta misma máquina todo el rato (carga de 5 a 16). Las medidas de fps y de carga bailan mucho más que cualquier cambio de esta rama: van abajo, con ese aviso.

## Qué se comprobó de la lista y no era así

| Punto | Resultado | Prueba |
|---|---|---|
| 6. Edificios que cuelgan del borde de la maqueta | No se reproduce | Los 87.241 puntos de edificio y los 2.638 objetos caen dentro del corte; capturas en móvil y escritorio, de entrada y girada, iguales píxel a píxel al contorno. Lo que sí pasa: en vertical la maqueta no cabe a lo ancho y la corta la pantalla. No se ha tocado el código; el test se ha ampliado. |
| 9. «Te han visto y no llega nadie en 10 s, tampoco con `?patrulla=ya`» | No se reproduce | Sin parámetros, aviso a los ~15 s de pintar y llegan a los 4 s. Con `?patrulla=ya`, a los 3 s + 4 s. Con `?testigo=llama`, enseguida. La patrulla tiene ruta en los 3.769 sitios de pintar del barrio (0 sin ruta). «Te han visto» es el aviso del testigo: cuatro de cada cinco siguen su camino, y se dice («Sigue su camino: no va a decir nada»). La cuenta de la patrulla solo corre mientras se está en «Pintar». |

## Qué cambió, con sus números

| Punto | Antes | Después |
|---|---|---|
| 2. Encuadre al pintar (390 × 844) | Zona: 93,8 % del ancho × 27,9 % del alto, 26,2 % de la pantalla; cámara a 5,60 m | 75 % × 24 %, 18 %; cámara a 6,89 m, 12° de lado y 4° por encima |
| 2. Lo que tapa el muñeco (su caja) | 14,4 % de la zona vacía, 8,8 % pintando | 16,5 % y 11,2 % |
| 3. HUD al pintar | 20 elementos, 23,7 % del alto; marco de 3,5 cm | 14 elementos, 14 %; marco de 1,8 cm; nada sobre la zona |
| 4. Árboles (1.526) | 74.364 triángulos de cerca, 62.156 de lejos | 90.412 (+21,6 %) y 69.036 (+11,1 %); misma geometría unida, nada por fotograma |
| 5. Planta baja | Lisa entre hueco y hueco | Zócalo, junta, ladrillo o azulejo, y alguna humedad: +41.224 trazos (+5,6 %), un 3,3 % por debajo del presupuesto de tinta |
| 7. HUD en vertical (390 × 844) | 451 px de alto con la pista (53,4 %), 400 sin ella (47,4 %); 17 elementos | 311 px (36,8 %) y 260 (30,8 %); 13 elementos |
| 8. Menú y pausa | No había | Carga con `og.png`, menú sobre la maqueta, «Jugar» a la calle en un toque, pausa que para el reloj y el sonido |
| 9. La obra | Sin objetivo | 101 calles en 17 obras; la primera, de 4 calles |

El muñeco tapa algo más de la zona, no menos, en el sitio medido: allí su puesto «aparte» no está libre y la zona es ahora más pequeña en pantalla, así que la misma figura cuenta más. Ya era translúcido. Es el dato menos bueno de la pasada.

Los trazos de fachada cambian a propósito (punto 5). Su referencia bit a bit ya no se comparaba desde el redibujo anterior (`rapida.test.ts`); los vigila el presupuesto de `tinta.test.ts`, más un test nuevo de la planta baja. La geometría de edificios y objetos no cambia.

## Peso

| | gzip propio | Diferencia |
|---|---|---|
| `main` | 172.307 B | |
| Tras encuadre, HUD, árboles, planta baja y HUD vertical | 174.426 B | +2,1 KB |
| Menú, carga y pausa | 175.512 B | +1,1 KB |
| La obra y la lección de las rejas | 178.750 B | +3,2 KB |
| **Total** | **178.750 B** | **+6,4 KB** (tope: 15 KB) |

Aparte: la pantalla de carga baja `assets/og.png`, 78 KB, en la primera visita. Es lo que pide el diseño, y no frena nada (el programa no la espera), pero es peso que antes no se bajaba al entrar: 573 KB propios transferidos frente a 490.

## Fps y carga

| | `main` | `pulido` |
|---|---|---|
| Fps en móvil emulado, momento tranquilo (parado · andando · pintar) | 59,97 · 59,29 · 59,03 | sin medir en un momento tranquilo |
| Fps, pasadas alternas con la máquina cargada | 57 · 41 · 26 y 7 · 18 · 23 | 31 · 53 · 34 y 29 · 27 · 31 |
| JS por fotograma, p50 (parado · andando · pintar) | 10,5 · 11,4 · 11,3 ms | 11,5 · 9,8 · 10,5 ms |
| Carga con CPU a 1/4, primera visita | 4,1 a 4,6 s | 4,0 s (y 6,6 s en otra pasada) |
| Carga con red lenta, primera visita | 9,6 s | 8,4 s |

Lo único que se puede afirmar: el JS por fotograma es el mismo dentro del ruido y nada de lo añadido corre en cada fotograma (el chip de la obra mira dos veces por segundo). Los fps de la tabla no sirven para comparar: `main` consigo mismo va de 7 a 57. Falta medir las dos ramas con la máquina libre.

## Capturas

En `capturas-pulido/`: `pintar.jpg` (antes y después, vacío y pintado), `hud-vertical.jpg` y `hud-vertical-avisos.jpg`, `arboles.jpg`, `planta-baja.jpg`, `menu.jpg` (carga, menú, aire, calle y pausa) y `menu-escritorio.jpg`, `obra.jpg` (menú, primera calle, hecha, terminada, segunda obra) y `rejas.jpg`.

## Decisiones mías, por si no son las tuyas

- En la pausa el botón dice «Seguir» en vez de «Jugar», y sale «En pausa».
- El menú solo para el tiempo en la calle; sobre la maqueta no hay nada que parar.
- En un móvil en vertical los créditos de los datos no salen en la calle (siguen en la vista aérea y bajo el menú).
- «Tirar lata» y «Coger bici» pasan de arriba a la izquierda a encima de los botones de la derecha, en vertical.
- La obra: 4 calles la primera y 6 las demás, 4 m de trazo por pieza, y la pieza sigue contando aunque te pillen después. Todo en `obra` de `ajustes.ts`.
- El tono azul de una parte de las copas (`CANTO`) se nota bastante; se baja en `vida.arboles.tonos`.

## Lo que no se ha podido comprobar

- Un móvil real y Safari: todo se ha jugado en Chrome sin ventana, con el móvil emulado (390 × 844, táctil, CPU a 1/4).
- Oír el sonido: se ha comprobado que el `AudioContext` pasa a suspendido en la pausa y vuelve a correr al seguir, no lo que suena.
- Los fps con la máquina libre.
- La nota «la pieza tiene que ser más grande» en el juego: en la prueba la tapó otra nota. La regla sí está probada en `obra.test.ts`.

## Lo que queda fuera

- El encargo de «la obra que no cabe en una noche» no existe en el repo (solo se cita en `2026-12-28-autor-resultado.md`): la obra de aquí es un diseño propio y pequeño, en clave aparte, que se puede sustituir sin tocar lo guardado.
- La obra no se marca en el minimapa ni en el mapa ampliado (no se tocan), ni se sincroniza entre pestañas.
- Sonidos de avisos, patrulla y opiniones: fuera, como pedía el encargo.
- `assets/estrato-chunk.js`: un fichero suelto que dejó una compilación intermedia. No se usa ni está confirmado; no lo he borrado porque las reglas de la sesión no dejan borrar. Sobra.
