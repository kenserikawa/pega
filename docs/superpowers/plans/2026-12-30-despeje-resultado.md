# Despeje al pintar: resultado

Rama `despeje`, 30-12-2026, desde `main` en a5e78cc. Sin push ni publicar. Las reglas están en el README y los valores, en `despeje` de `ajustes.ts`.

## Decidido por Ken

El contorno se queda; se aclaran también los coches del tráfico; solo el rectángulo de la zona con 0,2 m de margen; al 10 %; las rejas siguen ocultándose enteras.

## Cómo va

- La cuenta está dos veces en `despeje.ts`: `despejeEn` (pura, la que se prueba) y el mismo cálculo en GLSL, que entra con `onBeforeCompile`.
- El plano se pone en `ponerMarco` y la fuerza sale de la misma `k` que el muñeco, en `colocarCamaraCalle`: al salir se va con la cámara.
- Con el alfa solo no bastaba: los materiales eran opacos y seguían tapando. Mientras se pinta pasan a dibujarse con mezcla y después de las pintadas (`ORDEN_DESPEJE`).
- El programa gráfico es el mismo pintando o no (`NoBlending` fuera de pintar), para que Three.js no compile otro a mitad.

## Distinto del encargo

- La gente ya desaparecía al pintar (`opacidadEn` con `entreMedias`): no se ha tocado.
- Entran además las bicis (`bici.ts`), las caras y lentes de señales y semáforos, y las pegatinas de los postes.
- El peso no puede ser igual: el sombreador ocupa. `estrato-VistaCalle.js` con gzip, 265.655 → 266.286 B (+631).

## Comprobado

- Suite: 1635 pruebas. Dos que miden tiempos («acierto: la hoja más cargada…» y «se monta en tareas cortas») fallan con la máquina cargada; sueltas, pasan.
- Cuánto hace falta: de 363 paredes pintables, hay algo delante en 47 en un móvil vertical y en 27 en un escritorio. Sobre todo postes y árboles; de mediana tapan un 8 % de la zona.
- Con la web de `main` y la de la rama en el mismo sitio y ángulo, a 390 × 844 y 1280 × 800 (`capturas-despeje/`): se ve la pieza a través de un poste, un árbol y un coche puesto a mano delante.
- Dibujos por fotograma, `main` y rama: móvil 109 andando y 116 pintando ante el poste, 113 pintando ante el árbol; escritorio 190 y 193, y 132 y 141. Los mismos en las dos. Los triángulos coinciden salvo unos cientos que varían también entre dos medidas de `main`.
- Andando, la imagen es la misma: solo cambian el muñeco, que respira, y la interfaz.
- Programas gráficos: seis más al cargar. Al pintar y al pegar la primera pegatina, ninguno nuevo. Al salir de pintar, los materiales vuelven a opacos.

## Límites

- El 10 % se mezcla en luz lineal, como el muñeco: sobre un escaparate oscuro, un poste blanco se nota más que un 10 %. Se baja con `despeje.queda`.
- La sombra de lo que se aclara se queda.
- No entran el coche y las motos de la patrulla, los monumentos ni las bocas de metro: tienen materiales propios.
- Sin medir el tiempo de GPU (el ordenador estaba ocupado con otras sesiones) y sin probar en un móvil de verdad ni en Safari.
- `herramientas/rendimiento.mjs` no arranca en `main` con el menú actual; el arreglo ya está en la rama `musica` y aquí no se ha tocado.
