# Comisarías, hospitales y racha: resultado

29 de diciembre de 2026. Rama `comisarias`, con `main` (`8c9b14e`, monumentos y fuentes) dentro. Capturas en `capturas-comisarias/`.

## Comprobado en Chrome, con la web compilada

| Caso | Resultado |
|---|---|
| Te pillan → comisaría (escritorio) | 5 latas requisadas, racha 9 → 0, récord 12. Sin latas, «Pintar» lo niega. A los 12 s siguen a 0. Con la lata de la puerta ya se pinta |
| Te pillan → hospital (390 × 844) | 1 lata y cojera de 10 s; menú con «Racha 0 · Récord 12» |
| Atropello mortal, aunque se pida comisaría | Hospital |
| Recargar en plena persecución | Racha a 0, sin cartel; obra igual |
| Te echa el vigilante | Cerca, con las 5 latas y la racha de 9 |
| Las cuatro fachadas y el mapa ampliado | Rótulo, banderola, chapa y leyenda; consola sin errores |

## Rendimiento

En el portátil, a 1280 × 720 y sin tráfico, delante de cada sede: 60 fps en `main` y en la rama (el tope de la pantalla). JS por fotograma, mediana: 1,4 ms y 1,4–1,6 ms.

`herramientas/rendimiento.mjs` no arranca, tampoco en `main`: espera el botón «Bajar a la calle» y ahora la portada lleva el menú. Se ha medido con un guion aparte. Sin arreglar.

## Cambios sobre el plan

- La comisaría de Tudescos está en la fachada con ventanas de esa calle, a 9 m del punto de OpenStreetMap, que daba a un rincón interior.
- La puerta y la lata esquivan árboles, bancos, fuentes y monumentos.
- La primera compilación no arrancaba, por un módulo de three.js que no está en el import map. Hay un test que lo vigila desde ahora (`indice.test.ts`).

## Falta

Jugarlo en el móvil de verdad.
