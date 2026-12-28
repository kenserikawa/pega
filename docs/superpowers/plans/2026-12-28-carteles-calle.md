# Carteles de calle: plan

**Diseño:** `docs/superpowers/specs/2026-12-28-carteles-calle-design.md`. Lo hace la misma sesión, sin repartir.

- [x] **1. Textos y sitios** (`source/src/calle/rotulos.ts`, sin Three; `source/src/test/rotulos.test.ts`).
  `lineasCartel(nombre): string[]` y `sitiosCarteles(zona, mundo): Generator<void, Cartel[]>`, con `Cartel = { nombre, centro, normal }`.
  Extremos: los dos puntos más separados de la calle dentro de lo que se puede andar. Desde cada uno se avanza por el eje hasta la primera fachada paralela y a la vista.
  Pruebas: reparto en líneas; extremos, cruce intermedio y calle corta en una zona inventada; en Malasaña, ninguna placa dentro de un edificio, tapada ni encima de otra.
- [x] **2. Dibujo** (`source/src/calle/carteles.ts`). Un atlas con todos los nombres y una sola malla; `ver(desde | null)` deja solo las placas a 150 m o menos.
- [x] **3. Escena** (`source/src/calle/escena.ts`). Se preparan en segundo plano, antes de calentar los programas de la calle.
- [x] **4. Comprobar.** Tests, build, tiempo de cálculo y capturas a pie de calle.
