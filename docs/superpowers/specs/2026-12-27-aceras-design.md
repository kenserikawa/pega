# Aceras e islas con relieve

Estado: aprobado por el usuario el 27-12-2026.

## Qué y por qué

A pie de calle el suelo se ve como una lámina blanca: calzada y acera están a la misma altura y casi en el mismo tono, y los postes de las islas parecen plantados en medio de la nada. El usuario quiere aceras en todas las manzanas e islas «para consolidar el relieve».

## Objetivos

- Toda manzana y toda isla tiene acera, con un bordillo que se ve y lleva línea de tinta.
- Ningún poste queda de pie en la calzada.

## Fuera de alcance

- Rebajes de bordillo en los pasos de peatones, texturas de baldosa y anchos de acera medidos en la realidad.

## Qué lo estropearía

- Que edificios, señales, farolas o pósters ya pegados cambien de altura.
- Huecos bajo las fachadas, o parpadeos entre superficies a la misma altura.
- Que la carga sea notablemente más lenta, o que andar tropiece en el bordillo.

## Datos medidos (malasana.json)

- 305 calles con coches y 116 peatonales.
- Entre calzada y fachada quedan al menos 0,5 m en 811 de 844 lados de tramo; en 19 la calzada se mete en un edificio.
- 236 de 2.638 postes caen en la calzada (80 farolas, 21 semáforos, 135 señales); 52, a más de 1 m del borde.

## Enfoques

1. **Hundir la calzada 14 cm (elegido).** Todo lo demás sigue en y = 0. Hay que recortar la calzada del suelo.
2. Subir las aceras: obliga a recolocar edificios, postes, pósters y cámara.
3. Pintar solo una línea de bordillo: barato, pero sin relieve.

El contorno se calcula al generar la zona (`datos:zona`), no en el navegador.

## Diseño

- **Calzada**: unión de las calles con coches, a −0,14 m, menos una franja de 0,5 m alrededor de cada edificio y menos el hueco de los postes.
- **Acera**: el resto del suelo, en y = 0. Las islas salen solas donde queda hueco entre calzadas.
- **Bordillo**: pared vertical en todo el contorno de la calzada; la tinta la pone la pasada de contornos que ya existe.
- **Color**: calzada algo más oscura que ahora en los dos temas.
- **Señales y farolas en la calzada** (posición real): no se mueven. Cerca del borde, la acera se ensancha hasta ellas; si no, tienen una isla pequeña propia.
- **Semáforos en la calzada** (posición aproximada): se mueven a la acera o isla más cercana.
- **Calles peatonales**: a ras de acera, cortadas en el bordillo.
- **Cebras**: bajan con la calzada y no se montan sobre la acera.
- **Andar**: la cámara baja y sube el escalón con suavidad; el bordillo no choca. Tocar la calzada sigue haciendo andar.

## A criterio de quien construye

La biblioteca de recorte de polígonos (solo de desarrollo), el formato en el fichero de zona, el radio de las islas y el tono exacto.
