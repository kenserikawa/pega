# Calzada: delineado y señalización en el suelo, resultado

30 de diciembre de 2026. Rama local `calzada`, sin push ni desplegar, sin dependencias, texturas ni ficheros de datos nuevos. Parte de `a5e78cc` y no de `b4f2162`: `main` avanzó con los trenes del noviciado justo antes de crear la rama. Todo el «antes» de esta nota es `a5e78cc`.

> **Cambiado después** (rama `muebles`): las plazas ya no salen de una regla fija, sino de las bandas de aparcamiento de OpenStreetMap. Lo que aquí se dice de ellas es de la primera versión. Ver `2026-12-30-muebles-resultado.md`.

## Cómo se leía la calzada antes

| Sitio | Qué se leía y qué no |
|---|---|
| Calle de 6 m (Noviciado) | Calzada y acera se distinguen por el tono; el borde es solo la línea del bordillo. No se ve dónde se aparca |
| Gran Vía | Al sol son dos claros casi iguales. No se ve dónde acaba el carril ni que hay dos sentidos |
| Peatonal (La Palma) | Bien: no hay calzada. No cambia |
| Cruce con cebra (San Bernardo) | La cebra se lee a unos 20 m, aunque floja |
| Desde el aire | Las calles anchas se leen como una cinta; las estrechas, apenas |

## Qué se pinta

| | Cuánto | Previsto en el encargo |
|---|---|---|
| Borde | 1.270 tiras | |
| Plazas | 1.188, en 173 filas | unas 2.300 |
| Eje | 1.494 trazos | unos 700 |
| Líneas de detención | 30 | unas 30 |
| Flechas | 47 | unas 60 |
| Triángulos de la pintura | 26.742 | menos de 30.000 |

- **Plazas**: faltan las de doble sentido (decisión de Ken: borde y eje, sin plazas), porque en las de 8 m cada coche ocupa de 1,05 a 2,95 m del eje y la plaza empezaría a 2,0. Además se dejan libres 5,5 m en curvas y puntas de calle.
- **Eje**: los 700 previstos eran solo los de doble sentido; las calles de 12 m, 5,3 km, llevan el resto.
- Las otras tres decisiones de Ken: coches aparcados, no (son del encargo de muebles); flechas, solo en los cruces; plazas en las de 6 m, a un lado.

## Medidas

| | Antes | Después |
|---|---|---|
| Malla de las cebras | 1.492 triángulos, 1 dibujo | 28.234 triángulos, 1 dibujo |
| Mallas de la ciudad | 94 | 94 |
| Dibujos por fotograma en Gran Vía, móvil (mediana) | 179 | 181 |
| Dibujos por fotograma en la calle de 6 m, móvil | 186 | 196 |
| `estrato-VistaCalle.js`, gzip | 260.847 B | 265.612 B (+4,8 KB) |
| Montar la ciudad en Node, la mejor de 7 | 398 y 421 ms | 497 ms (otra pasada, con la máquina ocupada, 1.102) |
| Paso más largo del montaje, la mejor de 7 | 39 y 41 ms | 34 ms (67 en esa otra pasada) |

Los dibujos por fotograma suben y bajan con la gente y los coches que toquen (en la cebra en escritorio, 286 antes y 265 después): la pintura no añade ninguno.

**La carga en el navegador no se ha podido comparar.** Con otras sesiones ocupando la máquina (carga de 13 a 20), `medir.mjs` con la CPU a 1/4 dio 5,1 y 11,4 s antes, y 6,1 y 5,3 s después; tarea más larga, 510 y 2.342 ms antes, 741 y 605 después. Hay que repetirlo con la máquina libre.

## Comprobado

- `pintura.test.ts`, nueve pruebas, en la zona de pruebas y en la real: toda raya en la calzada y fuera de aceras, edificios, recintos y bocas; ninguna pisa una cebra; las plazas cuadran y no se enciman; sin aceras no revienta.
- Suite entera: 1.608 pruebas, 1.606 en verde. Las dos que fallan (`boceto`, «en menos de 50 ms», y `cuerpo`, «se monta en tareas cortas») miden tiempo de reloj, fallaban igual antes de tocar nada con la máquina ocupada y, solas, pasan 3 de 3.
- El tráfico no pisa las plazas: la prueba lleva un coche por cada carril de hasta 8 m. Antes de dejar libres curvas y puntas se metía hasta 0,67 m con el morro. Bajar la plaza a 1,9 m no lo arreglaba, así que sigue en 2,0.
- Desde el aire, en blanco puro las rayas salían a trocitos. Ahora la pintura, cebras incluidas, va allí en `PINTURA_AIRE`.

## Lo que hay que saber

- En el 8 % de los metros la acera real entra más de 16 cm en la calzada (deja paso junto a un edificio o rodea un poste). Ahí la raya de borde se corta, no se desvía.
- Al sol el blanco contrasta poco con la calzada, sobre todo en Gran Vía. Se arreglaría oscureciendo `CALZADA`, que no se ha tocado porque cambia cómo se lee la calle.
- En las calles de 12 m de un solo sentido el tráfico va por el centro, encima del eje discontinuo: el juego les da un carril y la pintura, dos.
- En una calle de un solo sentido la línea de detención va de lado a lado, no a la mitad: se llega por toda ella.
- Para el encargo de muebles: `calcularPintura` devuelve `plazas`, con el tramo, los metros y el lado de cada fila. En doble sentido no hay plazas en las que aparcar.

## Cambios fuera de `pintura.ts`

- `geometria.ts`: exporta `Malla` y `pasosDeCebra`; las cebras se dibujan igual.
- `terreno.ts`: `tenderConvexo`, para cortar una tira entera y no sus dos mitades (de 46.000 a 28.700 triángulos con las mismas rayas).

## Capturas

En `capturas-calzada/`: `movil.jpg` (antes arriba, después abajo), `escritorio.jpg` y `plazas-y-detencion.jpg` (antes a la izquierda). No se han hecho con `foto.sh`, que solo baja a cruces, sino con un guion temporal a partir de `rendimiento.mjs`, que permite elegir el sitio. En las de móvil salen las teclas de escritorio porque no se emulaba el táctil.

Falta verlo en un móvil de verdad.
