# El cuaderno es el start: resultado

30-12-2026. Rama local `libro`, desde `c2fa420`. Sin push ni desplegar. Diseño: `../specs/2026-12-30-libro-design.md`.

## Qué hay

- El cuaderno cerrado es el menú sobre la maqueta y la pausa en la calle. Con él puesto, la maqueta se gira, se acerca y se toca.
- Se abre como un libro, siempre por Dibujar. Páginas: Dibujar, Obra y Ajustes.
- «Reducir movimiento» en Ajustes, sumado al del sistema.
- `jugar()` no ha cambiado. Las reglas `.calle-menu*` y `.calle-carga*`, tampoco: algunas han quedado sin uso.
- El frente se viste en `Tapa` (`Libro.tsx`) y en el bloque `.calle-libro*` de `style.css`.

## Medido

| | `main` | `libro` |
|---|---|---|
| `estrato.js`, gzip | 2.145 | 2.156 |
| `estrato-VistaCalle.js`, gzip | 289.966 | 292.084 |

- **Peso:** +2,1 KB; el tope era +5.
- **Abrir** (móvil tumbado, 844 × 390): la primera vez, la página está a la vista en 39-93 ms y se puede usar en 409-468; la décima, 33-45 y 367-383. De eso, 350 ms son la animación. Sin peticiones de red: la única que sale entonces es la de la gente del barrio, que se carga sola tras la maqueta.
- **Fotogramas, sin medida fiable.** Con el equipo a 16-38 de carga por otras sesiones, `main` dio entre 5 y 10 y `libro` entre 6 y 10 (y una vez 17), sin diferencia clara entre los dos. Dibujos por fotograma: 197 en los dos. Hay que repetirlo con el equipo libre.

## Comprobado en Chrome

Maqueta tocable con la tapa; Esc a media apertura; trazo a medias al pasar de página y al cerrarse solo; el tabulador; perseguido, se abre por Obra y no se vuelve al mapa; se sienta al llegar a Dibujar con el mundo parado; un enlace a un cruce no enseña la tapa.

La revisión de la rama encontró seis fallos, ya corregidos. El grave: si te descubrían, te cogían o te atropellaban en el online, el libro se quedaba abierto y el muñeco sentado.

## Sin comprobar

- **El online de verdad** (hace falta el servidor y una cuenta): que no pare nada lo cubre una prueba; que el libro se cierre si te descubren se ha provocado en local. No hay captura.
- **Un móvil de verdad.** Las capturas de móvil son de Chrome a 390 × 844.
- La tapa y los ajustes con sesión y crew se han visto pintados con datos inventados, no con una cuenta.

## Distinto del diseño

- La tapa se quita mientras se vuela entre la calle y la maqueta: pulsar «Jugar» a media bajada te mandaba a otro cruce.
- La página se llama «Ajustes», y no «Cuenta y ajustes»: no cabía en el móvil.
- Con el móvil tumbado, la tapa ocupa el 58 % del ancho, en dos columnas: al 40 % no cabían los botones.

## Al unir

`vertical` tiene una unión a medias con conflicto en `VistaCalle.tsx`, que también cambia aquí.

## Pruebas

1.749 en total: 1.748 en verde. La que falla es de tiempos («la hoja más cargada se compara en menos de 50 ms»), con el equipo a más de 20 de carga. Repetida sola y alternando, 8 veces cada una, falla 7 en `libro` (52-65 ms) y 5 en `main` (51-125 ms). El código que mide es el mismo. **Falta ver la suite entera en verde con el equipo libre.**
