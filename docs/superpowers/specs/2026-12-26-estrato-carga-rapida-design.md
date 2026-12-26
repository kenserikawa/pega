# Estrato · carga rápida del mapa 2D y de la calle 3D

**Fecha:** 26-12-2026 · **Pedido:** «optimizar al máximo la carga del mapa, tanto la parte 2D como la 3D de Malasaña», «hazlas directamente sin romper nada de lo que ya hay hecho». **Condición:** no cambiar el aspecto ni quitar detalles visibles sin preguntar.

## Medido antes de tocar nada (26-12-2026, Chrome sin ventana, 390 × 844 a 2x)

| | Ordenador (CPU 1×) | Móvil medio (CPU 4×) |
|---|---|---|
| `#/3d`: hasta ver la vista aérea | 4,2 s | 7,8 s |
| `#/3d`: tarea más larga (pantalla congelada) | 2,1 s | 5,7 s |
| `#/3d`: transferido (comprimido) | 0,85 MB | 0,85 MB |
| Mapa 2D: transferido | ≈ 0,26 MB, sin Three.js | ídem |
| Mapa 2D: tareas largas | 0,1 s | 1,0 s en total |

Desglose del montaje de la ciudad (Node, ordenador): señales, farolas y semáforos 0,80 s (52 %), edificios 0,44 s (de ellos 0,22 s en la función que acumula triángulos y solo 0,02 s en triangular tejados), mundo de choques 0,10 s, fachadas para trazos 0,10 s, `JSON.parse` 0,05 s, calles 0,04 s. Peso: Three.js 279 KB y React 79 KB desde esm.sh; código propio 51 KB; `malasana.json` 443 KB (de ellos, 365 KB son edificios). El CSV de cruces del 2D (143 KB) se descarga en cada visita porque el portal responde `no-store`. esm.sh sirve con caché de un año (`immutable`); GitHub Pages, con 10 minutos y ETag.

## Objetivos

- `#/3d` en un móvil medio (CPU 4×): vista aérea en menos de 2,5 s y ninguna tarea de más de 0,7 s; al aterrizar en la calle, ninguna tarea de más de 0,3 s.
- Menos peso: `malasana.json` por debajo de 310 KB comprimido.
- Mapa 2D: en una segunda visita se pinta sin esperar al portal de datos.
- **Nada visible cambia**: la geometría sale igual bit a bit (tests contra una copia de la implementación anterior) y las capturas de antes y después coinciden.

## Enfoques considerados

1. **Mover el montaje a un Web Worker.** Libera la pantalla pero no acorta el tiempo total, y los workers no ven el import map: habría que cargar Three.js por otra vía sin la comprobación de integridad. Descartado.
2. **Precalcular la geometría al generar la zona** y enviarla en binario. El móvil apenas trabajaría, pero el fichero crecería de 0,44 MB a varios MB comprimidos (206.000 triángulos con normales). Descartado.
3. **Hacer el mismo trabajo mucho más deprisa y solo cuando hace falta** (elegido): escribir la geometría directamente en arrays tipados (sin crear y fundir miles de geometrías pequeñas), montar los objetos de cada trozo solo cuando se acerca la cámara, y dejar para después del primer fotograma lo que la vista aérea no necesita. Junto con un fichero más compacto, descargas en paralelo y la caché del CSV del 2D.

## Decisiones

- La geometría nueva se compara con la antigua, que se conserva como referencia en los tests: mismos arrays, mismos grupos y mismos tramos pegables.
- Los objetos (señales, farolas y semáforos), sus caras (atlas), las fachadas para los trazos y el mundo de choques se montan después del primer fotograma o cuando la cámara se acerca. Durante el vuelo de bajada se van montando, uno por fotograma, los trozos de alrededor del destino.
- Los programas de sombreado de la calle se compilan mientras se ve la vista aérea, para que el aterrizaje no se atasque.
- Formato de zona versión 2: los edificios pasan a una lista compacta (plantas y coordenadas en decímetros en diferencias, sin id ni altura, que es plantas × 3,2 m). Lo demás no cambia. La web acepta las versiones 1 y 2, por si una caché mezcla ficheros justo después de publicar.
- Descargas en paralelo: el fichero de la zona empieza a bajar a la vez que el código 3D; el import map apunta a los módulos finales de esm.sh (sin el módulo intermedio que solo los reexporta); se precargan los módulos de React (siempre) y de Three.js (solo al entrar en `#/3d`), con su `integrity`; se abre antes la conexión con esm.sh y con el portal de datos.
- Mapa 2D: los cruces se guardan en el navegador y se reutilizan durante 24 horas; si el portal falla, se usa la última copia guardada.
- Fuera de alcance: cambiar las sombras, la niebla, el grosor de contornos o la cantidad de detalle; Service Worker; cambiar de hospedaje.
