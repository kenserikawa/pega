# Edificios y vida de la calle: resultado

Rama `edificios` (worktree `urban-sticker-edificios`), construida y medida sobre `main` = `b2d80ff`, lo publicado en `kenserikawa.github.io/pega/` cuando se empezó. Al cerrar se le unió el `main` de entonces y se subió, sin unirla a `main` ni desplegar: ver «Después de unir `main`», al final. Diseño: `docs/superpowers/specs/2026-12-28-edificios-vida-design.md`. Plan: `2026-12-28-edificios-vida.md`.

## Qué cambia

- **Fachadas.** Cada casa (la parcela del Catastro) tiene su manera, la misma en todas sus fachadas: ancho de vano, un portal por casa en vez de una puerta en cada vano, planta baja de comercios o de viviendas, y plantas altas de balcones, balcón corrido, ventanas con alféizar o mezcla; las torres, ventanales o franjas. Cornisa, imposta, zócalo y algunas persianas a medio bajar. En unos pocos huecos, macetas, ropa tendida, un toldo o un aparato de aire. Muros y tejados no se tocan.
- **Árboles y mobiliario**, donde los tiene OpenStreetMap: 1.526 árboles, 141 bancos, 197 papeleras, 13 bocas de metro, 41 paradas, 46 aparcabicis y 17 fuentes. Chocan contigo, con la gente y con la policía.
- **Comercios y terrazas**: 1.195 locales de OpenStreetMap con su toldo (a rayas en hostelería) y su banderola con pictograma, cada uno en el escaparate libre más cercano; 35 mesas con sus sillas donde hay terraza y cabe.
- **Palomas**: bandadas que picotean donde no las ves llegar y echan a volar si te acercas.

![San Bernardo con Luna, antes](capturas-edificios/cruce1071-antes.jpg)
![San Bernardo con Luna, después](capturas-edificios/cruce1071-despues.jpg)

![Espíritu Santo, antes](capturas-edificios/espiritu-santo-antes.jpg)
![Espíritu Santo, después](capturas-edificios/espiritu-santo-despues.jpg)

![Plaza del Dos de Mayo, antes](capturas-edificios/dos-de-mayo-antes.jpg)
![Plaza del Dos de Mayo, después](capturas-edificios/dos-de-mayo-despues.jpg)

![La Palma, antes](capturas-edificios/la-palma-antes.jpg)
![La Palma, después](capturas-edificios/la-palma-despues.jpg)

![Fuencarral, antes](capturas-edificios/fuencarral-antes.jpg)
![Fuencarral, después](capturas-edificios/fuencarral-despues.jpg)

![Plaza de San Ildefonso, antes](capturas-edificios/san-ildefonso-antes.jpg)
![Plaza de San Ildefonso, después](capturas-edificios/san-ildefonso-despues.jpg)

![Alberto Aguilera, antes](capturas-edificios/alberto-aguilera-antes.jpg)
![Alberto Aguilera, después](capturas-edificios/alberto-aguilera-despues.jpg)

En móvil (390 × 844):

![Espíritu Santo en móvil, antes](capturas-edificios/espiritu-santo-movil-antes.jpg)
![Espíritu Santo en móvil, después](capturas-edificios/espiritu-santo-movil-despues.jpg)

Una terraza, una calle de comercios y las palomas (posadas a 5 m, y un segundo y medio después de acercarse a 2,5 m):

![Terraza](capturas-edificios/terraza.jpg)
![Comercios](capturas-edificios/comercios.jpg)
![Palomas picando](capturas-edificios/palomas-picando.jpg)
![Palomas en el aire](capturas-edificios/palomas-en-el-aire.jpg)

Pintando bajo un toldo, en móvil: la zona se ve entera.

![Pintar bajo un toldo](capturas-edificios/pintar-bajo-toldo-movil.jpg)

## Medidas

Chrome sin ventana, con tarjeta gráfica simulada (SwiftShader), sin gente ni coches para que las cuentas sean exactas y comparables. «Antes» es `b2d80ff` servido igual. Las cuentas son las de las tres pasadas de un fotograma (sombra, color y normales).

### Por fotograma

**Escritorio (1280 × 800)**

| Sitio | Dibujos antes | Dibujos después | Triángulos antes | Triángulos después | Diferencia |
|---|---|---|---|---|---|
| San Bernardo con Luna (`#/3d/1071`) | 78 | 83 (+5) | 1.299.140 | 1.248.276 | −50.864 (−3,9 %) |
| Plaza del Dos de Mayo | 96 | 101 (+5) | 1.563.797 | 1.537.825 | −25.972 (−1,7 %) |
| Espíritu Santo | 70 | 75 (+5) | 1.372.103 | 1.357.565 | −14.538 (−1,1 %) |
| Alberto Aguilera | 86 | 90 (+4) | 1.099.669 | 1.042.245 | −57.424 (−5,2 %) |
| Plaza de San Ildefonso | 65 | 69 (+4) | 1.109.817 | 1.079.917 | −29.900 (−2,7 %) |
| La Palma | 74 | 79 (+5) | 1.154.252 | 1.148.462 | −5.790 (−0,5 %) |
| Fuencarral | 99 | 104 (+5) | 1.368.057 | 1.347.339 | −20.718 (−1,5 %) |

**Móvil (390 × 844 a 2x)**

| Sitio | Dibujos antes | Dibujos después | Triángulos antes | Triángulos después | Diferencia |
|---|---|---|---|---|---|
| San Bernardo con Luna (`#/3d/1071`) | 77 | 82 (+5) | 1.405.641 | 1.374.325 | −31.316 (−2,2 %) |
| Plaza del Dos de Mayo | 74 | 79 (+5) | 1.310.103 | 1.299.561 | −10.542 (−0,8 %) |
| Espíritu Santo | 64 | 69 (+5) | 1.347.351 | 1.332.813 | −14.538 (−1,1 %) |
| Alberto Aguilera | 68 | 72 (+4) | 1.007.089 | 949.665 | −57.424 (−5,7 %) |
| Plaza de San Ildefonso | 57 | 61 (+4) | 1.107.741 | 1.077.841 | −29.900 (−2,7 %) |
| La Palma | 63 | 68 (+5) | 1.058.952 | 1.053.162 | −5.790 (−0,5 %) |
| Fuencarral | 79 | 84 (+5) | 1.079.671 | 1.074.423 | −5.248 (−0,5 %) |

Con palomas a la vista se suman 2 dibujos y 160 triángulos por paloma (medido en la plaza del Dos de Mayo: 6 palomas, +2 dibujos y +960 triángulos; 4 en móvil, +640). Como mucho hay 21 palomas: +3.360 triángulos, por debajo del menor margen de la tabla. Las medidas de la tabla van con «reducir movimiento», así que no llevan palomas.

### Tinta del barrio

| | Antes | Después | |
|---|---|---|---|
| Trazos de fachada, en llano | 798.866 | 730.968 | −8,5 % |
| Trazos de fachada, con el relieve | 803.096 | 734.679 | −8,5 % |
| Cristales, en llano | 124.533 | 123.628 | −0,7 % |

Cada trazo son 4 triángulos en la pasada de color. De ahí sale el margen con el que se pagan los árboles, los toldos y las palomas. Un test (`tinta.test.ts`) cuenta el barrio entero y falla si se pasa de las cifras de antes.

### Carga

Tiempo hasta ver el barrio (cuando sale «Bajar a la calle»), con la CPU frenada 4 veces, en parejas de antes y después medidas una detrás de otra y alternando cuál va primero. La máquina iba cargada con otras sesiones y una misma versión baila más de un segundo de una tanda a otra: lo que cuenta es la diferencia dentro de cada pareja.

| | Parejas | Antes (mediana) | Después (mediana) | Diferencia por pareja (mediana) | Más lenta después |
|---|---|---|---|---|---|
| Portada, primera visita | 27 | 3,86 s | 3,97 s | −0,01 s | 13 de 27 |
| `#/3d/1071`, primera visita | 9 | 3,93 s | 3,90 s | −0,09 s | 4 de 9 |
| Portada, segunda visita, 8 s después | 6 | 3,08 s | 3,07 s | −0,01 s | 3 de 6 |
| Portada, segunda visita, 1 s después | 9 | 4,10 s | 4,95 s | +0,52 s | 8 de 9 |
| `#/3d/1071`, segunda visita, 1 s después | 8 | 7,70 s | 7,74 s | −0,57 s | 4 de 8 |

**La primera visita, que es lo que ve quien llega, es igual.** En 36 parejas, la rama sale más lenta en 17 y más rápida en 19. Por fases tampoco hay nada: 13 ms más hasta empezar a montar la ciudad y 10 ms más montándola.

**La fila que desentona** es volver a la portada un segundo después de salir de ella: más lenta en 8 de 9 parejas. El tiempo de más está en una sola tarea de unos 2 s (en vez de 0,5 s) antes de montar: es el navegador limpiando la página anterior, que se abandonó a medio trabajar. Le pasa también a la versión de antes (en 4 de 9 tandas; a la rama, en 7 de 9). Dejando 8 s entre una visita y otra desaparece y las dos versiones cargan igual (3,08 y 3,07 s). No he podido aclarar si la rama hace que esa limpieza coincida más veces con la carga o si fueron esas nueve tandas: queda como duda abierta. A quien vuelve al cabo de un rato no le afecta; al recargar la página puede notarse, antes y después.

La segunda visita a `#/3d/1071` no se puede medir aquí: va de 6 a 21 s en las dos versiones, y una de las de antes ni llegó a cargar.

Con red lenta (150 ms de latencia y 1,6 Mbit/s) hay tres tandas de cada una. La más rápida: 6,98 s antes y 7,05 s después en la portada; 7,20 y 7,18 s en `#/3d/1071`. Las demás bailan entre 7,0 y 9,1 s. Lo esperable por la red son 60 ms: 11,7 KB más a 1,6 Mbit/s.

Bytes propios transferidos hasta ver el barrio: 415 KB antes y 426 KB después. Bajando a la calle se piden, además, los 15 KB del fichero de vida.

### Bytes

| Fichero | Antes | Después |
|---|---|---|
| `assets/estrato-VistaCalle.js` | 252,0 KB (94,8 KB con gzip) | 283,0 KB (106,5 KB con gzip) |
| `assets/zonas/malasana.json` | 1.303 KB (312 KB con gzip) | igual |
| `assets/zonas/malasana-vida.json` | no existía | 37,2 KB (14,8 KB con gzip) |

El fichero de vida se pide después de enseñar el barrio. El trozo de la calle, no: se baja al abrir, y pesa 11,7 KB más con gzip (9,6 KB de la vida y 2,2 KB de las fachadas), un 1,8 % de los 0,66 MB que se transfieren al abrir la web.

## Topes del diseño

| Tope | Resultado |
|---|---|
| Triángulos por fotograma: ni uno más que antes, en los siete sitios | Se cumple en los 14 casos: de −5.248 (Fuencarral, móvil) a −57.424. Con las 21 palomas a la vista (+3.360), también. |
| Dibujos por fotograma: como mucho 12 más | Se cumple: +4 o +5; con palomas a la vista, +6 o +7. |
| Trazos y cristales del barrio: no más que antes | Se cumple (−8,5 % y −0,7 %). La meta del 10 % menos de trazos no se alcanza. |
| Tiempo hasta ver el barrio: igual, dentro del ruido | Se cumple en la primera visita: 36 parejas, diferencia mediana de −0,02 s. Queda una duda en la segunda visita inmediata (ver «Carga»). |
| Bytes transferidos antes de ver el barrio: igual | **No se cumple al pie de la letra**: +11,7 KB con gzip (+1,8 %). El diseño prefería el código nuevo en un trozo aparte y admitía dejarlo dentro informando del peso; se ha dejado dentro. Sacar a un trozo aparte el mobiliario, los pictogramas y las palomas ahorraría unos 7 KB. |
| El fichero de vida, menos de 40 KB comprimido | Se cumple: 14,8 KB. |

## Lo que se recortó, y por qué

Todo por lo mismo: el margen de triángulos que dejaron las fachadas era estrecho en La Palma y en Fuencarral (20 mil y 9 mil por fotograma), y cada triángulo de algo cercano se dibuja tres veces.

- **Adornos de balcón**: más escasos que en el diseño (toldo 3 %, macetas 2,5 %, aire 1 %, ropa 0,8 %).
- **Árboles**: de 34 y 54 triángulos, con copas de una o dos bolas facetadas.
- **De lejos, solo árboles**: bancos, papeleras, toldos, banderolas y mesas se dibujan hasta 75 m; de 75 a 130 m, solo los árboles, sin alcorque. Lo nuevo se ve hasta 130 m, no 150.
- **Dos mallas que siguen a quien anda**, en vez de una por trozo de barrio: se rehacen cada 15 m andados, en segundo plano.
- **Mesas**: 35 en todo el barrio. OpenStreetMap marca pocas terrazas y la mayoría están en aceras donde no queda paso de 2,3 m.
- **Locales**: 168 de los 1.363 del barrio se quedan sin escaparate libre a 12 m y no se dibujan.
- **Palomas**: sin sombra, y de una pieza de 16 triángulos.

Y una cosa que subió: **el toldo**. Con la altura del diseño (faldón a 2,12 m) tapaba en móvil la parte alta de lo que se pinta y se pega. Va de 3,0 m en la pared a 2,5 m en el faldón, y la banderola, a 3,5 m.

## Cómo probarlo

    cd /home/ken/Desktop/html/urban-sticker-edificios
    node source/herramientas/servir.mjs . 8841 --sin-cache

`http://127.0.0.1:8841/` y bajar en cualquier calle. `#/3d/1071` baja sola a San Bernardo con Luna. Para ver palomas, andar un poco: bajan a tu espalda o tras una esquina.

El fichero de vida se regenera con `npm --prefix source run datos:vida` (si cambian las fachadas, hay que hacerlo).

## Qué se ha comprobado

- `npm --prefix source test`: 794 de 794.
- Con Chrome sin ventana, en escritorio (1280 × 800) y móvil (390 × 844 a 2x): los siete sitios; andar con W contra un árbol (lo rodea); entrar a pintar bajo un toldo (la zona se ve entera); acercarse a una bandada (a 5 m sigue picando; a 2,5 m despega entera en 0,3 s y se pierde calle arriba); con «reducir movimiento», ninguna paloma.
- Si el fichero de vida no llega, se juega sin él y la consola lo dice. Probado cortando esa descarga en el navegador: se baja a la calle sin árboles ni toldos, con las fachadas nuevas (78 dibujos y 1.237.184 triángulos en San Bernardo con Luna).
- Al subir a la vista aérea, lo nuevo deja de verse; al bajar, vuelve.
- Las 35 mesas del barrio, andando pegado a la pared en los dos sentidos: no se atraviesa ninguna (110 recorridos).
- Lo guardado en el navegador (`estrato.v2:<ruta>:pegado|graffiti|patrulla`) no se toca: no cambia ninguna clave ni ningún formato.

## Revisión

Un revisor nuevo, sin el contexto de la construcción, leyó la rama entera y puso a prueba sus puntos débiles con guiones propios. No encontró nada que rompa el juego, pierda lo guardado o deje a nadie atascado. Probó 10.665 fachadas raras (de 2,5 a 900 m, de 1 a 25 plantas, en cuesta) sin un solo fallo, y comprobó que ningún obstáculo cierra el paso y que ninguna copa se mete en una casa.

Encontró tres cosas que se han arreglado, cada una con un test que primero fallaba:

- **Las mesas se atravesaban** andando pegado a la pared (41 de 116 recorridos). Ya no: 0 de 110.
- **Una línea en `ponerModo`**, fuera de lo acordado con la sesión de `autor` en `escena.ts`. Quitada: la vida se oculta sola desde el aire.
- **Si faltaba el fichero de vida, nadie se enteraba.** Ahora lo dice la consola, y los dos tests del fichero publicado fallan si no está.

Lo que señaló y no se ha tocado está en «Queda pendiente».

## Qué no se ha podido comprobar

- **Un móvil de verdad, Safari y Firefox.** Todo se ha visto en Chrome sin tarjeta gráfica.
- **Fotogramas por segundo.** En esta máquina un fotograma tarda entre 1,3 y 2 s, con o sin los cambios; se han comparado cuentas exactas (dibujos y triángulos), que es de lo que dependen. Para verlo en un móvil: `?medir=1`.
- **Palomas con gente y coches.** Se han visto con la calle vacía. La gente las atraviesa sin espantarlas, y los coches también.
- **La carga en una máquina tranquila.** Los tiempos se midieron con la máquina cargada por otras sesiones. Para repetirlos: `PUERTO=8841 node source/herramientas/medir.mjs /index.html --cpu 4 --visitas 2`.
- **El tirón al rehacer las mallas.** Cada 15 m andados se rehacen en segundo plano: de 1,6 a 9,6 ms en esta máquina (lo más denso, 5.632 triángulos) y cerca de 1 MB que sube a la tarjeta. En un móvil lento puede costar un fotograma o dos; no se ha medido.
- **La unión con las otras ramas.** No se ha hecho. Ensayada sin tocar nada (`git merge-tree`), choca en pocas líneas: con `autor`, un trozo de `escena.ts`; con `union-autor`, además, la línea del tipo `Celda` en `mundo.ts`, `package.json` y `transeuntes.test.ts`; con `aerea`, dos trozos de `escena.ts` y `trazos.test.ts`. En todas, `assets/estrato-VistaCalle.js`, que se recompila. Esta rama cambia una línea de `transeuntes.ts`, que es de `autor` (un peatón evita los bancos al elegir por dónde andar), y tres de `moverCuerpo`, en `mundo.ts`. La sesión de `autor` supo de la primera; de las otras tres no, porque ya no está abierta.

## Queda pendiente

Lo que nota quien juega:

- **Un tronco delante de lo que se pinta.** Ni la zona de pintar ni la cámara saben de árboles. En móvil vertical hay un tronco dentro del encuadre en el 2,9 % de los puntos de fachada (por la mitad central, en el 1,1 %); en escritorio, en el 0,7 %. Se arregla con un paso al lado, y ya pasaba con las farolas, pero ahora pasa más.
- **Copas bajas.** Las de los árboles pequeños empiezan entre 2,3 y 3,0 m, no a 3 m: pueden tapar la esquina alta de un póster.
- **El muñeco dentro de un mueble.** Al ponerse a pintar o a pegar, en el 0,4 % de los sitios queda pisando el choque de un banco o un tronco (en el 0,2 %, dentro del mueble). Sale al primer paso.
- **Copas contra toldos.** En 36 de los 1.195 locales, la copa de un árbol se mete en el toldo; en 6, en la banderola.

Lo demás:

- `source/src/test/referencia/trazos.ts` ya no lo usa nadie; no se ha borrado.
- Las terrazas: con el censo del Ayuntamiento habría muchas más que con OpenStreetMap.
- Lo nuevo no sale en la vista aérea.

## Después de unir `main`

El 28 de diciembre, con la rama ya cerrada, `main` había avanzado 39 commits (`4c2b770`: gente, coches y sonido de la pasada de autor, vallas y recintos, pegatinas en señales y farolas, mandos de móvil). Se unió en la rama (`6c941c1`) y se subió a GitHub.

- Choques, todos de pocas líneas: la celda del mundo lleva las vallas y los obstáculos; el ensayo de la escena, la flota de coches y las mallas de prueba de la vida; `package.json`, los dos guiones de datos nuevos; los dos tests de transeúntes; una frase del README.
- `npm --prefix source test`: 983 de 983.
- En el navegador: carga, baja a la calle con las fachadas, los toldos y los árboles junto a la gente y los coches, sube a la vista aérea (lo nuevo se oculta) y vuelve a bajar, sin errores en la consola.
- **Las medidas de este documento son anteriores a esa unión**: están hechas contra `b2d80ff`, sin gente ni coches. No se han repetido contra el `main` nuevo. Con gente y tráfico, San Bernardo con Luna da 111 dibujos y 1.488.814 triángulos por fotograma; no hay cifra de antes con la que compararlo.
- Otra sesión está uniendo `rendimiento`, `edificios` y `aerea` en una rama aparte (`todo`); su unión de `edificios` resuelve estos choques igual.

